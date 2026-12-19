"""Run with python -m teaching_agent [--no-browser] [--port 4181]."""

import argparse
import asyncio
import json
import os
import subprocess
import webbrowser
from pathlib import Path
from urllib.request import urlopen

from aiohttp import web

from .server import DIST, VERSION, create_app


def build_if_needed():
    root = Path(__file__).resolve().parents[1]
    entry = DIST / "index.html"
    if os.environ.get("TEACHING_AGENT_BUNDLED") and entry.is_file():
        return
    paths = [
        root / "teaching_agent" / "web",
        root / "teaching_agent" / "courses",
        root / "frontend" / "lessons",
        root / "frontend" / "src",
        root / "frontend" / "public",
    ]
    manifest = root / "handoff" / "catalog.json"
    inputs = [
        root / "frontend" / "vite.config.ts",
        manifest,
        root / "package-lock.json",
    ]
    catalog = json.loads(manifest.read_text("utf-8-sig"))
    inputs.extend(
        root / "handoff" / ch["file"]
        for book in catalog["courses"]
        for ch in book["chapters"]
    )
    if entry.exists():
        stamp = entry.stat().st_mtime_ns
        if not any(f.stat().st_mtime_ns > stamp for f in inputs) and not any(
            f.stat().st_mtime_ns > stamp
            for path in paths
            for f in path.rglob("*")
            if f.is_file()
        ):
            return
    subprocess.run(["node", "teaching_agent/web/build.mjs"], cwd=root, check=True)


async def start(url, port, show):
    runner = web.AppRunner(create_app(), access_log=None)
    await runner.setup()
    try:
        await web.TCPSite(runner, "127.0.0.1", port).start()
        print(VERSION, url, flush=True)
        if show:
            webbrowser.open(url + "?teacher=open")
        await asyncio.Event().wait()
    finally:
        await runner.cleanup()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--port", type=int, default=4181)
    args = parser.parse_args()
    url = f"http://127.0.0.1:{args.port}/"
    try:
        with urlopen(url + "api/health", timeout=1) as resp:
            active = json.load(resp).get("product") == VERSION
    except OSError:
        active = False
    if active:
        if not args.no_browser:
            webbrowser.open(url + "?teacher=open")
        print(VERSION, url)
        return
    build_if_needed()
    try:
        asyncio.run(start(url, args.port, not args.no_browser))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
