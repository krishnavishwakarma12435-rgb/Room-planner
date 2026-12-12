import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Share a small deterministic material atlas across room changes.
const textures = new Map();
function surface(kind) {
  if (textures.has(kind)) return textures.get(kind);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  let seed = 171;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const fill = (color,x,y,w,h) => { c.fillStyle=color; c.fillRect(x,y,w,h); };
  fill('#fafafa',0,0,512,512);
  if (kind === 'oak' || kind === 'floor') {
    for (let i=0;i<12;i++) {
      const y=i*512/12;
      if (kind==='floor') {
        for (let x=-(i%3)*85;x<512;x+=256) {
          fill('rgba(70,40,10,'+(rand()*.15+.02)+')',x,y,256,43);
          fill('#877158',x,y,1,43);
        }
        fill('#95785d',0,y,512,1.3);
      }
      for (let j=0;j<145;j++) {
        const v=y+rand()*43, x=rand()*640-128;
        c.strokeStyle='rgba(75,44,15,'+rand()*.16+')';
        c.lineWidth=rand()*1.6;
        c.beginPath(); c.moveTo(x,v);
        c.bezierCurveTo(x+60,v+4,x+118,v-4,x+250,v);
        c.stroke();
      }
    }
  } else if (kind==='garden') {
    const sky=c.createLinearGradient(0,0,0,512);
    sky.addColorStop(0,'#abd6ef'); sky.addColorStop(.67,'#fff6de'); sky.addColorStop(1,'#b0b58b');
    fill(sky,0,0,512,512);
    for(let i=0;i<2200;i++) {
      const x=rand()*512, y=325+240*rand()+48*Math.sin(x*.012)-.00085*(x-256)**2;
      c.fillStyle=['#778f5270','#9fa96480','#3d723867','#e1da7b63'][i%4];
      c.beginPath(); c.arc(x,y,rand()*15,0,2*Math.PI); c.fill();
    }
  } else if (kind==='shade') {
    c.clearRect(0,0,512,512);
    const gradient=c.createRadialGradient(256,256,0,256,256,256);
    gradient.addColorStop(0,'#000b'); gradient.addColorStop(1,'#0000');
    fill(gradient,0,0,512,512);
  } else {
    for(let i=0;i<512;i+=2) {
      fill('#39241418',i,0,1,512); fill('#38240c18',0,i,512,1);
    }
    for(let i=0;i<36000;i++) fill('#462e2125',rand()*512,rand()*512,2,2);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  textures.set(kind,map);
  return map;
}
export function finish(color,kind) {
  const map=kind ? surface(kind) : null;
  return new T.MeshStandardMaterial({color,map,roughness:kind==='oak'?.53:.86,
    bumpMap:map,bumpScale:kind==='fabric'?.006:.012});
}
export function floorFinish(l,w) {
  const m=finish(0xd4aa7e,'floor');
  m.map.repeat.set(l/3.2,w/2.15);
  return m;
}
export function mesh(parent,geometry,material,x,y,z) {
  const part=new T.Mesh(geometry,material.isMaterial ? material : finish(material));
  part.position.set(x,y,z);
  part.castShadow=part.receiveShadow=true;
  parent.add(part);
  return part;
}
export function box(parent,mat,x,y,z,w,h,d,r=0) {
  const geometry=r ? new RoundedBoxGeometry(w,h,d,2,r) : new T.BoxGeometry(w,h,d);
  return mesh(parent,geometry,mat,x,y,z);
}
export function pot(parent,mat,x,y,z,top,bottom,h) {
  return mesh(parent,new T.CylinderGeometry(top,bottom,h,24),mat,x,y,z);
}
export function shadow(parent,w,d) {
  const mat=new T.MeshBasicMaterial({map:surface('shade'),transparent:true,depthWrite:false,opacity:.68});
  const plane=mesh(parent,new T.PlaneGeometry(w*1.65,d*1.65),mat,0,.023,0);
  plane.rotation.x=-Math.PI/2;
  plane.castShadow=plane.receiveShadow=false;
}
export function plant(parent,x,y,z,scale=1) {
  const g=new T.Group();
  g.position.set(x,y,z); g.scale.setScalar(scale); parent.add(g);
  pot(g,0xb46443,0,.115,0,.135,.102,.23);
  pot(g,0x392619,0,.23,0,.127,.12,.012);
  for(let i=0;i<14;i++) {
    const a=i*2.4,b=.3+i*.066;
    const leaf=mesh(g,new T.SphereGeometry(1,9,7),[0x315e3d,0x72964c,0x4c7549][i%3],
      .17*Math.sin(b)*Math.cos(a),.23+.17*Math.cos(b),.17*Math.sin(b)*Math.sin(a));
    leaf.scale.set(.063,.22,.023);
    leaf.rotation.order='YXZ'; leaf.rotation.y=Math.PI/2-a; leaf.rotation.x=b;
  }
}

export function garden() {
  return new T.MeshBasicMaterial({map:surface('garden'),toneMapped:false});
}
