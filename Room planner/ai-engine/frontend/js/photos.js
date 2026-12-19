// Roomly photo tour 1
import {setupTour} from './real-tour.js';
import {detectRoom as tourDetector} from './vision.js';
import { roomStudy } from './room-study.js';
import { identify, finish } from './vision.js';

export function setupPhotos(kinds, changed) {
  const byId = id => document.getElementById(id);
  const panel = byId('uploadPanel'), list = byId('photoItems');
  const notice = byId('photoNotice'), video = byId('lens');
  const items = new Set();
  let queue = Promise.resolve(), stream, session = 0;
  const update = () => changed([...items]);
  const study=roomStudy(panel,add,()=>{items.clear();list.replaceChildren();update();},()=>items.size);
  function add(frame,result,number,removed) {
    const row = document.createElement('article');
    row.className = 'piece';
    row.innerHTML = '<figure></figure><div><small>FURNITURE STUDY</small><p role="status">Identifying on device… First use downloads the model. You can choose manually now.</p><label>Closest model<select required></select></label><div class="measure"></div><label>Finish<input type="color"></label><button type="button">Remove</button></div>';
    const select = row.querySelector('select'), color = row.querySelector('input');
    const note = row.querySelector('p');
    row.querySelector('figure').append(frame);
    select.append(new Option('Choose a model',''), ...kinds.map(k=>new Option(k,k)));
    color.value = finish(frame);
    let customized = false;
    color.oninput = () => { customized=true; update(); };
    const inputs = ['Width','Depth','Height'].map(name=>{
      const label=document.createElement('label'), field=document.createElement('input');
      label.textContent=name+' (m)';
      Object.assign(field,{type:'number',required:true,min:'.1',max:'12',step:'.01',placeholder:'0.00'});
      label.append(field); row.querySelector('.measure').append(label);
      return field;
    });
    const item={select,inputs,color};
    items.add(item); list.append(row); update();
    row.querySelector('button').onclick=()=>{items.delete(item);row.remove();removed?.();update();};
    if(number){
      if(typeof number==='string' && number.startsWith('V')){
        row.querySelector('small').textContent='TOUR '+number;
        note.textContent=result?'Review this suggested match.':'Selected manually. Check the size.';
        return item;
      }
      row.querySelector('small').textContent='PHOTO PIN '+number;
      if(result)select.value=result.kind;
      note.textContent=result ? result.kind+' · '+result.score+'% confidence. Verify the model.' : 'Marked by you. Choose the closest model.';
      return item;
    }
    queue=queue.then(async()=>{
      if (!items.has(item)) return;
      try {
        const result=await identify(frame);
        if (!items.has(item)) return;
        if (!result) { note.textContent='No clear match. Choose the closest model.'; return; }
        if (select.value) { note.textContent='Model selected manually.'; return; }
        select.value=result.kind;
        if (!customized) color.value=finish(frame,result.box);
        note.textContent='Suggested '+result.kind+' · '+result.score+'% confidence. Check the fit.';
        update();
      } catch {
        note.textContent='Detector unavailable. Choose a model manually.';
      }
    });
  }
  const tour=setupTour({panel,study,add,items,kinds,stop,detect:tourDetector,update});
  panel.addEventListener('roomly-clear-tour',()=>{session++;tour.clear()});
  panel.addEventListener('roomly-first-scan',e=>tour.firstResults(e.detail.frame,e.detail.results));
  function sample(source,w,h) {
    if(study.whole() && tour.count()>=8){notice.textContent='Up to 8 angles. Remove the room to start again.';return}
    if (items.size>=20) throw Error('Up to 20 pieces per room.');
    if (!w || !h) throw Error('Wait for the camera preview.');
    const canvas=document.createElement('canvas'), scale=Math.min(1,(study.whole()?1440:720)/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*scale)); canvas.height=Math.max(1,Math.round(h*scale));
    canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
    if(study.whole())tour.frame(canvas);else add(canvas);
  }
  async function files(batch) {
    notice.textContent='';
    if(study.whole() && batch.length+tour.count()>8){
      notice.textContent='Up to eight views per room. Extra photos skipped.';
      batch=Array.from(batch).slice(0,Math.max(0,8-tour.count()));
    }
    const loadingRoom=study.whole(),batchSession=session;
    for (const file of batch) {
      if (items.size>=20) {notice.textContent='Up to 20 pieces per room.';break;}
      if (!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10485760) {
        notice.textContent='Choose JPG, PNG or WebP up to 10 MB each.';continue;
      }
      const url=URL.createObjectURL(file), image=new Image();
      try {image.src=url;await image.decode();if(batchSession!==session||loadingRoom!==study.whole()||panel.disabled)return;sample(image,image.naturalWidth,image.naturalHeight);}
      catch {notice.textContent='Could not open this photo. Try another image.';}
      finally {URL.revokeObjectURL(url);}
    }
  }
  const gallery=byId('gallery'), drop=byId('dropPhoto');
  gallery.onchange=()=>{files([...gallery.files]);gallery.value='';};
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');files([...e.dataTransfer.files]);};
  function stop() {
    session++;stream?.getTracks().forEach(track=>track.stop());stream=null;
    video.srcObject=null;byId('cameraBox').hidden=true;
  }
  byId('capture').onclick=async()=>{
    stop();const id=session;notice.textContent='';
    try {
      const feed=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
      if(id!==session){feed.getTracks().forEach(t=>t.stop());return;}
      stream=feed;video.srcObject=feed;byId('cameraBox').hidden=false;await video.play();
    } catch {if(id===session){stop();notice.textContent='Camera unavailable. Allow access or choose a photo.';}}
  };
  byId('snap').onclick=()=>{
    try {sample(video,video.videoWidth,video.videoHeight);stop();}
    catch(error){notice.textContent=error.message;}
  };
  byId('stopLens').onclick=stop;
  window.addEventListener('pagehide',stop);
  window.addEventListener('hashchange',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  byId('scratchMode').addEventListener('click',stop);
  byId('designForm').addEventListener('submit',stop);
  byId('photoStart').onclick=()=>{byId('existingMode').click();panel.scrollIntoView({block:'start'});};
}
