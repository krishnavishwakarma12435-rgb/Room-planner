
import { setupStudio } from './studio.js';
import * as THREE from "three";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js";

import { RoundedBoxGeometry } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js";

import {saveProject} from './design-store.js';
import {problem} from './room-rules.js';
document.addEventListener("DOMContentLoaded", () => {

    const canvas = document.getElementById("roomCanvas");
    if (!canvas) return;

    canvas.innerHTML = "";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#ded8ce");

    const camera = new THREE.PerspectiveCamera(
        45,
        (canvas.clientWidth || 600) / (canvas.clientHeight || 440),
        0.1,
        100
    );

    camera.position.set(7, 4.8, 9);

    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { canvas.textContent = '3D unavailable: enable browser hardware acceleration.'; document.getElementById('studioStatus').textContent = 'WebGL unavailable'; return; }
    renderer.setSize(canvas.clientWidth || 600, canvas.clientHeight || 440);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;

    canvas.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 1, 0);
    controls.maxPolarAngle = Math.PI / 2;

    // Lighting
    scene.add(new THREE.HemisphereLight(0xfff5e7, 0x82766a, 1.7));

    const sunlight = new THREE.DirectionalLight(0xffffff, 2);
    sunlight.position.set(-3, 8, 5);
    sunlight.shadow.mapSize.set(2048,2048); Object.assign(sunlight.shadow.camera,{left:-8,right:8,top:8,bottom:-8}); sunlight.shadow.normalBias=.025;
    sunlight.castShadow = true;
    scene.add(sunlight);

    function texture(kind){
      const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');let seed=19;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
      ctx.fillStyle='#ddd0bd';ctx.fillRect(0,0,512,512);
      if(kind==='wood'){for(let x=0;x<512;x+=64){ctx.fillStyle=`hsl(31, ${20+rand()*12}%, ${65+rand()*13}%)`;ctx.fillRect(x,0,63,512);for(let i=0;i<95;i++){ctx.strokeStyle=`rgba(70,42,20,${rand()*.13})`;ctx.beginPath();let xx=x+rand()*63;ctx.moveTo(xx,0);ctx.bezierCurveTo(xx+4,160,xx-4,350,xx,512);ctx.stroke();}}}else{for(let i=0;i<26000;i++){ctx.fillStyle=rand()>.5?'rgba(255,255,255,.16)':'rgba(60,45,30,.10)';ctx.fillRect(rand()*512,rand()*512,2,1);}}
      const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;
    }
    function stoneTexture(tile=false){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.fillStyle='#eee9e1';x.fillRect(0,0,512,512);for(let i=0;i<35;i++){x.strokeStyle='rgba(120,111,100,.12)';x.lineWidth=1+i%3;x.beginPath();x.moveTo(0,i*17);x.bezierCurveTo(160,i*17-80,340,i*17+90,512,i*17-30);x.stroke();}if(tile){x.strokeStyle='#b9b3aa';x.lineWidth=3;for(let i=0;i<=512;i+=128){x.beginPath();x.moveTo(i,0);x.lineTo(i,512);x.stroke();x.beginPath();x.moveTo(0,i);x.lineTo(512,i);x.stroke();}}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);return t;}
    const woodTex=texture('wood'), clothTex=texture('cloth');
    const floorTex=woodTex.clone();floorTex.repeat.set(4,2);floorTex.needsUpdate=true;
    const mat=(color,map=null)=>new THREE.MeshStandardMaterial({color,map,roughness:.82});
    const oak=mat(0xc49b70,woodTex), linen=mat(0xfff5e6,clothTex), taupe=mat(0xc7ad95,clothTex), dark=mat(0x493a30), wall=mat(0xd9cfc0);
    function part(parent,w,h,d,x,y,z,m,r=.025){const mesh=new THREE.Mesh(r?new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2,h/2,d/2)):new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
    const shell=new THREE.Group();scene.add(shell);
    const floor=part(shell,8,.2,8,0,-.1,0,mat(0xd3b18b,floorTex),0);
    const backWall=part(shell,8,3.6,.15,0,1.8,-4,wall,0);
    const leftWall=part(shell,.15,3.6,1.1,-4,1.8,-3.45,wall,0);
    part(shell,.15,3.6,1.1,-4,1.8,3.45,wall,0);
    part(shell,.15,.35,5.8,-4,3.425,0,wall,0);
    for(const z of [-2.9,-.97,.97,2.9])part(shell,.13,3.25,.07,-4,1.625,z,dark,0);
    part(shell,.13,.08,5.8,-4,.04,0,dark,0);
    part(shell,.13,.08,5.8,-4,3.2,0,dark,0);
    part(shell,7.8,.12,.09,0,.06,-3.88,oak);
    const rug=part(shell,4.8,.035,4.5,0,.025,-.6,mat(0xb8a18b,clothTex),.015);
    const slats=new THREE.Group();shell.add(slats);for(let x=-3.7;x<3.9;x+=.22)part(slats,.10,2.5,.05,x,1.25,-3.89,oak,.01);
    const decor=new THREE.Group();shell.add(decor);
    const brass=mat(0xb59a69), ceramic=mat(0xf5f1eb), glass=new THREE.MeshPhysicalMaterial({color:0xd7e7e5,transparent:true,opacity:.22,roughness:.12,metalness:.1,depthWrite:false});
    function cylinder(parent,r1,r2,h,x,y,z,m){const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,32),m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o;}
    function decorate(type){decor.clear();rug.visible=!['Kitchen','Bathroom','Balcony'].includes(type);slats.visible=!['Kitchen','Bathroom'].includes(type);if(type==='Kitchen'){for(let x=-2.8;x<=2.8;x+=1.4){part(decor,1.32,.85,.42,x,2.45,-3.65,oak);part(decor,.35,.035,.06,x,2.13,-3.4,brass);}part(decor,6.5,.85,.04,0,1.55,-3.8,mat(0xffffff,stoneTexture()),0);for(const x of [-1.5,0,1.5]){cylinder(decor,.015,.015,.7,x,3.25,.1,dark);cylinder(decor,.18,.26,.35,x,2.75,.1,ceramic);}}else if(type==='Bathroom'){part(decor,7.7,3.4,.035,0,1.7,-3.88,mat(0xffffff,stoneTexture(true)),0);part(decor,.035,2.2,1.6,1.6,1.1,-2.9,glass,0);const mirror=cylinder(decor,.55,.55,.045,-1.8,2.15,-3.77,new THREE.MeshStandardMaterial({color:0xbcc7c8,metalness:.8,roughness:.18}));mirror.rotation.x=Math.PI/2;}else{for(const x of [-1.1,1.1]){part(decor,.85,1.05,.06,x,2.35,-3.77,brass);part(decor,.75,.95,.07,x,2.35,-3.72,mat(x<0?0x9baf9b:0xd9c4a6));}}}
    const warm=new THREE.PointLight(0xffc48a,12,7,2);warm.position.set(0,2.7,-2.8);scene.add(warm);
    const furniture = [];
    let active = null;
    let outline = null;
    function select(group) {
        active = group;
        if(outline){scene.remove(outline); outline.geometry.dispose(); outline.material.dispose(); outline=null;}
        if(group){outline=new THREE.BoxHelper(group,0x9a7549);scene.add(outline);}
        document.getElementById('selectionLabel').textContent=group ? group.name+' selected' : 'Select furniture to edit';
        document.getElementById('rotateItem').disabled=!group;
        document.getElementById('deleteItem').disabled=!group;
        for(const axis of ['X','Y','Z']){const el=document.getElementById('scale'+axis);el.value=group?Math.round(group.scale[axis.toLowerCase()]*100):100;el.disabled=!group;}document.getElementById('applyItem').disabled=!group;document.getElementById('itemColor').disabled=!group;if(group)document.getElementById('itemColor').value=group.userData.color||'#c7ad95';
    }
    select(null);
    function addPiece(kind, x=0,z=0, autoSelect=true, variant="Modern"){
      const g=new THREE.Group();g.name=kind;g.userData.variant=variant;
      const box=(w,h,d,x,y,z,m,r=.06)=>part(g,w,h,d,x,y,z,m,r);
      if(kind==='Bed'){
        box(2.55,.22,3.1,0,.24,0,oak);box(2.3,.22,2.85,0,.12,0,dark);
        box(2.35,.32,2.85,0,.49,0,linen,.13);box(2.55,1.25,.24,0,.8,-1.48,taupe,.12);
        for(const x of [-.57,.57]){box(1.02,.22,.62,x,.78,-.94,linen,.16);box(.82,.16,.46,x,.83,-.62,taupe,.12);}
        box(2.38,.18,1.88,0,.73,.45,linen,.09);box(2.4,.09,.7,0,.86,.97,taupe,.04);
        for(let x=-1.05;x<=1.1;x+=.21)box(.035,.025,.65,x,.91,.97,taupe,.012);
      }
      if(kind==='Sofa'){box(3,.24,1.22,0,.24,0,oak);box(3,.43,1.3,0,.49,0,taupe);for(const x of [-.94,0,.94]){box(.89,.25,.99,x,.81,.08,linen,.12);box(.89,.65,.28,x,1.14,-.43,linen,.12);}for(const x of [-1.39,1.39])box(.24,.66,1.28,x,.86,0,taupe,.1);}
      if(kind==='Wardrobe'){box(2,2.7,.72,0,1.35,0,oak);for(const x of [-.49,.49]){box(.95,2.55,.07,x,1.37,.39,taupe,.025);box(.035,.42,.065,x*.2,1.35,.45,dark,.015);}}
      if(kind==='Chair'){box(.85,.19,.84,0,.56,0,linen,.09);box(.85,.65,.18,0,.95,-.34,taupe,.09);for(const x of [-.33,.33])for(const z of [-.33,.33])box(.075,.48,.075,x,.24,z,oak,.02);}
      if(kind==='Table'){box(1.25,.12,.85,0,.62,0,oak,.055);for(const x of [-.49,.49])for(const z of [-.31,.31])box(.085,.56,.085,x,.28,z,dark,.02);}
      if(kind==='Cabinet'||kind==='Sink'||kind==='Stove'){box(1.5,.88,.7,0,.44,0,oak);for(const x of [-.37,.37]){box(.69,.72,.045,x,.45,.37,taupe);box(.22,.035,.06,x,.73,.41,dark);}box(1.58,.09,.76,0,.93,0,linen);if(kind==='Sink'){box(.65,.035,.43,0,.99,0,dark);box(.05,.3,.05,0,1.13,-.25,dark);box(.05,.05,.24,0,1.28,-.14,dark);}if(kind==='Stove'){box(1,.04,.55,0,.99,0,dark);for(const x of [-.25,.25])for(const z of [-.15,.15]){const m=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.025,24),oak);m.position.set(x,1.03,z);g.add(m);}}}
      if(kind==='Fridge'){box(.85,1.95,.8,0,.975,0,mat(0xb9bfc0));box(.8,1.25,.06,0,1.3,.42,linen);box(.8,.6,.06,0,.33,.42,linen);box(.04,.35,.08,-.3,1.3,.48,dark);}
      if(kind==='TV Unit'){box(1.8,.45,.55,0,.225,0,oak);box(1.5,.85,.08,0,1.05,0,dark);box(.3,.2,.2,0,.55,0,dark);}
      if(kind==='Bookshelf'){box(1.3,2,.35,0,1,0,oak);for(let y=.2;y<2;y+=.45){box(1.25,.05,.42,0,y,.05,dark);for(let x=-.5;x<.55;x+=.18)box(.13,.3,.24,x,y+.18,.13,taupe);}}
      if(kind==='Bath'){box(1.7,.58,.85,0,.29,0,ceramic,.26);box(1.42,.035,.60,0,.585,0,mat(0x81999d),.14);for(const x of [-.78,.78])box(.12,.10,.65,x,.61,0,ceramic,.05);for(const z of [-.38,.38])box(1.5,.10,.12,0,.61,z,ceramic,.05);cylinder(g,.025,.025,.42,.65,.8,-.28,brass);box(.06,.05,.22,.65,1,-.18,brass);}
      if(kind==='Plant'){box(.4,.4,.4,0,.2,0,oak);for(let j=0;j<6;j++){const m=new THREE.Mesh(new THREE.SphereGeometry(.22,12,8),mat(0x55734b));m.position.set(Math.sin(j)*.2,.55+j*.09,Math.cos(j)*.2);g.add(m);}}
      if(variant==='Classic'){for(const m of g.children){m.material=m.material.clone();if(m.material===undefined)continue;m.material.color.multiplyScalar(.78);}if(kind==='Bed')box(2.55,.35,.26,0,1.45,-1.48,taupe,.12);if(kind==='Sofa')for(const x of [-1,1])box(.45,.45,.45,x,1.12,.15,taupe,.15);}if(variant==='Minimal'){g.scale.set(.85,.9,.85);if(kind==='Table')box(.45,.55,.45,0,.28,0,oak,.04);}g.position.set(x,0,z);scene.add(g);furniture.push(g);if(autoSelect)select(g);return g;
    }
    for(const kind of ['Chair','Table','Sofa','Bed','Wardrobe'])document.getElementById('add'+kind).onclick=()=>addPiece(kind,0,1,true,document.getElementById("variant").value);
    document.getElementById('rotateItem').onclick=()=>{if(active)active.rotation.y+=Math.PI/4;};
    document.getElementById('deleteItem').onclick=()=>{if(active){scene.remove(active);furniture.splice(furniture.indexOf(active),1);select(null);}};
    document.getElementById('wallColor').oninput=e=>wall.color.set(e.target.value);
    document.getElementById('floorColor').oninput=e=>floor.material.color.set(e.target.value);
    controls.enablePan = false;
    function clear(){furniture.forEach(item=>scene.remove(item));furniture.length=0;select(null);}
    document.getElementById('resetRoom').onclick=clear;
    function suite(){clear();addPiece('Bed',0,-1.65,false);addPiece('Table',-2,-2.5,false);addPiece('Table',2,-2.5,false);addPiece('Chair',2.65,1.5,false);}
    document.getElementById('loadSuite').onclick=suite;suite();
    document.getElementById('studioStatus').textContent='● 3D studio ready';
    let touring=false;document.getElementById('tourView').onclick=()=>{touring=!touring;controls.autoRotate=touring;controls.autoRotateSpeed=.65;document.getElementById('tourView').textContent=touring?'Pause orbit':'Cinematic orbit';};
    const $=id=>document.getElementById(id);
    const num=(id,min,max,fallback)=>{const n=parseFloat($(id).value);const v=Number.isFinite(n)?THREE.MathUtils.clamp(n,min,max):fallback;$(id).value=v;return v;};
    function fit(g){const b=new THREE.Box3().setFromObject(g);const hx=shell.scale.x*4,hz=shell.scale.z*4;g.position.x+=Math.max(-hx-b.min.x,0)-Math.max(b.max.x-hx,0);g.position.z+=Math.max(-hz-b.min.z,0)-Math.max(b.max.z-hz,0);}
    function resize(){shell.scale.set(num('roomW',3,12,8)/8,num('roomH',2.4,5,3.6)/3.6,num('roomD',3,12,8)/8);furniture.forEach(fit);}
    $('applySize').onclick=resize;
    let inside = false;
    function setView(interior) {
        inside = interior;
        controls.enabled = !inside;
        controls.autoRotate = touring = false;
        $('tourView').textContent = 'Cinematic orbit';
        $('tourView').disabled = inside;
        camera.fov = inside ? 72 : 45;
        camera.updateProjectionMatrix();
        $('interiorView').textContent = inside ? 'Return to 3D editor' : 'Interior view';
        // Clear residual orbit momentum before placing the camera.
        controls.enableDamping = false;
        controls.update();
        controls.enableDamping = true;
    }
    decorate('Bedroom');

    $('applyItem').onclick=()=>{if(active){active.scale.set(num('scaleX',25,200,100)/100,num('scaleY',25,200,100)/100,num('scaleZ',25,200,100)/100);fit(active);}};
    function recolor(g,c){g.userData.color=c;for(const m of g.children){m.material=m.material.clone();m.material.color.set(c);}}
    $('itemColor').oninput=e=>{if(active)recolor(active,e.target.value);};
    const catalogs={'Bedroom':['Bed','Table','Wardrobe'],'Living Room':['Sofa','Table','TV Unit','Chair'],'Kitchen':['Sink','Stove','Cabinet','Fridge'],'Study Room':['Table','Chair','Bookshelf'],'Dining Room':['Table','Chair','Chair','Chair','Chair','Cabinet'],'Bathroom':['Bath','Sink','Cabinet'],'Kids Room':['Bed','Table','Chair','Bookshelf'],'Home Office':['Table','Chair','Bookshelf','Sofa'],'Balcony':['Chair','Chair','Table','Plant']};
    function arrange(items,mode){clear();const W=shell.scale.x*8,D=shell.scale.z*8,placed=[];let skipped=[];for(const item of items){const g=addPiece(item.kind,0,0,false,item.variant||$('variant').value);if(item.color)recolor(g,item.color);if(item.w){const b=new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());g.scale.multiply(new THREE.Vector3(item.w/b.x,item.h/b.y,item.d/b.z));}const b=new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());let candidates=[];for(let z=-D/2+b.z/2+.15;z<=D/2-b.z/2-.14;z+=.2)for(let x=-W/2+b.x/2+.15;x<=W/2-b.x/2-.14;x+=.2){const score=mode==='Comfort'?Math.abs(x)*.7+Math.abs(z)*.3:mode==='Balanced'?Math.abs(x)*.5+z:Math.min(W/2-Math.abs(x),D/2-Math.abs(z));candidates.push({x,z,score});}candidates.sort((a,b)=>a.score-b.score);const spot=candidates.find(c=>placed.every(p=>Math.abs(c.x-p.x)>=(b.x+p.w)/2+.35||Math.abs(c.z-p.z)>=(b.z+p.d)/2+.35));if(!spot||b.y>shell.scale.y*3.6){scene.remove(g);furniture.splice(furniture.indexOf(g),1);skipped.push(item.kind);continue;}g.position.set(spot.x,0,spot.z);placed.push({...spot,w:b.x,d:b.z});} $('studioStatus').textContent=skipped.length?'Not fitted: '+skipped.join(', ')+' — enlarge room or reduce items.':'Layout ready · '+placed.length+' pieces';}
    function layout(type){decorate(type);if(type==='Bedroom'){suite();furniture.forEach(fit);}else arrange((catalogs[type]||catalogs.Bedroom).map(kind=>({kind})), 'Balanced');}
    $('applyLayout').onclick=()=>layout($('layoutType').value);$('layoutType').onchange=()=>layout($('layoutType').value);
    $('variant').onchange=()=>{if(!active)return;const old=active,p=old.position.clone(),r=old.rotation.y,sc=old.scale.clone(),c=old.userData.color;scene.remove(old);furniture.splice(furniture.indexOf(old),1);const g=addPiece(old.name,p.x,p.z,true,$('variant').value);g.rotation.y=r;g.scale.copy(sc);if(c)recolor(g,c);fit(g);};
    const extra=document.createElement('div');for(const kind of ['Cabinet','Sink','Stove','Fridge','TV Unit','Bookshelf','Bath','Plant']){const btn=document.createElement('button');btn.className='tool-btn';btn.textContent='+ '+kind;btn.onclick=()=>addPiece(kind,0,0,true,$('variant').value);extra.append(btn);} $('addWardrobe').after(extra);
    const tile=stoneTexture(true); const marble=stoneTexture();
    function finish(){floor.material.map=$('floorMaterial').value==='Wood'?floorTex:$('floorMaterial').value==='Tile'?tile:marble;floor.material.needsUpdate=true;}
    $('floorMaterial').onchange=finish;
    $('theme').onchange=()=>{const colors={'Modern Luxury':['#d9cfc0','#d3b18b'],'Minimalist':['#f4f0e8','#e3d4bd'],'Dark Luxury':['#51463e','#71513b'],'Traditional':['#d5b895','#9e7047']}[$('theme').value];$('wallColor').value=colors[0];$('floorColor').value=colors[1];wall.color.set(colors[0]);floor.material.color.set(colors[1]);};
    let projectId=crypto.randomUUID();document.getElementById('editor').dataset.draftId=projectId;
    const controlIds=['roomW','roomD','roomH','wallColor','floorColor','floorMaterial','theme','layoutType'];
    let version,projectName='Bedroom';
    function startProject(row){
        projectId=row.id;projectName=row.name;version=row.version;
    }
    window.addEventListener('roomly:new',e=>startProject(e.detail));
    $('saveDesign').onclick=()=>{
        const status=$('studioStatus'),type=$('layoutType').value;
        if(status.textContent.startsWith('Not fitted'))return;
        if(!furniture.length){status.textContent='Add furniture before saving.';return}
        try{
            const warning=problem(type,furniture.map(g=>g.name));
            if(warning)throw Error(warning);
            const row={id:projectId,name:projectName,type,version,
                controls:Object.fromEntries(controlIds.map(id=>[id,$(id).value])),
                camera:camera.position.toArray(),target:controls.target?.toArray(),
                entry:$('editor').dataset.entry,
                items:furniture.map(g=>({kind:g.name,variant:g.userData.variant,color:g.userData.color,p:g.position.toArray(),s:g.scale.toArray(),r:g.rotation.y}))};
            version=saveProject(row);
            status.textContent='Design saved locally';
            window.dispatchEvent(new Event('roomly:saved'));
        }catch(err){status.textContent='Save failed. '+err.message}
    };
    window.addEventListener('roomly:open',e=>{
        const data=e.detail;
        startProject(data);clear();
        if(data.controls){
            for(const id of controlIds)if(data.controls[id]!=null)$(id).value=data.controls[id];
            resize();decorate($('layoutType').value);
            wall.color.set($('wallColor').value);floor.material.color.set($('floorColor').value);finish();
            for(const i of data.items){
                const g=addPiece(i.kind,i.p[0],i.p[2],false,i.variant);
                g.position.fromArray(i.p);g.scale.fromArray(i.s);g.rotation.y=i.r;
                if(i.color)recolor(g,i.color);
            }
            requestAnimationFrame(()=>{
                if(projectId!==data.id||!data.camera||!data.target)return;
                camera.position.fromArray(data.camera);controls.target.fromArray(data.target);controls.update();
            });
        }else{$('layoutType').value=data.type;layout(data.type)}
        $('studioStatus').textContent='Editing '+data.name;
    });
    window.roomlyRecommend=(data)=>{projectId=data.id;$('layoutType').value=data.type;decorate(data.type);$('roomW').value=data.w;$('roomD').value=data.d;$('roomH').value=data.h;$('theme').value=data.style;$('variant').value=data.style==='Minimalist'?'Minimal':data.style==='Traditional'?'Classic':'Modern';resize();$('wallColor').value=data.wall;$('floorColor').value=data.floor;wall.color.set(data.wall);floor.material.color.set(data.floor);$('floorMaterial').value=['Kitchen','Bathroom'].includes(data.type)?'Tile':'Wood';finish();arrange(data.items||catalogs[data.type].map(kind=>({kind})),data.mode);};
    // Drag furniture with mouse
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const dragPlane = new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        0
    );

    const dragPoint = new THREE.Vector3();
    const offset = new THREE.Vector3();
    let selectedObject = null;

    function updatePointer(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    }

    renderer.domElement.addEventListener("pointerdown", event => {
        if (inside) return;
        updatePointer(event);
        raycaster.setFromCamera(pointer, camera);

        const objects = [];

        furniture.forEach(group => {
            objects.push(...group.children);
        });

        const hits = raycaster.intersectObjects(objects);

        if (hits.length > 0) {
            selectedObject = hits[0].object.parent;
            select(selectedObject);

            if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) {
                offset.copy(selectedObject.position).sub(dragPoint);
                controls.enabled = false;
                renderer.domElement.setPointerCapture(event.pointerId);
            }
        }
    }, true);

    renderer.domElement.addEventListener("pointermove", event => {
        if (!selectedObject) return;

        updatePointer(event);
        raycaster.setFromCamera(pointer, camera);

        if (raycaster.ray.intersectPlane(dragPlane, dragPoint)) {
            selectedObject.position.x = THREE.MathUtils.clamp(dragPoint.x + offset.x, -shell.scale.x*3.5, shell.scale.x*3.5);
            selectedObject.position.z = THREE.MathUtils.clamp(dragPoint.z + offset.z, -shell.scale.z*3.5, shell.scale.z*3.5);
        }
    });

    function stopDragging() {
        if(selectedObject)fit(selectedObject);
        selectedObject = null;
        controls.enabled = !inside;
    }

    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);

    // Responsive canvas
    new ResizeObserver(() => {
        const width = canvas.clientWidth;
        if (!width) return;

        camera.aspect = width / (canvas.clientHeight || 440);
        camera.updateProjectionMatrix();
        renderer.setSize(width, canvas.clientHeight || 440);
    }).observe(canvas);

    // Animation
    const updateStudio = setupStudio({scene,camera,renderer,controls,shell,furniture,select,setView,part,mat,slats,decor,addPiece,clear,resize,decorate,fit});
    let visible = true;
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;}).observe(canvas);
    function animate() {
        requestAnimationFrame(animate);
        if (!visible || document.hidden) return;
        updateStudio();
        if(outline) outline.update();
        if(!scene.userData.roomlyCeilingBound){scene.userData.roomlyCeilingBound=true;window.dispatchEvent(new CustomEvent('roomly:scene-ready',{detail:{THREE,scene,camera}}));}
        renderer.render(scene, camera);
    }

    animate();

    console.log("Roomly 3D Editor Ready!");
});
