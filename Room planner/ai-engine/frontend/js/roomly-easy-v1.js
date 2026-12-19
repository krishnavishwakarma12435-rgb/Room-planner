(() => {
 const ready = () => ['roomStudy','roomStage','designForm','photoItems'].every(id=>document.getElementById(id));
 const observer = new MutationObserver(mount);
 function mount(){
   if (!ready()) return;
   observer.disconnect();
   // Roomly quick preview. Only draw on a copy of the user's image.
(() => {
const $=k=>document.getElementById(k), lab=!!$('screen')&&!!$('tabs'), host=lab?$('screen').parentElement:$('roomStudy');
if(!host||$('easyRoom'))return;
const panel=document.createElement('section');
panel.id='easyRoom';
panel.innerHTML='<style>'+
'#easyRoom{background:#fcfaf4;color:#203f34;border:1px solid #cbd5ca;border-radius:18px;padding:clamp(12px,2vw,26px);margin:14px 0;scroll-margin-top:20px;font:15px/1.45 system-ui;min-width:0;box-sizing:border-box}'+
'#easyRoom *{box-sizing:border-box}#easyRoom h3{font:normal 28px Georgia;color:#193b31;margin:0 0 12px}#easyRoom p{font:14px/1.45 system-ui;margin:8px 0;color:#455a53}'+
'#easyRoom .er-row{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:9px 0}#easyRoom button,#easyRoom input{font:inherit;line-height:1.25;color:#1a4739;border:1px solid #b2c5b6;border-radius:8px;background:white;padding:10px;width:auto;min-width:0;cursor:pointer;margin:0}'+
'#easyRoom button[aria-pressed=true],#easyRoom button:hover,#easyRoom #erSend{background:#174637;color:white}#easyRoom #erText{flex:1;cursor:text}#easyRoom input[type=range]{accent-color:#226043;flex:1;padding:0}'+
'#easyRoom canvas{display:block;width:100%;height:auto;max-height:60vh;object-fit:contain;background:#e9e7df;border-radius:10px;cursor:crosshair;touch-action:pan-y}#easyRoom #erLog{max-height:165px;overflow:auto;overflow-wrap:anywhere}#easyRoom #erLog p{background:#e6eee6;padding:9px 12px;border-radius:9px}#easyRoom #erLog .mine{background:#eee1c9;text-align:right}'+
'#easyRoom [hidden],#designForm .er-hidden{display:none!important}#easyRoom details{margin:10px 0}#easyRoom summary{cursor:pointer}#easyRoom label{display:flex;align-items:center;gap:12px;color:#254937}'+
'@media(min-width:1050px){#easyRoom .er-grid{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(270px,1fr);gap:20px}}'+
'</style><h3>'+ (lab?'Ask about your layout':'Your photo, your room')+'</h3><div class="er-grid"><div>'+
'<div class="er-row"><button id="erBefore">Original</button><button id="erAfter">Preview</button><button id="erPlan">Ceiling plan</button><button id="erDownload">Save PNG</button></div>'+
'<canvas id="erPhoto" width="900" height="530" aria-label="Room and ceiling concept"></canvas>'+
'<label id="erCompare">Before<input type="range" min="0" max="100" value="100" id="erSplit">After</label>'+
'<p id="erHint"></p><details><summary>Adjust ceiling position & size</summary>'+
'<label>Ceiling depth<input id="erDepth" type="range" min="4" max="60" value="21"></label>'+
'<label>Fan size<input id="erSize" type="range" min="4" max="25" value="12"></label>'+
'<label>Brightness<input id="erPower" type="range" min="0" max="100" value="55"></label></details></div>'+
'<div><div class="er-row"><button id="erFan">Fan</button><button id="erLights">Lights</button><button id="erPop">POP</button><button id="erWarm">Warm</button><button id="erCool">Cool</button></div>'+
'<strong>Room chat</strong><div id="erLog" role="log" aria-live="polite"></div>'+
'<div class="er-row"><input id="erText" placeholder="Fan hatao, warm lights…" autocomplete="off" maxlength="240" aria-label="Room chat"><button id="erSend">Send</button></div>'+
'<p>Local commands · Try “fan lagao”, “6 lights”, “POP off” or “compare plans”.</p><div class="er-row"><button id="erUndo">Undo</button><button id="erReset">Reset</button><button id="erNext">'+(lab?'See floor plan':'More options')+'</button></div></div></div>';
panel.querySelectorAll('button').forEach(b=>b.type='button');
if(lab){$('screen').after(panel);const b=document.createElement('button');b.textContent='Room chat';b.type='button';b.onclick=()=>{panel.scrollIntoView({block:'start'});$('erText').focus({preventScroll:true})};$('walk').after(b);}else host.prepend(panel);
const defaults=()=>({fan:true,lights:true,pop:false,warm:true,n:4,x:.5,y:.11,size:.12,depth:.21,power:.55});
let s=defaults(),history=[],source=null,planView=lab,more=false,lastPhoto;
const cv=$('erPhoto'),ctx=cv.getContext('2d');
function say(text,user=false){
 const line=document.createElement('p');line.textContent=text;if(user)line.className='mine';
 const log=$('erLog');log.append(line);if(log.children.length>24)log.firstChild.remove();log.scrollTop=log.scrollHeight;
}
function guidance(){say(lab?'Ask “compare plans” or “route”. Use the controls to design the ceiling.':'Your original stays unchanged. Tap the visible ceiling to move the fan. Try “warm lights aur POP lagao”.')}
guidance();
function lightPositions(n){
 const half=n/2,out=[];
 for(let i=0;i<half;i++)for(const z of [.18,.82])out.push([.14+i*.72/(half-1),z]);
 return out
}
// Roomly adaptive photo and plan advisor
function analyse(data) {
 let sum=0,warmth=0,n=0,dark=0,high=0;
 for(let i=0;i<data.length;i+=4){
  if(data[i+3]<128)continue;
  const y=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
  sum+=y;warmth+=data[i]-data[i+2];dark+=y<65;high+=y>225;n++;
 }
 n=n||1;
 return {mean:sum/n,cast:warmth/n,dark:dark/n,high:high/n}
}
function grade(data,stats,style) {
 const exposure=Math.max(-20,Math.min(38,(140-stats.mean)*.46));
 const tint=({natural:0,linen:10,slate:-9}[style]||0)-Math.max(-6,Math.min(6,stats.cast*.12));
 for(let i=0;i<data.length;i+=4){
  const y=(data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722)/255;
  const mid=4*y*(1-y), lift=mid*(exposure+(1-y)*stats.dark*25-y*stats.high*22);
  data[i]+=lift+mid*tint;data[i+1]+=lift;data[i+2]+=lift-mid*tint;
 }
}
function paintRegion(data,w,h,x,y,color){
 const start=Math.min(h-1,Math.floor(y*h))*w+Math.min(w-1,Math.floor(x*w));
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);
 const seed=start*4, red=data[seed],green=data[seed+1],blue=data[seed+2];
 const target=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const lum=a=>.2126*a[0]+.7152*a[1]+.0722*a[2];
 const base=lum([red,green,blue]),targetY=lum(target);
 let head=0,tail=0;
 function add(k){
  if(seen[k])return;
  seen[k]=1;
  const j=k*4,r=data[j]-red,g=data[j+1]-green,b=data[j+2]-blue;
  if(data[j+3]>127&&Math.abs(g)<42&&Math.abs(r-g)<16&&Math.abs(b-g)<16)queue[tail++]=k
 }
 add(start);
 while(head<tail){
  const k=queue[head++],j=k*4;
  if(k%w)add(k-1);if(k%w<w-1)add(k+1);
  if(k>=w)add(k-w);if(k<w*(h-1))add(k+w);
  const shade=(.2126*data[j]+.7152*data[j+1]+.0722*data[j+2])-base;
  for(let c=0;c<3;c++)data[j+c]=.25*data[j+c]+.75*(target[c]+shade+.22*(base-targetY))
 }
 return tail
}
function parsePlan(label,summary,facts){
 const m=summary.match(/(\d+) of (\d+) pieces reachable.*?(\d+)%/i);
 const match=label.match(/Plan\s+(\d+)\s*·\s*([\d.]+)/i);
 if(!m||!match||!+m[2])return null;
 const routes=Array.from(facts.matchAll(/([\d.]+) m from entry/g),t=>Number(t[1]));
 const avg=routes.length===+m[2]?routes.reduce((a,b)=>a+b,0)/routes.length:null;
 return {id:+match[1],score:+match[2],access:+m[1]/+m[2],clear:+m[3],avg,
 tight:(facts.match(/Tight front clearance/gi)||[]).length,aligned:/face one another/i.test(summary)}
}
function rankPlans(rows,q){
 const goal=/walk|short|route|distance|chalna/i.test(q)?'walk':/space|open|khali|centre/i.test(q)?'space':'balance';
 const utility=r=>r.score+(r.aligned?6:0)-r.tight*4+r.clear*.05-(rows.every(a=>a.avg!=null)?r.avg*.75:0);
 const order=[...rows].sort((a,b)=>b.access-a.access||
  (goal==='walk'?(a.avg??Infinity)-(b.avg??Infinity):goal==='space'?b.clear-a.clear:0)||
  utility(b)-utility(a)||a.id-b.id);
 const describe=r=>'Plan '+r.id+' · '+Math.round(100*r.access)+'% reachable, '+r.clear+'% centre clear'+(r.avg==null?'':', '+r.avg.toFixed(2)+' m average walk')+(r.aligned?', sofa faces TV':'')+(r.tight?', '+r.tight+' tight clearance(s)':'')+'.';
 if(!order.length)return 'Run Compare layouts first.';
 return (goal==='walk'?'Shorter walks':goal==='space'?'Open centre':'Balanced pick')+' — '+describe(order[0])+
 (order.length>1?' Next choice: '+describe(order[1]):'')
}
let stats,cache,key,painting=false;
const tools=document.createElement('div');
tools.className='er-row';
const note=document.createElement('p');
cv.before(tools,note);
function action(parent,label,fn){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;parent.append(b);return b
}
const looks={natural:'Natural',linen:'Warm linen',slate:'Cool daylight'};
const lookButtons=Object.entries(looks).map(([style,label])=>action(tools,label,()=>{planView=false;edit({style})}));
const paint=document.createElement('input');
paint.type='color';paint.value='#93ab92';paint.setAttribute('aria-label','Wall paint');paint.style.cssText='width:45px;height:40px;padding:3px';tools.append(paint);
const brush=action(tools,'Paint wall',()=>{painting=!painting;draw()});
action(tools,'Clear paint',()=>{painting=false;edit({patches:[]})});
const choices=document.createElement('div');choices.className='er-row';$('erLog').before(choices);
for(const idea of (lab?['Best plan','Shortest walk','Open centre']:['Suggest a look','Furniture tips']))action(choices,idea,()=>{$('erText').value=idea;send()});
function photoAdvice(){
 if(!stats)return 'Choose a room photo first.';
 const look=stats.cast>22?'Cool daylight':stats.cast< -8?'Warm linen':'Natural';
 return (stats.mean<105?'Dark room. Lift shadows and use a lamp near the seating. ':stats.high>.16?'Bright highlights. Try sheer curtains to soften glare. ':'Keep existing daylight and use soft accent lighting. ')+
 'Try '+look+' to '+(look==='Natural'?'preserve the current colour balance.':look==='Warm linen'?'balance the cool tones.':'balance the warm tones.')
}
function prepareImage(){
 const next=JSON.stringify([s.style,s.patches]);
 if(cache&&next===key)return cache;
 cache=document.createElement('canvas');cache.width=source.width;cache.height=source.height;
 const c=cache.getContext('2d');c.drawImage(source,0,0);
 const im=c.getImageData(0,0,cache.width,cache.height);
 if(!stats)stats=analyse(im.data);
 grade(im.data,stats,s.style);
 for(const p of s.patches||[])paintRegion(im.data,cache.width,cache.height,p.x,p.y,p.color);
 c.putImageData(im,0,0);key=next;return cache
}
function recommend(q){
 const buttons=Array.from($('tabs').querySelectorAll('button'));
 const original=buttons.find(b=>b.classList.contains('on'));
 if(!original)return 'Run Compare layouts first.';
 const rows=[];
 try{
  for(const b of buttons){
   if(!b.isConnected)break;
   b.click();
   if(!b.classList.contains('on'))break;
   const row=parsePlan(b.textContent,$('summary').textContent,$('facts').innerText);
   if(row)rows.push(row)
  }
 }finally{original.click()}
 return rows.length===buttons.length?rankPlans(rows,q):'Refresh Compare layouts to get current scores.'
}
function draw(){
 const photo=!!source&&!planView;
 const width=lab?+$('W').value:+$('designW').value,depth=lab?+$('D').value:+$('designD').value;
 cv.width=photo?source.width:960;
 cv.height=photo?source.height:Math.round(960*Math.min(1.25,Math.max(.45,(depth||4)/(width||6))));
 const w=cv.width,h=cv.height,u=Math.min(w,h),d=photo?h*s.depth:h;
 const split=photo?Number($('erSplit').value)/100:1;
 $('erCompare').hidden=!photo;
 $('erHint').textContent=photo?'Concept overlay on your original photo. Tap to position the fan. Use Ceiling plan if the ceiling is outside the frame.':'Ceiling concept viewed from below. Tap to move the fan. Positions are illustrative.';
 tools.hidden=note.hidden=!photo;tools.style.display=photo?'flex':'none';
 if(photo)ctx.drawImage(source,0,0,w,h);else{ctx.fillStyle='#e7e0d2';ctx.fillRect(0,0,w,h)}
 ctx.save();ctx.beginPath();ctx.rect(w*(1-split),0,w*split,h);ctx.clip();
 if(photo){
  ctx.drawImage(prepareImage(),0,0);
  note.textContent=painting?'Tap a plain wall. Similar connected colours will change. Undo if paint spills.':photoAdvice();
  brush.setAttribute('aria-pressed',String(painting));
  lookButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(Object.keys(looks)[i]===s.style)))
 }
 const tone=s.warm?'255,197,115':'172,218,255',glow='rgba('+tone+',';
 if(s.lights){ctx.fillStyle=glow+(s.power*.19)+')';ctx.fillRect(0,0,w,h)}
 function pt(x,z){return [w*(.5+(x-.5)*(photo?1.2-.5*z:1)),z*d]}
 function rim(a,b,color,line){
  ctx.beginPath();for(const [x,y] of [[a,b],[1-a,b],[1-a,1-b],[a,1-b]])ctx.lineTo(...pt(x,y));
  ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=line;ctx.stroke()
 }
 if(s.pop){
  ctx.save();ctx.shadowColor='#392b2666';ctx.shadowBlur=u*.018;ctx.shadowOffsetY=u*.009;
  rim(.06,.08,'#ded5c7',u*.034);ctx.shadowOffsetY=0;ctx.shadowBlur=0;rim(.06,.08,'#fcf9ee',u*.022);
  if(s.lights){ctx.shadowColor=glow+s.power+')';ctx.shadowBlur=u*.028;rim(.084,.115,glow+(.4+s.power*.58)+')',u*.009)}
  ctx.restore()
 }
 if(s.lights)for(const [a,b] of lightPositions(s.n)){
  const [x,y]=pt(a,b),r=u*.017*(1-.22*b);
  const g=ctx.createRadialGradient(x,y,0,x,y,r*9);g.addColorStop(0,glow+s.power+')');g.addColorStop(1,glow+'0)');
  ctx.fillStyle=g;ctx.fillRect(x-r*9,y-r*9,r*18,r*18);
  ctx.beginPath();ctx.ellipse(x,y,r,r*(photo?.48:1),0,0,Math.PI*2);ctx.fillStyle=s.warm?'#fff7d9':'#f2fcff';ctx.fill();ctx.strokeStyle='#84796c';ctx.lineWidth=r*.16;ctx.stroke()
 }
 if(s.fan){
  const R=u*s.size;
  ctx.save();ctx.translate(w*s.x,h*(photo?s.y:(s.planY??.5)));
  if(photo){ctx.fillStyle='#322c29';ctx.fillRect(-R*.028,0,R*.056,R*.32);ctx.beginPath();ctx.ellipse(0,0,R*.14,R*.045,0,0,Math.PI*2);ctx.fill();ctx.translate(0,R*.32);ctx.scale(1,.42)}
  ctx.shadowColor='#291b1044';ctx.shadowBlur=R*.09;ctx.shadowOffsetY=R*.06;
  ctx.rotate(.24);
  for(let i=0;i<3;i++){
   ctx.rotate(Math.PI*2/3);const g=ctx.createLinearGradient(0,-R*.1,0,R*.13);
   g.addColorStop(0,'#493020');g.addColorStop(.6,'#96603b');g.addColorStop(1,'#35251f');
   ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(.22*R,-.07*R);ctx.lineTo(.94*R,-.12*R);ctx.quadraticCurveTo(1.08*R,0,.94*R,.115*R);ctx.lineTo(.22*R,.06*R);ctx.fill()
  }
  for(const [r,color] of [[.21,'#282523'],[.175,'#bf9562'],[.14,'#363029']]){ctx.beginPath();ctx.arc(0,0,r*R,0,7);ctx.fillStyle=color;ctx.fill()}
  ctx.restore()
 }
 ctx.restore();
 if(split>0&&split<1){ctx.fillStyle='#fff';ctx.fillRect(w*(1-split),0,3,h)}
 for(const [key,v] of Object.entries({Fan:s.fan,Lights:s.lights,Pop:s.pop,Warm:s.warm,Cool:!s.warm,Plan:!photo,Before:photo&&!split,After:photo&&split===1}))$('er'+key).setAttribute('aria-pressed',String(v));
 $('erDepth').value=Math.round(100*s.depth);$('erSize').value=Math.round(100*s.size);$('erPower').value=Math.round(100*s.power);
 $('erBefore').hidden=$('erAfter').hidden=!source;
 if(!photo||history.length||s.fan||s.lights||s.pop)window.dispatchEvent(new CustomEvent('roomly:ceiling',{detail:{...s}}));
}
function edit(delta){
 history.push({...s});if(history.length>25)history.shift();Object.assign(s,delta);
 if(!$('erSplit').valueAsNumber)$('erSplit').value=100;draw()
}
function command(input){
 const q=input.toLowerCase().trim(),o={};
 const tokens=q.match(/\b(?:fan|pankha|pankhe|lights?|lighting|pop|p\.o\.p)\b/g)||[];
 for(const token of tokens){
   const idx=q.indexOf(token),after=q.slice(idx+token.length).split(/\b(?:aur|and|fan|pankha|lights?|pop)\b|,/)[0];
   const off=/\b(off|hata\w*|band\w*|remove|disable|nahi|nhi|mat)\b/.test(after)||/\b(no|remove|disable|without|hatao|off)\s*$/.test(q.slice(0,idx));
   o[/^(fan|pank)/.test(token)?'fan':/^p/.test(token)?'pop':'lights']=!off
 }
 const count=q.match(/\b(4|6|8)\s*lights?\b/);
 if(count)o.n=+count[1];
 if(/warm|yellow|gold|peel/.test(q))Object.assign(o,{warm:true,lights:o.lights??true});
 if(/cool|white|safed/.test(q))Object.assign(o,{warm:false,lights:o.lights??true});
 if(/bright|tez|roshan/.test(q))Object.assign(o,{power:.95,lights:true});
 if(/dim|soft|halka/.test(q))Object.assign(o,{power:.25,lights:true});
 return o
}

function send(){
 const q=$('erText').value.trim();if(!q)return;$('erText').value='';say(q,true);
 if(/undo|wapas/i.test(q)){ $('erUndo').click();return }
 if(lab&&/best|compare|route|walk|open centre|layout|space|konsa|kaunsa|distance|khali/i.test(q)){
  say(recommend(q));if(/route/i.test(q))say($('facts').innerText);return
 }
 if(source&&/suggest|look|colour|color|sujhav|salaah|makeover/i.test(q)){say(photoAdvice());return}
 if(/compare|best plan|route|layout|kaunsa|konsa/i.test(q)){
  if(lab){
   const summary=$('summary').textContent,labels=Array.from($('tabs').querySelectorAll('button'),b=>b.textContent);
   say(summary?labels.join(' / ')+' · Selected plan: '+summary+(/route/i.test(q)?' '+Array.from($('facts').children,n=>n.textContent).join('; '):''):'First click Compare layouts to calculate access.')
  }else say(($('roomSummary')?.textContent||'Review the pins.')+' For layout scores use Compare layouts in the top menu. It uses its own furniture list.');
  return
 }
 if(/sofa|bed|chair|table|furniture/i.test(q)&&!lab){say($('roomTips')?.innerText||'Mark the furniture on the original photo first.');return}
 const changes=command(q);
 if(!Object.keys(changes).length){say('Try “fan off”, “warm lights”, “6 lights”, “POP lagao” or “undo”.');return}
 edit(changes);say('Preview updated. Fan '+(s.fan?'on':'off')+', '+(s.lights?s.n+(s.warm?' warm':' cool')+' lights':'lights off')+', POP '+(s.pop?'on':'off')+'.')
}
$('erSend').onclick=send;
$('erText').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();send()}};
for(const [key,name] of [['Fan','fan'],['Lights','lights'],['Pop','pop']])$('er'+key).onclick=()=>edit({[name]:!s[name]});
$('erWarm').onclick=()=>edit({warm:true,lights:true});
$('erCool').onclick=()=>edit({warm:false,lights:true});
$('erUndo').onclick=()=>{if(history.length){s=history.pop();draw();say('Last change undone.')}else say('No more changes to undo.')};
$('erReset').onclick=()=>{painting=false;edit({...defaults(),planY:.5,patches:[],style:'natural',fan:!source,lights:!source})};
$('erBefore').onclick=()=>{planView=false;$('erSplit').value=0;draw()};
$('erAfter').onclick=()=>{planView=false;$('erSplit').value=100;draw()};
$('erPlan').onclick=()=>{planView=true;draw()};
$('erSplit').oninput=draw;
for(const key of ['Size','Power','Depth']){
 const input=$('er'+key);
 input.onchange=()=>edit({[key.toLowerCase()]:Number(input.value)/100});
}
cv.onclick=e=>{
 const b=cv.getBoundingClientRect(),k=Math.min(b.width/cv.width,b.height/cv.height);
 const x=.5+(e.clientX-b.left-b.width/2)/(k*cv.width),y=.5+(e.clientY-b.top-b.height/2)/(k*cv.height);
 if(x<0||x>1||y<0||y>1)return;
 if(source&&!planView&&painting){
  painting=false;edit({patches:[...(s.patches||[]).slice(-4),{x,y,color:paint.value}]});return
 }
 edit({fan:true,x,[source&&!planView?'y':'planY']:y});
};
$('erDownload').onclick=()=>{try{const a=document.createElement('a');a.href=cv.toDataURL('image/png');a.download='roomly-concept.png';a.click()}catch{say('Cannot export this image. Try a local JPG or PNG.')}};
function capture(input){
 if(!input||!input.width||!input.height)return;
 source=document.createElement('canvas');const k=Math.min(1,2000/Math.max(input.width,input.height));
 source.width=Math.max(1,Math.round(input.width*k));source.height=Math.max(1,Math.round(input.height*k));
 source.getContext('2d').drawImage(input,0,0,source.width,source.height);
 cache=stats=key=null;painting=false;
 s={...defaults(),fan:false,lights:false,style:'natural'};history=[];planView=false;$('erSplit').value=100;$('erLog').replaceChildren();guidance();draw()
}
function expand(v){
 more=v;
 for(const el of host.children)if(el!==panel)el.classList.toggle('er-hidden',!v);
 for(const el of [$('photoItems'),$('designForm').querySelector('button[type=submit],button.mode-action'),$('designForm').querySelector('.mode-fields'),$('estimateControls'),$('recommendations')])el?.classList.toggle('er-hidden',!v);
 $('erNext').textContent=v?'Simple view':'Edit pins, AI makeover & 3D';
}
if(lab){
 $('erNext').onclick=()=>$('screen').scrollIntoView({behavior:'smooth'});
 const ref=$('ref');
 $('file')?.addEventListener('change',()=>{source=null;planView=true;draw()});
 if(ref){
 new MutationObserver(()=>{if(!ref.hidden)capture(ref)}).observe(ref,{attributes:true,attributeFilter:['hidden','width','height']});
 if(!ref.hidden)capture(ref);
 }
 new MutationObserver(()=>{if(!source)draw()}).observe($('tabs'),{childList:true});
}else{
 const stage=$('roomStage'),form=$('designForm');
 const summaryNode=$('roomSummary');
 if(summaryNode){
   const hint=document.createElement('p');
   hint.setAttribute('role','status');
   const review=document.createElement('button');
   review.type='button';review.textContent='Mark missing furniture';
   review.onclick=()=>{expand(true);stage.scrollIntoView({block:'center'})};
   panel.querySelector('h3').after(hint,review);
   function inventory(){
     const count=summaryNode.textContent.match(/([0-9]+) marked/i);
     const few=count&&Number(count[1])<2;
     hint.hidden=review.hidden=!few;
     hint.textContent=few?'Only '+count[1]+' marked. The 3D layout includes only confirmed pieces. Tap each missing item in the pin photo and choose its model.':'';
   }
   new MutationObserver(inventory).observe(summaryNode,{subtree:true,childList:true,characterData:true});
   inventory();
 }
 function simple(){
  const c=stage.querySelector('canvas');
  if(!c){lastPhoto=null;source=null;expand(true);return}
  if(lastPhoto===c)return;
  lastPhoto=c;requestAnimationFrame(()=>{
   if(!stage.contains(c))return;
   capture(c);expand(false);
   panel.scrollIntoView({behavior:'smooth',block:'start'})
  })
 }
 new MutationObserver(simple).observe(stage,{childList:true});
 $('erNext').onclick=()=>{expand(!more);if(more)stage.scrollIntoView({behavior:'smooth'})};
 for(const mode of ['scratchMode','existingMode','photoStart','clearStudy','roomTool']){
   $(mode)?.addEventListener(mode==='roomTool'?'change':'click',()=>{expand(true);lastPhoto=null;setTimeout(()=>{if(!$('uploadPanel').hidden&&$('roomTool').value==='room')simple()},0)})
 }
 const remove=document.createElement('button');remove.type='button';remove.textContent='Remove photo';remove.onclick=()=>$('clearStudy').click();$('erNext').after(remove);
 const title=$('modeTitle');
 $('photoStart')?.addEventListener('click',()=>{title.textContent='Upload your room';$('dropPhoto').scrollIntoView({behavior:'smooth',block:'center'})});
 const jump=document.createElement('button');jump.type='button';jump.textContent='Ask about this room ↑';jump.className='mode-action';
 jump.onclick=()=>{panel.scrollIntoView({block:'start'});$('erText').focus({preventScroll:true})};
 $('photoComparison')?.prepend(jump);
 simple()
}
draw();
})();
 }
 observer.observe(document.body,{childList:true,subtree:true});
 mount();
})();