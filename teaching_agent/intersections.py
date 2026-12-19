"""Numerical intersections within a plotted window. No model or language inputs."""

import math
from itertools import combinations, pairwise

from backend.charts import evaluator, number


def crossings(left, right, x_range, y_range):
    f, g = evaluator(left), evaluator(right)
    a, b = x_range
    low, high = y_range

    def difference(x):
        try:
            return number(f(x)) - number(g(x))
        except (ValueError, ArithmeticError):
            return math.nan

    # Only keep roots confirmed against both original functions. In particular,
    # opposite signs on either side of a pole do not make an intersection.
    found = []

    def consider(x):
        try:
            y, z = number(f(x)), number(g(x))
        except (ValueError, ArithmeticError):
            return
        if not math.isclose(y, z, abs_tol=1e-9, rel_tol=1e-12):
            return
        if low - 1e-10 <= y <= high + 1e-10:
            point = (round(x, 9), round((y + z) / 2, 9))
            if not any(abs(x - p[0]) < max(1e-9, (b - a) * 1e-9) for p in found):
                found.append(point)

    steps = 1024
    xs = [a + (b - a) * i / steps for i in range(steps + 1)]
    ds = [difference(x) for x in xs]
    if any(u == v == 0 for u, v in pairwise(ds)):
        raise ValueError("non_isolated_intersections")
    for i, (x, d) in enumerate(zip(xs, ds)):
        if not math.isfinite(d):
            continue
        if d == 0:
            consider(x)
        elif i and d * ds[i - 1] < 0:
            lo, hi = xs[i - 1], x
            for _ in range(56):
                mid = (lo + hi) / 2
                if difference(mid) * d > 0:
                    hi = mid
                else:
                    lo = mid
            consider((lo + hi) / 2)
        elif (
            0 < i < steps
            and abs(d) < abs(ds[i - 1])
            and abs(d) <= abs(ds[i + 1])
            and d * ds[i + 1] > 0
        ):
            # A tangent can touch zero with no sign change. Bracket a local
            # minimum of the residual, then test it just like a crossing.
            lo, hi = xs[i - 1], xs[i + 1]
            for _ in range(56):
                p = (2 * lo + hi) / 3
                q = (lo + 2 * hi) / 3
                if abs(difference(p)) < abs(difference(q)):
                    hi = q
                else:
                    lo = p
            consider((lo + hi) / 2)
        if len(found) > 16:
            raise ValueError("chart_size")
    return sorted(found)


def local_slope(f, x):
    """A cusp, endpoint or unstable estimate must not be reported as a derivative."""
    h = 1e-5 * max(1, abs(x))
    try:
        v = number(f(x))
        left = (v - number(f(x - h))) / h
        right = (number(f(x + h)) - v) / h
    except (ValueError, ArithmeticError):
        return None
    if math.isclose(left, right, rel_tol=1e-4, abs_tol=1e-4):
        return round((left + right) / 2, 6)
    return None


def measurements(chart):
    """Numerical evidence only. Computing a fact never creates a visible mark."""
    functions = [s for s in chart["series"] if "expr" in s]
    readings = []
    for a, b in combinations(functions, 2):
        try:
            points = crossings(a["expr"], b["expr"], chart["xRange"], chart["yRange"])
        except ValueError:
            continue
        if not points:
            continue
        f, g = evaluator(a["expr"]), evaluator(b["expr"])
        for x, y in points:
            slopes = {a["id"]: local_slope(f, x), b["id"]: local_slope(g, x)}
            readings.append({"xy": [x, y], "approxSlopes": slopes})
            if len(readings) >= 16:
                return readings
    return readings
