"""Geometry-independent facts for editable graph components."""

from graphlib import CycleError, TopologicalSorter


class FigureError(ValueError):
    pass


def groups_in_order(groups, keys, removed):
    """Resolve nested enclosures without duplicating their content."""
    by_id = {g["id"]: g for g in groups}
    discarded = set(removed)
    try:
        order = TopologicalSorter(
            {g["id"]: [k for k in g.get("members", ()) if k in by_id] for g in groups}
        ).static_order()
        ordered = []
        for ident in order:
            group = by_id[ident]
            if not group.get("members"):
                raise FigureError("group_needs_members")
            members = [k for k in group["members"] if k not in discarded]
            if not members:
                discarded.add(ident)
                continue
            if set(members) - keys:
                raise FigureError("unknown_group_member")
            keys.add(ident)
            ordered.append({**group, "members": members})
        return ordered
    except CycleError as exc:
        raise FigureError("cyclic_group") from exc


def compose(diagram, groups, removed):
    nodes = {n["id"]: n for n in diagram["nodes"]}
    if groups:
        visible = groups_in_order(groups, set(nodes), removed)
        if visible:
            diagram["groups"] = visible

    incoming = {k: set() for k in nodes}
    for edge in diagram["edges"]:
        incoming[edge["to"]].add(edge["from"])
    sizes = {}
    pending = {}
    for ident, node in nodes.items():
        kind = node["shape"]
        if kind == "layer":
            node.setdefault("units", 4)
        if kind == "matrix":
            cells = node.get("cells")
            if not cells or len({len(r) for r in cells}) != 1:
                raise FigureError("matrix_needs_rectangular_cells")
            if region := node.get("region"):
                row, col, side = region
                if row + side - 1 > len(cells) or col + side - 1 > len(cells[0]):
                    raise FigureError("region_outside_matrix")
        if node.get("kernel"):
            pending[ident] = node
        elif "dims" in node:
            sizes[ident] = node["dims"]

    # Evaluate only unambiguous spatial dependencies. Cycles, joins and
    # qualitative sketches can be displayed without inventing dimensions.
    while pending:
        progress = False
        for ident, node in list(pending.items()):
            source = incoming[ident]
            if len(source) != 1 or not source.issubset(sizes):
                continue
            h, w, c = sizes[next(iter(source))]
            offset = 2 * node.get("padding", 0) - node["kernel"]
            step = node.get("stride", 1)
            out = [(length + offset) // step + 1 for length in (h, w)]
            if min(out) < 1:
                raise FigureError("kernel_larger_than_padded_input")
            sizes[ident] = [*out, node.get("channels", c)]
            del pending[ident]
            progress = True
        if not progress:
            break
    if sizes:
        diagram["sizes"] = sizes
    if pending:
        diagram["undeterminedSizes"] = list(pending)


def spatial_steps(diagram):
    """Within one graph, distinguish the effect of a layer from a before/after edit."""
    sizes = diagram.get("sizes", {})
    if not sizes:
        return []
    sources = {e["to"]: e["from"] for e in diagram["edges"]}
    steps = []
    for node in diagram["nodes"]:
        ident = node["id"]
        parent = sources.get(ident)
        if "kernel" not in node or ident not in sizes or parent not in sizes:
            continue
        start, end = sizes[parent], sizes[ident]
        steps.append(
            {
                "layer": ident,
                "from": parent,
                "input": start,
                "output": end,
                "outputMinusInput": [b - a for a, b in zip(start, end, strict=True)],
            }
        )
    return steps
