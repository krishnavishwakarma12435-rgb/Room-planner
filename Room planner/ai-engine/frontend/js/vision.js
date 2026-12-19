// COCO-SSD runs in this tab. Only the model and runtime are downloaded.
const labels = { chair:'Chair', couch:'Sofa', bed:'Bed', 'dining table':'Table',
  refrigerator:'Fridge', 'potted plant':'Plant', tv:'TV Unit', sink:'Sink' };
let loading;
function script(src) {
  return new Promise((resolve,reject) => {
    const tag = document.createElement('script');
    Object.assign(tag,{src,onload:resolve,onerror:reject});
    document.head.append(tag);
  });
}
async function load() {
  const cdn = 'https://cdn.jsdelivr.net/npm/@tensorflow';
  if (!window.tf) await script(cdn+'/tfjs@4.22.0/dist/tf.min.js');
  if (!window.cocoSsd) await script(cdn+'-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
  return window.cocoSsd.load({base:'lite_mobilenet_v2'});
}
export async function detectRoom(canvas,threshold=.40) {
  loading ??= load().catch(error => { loading = null; throw error; });
  const model = await loading;
  const results = await model.detect(canvas,20,threshold);
  return results.filter(r => labels[r.class]).sort((a,b)=>b.score-a.score)
    .map(r=>({kind:labels[r.class],score:Math.round(r.score*100),box:r.bbox}));
}
export async function identify(canvas) {
  return (await detectRoom(canvas,.5))[0];
}

// Most frequent colour bucket in the inner crop, averaged to preserve the finish.
export function finish(canvas,[x,y,w,h]=[0,0,canvas.width,canvas.height]) {
  const swatch = document.createElement('canvas');
  swatch.width = swatch.height = 48;
  const ctx = swatch.getContext('2d');
  ctx.drawImage(canvas,x+w*.2,y+h*.2,w*.6,h*.6,0,0,48,48);
  const pixels = ctx.getImageData(0,0,48,48).data, bins = new Map();
  for (let i=0;i<pixels.length;i+=4) {
    if (pixels[i+3]<128) continue;
    const r=pixels[i], g=pixels[i+1], b=pixels[i+2];
    const key=(r>>5)*64+(g>>5)*8+(b>>5);
    const bin=bins.get(key)||[0,0,0,0];
    bin[0]++; bin[1]+=r; bin[2]+=g; bin[3]+=b;
    bins.set(key,bin);
  }
  const top=[...bins.values()].sort((a,b)=>b[0]-a[0])[0];
  return top ? '#'+top.slice(1).map(n=>Math.round(n/top[0]).toString(16).padStart(2,'0')).join('') : '#ba988c';
}
