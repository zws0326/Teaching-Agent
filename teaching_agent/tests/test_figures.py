"""Structural and numerical contracts. Does not contact an LLM."""

import copy
import unittest

from teaching_agent.figures import FigureError, edit, public
from teaching_agent.intersections import crossings


class DrawingTest(unittest.TestCase):
    def test_numerical_evidence_does_not_draw_or_guess(self):
        first = edit(
            "plot",
            None,
            {
                "series": [{"id": "one", "expr": "3*x-2"}],
                "xRange": [-2, 5],
                "yRange": [-10, 15],
            },
        )
        over = edit("plot", first, {"series": [{"id": "two", "expr": "x^2"}]})
        self.assertEqual(over["marks"], [])
        self.assertEqual(over["xRange"], first["xRange"])
        self.assertEqual(over["series"][0], first["series"][0])
        self.assertEqual(
            over["intersectionsInView"],
            [
                {"xy": [1, 1], "approxSlopes": {"one": 3, "two": 2}},
                {"xy": [2, 4], "approxSlopes": {"one": 3, "two": 4}},
            ],
        )
        shown = edit("plot", over, {"cross": ["one", "two"]})
        self.assertEqual(len(shown["marks"]), 2)
        kept = edit("plot", shown, {"remove": ["one"]})
        self.assertEqual(kept["marks"], shown["marks"])
        self.assertEqual(kept["series"], [over["series"][1]])
        self.assertNotIn("samples", public(kept)["series"][0])
        self.assertNotIn("intersectionsInView", kept)

    def test_touch_pole_and_domain(self):
        pts = crossings("(x-0.375)^2+2", "2", [-3.5, 5], [-3, 5])
        self.assertEqual(len(pts), 1)
        self.assertAlmostEqual(pts[0][0], 0.375, 6)
        self.assertEqual(crossings("1/(x-0.37)", "0", [-5, 5], [-4, 4]), [])
        self.assertEqual(crossings("sqrt(x)", "1", [-4, 4], [0, 2]), [(1, 1)])
        self.assertEqual(crossings("x", "5", [-1, 1], [-6, 6]), [])

    def test_atomic_rejection(self):
        original = edit("plot", None, {"series": [{"id": "t", "expr": "sin(x)"}]})
        saved = copy.deepcopy(original)
        for patch in [
            {"series": [{"id": "t", "expr": "__import__('os')"}]},
            {"series": [{"id": "s", "expr": "sqrt(-1)"}]},
            {"remove": ["missing"]},
            {"marks": [{"x": 12345, "y": 0}]},
            {"cross": ["t", "missing"]},
        ]:
            with self.assertRaises(ValueError):
                edit("plot", original, patch)
            self.assertEqual(original, saved)

    def test_edit_graph_edges_and_nodes(self):
        original = edit(
            "diagram",
            None,
            {
                "nodes": [{"id": "a", "label": "测量"}, {"id": "b", "label": "估计"}],
                "edges": [
                    {"id": "a-b", "from": "a", "to": "b"},
                    {"id": "b-a", "from": "b", "to": "a"},
                ],
            },
        )
        revised = edit(
            "diagram",
            original,
            {
                "nodes": [{"id": "c", "label": "验证", "shape": "diamond"}],
                "edges": [
                    {"id": "b-a", "to": "c"},
                    {"id": "c-a", "from": "c", "to": "a"},
                ],
            },
        )
        self.assertEqual(original["edges"][1]["to"], "a")
        self.assertEqual(revised["edges"][1]["to"], "c")
        with self.assertRaises(FigureError):
            edit("diagram", original, {"edges": [{"id": "b-a", "to": "unknown"}]})
        removed = edit("diagram", revised, {"remove": ["b"]})
        self.assertEqual([e["id"] for e in removed["edges"]], ["c-a"])

    def test_edit_statistics(self):
        original = edit(
            "plot",
            None,
            {
                "kind": "bar",
                "categories": ["一", "二"],
                "series": [{"id": "n", "values": [2, 4]}],
            },
        )
        revised = edit(
            "plot",
            original,
            {"series": [{"id": "n", "values": [2, 3], "color": "green"}]},
        )
        self.assertEqual(revised["series"][0]["values"], [2, 3])
        self.assertEqual(revised["categories"], original["categories"])
        with self.assertRaises(ValueError):
            edit("plot", original, {"series": [{"id": "n", "values": [1]}]})
