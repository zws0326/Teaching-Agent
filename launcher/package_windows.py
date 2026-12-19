"""Build a Windows x64 release from the public source checkout, never user settings."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from urllib.request import urlopen
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "launcher"
RUNTIME = "https://www.python.org/ftp/python/3.13.17/python-3.13.17-embed-amd64.zip"
DIGEST = "9e35319bffedab8b36ad44d8f377cb4f1733bcec257a0b6d04d94f01486ddb38"
DIST = ROOT / "teaching_agent/dist/v4.2"
OUTPUT = ROOT / "release"


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def runtime(work, tree, archive):
    if not archive:
        archive = work / "runtime.zip"
        with urlopen(RUNTIME, timeout=90) as data, archive.open("wb") as stream:
            shutil.copyfileobj(data, stream)
    if digest(archive) != DIGEST:
        raise RuntimeError("Unexpected CPython archive checksum.")
    with ZipFile(archive) as z:
        z.extractall(tree)
    (tree / "python313._pth").write_text("python313.zip\n.\nLib/site-packages\n", encoding="ascii")
    site = tree / "Lib/site-packages"
    subprocess.run([
        "uv", "pip", "install", "--python", sys.executable, "--target", site,
        "--python-version", "3.13", "--python-platform", "x86_64-pc-windows-msvc",
        "--only-binary", ":all:", "--require-hashes", "--link-mode", "copy",
        "--no-compile-bytecode", "-r", SRC / "windows-requirements.lock",
    ], check=True)


def frontend_notices(tree):
    licenses = tree / "third-party" / "web"
    licenses.mkdir(parents=True)
    for directory in (ROOT, ROOT / "frontend"):
        pkgs = json.loads((directory / "package-lock.json").read_text("utf8"))["packages"]
        for key, item in pkgs.items():
            if not key or item.get("dev") or key.endswith("hanzi-writer-data"):
                continue
            folder = directory / key
            files = [p for p in folder.glob("*") if p.is_file() and
                     p.stem.lower() in {"license", "licence", "copying", "notice", "license-mit"}]
            if not files:
                continue
            target = licenses / (folder.name + "-" + item["version"])
            target.mkdir(exist_ok=True)
            for path in files:
                shutil.copyfile(path, target / path.name)


def app(tree):
    if not (ROOT / "backend/chart_values.py").is_file():
        raise RuntimeError("This build uses the standalone Teaching-Agent source tree.")
    if os.environ.get("COURSE_CATALOG"):
        raise RuntimeError("Use the repository's default course catalog for a release.")
    subprocess.run(["node", "teaching_agent/web/build.mjs"], cwd=ROOT, check=True)
    sources = list((ROOT / "teaching_agent").glob("*.py"))
    sources += [ROOT / "backend" / name for name in
                ("__init__.py", "agent_loop.py", "deepseek_text.py", "chart_values.py", "charts.py")]
    sources += list((ROOT / "teaching_agent/skills/drawing").rglob("*.json"))
    sources.append(ROOT / "teaching_agent/skills/drawing/SKILL.md")
    for path in DIST.rglob("*"):
        if path.is_file():
            if path.suffix.lower() not in {".js", ".html", ".css", ".json", ".woff2", ".woff", ".ttf", ".svg", ".txt"}:
                raise RuntimeError("Unexpected release file: " + path.name)
            sources.append(path)
    for path in sources:
        dest = tree / path.relative_to(ROOT)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, dest)
    frontend_notices(tree)


def compile_launcher(work, tree):
    archive = work / "payload.zip"
    with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=6) as z:
        for path in sorted(tree.rglob("*")):
            if not path.is_file() or path.name in {"uv_cache.json", "direct_url.json"}:
                continue
            if "__pycache__" in path.parts or path.suffix in {".pyc", ".log"}:
                continue
            z.write(path, path.relative_to(tree).as_posix())
    binary = work / "Teaching-Agent.exe"
    compiler = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    subprocess.run([
        compiler, "/nologo", "/target:winexe", "/optimize+", "/codepage:65001", "/utf8output",
        "/define:BUNDLED", "/r:System.Drawing.dll", "/r:System.Windows.Forms.dll",
        "/r:System.Web.Extensions.dll", "/r:System.Security.dll", "/r:System.IO.Compression.dll",
        "/r:System.IO.Compression.FileSystem.dll", "/win32icon:" + str(SRC / "book.ico"),
        "/resource:" + str(archive) + ",TeachingAgent.Payload", "/out:" + str(binary),
        SRC / "TeachingAgent.cs", SRC / "DeepSeekSettings.cs", SRC / "Bundle.cs",
    ], cwd=SRC, check=True)
    OUTPUT.mkdir(exist_ok=True)
    target = OUTPUT / binary.name
    shutil.copyfile(binary, target)
    checksum = digest(target) + "  " + target.name
    (OUTPUT / "SHA256SUMS.txt").write_text(checksum + "\n", encoding="ascii")
    print(checksum)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--runtime", type=Path, help="Already downloaded official Python embedded ZIP")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="ta-build-") as tmp:
        work = Path(tmp)
        tree = work / "app"
        app(tree)
        runtime(work, tree, args.runtime)
        compile_launcher(work, tree)
