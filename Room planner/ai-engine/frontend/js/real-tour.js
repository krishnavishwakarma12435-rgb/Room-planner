import {mergeViews,scanViews,extraScan} from './room-scan.js';
import {bound,pan,imagePoint,cutPhoto,composite} from './photo-move.js';
import {startAR} from './room-ar.js';
export function setupTour({panel,study,add,items,kinds,stop,detect,update}){
 const host=document.createElement('section');
 host.style.overflow='auto';host.id='realTour';
 host.innerHTML='<style>'+
 '#realTour{color:#203b30;background:#faf9f3;border:1px solid #c9d3c9;padding:clamp(12px,2vw,26px);border-radius:20px;margin:16px 0;min-width:0;font:15px/1.45 system-ui}#realTour [hidden],#realTour[hidden]{display:none!important}'+
 '#realTour .rtBar{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:10px 0}#realTour :is(button,select){font:inherit;line-height:1.2;padding:10px 14px;border:1px solid #b3c3b7;border-radius:9px;background:#fff;color:#21392e;cursor:pointer;width:auto;min-width:0;margin:0}'+
 '#realTour button:is(:hover,:focus-visible,[aria-pressed=true],.solid){background:#183e31;color:white}#realTour button:disabled{opacity:.45;cursor:default}#realTour h3{font:normal clamp(24px,3vw,38px) Georgia;margin:0 auto 0 0;color:#203b30}#realTour p{font:14px/1.5 system-ui;color:#43584d;margin:8px 0}'+
 '#realTour .stage{position:relative;display:grid;place-items:center;background:#13211d;border-radius:14px;overflow:hidden}#realTour .stage canvas{max-height:65vh;max-width:100%;width:auto;height:auto;touch-action:none;cursor:grab;display:block}#realTour .stage canvas:focus{outline:3px solid #e0b981;outline-offset:-3px}'+
 '#realTour .views{display:flex;overflow:auto;gap:8px;padding:6px 0}#realTour .views button{padding:4px;font-size:13px}#realTour .views canvas{width:88px;height:52px;display:block;border-radius:6px;margin:0 0 4px}#realTour input[type=range]{width:140px;accent-color:#1f503c}#realTour .region{border-top:1px solid #d3d9d0;padding-top:10px;margin-top:12px}'+
 '</style><div class="rtBar"><h3>Explore your room</h3><button data-a="live">Live camera</button><button data-a="xr">AR placement</button></div>'+
 '<p data-id="how">Choose up to 8 angles in walking order. The first photo starts your layout. Review other views before adding furniture twice.</p>'+
 '<div class="rtBar"><label>Preview model <select data-id="model"><option>Chair</option><option>Table</option><option>Sofa</option><option>Cabinet</option></select></label><span data-id="arMsg" role="status"></span></div>'+
 '<div data-id="viewer" hidden><div class="views" data-id="views"></div>'+
 '<div class="stage"><canvas data-id="scene" tabindex="0" aria-label="Photo tour. W and S switch positions, arrow keys pan, plus and minus zoom."></canvas></div>'+
 '<div class="rtBar"><button data-a="back">← Back</button><button data-a="next" class="solid">Forward →</button><button data-a="left">Look left</button><button data-a="right">Look right</button><button data-a="out">−</button><button data-a="in">+</button><button data-a="fit">Fit</button><button data-a="expand">Full screen</button></div>'+
 '<p data-id="help"></p><div class="rtBar"><button data-a="pan">Explore</button><button data-a="trace">Move an object</button><button data-a="mark">Mark missed item</button><button data-a="save">Save edited PNG</button></div>'+
 '<div class="rtBar" data-id="editing" hidden><button data-a="cut">Finish outline</button><button data-a="undo">Undo point</button><label>Size <input type="range" data-id="size" min="40" max="165" value="100"></label><button data-a="apply">Apply move</button><button data-a="cancel">Cancel</button></div>'+
 '<div class="rtBar" data-id="manual" hidden><select aria-label="Furniture type" data-id="kind"></select><button data-a="box">Add selection to layout</button></div>'+
 '<div class="region"><div class="rtBar"><button data-a="deep">Deep scan</button><small>Optional · Large model download on first use. Check suggestions before adding.</small></div><strong data-id="status" role="status"></strong><div class="rtBar" data-id="matches"></div><p data-id="inventory"></p><button data-a="review">Review pieces &amp; plan ↓</button></div>'+
 '<p>Photo edits stay in this view. The 3D planner uses item types and sizes. Hidden areas are estimated. Save your PNG before closing.</p></div>';
 for(const b of host.querySelectorAll('button'))b.type='button';
 document.getElementById('photoNotice').after(host);
 const reset=document.createElement('button');reset.type='button';reset.textContent='Remove all views';
 reset.onclick=()=>{if(window.confirm('Clear all views and their furniture? Save any edited photos first.'))document.getElementById('clearStudy').click()};
 host.querySelector('[data-id="viewer"]').append(reset);
 const el=id=>host.querySelector('[data-id="'+id+'"]'),button=id=>host.querySelector('[data-a="'+id+'"]');
 const cv=el('scene'),ctx=cv.getContext('2d');
 for(const k of kinds)el('kind').add(new Option(k,k));
 if(kinds.includes('Cabinet'))el('kind').value='Cabinet';
 let frames=[],index=0,epoch=0,mode='pan',points=[],cut=null,drag=null,closeAR=null;
 const active=()=>frames[index];
 function inventory(){
  const names=Array.from(items,i=>i.select.value||'Unlabelled');
  el('inventory').textContent='Layout · '+names.length+'/20 — '+(names.join(', ')||'No pieces yet. Mark an item to start.');
 }
 function paint(){
  const f=active();if(!f)return;
  const {w,h,z,x,y}=f;
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  ctx.save();ctx.setTransform(z,0,0,z,w*(.5-x*z),h*(.5-y*z));
  composite(ctx,f.edited||f.src,cut);
  ctx.lineWidth=3/z;ctx.strokeStyle='#ffc657';ctx.fillStyle='#fff';
  if(mode==='mark'&&points.length===2)ctx.strokeRect(...points[0],points[1][0]-points[0][0],points[1][1]-points[0][1]);
  else if(points.length){ctx.beginPath();for(const p of points)ctx.lineTo(...p);ctx.stroke()}
  for(const p of points){ctx.beginPath();ctx.arc(...p,5/z,0,7);ctx.fill();ctx.stroke()}
  if(mode==='pan'&&!f.edited)f.results.forEach(({box:[l,t,b,d]},i)=>{
   const r=15/z;ctx.fillStyle='#13392e';ctx.beginPath();ctx.arc(l+b/2,t+d/2,r,0,7);ctx.fill();ctx.stroke();
   ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+(16/z)+'px system-ui';ctx.fillText(String(i+1),l+b/2,t+d/2)
  });
  ctx.restore()
 }
 function sync(){
  if(!active())return;
  const f=active(),editing=mode==='trace'||mode==='move';
  el('help').textContent=mode==='trace'?'Tap around the visible edges of one object, then finish the outline.':mode==='move'?'Drag the cutout to a new position. Resize for perspective. The old background is approximated.':mode==='mark'?'Choose a type, then tap two opposite corners around it. Use Table for a sewing desk.':
  'View '+(index+1)+' of '+frames.length+' · '+Math.round(f.z*100)+'% · Drag to look around. W/S change photos. Arrows pan. At the edge, add another angle.';
  el('editing').hidden=!editing;el('manual').hidden=mode!=='mark';
  button('cut').disabled=mode!=='trace'||points.length<3;button('undo').disabled=!points.length;
  el('size').disabled=!cut;button('apply').disabled=!cut;button('box').disabled=points.length!==2;
  for(const k of ['trace','mark','pan'])button(k).setAttribute('aria-pressed',String(mode===k));
  button('back').disabled=!index;button('next').disabled=index===frames.length-1;
  button('save').disabled=mode==='trace'||mode==='mark';button('mark').disabled=!!f.edited;
  paint()
 }
 function setMode(m){cut=null;points=[];mode=m;drag=null;el('size').value=100;sync()}
 function addPiece(f,box,kind,hit){
  if(items.size>=20){el('status').textContent='20 items already. Remove one first.';return}
  const [x,y,w,h]=box,c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));
  c.getContext('2d').drawImage(f.src,x,y,w,h,0,0,c.width,c.height);
  const item=add(c,hit||null,'V'+(frames.indexOf(f)+1)+' · '+(items.size+1),()=>{if(hit)hit.item=null;renderResults()});
  item.select.value=kind;item.select.dispatchEvent(new Event('change',{bubbles:true}));update();
  if(hit)hit.item=item;
  setMode('pan');renderResults();inventory()
 }
 function renderResults(){
  const f=active();if(!f)return;
  el('status').textContent=f.note;
  el('matches').replaceChildren();
  f.results.forEach((r,i)=>{
   const b=document.createElement('button');b.type='button';
   const included=r.item&&items.has(r.item),supported=kinds.includes(r.kind);
   b.textContent=(i+1)+' · '+(r.label||r.kind)+' '+r.score+'% '+(included?'✓':supported?'+ Add':'· photo only');
   b.disabled=!!included||!supported;b.onclick=()=>addPiece(f,r.box,r.kind,r);el('matches').append(b)
  });
  inventory();paint()
 }
 let busy=false;
 button('deep').onclick=async()=>{
  const f=active();if(!f||busy)return;
  busy=true;button('deep').disabled=true;
  f.note='Loading model and checking furniture locally…';renderResults();
  try{
   const found=await extraScan(f.src);
   const newHits=found.filter(r=>!f.pinned?.some(p=>mergeViews([p,r]).length===1));
   f.results=mergeViews([...f.results,...newHits]);
   f.note='Review each match. Sewing desks use Table. Rugs, bins and wall TVs stay in the photo. Avoid adding the same piece twice.'
  }catch{f.note='Deep scan unavailable. Check model download or memory. You can still mark any item.'}
  finally{busy=false;button('deep').disabled=false;if(active()===f)renderResults()}
 };
 function go(i){
  if(!frames[i])return;
  if(mode!=='pan'&&(points.length||cut)){el('help').textContent='Apply or cancel the selection first.';return}
  index=i;restore.hidden=!frames[i].edited;setMode('pan');
  [...el('views').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  renderResults()
 }
 function frame(src){
  if(frames.length>=8)return;
  const f={src,w:src.width,h:src.height,z:1,x:.5,y:.5,results:[],note:'Scanning this view…'};
  const i=frames.push(f)-1;
  const b=document.createElement('button');b.type='button';
  const thumb=document.createElement('canvas');thumb.width=176;thumb.height=104;
  thumb.getContext('2d').drawImage(src,0,0,176,104);b.append(thumb,'View '+(i+1));b.onclick=()=>go(i);
  el('views').append(b);el('viewer').hidden=false;
  if(!i){
   go(0);
   pending=study.scan(src).then(()=>{if(!f.pinned){f.note='Scan unavailable. Mark missed pieces or try Deep scan.';if(active()===f)renderResults()}}).catch(()=>{f.note='Scan unavailable. Mark missed items manually.';renderResults()});
   requestAnimationFrame(()=>requestAnimationFrame(()=>{if(active()===f)host.scrollIntoView({block:'start'})}))
  }
  else{
   sync();
   const token=epoch;
   pending=pending.then(async()=>{
    if(token!==epoch)return;
    try{f.results=mergeViews([...f.results,...await scanViews(src,detect,()=>epoch===token)]);
     f.note=f.results.length?'Add only pieces missing from your layout. Check low-confidence matches.':'No clear match. Use Mark missed item.'}
    catch{f.note='Detection unavailable. Mark pieces manually.'}
    if(active()===f)renderResults()
   })
  }
 }
 let pending=Promise.resolve();
 function firstResults(src,results){
  const f=frames[0];if(f?.src!==src)return;
  f.pinned=results.filter(r=>!r.review);f.results=mergeViews([...f.results,...results.filter(r=>r.review)]).filter(r=>!f.pinned.some(p=>mergeViews([p,r]).length===1));f.note=results.filter(r=>!r.review).length+' suggestions · Review the first photo pins below. Add missing pieces here.';
  if(active()===f)renderResults();
 }

 function pos(e){
  const r=cv.getBoundingClientRect(),f=active();
  const [x,y]=imagePoint(f,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
  return [bound(x,0,1)*f.w,bound(y,0,1)*f.h]
 }
 cv.onpointerdown=e=>{
  if(!e.isPrimary||!active())return;
  cv.focus({preventScroll:true});cv.setPointerCapture(e.pointerId);
  if(mode==='trace'||mode==='mark'){
   if(mode==='mark'&&points.length===2)points=[];
   points.push(pos(e));sync();return
  }
  drag=[e.clientX,e.clientY]
 };
 cv.onpointermove=e=>{
  if(!drag||!active()||!e.isPrimary)return;
  const f=active(),r=cv.getBoundingClientRect();
  const dx=(e.clientX-drag[0])/r.width/f.z,dy=(e.clientY-drag[1])/r.height/f.z;
  if(cut){cut.dx=bound(cut.dx+dx*f.w,-cut.cx,f.w-cut.cx);cut.dy=bound(cut.dy+dy*f.h,-cut.cy,f.h-cut.cy)}
  else {if(f.z===1)pan(f,0,0,1.35);pan(f,-dx,-dy);sync()}
  drag=[e.clientX,e.clientY];paint()
 };
 cv.onpointerup=cv.onlostpointercapture=cv.onpointercancel=()=>drag=null;
 function look(x,y,ratio){
  const f=active();if(!f)return;
  if(!ratio&&f.z===1)pan(f,0,0,1.5);
  pan(f,x/f.z,y/f.z,f.z*(ratio||1));sync()
 }
 const actions={
  back:()=>go(index-1),next:()=>go(index+1),left:()=>look(-.18,0),right:()=>look(.18,0),
  in:()=>look(0,0,1.3),out:()=>look(0,0,1/1.3),fit:()=>look(0,0,.2),
  expand:async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await host.requestFullscreen()}catch{el('help').textContent='Full screen unavailable in this browser.'}},
  pan:()=>setMode('pan'),trace:()=>setMode('trace'),mark:()=>setMode('mark'),cancel:()=>setMode('pan'),
  undo:()=>{points.pop();sync()},
  box:()=>{
   if(points.length!==2)return;
   const [[x,y],[u,v]]=points,w=Math.abs(u-x),h=Math.abs(v-y);
   if(w<10||h<10){el('help').textContent='Select a larger area.';points=[];paint();return}
   addPiece(active(),[Math.min(x,u),Math.min(y,v),w,h],el('kind').value)
  },
  cut:()=>{
   const f=active();cut=cutPhoto(f.edited||f.src,points);
   if(!cut){el('help').textContent='Draw a larger closed outline.';return}
   mode='move';points=[];sync()
  },
  apply:()=>{
   if(!cut)return;
   const f=active(),dest=document.createElement('canvas');dest.width=f.w;dest.height=f.h;
   composite(dest.getContext('2d'),f.edited||f.src,cut);f.edited=dest;setMode('pan');restore.hidden=false
  },
  save:()=>{
   const f=active(),dest=document.createElement('canvas');dest.width=f.w;dest.height=f.h;
   composite(dest.getContext('2d'),f.edited||f.src,cut);
   const a=document.createElement('a');a.href=dest.toDataURL();a.download='room-view-'+(index+1)+'.png';a.click()
  },
  review:()=>{
   const more=document.getElementById('erNext');
   if(more&&more.textContent.includes('Edit pins'))more.click();
   document.getElementById('photoItems').scrollIntoView({block:'start'})
  }
 };
 const restore=document.createElement('button');restore.type='button';restore.textContent='Restore original';restore.hidden=true;
 restore.onclick=()=>{active().edited=null;restore.hidden=true;setMode('pan')};button('save').after(restore);
 for(const [name,fn] of Object.entries(actions))button(name).onclick=fn;
 el('size').oninput=()=>{if(cut){cut.scale=Number(el('size').value)/100;paint()}};
 cv.onkeydown=e=>{
  const fn={ArrowLeft:actions.left,ArrowRight:actions.right,ArrowUp:()=>look(0,-.16),ArrowDown:()=>look(0,.16),
   w:actions.next,s:actions.back,a:actions.left,d:actions.right,'+':actions.in,'=':actions.in,'-':actions.out,Escape:actions.cancel}[e.key];
  if(fn){e.preventDefault();e.stopPropagation();fn()}
 };
 function clear(){
  epoch++;frames=[];index=0;points=[];mode='pan';drag=cut=null;pending=Promise.resolve();
  cv.width=cv.height=1;el('viewer').hidden=true;el('views').replaceChildren();el('matches').replaceChildren();
  restore.hidden=true;closeAR?.()
 }
 document.getElementById('capture')?.addEventListener('click',()=>closeAR?.(),true);
 for(const name of ['xr','live'])button(name).onclick=()=>{
  stop();closeAR?.();closeAR=startAR(name,el('model').value,el('arMsg'))
 };
 function visibility(){host.hidden=panel.disabled||!study.whole();if(host.hidden)closeAR?.()}
 new MutationObserver(visibility).observe(panel,{attributes:true,attributeFilter:['disabled','hidden']});
 new MutationObserver(inventory).observe(document.getElementById('photoItems'),{childList:true});
 panel.addEventListener('change',inventory);
 document.getElementById('roomTool').addEventListener('change',visibility);
 window.addEventListener('pagehide',()=>closeAR?.());
 visibility();
 return {frame,clear,firstResults,count:()=>frames.length,show:()=>host.scrollIntoView({block:'start'})}
}
