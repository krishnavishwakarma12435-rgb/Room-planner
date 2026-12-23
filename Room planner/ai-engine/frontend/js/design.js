const $=id=>document.getElementById(id);
const rooms=['Bedroom','Living Room','Kitchen','Dining Room','Study Room','Bathroom','Kids Room','Home Office','Balcony'];
const kinds=['Bed','Sofa','Table','Chair','Wardrobe','Cabinet','Sink','Stove','Fridge','TV Unit','Bookshelf','Bath','Plant'];
$('designType').append(...rooms.map(x=>new Option(x,x)));
let existing=false,photos=[];
function choose(v){existing=v;$('uploadPanel').disabled=!v;$('designForm').hidden=false;$('uploadPanel').hidden=!v;$('modeTitle').textContent=v?'Design with your furniture':'Design from scratch';$('recommendations').replaceChildren();$('designForm').scrollIntoView({behavior:'smooth'});}
$('scratchMode').onclick=()=>choose(false);$('existingMode').onclick=()=>choose(true);
import { setupPhotos } from './photos.js';
setupPhotos(kinds, items => {
  photos = items;
  $('recommendations').replaceChildren();
});
$('designForm').addEventListener('input', () => $('recommendations').replaceChildren());
const palettes={'Modern Luxury':['#d9cfc0','#a98461'],'Minimalist':['#f4f0e8','#d6c5ac'],'Dark Luxury':['#51463e','#71513b'],'Traditional':['#d5b895','#9e7047']};
$('designStyle').onchange=()=>{if(!existing){const p=palettes[$('designStyle').value];$('designWall').value=p[0];$('designFloor').value=p[1];}};
import {problem,limit} from './room-rules.js';
$('designForm').onsubmit=e=>{
 e.preventDefault();
 const out=$('recommendations'),type=$('designType').value;
 out.replaceChildren();
 if(existing&&!photos.length){out.textContent='Upload at least one furniture photo.';return}
 const items=existing?photos.map(p=>({kind:p.select.value,w:+p.inputs[0].value,d:+p.inputs[1].value,h:+p.inputs[2].value,color:p.color.value})):null;
 const warning=problem(type,(items||[]).map(i=>i.kind));
 if(warning){out.textContent=warning;return}
 if(existing&&$('roomTool').value==='room'&&photos.length===1&&!confirm('Only one piece is marked. Create a one-piece plan?'))return;
 const data={name:$('designName').value.trim()||type,type,w:+$('designW').value,d:+$('designD').value,h:+$('designH').value,style:$('designStyle').value,wall:$('designWall').value,floor:$('designFloor').value,items};
 const heading=document.createElement('h3'),note=document.createElement('p');
 heading.textContent='Recommended arrangements';
 const python=document.body.dataset.roomlyMode==='flask';
 note.textContent='Up to '+limit(type)+' pieces, subject to space. '+(python?'AI uses Python.':'Local mode uses browser layouts. Start Flask for Python AI.')+' Check clearances before moving furniture.';
 out.append(heading,note);
 for(const [mode,desc] of [['AI','Optimize with Python and show walking distances.'],['Space saving','Free the centre.'],['Balanced','Balance the layout.'],['Comfort','Prioritize central positions.']]){
  if(mode==='AI'&&!python)continue;
  const btn=document.createElement('button');btn.type='button';btn.className='mode-action';btn.textContent=mode+' — '+desc;
  btn.onclick=()=>{
   if(!window.roomlyRecommend){note.textContent='3D studio unavailable. Check internet and WebGL.';return}
   if(window.roomlyRecommend({...data,id:crypto.randomUUID(),mode})===false)return;
   $('editor').scrollIntoView({behavior:'smooth'});
  };
  out.append(btn);
 }
};
