// Room Planner: editable catalogue estimates, never measurements inferred from pixels.
(() => {
 const rooms = {
  'Living Room':[6.5,5.5,3.2], Bedroom:[6,6,3.1], Kitchen:[6,5.5,3],
  'Dining Room':[5,5,3], 'Study Room':[3.5,4,3], 'Home Office':[4.5,5,3],
  'Kids Room':[4.5,5.5,3], Bathroom:[3.5,3.5,2.8], Balcony:[4.5,3,2.8]
 };
 const pieces = {
  Sofa:[2.1,.9,.85], Bed:[1.8,2,.65], Chair:[.55,.55,.9], Table:[1.2,.75,.75],
  Wardrobe:[1.5,.6,2.1], Cabinet:[1.2,.5,.9], Sink:[.9,.6,.9], Stove:[.75,.6,.9],
  Fridge:[.8,.75,1.8], 'TV Unit':[1.6,.45,.6], Bookshelf:[.9,.4,1.8],
  Bath:[1.6,.8,.6], Plant:[.4,.4,1]
 };
 const id=k=>document.getElementById(k), form=id('designForm'), list=id('photoItems');
 if(!form||!list||id('estimateControls')) return;
 const group=document.createElement('div');
 group.id='estimateControls';
 group.style.cssText='display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:14px 0;padding:14px;background:#e1eadf;color:#193d34;border-radius:10px;font:15px/1.5 system-ui';
 group.innerHTML='<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" checked style="width:auto"> Auto size</label><span role="status" style="flex:1;min-width:210px"></span><button type="button" style="background:#193d34;color:white;padding:9px 13px;border:0;border-radius:6px;cursor:pointer">Fill missing sizes</button>';
 form.querySelector('.mode-fields').after(group);
 const toggle=group.querySelector('input'),info=group.querySelector('span');
 // Some photo classifiers set .value asynchronously without a change event.
 let lastSignature='';
 setInterval(()=>{
  if(document.hidden||form.hidden||form.contains(document.activeElement)&&document.activeElement.type==='number')return;
  const signature=[id('designType').value,...Array.from(list.querySelectorAll('.piece select'),s=>s.value),
   ...Array.from(form.querySelectorAll('input[type=number]'),x=>x.value)].join('|');
  if(lastSignature!==signature){lastSignature=signature;update()}
 },650);
 const previous=new WeakMap(),manual=new WeakSet(),estimated=new WeakSet();
 let writing=false;
 function fill(kind,values,fields,force){
  if(fields.length!==3)return;
  fields.forEach((field,i)=>{
   const old=previous.get(field);
   if(old && field.value!==old.value)estimated.delete(field);
   if(!values || (!force && manual.has(field)))return;
   if(field.value && !(old && old.kind!==kind && old.value===field.value && estimated.has(field)))return;
   const v=String(values[i]);
   if(field.value!==v){
    field.value=v;
    previous.set(field,{kind,value:v});estimated.add(field);manual.delete(field);
    field.dispatchEvent(new Event('input',{bubbles:true}));
   }
  });
 }
 function update(force=false){
  if(writing)return;
  writing=true;
  try{
   const room=id('designType').value,fields=['designW','designD','designH'].map(id);
   if(toggle.checked||force)fill(room,rooms[room],fields,force);
   for(const row of list.querySelectorAll('.piece')){
    const name=row.querySelector('select')?.value;
    const dims=Array.from(row.querySelectorAll('.measure input[type="number"]'));
    if(toggle.checked||force)fill(name,pieces[name],dims,force);
    fields.push(...dims);
   }
   const n=fields.filter(x=>estimated.has(x)&&x.value).length;
   const msg=(n?n+' suggested values. ':'')+'Sizes are editable estimates in metres. Verify before moving furniture.';
   if(info.textContent!==msg)info.textContent=msg;
  }finally{writing=false}
 }
 form.addEventListener('input',e=>{
  if(writing||e.target.type!=='number')return;
  manual.add(e.target);estimated.delete(e.target);
 });
 form.addEventListener('change',e=>{
  if(!writing && (e.target.tagName==='SELECT'||e.target===toggle||e.target.type==='number'))setTimeout(()=>update(),0);
 });
 group.querySelector('button').onclick=()=>update(true);
 new MutationObserver(()=>update()).observe(list,{childList:true,subtree:true});
 new MutationObserver(()=>update()).observe(form,{attributes:true,attributeFilter:['hidden']});
 form.addEventListener('reset',()=>setTimeout(()=>{for(const x of form.querySelectorAll('input[type=number]')){previous.delete(x);manual.delete(x);estimated.delete(x)}update()},0));
 update();
})();