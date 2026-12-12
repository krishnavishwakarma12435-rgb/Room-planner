import * as T from 'three';
import {box, finish, pot, plant, shadow} from './materials.js';

export function createFurniture(item, room, items) {
  const root=new T.Group();
  root.userData.furniture={...item};
  root.name=item.name;
  root.position.set(item.x+(item.width-room.length)/2,0,item.y+(item.depth-room.width)/2);
  const g=new T.Group();
  root.add(g);
  const name=item.name.toLowerCase();
  const bed=name==='bed', chair=name==='chair';
  const turn=bed ? item.width>item.depth : item.rotated;
  let w=turn?item.depth:item.width, d=turn?item.width:item.depth;
  // Use the returned footprint, even when the solver rotated the piece.
  let angle=turn ? Math.PI/2 : 0;
  if(turn ? root.position.x>0 : root.position.z>0) angle+=Math.PI;
  if(chair) {
    const target=items.find(i=>/table|desk/i.test(i.name));
    if(target) {
      const dx=target.x+target.width/2-item.x-item.width/2;
      const dz=target.y+target.depth/2-item.y-item.depth/2;
      if(w===d) angle=Math.abs(dx)>Math.abs(dz) ? Math.sign(dx)*Math.PI/2 : dz>0?0:Math.PI;
      else angle=(turn?Math.PI/2:0)+((turn?dx:dz)<0?Math.PI:0);
    }
  }
  g.rotation.y=angle;
  const oak=finish(0xad7950,'oak'), walnut=finish(0x67422e,'oak');
  const linen=finish(0xfff8e9,'fabric'), green=finish(0x6b897a,'fabric');
  const rust=finish(0xc57147,'fabric'), brass=0xc09a5e;
  const b=(...args)=>box(g,...args);
  const feet=(h,size=.055)=>{
    for(const side of [-1,1]) for(const end of [-1,1])
      b(walnut,side*w*.413,h/2,end*d*.405,size,h,size,.01);
  };
  shadow(g,w,d);
  if(bed) {
    feet(.19);
    b(walnut,0,.21,0,w,.23,d,.035);
    b(oak,0,.63,-d*.47,w,1.08,d*.06,.045);
    for(const i of [-1,1]) b(green,i*w*.244,.82,-d*.425,w*.48,.61,.1,.045);
    b(linen,0,.415,.04*d,w*.985,.235,d*.9,.085);
    b(linen,0,.55,.16*d,w,.15,d*.68,.07);
    b(linen,0,.623,-.105*d,w,.095,d*.125,.044);
    for(const i of [-1,1]) {
      b(linen,i*w*.235,.675,-d*.301,w*.438,.22,d*.21,.098).rotation.x=.23;
      b(i===1?rust:green,i*w*.177,.72,-d*.204,w*.28,.31,.15,.066).rotation.x=-.32;
    }
    b(green,0,.635,.33*d,w,.075,d*.245,.03);
    for(let i=0;i<5;i++) b(0xd7d6b5,0,.674,d*(.37+.014*i),w*.99,.004,.009);
    for(const i of [-1,1]) b(green,i*w*.494,.505,d*.33,.025,.28,d*.24,.012);
  } else if(name==='sofa') {
    feet(.17);
    b(green,0,.245,0,w,.25,d,.06);
    b(green,0,.61,-.385*d,w,.7,.22*d,.08);
    for(const i of [-1,1]) {
      b(green,i*w*.446,.46,0,w*.108,.42,d,.065);
      b(green,i*w*.194,.433,.09*d,w*.38,.194,d*.79,.07);
      b(green,i*w*.194,.75,-.26*d,w*.381,.52,d*.225,.08).rotation.x=-.14;
      const cushion=b(i>0?rust:linen,i*w*.28,.731,-.035*d,w*.185,.34,.136,.06);
      cushion.rotation.set(-.28,.2*i,-.19*i);
    }
  } else if(chair) {
    feet(.44,.038);
    b(oak,0,.433,0,w,.055,d,.024);
    b(green,0,.485,.025*d,w*.965,.075,d*.92,.036);
    for(const i of [-1,1]) b(oak,i*w*.414,.636,-.425*d,.04,.455,.044,.012);
    b(oak,0,.802,-.425*d,w,.2,.065,.03);
  } else if(name==='bookshelf'||name==='wardrobe') {
    const shelf=name==='bookshelf', h=shelf?1.85:2.22;
    b(walnut,0,.065,0,w*.95,.13,d*.91);
    b(oak,0,h/2,-d*.47,w,h,d*.06);
    for(const i of [-1,1]) b(oak,i*w*.48,h/2,0,w*.04,h,d);
    if(shelf) {
      for(let j=0;j<=5;j++) {
        const y=.12+j*.34;
        b(oak,0,y,0,w,.038,d);
        if(j===5) break;
        for(let k=0;k<9;k++) {
          const height=.18+((k*7+j)%5)*.025;
          b([0x9b5538,0x345354,0xd7b780,0xebe3ce][(k+j)%4],w*(-.397+k*.084),
            y+.02+height/2,0,w*.077,height,d*.78);
        }
      }
      plant(g,0,1.84,0,.69);
    } else {
      b(walnut,0,h/2,0,w*.95,h-.05,d*.87);
      b(oak,0,h-.022,0,w,.044,d);
      for(const i of [-1,1]) {
        b(oak,i*w*.24,1.15,.464*d,w*.471,2.06,.062*d,.009);
        b(brass,i*w*.043,1.08,d*.5,.017,.43,.025,.007);
        for(let j=0;j<6;j++) b(walnut,i*w*(.33+j*.022),1.15,d*.497,.007,2.04,.006);
      }
    }
  } else {
    const desk=name==='desk', coffee=!desk && items.some(i=>i.name==='Sofa');
    const h=coffee?.4:.755;
    feet(h-.04,coffee?.07:.056);
    b(oak,0,h-.033,0,w,.066,d,.028);
    if(desk) {
      b(walnut,0,h-.115,-.34*d,.88*w,.15,.046);
      b(0x494a48,0,h+.015,.06*d,w*.32,.024,d*.405,.009);
      b(0x263238,0,h+.135,-.14*d,w*.32,.26,.019,.009).rotation.x=-.13;
      b(0x749797,0,h+.137,-.119*d,w*.292,.222,.006).rotation.x=-.13;
      pot(g,brass,-w*.36,h+.016,-.19*d,.088,.092,.032);
      pot(g,brass,-w*.36,h+.22,-.19*d,.012,.012,.44);
      pot(g,0xffe8b6,-w*.36,h+.44,-.19*d,.086,.137,.153);
    }
    plant(g,desk?w*.34:0,h,0,Math.min(.7,d*1.1,w*.57));
  }
  root.traverse(part=>{if(part.isMesh) part.userData.furnitureRoot=root;});
  return root;
}
