"""Approximate walking access from the door on an orthogonal lattice, in metres."""
from heapq import heappop, heappush
from math import ceil


def walking_access(room, items, clearance=.6):
    """A square walker must be able to stand alongside at least one edge.

    Missing entrances give unknown access, not an invented starting point.
    This is a planning heuristic, not a building-code assessment.
    """
    door = room.door
    if door is None:
        return None
    if door.width < clearance - 1e-9:
        return {item.id: None for item in items}
    r = clearance / 2
    step = max(.1, max(room.length, room.width) / 100)
    mid = door.position + door.width / 2
    sx, sy = {"north": (mid, r), "south": (mid, room.width-r),
              "west": (r, mid), "east": (room.length-r, mid)}[door.wall]

    def axis(limit, start):
        return sorted({round(r, 7), round(limit-r, 7), round(start, 7)} |
                      {round(r+k*step, 7) for k in range(ceil((limit-clearance)/step))
                       if r+k*step < limit-r})

    xs, ys = axis(room.length, sx), axis(room.width, sy)
    start = xs.index(round(sx, 7)), ys.index(round(sy, 7))
    rectangles = [(p.x, p.y, p.x+p.placed_width, p.y+p.placed_depth) for p in items]
    blocked = [(a-r+1e-8, b-r+1e-8, c+r-1e-8, d+r-1e-8) for a,b,c,d in rectangles]

    def route(rect):
        a,b,c,d = rect

        def gap(node):
            x,y = xs[node[0]], ys[node[1]]
            return max(a-x, x-c, 0), max(b-y, y-d, 0)

        queue = [(0, 0, start)]
        best = {start: 0}
        while queue:
            _, cost, node = heappop(queue)
            if cost > best[node]:
                continue
            dx,dy = gap(node)
            if min(dx,dy) < 1e-8 and max(dx,dy) <= r+step+1e-8:
                return round(cost, 3)
            i,j = node
            for u,v in ((i-1,j),(i+1,j),(i,j-1),(i,j+1)):
                if not (0 <= u < len(xs) and 0 <= v < len(ys)):
                    continue
                x0,x1 = sorted((xs[i],xs[u]))
                y0,y1 = sorted((ys[j],ys[v]))
                new = cost + x1-x0 + y1-y0
                if new >= best.get((u,v), float("inf")) - 1e-9:
                    continue
                # Test the swept segment, not only its endpoints.
                if any(x1>l and x0<h and y1>t and y0<k for l,t,h,k in blocked):
                    continue
                best[u,v] = new
                dx,dy = gap((u,v))
                estimate = max(0, dx+dy-r-step-1e-8)
                heappush(queue, (new+estimate, new, (u,v)))
        return None

    if any(l<sx<h and t<sy<k for l,t,h,k in blocked):
        return {p.id: None for p in items}
    return {p.id: route(rect) for p,rect in zip(items,rectangles)}
