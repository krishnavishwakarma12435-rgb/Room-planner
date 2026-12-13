"""Bounded multi-start optimization on top of the existing CSP."""
from random import Random
from .constraints import is_valid_layout
from .grouping import grouped_layout
from .hill_climbing import hill_climb
from .routes import walking_access
from .scoring import components, score_layout


def optimize(room, items, initial, prefs):
    seeds = [initial]
    grouped = None
    if prefs.get('group_furniture'):
        grouped = grouped_layout(room, items, initial, prefs)
        if grouped != initial:
            seeds.append(grouped)
    rng = Random(42)
    # Two reproducible random restarts. Start from a feasible layout every time.
    if len(items) <= 12:
        for _ in range(2):
            seed = list(initial)
            for i in rng.sample(range(len(seed)),len(seed)):
                p = seed[i]
                for _ in range(6):
                    q = p.placed(0,0,bool(rng.randrange(2)))
                    if q.placed_width>room.length or q.placed_depth>room.width:
                        continue
                    q = q.placed(round(rng.uniform(0,room.length-q.placed_width),3),
                                 round(rng.uniform(0,room.width-q.placed_depth),3),q.rotated)
                    trial = seed[:i]+[q]+seed[i+1:]
                    if is_valid_layout(room,trial):
                        seed = trial
                        break
            if seed not in seeds:
                seeds.append(seed)
    candidates = [initial]
    for seed in seeds:
        improved = hill_climb(room, seed, prefs, max_iterations=12 if len(items)<=8 else 3)
        if improved not in candidates:
            candidates.append(improved)
    if grouped is not None and grouped not in candidates:
        candidates.append(grouped)
    # Run A* only on finalists, not on every move. Prefer reachable furniture.
    results = []
    for layout in candidates:
        routes = walking_access(room,layout)
        count = sum(v is not None for v in (routes or {}).values())
        score = score_layout(room,layout,prefs,routes)
        results.append((count, grouped is not None and grouped != initial and layout == grouped,
                        score,layout,routes))
    _,_,score,layout,routes = max(results,key=lambda row: row[:3])
    detail = {k:{'percent':round(100*v,2),'weight':w}
              for k,(v,w) in components(room,layout,prefs,routes).items()}
    return layout,score,detail,routes
