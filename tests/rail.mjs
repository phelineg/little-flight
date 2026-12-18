// Run from the repository root with Node 22 or later. No browser required.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Group} from '../docs/engine.js';
import {makeRail} from '../docs/rail.js';

const group=new Group(),load=globalThis.fetch;
const file=await readFile(new URL('../docs/rail.bin',import.meta.url));
globalThis.fetch=async path=>{
  assert.equal(path,'./rail.bin');
  return new Response(file)
};
const move=await makeRail(group,{box(){}});
globalThis.fetch=load;
assert.equal(group.children.length,10);
const trains=[group.children.slice(0,6),group.children.slice(6)];
for(const car of group.children){
  car.geometry.computeBoundingBox();
  assert.ok(car.geometry.index.count>0);
  assert.ok(Number.isFinite(car.geometry.boundingBox.min.x))
}
function snapshot(t){
  move(t,0,-1060);
  return group.children.map(c=>[c.position.x,c.position.z])
}
function gap(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
const start=snapshot(0);
assert.deepEqual(start,snapshot(0));
let prior=start;
for(let t=.25;t<200;t+=.25){
  const next=snapshot(t);
  for(let i=0;i<next.length;i++){
    const step=gap(prior[i],next[i]);
    assert.ok(step>12&&step<16.1,'Train teleported or stopped')
  }
  for(const train of trains){
    for(let i=1;i<train.length;i++){
      const d=train[i-1].position.distanceTo(train[i].position);
      assert.ok(d>31&&d<(i===train.length-1?76:39),'Unexpected carriage separation')
    }
  }
  prior=next
}
move(12,0,-2510);
assert.ok(trains[0].some(o=>o.visible&&Math.abs(o.position.x)<100),'First train misses the departure path');
console.log('Both trains completed a full loop with continuous carriage movement.');
