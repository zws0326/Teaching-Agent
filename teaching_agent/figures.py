"""Typed, atomic edits to one drawing. Neither tool sees the student's text."""

from uuid import uuid4

from backend.charts import KINDS, formula, prepare

from .composition import FigureError, compose
from .intersections import crossings, measurements


def choice(*names):
    return {"type": "string", "enum": list(names)}


def rows(fields, count, required=()):
    return {
        "type": "array",
        "maxItems": count,
        "items": {
            "type": "object",
            "properties": fields,
            "required": list(required),
            "additionalProperties": False,
        },
    }


COLORS = ("blue", "orange", "green", "purple", "red", "ink")
KEY = {"type": "string", "minLength": 1, "maxLength": 48}
TINT = choice(*COLORS)
LABEL = {"type": "string", "maxLength": 32}
NUMBER = {"type": "number", "minimum": -1e9, "maximum": 1e9}
PAIR = {"type": "array", "items": NUMBER, "minItems": 2, "maxItems": 2}
POSITION = {"type": "number", "minimum": 0, "maximum": 100}
COMMON = {
    "target": {
        **KEY,
        "description": "新建填 new。续画、纠正、增删必须填已有图的板上 id，原位合并，仅传改变的部分。",
    },
    "title": LABEL,
    "remove": {
        "type": "array",
        "items": KEY,
        "uniqueItems": True,
        "description": "只列学生要删的部件 id。各系列、标记、注解相互独立，不顺带清理。删节点时自动去除失去端点的边。整图移除用 board。",
    },
    "focus": {
        "type": "array",
        "items": KEY,
        "description": "这一步要引导学生注意的部件 id，空数组取消强调。",
    },
    "place": choice("here", "above", "below", "end"),
    "anchor": KEY,
}
PLOT = dict(
    COMMON,
    kind=choice(*KINDS),
    xRange=PAIR,
    yRange=PAIR,
    xLabel=LABEL,
    yLabel=LABEL,
    categories={"type": "array", "items": LABEL, "maxItems": 24},
    binEdges={"type": "array", "items": NUMBER, "maxItems": 25},
    series=rows(
        {
            "id": KEY,
            "color": TINT,
            "name": LABEL,
            "expr": {"type": "string", "maxLength": 64},
            "points": {"type": "array", "items": PAIR, "maxItems": 160},
            "values": {"type": "array", "items": NUMBER, "maxItems": 24},
        },
        5,
    ),
    marks=rows(
        {"id": KEY, "x": NUMBER, "y": NUMBER, "label": LABEL, "color": TINT}, 16
    ),
    cross={
        "type": "array",
        "minItems": 2,
        "maxItems": 2,
        "items": KEY,
        "description": "给两个函数系列的 id，工具数值计算并标出视窗内交点，坐标回传。生成独立标记，之后可按 id 单独编辑。",
    },
)
POSITIVE = {"type": "integer", "minimum": 1}
TRIPLE = {"type": "array", "items": POSITIVE, "minItems": 3, "maxItems": 3}
NODE = {
    "id": KEY,
    "label": LABEL,
    "labelPosition": choice("inside", "above", "below"),
    "color": TINT,
    "shape": choice(
        "card",
        "text",
        "circle",
        "ellipse",
        "square",
        "rectangle",
        "diamond",
        "triangle",
        "pentagon",
        "hexagon",
        "polygon",
        "star",
        "point",
        "layer",
        "stack",
        "matrix",
    ),
    "units": {
        **POSITIVE,
        "description": "layer 神经元数，较宽的层显示省略号与实际数量。",
    },
    "dims": {
        **TRIPLE,
        "description": "stack 输入尺寸 [高,宽,通道]。后续层填 kernel 等由工具推算。",
    },
    "kernel": {
        **POSITIVE,
        "description": "方形窗口边长，配合唯一有尺寸的前驱自动推算输出。",
    },
    "stride": POSITIVE,
    "padding": {"type": "integer", "minimum": 0},
    "channels": {**POSITIVE, "description": "输出通道数，缺省继承前驱。"},
    "cells": {
        "type": "array",
        "minItems": 1,
        "items": {
            "type": "array",
            "minItems": 1,
            "items": {"type": ["number", "string"]},
        },
        "description": "matrix 的矩形数据，逐行填写。",
    },
    "region": {
        **TRIPLE,
        "description": "matrix 高亮方窗 [起始行,起始列,边长]，从 1 起。",
    },
    "unset": {
        "type": "array",
        "items": choice(
            "dims",
            "kernel",
            "stride",
            "padding",
            "channels",
            "cells",
            "region",
            "units",
            "x",
            "y",
        ),
        "description": "清除指定的可选参数。",
    },
    "sides": {"type": "integer", "minimum": 3, "maximum": 12},
    "x": POSITION,
    "y": POSITION,
    "size": {"type": "number", "minimum": 0.35, "maximum": 2},
    "rotate": {"type": "number", "minimum": -360, "maximum": 360},
}
EDGE = {
    "id": KEY,
    "from": KEY,
    "to": KEY,
    "color": TINT,
    "label": LABEL,
    "arrow": choice("end", "both", "none"),
    "dashed": {"type": "boolean"},
    "dense": {
        "type": "boolean",
        "description": "两个 layer 之间以一条可选中的边绘制全连接。",
    },
    "bend": {"type": "number", "minimum": -1, "maximum": 1},
}
GROUP = {
    "id": KEY,
    "label": LABEL,
    "color": TINT,
    "members": {"type": "array", "items": KEY, "uniqueItems": True, "minItems": 1},
}
DIAGRAM = dict(
    COMMON,
    layout=choice("auto", "row", "column", "cycle", "grid"),
    nodes=rows(NODE, 24, ["id"]),
    edges=rows(EDGE, 40),
    groups={
        "type": "array",
        "items": {
            "type": "object",
            "properties": GROUP,
            "required": ["id"],
            "additionalProperties": False,
        },
        "description": "有标题的分组框，members 引用当前图的节点或子组 id。",
    },
)

PLOT_HELP = """坐标系、函数和数据图。kind 默认 xy；函数写 series 的 id 和 expr（自变量 x，* / ^ + -、sqrt、sin、cos、tan、abs、ln、exp、pi）。精确数据用 points 的 [x,y]；分类图用 categories 及各系列 values，直方图用 binEdges 及频数。marks 标点，求两函数交点优先用 cross。已有部件填原 id 修改字段，新增用新的短 id；未提及的系列、点和坐标范围保留。"""
DIAGRAM_HELP = """画几何、示意图、流程、架构和循环。默认用手绘方框 card 把实物、概念或步骤的简短名称写在框内，解释留在讲解中。每个节点用短 id。画关系要给 edges，用 from 指向 to，按含义写简短的边标签 label。默认单向箭头，arrow=none 表示无向线，bend 控制曲度。可用 ellipse 圈出重点。优先自动布局，手工指定时 x、y 是从左上角起的 0 至 100 相对位置。旧 id 更新字段，新 id 添加。删节点会删相邻边。修改连接时更新边的端点或移除旧边后新增。"""


def public(figure):
    """The model receives editable source data, never the sampled paths."""
    result = dict(figure)
    result.pop("revision", None)
    if "series" in result:
        result["series"] = [
            {k: v for k, v in row.items() if k != "samples"} for row in result["series"]
        ]
    return result


def parts(figure):
    for name in ("series", "marks", "nodes", "edges", "groups"):
        yield from figure.get(name, [])


def _merge(previous, updates, removed, prefix, match=None):
    members = {p["id"]: dict(p) for p in previous if p["id"] not in removed}
    changed = set()
    for patch in updates:
        key = patch.get("id")
        if not key and match:
            key = next((k for k, v in members.items() if match(v, patch)), None)
        key = key or prefix + uuid4().hex[:6]
        if key in removed or key in changed:
            raise FigureError("conflicting_part_id")
        changed.add(key)
        base = members.get(key, {})
        if prefix == "s" and any(k in patch for k in ("expr", "points", "values")):
            base = {
                k: v for k, v in base.items() if k not in ("expr", "points", "values")
            }
        members[key] = {**base, **patch, "id": key}
    return list(members.values())


def _diagram(old, patch, removed):
    nodes = _merge(old.get("nodes", []), patch.get("nodes", []), removed, "n")
    if not 1 <= len(nodes) <= 24:
        raise FigureError("need_1_to_24_nodes")
    keys = {row["id"] for row in nodes}
    for node in nodes:
        node.setdefault("shape", "card")
        for field in node.pop("unset", []):
            node.pop(field, None)
        if node["shape"] in ("card", "text") and not node.get("label", "").strip():
            raise FigureError("missing_label")
        if ("x" in node) != ("y" in node):
            raise FigureError("need_x_and_y")

    def same_link(a, b):
        return a["from"] == b.get("from") and a["to"] == b.get("to")

    edges = _merge(
        old.get("edges", []), patch.get("edges", []), removed, "e", same_link
    )
    existing = {e["id"] for e in old.get("edges", [])}
    edited = {e.get("id") for e in patch.get("edges", [])}
    connected = []
    for edge in edges:
        ends = {edge.get("from"), edge.get("to")}
        if not ends <= keys:
            if ends & removed and edge["id"] in existing - edited:
                continue
            raise FigureError("edge_needs_existing_endpoints")
        edge.setdefault("arrow", "end")
        connected.append(edge)
    if len(connected) > 40:
        raise FigureError("too_many_edges")
    result = {
        "layout": patch.get("layout", old.get("layout", "auto")),
        "nodes": nodes,
        "edges": connected,
    }
    groups = _merge(old.get("groups", []), patch.get("groups", []), removed, "group")
    compose(result, groups, removed)
    return result


def _same_point(a, b):
    return a.get("x") == b.get("x") and a.get("y") == b.get("y")


def _plot(old, patch, removed):
    inputs = ("kind", "xRange", "yRange", "xLabel", "yLabel", "categories", "binEdges")
    params = {k: patch.get(k, old.get(k)) for k in inputs if k in patch or k in old}
    params.setdefault("kind", "xy")
    if old and old["kind"] != params["kind"]:
        raise FigureError("kind_mismatch")
    series = _merge(old.get("series", []), patch.get("series", []), removed, "s")
    marks = _merge(
        old.get("marks", []), patch.get("marks", []), removed, "p", _same_point
    )
    for row in series:
        if "color" not in row:
            used = {s.get("color") for s in series}
            row["color"] = next((c for c in COLORS if c not in used), "blue")

    def plain(row):
        return {k: v for k, v in row.items() if k not in ("id", "color")}

    compiled = prepare(
        dict(params, series=[plain(r) for r in series], marks=[plain(m) for m in marks])
    )
    data = compiled["chart"]
    if len(series) != len(data["series"]) or len(marks) != len(data["marks"]):
        raise FigureError("duplicate_series_or_mark")
    data["series"] = [
        dict(row, id=spec["id"], color=spec["color"])
        for spec, row in zip(series, data["series"])
    ]
    if "binEdges" in params:
        data["binEdges"] = params["binEdges"]
    if "cross" in patch:
        first, second = patch["cross"]
        functions = {s["id"]: s["expr"] for s in series if "expr" in s}
        if first == second or not {first, second} <= functions.keys():
            raise FigureError("need_two_function_ids")
        points = crossings(
            functions[first], functions[second], data["xRange"], data["yRange"]
        )
        if not points:
            raise FigureError("no_intersections_found_in_window")
        for x, y in points:
            if not any(_same_point(m, {"x": x, "y": y}) for m in marks):
                marks.append({"x": x, "y": y, "id": "p" + uuid4().hex[:6]})
    if len(marks) > 16:
        raise ValueError("chart_size")
    data["marks"] = marks
    if evidence := measurements(data):
        data["intersectionsInView"] = evidence
    return data


def edit(family, previous, patch):
    """Build a candidate without mutating the accepted image, even on failure."""
    old = public(previous) if previous else {}
    if previous and old["family"] != family:
        raise FigureError("wrong_figure_family")
    removed = set(patch.get("remove", []))
    if removed - {row["id"] for row in parts(old)}:
        raise FigureError("unknown_part_to_remove")
    content = (_plot if family == "plot" else _diagram)(old, patch, removed)
    ids = [row["id"] for row in parts(content)]
    if len(ids) != len(set(ids)):
        raise FigureError("part_ids_must_be_unique")
    focus = patch.get("focus", [])
    if set(focus) - set(ids):
        raise FigureError("unknown_focus_id")
    title = patch.get("title", old.get("title", ""))
    # The live key already typesets each expression. Do not turn a copy of
    # a formula into a separate heading which outlives the curve.
    if family == "plot" and title:
        expressions = {s["expr"] for s in content["series"] if "expr" in s}
        if expressions and formula(title).replace(" ", "") in {
            expr.replace(" ", "") for expr in expressions
        }:
            title = ""
    return dict(
        family=family,
        title=title,
        focus=focus,
        **content,
    )
