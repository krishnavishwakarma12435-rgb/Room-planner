"""Optional furniture-group proposals constrained by the same room geometry."""
from .constraints import is_valid_layout
from .scoring import score_layout


def grouped_layout(room, items, fallback, preferences):
    """Try functional arrangements, retaining the CSP result when no group fits."""
    by_name = {}
    for item in items:
        by_name.setdefault(item.name.lower(), []).append(item)
    chairs = by_name.get("chair", [])
    l, w = room.length, room.width
    proposals = []

    def consider(*pieces):
        if len(pieces) == len(items) and is_valid_layout(room, pieces):
            proposals.append({piece.id: piece for piece in pieces})

    if "table" in by_name and 1 <= len(chairs) <= 4:
        table = by_name["table"][0]
        sofa = by_name.get("sofa", [None])[0]
        for x in (l/2, l*.42, l*.58):
            for y in (w/2, w*.43, w*.57):
                pieces = [table.placed(x-table.width/2, y-table.depth/2, False)]
                if sofa:
                    pieces.append(sofa.placed(x-sofa.width/2, y-table.depth/2-.48-sofa.depth, False))
                for chair, side in zip(chairs, ("left", "right", "bottom", "top")):
                    if side in ("left", "right"):
                        cx = x + (table.width/2 + chair.depth/2 + .14) * (-1 if side=="left" else 1)
                        pieces.append(chair.placed(cx-chair.depth/2, y-chair.width/2, True))
                    else:
                        cy = y + (table.depth/2 + chair.depth/2 + .14) * (-1 if side=="top" else 1)
                        pieces.append(chair.placed(x-chair.width/2, cy-chair.depth/2, False))
                consider(*pieces)
    elif all(k in by_name for k in ("bed", "desk", "wardrobe")) and len(chairs)<=1:
        bed, desk, cabinet = (by_name[k][0] for k in ("bed", "desk", "wardrobe"))
        rotated = bed.width > bed.depth
        bed_span = min(bed.width, bed.depth)
        for x in (l*.5, l*.46, l*.54):
            for left, right in ((desk, cabinet), (cabinet, desk)):
                pieces = [bed.placed(x-bed_span/2, 0, rotated),
                          left.placed(.06, 0, False),
                          right.placed(l-right.width-.06, 0, False)]
                if chairs:
                    chair = chairs[0]
                    desk_x = next(p.x for p in pieces if p.id == desk.id)
                    pieces.append(chair.placed(desk_x+(desk.width-chair.width)/2,
                                               desk.depth+.12, False))
                consider(*pieces)
    if not proposals:
        return fallback
    best = max(proposals, key=lambda p: score_layout(room, p.values(), preferences))
    return [best[item.id] for item in items]
