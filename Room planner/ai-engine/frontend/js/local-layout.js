// Local layout for static hosting. Work on rectangles before moving any meshes.
export function pack(pieces,w,d,side){
 if(!Number.isFinite(w)||!Number.isFinite(d)||w<=0||d<=0||pieces.length>10)return null;
 if(pieces.reduce((sum,p)=>sum+p.w*p.d,0)+.81>w*d+1e-6)return null;
 const first=place(pieces,w,d,side);
 if(first)return first;
 // Try quarter turns only when the existing orientations fail.
 const turns=pieces.map((p,i)=>p.w!==p.d?i:-1).filter(i=>i>=0);
 for(let mask=1;mask<(1<<turns.length);mask++){
  const trial=pieces.slice();
  turns.forEach((index,bit)=>{
   if(mask&(1<<bit))trial[index]={w:pieces[index].d,d:pieces[index].w};
  });
  const result=place(trial,w,d,side);
  if(result)return result.map((p,i)=>trial[i]===pieces[i]?p:{...p,rotated:true});
 }
 return null;
}
function place(pieces,w,d,side){
 const door=side==='west'||side==='east'
  ? {x:side==='west'?0:w-.9,z:(d-.9)/2,w:.9,d:.9}
  : {x:(w-.9)/2,z:side==='north'?0:d-.9,w:.9,d:.9};
 const ordered=pieces.map((p,index)=>({...p,index})).sort((a,b)=>b.w*b.d-a.w*a.d);
 for(const gap of [.35,.12]){
  const taken=[door],result=[];
  for(const p of ordered){
   if(!(p.w>0&&p.d>0&&p.w<=w&&p.d<=d))return null;
   const xs=[0,w-p.w],zs=[0,d-p.d];
   for(const b of taken){
    xs.push(b.x+b.w+gap,b.x-p.w-gap);
    zs.push(b.z+b.d+gap,b.z-p.d-gap);
   }
   let best=null,cost=Infinity;
   for(const x of xs)for(const z of zs){
    if(x<0||z<0||x+p.w>w+1e-6||z+p.d>d+1e-6)continue;
    if(taken.some(b=>x+p.w+gap>b.x+1e-6&&x<b.x+b.w+gap-1e-6&&z+p.d+gap>b.z+1e-6&&z<b.z+b.d+gap-1e-6))continue;
    const score=Math.min(x,z,w-x-p.w,d-z-p.d)-.01*Math.hypot(x+p.w/2-w/2,z+p.d/2-d/2);
    if(score<cost){best={x,z,w:p.w,d:p.d};cost=score}
   }
   if(!best)break;
   result[p.index]=best;taken.push(best);
  }
  if(taken.length===pieces.length+1)return result;
 }
 return null;
}
