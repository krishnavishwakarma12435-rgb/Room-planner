// node --test tests/room-tour.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const moduleFor = name=>import('data:text/javascript;base64,'+readFileSync(new URL('../frontend/js/'+name+'.js',import.meta.url)).toString('base64'));
const {mergeViews,windowsFor,scanViews,studioProposals}=await moduleFor('room-scan');
test('studio filters weak labels and converts COCO coordinates and scores',()=>{
 const bbox=[1,2,30,40];
 const proposals=studioProposals([{class:'couch',score:.89,bbox},{class:'oven',score:.33,bbox},
  {class:'sink',score:.31,bbox},{class:'person',score:.98,bbox}]);
 assert.deepEqual(proposals,[{kind:'couch',score:89,box:bbox}]);
});
const {bound,pan,imagePoint,fillHole}=await moduleFor('photo-move');
const hit=(x,score=80,kind='Chair')=>({kind,score,box:[x,10,40,40]});
test('six overlapping scans stay inside source',()=>{
 for(const [w,h] of [[1280,720],[511,1001]]){
  const boxes=windowsFor(w,h);assert.equal(boxes.length,6);
  for(const [x,y,a,b] of boxes)assert.ok(x>=0&&y>=0&&x+a<=w&&y+b<=h)
 }
});
test('small inputs use a single pass',()=>assert.equal(windowsFor(120,90).length,1));
test('duplicates keep stronger match',()=>assert.deepEqual(mergeViews([hit(10,40),hit(11)]),[hit(11)]));
test('two adjacent chairs stay separate',()=>assert.equal(mergeViews([hit(4),hit(40)]).length,2));
test('overlapping ambiguous labels collapse',()=>assert.equal(mergeViews([hit(2),hit(2,60,'Sofa')]).length,1));
test('inventory cap',()=>assert.equal(mergeViews(Array.from({length:26},(_,i)=>hit(i*55))).length,20));
test('cancelled scan never sends canvas to model',async()=>assert.deepEqual(await scanViews({width:300,height:300},()=>{throw Error()},()=>false),[]));
test('projection and crop bounds',async()=>{
 const first={width:100,height:80};
 const out=await scanViews(first,async()=>[hit(-5),hit(99)]);
 assert.deepEqual(out[0].box,[0,10,35,40])
});
test('zoom remains inside image',()=>{
 const f={x:.5,y:.5,z:1};pan(f,-8,8,9);assert.deepEqual(imagePoint(f,0,1),[0,1]);
 pan(f,1,1,0);assert.deepEqual(f,{x:.5,y:.5,z:1})
});
test('background estimation only touches the mask',()=>{
 const p=new Uint8ClampedArray([10,20,30,255,99,0,0,255,30,40,50,255]);
 const mask=new Uint8ClampedArray(12);mask[7]=255;
 assert.ok(fillHole(p,mask,3,1));assert.deepEqual([...p],[10,20,30,255,20,30,40,255,30,40,50,255]);
});
test('reject empty and full frame cutouts',()=>{
 const p=new Uint8ClampedArray(16);assert.equal(fillHole(p,p,2,2),false);
 p.fill(255);assert.equal(fillHole(p,p,2,2),false)
});
