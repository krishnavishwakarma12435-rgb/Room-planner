import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const source=readFileSync(new URL('../frontend/js/local-layout.js',import.meta.url));
const {pack}=await import('data:text/javascript;base64,'+source.toString('base64'));
const doors={north:[2.8,0],south:[2.8,4.6],east:[5.6,2.3],west:[0,2.3]};
for(const [side,[x,z]] of Object.entries(doors)){
 test('Local placement keeps '+side+' entry clear',()=>{
  for(let n=1;n<=10;n++){
   const pieces=Array.from({length:n},(_,i)=>({w:i===0?2:.6,d:i===0?1:.6}));
   const positions=pack(pieces,6.5,5.5,side);
   assert.equal(positions.length,n);
   const occupied=[{x,z,w:.9,d:.9}];
   positions.forEach((p,i)=>{
    assert.deepEqual({w:p.w,d:p.d},pieces[i]);
    assert.ok(p.x>=0&&p.z>=0&&p.x+p.w<=6.500001&&p.z+p.d<=5.500001);
    for(const b of occupied)assert.ok(p.x>=b.x+b.w||b.x>=p.x+p.w||p.z>=b.z+b.d||b.z>=p.z+p.d);
    occupied.push(p);
   });
  }
 });
}
test('Quarter turn allows a narrow room without mutating dimensions',()=>{
 const piece={w:2.1,d:.8};
 const [p]=pack([piece],2,3.5,'south');
 assert.equal(p.rotated,true);
 assert.equal(p.w,.8);
 assert.deepEqual(piece,{w:2.1,d:.8});
});
test('No partial result when furniture cannot fit',()=>{
 assert.equal(pack([{w:2,d:2},{w:2,d:2}],3,3,'south'),null);
 assert.equal(pack([{w:4,d:1}],3,3,'north'),null);
});
