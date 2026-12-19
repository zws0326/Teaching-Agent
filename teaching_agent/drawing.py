"""Declarative, chapter-scoped resources for the existing diagram tool."""

import json
from functools import cache
from pathlib import Path

from jsonschema import Draft202012Validator

from . import figures

ROOT = Path(__file__).with_name("skills") / "drawing"
DIAGRAM = {
    "type": "object",
    "properties": {
        key: val
        for key, val in figures.DIAGRAM.items()
        if key in ("nodes", "edges", "groups", "layout", "focus")
    },
    "required": ["nodes"],
    "additionalProperties": False,
}
EXAMPLE = {
    "type": "object",
    "properties": {
        "id": {**figures.KEY, "pattern": "^[a-zA-Z0-9][a-zA-Z0-9_-]*$"},
        "title": {**figures.LABEL, "minLength": 1},
        "guide": {"type": "string"},
        "diagram": DIAGRAM,
    },
    "required": ["id", "title", "diagram"],
    "additionalProperties": False,
}
VALIDATE = Draft202012Validator(
    {
        "type": "object",
        "properties": {
            "version": {"type": "integer", "const": 1},
            "guide": {"type": "string"},
            "examples": {"type": "array", "items": EXAMPLE},
        },
        "required": ["version", "examples"],
        "additionalProperties": False,
    }
)


def initial(example):
    # Abbreviated teacher files may omit edge IDs. A reference read, a
    # preview and a subsequent edit must still name the very same parts.
    graph = example["diagram"]
    ids = {part["id"] for part in figures.parts(graph) if "id" in part}
    edges = []
    number = 0
    for edge in graph.get("edges", []):
        if "id" not in edge:
            number += 1
            while f"link{number}" in ids:
                number += 1
            edge = {**edge, "id": f"link{number}"}
        edges.append(edge)
    return figures.edit(
        "diagram", None, {"title": example["title"], **graph, "edges": edges}
    )


def validate(pack):
    error = next(VALIDATE.iter_errors(pack), None)
    if error:
        where = ".".join(map(str, error.absolute_path))
        raise ValueError(f"{where or 'drawingSkill'} · {error.message}")
    seen = set()
    previews = []
    for example in pack["examples"]:
        key = example["id"]
        if key in seen:
            raise ValueError("重复图例编号 " + key)
        seen.add(key)
        try:
            previews.append(initial(example))
        except (ValueError, ArithmeticError) as err:
            raise ValueError(f"{key} · {err}") from err
    return previews


@cache
def library():
    order = json.loads((ROOT / "catalog.json").read_bytes())
    entries = [
        json.loads((ROOT / "assets" / (key + ".json")).read_bytes()) for key in order
    ]
    pack = {"version": 1, "examples": entries}
    validate(pack)
    return pack


@cache
def handbook():
    return (ROOT / "SKILL.md").read_text(encoding="utf-8").split("---", 2)[-1].strip()


class DrawingSkill:
    def __init__(self, chapter=None, local=None):
        self.examples = {ex["id"]: ex for ex in library()["examples"]}
        self.material = {}
        self.errors = []
        for pack in (chapter, local):
            if pack is None:
                continue
            try:
                validate(pack)
            except (ValueError, TypeError, RecursionError) as err:
                self.errors.append(str(err))
                continue
            for ex in pack["examples"]:
                key = "course." + ex["id"]
                self.examples[key] = ex
                self.material[key] = pack.get("guide", "")

    def index(self):
        return {k: v["title"] for k, v in self.examples.items()}

    def read(self, key):
        if not key:
            return {"ok": True, "guide": handbook(), "examples": self.index()}
        if key not in self.examples:
            return {"ok": False, "reason": "unknown_example", "examples": self.index()}
        ex = self.examples[key]
        return {
            "ok": True,
            "guide": handbook(),
            "example": key,
            "figure": initial(ex),
            "reference": ex.get("guide", ""),
            "chapterReference": self.material.get(key, ""),
        }

    def start(self, key, patch):
        base = initial(self.examples[key])
        if not patch:
            return base
        return figures.edit("diagram", base, patch)
