// Real hit testing on immersive-ar devices. The camera fallback is manually placed.
export function startAR(mode,kind,message){
 let ended=false,stream,renderer,session,hit,dialog,yaw=0,model,scene;
 function close(){
  if(ended)return;ended=true;
  hit?.cancel?.();stream?.getTracks().forEach(t=>t.stop());
  if(session)session.end().catch(()=>{});
  renderer?.setAnimationLoop(null);
  scene?.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});renderer?.dispose();
  dialog?.remove();window.removeEventListener('pagehide',close);document.removeEventListener('visibilitychange',pause);
 }
 function pause(){if(document.hidden&&mode==='live')close()}
 document.addEventListener('visibilitychange',pause);window.addEventListener('pagehide',close);
 const info=t=>message.textContent=t;
 async function begin(){
  if(!isSecureContext)throw Error('Open on localhost or HTTPS for camera access.');
  if(mode==='xr'){
   if(!navigator.xr)throw Error('WebXR AR unavailable. Use Live camera for manual placement.');
   info('Move the phone slowly to find a floor. Tap the ring to place or move the piece.');
   session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['hit-test','local-floor']});
   if(ended){await session.end();return}
   session.addEventListener('end',()=>{session=null;close();info('AR ended.')});
  }else{
   info('Opening your camera…');
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(ended){stream.getTracks().forEach(t=>t.stop());return}
  }
  const T=await import('three');if(ended)return;
  renderer=new T.WebGLRenderer({alpha:true,antialias:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  scene=new T.Scene();const camera=new T.PerspectiveCamera(50,1,.02,50);
  scene.add(new T.HemisphereLight(0xfff6df,0xc1bfbe,2));
  const key=new T.DirectionalLight(0xfff8ed,2);key.position.set(3,5,4);scene.add(key);
  model=new T.Group();scene.add(model);
  function box(w,h,d,x,y,z,color=0x906440){
   const o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.76}));
   o.position.set(x,y,z);model.add(o)
  }
  const width={Chair:.56,Table:1.2,Sofa:2.1,Cabinet:1.15}[kind];
  const depth={Chair:.55,Table:.72,Sofa:.88,Cabinet:.46}[kind];
  const seat=kind==='Chair'||kind==='Sofa',h=seat?.44:.75;
  for(const x of [-1,1])for(const z of [-1,1])box(.05,h,.05,x*(width/2-.055),h/2,z*(depth/2-.055),0x483427);
  if(kind==='Cabinet'){
   box(width,.76,depth,0,.48,0);
   for(const sign of [-1,1]){box(width/2-.015,.72,.02,sign*width/4,.48,depth/2,0xb2855c);box(.018,.13,.035,sign*.04,.52,depth/2+.02,0x392d20)}
  }else{
   box(width,seat?.14:.06,depth,0,h,0,seat?0x638173:0xb48760);
   if(seat){
    box(width,.5,.11,0,h+.24,-depth/2+.05,0x547466);
    if(kind==='Sofa'){
     box(width,.27,depth,0,.24,0,0x405b51);
     for(const sign of [-1,1])box(.12,.25,depth,sign*(width/2-.06),.55,0,0x547466)
    }
   }
  }
  if(session){
   renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');
   await renderer.xr.setSession(session);if(ended)return;
   const viewer=await session.requestReferenceSpace('viewer');if(ended)return;
   hit=await session.requestHitTestSource({space:viewer});if(!hit)throw Error('No surface tracking.');
   if(ended){hit.cancel();return}
   const ring=new T.Mesh(new T.RingGeometry(.12,.15,36).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffdd8a,side:T.DoubleSide}));
   ring.visible=model.visible=false;scene.add(ring);
   session.addEventListener('select',()=>{
    if(!ring.visible)return;
    model.position.copy(ring.position);model.visible=true;
    const p=new T.Vector3();renderer.xr.getCamera().getWorldPosition(p);
    model.rotation.y=Math.atan2(p.x-model.position.x,p.z-model.position.z)
   });
   renderer.setAnimationLoop((_,frame)=>{
    if(!frame||ended)return;
    const space=renderer.xr.getReferenceSpace(),pose=frame.getHitTestResults(hit)[0]?.getPose(space);
    ring.visible=!!pose&&pose.transform.matrix[5]>.9&&Math.abs(pose.transform.position.y)<.28;
    if(ring.visible)ring.position.copy(pose.transform.position);
    renderer.render(scene,camera)
   });return
  }
  dialog=document.createElement('dialog');dialog.style.cssText='width:min(94vw,940px);padding:12px;border:0;border-radius:16px;background:#152a23;color:white';
  dialog.innerHTML='<div style="position:relative;height:58vh;overflow:hidden"><video muted autoplay playsinline style="width:100%;height:100%;object-fit:cover"></video></div><p style="color:white">Manual camera overlay · Tap to place. Scale is illustrative.</p><label>Size <input type="range" min="25" max="180" value="85"></label> <button type="button">Rotate</button> <button type="button">Close camera</button>';
  document.body.append(dialog);dialog.onclose=close;dialog.showModal();
  const view=dialog.firstChild,video=view.firstChild;video.srcObject=stream;video.muted=true;
  const [turn,exit]=dialog.querySelectorAll('button');exit.onclick=close;turn.onclick=()=>yaw+=Math.PI/6;
  const canvas=renderer.domElement;canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%';view.append(canvas);
  camera.position.set(0,1.35,3.5);camera.lookAt(0,.45,0);
  let x=.5,y=.65;
  canvas.onclick=e=>{const b=canvas.getBoundingClientRect();x=(e.clientX-b.left)/b.width;y=(e.clientY-b.top)/b.height};
  renderer.setAnimationLoop(()=>{
   const w=view.clientWidth,h=view.clientHeight;if(!w||!h||ended)return;
   if(camera.aspect!==w/h||canvas.width===300){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
   const point=new T.Vector3(2*x-1,1-2*y,.5).unproject(camera).sub(camera.position);
   model.position.copy(camera.position).addScaledVector(point,-camera.position.z/point.z);
   model.scale.setScalar(dialog.querySelector('input').value/100);model.rotation.y=yaw;renderer.render(scene,camera)
  });
  await video.play();info('Live camera · Manual placement only.')
 }
 begin().catch(e=>{if(ended)return;close();info(e.name==='NotAllowedError'?'Camera or AR permission was declined. Photo tour still works.':mode==='xr'?'AR needs a compatible phone, HTTPS and floor tracking. Try Live camera.':'Camera unavailable. Close other camera apps and use localhost or HTTPS.')});
 return close
}
