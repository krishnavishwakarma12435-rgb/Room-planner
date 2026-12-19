// Roomly photo tour 1
import {scanViews} from './room-scan.js';
import { comparison } from './compare-room.js';
import { detectRoom, finish } from './vision.js';

const tips = {
  Sofa:'Align the sofa with the long wall. Float the front legs on the rug and keep the route past the arm clear.',
  Table:'Place the table near daylight and leave enough space to pull the chair out without blocking the aisle.',
  Chair:'Angle the seat toward the main seating area, away from the path through the room.',
  Cabinet:'Group storage along one wall. Keep the fronts clear for opening drawers.',
  'TV Unit':'Face the main seats and check for window glare before moving the screen.',
  Bed:'Keep a clear approach on the open side and avoid blocking a window with the headboard.',
  Wardrobe:'Leave the full swing of both doors clear.',
  Plant:'Try indirect light beside the window, outside the curtain sweep.',
  Bookshelf:'Use a side wall near the reading seat and leave the walkway clear.',
  Fridge:'Check door swing and keep the path to the counter open.',
  Sink:'Keep the plumbing position fixed and free the worktop beside it.',
  Stove:'Keep the cooking area clear of curtains and through traffic.',
  Bath:'Keep access to the taps and room entrance open.'
};
const schemes = {
  'Warm natural':['#eee3d1','#929576','Use warm ivory on the largest wall, muted olive curtains and a shaded lamp beside the seating.'],
  'Soft daylight':['#f1eee5','#98aeb3','Try chalk white walls, blue-grey linen and pale blinds that let daylight through.'],
  'Earth tones':['#dec9b3','#994d38','Pair a sand wall with small rust accents and natural woven textiles.']
};
export function roomStudy(panel, add, reset, count) {
  const $=id=>document.getElementById(id);
  const area=document.createElement('section');
  area.id='roomStudy';area.hidden=true;
  $('photoNotice').after(area);
  area.innerHTML="<div class=\"study-grid\"><div><div id=\"roomStage\"></div><p id=\"scanStatus\" role=\"status\"></p><button type=\"button\" id=\"clearStudy\">Remove room photo</button></div><div id=\"roomBoard\"><small>YOUR ROOM / DESIGN NOTES</small><h3>Work with what you own.</h3><label>Colour direction <select id=\"scheme\"><option>Warm natural</option><option>Soft daylight</option><option>Earth tones</option></select></label><div id=\"roomPalette\"></div><p id=\"schemeText\"></p><strong id=\"roomSummary\"></strong><div id=\"roomTips\"></div><button type=\"button\" id=\"measureRoom\">Set room type &amp; measurements ↑</button></div></div><p id=\"cloudHint\">Start the local Roomly server to generate a free makeover. You can still review your photo below.</p><div id=\"localControls\" hidden><div><small>LOCAL AI / SD-TURBO</small><h3>See a new look.</h3><p>Your photo stays on this computer. A concept can change objects and openings. Check the original before making plans.</p></div><div><label>Redesign strength <select id=\"renderMode\"><option value=\"subtle\">Subtle · closer to the original</option><option value=\"creative\">Creative · more changes</option></select></label><button type=\"button\" id=\"makeover\">Generate free makeover ↗</button></div></div><p id=\"renderInfo\" role=\"status\"></p><img id=\"afterPhoto\" alt=\"Suggested room makeover\" hidden><h3>Optional 3D plan</h3><p>Use measured sizes in metres. Image positions are not floor coordinates. The 3D planner rearranges only the pieces you confirm below.</p>";
  const resetComparison=comparison(area);
  const stage=$('roomStage'), status=$('scanStatus');
  let current, serial=0, version=0, busy=false;
  const placements=new Map();
  function invalidate(){version++;resetComparison();$('renderInfo').textContent='';}
  function refresh(){
    const [wall,accent,description]=schemes[$('scheme').value];
    const values=[...placements.values()];
    const anchor=values.find(x=>['Bed','Sofa'].includes(x.select.value))||values[0];
    $('roomPalette').replaceChildren();
    for(const shade of [anchor?.color.value||finish(current),wall,accent]){
      const chip=document.createElement('span');chip.style.backgroundColor=shade;chip.title=shade;$('roomPalette').append(chip);
    }
    $('schemeText').textContent=description;
    $('roomSummary').textContent=values.length+' marked · '+(values.length===1?'Only one piece. Tap missed furniture in the photo before planning.':'Review each pin and add anything missing.');
    $('roomTips').replaceChildren();
    for(const [pin,item] of placements){
      const kind=item.select.value;
      const side=item.x<.4?'Left':item.x>.6?'Right':'Centre';
      pin.title=kind||'Choose a model';
      const line=document.createElement('p');
      line.textContent=pin.textContent+' · '+side+' / '+(kind||'Unlabelled')+' — '+(tips[kind]||'Select the closest model below.');
      $('roomTips').append(line);
    }
  }
  function mark(x,y,box,result){
    if(count()>=20){status.textContent='Up to 20 pieces.';return;}
    const [left,top,w,h]=box;
    const crop=document.createElement('canvas');crop.width=Math.max(1,w);crop.height=Math.max(1,h);
    crop.getContext('2d').drawImage(current,left,top,w,h,0,0,w,h);
    const pin=document.createElement('button');pin.type='button';pin.textContent=++serial;
    pin.style.left=(100*x)+'%';pin.style.top=(100*y)+'%';stage.append(pin);
    const item=add(crop,result,serial,()=>{placements.delete(pin);pin.remove();refresh();});
    item.x=x;placements.set(pin,item);pin.onclick=()=>item.select.focus();
    item.select.addEventListener('change',refresh);item.color.addEventListener('input',refresh);refresh();
  }
  function clear(){panel.dispatchEvent(new Event('roomly-clear-tour'));current=null;serial=0;placements.clear();stage.replaceChildren();reset();area.hidden=true;invalidate();}
  $('clearStudy').onclick=clear;
  $('scheme').onchange=()=>{invalidate();refresh();};
  $('roomTool').onchange=()=>{if(current||count())clear();updateMode();};
  const fields=['designType','designW','designD','designH'].map($);
  const defaults=fields.map(el=>el.value);
  const blank=new Option('Select room','');fields[0].prepend(blank);
  let wasWhole=false,previous;
  const whole=()=>$('roomTool').value==='room';
  function updateMode(){
    const active=!panel.disabled && whole();
    if(active!==wasWhole){
      const old=fields.map(el=>el.value);
      fields.forEach((el,i)=>{el.value=previous?.[i]??(active?'':defaults[i]);el.required=true;});
      previous=old;wasWhole=active;
    }
    $('gallery').multiple=true;
    $('roomHelp').textContent=whole()?'Choose 1–8 views of this room in walking order. Review the suggestions on your photo, then enter real sizes for an optional 3D plan. Changing photo mode clears current pieces.':'One photo per piece. Changing photo mode clears current pieces.';
  }
  new MutationObserver(updateMode).observe(panel,{attributes:true,attributeFilter:['disabled']});updateMode();
  $('measureRoom').onclick=()=>fields[0].focus();
  const make=$('makeover'), info=$('renderInfo'), mode=$('renderMode');
  mode.onchange=invalidate;
  make.onclick=async()=>{
    if(!current||busy)return;
    const id=version, start=Date.now();
    busy=true;make.disabled=true;mode.disabled=true;$('scheme').disabled=true;
    const tick=()=>{if(id===version)info.textContent='Rendering on this laptop · '+Math.floor((Date.now()-start)/1000)+'s · Keep this tab open.';};
    tick();const timer=setInterval(tick,1000);
    try{
      const body=new FormData();body.append('style',$('scheme').value);
      body.append('room',$('designType').value);body.append('mode',mode.value);
      const blob=await new Promise(resolve=>current.toBlob(resolve,'image/jpeg',.92));
      if(!blob)throw Error('Unable to prepare the photo. Try a different image.');
      body.append('image',blob,'room.jpg');
      const response=await fetch('/api/room-makeover',{method:'POST',headers:{'X-Roomly-Edit':'local'},body});
      const data=await response.json();if(id!==version)return;
      if(!response.ok)throw Error(data.error||'Local generation failed.');
      $('afterPhoto').src='data:image/png;base64,'+data.image;
      await $('afterPhoto').decode();if(id!==version)return;
      info.textContent='Generated locally in '+Math.round((Date.now()-start)/1000)+'s. Compare the two views below.';
      $('photoComparison').scrollIntoView({block:'start'});
      make.textContent='Generate another version ↗';
    }catch(e){if(id===version)info.textContent=e.message;}
    finally{clearInterval(timer);busy=false;make.disabled=false;mode.disabled=false;$('scheme').disabled=false;}
  };
  async function checkLocal(){
    try{
      const response=await fetch('/api/room-makeover',{cache:'no-store'});
      const data=await response.json();
      const enabled=data.enabled && data.engine==='local';
      $('localControls').hidden=!enabled;$('cloudHint').hidden=!!enabled;
    }catch{ $('cloudHint').hidden=false; }
  }
  checkLocal();
  return {whole, async scan(frame){
    if(current||count()) { $('photoNotice').textContent='Remove the current room before uploading a different one.';return; }
    checkLocal();current=frame;area.hidden=false;stage.append(frame);status.textContent='Looking for furniture… You can also click a piece to mark it.';
    frame.onclick=e=>{
      const rect=frame.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
      const w=frame.width,h=frame.height;
      mark(x,y,[Math.min(.76,Math.max(0,x-.12))*w,Math.min(.68,Math.max(0,y-.16))*h,w*.24,h*.32],null);
    };
    refresh();area.scrollIntoView({block:'start'});
    try{
      const candidates=await scanViews(frame,detectRoom,()=>current===frame);
      if(current!==frame)return;
      for(const hit of candidates)hit.review=hit.score<40;
      const found=candidates.filter(hit=>!hit.review);
      panel.dispatchEvent(new CustomEvent('roomly-first-scan',{detail:{frame,results:candidates}}));if(frame!==current)return;
      for(const result of found){
        const [l,t,w,h]=result.box;
        mark((l+w/2)/frame.width,(t+h/2)/frame.height,result.box,result);
      }
      status.textContent=found.length+' possible matches. Select a pin to edit. Tap the picture to mark missed pieces.';
      const types=found.map(f=>f.kind);
      const guess=types.includes('Bed')?'Bedroom':types.includes('Sofa')?'Living Room':types.includes('Fridge')?'Kitchen':'';
      if(guess&&!fields[0].value)fields[0].value=guess;
    }catch{if(frame===current)status.textContent='Detection unavailable. Tap each piece on the photo to add it.';}
  }};
}
