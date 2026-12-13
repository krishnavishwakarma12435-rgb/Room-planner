"""Explainable, normalized layout scores. Hard constraints are checked separately."""
from math import hypot


def bounds(p):
    return p.x, p.y, p.x+p.placed_width, p.y+p.placed_depth


def gap(a, b):
    l,t,r,d = bounds(a)
    x,y,u,v = bounds(b)
    return max(0,l-u,x-r), max(0,t-v,y-d)


def components(room, items, preferences, routes=None):
    prefs = preferences or {}
    L,W = room.length, room.width
    walls, clear, use, pairs, light = [], [], [], [], []
    occupied = 0
    tables = [p for p in items if p.name.lower() in ('table','desk','dining table')]
    for p in items:
        x,y,u,v = bounds(p)
        name = p.name.lower()
        occupied += max(0,min(u,.65*L)-max(x,.35*L))*max(0,min(v,.65*W)-max(y,.35*W))
        if name not in ('chair','table','dining table'):
            walls.append(max(0, 1-min(x,y,L-u,W-v)/(min(L,W)/2)))
        # Free depth along the entire face. The model has no front-direction field.
        sides = [x,L-u,y,W-v]
        for q in items:
            if p is q:
                continue
            a,b,c,d = bounds(q)
            if min(v,d)>max(y,b)+1e-8:
                if c<=x+1e-8:
                    sides[0] = min(sides[0],x-c)
                if a>=u-1e-8:
                    sides[1] = min(sides[1],a-u)
            if min(u,c)>max(x,a)+1e-8:
                if d<=y+1e-8:
                    sides[2] = min(sides[2],y-d)
                if b>=v-1e-8:
                    sides[3] = min(sides[3],b-v)
        clear.append(min(1,max(sides)/.6))
        if name in ('wardrobe','desk','bed','chair','sofa'):
            depth = .9 if name in ('wardrobe','desk') else .6
            front = sides[2:] if p.placed_width>=p.placed_depth else sides[:2]
            use.append(max(0,min(1,max(front)/depth)))
        if tables and name in ('chair','sofa'):
            target = .16 if name=='chair' else .45
            values = []
            for t in tables:
                dx,dy = gap(p,t)
                aligned = min(dx,dy)<1e-8
                values.append(max(0,1-abs(hypot(dx,dy)-target)/.85)*(1 if aligned else .35))
            pairs.append(max(values))
        if name=='desk' and room.window:
            win = room.window
            mid = win.position+win.width/2
            wx,wy = {'north':(mid,0),'south':(mid,W),'east':(L,mid),'west':(0,mid)}[win.wall]
            distance = hypot(max(0,x-wx,wx-u), max(0,y-wy,wy-v))
            light.append(max(0,1-max(0,distance-.65)/max(L,W)))
    parts = {}
    def add(key, values, weight):
        if values and weight:
            parts[key] = (sum(values)/len(values), weight)
    add('clearance',clear,20)
    add('usable_side',use,15)
    add('relationships',pairs,30 if prefs.get('group_furniture',True) else 8)
    add('desk_window_proximity',light,10)
    add('wall_use',walls,10 if prefs.get('prefer_walls',True) else 0)
    add('open_center',[max(0,1-occupied/(.09*L*W))],10 if prefs.get('keep_center_open',True) else 0)
    if routes is not None:
        add('door_access',[value is not None for value in routes.values()],30)
    return parts


def score_layout(room, furniture, preferences=None, routes=None):
    items = list(furniture)
    if not items:
        return 0.0
    parts = components(room,items,preferences,routes)
    total = sum(weight for _,weight in parts.values())
    raw = sum(value*weight for value,weight in parts.values())
    return round(max(0,min(100,100*raw/total)),2)
