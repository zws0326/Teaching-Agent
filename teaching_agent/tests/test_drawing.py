"""Drawing resource and graph invariants. No external calls."""

import copy
import json
import unittest

from teaching_agent import figures
from teaching_agent.composition import spatial_steps
from teaching_agent.context import Course, History, snapshot
from teaching_agent.drawing import ROOT, DrawingSkill, library, validate
from teaching_agent.server import DIST
from teaching_agent.tools import Classroom


def pack():
    return {
        "version": 1,
        "examples": [
            {
                "id": "cnn",
                "title": "课程同名资源",
                "diagram": {
                    "nodes": [{"id": "link1", "label": "a"}, {"id": "b", "label": "b"}],
                    "edges": [{"from": "link1", "to": "b"}],
                },
            }
        ],
    }


class Drawings(unittest.TestCase):
    def setUp(self):
        self.skill = DrawingSkill()

    def test_all_examples_are_attached_and_editable(self):
        keys = self.skill.index().keys()
        self.assertEqual(set(keys), {p.stem for p in (ROOT / "assets").glob("*.json")})
        library_before = copy.deepcopy(library())
        for key in keys:
            diagram = self.skill.start(key, {})
            node = diagram["nodes"][0]
            edited = figures.edit(
                "diagram", diagram, {"nodes": [{"id": node["id"], "color": "red"}]}
            )
            self.assertEqual(edited["nodes"][0]["color"], "red")
            self.assertEqual(diagram["edges"], edited["edges"])
        self.assertEqual(library(), library_before)

    def test_local_edit_and_spatial_dependencies(self):
        old = self.skill.start("cnn", {"nodes": [{"id": "pool2", "label": "平均池化"}]})
        new = figures.edit("diagram", old, {"nodes": [{"id": "pool1", "stride": 1}]})
        self.assertEqual(new["sizes"]["pool1"], [31, 31, 16])
        self.assertEqual(new["sizes"]["conv2"], [31, 31, 32])
        self.assertEqual(new["sizes"]["pool2"], [15, 15, 32])
        changes = {s["layer"]: s["outputMinusInput"] for s in spatial_steps(new)}
        self.assertEqual(changes["pool1"], [-1, -1, 0])
        self.assertEqual(changes["conv2"], [0, 0, 16])
        self.assertEqual(changes["pool2"], [-16, -16, 0])
        self.assertEqual(old["sizes"]["pool2"], [8, 8, 32])
        self.assertEqual(new["nodes"][4]["label"], "平均池化")
        with self.assertRaisesRegex(ValueError, "kernel_larger"):
            figures.edit("diagram", new, {"nodes": [{"id": "conv2", "kernel": 80}]})
        self.assertEqual(new["sizes"]["conv2"], [31, 31, 32])
        broken = figures.edit("diagram", new, {"remove": ["pool1"]})
        self.assertNotIn("pool2", broken["sizes"])
        self.assertIn("pool2", broken["undeterminedSizes"])

    def test_nested_group_deletion_and_bad_cycles(self):
        graph = self.skill.start(
            "rnn", {"groups": [{"id": "outer", "members": ["shared", "y1"]}]}
        )
        self.assertEqual([g["id"] for g in graph["groups"]], ["shared", "outer"])
        with self.assertRaisesRegex(ValueError, "cyclic_group"):
            figures.edit(
                "diagram", graph, {"groups": [{"id": "shared", "members": ["outer"]}]}
            )
        smaller = figures.edit("diagram", graph, {"remove": ["h1", "h2", "h3"]})
        self.assertEqual(smaller["groups"], [{"id": "outer", "members": ["y1"]}])
        self.assertTrue(any(n["id"] == "y1" for n in smaller["nodes"]))

    def test_reference_ids_stay_stable_and_names_do_not_collide(self):
        db = DrawingSkill(local=pack())
        self.assertEqual(db.index()["cnn"], self.skill.index()["cnn"])
        self.assertEqual(db.index()["course.cnn"], "课程同名资源")
        ref = db.read("course.cnn")["figure"]
        self.assertEqual(ref, db.start("course.cnn", {}))
        self.assertEqual(ref["edges"][0]["id"], "link2")
        self.assertFalse(self.skill.read("course.cnn")["ok"])
        self.assertFalse(self.skill.read("../../unrelated")["ok"])
        self.assertIn("guide", db.read(None))

    def test_bad_package_does_not_corrupt_the_classroom(self):
        raw = pack()
        raw["examples"][0]["diagram"]["edges"][0]["to"] = "unknown"
        with self.assertRaisesRegex(ValueError, "edge_needs_existing"):
            validate(raw)
        db = DrawingSkill(local=raw)
        self.assertTrue(db.errors)
        self.assertEqual(db.index(), self.skill.index())
        raw = pack()
        raw["examples"][0]["diagram"]["script"] = "not data"
        with self.assertRaises(ValueError):
            validate(raw)
        raw = pack()
        raw["examples"].extend(raw["examples"][:1])
        with self.assertRaises(ValueError):
            validate(raw)

    def test_matrix_validation(self):
        m = self.skill.start("convolution", {})
        for patch in ({"region": [3, 3, 2]}, {"cells": [[1], [2, 3]]}):
            with self.assertRaises(ValueError):
                figures.edit("diagram", m, {"nodes": [{"id": "input", **patch}]})
        self.assertEqual(m["nodes"][0]["region"], [1, 1, 2])

    def test_selection_kept_outside_view(self):
        h = History()
        h.pins = [{"id": "first", "figure": self.skill.start("mlp", {})}]
        clicked = {"id": "first", "selectedPart": "hidden1"}
        state = {"board": {"selected": clicked, "visible": []}}
        picked = snapshot(None, state, h)["board"]["selected"]
        self.assertEqual(picked["part"]["units"], 5)
        clicked["selectedPart"] = "removed"
        self.assertNotIn("selected", snapshot(None, state, h)["board"])

    def test_scoped_course_and_short_index(self):
        catalog = json.loads((DIST / "library" / "catalog.json").read_bytes())
        book = next(b for b in catalog["courses"] if b["id"] == "everyday-math")
        entry = book["chapters"][0]
        c = Course.open(
            DIST,
            {
                "course": book["id"],
                "chapter": entry["id"],
                "revision": entry["revision"],
            },
        )
        registered = Classroom(c, History(), None)
        free = Classroom(None, History(), None)
        self.assertIn("course.queue", registered.drawing.index())
        self.assertNotIn("course.queue", free.drawing.index())
        self.assertNotIn("course.queue", json.dumps(free.schema()))
        first = free.begin({"board": {}})
        self.assertNotIn("kernel", json.dumps(first["drawingExamples"]))
        self.assertEqual(
            {s["function"]["name"] for s in free.schema()},
            {"board", "diagram", "observe", "plot"},
        )
