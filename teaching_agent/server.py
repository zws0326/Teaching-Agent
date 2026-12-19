"""Loopback browser transport. A tab holds a random classroom handle, never a key."""

import asyncio
import json
from pathlib import Path
from time import monotonic
from uuid import uuid4

import aiohttp
from aiohttp import web

from .context import Course, History
from .core import Agent
from .drawing import library, validate
from .models import Models
from .tools import COLORS

DIST = Path(__file__).parent / "dist" / "v4.2"
VERSION = "Teaching Agent V4.2"


class Screen:
    def __init__(self, ws, history, trace):
        self.ws = ws
        self.history = history
        self.pending = {}
        # Browser messages carry references, not thousands of sampled values.
        # Keep the previous and proposed editions until a snapshot confirms one.
        self.proposed = {}
        self.trace = trace
        self.agent = None
        self.request_id = None

    async def send(self, event, **fields):
        if event == "start":
            fields["request"] = self.request_id
        if not self.ws.closed:
            try:
                await self.ws.send_json({"type": event, **fields})
            except ConnectionError:
                return

    def record(self, name, result):
        turn = self.agent.current
        if turn:
            effect = {
                "tool": name,
                "ok": result.get("ok"),
                "outcome": result.get("result", result.get("reason")),
            }
            scene = result.get("current") or {}
            if scene.get("page"):
                effect["page"] = scene["page"]["number"]
            if result.get("action"):
                effect["action"] = result["action"]
            if result.get("affected"):
                effect["affected"] = result["affected"]
            if result.get("sources"):
                turn.facts["edition"] = self.agent.tools.course.edition
                turn.facts["consulted"] = list(
                    dict.fromkeys(
                        [*turn.facts.get("consulted", []), *result["sources"]]
                    )
                )
            turn.facts.setdefault("results", []).append(effect)
        if self.trace:
            self.trace(name, result)

    async def request(self, action, params, page_rev, board_rev):
        if "figure" in params:
            self.proposed[params["id"]] = params["figure"]
        key = uuid4().hex
        future = self.pending[key] = asyncio.get_running_loop().create_future()
        try:
            await self.send(
                "action",
                id=key,
                turn=self.agent.current.id,
                action=action,
                params=params,
                pageRev=page_rev,
                contentRev=board_rev,
            )
            return await asyncio.wait_for(future, 6)
        finally:
            self.pending.pop(key, None)

    def abort(self):
        for future in self.pending.values():
            future.cancel()
        self.pending.clear()

    def sync(self, state):
        pins = []
        seen = set()
        figures = {p["id"]: p["figure"] for p in self.history.pins if "figure" in p}
        for item in state["board"]["items"]:
            ident = item["id"]
            side = item["side"]
            if (
                not isinstance(ident, str)
                or not ident
                or len(ident) > 128
                or ident in seen
                or side not in ("left", "center", "right")
                or (
                    "text" not in item
                    and "figureVersion" not in item
                    and ident not in self.history.by_id
                )
            ):
                raise ValueError("invalid_board")
            piece = {"id": ident, "side": side}
            if "figureVersion" in item:
                figure = next(
                    (
                        f
                        for f in (figures.get(ident), self.proposed.get(ident))
                        if f and f["revision"] == item["figureVersion"]
                    ),
                    None,
                )
                if not figure or "text" in item:
                    raise ValueError("unknown_figure_revision")
                piece["figure"] = figure
                if self.proposed.get(ident) is figure:
                    self.proposed.pop(ident)
            for key, allowed in (
                ("color", COLORS),
                ("markColor", COLORS),
                ("mark", ("none", "circle", "underline")),
                ("level", ("top", "middle", "bottom")),
            ):
                if item.get(key) in allowed:
                    piece[key] = item[key]
            if "text" in item:
                if not isinstance(item["text"], str) or not item["text"].strip():
                    raise ValueError("invalid_text")
                piece["text"] = item["text"]
            if isinstance(item.get("line"), str):
                piece["line"] = item["line"]
            pins.append(piece)
            seen.add(ident)
        if self.history.pins != pins:
            self.history.change = state["board"].get("change")
            self.history.pins = pins

    async def receive(self, data):
        event = data["type"]
        if event == "stop":
            current = self.agent.current
            if current and (
                data.get("turn") == current.id
                or (self.request_id and data.get("request") == self.request_id)
            ):
                if data.get("state"):
                    self.sync(data["state"])
                await self.agent.interrupt()
        elif event in ("ask", "sync", "receipt"):
            state = data["state"]
            if event == "receipt" and (
                not self.agent.current
                or data["turn"] != self.agent.current.id
                or data["id"] not in self.pending
            ):
                return
            self.sync(state)
            if event == "ask":
                question = data["question"].strip()
                if not question or len(question) > 20000:
                    raise ValueError("question_size")
                self.request_id = data.get("request")
                await self.agent.ask(question, state)
            if event == "receipt":
                future = self.pending.get(data["id"])
                if (
                    future
                    and not future.done()
                    and self.agent.current
                    and self.agent.current.id == data["turn"]
                ):
                    future.set_result(data)


class Service:
    def __init__(self, models_factory=Models, trace=None):
        self.rooms = {}
        self.screens = set()
        self.courses = {}
        self.models_factory = models_factory
        self.trace = trace

    async def resources(self, app):
        async with aiohttp.ClientSession(
            trust_env=False, read_bufsize=1024 * 1024
        ) as http:
            self.models = self.models_factory(http)
            tasks = [asyncio.create_task(self.clean())]
            if hasattr(self.models, "refresh_key"):
                tasks.append(asyncio.create_task(self.watch_credentials()))
            try:
                yield
            finally:
                for task in tasks:
                    task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)

    async def watch_credentials(self):
        previous = self.models.key_revision
        while True:
            await asyncio.sleep(0.75)
            self.models.refresh_key()
            if previous != self.models.key_revision:
                previous = self.models.key_revision
                for screen in tuple(self.screens):
                    await screen.send("credentials", configured=bool(self.models.key))

    async def clean(self):
        while True:
            await asyncio.sleep(300)
            for key, (_, idle) in list(self.rooms.items()):
                if idle and monotonic() - idle > 7200:
                    self.rooms.pop(key, None)

    async def health(self, request):
        return web.json_response(
            {"product": VERSION, "configured": bool(self.models.key)}
        )

    async def drawings(self, request):
        # Preview the submitted data. No course files or model requests are involved.
        try:
            pack = library() if request.method == "GET" else await request.json()
            return web.json_response({"pack": pack, "previews": validate(pack)})
        except (TypeError, ValueError, RecursionError) as error:
            return web.json_response({"error": str(error)}, status=400)

    async def connect(self, request):
        if request.headers.get("Origin") != "http://" + request.host:
            raise web.HTTPForbidden()
        ws = web.WebSocketResponse(heartbeat=22, max_msg_size=2**20)
        await ws.prepare(request)
        handle = None
        agent = screen = None
        try:
            hello = await ws.receive_json(timeout=12)
            if hello.get("type") != "hello":
                raise ValueError("handshake")
            scope = hello.get("scope")
            course = None
            if scope:
                edition = tuple(
                    str(scope.get(k)) for k in ("course", "chapter", "revision")
                )
                if edition not in self.courses:
                    self.courses[edition] = Course.open(DIST, scope)
                course = self.courses[edition]
            key = hello.get("room")
            found = self.rooms.get(key)
            if found and found[1]:
                handle = key
                history = found[0]
            else:
                handle = uuid4().hex
                history = History()
            self.rooms[handle] = (history, None)
            screen = Screen(ws, history, self.trace)
            screen.drawing_skill = hello.get("drawingSkill") if course else None
            agent = screen.agent = Agent(course, history, screen, self.models)
            await screen.send(
                "ready",
                version=VERSION,
                room=handle,
                configured=bool(self.models.key),
                rows=history.rows,
                pins=history.pins,
                change=history.change,
                drawingErrors=agent.tools.drawing.errors,
            )
            self.screens.add(screen)
            async for msg in ws:
                if msg.type != aiohttp.WSMsgType.TEXT:
                    break
                data = json.loads(msg.data)
                await screen.receive(data)
        except (
            ValueError,
            TypeError,
            AttributeError,
            KeyError,
            TimeoutError,
            ConnectionError,
        ):
            if not ws.closed:
                await ws.close(code=1008)
        finally:
            self.screens.discard(screen)
            if handle:
                # Release the room before waiting on the old model transport.
                # Agent.interrupt records a pending turn synchronously before
                # yielding. No late callback can reclaim the new connection.
                self.rooms[handle] = (history, monotonic())
            if agent:
                await agent.close()
        return ws


@web.middleware
async def local(request, handler):
    if request.url.host not in ("127.0.0.1", "localhost"):
        raise web.HTTPForbidden()
    response = await handler(request)
    if not response.prepared:
        response.headers.update(
            {
                "Referrer-Policy": "no-referrer",
                "X-Content-Type-Options": "nosniff",
                "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; connect-src 'self' ws://127.0.0.1:* ws://localhost:*",
                "Cache-Control": "no-cache",
            }
        )
    return response


async def index(request):
    return web.FileResponse(DIST / "index.html")


def create_app(factory=Models, trace=None):
    app = web.Application(middlewares=[local])
    service = Service(factory, trace)
    app.cleanup_ctx.append(service.resources)
    app.router.add_get("/api/health", service.health)
    app.router.add_get("/api/drawing", service.drawings)
    app.router.add_post("/api/drawing", service.drawings)
    app.router.add_get("/api/classroom", service.connect)
    app.router.add_get("/", index)
    app.router.add_static("/", DIST, show_index=False)
    return app
