// Each project is written in a single operation. Do not assign old shared
// projects to an arbitrary account on a shared device.
let account;
// A local browser workspace is separate from every signed-in account.
const useLocal=()=>setOwner('local-device');
window.addEventListener('roomly:local',useLocal);
if(document.body?.dataset.roomlyMode==='local')account='local-device';
const prefix=()=> 'roomly:v2:'+encodeURIComponent(account)+':';
export function setOwner(email){
 account=email||'';
 renderProjects();
}
export function listProjects(){
 if(!account)return [];
 const rows=[];
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i);
  if(!key?.startsWith(prefix()))continue;
  try{
   const row=JSON.parse(localStorage.getItem(key));
   if(row?.id&&row.items?.length)rows.push(row);
  }catch{/* One damaged record must not hide other designs. */}
 }
 return rows.sort((a,b)=>b.updated-a.updated);
}
export function saveProject(row){
 if(!account)throw Error(document.body?.dataset.roomlyMode?'Log in before saving a design.':'Still checking the connection. Try saving again.');
 if(!row.items.length)throw Error('Add furniture before saving.');
 const key=prefix()+row.id;
 const previous=JSON.parse(localStorage.getItem(key)||'null');
 if(previous&&previous.version!==row.version)throw Error('Design changed in another tab. Reopen it before saving.');
 const saved={...row,updated:Date.now(),version:crypto.randomUUID()};
 localStorage.setItem(key,JSON.stringify(saved));
 renderProjects();
 return saved.version;
}
function renderProjects(){
 const grid=document.getElementById('projectGrid');
 if(!grid||!document.getElementById('saveDesign'))return;
 grid.replaceChildren();
 if(!account)return;
 for(const row of listProjects()){
  const card=document.createElement('article'),title=document.createElement('h3'),info=document.createElement('p'),open=document.createElement('button');
  card.className='project-card';title.textContent=row.name;info.textContent=row.type+' · '+row.items.length+' pieces';
  open.type='button';open.className='tool-btn';open.textContent='Open design';
  open.onclick=()=>window.dispatchEvent(new CustomEvent('roomly:open',{detail:row}));
  card.append(title,info,open);grid.append(card);
 }
}
window.addEventListener('roomly:owner',event=>setOwner(event.detail));
window.addEventListener('storage',e=>{if(account&&e.key?.startsWith(prefix()))renderProjects()});
document.addEventListener('DOMContentLoaded',renderProjects);
window.addEventListener('load',renderProjects);

