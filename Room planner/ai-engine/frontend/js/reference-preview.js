// Two local images. Transfer colour statistics and editable furniture cutouts.
const makeCanvas=(w,h)=>{
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c;
};
function sample(image){
 const c=makeCanvas(32,32),ctx=c.getContext('2d');
 ctx.drawImage(image,0,0,32,32);
 const a=ctx.getImageData(0,0,32,32).data,m=[0,0,0],v=[0,0,0];
 for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++){
  m[k]+=a[i+k]/1024;v[k]+=a[i+k]**2/1024;
 }
 return m.map((n,k)=>[n,Math.sqrt(Math.max(1,v[k]-n*n))]);
}
function tone(room,ref){
 const from=sample(room),to=sample(ref),c=makeCanvas(room.width,room.height),ctx=c.getContext('2d');
 ctx.drawImage(room,0,0);
 const img=ctx.getImageData(0,0,c.width,c.height);
 const map=from.map(([mean,sd],k)=>Array.from({length:256},(_,x)=>to[k][0]+(x-mean)*Math.max(.7,Math.min(1.3,to[k][1]/sd))));
 for(let i=0;i<img.data.length;i+=4)for(let k=0;k<3;k++)img.data[i+k]=map[k][img.data[i+k]];
 ctx.putImageData(img,0,0);return c;
}
let detector;
async function furnitureModel(){
 async function script(name,url){
  if(window[name])return;
  await new Promise((resolve,reject)=>{
   const tag=document.createElement('script');tag.src=url;
   const timer=setTimeout(()=>{tag.remove();reject(Error('Offline'))},12000);
   tag.onload=()=>{clearTimeout(timer);resolve()};tag.onerror=()=>{clearTimeout(timer);reject(Error('Offline'))};
   document.head.append(tag);
  });
 }
 await script('tf','https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
 await script('cocoSsd','https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
 if(!detector)detector=window.cocoSsd.load().catch(err=>{detector=null;throw err});
 return detector;
}
export function mountMatch(board){
 const pins=board.querySelector('#rsPins');
 if(!pins||board.querySelector('#rwMatch'))return;
 const area=document.createElement('div');
 area.id='rwMatch';
 const find=s=>area.querySelector(s);
 area.innerHTML=`
 <div class="pair">
  <button type="button" class="drop"><img hidden alt="Reference"><span>1 · Drop or choose a design</span></button>
  <button type="button" class="drop"><img hidden alt="Your room"><span>2 · Drop or choose your room photo</span></button>
 </div>
 <input type="file" accept="image/png,image/jpeg,image/webp" hidden>
 <div class="rsRow"><button class="rsGold" id="rwBuild" disabled>Preview in my room</button><button id="rwLayouts">Explore 3D layouts ↓</button></div>
 <p role="status">Choose a room below or drop a saved Pinterest image. Use JPG, PNG or WebP up to 12 MB. Images stay in your browser.</p>
 <div id="rwResult" hidden>
  <div class="rsRow"><button id="rwDetect">Find furniture</button><button id="rwOutline">Trace a piece</button><button id="rwRemove">Remove piece</button><button id="rwOriginal">Show original</button><button id="rwExport" class="rsGold">Save PNG</button></div>
  <canvas aria-label="Room preview. Drag a piece to reposition it." tabindex="0"></canvas>
  <div class="rsRow"><label>Colour match <input id="rwMix" type="range" value="55" min="0" max="100"></label><label>Piece size <input id="rwScale" type="range" min="10" max="200" value="100"></label></div>
  <p>Concept collage · Drag pieces to adjust. Existing furniture stays in your photo. Auto detection downloads a model and may include background. Trace for cleaner edges.</p>
 </div>`;
 const link=board.querySelector('a[href*="pinterest"]');
 if(link)link.remove();
 const help=board.querySelector(':scope > p');
 if(help)help.textContent='Search by room or colour. Use a design as your reference or try its lighting in the photo editor.';
 pins.before(area);
 const notice=find('[role=status]'),build=find('#rwBuild'),input=find('input'),drops=[...area.querySelectorAll('.drop')];
 const result=find('#rwResult'),canvas=find('canvas'),ctx=canvas.getContext('2d'),scale=find('#rwScale'),mix=find('#rwMix');
 const photos=[null,null],requests=[0,0];
 let slot=0,version=0,matched,pieces=[],active,trace=null,drag=null,original=false;
 function install(i,c){
  if(!result.hidden&&pieces.length&&!confirm('Replace the current preview? Save a PNG first if you need it.'))return;
  result.before(notice);
  photos[i]=c;version++;
  const img=drops[i].querySelector('img');
  img.src=c.toDataURL('image/jpeg',.82);img.hidden=false;
  drops[i].querySelector('span').textContent=i?'Change room photo':'Change reference';
  result.hidden=true;build.disabled=!photos.every(Boolean);
  notice.textContent=build.disabled?(photos[0]?'Now add a photo of your room.':'Choose a reference design.'):'Ready to preview. You can adjust colour and furniture afterwards.';
 }
 async function load(i,file,index){
  const request=++requests[i];
  try{
   if(file&&(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>12*1024*1024))throw Error();
   const img=new Image(),url=file?URL.createObjectURL(file):'assets/gallery.png';
   try{img.src=url;await img.decode()}finally{if(file)URL.revokeObjectURL(url)}
   if(request!==requests[i])return;
   const w=img.naturalWidth/(file?1:3),h=img.naturalHeight/(file?1:3),s=Math.min(1,1600/Math.max(w,h));
   const c=makeCanvas(w*s,h*s);
   c.getContext('2d').drawImage(img,file?0:index%3*w,file?0:Math.floor(index/3)*h,w,h,0,0,c.width,c.height);
   install(i,c);
  }catch{notice.textContent='Unable to open that image. Choose a JPG, PNG or WebP file up to 12 MB.'}
 }
 drops.forEach((target,i)=>{
  target.onclick=()=>{slot=i;input.value='';input.click()};
  target.ondragover=e=>{e.preventDefault();target.classList.add('over')};
  target.ondragleave=()=>target.classList.remove('over');
  target.ondrop=e=>{
   e.preventDefault();e.stopPropagation();target.classList.remove('over');
   const id=e.dataTransfer.getData('application/x-roomly');
   if(i===0&&/^[0-8]$/.test(id))load(0,null,+id);
   else if(e.dataTransfer.files[0])load(i,e.dataTransfer.files[0]);
   else notice.textContent='Save the image to your device, then drop the image file here. Web links cannot be imported.';
  };
 });
 input.onchange=()=>{if(input.files[0])load(slot,input.files[0])};
 function cards(){
  pins.querySelectorAll('.rsPicture').forEach(pic=>{
   if(pic.dataset.ready)return;
   const [x,y]=pic.style.backgroundPosition.split(' ').map(parseFloat);
   const id=(x+3*y)/50;
   if(!Number.isInteger(id)||id<0||id>8)return;
   pic.dataset.ready='1';pic.draggable=true;
   pic.ondragstart=e=>e.dataTransfer.setData('application/x-roomly',String(id));
   const use=document.createElement('button');use.textContent='Use design';use.className='rsGold';use.type='button';
   use.onclick=e=>{e.stopPropagation();load(0,null,id);area.scrollIntoView({block:'start'})};
   pic.parentElement.append(use);
  });
 }
 cards();new MutationObserver(cards).observe(pins,{childList:true,subtree:true});
 find('#rwLayouts').onclick=()=>document.querySelector('.collection-head')?.scrollIntoView();
 function paint(){
  const source=trace?photos[0]:photos[1];
  if(canvas.width!==source.width||canvas.height!==source.height){canvas.width=source.width;canvas.height=source.height}
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0);
  if(trace){
   ctx.beginPath();trace.forEach(([x,y])=>ctx.lineTo(x,y));ctx.strokeStyle='#ffe691';ctx.lineWidth=3;ctx.stroke();return;
  }
  if(original)return;
  ctx.globalAlpha=mix.value/100;ctx.drawImage(matched,0,0);ctx.globalAlpha=1;
  for(const item of pieces){
   ctx.save();ctx.shadowColor='#25170955';ctx.shadowBlur=9;ctx.shadowOffsetY=5;
   ctx.drawImage(item.img,item.x,item.y,item.w,item.h);ctx.restore();
  }
 }
 function controls(){
  scale.disabled=find('#rwRemove').disabled=!active||!!trace||original;
  scale.value=active?.scale||100;
  find('#rwOriginal').textContent=original?'Show preview':'Show original';
  find('#rwOutline').textContent=trace?'Cancel trace':'Trace a piece';
  find('#rwExport').disabled=!!trace||original;
  find('#rwDetect').disabled=!!trace||original||pieces.length>0;
  find('#rwOriginal').disabled=!!trace;
  paint();
 }
 function add(x,y,w,h,points){
  if(pieces.length>=10||w<5||h<5)return;
  const c=makeCanvas(w,h),g=c.getContext('2d');
  if(points){
   g.beginPath();points.forEach(([a,b])=>g.lineTo(a-x,b-y));g.closePath();g.clip();
  }
  g.drawImage(photos[0],-x,-y);
  if(!points){
   g.globalCompositeOperation='destination-in';
   for(const horizontal of [true,false]){
    const gradient=g.createLinearGradient(0,0,horizontal?w:0,horizontal?0:h);
    for(const k of [0,.12,.88,1])gradient.addColorStop(k,k===0||k===1?'transparent':'#000');
    g.fillStyle=gradient;g.fillRect(0,0,w,h);
   }
  }
  const a=photos[1].width/photos[0].width,b=photos[1].height/photos[0].height,s=Math.min(a,b);
  active={img:c,x:(x+w/2)*a-w*s/2,y:(y+h/2)*b-h*s/2,w:w*s,h:h*s,scale:100};
  pieces.push(active);
 }
 function move(item,x,y){
  item.x=Math.max(0,Math.min(canvas.width-item.w,x));
  item.y=Math.max(0,Math.min(canvas.height-item.h,y));paint();
 }
 function point(e){
  const r=canvas.getBoundingClientRect();
  return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height].map((n,i)=>Math.max(0,Math.min(i?canvas.height:canvas.width,n)));
 }
 canvas.onpointerdown=e=>{
  if(original||!e.isPrimary)return;
  const [x,y]=point(e);canvas.setPointerCapture(e.pointerId);
  if(trace){trace=[[x,y]];return}
  active=[...pieces].reverse().find(t=>x>=t.x&&x<t.x+t.w&&y>=t.y&&y<t.y+t.h);
  drag=active?[x-active.x,y-active.y]:null;controls();
 };
 canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return;
  const [x,y]=point(e);
  if(trace){trace.push([x,y]);paint()}
  else if(drag&&active)move(active,x-drag[0],y-drag[1]);
 };
 canvas.onpointercancel=()=>{drag=null;if(trace)trace=[];paint()};
 canvas.onpointerup=()=>{
  drag=null;if(!trace)return;
  const xs=trace.map(p=>p[0]),ys=trace.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
  const before=pieces.length;
  if(trace.length>3)add(x,y,Math.max(...xs)-x,Math.max(...ys)-y,trace);
  trace=null;controls();notice.textContent=pieces.length>before?'Piece added. Drag it into position.':'Trace around a larger piece.';
 };
 scale.oninput=()=>{
  if(!active)return;
  const a=active,r=Math.min(scale.value/a.scale,canvas.width/a.w,canvas.height/a.h);
  const x=a.x+(1-r)*a.w/2,y=a.y+(1-r)*a.h/2;
  a.w*=r;a.h*=r;a.scale*=r;scale.value=a.scale;move(a,x,y);
 };
 mix.oninput=paint;
 find('#rwOriginal').onclick=()=>{original=!original;controls()};
 find('#rwOutline').onclick=()=>{
  if(pieces.length>=10){notice.textContent='Remove a piece first. Maximum 10 pieces.';return}
  version++;original=false;trace=trace?null:[];controls();
  result.scrollIntoView({block:'start',behavior:'instant'});
  notice.textContent=trace?'Draw around one item on the reference. Release to place it in your room.':'Trace cancelled.';
 };
 find('#rwRemove').onclick=()=>{pieces=pieces.filter(t=>t!==active);active=pieces.at(-1);controls()};
 find('#rwExport').onclick=()=>{
  const save=find('#rwExport');save.disabled=true;
  notice.textContent='Preparing PNG…';
  canvas.toBlob(blob=>{
   save.disabled=!!trace||original;
   if(!blob){notice.textContent='Export failed. Try a smaller room photo.';return}
   const a=document.createElement('a');
   a.download='roomly-concept.png';a.href=URL.createObjectURL(blob);
   a.textContent='Download PNG again';
   notice.textContent='PNG ready · ';notice.append(a);a.click();
   setTimeout(()=>{URL.revokeObjectURL(a.href);if(a.isConnected)notice.textContent='Choose Save PNG to export again.'},60000);
  },'image/png');
 };
 async function detect(){
  const token=++version;
  notice.textContent='Looking for furniture in the reference… You can trace manually at any time.';
  const scan=find('#rwDetect');scan.disabled=true;
  let timer;
  try{
   const objects=await Promise.race([furnitureModel().then(m=>m.detect(photos[0],15,.4)),new Promise((_,reject)=>{timer=setTimeout(reject,22000)})]);
   if(token!==version)return;
   for(const obj of objects)if(['couch','chair','bed','potted plant','tv','dining table','vase'].includes(obj.class))add(...obj.bbox);
   notice.textContent=pieces.length?pieces.length+' reference pieces placed. Drag or resize them.':'No furniture detected. Use Trace a piece to transfer an item.';
  }catch{if(token===version)notice.textContent='Detection unavailable. Trace a piece on your reference instead.'}
  finally{clearTimeout(timer);if(token===version)controls()}
 }
 find('#rwDetect').onclick=detect;
 build.onclick=()=>{
  if(!result.hidden&&pieces.length&&!confirm('Replace the edited preview?'))return;
  version++;matched=tone(photos[1],photos[0]);pieces=[];active=null;trace=null;drag=null;original=false;
  result.prepend(notice);
  result.hidden=false;controls();result.scrollIntoView({block:'start'});detect();
 };
}
