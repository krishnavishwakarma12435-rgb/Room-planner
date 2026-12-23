import {mountMatch} from './reference-preview.js';

const $=s=>document.querySelector(s);
function photoLayout(){
 const photo=$('#rsPhoto'),layout=$('#rsPhoto .rsLayout'),canvas=$('#rsCanvas');
 if(!layout||!canvas)return;
 const stage=layout.querySelector('.rsStage'),work=$('#rsWork');
 function fit(){
  if(!layout.offsetWidth)return;
  const top=layout.getBoundingClientRect().top+window.scrollY;
  const h=Math.max(300,window.innerHeight-top-14);
  layout.style.setProperty('--room-height',h+'px');
  if(!work.offsetWidth||!canvas.width||!canvas.height)return;
  const toolbar=work.querySelector('.rsRow');
  const ratio=Math.min(work.clientWidth/canvas.width,Math.max(60,work.clientHeight-toolbar.offsetHeight-12)/canvas.height);
  canvas.style.setProperty('--photo-w',Math.floor(canvas.width*ratio)+'px');
  canvas.style.setProperty('--photo-h',Math.floor(canvas.height*ratio)+'px');
 }
 const resize=new ResizeObserver(fit);
 for(const el of [photo,stage,work,...photo.children,work.querySelector('.rsRow')])if(el)resize.observe(el);
 new MutationObserver(fit).observe(canvas,{attributes:true,attributeFilter:['width','height']});
 const reset=()=>requestAnimationFrame(()=>{
  if(!layout.offsetWidth)return;
  window.scrollTo({top:0,behavior:'instant'});stage.scrollTop=0;fit();
 });
 new MutationObserver(reset).observe($('#rsViews'),{childList:true});
 window.addEventListener('resize',fit);
 window.addEventListener('hashchange',reset);
 layout.querySelector('aside').setAttribute('aria-label','Photo tools');
 layout.querySelector('aside').tabIndex=0;
 reset();
}
function directionGuide(){
 const section=$('#rsVastu'),select=$('#rsObject'),aside=$('#rsVastu aside');
 if(!aside||!select)return;
 section.querySelector('h2').textContent='Plan by direction';
 section.querySelector('p').textContent='Set north to match your floor plan. Gold marks traditional Vastu preferences. Keep real doors and walking paths clear.';
 const view=document.createElement('div');
 view.className='rwScene';
 aside.prepend(view);
 function update(){
  const index=[0,1,4,1,2,0,3,8,0,8][select.selectedIndex]??0;
  view.style.backgroundImage='url("assets/gallery.png")';
  view.style.backgroundPosition=(index%3)*50+'% '+Math.floor(index/3)*50+'%';
 }
 select.addEventListener('change',update);update();
 const form=document.createElement('form');
 form.id='rwSun';
 form.innerHTML='<strong>Daylight today</strong> <small>· Optional</small><div class="rsRow"><input required minlength="2" maxlength="70" aria-label="City for daylight" placeholder="City, e.g. Indore"><button>Check daylight</button></div><output aria-live="polite">Enter a city to see local sunrise and sunset.</output><small>City lookup and daylight by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> · GeoNames</small>';
 section.querySelector('.rsStage').append(form);
 const result=form.querySelector('output'),button=form.querySelector('button');
 form.onsubmit=async e=>{
  e.preventDefault();if(button.disabled)return;
  const city=form.querySelector('input').value.trim();
  if(city.length<2)return;
  button.disabled=true;result.textContent='Checking daylight…';
  try{
   const signal=AbortSignal.timeout(8500);
   async function data(url){
    const r=await fetch(url,{signal,referrerPolicy:'no-referrer'});
    if(!r.ok)throw Error();
    return r.json();
   }
   const place=(await data('https://geocoding-api.open-meteo.com/v1/search?count=1&name='+encodeURIComponent(city))).results?.[0];
   if(!place){result.textContent='City not found. Try a nearby city.';return}
   const {daily}=await data('https://api.open-meteo.com/v1/forecast?latitude='+place.latitude+'&longitude='+place.longitude+'&daily=sunrise,sunset&forecast_days=1&timezone=auto');
   const times=[daily.sunrise[0],daily.sunset[0]].map(t=>t.split('T')[1]);
   result.textContent=[place.name,place.admin1,place.country].filter(Boolean).join(', ')+' · Sunrise '+times[0]+' · Sunset '+times[1]+' (local time)';
  }catch{result.textContent='Daylight unavailable. The direction guide still works offline.'}
  finally{button.disabled=false}
 };
}
function start(){
 photoLayout();directionGuide();
 const board=$('#rsBoard');
 if(board){
  // The shell forces every direct section child to display as a block.
  const gallery=board.closest('.collection');
  for(const [selector,display] of [['.room-cards','grid'],['.filters','flex'],['.collection-head','flex']]){
   gallery?.querySelector(selector)?.style.setProperty('display',display,'important');
  }
  mountMatch(board);
 }
}
if(document.readyState==='complete')start();else window.addEventListener('load',start,{once:true});
