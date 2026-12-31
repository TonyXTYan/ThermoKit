import test from 'node:test';import assert from 'node:assert/strict';
import {initializeHardSpheres as init,advanceHardSpheres as advance,hardSphereObservables as observe} from '../js/molecular-hard-spheres.js';
const p=(id,x,v,m=1,r=.5)=>({id,x,v,m,r,species:id%2});
test('3D exact head-on exchange and flight censoring',()=>{let s=init([10,10,10],[p(0,[2,5,5],[1,0,0]),p(1,[5,5,5],[0,0,0])]);let a=advance(s,3);assert.equal(a.status,'complete');assert.deepEqual(a.state.particles.map(p=>p.v),[[0,0,0],[1,0,0]]);assert.equal(a.events[0].time,2);assert.equal(a.flights[0].complete,false);assert.equal(a.flights[0].length,2);assert.equal(a.energyChange,0);assert.deepEqual(a.momentumResidual,[0,0,0]);assert.equal(observe(a.state)[1].kTInertial,1/3)});
test('six wall impulse and endpoint convention',()=>{for(let k=0;k<3;k++)for(let s of [-1,1]){const v=[0,0,0];v[k]=s;const a=advance(init([10,10,10],[p(0,[5,5,5],v)]),4.5);assert.equal(a.events.length,1);assert.equal(a.state.particles[0].v[k],-s);assert.equal(a.wallImpulse[2*k+(s>0?1:0)],2);assert.deepEqual(a.momentumResidual,[0,0,0])}});
test('shared dormant touching constraints fail closed',()=>{let a=advance(init([10,10,10],[p(0,[1,5,5],[1,0,0]),p(1,[3,5,5],[0,0,0]),p(2,[4,5,5],[0,0,0])]),2);assert.equal(a.status,'ambiguous');assert.equal(a.elapsed,1);assert.equal(a.events.length,0)});
test('nonaxial tangent ambiguity and sparse input reject',()=>{assert.throws(()=>advance(init([10,10,10],[p(0,[2,4,5],[1,0,0]),p(1,[5,5,5],[0,0,0])]),4),/grazing/);assert.throws(()=>init([10,10,10],[p(0,[2,2,2],new Array(3))]));});
import fs from 'node:fs';
test('independent rational three-axis wall schedules',()=>{
 const rows=fs.readFileSync(new URL('../oracle/hard-sphere-walls.txt',import.meta.url),'utf8').trim().split('\n').map(s=>s.split(' ').map(Number));
 for(const row of rows){const [,a,b,c,r,m,x,y,z,vx,vy,vz,dt,...ref]=row;const a0=advance(init([a,b,c],[p(0,[x,y,z],[vx,vy,vz],m,r)]),dt);assert.equal(a0.status,'complete',row.join(' '));const got=[...a0.state.particles[0].x,...a0.state.particles[0].v,...a0.wallImpulse];for(let i=0;i<got.length;i++)assert.ok(Math.abs(got[i]-ref[i])<1e-10,row.join(' ')+' field '+i+' '+got[i]+' '+ref[i])}
});
test('adjacent endpoints, positive tiny gap, exact initial tangent',()=>{
 let s=init([1,1,1],[p(0,[.25,.5,.5],[.5,0,0],1,.125)]);
 for(const dt of [1.25-Number.EPSILON,1.25-8*Number.EPSILON])assert.equal(advance(s,dt).events.length,0);
 assert.equal(advance(s,1.25).events.length,1);
 s=init([4,4,4],[p(0,[.5,2,2],[.5,0,0],1,.125),p(1,[1.25,2,2],[0,0,0],1,.125)]);
 for(const dt of [1-Number.EPSILON,1-8*Number.EPSILON])assert.equal(advance(s,dt).events.length,0);
 assert.equal(advance(s,1).events.length,1);
 s=init([100,100,100],[p(0,[.5,2,2],[.0001,0,0],1,.125),p(1,[.75+1e-12,2,2],[0,0,0],1,.125)]);
 assert.equal(advance(s,1e-9).events.length,0);
 assert.throws(()=>init([100,100,100],[p(0,[.5,2,2],[.0001,0,0],1,.125),p(1,[.75-1e-12,2,2],[0,0,0],1,.125)]));
 s=init([20,20,20],[p(0,[5+3/16,5+14/16,5+18/16],[14,-3,0],1,23/32),p(1,[5,5,5],[0,0,0],1,23/32)]);
 assert.equal(advance(s,.01).events.length,0);
});
test('signed boundary and species momentum retain representable tiny terms',()=>{
 const a={...p(0,[.125,2,2],[-1e4,0,0],1e4,.125),species:0},b={...p(1,[.125,3,2],[-1e-9,0,0],1e-4,.125),species:0},c={...p(2,[99.875,4,2],[1e4,0,0],1e4,.125),species:0};
 for(const ps of [[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]]){const s=init([100,100,100],ps);assert.equal(observe(s)[0].momentum[0],b.m*b.v[0]);const r=advance(s,1e-5);assert.equal(r.boundaryMomentum[0],-2*b.m*b.v[0]);assert.equal(r.momentumResidual[0],0)}
});

test('nonrepresentable clock and out-of-range returned state refuse',()=>{const s=init([10,10,10],[p(0,[5,5,5],[0,0,0])]);s.t=1e8;s.particles[0].flightTime=1e8;assert.throws(()=>advance(s,1));s.t=1e7;s.particles[0].flightTime=1e7;assert.throws(()=>advance(s,1e-12));assert.equal(advance(s,0).elapsed,0)});
import {hardSphereFlightSummary} from '../js/molecular-hard-spheres.js';
test('completed flight averages do not include censored paths',()=>{let a=advance(init([10,10,10],[p(0,[2,5,5],[1,0,0]),{...p(1,[5,5,5],[0,0,0]),species:0}]),15);let g=hardSphereFlightSummary(a.state,a.flights)[0];assert.equal(g.leftCensored,2);assert.equal(g.complete,2);assert.equal(g.rightCensored,2);assert.ok(g.meanFreePath>0);assert.equal(g.doubleCensored,0)});
test('interior point rounded to outward wall or approaching pair cannot resume falsely',()=>{
 const s=init([1,1,1],[p(0,[.875-2**-53,.5,.5],[2**-54,0,0],1,.125)]);
 assert.throws(()=>advance(s,1.25),/outward wall endpoint/);
 const a=p(0,[.75-2**-53,1,1],[2**-54,0,0],1,.125),b=p(1,[1,1,1],[0,0,0],1,.125),c=p(2,[.625,.25,1.75],[1,0,0],1,.125);
 assert.throws(()=>advance(init([2,2,2],[a,b]),1.25),/pair endpoint/);assert.throws(()=>advance(init([2,2,2],[a,b,c]),1.5),/pair handoff/);
});
test('independent rational normal/mass 3D oblique pair exchange',()=>{const rows=fs.readFileSync(new URL('../oracle/hard-sphere-pairs.txt',import.meta.url),'utf8').trim().split('\n').map(s=>s.split(' ').map(Number));for(const a of rows){const [ma,mb,r]=a,s=init([20,20,20],[p(0,a.slice(3,6),a.slice(9,12),ma,r),p(1,a.slice(6,9),a.slice(12,15),mb,r)]),out=advance(s,a[15]);assert.equal(out.status,'complete');assert.equal(out.events.length,1);assert.ok(Math.abs(out.events[0].time-a[16])<1e-12);assert.ok([...out.state.particles[0].v,...out.state.particles[1].v].every((x,i)=>Math.abs(x-a[17+i])<1e-12));assert.ok(Math.abs(out.energyChange)<1e-10)}});
test('supplied reproducible Maxwell ensemble: measured finite-window pressure and speed scale',()=>{
 let seed=20261231;const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return ((seed>>>0)+0.5)/2**32};
 const normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const N=512,L=2,r=0.0001,dt=10,m=1;let squared=0,pressure=0,expected=0,envelope=0;
 for(let i=0;i<N;i++){const v=[normal(),normal(),normal()],x=[rand(),rand(),rand()].map(u=>r+(L-2*r)*u);const a=advance(init([L,L,L],[p(i,x,v,m,r)]),dt);assert.equal(a.status,'complete');squared+=v.reduce((s,c)=>s+c*c,0);for(let k=0;k<3;k++){let ref=m*v[k]*v[k]/((L-2*r)*L*L);let bound=2*m*Math.abs(v[k])/(L*L*dt);for(let w=0;w<2;w++){const p=a.wallPressure[2*k+w];assert.ok(Math.abs(p-ref)<=bound+1e-10);pressure+=p;expected+=ref;envelope+=bound}}}
 assert.ok(Math.abs(squared/(3*N)-1)<0.12);
 assert.ok(Math.abs(pressure-expected)<=envelope+1e-9);
 assert.ok(Math.abs(pressure/(6*N)-1/(L**3))<0.025);
});

test('tiny unsupported velocity components refuse rather than miss exact touching impulse',()=>{
 for(const tiny of [Number.MIN_VALUE,2**-1022,1e-101])for(const tang of [0,1])assert.throws(()=>init([1,1,1],[p(0,[.25,.5,.5],[tiny,tang,0],1e4,.125),p(1,[.5,.5,.5],[0,0,0],1e4,.125)]));
 const s=init([1,1,1],[p(0,[.25,.5,.5],[1e-100,0,0],1e4,.125),p(1,[.5,.5,.5],[0,0,0],1e4,.125)]);const a=advance(s,1);assert.equal(a.events.length,1);assert.deepEqual(a.state.particles[0].v,[0,0,0]);assert.deepEqual(a.state.particles[1].v,[1e-100,0,0]);
});
