export function bound(n,lo,hi){return Math.min(hi,Math.max(lo,n))}
export function pan(view,dx,dy,zoom=view.z){
 view.z=bound(zoom,1,4);
 const margin=.5/view.z;
 view.x=bound(view.x+dx,margin,1-margin);
 view.y=bound(view.y+dy,margin,1-margin);
}
export function imagePoint(view,x,y){
 return [view.x+(x-.5)/view.z,view.y+(y-.5)/view.z];
}
// Fill the cutout from its nearest outside pixels. Hidden background is an approximation.
export function fillHole(data,mask,w,h){
 const q=new Int32Array(w*h),known=new Uint8Array(w*h);
 let head=0,tail=0;
 function neighbors(i,fn){
  if(i%w)fn(i-1);if(i%w<w-1)fn(i+1);if(i>=w)fn(i-w);if(i<w*(h-1))fn(i+w);
 }
 for(let i=0;i<w*h;i++)known[i]=mask[4*i+3]<128?1:0;
 for(let i=0;i<w*h;i++)if(!known[i]){
  neighbors(i,k=>{if(known[k]===1&&!known[i]){q[tail++]=i;known[i]=2}})
 }
 if(!tail)return false;
 while(head<tail){
  const i=q[head++];let r=0,g=0,b=0,count=0;
  neighbors(i,k=>{
   if(known[k]===1){r+=data[4*k];g+=data[4*k+1];b+=data[4*k+2];count++}
   if(!known[k]){known[k]=2;q[tail++]=k}
  });
  if(count){
   data[4*i]=r/count;data[4*i+1]=g/count;data[4*i+2]=b/count;data[4*i+3]=255;
   known[i]=1
  }
 }
 return true
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function polygon(ctx,points){
 ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.closePath()
}
export function cutPhoto(src,points){
 const {width:w,height:h}=src,base=canvas(w,h),piece=canvas(w,h);
 const a=base.getContext('2d'),b=piece.getContext('2d');
 polygon(b,points);b.fill();const mask=b.getImageData(0,0,w,h);
 b.globalCompositeOperation='source-in';b.drawImage(src,0,0);
 a.drawImage(src,0,0);const p=a.getImageData(0,0,w,h);
 if(!fillHole(p.data,mask.data,w,h))return null;
 a.putImageData(p,0,0);
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 return {base,piece,cx:(Math.min(...xs)+Math.max(...xs))/2,cy:(Math.min(...ys)+Math.max(...ys))/2,dx:0,dy:0,scale:1}
}
export function composite(ctx,src,cut){
 ctx.drawImage(cut?cut.base:src,0,0);
 if(!cut)return;
 ctx.save();ctx.translate(cut.cx+cut.dx,cut.cy+cut.dy);ctx.scale(cut.scale,cut.scale);
 ctx.shadowColor='rgba(23,17,9,.24)';ctx.shadowBlur=8;ctx.shadowOffsetY=5;
 ctx.drawImage(cut.piece,-cut.cx,-cut.cy);ctx.restore()
}
