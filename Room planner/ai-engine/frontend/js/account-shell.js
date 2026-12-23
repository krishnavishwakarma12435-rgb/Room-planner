
(()=>{
const presets={'Living Room':[6.5,5.5,3.2],Bedroom:[6,6,3.1],Kitchen:[4,3.5,3],'Dining Room':[5,4,3],'Study Room':[4,3,3],Bathroom:[3,3,2.8],'Kids Room':[4,4,3],'Home Office':[4,3.5,3],Balcony:[4,3,3]};
const $=id=>document.getElementById(id);
const nav=document.querySelector('.hero-nav div,.hero-nav,header nav,nav');
const entry=document.createElement('button');
entry.id='rwLogin'; entry.textContent='Log in'; entry.type='button';
(nav||document.body).append(entry);
if(!nav)entry.style.cssText='position:fixed;right:18px;top:16px;z-index:3000';
document.body.insertAdjacentHTML('beforeend',`

<dialog id="rwAccount" aria-labelledby="rwTitle">
<div class="row"><b>R O O M L Y .</b><button type="button" id="rwClose" aria-label="Close">×</button></div>
<h2 id="rwTitle">Welcome back</h2>
<form id="rwCredentials">
<label>Email<input required type="email" autocomplete="username" id="rwEmail" maxlength="254"></label>
<label>Password<input required type="password" autocomplete="current-password" id="rwPass" minlength="8" maxlength="128" placeholder="At least 8 characters"></label>
<button class="primary" id="rwSubmit">Log in</button>
<button class="link" type="button" id="rwSwitch">Create account</button>
</form>
<form id="rwSetup" hidden>
<small id="rwUser"></small>
<label>Room type<select id="rwType"></select></label>
<label>Units<select id="rwUnit"><option value="1">Metres</option><option value="0.3048">Feet</option></select></label>
<div class="row">${['Width','Length','Height'].map((x,i)=>'<label>'+x+'<input id="rwN'+i+'" required type="number" min="0.01" step="any"></label>').join('')}</div>
<small id="rwNote"></small>
<button class="primary">Continue →</button>
<div class="row"><button class="link" id="rwSkip" type="button">Skip for now</button><button class="link" type="button" id="rwOut">Log out</button></div>
</form>
<div role="alert" id="rwError"></div></dialog>`);
const modal=$('rwAccount'),type=$('rwType'),unit=$('rwUnit'),nums=[0,1,2].map(i=>$('rwN'+i));
Object.keys(presets).forEach(k=>type.add(new Option(k,k)));
let user={},signup=false,factor=1,busy=false;
async function api(action,data){
 const res=await fetch('/account/'+action,data?{method:'POST',headers:{'Content-Type':'application/json','X-Roomly':'1'},body:JSON.stringify(data)}:{cache:'no-store'});
 if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Start the Flask server to use accounts.');
 const result=await res.json();
 if(!res.ok)throw Error(result.error||'Please try again.');
 return result;
}
async function run(fn){
 if(busy)return;
 busy=true;$('rwError').textContent='';
 try{await fn()}catch(e){$('rwError').textContent=e.message}finally{busy=false}
}
function fill(values){
 nums.forEach((n,i)=>n.value=+(values[i]/factor).toFixed(4));
}
function preset(){
 fill(presets[type.value]);
 $('rwNote').textContent='Suggested sizes. Edit before continuing or skip without saving.';
}
type.onchange=preset;
unit.onchange=()=>{
 const next=+unit.value;
 nums.forEach(n=>{if(n.value)n.value=+(+n.value*factor/next).toFixed(4)});
 factor=next;
};
const hero=$('home'),copy=hero?.querySelector('.hero-copy');
const house='<svg aria-hidden="true" class="rw-house" viewBox="0 0 26 26"><path d="M2 23V12L13 2l11 10v11H2ZM13 23v-6"/></svg>';
modal.querySelector('b').innerHTML=house+'ROOMLY.';
const units=document.createElement('div');
units.className='rw-units';
units.setAttribute('role','group');
units.setAttribute('aria-label','Measurement units');
unit.parentElement.hidden=true;
unit.parentElement.after(units);
function syncUnits(){
 Array.from(units.children).forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===unit.selectedIndex)));
}
Array.from(unit.options).forEach((opt,i)=>{
 const button=document.createElement('button');
 button.type='button';button.textContent=opt.text;
 button.onclick=()=>{unit.selectedIndex=i;unit.dispatchEvent(new Event('change'));syncUnits()};
 units.append(button);
});
syncUnits();
if(copy){
 const brand=hero.querySelector('.brand');
 if(brand)brand.innerHTML=house+'ROOMLY.';
 copy.querySelector('h1').innerHTML='Spaces to<br><em>feel at home.</em>';
 copy.querySelector('p').textContent='Move furniture in a photo, compare layouts or walk through your design in 3D.';
 const cta=document.createElement('div');
 cta.className='rw-cta';
 const photo=$('photoStart'), explore=copy.querySelector('.hero-action'), scratch=copy.querySelector('.custom-link');
 if(photo){
  const icon=photo.querySelector('svg');
  photo.replaceChildren();
  if(icon)photo.append(icon);
  photo.append('Design with a photo');cta.append(photo);
 }
 if(explore)cta.append(explore);
 if(scratch){
  scratch.textContent='Start from scratch';
  scratch.addEventListener('click',e=>{if($('scratchMode')){e.preventDefault();$('scratchMode').click()}});
  cta.append(scratch);
 }
 copy.append(cta);
 const foot=hero.querySelector('.hero-foot');
 if(foot){
  const scroll=document.createElement('span');
  scroll.textContent='SCROLL TO EXPLORE ↓';
  const moods=document.createElement('div');
  moods.className='rw-moods';
  moods.setAttribute('role','group');moods.setAttribute('aria-label','Homepage lighting');
  ['☼  Daylight','☀  Golden hour','☾  Dusk'].forEach((label,i)=>{
   const btn=document.createElement('button');
   btn.type='button';btn.textContent=label;btn.setAttribute('aria-pressed',String(i===0));
   btn.onclick=()=>{
    hero.dataset.mood=String(i);
    Array.from(moods.children).forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
   };
   moods.append(btn);
  });
  foot.replaceChildren(scroll,moods);
 }
}
function apply(r){
 if(!r)return;
 const select=$('designType');
 if(select){select.value=r.type;select.dispatchEvent(new Event('change',{bubbles:true}))}
 for(const [id,val] of [['designW',r.w],['designD',r.d],['designH',r.h]]){
  if($(id)){$(id).value=val;$(id).dispatchEvent(new Event('input',{bubbles:true}))}
 }
}
function show(){
 const logged=!!user.email;
 window.dispatchEvent(new CustomEvent('roomly:owner',{detail:user.email}));
 $('rwClose').hidden=!logged;
 entry.textContent=logged?'My account':'Log in';
 $('rwCredentials').hidden=logged;$('rwSetup').hidden=!logged;
 $('rwTitle').textContent=logged?'Enter your room dimensions':signup?'Create account':'Welcome back';
 $('rwSubmit').textContent=signup?'Create account':'Log in';
 $('rwSwitch').textContent=signup?'Already registered? Log in':'Create account';
 $('rwPass').autocomplete=signup?'new-password':'current-password';
 $('rwPass').value='';$('rwError').textContent='';
 if(logged){
  $('rwUser').textContent=user.email;
  const r=user.room;
  type.value=r?.type||'Living Room';factor=1;unit.value='1';syncUnits();
  if(r){fill([r.w,r.d,r.h]);$('rwNote').textContent='Your saved sizes. You can edit these later.'}else preset();
 }
 if(!modal.open)modal.showModal();
 (logged?type:$('rwEmail')).focus();
}
entry.onclick=()=>{signup=false;show()};
$('rwClose').onclick=()=>modal.close();
$('rwSwitch').onclick=()=>{signup=!signup;show()};
let recovering=false;
$('rwCredentials').insertAdjacentHTML('afterbegin','<div id="rwGoogle"></div>');
$('rwSubmit').insertAdjacentHTML('beforebegin','<label hidden id="rwCodeLabel">Recovery code<input id="rwCode" autocomplete="off"></label><label id="rwKeep"><input type="checkbox" id="rwRemember"> Remember me on this device</label>');
$('rwSwitch').insertAdjacentHTML('afterend','<button type="button" class="link" id="rwForgot">Forgot password?</button>');
$('rwSetup').insertAdjacentHTML('beforeend','<details id="rwSecurity"><summary>Account recovery</summary><p>Generate a one-use code and keep it private. A new code replaces the previous one.</p><button type="button" id="rwGenerate">Generate recovery code</button><output id="rwSecret"></output></details>');
$('rwGenerate').onclick=()=>run(async()=>{$('rwSecret').textContent=(await api('recovery',{})).code});
modal.addEventListener('close',()=>{$('rwSecret').textContent='';$('rwSecurity').open=false});
modal.addEventListener('cancel',e=>{if(!user.email)e.preventDefault()});
function resetMode(on){
 recovering=on;signup=false;show();
 $('rwCodeLabel').hidden=!on;$('rwCode').required=on;
 $('rwKeep').hidden=on;$('rwSwitch').hidden=on;$('rwGoogle').hidden=on;
 $('rwForgot').textContent=on?'Back to login':'Forgot password?';
 if(on){
  $('rwTitle').textContent='Reset password';$('rwSubmit').textContent='Set new password';
  $('rwPass').autocomplete='new-password';$('rwPass').placeholder='New password';
  $('rwError').textContent='Use the code generated in My account → Account recovery.';
 }else $('rwPass').placeholder='At least 8 characters';
}
$('rwForgot').onclick=()=>resetMode(!recovering);
function signedIn(data){
 user=data;show();
}
function initGoogle(){
if(window.roomlyGoogleId){
 const loader=document.createElement('script');
 loader.src='https://accounts.google.com/gsi/client';loader.async=true;
 loader.onload=()=>{
  const sdk=window.google.accounts.id;
  sdk.initialize({client_id:window.roomlyGoogleId,callback:r=>run(async()=>signedIn(await api('google',{credential:r.credential,remember:$('rwRemember').checked})))});
  sdk.renderButton($('rwGoogle'),{theme:'outline',shape:'pill',text:'continue_with',size:'large'});
 };
 loader.onerror=()=>{$('rwGoogle').textContent='Google unavailable. Use email below.'};
 document.head.append(loader);
}
}
$('rwCredentials').onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  const values={email:$('rwEmail').value,password:$('rwPass').value,remember:$('rwRemember').checked};
  if(recovering){
   await api('reset',{...values,code:$('rwCode').value});
   $('rwCode').value='';resetMode(false);$('rwError').textContent='Password changed. Log in again.';return;
  }
  signedIn(await api(signup?'signup':'login',values));
 });
};
function start(room){
 window.dispatchEvent(new CustomEvent('roomly:owner',{detail:user.email}));
 modal.close();apply(room);
 window.dispatchEvent(new CustomEvent('rw:room',{detail:room}));
 document.querySelector('#rwBar [data-view=home]')?.click();
}
$('rwSetup').onsubmit=e=>{
 e.preventDefault();
 const [w,d,h]=nums.map(n=>Math.round(+n.value*factor*10000)/10000);
 run(async()=>{user.room=(await api('room',{type:type.value,w,d,h})).room;start(user.room)});
};
$('rwSkip').onclick=()=>{
 const [w,d,h]=presets[type.value];
 start(user.room||{type:type.value,w,d,h});
};
$('rwOut').onclick=()=>run(async()=>{await api('logout',{});location.replace('/')});
function browserMode(){
 const localStyle=document.createElement('style');
 localStyle.textContent='body[data-roomly-mode="local"] a[href*="/roomlab/"]{display:none!important}';
 document.head.append(localStyle);
 document.body.dataset.roomlyMode='local';
 entry.textContent='Local mode';
 entry.title='Designs stay in this browser. Accounts require Flask.';
 entry.onclick=()=>{
  window.dispatchEvent(new CustomEvent('rw:go',{detail:'projects'}));
 };
 window.dispatchEvent(new Event('roomly:local'));
}
// Live Server serves HTML and JavaScript only. Check the actual service,
// independent of port, before calling any account endpoints.
async function startSession(){
 if(location.pathname.endsWith('/frontend/index.html')){browserMode();return}
 try{
  const response=await fetch(new URL('health',document.baseURI),{cache:'no-store',signal:AbortSignal.timeout(3000)});
  if(!response.ok||!response.headers.get('content-type')?.includes('application/json')||(await response.json()).status!=='ok'){
   browserMode();return;
  }
  if(response.headers.get('X-Roomly-Demo')==='1'){
   const note=document.createElement('p');
   note.textContent='Demo server · Use a test account. Accounts may reset after inactivity or a restart. Designs stay in this browser.';
   note.style.cssText='font-size:14px;line-height:1.4;margin:8px 0';
   document.getElementById('rwTitle')?.after(note);
  }
 }catch{browserMode();return}
 document.body.dataset.roomlyMode='flask';
 window.dispatchEvent(new Event('roomly:flask'));
 return api('me').then(data=>{
 window.roomlyGoogleId=data.googleClientId;initGoogle();
 if(data.email){
  user=data;entry.textContent='My account';
  const ready=()=>{
   if(user.email!==data.email)return;
   apply(data.room);
   window.dispatchEvent(new CustomEvent('roomly:owner',{detail:user.email}));
  };
  if(document.readyState==='complete')ready();
  else window.addEventListener('load',ready,{once:true});
 }
 else show();
}).catch(()=>{
 entry.textContent='Log in';
 entry.onclick=()=>{signup=false;show();$('rwError').textContent='Account service unavailable. Restart Flask and refresh.'};
});
}
startSession();
})();


(()=>{
 function mount(){
 const byId=id=>document.getElementById(id);
 const home=byId('home'), workspace=byId('workspace'), projects=byId('projects'), design=byId('designModes');
 const oldNav=home?.querySelector('.hero-nav'), brand=oldNav?.querySelector('.brand'), account=byId('rwLogin');
 if(!brand||!account||!projects||!design||!workspace||byId('rwBar'))return;
 const pages={home:'Dashboard',photo:'Room Editor',workspace:'Inspiration',vastu:'Vastu'};
 const additional=['designModes','vision','editor','projects']; // Saved designs are a separate view.
 const hasPage=k=>Object.hasOwn(pages,k)||additional.includes(k);
 const bar=document.createElement('nav');
 bar.id='rwBar';bar.setAttribute('aria-label','Roomly sections');
 const tabs=document.createElement('div'); tabs.className='rwTabs';
 for(const [key,name] of Object.entries(pages)){
  const item=document.createElement('a');
  item.href='#'+key;item.textContent=name;item.dataset.view=key;
  tabs.append(item);
 }
 const more=document.createElement('details');
 more.innerHTML='<summary>More ⌄</summary><div></div>';
 const extra=more.querySelector('div');
 extra.innerHTML='<a href="#designModes">Create from scratch</a><a href="#editor">3D studio</a><a href="#vision">Live camera &amp; AR</a>';
 for(const link of document.querySelectorAll('#home .hero-nav a')){
   const dest=link.getAttribute('href');
   if(dest&&!dest.startsWith('#')&&!Array.from(extra.children).some(a=>a.href===link.href)){
    const a=document.createElement('a');a.href=link.href;a.textContent=link.textContent.trim();extra.append(a);
   }
 }
 const mobile=document.createElement('a');
 mobile.className='rwMobile';mobile.href='#photo';mobile.textContent='Edit photo';
 const mobileLinks=Array.from(tabs.children).map(link=>{
  const copy=link.cloneNode(true);copy.className='rwMobile';return copy;
 });
 const saved=document.createElement('a');saved.href='#projects';saved.textContent='My projects';
 extra.prepend(...mobileLinks,saved);
 function localNavigation(){
  for(const a of document.querySelectorAll('a[href*="/roomlab/"]')){
   a.hidden=true;a.style.display='none';
  }
  if(!byId('rwLocalNote')){
   const note=document.createElement('p');
   note.id='rwLocalNote';
   note.textContent='Local mode · Designs stay in this browser on this address. Open Roomly with Flask for login, Python AI and layout comparisons.';
   note.style.cssText='max-width:42rem;margin:1rem 0;line-height:1.5';
   projects.prepend(note);
  }
 }
 window.addEventListener('roomly:local',localNavigation);
 if(document.body.dataset.roomlyMode==='local')localNavigation();
 bar.append(brand,tabs,mobile,more);
 bar.append(account);document.body.prepend(bar);
 const foot=home.querySelector('.hero-foot>span');
 if(foot){
  const explore=document.createElement('a');explore.href='#workspace';explore.className='rwExplore';
  explore.textContent='EXPLORE LIBRARY ↗';foot.replaceWith(explore);
 }
 const keyFor=hash=>hasPage(hash.slice(1))?hash.slice(1):({'#library':'workspace','#dashboard':'home','#designForm':'designModes','#uploadPanel':'designModes'}[hash]||'home');
 const body=document.body;
 let entering=false;
 const panel=document.createElement('section');
 panel.id='rwVision';
 panel.innerHTML='<small>ROOMLY / AI VISION</small><h2>Explore your room.</h2><p>Use the live camera for a preview, or capture a photo to scan furniture.</p><div class="rwActions"><button type="button" data-tool="live">Live camera</button><button type="button" data-tool="capture">Take a photo</button><button type="button" data-tool="gallery">Upload photos</button><button type="button" data-tool="deep">Deep scan</button><button type="button" data-tool="xr">AR placement</button></div><p role="status" aria-live="polite"></p><a href="#designModes">Review measurements &amp; plan →</a>';
 design.prepend(panel);
 const hint=panel.querySelector('[role=status]');
 const tourButton=name=>document.querySelector('#realTour button[data-a="'+name+'"]');
 const available=el=>!!el&&el.getClientRects().length>0&&!el.disabled;
 function vision(){
  entering=true;
  try{
   if(byId('designForm')?.hidden||byId('uploadPanel')?.hidden)byId('existingMode')?.click();
  }finally{entering=false}
  hint.textContent=byId('roomTool')?.value==='room'?'Deep scan needs a room photo. The first scan may download a model.':'Select Whole room below for Live camera, AR and Deep scan. Changing mode clears current pieces.';
 }
 panel.addEventListener('click',e=>{
  const action=e.target.closest('button')?.dataset.tool;
  if(!action)return;
  const control=['gallery','capture'].includes(action)?byId(action):tourButton(action);
  if(!available(control)){
   hint.textContent=byId('roomTool')?.value!=='room'?'Select Whole room below first. Changing modes clears current pieces.':action==='deep'?'Upload or capture a room photo first, then choose Deep scan.':'This control is unavailable. Check the camera and photo tools below.';
   return;
  }
  hint.textContent=({live:'Allow camera access to see the live view.',capture:'Take a photo below to begin.',deep:'Check the scan results below. Review each detected item.',gallery:'Choose up to 8 views of one room.',xr:'AR placement needs a compatible device.'})[action];
  control.click();
  if(action!=='gallery')requestAnimationFrame(()=>{
   const target=action==='capture'?byId('cameraBox'):action==='deep'?control.parentElement:byId('realTour');
   if(available(target))target.scrollIntoView({block:'center'});
  });
 });
 function show(key,push=true,reset=true){
  if(!hasPage(key))return;
  const changed=body.dataset.rwPage!==key;
  body.dataset.rwPage=key;
  if(changed)window.dispatchEvent(new CustomEvent('rw:view',{detail:key}));
  if(key==='vision'&&changed)vision();
  if(!['vision','designModes'].includes(key)&&byId('cameraBox')?.hidden===false)byId('stopLens')?.click();
  mobileLinks.forEach(a=>{
   if(a.dataset.view===key)a.setAttribute('aria-current','page');
   else a.removeAttribute('aria-current');
  });
  more.querySelector('summary').textContent=window.innerWidth<=1120?'Menu ⌄':'More ⌄';
  if(push&&keyFor(location.hash)!==key)history.pushState(null,'','#'+key);
  const editor=byId('editor');
  if(editor)editor.inert=key!=='editor';
  more.open=false;
  for(const item of tabs.children){
   if(item.dataset.view===key){
    item.setAttribute('aria-current','page');
    if(tabs.scrollWidth>tabs.clientWidth)tabs.scrollLeft+=item.getBoundingClientRect().left-tabs.getBoundingClientRect().left-(tabs.clientWidth-item.offsetWidth)/2;
   }else item.removeAttribute('aria-current');
  }
  if(reset)window.scrollTo({top:0,left:0,behavior:'instant'});
  if(changed)requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 function route(){show(keyFor(location.hash),false)}
 window.addEventListener('popstate',route);
 window.addEventListener('hashchange',()=>{if(body.dataset.rwPage!==keyFor(location.hash))route()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&more.open){more.open=false;more.querySelector('summary').focus()}});
 document.addEventListener('click',e=>{
  if(entering)return;
  if(e.target.closest('#photoStart')){e.preventDefault();e.stopImmediatePropagation();show('photo');return}
  if(!more.contains(e.target))more.open=false;
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  const a=e.target.closest('a[href^="#"]');
  if(a&&hasPage(a.hash.slice(1))){
    e.preventDefault();show(a.hash.slice(1));return;
  }
  if(e.target.closest('#photoStart,#projects .section-heading button,#scratchMode,#existingMode')){
    show('designModes',true,body.dataset.rwPage!=='designModes');
  }
 },true);
 // Older controls ask a section to scroll into view instead of navigating by URL.
 // Keep their listeners and the existing Three.js canvas mounted.
 const linked=new WeakSet();
 function connect(el,key){
   if(!el||linked.has(el))return;
   linked.add(el);
   const scroll=el.scrollIntoView.bind(el);
   el.scrollIntoView=function(...args){
    if(entering)return;
    if(key==='designModes'&&body.dataset.rwPage==='vision'&&el!==design)return scroll(...args);
    if(body.dataset.rwPage!==key)show(key);
    if(el.id!==key)scroll(...args);
   };
 }
 function bindSections(){
  connect(workspace,'workspace');connect(projects,'projects');
  connect(design,'designModes');connect(byId('designForm'),'designModes');
  connect(byId('uploadPanel'),'designModes');connect(byId('editor'),'editor');
  if(byId('editor'))byId('editor').inert=body.dataset.rwPage!=='editor';
 }
 bindSections();
 new MutationObserver(bindSections).observe(body,{childList:true});
 window.addEventListener('roomly:open',()=>show('editor'));
 workspace.addEventListener('click',e=>{
  if(e.target.closest('.room-tile')&&!e.defaultPrevented)show('editor');
 });
 const grid=workspace.querySelector('.room-cards');
 if(grid){
  const row=document.createElement('div');row.id='rwSearchRow';
  row.innerHTML='<input type="search" aria-label="Search design library" placeholder="Search rooms or styles…"><output aria-live="polite"></output>';
  grid.before(row);
  const input=row.querySelector('input'),result=row.querySelector('output');
  function filter(){
   const term=input.value.toLowerCase().trim();
   let count=0;
   for(const card of grid.querySelectorAll('.room-tile')){
    card.classList.toggle('rwNoMatch',!!term&&!card.textContent.toLowerCase().includes(term));
    if(!card.hidden&&getComputedStyle(card).display!=='none')count++;
   }
   result.textContent=term?(count?count+(count===1?' room':' rooms'):'No matches. Try another filter.'):'';
  }
  input.oninput=filter;
  workspace.querySelector('.filters')?.addEventListener('click',()=>requestAnimationFrame(filter));
 }
 const top=document.createElement('button');
 top.id='rwTop';top.type='button';top.hidden=true;top.textContent='↑';top.setAttribute('aria-label','Back to top');
 top.onclick=()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 document.body.append(top);
 window.addEventListener('scroll',()=>{top.hidden=window.scrollY<480||body.dataset.rwPage==='editor'},{passive:true});
 window.addEventListener('rw:go',e=>show(e.detail));
 body.classList.add('rw-shell');
 route();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
 else mount();
})();
