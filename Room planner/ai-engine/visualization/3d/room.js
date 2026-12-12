import * as T from 'three';
import {box, mesh, finish, floorFinish, shadow, garden} from './materials.js';

export const WALL_HEIGHT=2.75;
const trim=0xf6eddf;

// In local wall coordinates +z always points into the room.
function wall(room,side,span,angle,x,z,items) {
  const g=new T.Group();
  g.rotation.y=angle;
  g.position.set(x,0,z);
  const b=(...args)=>box(g,...args);
  const plaster=finish(side==='north'?0x9cafa2:0xe4daca);
  b(plaster,0,WALL_HEIGHT/2,-.076,span+.014,WALL_HEIGHT,.15);
  b(trim,0,2.71,.008,span,.08,.045);
  b(trim,0,.058,.006,span,.116,.024);
  const wood=finish(0x925d39,'oak');
  for(const type of ['door','window']) {
    const opening=room[type];
    if(opening?.wall!==side) continue;
    const w=opening.width;
    const u=(opening.position+w/2-span/2)*(['south','west'].includes(side)?-1:1);
    if(type==='door') {
      b(wood,u,1.07,.031,w,2.14,.044);
      for(const i of [-1,1]) b(trim,u+i*w/2,1.1,.053,.064,2.2,.061);
      b(trim,u,2.18,.055,w+.064,.072,.063);
      for(const y of [.57,1.57]) b(0x764a30,u,y,.056,w*.74,.813,.013,.006);
      b(0xd7ad66,u+w*.32,1.03,.107,.165,.035,.07,.015);
    } else {
      const light=garden();
      b(light,u,1.59,.028,w,1.48,.035);
      for(const i of [-1,0,1]) b(trim,u+i*w/2,1.59,.061,.045,1.52,.082);
      for(const y of [.85,1.85,2.33]) b(trim,u,y,.064,w+.05,.05,.09);
      b(trim,u,.825,.084,w+.16,.055,.24);
      b(0x553f2c,u,2.505,.125,w+.36,.028,.035);
      const drape=finish(0xeee1cb,'fabric');
      for(const i of [-1,1]) for(let j=0;j<6;j++) {
        b(drape,u+i*(w/2+.12-j*.058),1.295,.14+.033*(j%2),.081,2.398,.075,.035);
      }
    }
  }
  if(side==='north' && ![room.window,room.door].some(o=>o?.wall===side)) {
    const anchor=items.find(i=>/bed|sofa/i.test(i.name));
    const center=anchor ? anchor.x+anchor.width/2-room.length/2 : 0;
    for(const i of [-1,1]) {
      const u=T.MathUtils.clamp(center,-span/2+.74,span/2-.74)+i*.34;
      b(wood,u,1.89,.031,.605,.815,.053);
      b(0xfff5e1,u,1.89,.06,.562,.774,.013);
      const disc=(dx,y,r,color)=>mesh(g,new T.CircleGeometry(r,48),color,u+dx,y,.069+(y<1.9?.002:0));
      disc(i*.064,2.025,.123,i>0?0xc67d48:0xc09c62);
      disc(-i*.04,1.831,.19,i>0?0x416356:0xa54f36);
    }
  }
  g.traverse(o=>{o.castShadow=false;});
  return g;
}

export function createRoom(room,items) {
  const group=new T.Group();
  const l=room.length, w=room.width;
  box(group,0x865636,0,-.087,0,l,.166,w);
  const plane=mesh(group,new T.PlaneGeometry(l,w),floorFinish(l,w),0,0,0);
  plane.rotation.x=-Math.PI/2;
  plane.castShadow=false;
  const carpet=finish(0xd9c5a1,'fabric');
  const rw=Math.min(3,l*.63), rd=Math.min(2.15,w*.54);
  const rug=new T.Group();
  group.add(rug);
  box(rug,carpet,0,.007,0,rw,.013,rd);
  for(const sign of [-1,1]) {
    for(const [margin,size,color] of [[.045,.017,0x886746],[.105,.045,0x527063],[.15,.012,0x956c4a]]) {
      box(rug,color,sign*(rw/2-margin),.015,0,size,.002,rd-2*margin);
      box(rug,color,0,.015,sign*(rd/2-margin),rw-2*margin,.002,size);
    }
    for(let j=-7;j<=7;j++) {
      const mark=box(rug,0x986849,j*rw*.049,.016,sign*rd*.339,.056,.002,.056);
      mark.rotation.y=Math.PI/4;
    }
  }
  shadow(group,l*1.19,w*1.19);
  group.children.at(-1).position.y=-.175;
  const walls=[
    wall(room,'north',l,0,0,-w/2,items),wall(room,'south',l,Math.PI,0,w/2,items),
    wall(room,'west',w,Math.PI/2,-l/2,0,items),wall(room,'east',w,-Math.PI/2,l/2,0,items)
  ];
  group.add(...walls);
  const ceiling=mesh(group,new T.PlaneGeometry(l,w),trim,0,WALL_HEIGHT,0);
  ceiling.rotation.x=Math.PI/2;
  ceiling.castShadow=false;
  group.userData.cutaway=({x,z})=>{
    walls[0].visible=z>-w/2; walls[1].visible=z<w/2;
    walls[2].visible=x>-l/2; walls[3].visible=x<l/2;
  };
  return group;
}
