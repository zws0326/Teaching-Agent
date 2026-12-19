"""Compile classroom chart data. Only bounded numbers and labels reach the board."""

import ast
import math
import operator
import re

from .chart_values import item, safe

KINDS = ("xy", "line", "scatter", "bar", "histogram", "pie")
PAIR = {"type": "array", "items": {"type": "number"}, "minItems": 2, "maxItems": 2}
TEXT = {"type": "string"}
TOOL = {
    "type": "function",
    "name": "chart",
    "description": (
        "按数值作图。新图用 mode=new 和 kind，空坐标系用 xy。函数传 series 的 expr 如 2*x+1、x^2、sin(x)，"
        "散点或折线用 points 的 [x,y] 数组。统计图用 categories 和各系列 values，"
        "直方图必填 binEdges（连续的等宽分组边界）及一组 values（频数）。"
        "函数只传 expr，不重复传采样点。坐标图用 marks 标点。同图加曲线、点或系列用 mode=append，只传新增数据，沿用原轴与分类。"
        "不清楚当前图时用 mode=read 只读，多图追加需带查询所得 target。操作等回执，不要复述工具状态。"
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "mode": {"type": "string", "enum": ["new", "append", "read"]},
            "target": {
                "type": "string",
                "description": "只填查询返回的 @c 引用。唯一在视窗内的图可省略或填 current。",
            },
            "kind": {"type": "string", "enum": list(KINDS)},
            "title": TEXT,
            "xLabel": TEXT,
            "yLabel": TEXT,
            "xRange": PAIR,
            "yRange": PAIR,
            "categories": {
                "type": "array",
                "items": TEXT,
                "description": "柱状、扇形、分类折线图的横轴或类别名称，须与 values 一一对应。",
            },
            "binEdges": {
                "type": "array",
                "items": {"type": "number"},
                "description": "直方图按升序给出 n+1 个边界，对应 n 个频数。",
            },
            "series": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "name": TEXT,
                        "expr": TEXT,
                        "points": {"type": "array", "items": PAIR},
                        "values": {"type": "array", "items": {"type": "number"}},
                    },
                },
            },
            "marks": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {"label": TEXT, "x": {"type": "number"}, "y": {"type": "number"}},
                    "required": ["x", "y"],
                },
            },
        },
    },
}

_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: math.pow,
}
_FUNCS = {
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "sqrt": math.sqrt,
    "log": math.log,
    "ln": math.log,
    "exp": math.exp,
    "abs": abs,
}
_STEPS = 120


def feedback(error):
    """Return a repair instruction without echoing untrusted values."""
    return {
        "chart_bins": "直方图需要等距递增的 binEdges，边界数量比 series[0].values 频数多一。",
        "chart_categories": "柱状图、饼图、分类折线须给 categories 和对应的 series[].values。直方图给 binEdges 和频数，坐标标记仅用于连续坐标图。",
        "chart_length": "每组 series 的 values 数量要与类别或分组数量一致。",
        "chart_append": "追加时沿用现有图的类型和分类。只提交新增的 series 或 marks。",
        "chart_single": "此图只支持一个系列，未改变原图。需要比较多组时请先征得同意另作合适的图。",
        "chart_size": "每幅图最多 5 个系列、16 个标记和 24 个分类。原图未改。",
        "chart_series": "每个系列只选一种数据。函数用 expr，数值点用 points，分类数据用 values。",
        "chart_conflict": "所给点与表达式不一致，未作图。请按题设核实，函数只传 expr，单独标注另用 marks。",
        "point_outside": "标记在坐标范围外。请扩大 xRange 或 yRange 后重新提交。",
        "chart_formula": "expr 只写关于 x 的算式，乘法写 *，幂写 ^。可用 sin、cos、sqrt、abs、ln 等函数。",
        "chart_domain": "区间内可绘制的函数值不足，请检查定义域。",
        "chart_bounds": "坐标范围需要两个严格递增的有限数值。",
    }.get(str(error), "图表参数无效。请核对图的类型、数值与范围。")


def number(n):
    if type(n) not in (int, float) or not (-1e9 <= n <= 1e9):
        raise ValueError("chart_number")
    return n


def pair(v):
    if not isinstance(v, list) or len(v) != 2:
        raise ValueError("chart_pair")
    return number(v[0]), number(v[1])


def _compile(node):
    """Build a numeric function from a small arithmetic grammar. Never eval text."""
    if isinstance(node, ast.Constant):
        value = float(number(node.value))
        return lambda x: value
    if isinstance(node, ast.Name):
        if node.id == "x":
            return lambda x: x
        if node.id in ("pi", "e"):
            return lambda x: math.pi if node.id == "pi" else math.e
    if isinstance(node, ast.BinOp) and type(node.op) in _OPS:
        left, right, op = _compile(node.left), _compile(node.right), _OPS[type(node.op)]
        return lambda x: op(left(x), right(x))
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
        factor = -1 if isinstance(node.op, ast.USub) else 1
        operand = _compile(node.operand)
        return lambda x: factor * operand(x)
    if (
        isinstance(node, ast.Call)
        and isinstance(node.func, ast.Name)
        and node.func.id in _FUNCS
        and len(node.args) == 1
        and not node.keywords
    ):
        func, arg = _FUNCS[node.func.id], _compile(node.args[0])
        return lambda x: func(arg(x))
    raise ValueError("chart_formula")


def formula(expr):
    """Normalise mathematical notation, never interpret a student utterance."""
    clean = safe(expr, 64).strip().lower()
    clean = re.sub(r"^(?:y|f\(x\))\s*=\s*", "", clean)
    clean = clean.translate(
        str.maketrans({"π": "pi", "×": "*", "÷": "/", "−": "-", "²": "^2", "³": "^3"})
    )
    return re.sub(r"(?<=[\d)])\s*(?=x\b|\(|pi\b|(?:sin|cos|tan|sqrt|log|ln|abs|exp)\()", "*", clean)


def evaluator(expr):
    source = formula(expr).replace("^", "**")
    try:
        tree = ast.parse(source, mode="eval")
    except SyntaxError as exc:
        raise ValueError("chart_formula") from exc
    if sum(1 for _ in ast.walk(tree)) > 72:
        raise ValueError("chart_complexity")
    return _compile(tree.body)


def sample(expr, bounds):
    func = evaluator(expr)
    a, b = pair(bounds)
    out = []
    for i in range(_STEPS + 1):
        try:
            y = number(func(a + (b - a) * i / _STEPS))
            out.append(round(y, 7))
        except (ValueError, ArithmeticError):
            out.append(None)  # A pole or a gap in the real domain.
    if sum(v is not None for v in out) < 2:
        raise ValueError("chart_domain")
    return out


def check_examples(expr, points):
    """A continuous function can arrive with its own illustrative table.
    Verify every supplied pair at that exact x, never interpolate samples
    or silently replace inconsistent data with a guessed function."""
    if not isinstance(points, list) or len(points) > 160:
        raise ValueError("chart_points")
    fn = evaluator(expr)
    for point in points:
        x, y = pair(point)
        try:
            matches = math.isclose(number(fn(x)), y, rel_tol=1e-12, abs_tol=5e-8)
        except (ValueError, ArithmeticError):
            matches = False
        if not matches:
            raise ValueError("chart_conflict")


def validate(chart):
    if not isinstance(chart, dict) or set(chart) - (
        TOOL["parameters"]["properties"].keys() - {"title", "mode", "target"}
    ):
        raise ValueError("chart_fields")
    kind = chart.get("kind")
    if kind not in KINDS:
        raise ValueError("chart_type")
    for axis in ("x", "y"):
        lo, hi = pair(chart[axis + "Range"])
        if hi - lo < 1e-6:
            raise ValueError("chart_bounds")
        safe(chart[axis + "Label"], 20)
    ylo, yhi = chart["yRange"]
    names, rows, marks = chart["categories"], chart["series"], chart["marks"]
    for data, size in ((names, 24), (rows, 5), (marks, 16)):
        if not isinstance(data, list) or len(data) > size:
            raise ValueError("chart_size")
    if kind != "xy" and not rows:
        raise ValueError("chart_empty")
    if kind in ("pie", "histogram") and len(rows) != 1:
        raise ValueError("chart_series")
    if (
        kind in ("bar", "pie", "histogram")
        and not names
        or names
        and (kind in ("xy", "scatter") or marks)
    ):
        raise ValueError("chart_categories")
    for name in names:
        safe(name, 24)
    for mark in marks:
        if not isinstance(mark, dict) or set(mark) - {"x", "y", "label"}:
            raise ValueError("chart_mark")
        for axis in ("x", "y"):
            lo, hi = chart[axis + "Range"]
            if not lo <= number(mark[axis]) <= hi:
                raise ValueError("point_outside")
        if "label" in mark:
            safe(mark["label"], 24)
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError("chart_data")
        if "name" in row:
            safe(row["name"], 32)
        fields = row.keys() - {"name"}
        if names and fields == {"values"}:
            data = row["values"]
            if not isinstance(data, list) or len(data) != len(names):
                raise ValueError("chart_length")
            low = min(number(v) for v in data)
            if kind != "pie" and (low < ylo or max(data) > yhi):
                raise ValueError("point_outside")
            if kind in ("bar", "histogram") and not ylo <= 0 <= yhi:
                raise ValueError("chart_bounds")
            if kind in ("pie", "histogram") and (low < 0 or not any(data)):
                raise ValueError("chart_frequency")
        elif not names and fields == {"points"}:
            data = row["points"]
            if not isinstance(data, list) or not 1 <= len(data) <= 160:
                raise ValueError("chart_points")
            for p in data:
                x, y = pair(p)
                if not (chart["xRange"][0] <= x <= chart["xRange"][1] and ylo <= y <= yhi):
                    raise ValueError("point_outside")
        elif kind == "xy" and fields == {"expr", "samples"}:
            if row["samples"] != sample(row["expr"], chart["xRange"]):
                raise ValueError("chart_curve")
            if not any(v is not None and ylo <= v <= yhi for v in row["samples"]):
                raise ValueError("point_outside")
        else:
            raise ValueError("chart_series")


def _bounds(numbers, default):
    if not numbers:
        return default
    low, high = min(0, *numbers), max(0, *numbers)
    gap = (high - low or 1) * 0.1
    return [round(low - gap, 7), round(high + gap, 7)]


def structured_numbers(value):
    """Canonicalize the integral JSON numbers in a validated plot."""
    if isinstance(value, dict):
        return {k: structured_numbers(v) for k, v in value.items()}
    if isinstance(value, list):
        return [structured_numbers(v) for v in value]
    return int(value) if isinstance(value, float) and value.is_integer() else value


def series_key(row):
    """Structural equality of formulas without algebraic simplification.

    A legend may have changed between a native attempt and its correction.
    Equal counts in differently named cohorts, on the other hand, can be
    meaningful, so keep the label for data series.
    """
    if "expr" in row:
        tree = ast.parse(formula(row["expr"]).replace("^", "**"), mode="eval")
        for part in ast.walk(tree):
            if isinstance(part, ast.Constant):
                part.value = structured_numbers(number(part.value))
        return "expr", ast.dump(tree)
    return "data", row


def prepare(args, previous=None):
    if set(args) - (TOOL["parameters"]["properties"].keys() - {"target"}):
        raise ValueError("chart_fields")
    mode = args.get("mode", "new")
    if mode != ("append" if previous else "new"):
        raise ValueError("chart_mode")
    prior = previous["chart"] if previous else {}
    kind = args.get("kind", prior.get("kind"))
    if kind not in KINDS:
        raise ValueError("chart_type")
    if not isinstance(args.get("series", []), list) or not isinstance(args.get("marks", []), list):
        raise ValueError("chart_series")
    # The coordinate system belongs to the plot. A line and a collection
    # of markers are series on those axes, not a new category chart.
    if (
        kind in ("line", "scatter")
        and not args.get("categories")
        and (prior.get("kind") == "xy" or any("expr" in r for r in args.get("series", [])))
    ):
        kind = "xy"
    if prior and (kind != prior["kind"] or not (args.get("series") or args.get("marks"))):
        raise ValueError("chart_append")
    if prior and kind in ("pie", "histogram"):
        raise ValueError("chart_single")
    defaults = {
        "xy": "直角坐标系",
        "scatter": "散点图",
        "bar": "柱状图",
        "line": "折线图",
        "pie": "扇形图",
        "histogram": "直方图",
    }
    title = previous["text"] if previous else args.get("title") or defaults[kind]
    if prior and "categories" in args and args["categories"] != prior["categories"]:
        raise ValueError("chart_categories")
    if "binEdges" in args:
        edges = args["binEdges"]
        if kind != "histogram" or not isinstance(edges, list) or not 2 <= len(edges) <= 25:
            raise ValueError("chart_bins")
        widths = [number(b) - number(a) for a, b in zip(edges, edges[1:])]
        if widths[0] <= 0 or any(not math.isclose(v, widths[0]) for v in widths):
            raise ValueError("chart_bins")
        args = {**args, "categories": [f"{a:g}–{b:g}" for a, b in zip(edges, edges[1:])]}
    elif kind == "histogram" and not args.get("categories"):
        raise ValueError("chart_bins")
    rows = list(prior.get("series", []))
    for row in args.get("series", []):
        if not isinstance(row, dict) or set(row) - {"expr", "points", "values", "name"}:
            raise ValueError("chart_series")
        if "expr" in row:
            if set(row) - {"expr", "name", "points"}:
                raise ValueError("chart_series")
            if "name" in row:
                safe(row["name"], 32)
            row = {**row, "expr": formula(row["expr"])}
            if "points" in row:
                check_examples(row["expr"], row.pop("points"))
        elif "points" in row:
            if not isinstance(row["points"], list):
                raise ValueError("chart_points")
            for point in row["points"]:
                pair(point)
        elif "values" in row:
            if not isinstance(row["values"], list):
                raise ValueError("chart_length")
            for value in row["values"]:
                number(value)
        try:
            key = series_key(row)
        except SyntaxError as exc:
            raise ValueError("chart_formula") from exc
        if not any(series_key(r) == key for r in rows):
            rows.append(row)
    marks = list(prior.get("marks", []))
    for mark in args.get("marks", []):
        if not isinstance(mark, dict):
            raise ValueError("chart_mark")
        number(mark.get("x"))
        number(mark.get("y"))
        if mark not in marks:
            marks.append(mark)
    if len(rows) > 5 or len(marks) > 16:
        raise ValueError("chart_size")
    points = [pair(p) for r in rows for p in r.get("points", [])]
    points.extend((number(m["x"]), number(m["y"])) for m in marks)
    xvalues = [p[0] for p in points]
    if kind == "xy" and any("expr" in r for r in rows):
        xvalues.extend([-5, 5])
    # An additive call cannot change the meaning, scale or sampling grid
    # of existing data. Redundant defaults sometimes accompany an append.
    x = prior.get("xRange") or args.get("xRange", _bounds(xvalues, [-5, 5]))
    categories = args.get("categories", prior.get("categories", []))
    ys = [p[1] for p in points]
    curves = []
    series = []
    for row in rows:
        if "expr" in row and "samples" not in row:
            values = sample(row["expr"], x)
            row = {**row, "samples": values}
            curves.extend(v for v in values if v is not None)
        ys.extend(number(v) for v in row.get("values", []))
        series.append(row)
    y = prior.get("yRange") or args.get("yRange", _bounds(ys + curves, [-5, 5]))
    if kind in ("bar", "histogram") and "yRange" not in args and not prior and min(ys or [0]) >= 0:
        y[0] = 0
    chart = dict(
        kind=kind,
        xRange=x,
        yRange=y,
        series=series,
        categories=categories,
        marks=marks,
        xLabel=prior.get("xLabel", args.get("xLabel", "x")),
        yLabel=prior.get("yLabel", args.get("yLabel", "y")),
    )
    validate(chart)
    if previous:
        return {**previous, "text": safe(title, 32), "chart": chart}
    return item("chart", title, zone="center", chart=chart)


def summary(chart, limit=180):
    """Bounded semantic data, never the sampled polylines. Trim at a datum
    boundary instead of changing a sign, formula, name or coordinate."""

    def pack(values, count):
        labels = [str(v).replace(" ", "") if not isinstance(v, str) else v for v in values[:count]]
        if len(values) > count:
            labels.append(f"…共{len(values)}项")
        return "[" + ",".join(labels) + "]"

    parts = [chart["kind"]]
    for axis in ("x", "y"):
        name = chart[axis + "Label"]
        part = axis + (f"({name})" if name != axis else "")
        if not chart["categories"] or (axis == "y" and chart["kind"] != "pie"):
            part += "=" + pack(chart[axis + "Range"], 2)
        parts.append(part)
    if chart["categories"]:
        parts.append("分类" + pack(chart["categories"], 10))
    for row in chart["series"]:
        label = row.get("name", "")
        if "expr" in row:
            datum = "y=" + row["expr"]
            if label and formula(label) == formula(row["expr"]):
                label = ""
        elif "values" in row:
            datum = pack(row["values"], 10)
        else:
            datum = pack(row["points"], 6)
        parts.append((label + " " if label and label != datum else "") + datum)
    for m in chart["marks"]:
        parts.append(f"{m.get('label', '')}({m['x']},{m['y']})")
    out = parts[0]
    for part in parts[1:]:
        if len(out) + len(part) + 1 > limit - 1:
            return out + "…"
        out += " " + part
    return out
