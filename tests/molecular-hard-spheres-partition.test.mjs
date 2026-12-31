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
