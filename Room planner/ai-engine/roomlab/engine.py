"""Bounded backtracking for alternative layouts, with Room Planner scoring."""
from dataclasses import asdict
from math import isfinite
from .core.room import Room
from .core.furniture import Furniture
from .core.constraints import is_valid_layout
from .core.routes import walking_access
from .core.scoring import components, score_layout, suggested_fronts
from .core.hill_climbing import hill_climb

def number(x,low,high):
    if type(x) not in (float,int) or not low<=x<=high or not isfinite(x):
        raise ValueError(f'Enter a value between {low} and {high}.')
    return x

def candidates(room,item):
    def axis(limit):
        if limit < -1e-8: return []
        return sorted({0,round(max(0,limit),5),round(max(0,limit)/2,5),
                       *(k/4 for k in range(1,int(limit*4)+1))})
    for turn in (False,True):
        if turn and item.width==item.depth: continue
        p=item.placed(0,0,turn)
        for x in axis(room.length-p.placed_width):
            for y in axis(room.width-p.placed_depth):
                q=p.placed(x,y)
                if is_valid_layout(room,[q]): yield q

def separated(a,b):
    return (a.x+a.placed_width<=b.x+1e-8 or b.x+b.placed_width<=a.x+1e-8 or
            a.y+a.placed_depth<=b.y+1e-8 or b.y+b.placed_depth<=a.y+1e-8)

def find(pools,mode,room):
    budget=260
    def priority(p):
        x,y=p.x+p.placed_width/2,p.y+p.placed_depth/2
        edge=min(p.x,p.y,room.length-p.x-p.placed_width,room.width-p.y-p.placed_depth)
        return (round(edge,5),((x,y),(-x,-y),(y,-x),(-y,x))[mode])
    def search(pool,placed):
        nonlocal budget
        if not pool: return placed
        key=min(pool,key=lambda i:len(pool[i]))
        for p in pool[key]:
            if budget<=0: break
            budget-=1
            nxt={}
            for i,options in pool.items():
                if i==key: continue
                nxt[i]=[q for q in options if separated(p,q)]
                if not nxt[i]: break
            else:
                result=search(nxt,placed+[p])
                if result: return result
        return None
    return search({k:sorted(v,key=priority) for k,v in pools.items()},[])

def align(items):
    sofa=next((p for p in items if p.name=='Sofa'),None)
    tv=next((p for p in items if p.name=='TV Unit'),None)
    if not sofa or not tv or sofa.rotated!=tv.rotated: return None
    a,b=sofa,tv
    if a.rotated:
        if a.x>b.x: a,b=b,a
        l,r=a.y,a.y+a.placed_depth
        u,v=b.y,b.y+b.placed_depth
        gap=b.x-a.x-a.placed_width
        band=(a.x+a.placed_width,max(l,u),b.x,min(r,v))
        sides=('east','west')
    else:
        if a.y>b.y: a,b=b,a
        l,r=a.x,a.x+a.placed_width
        u,v=b.x,b.x+b.placed_width
        gap=b.y-a.y-a.placed_depth
        band=(max(l,u),a.y+a.placed_depth,min(r,v),b.y)
        sides=('south','north')
    if gap<.8 or min(r,v)-max(l,u)<.5*min(r-l,v-u): return None
    x,y,X,Y=band
    if any(p not in (a,b) and p.x<X and p.x+p.placed_width>x and p.y<Y and p.y+p.placed_depth>y for p in items):
        return None
    return {a.id:sides[0],b.id:sides[1]}

def plan(data):
    if not isinstance(data,dict): raise ValueError('Expected a project.')
    raw=data.get('room')
    if not isinstance(raw,dict): raise ValueError('Missing room.')
    number(raw.get('length'),3,12);number(raw.get('width'),3,12)
    room=Room.from_dict(raw)
    if not room.door: raise ValueError('Choose an entrance.')
    if room.door.width<.6: raise ValueError('Entrance is too narrow for the 0.6 m route check.')
    furniture=data.get('items')
    if not isinstance(furniture,list) or not 1<=len(furniture)<=10: raise ValueError('Use 1 to 10 pieces.')
    items=[]
    for k,row in enumerate(furniture):
        if not isinstance(row,dict) or not isinstance(row.get('name'),str) or not 1<=len(row['name'])<=40: raise ValueError('Check item name.')
        items.append(Furniture(str(k),row['name'],number(row.get('width'),.1,12),number(row.get('depth'),.1,12)))
    if sum(p.width*p.depth for p in items)>room.length*room.width+1e-8: raise ValueError('Furniture exceeds floor area.')
    pools={p.id:list(candidates(room,p)) for p in items}
    for p in items:
        if not pools[p.id]: raise ValueError(p.name+' cannot fit at the tested positions. Check openings and measurements.')
    results=[];seen=set()
    prefs={'keep_center_open':True,'group_furniture':True}
    for mode in range(4):
        base=find(pools,mode,room)
        if not base or not is_valid_layout(room,base): continue
        improved=hill_climb(room,base,prefs,max_iterations=3)
        variants=[base,improved]
        if mode==0:
            sofa=next((p for p in base if p.name=='Sofa'),None)
            tv=next((p for p in base if p.name=='TV Unit'),None)
            if sofa and tv:
                rest=[p for p in base if p!=tv]
                matches=[rest+[q] for q in pools[tv.id] if align(rest+[q]) and is_valid_layout(room,rest+[q])]
                if matches: variants.append(max(matches,key=lambda v:score_layout(room,v,prefs)))
        for layout in variants:
            sig=tuple(sorted((p.name,p.x,p.y,p.placed_width,p.placed_depth) for p in layout))
            if sig in seen: continue
            seen.add(sig)
            routes=walking_access(room,layout)
            fronts=suggested_fronts(room,layout)
            pair=align(layout) or {}
            if pair and any(fronts[i]['direction']!=side and fronts[i]['adequate'] for i,side in pair.items() if i in fronts):
                # The sofa may have a clearer back. Check the proposed viewing side separately.
                from .core.scoring import _free_space
                if any(_free_space(room,p,layout)[pair[p.id]]<.6 for p in layout if p.id in pair): pair={}
            stats=components(room,layout,prefs,routes)
            score=score_layout(room,layout,prefs,routes)
            rows=[]
            for p in sorted(layout,key=lambda q:int(q.id)):
                f=fronts.get(p.id,{})
                rows.append(dict(**asdict(p),w=p.placed_width,d=p.placed_depth,route=routes[p.id],
                    face=pair.get(p.id,f.get('direction')),warning=f.get('adequate') is False))
            results.append(dict(items=rows,score=score,aligned=bool(pair),access=sum(v is not None for v in routes.values()),
                center=round(stats['open_center'][0]*100)))
    if not results: raise ValueError('No layout found within the search limit. Try fewer pieces or verify dimensions.')
    results.sort(key=lambda r:(r['access'],r['score']+6*r['aligned']),reverse=True)
    selected=[results[0]]
    for key in ('center','score'):
        rest=[r for r in results if r not in selected]
        if rest: selected.append(max(rest,key=lambda r:(r['access'],r[key])))
    return selected
