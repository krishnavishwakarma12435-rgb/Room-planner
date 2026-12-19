// Three.js room coordinates use Y up. Only add objects after explicit opt-in.
(() => {
const $=k=>document.getElementById(k);
let binding,options={fan:true,lights:true,pop:true,power:.55,warm:true,n:4,x:.5,planY:.5,size:.12};
window.addEventListener('roomly:ceiling',e=>{options=e.detail;binding?.rebuild()});
window.addEventListener('roomly:scene-ready',async e=>{
 const {scene,camera,THREE:T}=e.detail;
 if(binding||!scene?.isScene||!camera?.isCamera||!T?.Group||!$('interiorView'))return;
 const bar=$('interiorView').parentElement;
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.className='tool-btn';b.onclick=fn;bar.append(b);return b};
 let visible=false,root,rotor,signature,disposed=false;
 const toggle=button('Ceiling',()=>{visible=!visible;toggle.textContent=visible?'Hide ceiling':'Ceiling';controls.forEach(b=>b.hidden=!visible);rebuild()});
 const controls=[['Fan','fan'],['Lights','lights'],['POP','pop'],['Warm','warm']].map(([label,key])=>{
  const b=button(label,()=>{options={...options,[key]:!options[key]};rebuild()});b.hidden=true;return b
 });
 function dimensions(){return ['roomW','roomD','roomH'].map((k,i)=>Number($(k)?.value)||[6,6,3][i])}
 function rebuild(){
  if(root){scene.remove(root);root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});root=null;rotor=null}
  if(!visible)return;
  const [w,d,h]=dimensions();signature=[w,d,h].join();
  const o=options;
  controls.forEach((b,i)=>{const on=o[['fan','lights','pop','warm'][i]];b.textContent=['Fan','Lights','POP','Warm'][i]+(on?' on':' off');b.setAttribute('aria-pressed',String(on))});
  root=new T.Group();root.name='Roomly ceiling';scene.add(root);root.position.y=h;
  const mesh=(geom,color,x,y,z,parent=root,lit=false)=>{
   const m=new T.Mesh(geom,lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.72}));
   m.position.set(x,y,z);parent.add(m);return m
  };
  const box=(x,y,z,a,b,c,col,parent,light)=>mesh(new T.BoxGeometry(a,b,c),col,x,y,z,parent,light);
  const cyl=(r,height,y,color,parent=root)=>mesh(new T.CylinderGeometry(r,r,height,36),color,0,y,0,parent);
  box(0,.04,0,w,.08,d,0xfff8ec);
  const tone=o.warm?0xffda98:0xdbeeff;
  if(o.pop)for(const dir of [-1,1]){
   box(dir*(w/2-.24),-.07,0,.48,.14,d,0xf6efe2);
   box(0,-.07,dir*(d/2-.24),w-.96,.14,.48,0xf6efe2);
   if(o.lights){
    box(dir*(w/2-.49),-.075,0,.025,.025,d-.96,tone,root,true);
    box(0,-.075,dir*(d/2-.49),w-.96,.025,.025,tone,root,true)
   }
  }
  if(o.lights)for(const dir of [-1,1])for(let i=0;i<o.n/2;i++){
   const x=(w-.56)*(i/(o.n/2-1)-.5),z=dir*(d/2-.27),y=o.pop?-.15:-.015;
   mesh(new T.CylinderGeometry(.105,.105,.018,24),0x74614e,x,y,z);
   mesh(new T.CylinderGeometry(.084,.084,.015,24),tone,x,y-.012,z,root,true);
  }
  if(o.lights){const bulb=new T.PointLight(tone,12*o.power,Math.max(w,d)*1.4);bulb.position.y=-.25;root.add(bulb)}
  if(o.fan){
   const group=new T.Group();root.add(group);
   const r=Math.min(Math.min(w,d)*.24,Math.max(.38,o.size*5.5));
   const clamp=(x,L)=>Math.max(r+.16-L/2,Math.min(L/2-r-.16,x));
   group.position.set(clamp((o.x-.5)*w,w),0,clamp(((o.planY??.5)-.5)*d,d));
   cyl(.11,.08,-.04,0x443932,group);cyl(.024,.28,-.18,0x302820,group);
   rotor=new T.Group();group.add(rotor);rotor.position.y=-.34;
   cyl(.15,.12,0,0x352d27,rotor);cyl(.12,.024,-.065,0xb99154,rotor);
   for(let i=0;i<3;i++){const arm=new T.Group();arm.rotation.y=2*Math.PI*i/3;rotor.add(arm);box(r*.54,0,0,r*.9,.024,.135,0x70412a,arm)}
  }
 }
 binding={rebuild};
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let last=performance.now();
 function frame(now){
  if(disposed)return;
  if(visible&&root){
   if(signature!==dimensions().join())rebuild();
   root.visible=camera.position.y<root.position.y-.05&&Math.abs(camera.position.x)<dimensions()[0]/2&&Math.abs(camera.position.z)<dimensions()[1]/2;
   if(rotor&&root.visible&&!motion.matches)rotor.rotation.y+=Math.min(50,now-last)*.002
  }
  last=now;requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
})
})();