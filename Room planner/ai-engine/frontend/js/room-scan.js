// Scan overlapping views on-device. All boxes are in original canvas pixels.
const studioClasses=new Set(['chair','couch','bed','dining table','potted plant','tv','laptop','vase','refrigerator','oven','microwave','clock','sink','book','teddy bear','bottle']);
export function studioProposals(objects){
 // COCO scores are fractions. scanViews uses percentages for cut-edge checks.
 return objects.filter(o=>studioClasses.has(o.class)&&Number.isFinite(o.score)&&o.score>=.35)
  .map(o=>({kind:o.class,score:o.score*100,box:o.bbox}));
}
function overlap(a,b){
 const [x,y,w,h]=a.box,[u,v,p,q]=b.box;
 const area=Math.max(0,Math.min(x+w,u+p)-Math.max(x,u))*Math.max(0,Math.min(y+h,v+q)-Math.max(y,v));
 const iou=area/(w*h+p*q-area),inside=area/Math.min(w*h,p*q);
 return a.kind===b.kind ? iou>.36||inside>.78 : iou>.69;
}
export function mergeViews(boxes){
 const kept=[];
 for(const b of boxes.slice().sort((a,b)=>b.score-a.score)){
  if(!kept.some(a=>overlap(a,b)))kept.push(b);
 }
 return kept.slice(0,20);
}
export function windowsFor(w,h){
 const list=[[0,0,w,h]];
 const a=Math.ceil(.64*w),b=Math.ceil(.68*h);
 if(Math.min(w,h)>=200){
  for(const x of [0,w-a])for(const y of [0,h-b])list.push([x,y,a,b]);
  list.push([Math.floor((w-a)/2),Math.floor((h-b)/2),a,b]);
 }
 return list;
}
export async function scanViews(frame,detect,alive=()=>true){
 const {width:w,height:h}=frame, proposals=[];
 for(const [left,top,width,height] of windowsFor(w,h)){
  if(!alive())return [];
  let tile=frame;
  if(width!==w){
   tile=document.createElement('canvas');tile.width=width;tile.height=height;
   tile.getContext('2d').drawImage(frame,left,top,width,height,0,0,width,height);
  }
  let results;
  try{results=await detect(tile,.29)}
  catch(error){if(tile===frame)throw error;continue}
  for(const r of results){
   const [x,y,bw,bh]=r.box;
   if(![x,y,bw,bh,r.score].every(Number.isFinite))continue;
   const l=Math.max(0,x),t=Math.max(0,y),right=Math.min(width,x+bw),bottom=Math.min(height,y+bh);
   if(right-l<10||bottom-t<10)continue;
   const truncated=(left>0&&l<3)||(top>0&&t<3)||(left+width<w&&right>width-3)||(top+height<h&&bottom>height-3);
   if(truncated&&r.score<55)continue;
   proposals.push({...r,box:[left+l,top+t,right-l,bottom-t]});
  }
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 return mergeViews(proposals);
}

let extraModel;
const vocabulary={
 'a wooden storage cabinet':'Cabinet','a sofa':'Sofa','an armchair':'Chair',
 'a chair':'Chair','a sewing machine table':'Table','a desk':'Table','a coffee table':'Table',
 'a wardrobe':'Wardrobe','a bookshelf':'Bookshelf','a bed':'Bed','a potted plant':'Plant',
 'a floor rug':'Rug','a waste bin':'Bin','a wall mounted television':'TV'
};
export async function extraScan(src){
 if(!extraModel)extraModel=import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js').then(async ({pipeline,env,RawImage})=>{
  env.allowLocalModels=false;
  env.backends.onnx.wasm.numThreads=1;
  return {model:await pipeline('zero-shot-object-detection','Xenova/owlvit-base-patch32',{dtype:'q8',device:'wasm'}),RawImage}
 }).catch(e=>{extraModel=null;throw e});
 const {model,RawImage}=await extraModel;
 const w=src.width,h=src.height;
 const pixels=src.getContext('2d').getImageData(0,0,w,h);
 const input=new RawImage(pixels.data,w,h,4);
 const results=await model(input,Object.keys(vocabulary),{threshold:.1,topk:35});
 return mergeViews(results.flatMap(({label,box,score})=>{
  const l=Math.max(0,box.xmin),t=Math.max(0,box.ymin);
  const width=Math.min(w,box.xmax)-l,height=Math.min(h,box.ymax)-t;
  if(!vocabulary[label]||!(width>12&&height>12))return [];
  return [{kind:vocabulary[label],label,score:Math.round(score*100),box:[l,t,width,height],extra:true}]
 }))
}
