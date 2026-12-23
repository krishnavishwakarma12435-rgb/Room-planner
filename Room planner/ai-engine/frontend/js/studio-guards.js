import {allowed,limit,problem,fits} from './room-rules.js';

export function installGuards({root,scene,furniture,select,bounds,size,entry,status,stamp,restoreRoom}){
 const room=document.getElementById('layoutType');
 const counter=document.createElement('small');
 counter.setAttribute('aria-live','polite');
 status.after(counter);
 const report=message=>{status.textContent=message};
 const kindOf=b=>b.textContent.trim().match(/^[＋+]\s*(.+)$/)?.[1];
 const itemKinds=new Set(Object.values(allowed).flat());
 const signature=()=>JSON.stringify([stamp(),room.value,...['theme','wallColor','floorColor','floorMaterial'].map(id=>document.getElementById(id).value),...furniture.map(g=>g.userData.color)]);
 let clean=signature(),lastRoom=room.value;
 // Navigation and startup can change the default scene without a user edit.
 let editing=false;
 function beginEdit(event){
  if(editing||!event.isTrusted||!root.contains(event.target))return;
  clean=signature();
  editing=true;
 }
 for(const name of ['pointerdown','keydown','click','beforeinput','input','change'])
  window.addEventListener(name,beginEdit,true);
 window.addEventListener('roomly:new',()=>{editing=true});
 const dirty=()=>editing&&signature()!==clean;
 const permit=()=>!dirty()||confirm('Discard unsaved edits? Cancel to keep editing.');
 function refresh(){
  const type=room.value;
  lastRoom=type;
  counter.textContent=' · '+furniture.length+' / '+limit(type)+' items';
  if(/ · \d+ pieces?$/.test(status.textContent)){
   report(type+' · '+furniture.length+(furniture.length===1?' piece':' pieces'));
  }
  for(const b of root.querySelectorAll('button')){
   const kind=kindOf(b);
   if(!itemKinds.has(kind))continue;
   b.hidden=!allowed[type]?.includes(kind);
   b.style.display=b.hidden?'none':'';
   b.disabled=b.hidden||furniture.length>=limit(type);
  }
 }
 function reset(){
  refresh();clean=signature();editing=false;
 }
 function positions(){
  return furniture.map(g=>({g,p:g.position.clone(),s:g.scale.clone(),r:g.rotation.y}));
 }
 function restore(row){
  row.g.position.copy(row.p);row.g.scale.copy(row.s);row.g.rotation.y=row.r;
 }
 function valid(g){
  return fits(bounds(g),furniture.filter(x=>x!==g).map(x=>bounds(x)),...size());
 }
 function place(g){
  if(valid(g))return true;
  const [w,d,h]=size(),others=furniture.filter(x=>x!==g).map(x=>bounds(x));
  const box=bounds(g),width=box.max.x-box.min.x,depth=box.max.z-box.min.z;
  const dx=g.position.x-box.min.x,dz=g.position.z-box.min.z;
  for(let z=-d/2;z+depth<=d/2+.001;z+=.1){
   for(let x=-w/2;x+width<=w/2+.001;x+=.1){
    const trial={min:{x,z,y:box.min.y},max:{x:x+width,z:z+depth,y:box.max.y}};
    if(fits(trial,others,w,d,h)){
     g.position.x=x+dx;g.position.z=z+dz;return true;
    }
   }
  }
  return false;
 }
 function stop(e){e.preventDefault();e.stopImmediatePropagation()}
 function newRoom(type){
  window.dispatchEvent(new CustomEvent('roomly:new',{detail:{type,id:crypto.randomUUID(),name:type}}));
 }
 document.addEventListener('change',e=>{
  if(e.target!==room)return;
  const next=room.value;room.value=lastRoom;
  if(!permit()){stop(e);return}
  room.value=next;newRoom(next);setTimeout(reset,0);
 },true);
 window.addEventListener('roomly:open',e=>{
  if(!e.detail.fromGallery&&!permit()){stop(e);return}
  entry.value=e.detail.entry||'south';
  queueMicrotask(reset);
 },true);
 window.addEventListener('roomly:saved',reset);
 window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=''}});
 let drag;
 root.addEventListener('pointerdown',e=>{if(e.target.tagName==='CANVAS')drag=positions()},true);
 function finishDrag(){
  if(!drag)return;
  for(const row of drag){
   if(furniture.includes(row.g)&&!row.g.position.equals(row.p)&&!valid(row.g)){
    restore(row);report('Move blocked. Leave room around furniture.');
   }
  }
  drag=null;
 }
 window.addEventListener('pointerup',finishDrag);
 window.addEventListener('pointercancel',finishDrag);
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.closest('.room-tile')||b.id==='rwOut'){
   if(!permit())stop(e);
   else if(b.id==='rwOut')clean=signature();
   return;
  }
  if(!root.contains(b))return;
  if(b.id==='saveDesign'){
   root.dataset.entry=entry.value;
   if(!furniture.length||status.textContent.startsWith('Not fitted')){
    stop(e);if(!status.textContent.startsWith('Not fitted'))report('Add furniture before saving.');
   }
   return;
  }
  if(['applyLayout','resetRoom','loadSuite'].includes(b.id)){
   if(!permit()){stop(e);return}
   if(b.id==='loadSuite')newRoom('Bedroom');
  }
  const kind=kindOf(b),adding=itemKinds.has(kind);
  if(adding){
   const reason=problem(room.value,[...furniture.map(g=>g.name),kind]);
   if(reason){stop(e);report(reason);return}
  }
  const before=positions(),previousSize=size();
  setTimeout(()=>{
   if(b.id==='applySize'&&furniture.some(g=>!valid(g))){
    const ids=['roomW','roomD','roomH'];
    ids.forEach((id,i)=>document.getElementById(id).value=previousSize[i]);
    restoreRoom();
    before.forEach(restore);
    report('Room size restored. Move or remove furniture first.');
   }
   if(adding){
    const g=furniture.find(x=>!before.some(row=>row.g===x));
    if(g&&!place(g)){
     select(null);scene.remove(g);furniture.splice(furniture.indexOf(g),1);
     report('No free space for this item.');
    }
   }
   if(['rotateItem','applyItem'].includes(b.id)){
    for(const row of before){
     if((row.r!==row.g.rotation.y||!row.g.scale.equals(row.s))&&!valid(row.g)){
      restore(row);select(row.g);report('Change blocked. Furniture would overlap or leave the room.');
     }
    }
   }
   if(before.length!==furniture.length&&!['applyLayout','loadSuite'].includes(b.id)){
    report('Layout edited');
   }
   refresh();
  });
 },true);
 refresh();
 return {permit,refresh,reset};
}
