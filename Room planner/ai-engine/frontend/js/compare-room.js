export function comparison(area) {
  const after=area.querySelector('#afterPhoto');
  const control=document.createElement('section');
  control.id='photoComparison';
  control.innerHTML='<h3>Compare your room</h3><p>Already have a redesigned photo? Import it here to compare the same view. This stays on your device.</p><label>Import an after photo <input type="file" accept="image/jpeg,image/png,image/webp"></label><p role="status"></p><div hidden><div class="comparePair"><img alt="Original room"><span>Before</span><span>After</span></div><label>Slide to compare <input type="range" min="0" max="100" value="50"></label></div>';
  after.before(control);
  const pair=control.querySelector('.comparePair'), before=pair.querySelector('img');
  const upload=control.querySelector('[type=file]'), slider=control.querySelector('[type=range]');
  const note=control.querySelector('[role=status]');
  pair.prepend(after);
  const save=document.createElement('a');
  save.textContent='Save makeover ↓';save.download='roomly-makeover.png';
  pair.parentElement.append(save);
  slider.oninput=()=>pair.style.setProperty('--split',slider.value+'%');
  let ref, ticket=0;
  function reset(){
    ticket++;pair.parentElement.hidden=true;after.hidden=true;
    save.removeAttribute('href');before.removeAttribute('src');after.removeAttribute('src');
    upload.value='';note.textContent='';
    if(ref)URL.revokeObjectURL(ref);ref=null;
  }
  after.onload=()=>{
    const canvas=area.querySelector('#roomStage canvas');if(!canvas||!after.hasAttribute('src'))return;
    save.hidden=!after.src.startsWith('data:image/png');save.href=after.src;
    before.src=canvas.toDataURL('image/jpeg',.94);
    const same=Math.abs((after.naturalWidth/after.naturalHeight)/(canvas.width/canvas.height)-1)<.03;
    pair.classList.toggle('different',!same);slider.parentElement.hidden=!same;
    slider.value=50;slider.oninput();after.hidden=false;pair.parentElement.hidden=false;
    note.textContent=same?'':'Different aspect ratios. Showing both photos uncropped.';
  };
  upload.onchange=async()=>{
    const file=upload.files[0];if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10485760){note.textContent='Use a JPG, PNG or WebP up to 10 MB.';return;}
    const id=++ticket, url=URL.createObjectURL(file), probe=new Image();probe.src=url;
    try{await probe.decode();if(id!==ticket)return;
      if(ref)URL.revokeObjectURL(ref);ref=url;after.src=url;
    }catch{note.textContent='Unable to read this image.';}
    finally{if(ref!==url)URL.revokeObjectURL(url);}
  };
  return reset;
}
