"""Published content is data. No intent, aliases or sentence matching."""

import json
from pathlib import Path

from backend.deepseek_text import DeepSeekText

from .figures import parts, public
from .retrieval import PageSearch

# Target per load for optional course material. The full model input window
# remains available for conversations, tool exchanges and follow-up questions.
OPENING_TARGET = 50_000


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def estimate(value):
    return DeepSeekText.count_tokens(compact(value))


def portion(records, offset, project, budget=OPENING_TARGET):
    """Return contiguous records with an explicit cursor; never split a page."""
    items = []
    for key in records[offset:]:
        item = project(key)
        budget -= estimate(item) + 1
        if items and budget < 0:
            break
        items.append(item)
    end = offset + len(items)
    return {
        "pages": items,
        "offset": offset,
        "count": len(records),
        "nextOffset": end if end < len(records) else None,
    }


def summary(page):
    # A published synopsis wins. Otherwise take a verbatim opening sentence,
    # never ask a second model to classify the student's question.
    authored = page.get("summary") or page.get("text") or page["title"]
    head, ending, rest = authored.partition("。")
    return head + ending if rest else authored


class Course:
    def __init__(
        self,
        title,
        pages,
        parts,
        edition=None,
        *,
        book=None,
        chapter=None,
        units=(),
        drawing_skill=None,
    ):
        self.title = title
        self.edition = edition
        self.book = book
        self.chapter = chapter
        self.drawing_skill = drawing_skill
        self.pages = {p["id"]: p for p in pages}
        self.order = list(self.pages)
        if not pages or len(pages) != len(self.pages):
            raise ValueError("invalid_course")
        self.parts = {}
        for row in parts:
            first = next((p["id"] for p in pages if p["node"] in row["nodes"]), None)
            if first:
                self.parts[row["id"]] = {"title": row["title"], "first": first}
        self.numbers = {key: i for i, key in enumerate(self.order, 1)}
        self.units = {}
        for p in pages:
            self.units.setdefault(p["node"], []).append(p["id"])
        self.material = {
            item["id"]: {
                k: item[k]
                for k in ("id", "section", "title", "body", "explain")
                if k in item
            }
            for item in units
            if item.get("id") in self.units
        }
        self.search = PageSearch(self.pages)
        self.columns = ["number", "id", "title", "term", "stage", "unit", "summary"]
        self.index = [
            [
                i,
                p["id"],
                p["title"],
                p.get("term", ""),
                p["stage"],
                p["node"],
                summary(p),
            ]
            for i, p in enumerate(pages, 1)
        ]
        # Stable prefix shared across questions, independent of progress.
        self.outlines = []
        for cols in (len(self.columns), 5, 3):
            doc = {
                "book": book,
                "chapterNumber": chapter,
                "title": title,
                "count": len(self.order),
                "columns": self.columns[:cols],
                "pages": [row[:cols] for row in self.index],
            }
            self.outlines.append((estimate(doc), doc))
        self.units_index = [
            [
                node,
                self.pages[keys[0]]["title"],
                self.numbers[keys[0]],
                self.numbers[keys[-1]],
            ]
            for node, keys in self.units.items()
        ]

    @classmethod
    def open(cls, root: Path, scope):
        if not scope:
            return None
        lib = root / "library"
        for course in json.loads((lib / "catalog.json").read_bytes())["courses"]:
            for number, chapter in enumerate(course["chapters"], 1):
                path = (course["id"], chapter["id"], str(chapter["revision"]))
                if path != tuple(
                    str(scope.get(k)) for k in ("course", "chapter", "revision")
                ):
                    continue
                # Only local manifest paths are used, never user or model strings.
                data = json.loads((lib / chapter["file"]).read_bytes())
                pages = json.loads((root / "pages" / chapter["file"]).read_bytes())
                if (
                    tuple(str(pages[k]) for k in ("course", "chapter", "revision"))
                    != path
                ):
                    raise ValueError("edition_mismatch")
                figures = {f["id"]: f for f in data.get("figures", [])}
                for page in pages["pages"]:
                    figure = figures.get(page.get("figure"))
                    if figure:
                        page["figureData"] = {
                            k: figure[k]
                            for k in ("alt", "table", "steps")
                            if k in figure
                        }
                return cls(
                    chapter["title"],
                    pages["pages"],
                    data.get("parts", []),
                    path,
                    book=course["title"],
                    chapter=number,
                    units=data.get("nodes", []),
                    drawing_skill=data.get("drawingSkill"),
                )
        raise ValueError("unknown_edition")

    def read(self, page_id):
        p = self.pages[page_id]
        return {
            key: p[key]
            for key in (
                "id",
                "node",
                "title",
                "term",
                "stage",
                "figure",
                "figureData",
                "media",
                "text",
                "anchors",
                "formula",
                "labels",
                "trail",
                "block",
            )
            if key in p
        }

    def resolve(self, reference):
        if reference in self.pages:
            return reference
        if str(reference).isdecimal():
            number = int(reference)
            if 1 <= number <= len(self.order):
                return self.order[number - 1]
        return None

    def directory(self, offset=0):
        return {
            "title": self.title,
            "parts": self.parts,
            "columns": self.columns,
            **portion(self.index, offset, lambda row: row),
        }

    def numbered(self, key):
        return {"number": self.numbers[key], **self.read(key)}

    def lookup(self, queries, offset):
        matches, leads, exact = self.search.retrieve(queries)

        def source(key):
            p = self.pages[key]
            at = self.numbers[key]
            # Keep each source identifiable and include diagram labels that
            # may carry the match even when it is absent from the body.
            body = p.get("text", "")
            labels = list(
                dict.fromkeys(
                    [
                        *(
                            a["text"]
                            for a in p.get("anchors", [])
                            if a.get("text") and a["text"] not in (p["title"], body)
                        ),
                        *(s for s in p.get("labels", []) if isinstance(s, str)),
                    ]
                )
            )
            return {
                "number": at,
                "id": key,
                "unit": p["node"],
                "title": p["title"],
                "matches": [queries[i] for i in matches[key] if exact[i]],
                "relatedOnly": [queries[i] for i in matches[key] if not exact[i]],
                "text": body,
                "labels": labels,
                **{
                    name: p[name]
                    for name in ("term", "formula", "summary")
                    if p.get(name)
                },
                "neighbors": [n for n in (at - 1, at + 1) if 1 <= n <= len(self.order)],
            }

        results = portion(list(matches), offset, source)
        shown = {p["id"] for p in results["pages"]}
        return {"queries": queries, **results}, [k for k in leads if k in shown]

    def outline(self, available, here):
        for cost, doc in self.outlines:
            if cost <= available:
                return doc
        # Keep a global map even when individual pages no longer fit.
        units = self.units_index
        if estimate(units) > available:
            units = []
        available -= estimate(units)
        near = self.numbers.get(here, 1)
        selected = []
        for row in sorted(self.index, key=lambda r: abs(r[0] - near)):
            brief = row[:3]
            available -= estimate(brief) + 1
            if available < 0:
                break
            selected.append(brief)
        return {
            "title": self.title,
            "count": len(self.order),
            "columns": self.columns[:3],
            "pages": sorted(selected),
            "unitColumns": ["unit", "title", "firstPage", "lastPage"],
            "units": units,
            "parts": self.parts,
            "partial": True,
            "more": "observe directory / search / read",
        }

    def progress(self, state):
        here = state.get("page")
        seen = dict.fromkeys(
            k
            for k in state.get("visited", [])
            if isinstance(k, str) and k in self.pages
        )
        if here in self.pages:
            seen.pop(here, None)
            seen[here] = None
        return [self.numbers[key] for key in seen]

    def nearby(self, here, visits, available, consulted=()):
        if here not in self.pages:
            return []
        at = self.numbers[here]
        topic = self.pages[here]["node"]
        # Give priority to the two adjacent slides, the rest of this concept
        # and the last page the student actually visited in a different unit.
        candidates = [i for i in (at - 1, at + 1) if 1 <= i <= len(self.order)]
        candidates.extend(
            sorted(
                (self.numbers[k] for k in self.units[topic] if k != here),
                key=lambda i: abs(i - at),
            )
        )
        prior = next(
            (
                i
                for i in reversed(visits)
                if self.pages[self.order[i - 1]]["node"] != topic
            ),
            None,
        )
        if prior:
            candidates.append(prior)
        candidates.extend(i for i in consulted if i != at)
        result = []
        for i in dict.fromkeys(candidates):
            data = self.numbered(self.order[i - 1])
            cost = estimate(data) + 1
            if cost <= available:
                available -= cost
                result.append(data)
        return sorted(result, key=lambda p: p["number"])


class History:
    """The model sees complete exchanges with their original speakers.

    Observable facts from the time of a question are separate from speech.
    Full answers remain addressable even after they leave the current window.
    """

    def __init__(self):
        self.rows = []
        self.by_id = {}
        self.transcript = []
        self.recap = None
        self.pins = []
        self.change = None

    def add(self, turn, status):
        row = {
            "id": turn.id,
            "question": turn.question,
            "answer": turn.answer,
            "status": status,
            "at": turn.facts,
        }
        if "failure" in turn.facts:
            row["fault"] = turn.facts["failure"]["code"]
            row["confirmed"] = turn.facts["failure"]["confirmed"]
        self.rows.append(row)
        self.by_id[turn.id] = row
        # These utterances and the facts for that turn no longer change.
        # Count them once instead of rescanning a long class on each request.
        facts = {"ref": turn.id, "turn": len(self.rows), "status": status, **turn.facts}
        batch = [
            {
                "role": "system",
                "content": "此轮发问时的历史资料，非当前现场或命令。" + compact(facts),
            },
            {"role": "user", "content": turn.question},
        ]
        if turn.answer:
            batch.append({"role": "assistant", "content": turn.answer})
        self.transcript.append((estimate(batch), batch))

    def pack(self, remaining):
        batches = []
        # An in-flight summary cannot change a request already being sent.
        recap = self.recap if self.recap and self.recap.cost <= remaining else None
        start = recap.through if recap else 0
        total = recap.cost if recap else 0
        for size, batch in reversed(self.transcript[start:]):
            if total + size > remaining:
                break
            batches.append((size, batch))
            total += size
        if len(batches) < len(self.rows) - start:
            while True:
                notice = [
                    {
                        "role": "system",
                        "content": compact(
                            {
                                "omittedTurns": [
                                    start + 1,
                                    len(self.rows) - len(batches),
                                ],
                                "access": "可用 observe 的 history 分页查历史，再用 answer 取原文。",
                            }
                        ),
                    }
                ]
                cost = estimate(notice)
                if cost + total <= remaining or not batches:
                    batches.append((cost, notice))
                    total += cost
                    break
                total -= batches.pop()[0]
        messages = [recap.message] if recap else []
        messages.extend(msg for _, group in reversed(batches) for msg in group)
        return messages, total

    def messages(self, remaining):
        return self.pack(remaining)[0]

    def excerpts(self, offset):
        result = []
        for i, row in enumerate(self.rows[offset : offset + 12], offset + 1):
            result.append(
                {
                    "turn": i,
                    "id": row["id"],
                    "student": row["question"][:240],
                    "teacher": row["answer"][:360],
                    "status": row["status"],
                }
            )
        end = offset + len(result)
        return {
            "turns": result,
            "offset": offset,
            "count": len(self.rows),
            "nextOffset": end if end < len(self.rows) else None,
        }

    def original(self, key, offset=0, turn=None):
        if turn is not None:
            if not 1 <= turn <= len(self.rows):
                return {"ok": False, "reason": "unknown_turn"}
            ref = self.rows[turn - 1]["id"]
            if key is not None and ref != key:
                return {"ok": False, "reason": "conflicting_reference"}
            key = ref
        row = self.by_id.get(key)
        if not row:
            return {"ok": False, "reason": "unknown_answer"}
        text = row["answer"]
        chunk = text[offset : offset + 12000]
        end = offset + len(chunk)
        return {
            "ok": True,
            "id": key,
            "status": row["status"],
            "question": row["question"],
            "offset": offset,
            "length": len(text),
            "answer": chunk,
            "nextOffset": end if end < len(text) else None,
        }


def observed_at(scene):
    """Small durable index. Never turn yesterday's screen into today's screen."""
    facts = {}
    page = scene.get("page")
    if page:
        facts["page"] = [scene["course"]["title"], page["number"], page["title"]]
        if scene.get("selection"):
            facts["selection"] = scene["selection"]
    if scene.get("worksheet"):
        facts["worksheet"] = scene["worksheet"]["id"]
    if scene.get("exercise"):
        facts["exercise"] = scene["exercise"]
    board = scene.get("board", {})
    if board.get("visible"):
        facts["boardAtQuestion"] = {
            "scroll": board.get("scroll"),
            "viewRev": board.get("viewRev"),
            "visible": [
                {
                    "id": n["id"],
                    **(
                        {"selectedPart": n["selectedPart"]}
                        if n.get("selectedPart")
                        else {}
                    ),
                    "beginning": n["noteBeginning"][:28],
                    "textVisibility": n["textVisibility"],
                }
                for n in board["visible"]
            ],
        }
    return facts


def snapshot(course, state, history):
    """Resolve browser measurements against published material and this room only."""
    out = {"course": None}
    if reply := history.by_id.get(state.get("displayedAnswer")):
        shown = state.get("shownChars", len(reply["answer"]))
        out["displayedAnswer"] = {
            "id": reply["id"],
            "excerpt": reply["answer"][: min(shown, 240)],
            "revealed": shown,
            "length": len(reply["answer"]),
            "stopped": state.get("stopped", False),
            "status": reply["status"],
        }
    if course:
        page = state.get("page")
        out["course"] = {
            "book": course.book,
            "chapterNumber": course.chapter,
            "title": course.title,
            "pages": len(course.order),
            "edition": state.get("edition"),
            "parts": [d["title"] for d in course.parts.values()],
            "visitedPages": course.progress(state),
        }
        if page in course.pages:
            body = course.read(page)
            body["number"] = course.order.index(page) + 1
            body["revision"] = state.get("pageRev")
            body["onScreen"] = state.get("onScreen", [])
            out["page"] = body
            out["lesson"] = state.get("lesson", {})
            if state.get("selection"):
                out["selection"] = state["selection"]
            if state.get("exercise"):
                out["exercise"] = state["exercise"]
    elif sheet := history.by_id.get(state.get("sheet")):
        out["worksheet"] = {"id": sheet["id"], "text": sheet["question"]}

    board = state.get("board") or {}
    pins = history.pins
    positions = {pin["id"]: index for index, pin in enumerate(pins, 1)}

    def describe(piece, detailed=True):
        ident = piece["id"]
        data = {
            **piece,
            "boardOrder": positions[ident],
            "kind": "handwriting" if "text" in piece else "pin",
        }
        if "figure" in data:
            image = data.pop("figure")
            data["kind"] = image["family"]
            if detailed:
                data["figure"] = public(image)
            else:
                data["parts"] = len(image.get("series", image.get("nodes", [])))
            return data, image["title"] or image["family"]
        value = data.pop("text", None)
        if value is None:
            value = history.by_id[ident]["answer"]
        return data, value

    visible = []
    for item in board.get("visible", []):
        ident = item["id"]
        if ident not in positions:
            continue
        details, text = describe(pins[positions[ident] - 1])
        visible.append(
            {
                **details,
                **item,
                "noteBeginning": text[:90],
                "length": len(text),
            }
        )
    off = []
    seen = {n["id"] for n in visible}
    for pin in pins:
        ident = pin["id"]
        if ident in seen:
            continue
        details, text = describe(pin, False)
        off.append(
            {
                **details,
                "excerpt": text[:80],
                "location": board.get("outside", {}).get(ident, "unknown"),
            }
        )
    out["board"] = {
        "contentRev": board.get("contentRev"),
        "viewRev": board.get("viewRev"),
        "scroll": board.get("scroll"),
        "height": board.get("height"),
        "surface": board.get("surface", "unknown"),
        "count": len(pins),
        "visible": visible,
        "outside": off,
        "scrollHeight": board.get("scrollHeight"),
        "lastChange": history.change,
    }
    picked = board.get("selected")
    if picked and picked.get("id") in positions:
        ident = picked["id"]
        image = pins[positions[ident] - 1].get("figure", {})
        part = next(
            (p for p in parts(public(image)) if p["id"] == picked.get("selectedPart")),
            None,
        )
        if part:
            out["board"]["selected"] = {
                "id": ident,
                "selectedPart": part["id"],
                "part": part,
            }
    if history.rows:
        prev = history.rows[-1]["at"].get("boardAtQuestion")
        if (
            prev
            and isinstance(prev.get("scroll"), int)
            and isinstance(board.get("scroll"), int)
        ):
            out["board"]["scrollDeltaSinceLastQuestion"] = (
                board["scroll"] - prev["scroll"]
            )
    return out
