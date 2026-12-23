import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const load = file => import('data:text/javascript;base64,'+readFileSync(new URL('../frontend/js/'+file+'.js',import.meta.url)).toString('base64'));
const {allowed,limit,problem,fits}=await load('room-rules');
test('room-specific furniture and capacity',()=>{
 assert.equal(Object.keys(allowed).length,9);
 for(const type of Object.keys(allowed)){
  assert.equal(!problem(type,['Bath']),type==='Bathroom');
  assert.equal(!problem(type,['Stove']),type==='Kitchen');
  const full=Array(limit(type)).fill('Plant');
  assert.equal(problem(type,full),'');
  assert.ok(problem(type,[...full,'Plant']));
 }
 assert.equal(problem('Living Room',['Sofa','TV Unit','Chair','Table']),'');
});
test('furniture must fit the room and must not overlap',()=>{
 const box={min:{x:-1,y:0,z:-1},max:{x:0,y:1,z:0}};
 assert.ok(fits(box,[],4,4,3));
 assert.ok(!fits(box,[box],4,4,3));
 assert.ok(!fits(box,[],1,4,3));
 assert.ok(!fits(box,[],4,4,.6));
});
test('account boundaries, empty designs and stale versions',async()=>{
 const data=new Map();
 const storage={get length(){return data.size},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const {randomUUID}=await import('node:crypto');
 const source=readFileSync(new URL('../frontend/js/design-store.js',import.meta.url),'utf8');
 const module=await import('data:text/javascript;base64,'+Buffer.from(
  'const window={addEventListener(){}},document={addEventListener(){},getElementById(){}};let localStorage,crypto;export function init(s,c){localStorage=s;crypto=c}\n'+source
 ).toString('base64'));
 module.init(storage,{randomUUID});
 const row={id:'x',type:'Bathroom',items:[{kind:'Bath'}]};
 assert.throws(()=>module.saveProject(row));
 module.setOwner('A');
 row.version=module.saveProject(row);
 assert.throws(()=>module.saveProject({...row,items:[]}));
 assert.equal(module.listProjects()[0].items.length,1);
 module.setOwner('B');
 assert.equal(module.listProjects().length,0);
 module.setOwner('A');
 module.saveProject(row);
 assert.throws(()=>module.saveProject(row));
 module.setOwner('');
 assert.equal(module.listProjects().length,0);
});
