import test from 'node:test';import assert from 'node:assert/strict';
import {initializePartitionHardSpheres as init,advancePartitionHardSpheres as advance,advanceHardSpheres} from '../js/molecular-hard-spheres.js';
const p=(id,x,v,side,m=1,r=.25)=>({id,x,v,side,m,r,species:0});
const q=(x=5,v=0,m=2,min=2,max=8)=>({x,v,m,min,max});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' != '+b);
test('isolated finite mass plane elastic exchange, tangential invariance and side pressure',()=>{
 const s=init([10,10,10],[p(0,[2.75,5,5],[1,.5,-.25],-1)],q());
 const a=advance(s,2);assert.equal(a.status,'complete');assert.equal(a.events.length,1);assert.equal(a.events[0].time,2);assert.equal(a.events[0].partitionSide,-1);close(a.state.particles[0].v[0],-1/3);close(a.state.partition.v,2/3);assert.deepEqual(a.state.particles[0].v.slice(1),[.5,-.25]);close(a.energyChange,0);close(a.momentumResidual[0],0);close(a.partitionImpulse[0],4/3);close(a.partitionPressure[0],4/3/200);assert.equal(a.flights.length,0);
 const b=advance(init([10,10,10],[p(0,[7.25,5,5],[-1,.5,-.25],1)],q()),2);assert.equal(b.events[0].partitionSide,1);close(b.state.partition.v,-2/3);close(b.partitionImpulse[1],4/3);
 assert.throws(()=>advanceHardSpheres(s,2));
});
test('partition stops external impulse, no spurious energy loss',()=>{
 const a=advance(init([10,10,10],[],q(5,2)),1.5);assert.equal(a.events.length,1);assert.equal(a.events[0].stop,1);assert.equal(a.state.partition.x,8);assert.equal(a.state.partition.v,-2);assert.deepEqual(a.stopImpulse,[0,8]);assert.equal(a.boundaryMomentum[0],-8);assert.equal(a.momentumResidual[0],0);assert.equal(a.energyChange,0);
});
test('shared partition and dormant touching constraints fail closed',()=>{
 for(const ps of [[p(0,[3,3,5],[1,0,0],-1),p(1,[7,7,5],[-1,0,0],1)],[p(1,[7,7,5],[-1,0,0],1),p(0,[3,3,5],[1,0,0],-1)]]){let a=advance(init([10,10,10],ps,q()),2);assert.equal(a.status,'ambiguous');assert.equal(a.elapsed,1.75);assert.equal(a.events.length,0);assert.equal(a.state.partition.v,0)}
 const a=advance(init([10,10,10],[p(0,[3,3,5],[1,0,0],-1),p(1,[5.25,7,5],[0,0,0],1)],q()),2);assert.equal(a.status,'ambiguous');assert.equal(a.events.length,0);
});
test('near-end exact comparisons, invalid sides and wrong stop clearance',()=>{
 const s=init([10,10,10],[p(0,[3.75,5,5],[1,0,0],-1)],q());
 assert.throws(()=>advance(s,1-Number.EPSILON),/endpoint/);assert.equal(advance(s,1-8*Number.EPSILON).events.length,0);assert.equal(advance(s,1).events.length,1);
 assert.throws(()=>init([10,10,10],[p(0,[6,5,5],[1,0,0],-1)],q()));
 assert.throws(()=>init([10,10,10],[p(0,[2,5,5],[1,0,0],-1)],q(5,0,2,.1,8)));
});
import fs from 'node:fs';
import {partitionHardSphereObservables} from '../js/molecular-hard-spheres.js';
test('independent exact Fraction partition/stop/3D wall schedules',()=>{
 const rows=fs.readFileSync(new URL('../oracle/hard-sphere-partition-fixtures.txt',import.meta.url),'utf8').trim().split('\n');
 for(const line of rows){let a=line.split(' ').map(Number),n=a[0],parts=[];for(let i=0;i<n;i++){const z=a.slice(10+i*9,19+i*9);parts.push(p(i,z.slice(3,6),z.slice(6,9),z[2],z[0],z[1]))}const s=init(a.slice(1,4),parts,{m:a[4],x:a[5],v:a[6],min:a[7],max:a[8]});const r=advance(s,a[9]);assert.equal(r.status,'complete',line);const actual=[r.state.partition.x,r.state.partition.v,r.events.length,...r.wallImpulse,...r.partitionImpulse,...r.stopImpulse,...r.state.particles.flatMap(p=>[...p.x,...p.v])];const ref=a.slice(10+9*n);actual.forEach((x,i)=>assert.ok(Math.abs(x-ref[i])<1e-9,line+' field '+i+' '+x+' '+ref[i]));assert.ok(Math.abs(r.energyChange)<1e-9);assert.ok(r.momentumResidual.every(x=>Math.abs(x)<1e-9))}
});
test('per-chamber species volumes and unchanged pair-flight censoring',()=>{const s=init([10,10,10],[p(0,[2,5,5],[1,.5,-.25],-1),p(1,[7,5,5],[0,0,0],1)],q());const [l,r]=partitionHardSphereObservables(s);assert.equal(l.volume,500);assert.equal(r.volume,500);assert.equal(l.groups[0].count,1);assert.equal(r.groups[0].count,1);const a=advance(s,3);assert.equal(a.flights.length,0)});
test('conditioned stored impulse response rejects materially inaccurate tiny velocity increments',()=>{
 for(const side of [-1,1]){const s=init([10,10,10],[p(0,[5+side*.25,5,5],[1000-side*1e-5,0,0],side,1e-4)],{m:1e4,x:5,v:1000,min:2,max:8});assert.throws(()=>advance(s,1e-6),/Unresolved partition velocity update/);}
});
test('sub-ULP partition and relative drift must not disappear on split continuation',()=>{
 const s=init([10,10,10],[],{x:1-2**-53,v:2**-54,m:1,min:.5,max:1});
 assert.throws(()=>advance(s,.5),/displacement/);const a=advance(s,2);assert.equal(a.events.length,1);assert.equal(a.state.partition.x,1);assert.equal(a.state.partition.v,-(2**-54));
 const b=init([10,10,10],[p(0,[4.75-2**-51,5,5],[2**-53,0,0],-1)],q());assert.throws(()=>advance(b,.5),/displacement/);
});
test('stop shares plane contact resource but independent outer wall may act simultaneously',()=>{
 let a=advance(init([10,10,10],[p(0,[1.25,3,3],[-1,0,0],-1)],q(5,1,2,2,6)),1);
 assert.equal(a.status,'complete');assert.equal(a.events.length,2);assert.equal(a.state.partition.v,-1);assert.equal(a.state.particles[0].v[0],1);assert.equal(a.boundaryMomentum[0],-2);assert.equal(a.momentumResidual[0],0);
 a=advance(init([10,10,10],[p(0,[5.25,3,3],[1,0,0],1)],q(5,1,2,2,6)),1.5);
 assert.equal(a.status,'ambiguous');assert.equal(a.elapsed,1);assert.equal(a.events.length,0);
});
test('same-chamber pair collision then plane does not reset intermolecular flight',()=>{
 const a=advance(init([10,10,10],[p(0,[1,5,5],[1,0,0],-1),p(1,[2,5,5],[0,0,0],-1)],q()),3.5);
 assert.equal(a.status,'complete');assert.equal(a.events.length,2);assert.equal(a.events[0].other,1);assert.equal(a.events[1].partitionSide,-1);assert.equal(a.flights.length,2);assert.equal(a.state.particles[1].flightKnown,true);assert.equal(a.state.particles[1].flightTime,3);
});
