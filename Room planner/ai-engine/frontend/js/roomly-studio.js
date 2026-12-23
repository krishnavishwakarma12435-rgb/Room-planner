(()=>{
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const dirs=['NW','N','NE','W','Centre','E','SW','S','SE'];
function direction(cell,north){
 let x=cell%3,y=Math.floor(cell/3);
 for(let i=0;i<north;i++)[x,y]=[y,2-x];
 return dirs[y*3+x];
}
function transparent(data,w,h,t){
 const seen=new Uint8Array(w*h),q=[];
 function add(i){
  if(seen[i])return;
  seen[i]=1;
  const k=i*4;
  if(Math.max(255-data[k],255-data[k+1],255-data[k+2])<=t||data[k+3]===0)q.push(i);
 }
 for(let i=0;i<w;i++){add(i);add(w*(h-1)+i)}
 for(let i=0;i<h;i++){add(i*w);add(i*w+w-1)}
 for(let j=0;j<q.length;j++){
  const i=q[j];data[4*i+3]=0;
  if(i%w)add(i-1);if(i%w<w-1)add(i+1);if(i>=w)add(i-w);if(i<w*(h-1))add(i+w);
 }
}
function suggest(W,H,item,obstacles){
 const a=item.angle*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
 const w=c*item.w+s*item.h,h=c*item.h+s*item.w;
 if(w>W*.96||h>H*.9)return null;
 let best=null;
 for(let row=0;row<=8;row++)for(let col=0;col<=16;col++){
  const x=W*.02+(W*.96-w)*col/16,y=(.64+row*.04)*H-h;
  if(y<0)continue;
  let cost=Math.abs((y+h)/H-.84)+.45*Math.abs(Math.abs((x+w/2)/W-.5)-.26);
  for(const [X,Y,A,B] of obstacles){
   const overlap=Math.max(0,Math.min(x+w,X+A)-Math.max(x,X))*Math.max(0,Math.min(y+h,Y+B)-Math.max(y,Y));
   cost+=5*overlap/Math.min(w*h,Math.max(1,A*B));
  }
  if(!best||cost<best.cost)best={x:x+w/2,y:y+h/2,cost};
 }
 return best;
}
function mount(){
 const $=id=>document.getElementById(id);
 if($('rsPhoto'))return;
 const go=detail=>window.dispatchEvent(new CustomEvent('rw:go',{detail}));
 const section=(id,html,parent=document.body)=>{
  const el=document.createElement('section');el.id=id;el.className='rs';el.innerHTML=html;parent.prepend(el);return el;
 };
 const photo=section('rsPhoto',`
 <div class="rsRow"><div><small>01 &nbsp; / &nbsp; PHOTO STUDIO</small><h2>Room editor</h2></div>
 <button class="rsGold" id="rsLoad">+ Room photos</button><button id="rsCapture">Camera</button><a href="#vision">Live vision & AR ↗</a>
 <input hidden type="file" id="rsRooms" multiple accept="image/*"><input hidden type="file" id="rsCam" capture="environment" accept="image/*"></div>
 <div class="rsRow" id="rsViews"></div>
 <p role="status" id="rsMsg"></p>
 <div class="rsLayout">
 <div class="rsStage">
 <div id="rsEmpty"><h3>Start with your own space.</h3><p>Drop up to 8 room photos here. Each angle has its own edits.</p>
 <button class="rsGold" id="rsPick">Choose a photo</button><p>Temporary session · Export before leaving or refreshing.</p></div>
 <div id="rsWork" hidden>
 <div class="rsRow"><button id="rsUndo">↶ Undo</button><button id="rsRedo">↷ Redo</button>
 <label>Original <input type="range" id="rsSplit" min="0" max="100" value="100" aria-label="Edited percentage"> Edited</label>
 <button class="rsGold" id="rsSave">Export PNG ↓</button><button id="rsDrop">Close view</button></div>
 <canvas id="rsCanvas" tabindex="0" aria-label="Drag furniture or outline a region by clicking corners"></canvas>
 <div id="rsOutline" hidden><p>Tap around the edges. Use 3 or more points. Background repair estimates nearby colours.</p>
 <div class="rsRow"><button id="rsCut">Lift & move</button><button id="rsErase">Remove</button>
 <input type="color" id="rsTint" value="#c98e61" aria-label="Surface colour"><button id="rsPaint">Tint area</button>
 <button id="rsBack">Last point ↶</button><button id="rsCancel">Cancel</button></div></div>
 <div class="rsRow" id="rsLayers"></div>
 <div id="rsEdit" hidden><div class="rsRow">
 <label>Size <input id="rsSize" type="range" min="5" max="180"></label>
 <label>Angle <input id="rsAngle" type="range" min="-180" max="180"></label>
 <button id="rsSuggest" class="rsGold">Suggest position</button><button id="rsWhite">Clear white edges</button><button id="rsFlip">Mirror</button><button id="rsDelete">Delete layer</button></div></div>
 </div></div>
 <aside><fieldset id="rsTools" disabled>
 <h3>In this room</h3><div class="rsRow"><button class="rsGold" id="rsScan">AI scan</button><button id="rsMark">Outline by hand</button></div>
 <div id="rsDetected" class="rsRow" aria-label="Detected objects"></div><p>Scan for common furniture with COCO-SSD. First use downloads the free model. Photos stay in your browser.</p>
 <h3>Add furniture</h3><div class="rsRow"><button id="rsAdd">+ Upload item</button><input hidden id="rsFile" type="file" accept="image/*"></div>
 <p>Paste an image or import a transparent PNG for clean edges.</p>
 <details><summary>Find furniture online</summary><input id="rsQuery" placeholder="Search for a chair" aria-label="Furniture search">
 <div class="rsRow" id="rsStores"></div>
 <input id="rsUrl" type="url" placeholder="Direct HTTPS image link" aria-label="Direct image URL"><button id="rsImport">Import image</button><p>If a site blocks import, download an allowed image and upload it here.</p></details>
 <h3>Light & colour</h3><select id="rsLook" aria-label="Photo lighting"></select>
 <div id="rsPalette" class="rsRow"></div><button id="rsAuto">Auto balance</button>
 <form id="rsCmd"><input aria-label="Edit command" placeholder="Move left, bigger, warm…"><button>Apply</button></form>
 <p>Quick commands · left, right, up, down, bigger, smaller, warm, cool, reset light</p>
 </fieldset><a href="#workspace">Explore inspiration ↗</a> · <a href="#vastu">Vastu ↗</a></aside></div>`);
 const C=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const ctx=c=>c.getContext('2d');
 const canvas=$('rsCanvas'),msg=t=>$('rsMsg').textContent=t;
 const looks={'Original':'none','Warm':'sepia(.23) brightness(1.07)','Cool':'saturate(.82) hue-rotate(348deg) brightness(1.09)','Soft daylight':'brightness(1.14) contrast(.93)','Evening':'brightness(.81) sepia(.28)'};
 const views=[];let v,points=null,drag=null,model,pending='Original';
 // Keep uploaded photos out of persistent browser storage.
 window.addEventListener('beforeunload',event=>{
  if(views.some(view=>view.undo.length&&view.exported!==view.s)){
   event.preventDefault();event.returnValue='';
  }
 });
 const layer=()=>v?.s.layers[v.sel];
 const act=(id,fn)=>$(id).onclick=fn;
 function record(){
  v.undo.push(v.s);if(v.undo.length>15)v.undo.shift();v.redo=[];
  v.s={...v.s,layers:v.s.layers.map(o=>({...o}))};
  $('rsSplit').value=100;
 }
 let scanEpoch=0; function clear(){scanEpoch++;$("rsDetected").replaceChildren();points=null;drag=null;maskLayer=null;brushMode('');if(v)v.boxes=[]}
 function history(from,to){
  if(!v[from].length)return;
  v[to].push(v.s);v.s=v[from].pop();v.sel=v.s.layers.length-1;clear();sync();
 }
 function render(c,ui){
  const g=ctx(c),{base,layers,look}=v.s,W=c.width,H=c.height;
  g.clearRect(0,0,W,H);g.save();g.filter=looks[look];g.drawImage(base,0,0);
  for(const o of layers){
   g.save();g.translate(o.x,o.y);g.rotate(o.angle*Math.PI/180);g.scale(o.flip?-1:1,1);
   g.shadowColor='#29190e55';g.shadowBlur=8;g.shadowOffsetY=5;g.drawImage(o.img,-o.w/2,-o.h/2,o.w,o.h);g.restore();
  }
  g.restore();if(!ui)return;
  const w=W*$('rsSplit').value/100;
  if(w<W){g.drawImage(v.original,w,0,W-w,H,w,0,W-w,H);g.fillStyle='white';if(w)g.fillRect(w,0,2,H);return}
  g.lineWidth=Math.max(2,W/470);g.strokeStyle='#ffd789';
  if(points&&maskLayer){g.save();g.globalAlpha=.46;g.drawImage(maskLayer,0,0);g.restore()}
  else if(points){
   g.beginPath();points.forEach(([x,y])=>{g.lineTo(x,y);g.fillStyle='#ffda85';g.fillRect(x-4,y-4,8,8)});g.closePath();g.stroke();
  }else if(layer()&&!v.boxes.length){
   const o=layer();g.save();g.translate(o.x,o.y);g.rotate(o.angle*Math.PI/180);g.strokeRect(-o.w/2,-o.h/2,o.w,o.h);g.restore();
  }
  for(const b of v.boxes){
   const [x,y,bw,bh]=b.bbox;g.strokeRect(x,y,bw,bh);const font=Math.max(12,W/65);g.font=font+'px Arial';
   const label=b.class+' '+Math.round(b.score*100)+'%',ty=Math.max(font+4,y);
   g.fillStyle='#2a1a12';g.fillRect(x,ty-font-4,g.measureText(label).width+10,font+6);g.fillStyle='#fff';g.fillText(label,x+5,ty-2);
  }
 }
 const draw=()=>render(canvas,true);
 function buttons(id,items,selected,fn){
  $(id).replaceChildren(...items.map((name,i)=>{
   const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',String(i===selected));b.onclick=()=>fn(i);return b;
  }));
 }
 function sync(){
  $('rsEmpty').hidden=!!v;$('rsWork').hidden=!v;$('rsTools').disabled=!v;
  buttons('rsViews',views.map((_,i)=>'View '+(i+1)),views.indexOf(v),i=>select(views[i]));
  if(!v)return;
  $('rsUndo').disabled=!v.undo.length;$('rsRedo').disabled=!v.redo.length;
  $('rsLook').value=v.s.look;$('rsOutline').hidden=!points;
  buttons('rsLayers',v.s.layers.map((o,i)=>o.name+' '+(i+1)),v.sel,i=>{clear();v.sel=i;sync()});
  $('rsEdit').hidden=!layer()||!!points;
  if(layer()){$('rsSize').value=layer().w/canvas.width*100;$('rsAngle').value=layer().angle}
  draw();
 }
 function select(view){
  v=view;clear();$('rsSplit').value=100;msg('');
  if(v){canvas.width=v.original.width;canvas.height=v.original.height}
  sync();
 }
 async function read(src){
  const img=new Image(),local=typeof src!=='string';
  if(local&&(!src.type.startsWith('image/')||src.size>20*1024*1024))throw Error('Choose an image under 20 MB.');
  if(!local){if(new URL(src).protocol!=='https:')throw Error('Use HTTPS.');img.crossOrigin='anonymous';img.referrerPolicy='no-referrer'}
  img.src=local?URL.createObjectURL(src):src;
  try{
   await img.decode();const r=Math.min(1,1440/Math.max(img.width,img.height));
   const c=C(Math.max(1,Math.round(img.width*r)),Math.max(1,Math.round(img.height*r)));ctx(c).drawImage(img,0,0,c.width,c.height);return c;
  }finally{if(local)URL.revokeObjectURL(img.src)}
 }
 async function rooms(files){
  let first,failed=0;
  for(const f of files){
   if(views.length>=8){failed++;continue}
   try{
    const original=await read(f);
    if(views.length>=8){failed++;continue}
    const item={original,s:{base:original,layers:[],look:pending},sel:-1,undo:[],redo:[],boxes:[]};views.push(item);first??=item;
   }catch{failed++}
  }
  if(first)select(first);
  if(failed)msg(failed+' skipped. Use up to 8 valid images under 20 MB each.');
 }
 function add(img,x,y,w,name){
  const h=w*img.height/img.width;
  v.s.layers.push({img,x,y,w,h,name,angle:0,flip:false});v.sel=v.s.layers.length-1;clear();sync();
 }
 async function furniture(f){
  const active=v;if(!active)return;
  try{const img=await read(f);if(active!==v)return;record();add(img,canvas.width*.5,canvas.height*.6,Math.min(canvas.width*.32,canvas.height*.48*img.width/img.height),'Item');msg('Drag to place. Resize below the photo.')}
  catch{msg('Could not load this image. Try an uploaded PNG or JPG instead.')}
 }
 for(const [id,input] of [['rsLoad','rsRooms'],['rsPick','rsRooms'],['rsCapture','rsCam'],['rsAdd','rsFile']]){
  act(id,()=>$(input).click());$(input).onchange=e=>{const files=Array.from(e.target.files);e.target.value='';if(files.length)input==='rsFile'?furniture(files[0]):rooms(files)};
 }
 photo.ondragover=e=>e.preventDefault();photo.ondrop=e=>{e.preventDefault();rooms([...e.dataTransfer.files])};
 document.addEventListener('paste',e=>{
  if(document.body.dataset.rwPage!=='photo'||document.querySelector('dialog[open]')||e.target.matches('input,textarea'))return;
  const f=e.clipboardData.files[0];if(f)v?furniture(f):rooms([f]);
 });
 $('gallery')?.addEventListener('change',e=>{if($('roomTool')?.value==='room')rooms([...e.target.files])},true);
 act('rsImport',()=>furniture($('rsUrl').value.trim()));
 const stores={'IKEA':'https://www.ikea.com/in/en/search/?q=','Amazon':'https://www.amazon.in/s?k=','Flipkart':'https://www.flipkart.com/search?q=','Pepperfry':'https://www.pepperfry.com/site_product/search?q=','Pinterest':'https://www.pinterest.com/search/pins/?q='};
 buttons('rsStores',Object.keys(stores),-1,i=>window.open(Object.values(stores)[i]+encodeURIComponent($('rsQuery').value||'chair'),'_blank','noopener,noreferrer'));
 act('rsUndo',()=>history('undo','redo'));act('rsRedo',()=>history('redo','undo'));
 act('rsDrop',()=>{if(confirm('Close this view and discard its edits?')){views.splice(views.indexOf(v),1);select(views[0])}});
 act('rsSave',()=>{
  const source=v,state=v.s;
  const c=C(canvas.width,canvas.height),name='Roomly-view-'+(views.indexOf(v)+1)+'.png';
  render(c,false);
  c.toBlob(blob=>{
   if(!blob)return msg('Could not create PNG. Please retry.');
   const a=document.createElement('a'),url=URL.createObjectURL(blob);
   a.download=name;a.href=url;document.body.append(a);a.click();a.remove();
   source.exported=state;
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  },'image/png');
 });
 $('rsSplit').oninput=draw;
 const pos=e=>{const r=canvas.getBoundingClientRect();return [clamp((e.clientX-r.left)*canvas.width/r.width,0,canvas.width),clamp((e.clientY-r.top)*canvas.height/r.height,0,canvas.height)]};
 function chooseBox(box){
  const [a,b,w,h]=box.bbox;
  outline([[a,b],[a+w,b],[a+w,b+h],[a,b+h]]);
  $('rsWide').checked=true;refine();
 }
 function outline(p=[]){clear();$('rsWide').checked=false;points=p;v.sel=-1;$('rsSplit').value=100;sync();msg('Outline the object or surface. For finer edges, trace it manually.')}
 act('rsMark',()=>outline());act('rsBack',()=>{maskLayer=null;brushMode('');points.pop();draw()});act('rsCancel',()=>{clear();sync();msg('')});
 canvas.onpointerdown=e=>{
  if(!v||!e.isPrimary)return;
  if($('rsSplit').value<100){$('rsSplit').value=100;draw();return}
  const [x,y]=pos(e);
  if(points){points.push([x,y]);draw();return}
  const box=v.boxes.find(({bbox:[a,b,w,h]})=>x>=a&&x<=a+w&&y>=b&&y<=b+h);
  if(box)return chooseBox(box);
  clear();v.sel=v.s.layers.findLastIndex(o=>{
   const r=o.angle*Math.PI/180,X=x-o.x,Y=y-o.y;
   return Math.abs(X*Math.cos(r)+Y*Math.sin(r))<=o.w/2&&Math.abs(Y*Math.cos(r)-X*Math.sin(r))<=o.h/2;
  });
  if(layer()){canvas.setPointerCapture(e.pointerId);drag={x:x-layer().x,y:y-layer().y,started:false}}
  sync();
 };
 function move(x,y){layer().x=clamp(x,0,canvas.width);layer().y=clamp(y,0,canvas.height)}
 canvas.onpointermove=e=>{
  if(!drag||!e.isPrimary)return;
  if(!drag.started){record();drag.started=true}
  const [x,y]=pos(e);move(x-drag.x,y-drag.y);draw();
 };
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>drag=null;
function setupRoomPanels(){
 const editor=document.getElementById('editor');
 const grid=editor?.querySelector('.editor-layout');
 const [left,right]=grid?.querySelectorAll('aside.editor-tools')||[];
 const view=grid?.querySelector('#roomCanvas');
 if(!view||!right||!left||!right.querySelector('#applySize')||!right.querySelector('#resetView'))return false;
 if(grid.dataset.panels)return true;
 grid.dataset.panels='ready';
 const groups=['Furniture','Room','Finishes','Item','Camera','Manage'];
 let current=0;
 function category(el){
  const id=el.querySelector('input,select')?.id||el.id;
  if(['theme','floorMaterial','wallColor','floorColor'].includes(id))return 2;
  if(['selectionLabel','itemColor','scaleX','scaleZ','scaleY','applyItem','rotateItem','deleteItem'].includes(id))return 3;
  if(['tourView','resetView'].includes(id))return 4;
  if(['saveDesign','loadSuite','resetRoom'].includes(id))return 5;
  return 1;
 }
 function switchTo(index){
  current=index;
  for(const parent of [left,right]){
   parent.classList.toggle('rwOff',(parent===left)!==(index===0));
   for(const b of parent.querySelectorAll('.rwSlot button'))b.setAttribute('aria-pressed',String(+b.dataset.index===index));
   parent.scrollTop=0;
  }
  for(const el of right.children)if(!el.classList.contains('rwSlot'))el.toggleAttribute('data-rw-hide',category(el)!==index);
 }
 for(const panel of [left,right]){
  const bar=document.createElement('div');bar.className='rwSlot';bar.setAttribute('role','group');bar.setAttribute('aria-label','Room tools');
  groups.forEach((label,i)=>{
   const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.index=i;
   b.onclick=()=>switchTo(i);bar.append(b);
  });
  panel.prepend(bar);
 }
 switchTo(0);
 const heading=editor.querySelector('.studio-heading a');
 if(heading){heading.textContent='← Library';heading.style.setProperty('display','inline-flex','important');heading.href='#workspace'}
 const caption=grid.querySelector('.studio-caption');
 if(caption)caption.textContent='Drag to orbit or move a piece · Scroll to move the page · Hold Shift and scroll to zoom';
 view.addEventListener('wheel',event=>{
  if(event.shiftKey||document.fullscreenElement)return;
  event.stopPropagation();
 },{capture:true,passive:true});
 let frame;
 function resize(){
  cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(document.body.dataset.rwPage==='editor')window.dispatchEvent(new Event('resize'))});
 }
 function zoomRoom(delta){
  const canvas=view.querySelector('canvas');if(!canvas)return;
  const box=canvas.getBoundingClientRect();
  canvas.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,shiftKey:true,deltaY:delta,clientX:box.x+box.width/2,clientY:box.y+box.height/2}));
 }
 const lens=document.createElement('div');lens.className='rwLens';
 for(const [label,sign,d] of [['Zoom out','−',110],['Zoom in','+',-110]]){
  const b=document.createElement('button');b.type='button';b.title=label;b.setAttribute('aria-label',label);b.textContent=sign;
  b.onclick=e=>{e.stopPropagation();zoomRoom(d)};lens.appendChild(b);
 }
 lens.onpointerdown=e=>e.stopPropagation();view.appendChild(lens);
 new MutationObserver(()=>{
  if(!view.contains(lens))view.appendChild(lens);
 }).observe(view,{childList:true});
 if(heading)heading.setAttribute('aria-label','Back to library');
 let fitTimer;
 function fitRoom(){
  clearTimeout(fitTimer);
  fitTimer=setTimeout(()=>{
   if(document.body.dataset.rwPage==='editor'&&!document.fullscreenElement)zoomRoom(85);
  },450);
 }
 document.querySelector('#workspace')?.addEventListener('click',e=>{if(e.target.closest('.room-tile'))fitRoom()});
 document.getElementById('resetView')?.addEventListener('click',fitRoom);
 new ResizeObserver(resize).observe(view);
 window.addEventListener('rw:view',e=>{if(e.detail==='editor'){switchTo(0);resize()}});
 document.addEventListener('fullscreenchange',resize);
 return true;
}
function watchStudio(){
 if(!setupRoomPanels()){
  const wait=new MutationObserver(()=>{if(setupRoomPanels())wait.disconnect()});
  wait.observe(document.body,{subtree:true,childList:true});
 }
}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watchStudio,{once:true});else watchStudio();
 // Photo surface editing
 // Coarse-to-fine exemplar fill. Only unmasked pixels can supply source texture.
 function repair(src,mask,bounds){
  const [x,y,w,h]=bounds,W=src.width,H=src.height;
  const pad=Math.max(45,Math.ceil(Math.max(w,h)*.88));
  const X=Math.max(0,x-pad),Y=Math.max(0,y-pad),cw=Math.min(W,x+w+pad)-X,ch=Math.min(H,y+h+pad)-Y;
  let prev=null;
  const max=Math.max(cw,ch),target=Math.min(490,max);
  for(let scale=Math.min(54,target);;scale=Math.min(target,scale*2)){
   const a=Math.max(2,Math.round(cw*scale/max)),b=Math.max(2,Math.round(ch*scale/max)),n=a*b;
   const work=C(a,b),g=ctx(work);g.drawImage(mask,X,Y,cw,ch,0,0,a,b);
   const alpha=g.getImageData(0,0,a,b).data;
   g.clearRect(0,0,a,b);g.drawImage(src,X,Y,cw,ch,0,0,a,b);
   const im=g.getImageData(0,0,a,b),d=im.data,known=[],holes=[],bad=new Uint8Array(n),donor=new Int32Array(n);
   for(let i=0;i<n;i++)if(alpha[i*4+3]>15)bad[i]=1;
   let sums=[0,0,0];
   const offsets=[-a-1,-a,-a+1,-1,1,a-1,a,a+1];
   for(let i=0;i<n;i++){
    if(bad[i])holes.push(i);
    else if(i%a>0&&i%a<a-1&&i>=a&&i<n-a&&!offsets.some(o=>bad[i+o])){
     known.push(i);for(let k=0;k<3;k++)sums[k]+=d[4*i+k];
    }
   }
   if(!known.length){if(scale===target)break;continue}
   if(prev){g.drawImage(prev,0,0,a,b)}
   const coarse=prev?g.getImageData(0,0,a,b).data:null;
   let seed=9137;
   function pick(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return known[seed%known.length]}
   for(const i of holes){
    for(let k=0;k<3;k++)d[4*i+k]=coarse?coarse[4*i+k]:sums[k]/known.length;
    donor[i]=pick();
   }
   const legal=new Uint8Array(n);for(const i of known)legal[i]=1;
   for(let pass=0;pass<4;pass++){
    const dir=pass%2?-1:1;
    for(let z=0;z<holes.length;z++){
     const i=holes[dir===1?z:holes.length-1-z],ix=i%a,iy=Math.floor(i/a);
     let cost=Infinity,match=donor[i];
     for(let trial=0;trial<10;trial++){
      const j=trial===0?donor[i]:trial===1?donor[i-dir]+dir:trial===2?donor[i-a*dir]+a*dir:pick();
      if(!legal[j])continue;
      const dx=j%a-ix,dy=Math.floor(j/a)-iy;
      let diff=(dx*dx+dy*dy*4)*3000/(scale*scale);
      for(let k=0;k<8&&diff<cost;k++){
       const o=offsets[k],u=i+o,t=j+o;
       if(u<0||u>=n||Math.abs(u%a-ix)>1)continue;
       const dr=d[4*u]-d[4*t],dg=d[4*u+1]-d[4*t+1],db=d[4*u+2]-d[4*t+2];
       diff+=(dr*dr+dg*dg+db*db)*(bad[u]?1:4);
      }
      if(diff<cost){cost=diff;match=j}
     }
     donor[i]=match;
     for(let k=0;k<3;k++)d[4*i+k]=d[4*match+k]*.78+d[4*i+k]*.22;
    }
   }
   g.putImageData(im,0,0);prev=work;
   if(scale===target)break;
  }
  if(!prev)return null;
  const out=C(W,H),g=ctx(out);g.drawImage(src,0,0);
  const fill=C(W,H),f=ctx(fill);f.drawImage(prev,X,Y,cw,ch);f.globalCompositeOperation='destination-in';f.drawImage(mask,0,0);
  g.drawImage(fill,0,0);return out;
 }
 // Estimate foreground from the centre and edge colours. Brush corrections override this guess.
 function smartMask(img,x,y,w,h){
  const g=ctx(img),im=g.getImageData(x,y,w,h),d=im.data,N=w*h;
  const edge=new Uint32Array(4096),core=new Uint32Array(4096),bin=new Uint16Array(N);
  let nc=0,ne=0;
  for(let i=0;i<N;i++){
   const u=(i%w+.5)/w,v=(Math.floor(i/w)+.5)/h;
   const c=bin[i]=(d[4*i]>>4)*256+(d[4*i+1]>>4)*16+(d[4*i+2]>>4);
   if(u<.07||u>.93||v<.07||v>.93){edge[c]++;ne++}
   if(u>.23&&u<.77&&v>.22&&v<.75){core[c]++;nc++}
  }
  const seen=new Uint8Array(N),queue=new Int32Array(N);let end=0;
  function check(i){
   if(seen[i])return;
   seen[i]=1;
   const c=bin[i],dx=(i%w+.5)/w-.5,dy=(Math.floor(i/w)+.5)/h-.5;
   if((edge[c]+.25)*nc>(core[c]+.25)*ne*(dx*dx+dy*dy<.09?1.5:.62))queue[end++]=i;
  }
  for(let i=0;i<w;i++){check(i);check(N-w+i)}
  for(let i=0;i<h;i++){check(i*w);check(i*w+w-1)}
  for(let z=0;z<end;z++){const i=queue[z];if(i%w)check(i-1);if(i%w<w-1)check(i+1);if(i>=w)check(i-w);if(i<N-w)check(i+w)}
  const mask=C(img.width,img.height),m=ctx(mask);
  for(let i=0;i<N;i++){d[i*4]=255;d[i*4+1]=190;d[i*4+2]=48;d[i*4+3]=255}
  for(let k=0;k<end;k++)d[queue[k]*4+3]=0;
  if(end>N*.97)return null;
  m.putImageData(im,x,y);return mask;
 }
 let maskLayer=null,brush='',stroke=null;
 const tools=document.createElement('div');tools.id='rsMaskTools';
 tools.innerHTML='<div class="rwPaintTools"><button id="rsSmart">Refine edges</button><button id="rsKeep">+ Keep</button><button id="rsTrim">− Exclude</button><label>Brush <input type="range" id="rsRadius" min="3" max="50" value="14"></label><button id="rsRestore">Reset mask</button></div><p>Gold shows the cutout. Adjust the edges before moving. Hidden detail is estimated.</p>';
 $('rsOutline').prepend(tools);
 function brushMode(mode){
  brush=mode;stroke=null;
  $('rsKeep').classList.toggle('active',mode==='keep');$('rsTrim').classList.toggle('active',mode==='trim');
 }
 function polygon(){
  if(!points||points.length<3){msg('Mark at least three corners first.');return null}
  const c=C(canvas.width,canvas.height),g=ctx(c);g.fillStyle='#ffbe30';g.beginPath();points.forEach(([x,y])=>g.lineTo(x,y));g.closePath();g.fill();return c;
 }
 function bounds(mask){
  const W=mask.width,H=mask.height,d=ctx(mask).getImageData(0,0,W,H).data;
  let x=W,y=H,r=-1,b=-1;
  for(let i=0;i<W*H;i++)if(d[4*i+3]>30){const u=i%W,t=Math.floor(i/W);x=Math.min(x,u);y=Math.min(y,t);r=Math.max(r,u);b=Math.max(b,t)}
  if(r-x<2||b-y<2)return null;
  return [x,y,r-x+1,b-y+1];
 }
 function refine(){
  const poly=polygon();if(!poly)return;
  const rect=bounds(poly);if(!rect)return msg('Choose a larger area.');
  maskLayer=smartMask(v.s.base,...rect)||poly;
  if(maskLayer!==poly){const m=ctx(maskLayer);m.globalCompositeOperation='destination-in';m.drawImage(poly,0,0);m.globalCompositeOperation='source-over'}
  brushMode('keep');draw();msg('Brush over missing parts in gold. Use Exclude to remove extra background.');
 }
 act('rsSmart',refine);
 act('rsRestore',()=>{maskLayer=null;brushMode('');draw()});
 for(const [id,mode] of [['rsKeep','keep'],['rsTrim','trim']])act(id,()=>{
  maskLayer??=polygon();if(!maskLayer)return;
  brushMode(brush===mode?'':mode);draw();
 });
 function dab(e){
  const [x,y]=pos(e),m=ctx(maskLayer);
  m.save();m.globalCompositeOperation=brush==='trim'?'destination-out':'source-over';m.lineCap='round';m.lineWidth=2*$('rsRadius').value*canvas.width/canvas.getBoundingClientRect().width;m.strokeStyle='#ffbe30';
  m.beginPath();m.moveTo(...(stroke||[x-.1,y]));m.lineTo(x,y);m.stroke();m.restore();stroke=[x,y];draw();
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!points||!maskLayer||!e.isPrimary)return;
  e.stopImmediatePropagation();
  if(!brush){msg('Choose Keep or Exclude to brush, or Reset mask to edit the outline.');return}
  canvas.setPointerCapture(e.pointerId);dab(e);
 },true);
 canvas.addEventListener('pointermove',e=>{if(stroke&&maskLayer&&brush&&e.isPrimary)dab(e)},true);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>stroke=null);
 function lamaWorker(){
  const root='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
  const url='https://huggingface.co/g-ronimo/lama/resolve/main/lama_512_int8.onnx';
  let session,stage;
  async function setup(){
   stage='loading the ONNX runtime';
   importScripts(root+'ort.wasm.min.js');
   ort.env.wasm.wasmPaths=root;
   ort.env.wasm.numThreads=1;
   stage='downloading LaMa';
   let cache;
   try{cache=await caches.open('roomly-lama-512-v1')}catch{}
   let bytes=await (await cache?.match(url))?.arrayBuffer();
   if(!bytes){
    const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});
    if(!res.ok)throw Error('HTTP '+res.status);
    const reader=res.body.getReader(),parts=[];let size=0,last=-1;
    for(;;){
     const {done,value}=await reader.read();if(done)break;
     size+=value.length;if(size>90000000)throw Error('Unexpected model size');
     parts.push(value);
     const mb=Math.floor(size/1000000);
     if(mb!==last){last=mb;postMessage({status:'Downloading LaMa · '+mb+' MB / ~62 MB'})}
    }
    bytes=await new Blob(parts).arrayBuffer();
   }
   stage='starting the model';postMessage({status:'Preparing AI background repair…'});
   try{session=await ort.InferenceSession.create(new Uint8Array(bytes),{executionProviders:['wasm']})}
   catch(err){await cache?.delete(url);throw err}
   try{if(cache&&!(await cache.match(url)))await cache.put(url,new Response(bytes))}catch{}
  }
  onmessage=async({data})=>{
   try{
    if(!session)await setup();
    stage='rebuilding the room';postMessage({status:'Rebuilding wall and floor on this device…'});
    const input=new ort.Tensor('float32',data,[1,4,512,512]);
    const result=await session.run({[session.inputNames[0]]:input});
    const rgb=result[session.outputNames[0]].data;
    if(rgb.length!==3*512*512||!rgb.every(Number.isFinite))throw Error('Invalid prediction');
    postMessage({rgb},[rgb.buffer]);
   }catch(err){postMessage({error:stage+' · '+String(err.message).slice(0,155)})}
  };
 }
 let healer=null,idleTimer,stopRepair;
 function unloadHealer(){healer?.terminate();healer=null;clearTimeout(idleTimer)}
 function predict(data,report){
  clearTimeout(idleTimer);
  return new Promise((resolve,reject)=>{
   if(!healer){
    const url=URL.createObjectURL(new Blob(['('+lamaWorker.toString()+')()'],{type:'text/javascript'}));
    try{healer=new Worker(url)}finally{URL.revokeObjectURL(url)}
   }
   const limit=setTimeout(()=>fail('Timed out'),155000);
   function fail(error){clearTimeout(limit);unloadHealer();reject(Error(error))}
   stopRepair=()=>fail('Cancelled');
   healer.onerror=e=>fail(e.message||'Background worker stopped');
   healer.onmessage=({data})=>{
    if(data.status)return report(data.status);
    if(data.error)return fail(data.error);
    clearTimeout(limit);idleTimer=setTimeout(unloadHealer,90000);resolve(data.rgb);
   };
   healer.postMessage(data,[data.buffer]);
  });
 }
 function cleanupMask(src,mask,rect){
  const [x,y,w,h]=rect,W=src.width,H=src.height;
  const grow=Math.max(3,Math.round(Math.max(w,h)*.045));
  const wide=$('rsWide').checked;
  const out=C(W,H),g=ctx(out);g.fillStyle='white';
  if(wide){
   g.beginPath();g.roundRect(x-grow,y-grow,w+2*grow,h+grow*2.7,grow);g.fill();
  }else{
   for(let i=0;i<16;i++){const a=i*Math.PI/8;g.drawImage(mask,Math.round(grow*Math.sin(a)),Math.round(grow*Math.cos(a)))}
   g.drawImage(mask,0,0);
  }
  return out;
 }
 async function aiRepair(src,mask,rect,report){
  const [x,y,w,h]=rect,W=src.width,H=src.height;
  const edge=Math.max(256,Math.ceil(Math.max(w,h)*2.35));
  const cw=Math.min(edge,W),ch=Math.min(edge,H);
  const X=clamp(Math.round(x+w/2-cw/2),0,W-cw),Y=clamp(Math.round(y+h/2-ch/2),0,H-ch);
  const c=C(512,512),g=ctx(c),N=512*512;
  g.drawImage(src,X,Y,cw,ch,0,0,512,512);const im=g.getImageData(0,0,512,512),p=im.data;
  g.clearRect(0,0,512,512);g.drawImage(mask,X,Y,cw,ch,0,0,512,512);
  const a=g.getImageData(0,0,512,512).data,t=new Float32Array(N*4);let count=0;
  for(let i=0;i<N;i++){
   if(a[i*4+3]>12){t[i+3*N]=1;count++}
   else for(let k=0;k<3;k++)t[i+N*k]=p[4*i+k]/255;
  }
  if(count>N*.82||!count)throw Error('Select a smaller area with visible surroundings');
  const rgb=await predict(t,report);
  for(let i=0;i<N;i++)for(let k=0;k<3;k++)p[i*4+k]=rgb[i+N*k]*255;
  g.putImageData(im,0,0);
  const layer=C(W,H),f=ctx(layer);f.drawImage(c,X,Y,cw,ch);
  f.globalCompositeOperation='destination-in';f.filter='blur('+Math.min(3,Math.max(1,Math.max(w,h)*.007))+'px)';f.drawImage(mask,0,0);
  const result=C(W,H);ctx(result).drawImage(src,0,0);ctx(result).drawImage(layer,0,0);return result;
 }
 const repairBar=document.createElement('div');
 repairBar.innerHTML='<div class="rsRow"><label>Background <select id="rsMethod"><option value="ai">AI repair · LaMa</option><option value="fast">Quick texture</option></select></label><label><input type="checkbox" id="rsWide" style="min-height:0;width:auto"> Clear full box</label></div><small style="letter-spacing:0">First AI use downloads ~62 MB plus runtime. Processing stays here. Clear full box also replaces nearby detail inside the box.</small>';
 $('rsMaskTools').after(repairBar);
 const busy=document.createElement('dialog');
 busy.style.cssText='margin:auto;border:1px solid #d2a978;border-radius:20px;background:#352218;color:#ffedca;padding:26px;max-width:88vw;font:16px system-ui';
 busy.innerHTML='<div role="status">Preparing AI repair…</div><progress style="width:100%;accent-color:#e7b36b;margin:18px 0"></progress><button type="button" style="background:#ffe1ac;color:#392319;padding:9px 22px;border-radius:30px">Cancel</button>';
 document.body.append(busy);busy.querySelector('button').onclick=()=>stopRepair?.();busy.oncancel=e=>{e.preventDefault();stopRepair?.()};
 async function patch(mode){
  const mask=maskLayer||polygon();if(!mask)return;
  const rect=bounds(mask);if(!rect)return msg('Select a larger area.');
  const [x,y,w,h]=rect,src=v.s.base,W=src.width,H=src.height;
  let c;
  if(mode==='paint'){
   c=C(W,H);const g=ctx(c);g.drawImage(src,0,0);
   const tint=C(W,H),t=ctx(tint);t.drawImage(mask,0,0);t.globalCompositeOperation='source-in';t.fillStyle=$('rsTint').value;t.fillRect(0,0,W,H);
   g.globalCompositeOperation='multiply';g.globalAlpha=.55;g.drawImage(tint,0,0);
  }else{
   const fillMask=cleanupMask(src,mask,rect),area=bounds(fillMask);
   if(!area)return msg('Select an area to repair.');
   if($('rsMethod').value==='ai'){
    const active=v,state=v.s,report=s=>busy.firstElementChild.textContent=s;
    report('Preparing AI repair…');busy.showModal();
    try{
     c=await aiRepair(src,fillMask,area,report);
     if(v!==active||v.s!==state)return;
    }catch(e){
     if(e.message==='Cancelled')return msg('Repair cancelled. Your photo is unchanged.');
     $('rsMethod').value='fast';
     return msg('AI repair failed while '+e.message+'. Quick texture selected. Press the same action to retry locally.');
    }finally{stopRepair=null;busy.close()}
   }else{
    c=repair(src,fillMask,area);if(!c)return msg('Leave some surrounding space for repair.');
   }
  }
  const piece=C(w,h),p=ctx(piece);p.drawImage(src,-x,-y);p.globalCompositeOperation='destination-in';p.drawImage(mask,-x,-y);
  record();v.s.base=c;clear();
  if(mode==='cut')add(piece,x+w/2,y+h/2,w,'Cutout');else sync();
  msg(mode==='paint'?'Tint applied.':(mode==='cut'?'Drag your cutout. ':'')+($('rsMethod').value==='ai'?'LaMa AI repair complete.':'Quick texture applied.')+' Undo to refine.');
 }
 for(const [id,mode] of [['rsCut','cut'],['rsErase','erase'],['rsPaint','paint']])act(id,()=>patch(mode));
 function edit(fn){if(!layer())return msg('Select a layer first.');record();fn(layer());sync()}
 act('rsDelete',()=>edit(()=>{v.s.layers.splice(v.sel,1);v.sel--}));
 act('rsFlip',()=>edit(o=>o.flip=!o.flip));
 act('rsWhite',()=>edit(o=>{
  const c=C(o.img.width,o.img.height),g=ctx(c);g.drawImage(o.img,0,0);
  const d=g.getImageData(0,0,c.width,c.height);transparent(d.data,c.width,c.height,36);g.putImageData(d,0,0);o.img=c;
 }));
 function size(o,w){o.w=clamp(w,canvas.width*.05,canvas.width*1.8);o.h=o.w*o.img.height/o.img.width}
 for(const id of ['rsSize','rsAngle']){
  const input=$(id);let saved;
  input.oninput=()=>{if(!layer())return;if(saved!==v.s){record();saved=v.s}if(id==='rsSize')size(layer(),canvas.width*input.value/100);else layer().angle=+input.value;draw();$('rsUndo').disabled=false;$('rsRedo').disabled=true};
  input.onchange=()=>saved=null;
 }
 function look(name){if(!v){pending=name;return}record();v.s.look=name;sync()}
 Object.keys(looks).forEach(l=>$('rsLook').add(new Option(l,l)));$('rsLook').onchange=e=>look(e.target.value);
 act('rsAuto',()=>{
  const c=C(24,24),g=ctx(c);g.drawImage(v.original,0,0,24,24);const d=g.getImageData(0,0,24,24).data;
  let L=0,R=0;for(let i=0;i<d.length;i+=4){L+=(d[i]+2*d[i+1]+d[i+2])/4;R+=d[i]-d[i+2]}
  look(L/576<120?'Soft daylight':R/576>30?'Cool':'Warm');msg('Suggested from photo brightness and colour balance.');
 });
 function command(s){
  const steps={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
  if(Object.hasOwn(steps,s)){const [x,y]=steps[s];edit(o=>move(o.x+x*canvas.width*.03,o.y+y*canvas.height*.03))}
  else if(['bigger','smaller'].includes(s))edit(o=>size(o,o.w*(s==='bigger'?1.1:.9)));
  else if(['warm','cool','reset light'].includes(s))look(s==='warm'?'Warm':s==='cool'?'Cool':'Original');
  else msg('Try left, right, up, down, bigger, smaller, warm, cool or reset light.');
 }
 $('rsCmd').onsubmit=e=>{e.preventDefault();command(e.target[0].value.trim().toLowerCase())};
 canvas.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();command(e.key.slice(5).toLowerCase())}};
 function library(url){return new Promise((resolve,reject)=>{
  const el=document.createElement('script');el.src='https://cdn.jsdelivr.net/npm/'+url;el.onload=resolve;el.onerror=reject;document.head.append(el);
 })}
 async function detector(){
  if(!window.tf)await library('@tensorflow/tfjs@4.22.0/dist/tf.min.js');
  if(!window.cocoSsd)await library('@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
  return window.cocoSsd.load({base:'mobilenet_v2'}).catch(()=>window.cocoSsd.load({base:'lite_mobilenet_v2'}));
 }
 act('rsSuggest',async()=>{
  const active=v,item=layer();if(!item||$('rsScan').disabled)return;
  if(!v.boxes.length)await $('rsScan').onclick();
  if(v!==active||layer()!==item)return;
  const obstacles=v.boxes.map(b=>b.bbox);
  for(const o of v.s.layers)if(o!==item)obstacles.push([o.x-o.w/2,o.y-o.h/2,o.w,o.h]);
  const pick=suggest(canvas.width,canvas.height,item,obstacles);
  if(!pick||pick.cost>1)return msg('No clear spot found. Reduce the size or move by hand.');
  const found=v.boxes.length;
  clear();edit(o=>move(pick.x,pick.y));
  msg((found?'Considered '+found+' detected objects. ':'No detections available. Used a simple placement rule. ')+'Photo estimate only. Check actual floor space.');
 });
 act('rsScan',async()=>{
  const target=v,src=v.s.base,epoch=++scanEpoch;
  const alive=()=>epoch===scanEpoch&&v===target&&src===v.s.base;
  $('rsScan').disabled=true;msg('Preparing furniture scan…');
  try{
   const {scanViews,windowsFor,studioProposals}=await import('./room-scan.js');
   model??=await detector();
   const total=windowsFor(src.width,src.height).length;
   let pass=0;
   const matches=await scanViews(src,async(tile,threshold)=>{
    msg('Scanning view '+(++pass)+' of '+total+'…');
    const objects=await model.detect(tile,30,threshold);
    return studioProposals(objects);
   },alive);
   if(!alive())return;
   clear();
   v.boxes=matches.map(o=>({class:o.kind,score:o.score/100,bbox:o.box}));
   $('rsSplit').value=100;sync();
   buttons('rsDetected',matches.map(o=>o.kind+' '+Math.round(o.score)+'%'),-1,i=>chooseBox(v.boxes[i]));
   const n=matches.length;
   msg(n?n+' possible object'+(n===1?'':'s')+'. Tap a box or name to edit. Outline missed items by hand.':'No confident matches. Outline furniture manually.');
  }catch{if(alive())msg('AI scan unavailable. Check internet access or use Outline by hand.')}
  finally{$('rsScan').disabled=false}
 });
 sync();
 const guide=section('rsVastu',`
 <small>02 &nbsp; / &nbsp; VASTU</small><h2>Find your direction.</h2>
 <p>Use a top-down sketch. Check north with a compass first. These are optional traditional preferences, separate from the AI layout score.</p>
 <div class="rsLayout"><div class="rsStage"><div class="rsRow">
 <label>North points <select id="rsNorth"><option>Up ↑</option><option>Right →</option><option>Down ↓</option><option>Left ←</option></select></label>
 <label>Place <select id="rsObject"></select></label></div>
 <div id="rsMap"></div><p>Select a piece, then tap its current zone. Tap the same zone again to remove it. Multiple pieces can share a zone.</p></div>
 <aside><h3 id="rsVTitle"></h3><p id="rsSuggestion"></p><button id="rsPlace" class="rsGold">Use suggested zone</button>
 <h3 id="rsMatches" aria-live="polite"></h3><div id="rsNotes"></div><button id="rsClear">Reset sketch</button>
 <p>Keep doors, windows and walking paths clear. This sketch does not check real dimensions.</p><a href="#photo">Go to room editor ↗</a></aside></div>`);
 const rules={'Sofa':['W','SW','S'],'Bed':['SW','S'],'Desk':['N','E'],'Wardrobe':['SW','W'],'Stove':['SE','NW'],'Prayer space':['NE','E'],'Dining table':['W','E'],'Water feature':['NE','N'],'Entry':['N','E','NE'],'Plants':['E','N']};
 const object=$('rsObject'),north=$('rsNorth'),zones={};
 for(const name of Object.keys(rules))object.add(new Option(name,name));
 function plan(){
  const item=object.value,targets=rules[item],zone=i=>direction(i,north.selectedIndex);
  const labels=dirs.map((_,i)=>zone(i)+'\n'+Object.keys(zones).filter(k=>zones[k]===i).join(' · '));
  buttons('rsMap',labels,zones[item],i=>{if(zones[item]===i)delete zones[item];else zones[item]=i;plan()});
  Array.from($('rsMap').children).forEach((b,i)=>b.classList.toggle('rsGood',targets.includes(zone(i))));
  $('rsVTitle').textContent=item;$('rsSuggestion').textContent='Preferred zones in gold · '+targets.join(' or ');
  $('rsPlace').onclick=()=>{zones[item]=labels.findIndex((_,i)=>zone(i)===targets[0]);plan()};
  let matches=0;$('rsNotes').replaceChildren();
  for(const [k,i] of Object.entries(zones)){
   const ok=rules[k].includes(zone(i));if(ok)matches++;
   const p=document.createElement('p');p.textContent=k+' · '+zone(i)+(ok?' ✓':' → Try '+rules[k].join(' or '));$('rsNotes').append(p);
  }
  $('rsMatches').textContent=Object.keys(zones).length?matches+' of '+Object.keys(zones).length+' aligned':'Your sketch';
 }
 object.onchange=north.onchange=plan;act('rsClear',()=>{for(const k in zones)delete zones[k];plan()});
 window.addEventListener('rw:room',e=>{const type=String(e.detail?.type).toLowerCase();object.value=type.includes('bed')?'Bed':type.includes('kitchen')?'Stove':/office|study/.test(type)?'Desk':'Sofa';plan()});
 plan();
 function mountIdeas(){
 const collection=document.querySelector('#workspace .collection');
 if(!collection)return;
 const board=section('rsBoard',`<small>03 &nbsp; / &nbsp; INSPIRATION</small><h2>Ideas for your space.</h2>
 <div class="rsRow"><input type="search" id="rsSearch" placeholder="Search by room or colour" aria-label="Search ideas"><button id="rsFav" aria-pressed="false">♡ Favourites</button>
 <a href="https://www.pinterest.com/search/pins/?q=room%20interiors" target="_blank" rel="noreferrer">Explore Pinterest ↗</a></div>
 <p>Try a lighting preset and pick a tint for your photo. Favourites stay in this browser.</p><div id="rsPins"></div>`,collection);
 const styles=[
 ['Living room','Olive','Warm','736b43 dcc6a2 91532c'],['Bedroom','Linen','Soft daylight','d1b698 f7eee2 9a785d'],
 ['Kitchen','Porcelain','Cool','f3eae0 7d9090 b59b75'],['Dining room','Walnut','Evening','673f29 d6964d e7cfb9'],
 ['Study room','Garden','Soft daylight','4a5a43 b2b8a0 eedabe'],['Home office','Slate','Cool','34404b 98a4a4 c69a70'],
 ['Kids room','Apricot','Warm','efa878 edd4bd c38772'],['Bathroom','Stone','Cool','9a9084 d3d2cb ece6d6'],['Balcony','Terracotta','Warm','af593b 677552 e7bb92']];
 let fav=[],only=false,sprite=false;
 try{const stored=JSON.parse(localStorage.getItem('roomly-pins')||'[]');if(Array.isArray(stored))fav=stored}catch{}
 const grid=$('rsPins'),old=[...collection.querySelectorAll('.room-tile')];
 function pins(){
  grid.replaceChildren();
  styles.forEach(([room,title,light,colours],i)=>{
   if((only&&!fav.includes(i))||!(room+' '+title+' '+light).toLowerCase().includes($('rsSearch').value.trim().toLowerCase()))return;
   const card=document.createElement('article'),bg=document.createElement('div'),heart=document.createElement('button'),apply=document.createElement('button');
   bg.className='rsPicture';bg.style.backgroundColor='#'+colours.split(' ')[0];
   if(sprite){bg.style.backgroundImage='url(assets/gallery.png)';bg.style.backgroundPosition=(i%3*50)+'% '+(Math.floor(i/3)*50)+'%'}
   else{
    const tile=old.find(t=>t.textContent.toLowerCase().includes(room.toLowerCase()))||old[i];
    if(tile){
     const img=tile.querySelector('img');const source=[tile,...tile.querySelectorAll('*')].map(n=>getComputedStyle(n).backgroundImage).find(s=>s.includes('url('));
     bg.style.backgroundImage=img?'url("'+img.src+'")':source||'linear-gradient(135deg,#'+colours.split(' ').join(',#')+')';bg.style.backgroundSize='cover';
    }
   }
   heart.textContent=fav.includes(i)?'♥':'♡';heart.setAttribute('aria-label','Favourite '+room);heart.setAttribute('aria-pressed',fav.includes(i));
   heart.onclick=()=>{fav=fav.includes(i)?fav.filter(n=>n!==i):[...fav,i];try{localStorage.setItem('roomly-pins',JSON.stringify(fav))}catch{}pins()};
   bg.append(heart);const h=document.createElement('h3');h.textContent=title+' · '+room;
   apply.textContent='Try '+light.toLowerCase()+' →';apply.onclick=()=>{
    look(light);go('photo');msg(v?'Lighting applied. Choose a swatch, outline a surface and tap Tint area.':'Upload your room to try this lighting.');
    buttons('rsPalette',colours.split(' ').map(c=>'#'+c),-1,n=>{$('rsTint').value='#'+colours.split(' ')[n];outline()});
    for(const b of $('rsPalette').children){b.title=b.textContent;b.setAttribute('aria-label','Tint '+b.textContent);b.style.background=b.textContent;b.textContent=''}
   };
   const swatches=document.createElement('div');swatches.className='rsSwatch';swatches.style.background='linear-gradient(to right,#'+colours.split(' ').join(',#')+')';
   card.append(bg,swatches,h,apply);grid.append(card);
  });
  if(!grid.children.length)grid.textContent='No matches. Try another room or clear the filter.';
 }
 $('rsSearch').oninput=pins;act('rsFav',()=>{only=!only;$('rsFav').setAttribute('aria-pressed',only);pins()});
 pins();const preview=new Image();preview.onload=()=>{sprite=true;pins()};preview.src='assets/gallery.png';
 }
 if(document.querySelector('#workspace .collection'))mountIdeas();
 else window.addEventListener('roomly:collection',mountIdeas,{once:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
