import test from 'node:test';
import assert from 'node:assert/strict';
import {initializePartitionHardSpheres,advancePartitionHardSpheres} from '../js/molecular-hard-spheres.js';
import {partitionDragKick as kick,advanceDragPartition as advance,partitionDragRefinement as refine,thermalPartitionEncounter as thermal,seededThermalPartitionEncounter as seeded} from '../js/molecular-partition-thermal-drag.js';
const close=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<=t*Math.max(Math.abs(a),Math.abs(b),1e-100),`${a} != ${b}`);
const empty=()=>initializePartitionHardSpheres([10,10,10],[],{x:5,v:1,m:2,min:2,max:8});
test('exact drag kick and underresolved guard',()=>{let a=kick({velocity:-2,m:3,exposure:.5});close(a.velocity,-2*Math.exp(-.5));close(a.externalMomentum,3*(a.velocity+2));close(a.dissipatedEnergy,6*(1-Math.exp(-1)));assert.equal(kick({velocity:1,m:1,exposure:0}).velocity,1);assert.throws(()=>kick({velocity:1,m:1,exposure:1e-20}));});
test('empty partition exact exponential speed and split displacement refinement',()=>{let a=empty(),r=refine(a,1,{drag:.7,panels:16});close(r.fine.state.partition.v,Math.exp(-.7));close(r.fine.dragDissipatedEnergy,1-Math.exp(-1.4));close(r.fine.dragMomentum,2*(Math.exp(-.7)-1));let exact=5+-Math.expm1(-.7)/.7;assert.ok(Math.abs(r.fine.state.partition.x-exact)<Math.abs(r.coarse.state.partition.x-exact)/3.9);assert.ok(Math.abs(r.fine.energyResidual)<1e-13);assert.equal(a.partition.x,5);});
test('zero drag actual parent and finite collision ledger',()=>{let s=initializePartitionHardSpheres([10,10,10],[{id:1,species:0,x:[3,5,5],side:-1,v:[2,0,0],m:1,r:.25}],{x:5,v:0,m:2,min:2,max:8});let a=advance(s,1,{drag:0}),b=advancePartitionHardSpheres(s,1);assert.deepEqual(a.state,b.state);assert.deepEqual(a.events,b.events);let c=advance(s,1,{drag:.2,panels:16});assert.ok(c.events.some(x=>x.partitionSide===-1));assert.ok(c.dragDissipatedEnergy>0&&Math.abs(c.energyResidual)<1e-10&&Math.abs(c.momentumResidual[0])<1e-10);assert.equal(s.partition.v,0);});
test('finite mass normal elastic/diffuse mirror and supplied variate',()=>{const s={m:1,partitionMass:2,velocity:[2,.4,-.3],partitionVelocity:0,side:-1,kT:1,uniforms:[0,.5]};let e=thermal({...s,accommodation:0});close(e.velocity[0],-2/3);close(e.partitionVelocity,4/3);assert.equal(e.heatIn,0);let a=thermal(s);close(a.outgoingRelative,-Math.sqrt(3*Math.log(2)));assert.ok(a.heatResolved&&Math.abs(a.momentumResidual)<1e-12);assert.equal(a.velocity[1],.4);assert.equal(a.velocity[2],-.3);let b=thermal({...s,velocity:[-2,.4,-.3],side:1});close(b.velocity[0],-a.velocity[0]);close(b.partitionVelocity,-a.partitionVelocity);close(b.heatIn,a.heatIn);assert.deepEqual(seeded(s,42),seeded(s,42));});
test('reject unresolved transfer or wrong side; atomic ambiguous split',()=>{assert.throws(()=>thermal({m:1e-4,partitionMass:1e4,velocity:[1000+1e-5,0,0],partitionVelocity:1000,side:-1,kT:1,accommodation:0,uniforms:[0,.5]}));assert.throws(()=>thermal({m:1,partitionMass:1,velocity:[1,0,0],partitionVelocity:0,side:1,kT:1,uniforms:[0,.5]}));const s=initializePartitionHardSpheres([10,10,10],[{id:1,species:0,x:[4.75,4,5],side:-1,v:[1,0,0],m:1,r:.25},{id:2,species:0,x:[5.25,6,5],side:1,v:[-1,0,0],m:1,r:.25}],{x:5,v:0,m:2,min:2,max:8});assert.throws(()=>advance(s,.1,{drag:1}));assert.equal(s.t,0);assert.equal(s.partition.v,0);});
test('elastic conservation at encounter scale, not lab kinetic scale',()=>{
 const s={m:1.66516329419206,partitionMass:.09147728648218584,velocity:[1892.4410756811337,.25,-.5],partitionVelocity:1892.4411478406437,side:1,kT:9.815933307662605e-39,accommodation:0,uniforms:[.5,.20815732216181218]};
 assert.throws(()=>thermal(s),/encounter-scale/);
 assert.throws(()=>thermal({...s,velocity:s.velocity.map(x=>-x),partitionVelocity:-s.partitionVelocity,side:-1}),/encounter-scale/);
});
test('independent high-precision kick and normal encounter fixtures',async()=>{
 const {readFileSync}=await import('node:fs');
 let rows=k=>readFileSync(new URL('../oracle/molecular-partition-thermal-drag-'+k+'.txt',import.meta.url),'utf8').trim().split('\n').map(l=>l.split(' ').map(Number));
 for(const [velocity,m,exposure,v,P,D] of rows('kicks')){let a=kick({velocity,m,exposure});close(a.velocity,v,3e-11);close(a.externalMomentum,P,3e-11);close(a.dissipatedEnergy,D,3e-11);}
 for(const [m,partitionMass,v,partitionVelocity,side,kT,accommodation,u,w,v2,q2,r,mu,J,Jq,Q] of rows('encounters')){let a=thermal({m,partitionMass,velocity:[v,0,0],partitionVelocity,side,kT,accommodation,uniforms:[u,w]});for(const [x,y] of [[a.velocity[0],v2],[a.partitionVelocity,q2],[a.outgoingRelative,r],[a.reducedMass,mu],[a.gasImpulse,J],[a.partitionImpulse,Jq]])close(x,y,3e-11);if(a.heatIn!==null)close(a.heatIn,Q,3e-8);}
});
test('independent single-collision split reference',async()=>{
 const {readFileSync}=await import('node:fs');let accepted=0;
 for(const line of readFileSync(new URL('../oracle/molecular-partition-thermal-drag-splits.txt',import.meta.url),'utf8').trim().split('\n')){
  const [dt,drag,panels,side,p,v,q,w,m,M,r,p2,v2,q2,w2,D,J,n]=line.split(' ').map(Number);
  const s=initializePartitionHardSpheres([20,20,20],[{id:1,species:0,m,r,x:[p,10,10],v:[v,0,0],side}],{x:q,v:w,m:M,min:4,max:16});
  let a;try{a=advance(s,dt,{drag,panels});}catch(e){assert.match(e.message,/split clock|handoff|Incomplete ballistic|Unresolved|Unrepresentable/);continue}
  accepted++;for(const [x,y] of [[a.state.particles[0].x[0],p2],[a.state.particles[0].v[0],v2],[a.state.partition.x,q2],[a.state.partition.v,w2],[a.dragDissipatedEnergy,D],[a.dragMomentum,J]])close(x,y,3e-9);assert.equal(a.events.length,n);
 }
 assert.ok(accepted>=65,`accepted ${accepted}`);
});
test('raw versus authoritative split wall cancellation, zero branch retains parent',()=>{
 const s=initializePartitionHardSpheres([10,10,10],[{id:1,species:0,x:[1,3,5],v:[-1,0,0],m:1,r:.25,side:-1},{id:2,species:0,x:[9,7,5],v:[1,0,0],m:1,r:.25,side:1}],{x:5,v:0,m:2,min:2,max:8});
 const a=advance(s,1,{drag:1,panels:4});assert.equal(a.boundaryMomentum[0],0);assert.equal(a.authoritativeBoundaryMomentum[0],null);assert.equal(a.authoritativeBoundaryMomentum[1],0);assert.equal(a.dragMomentum,0);
 const z=advance(s,1,{drag:0});assert.equal(Object.hasOwn(z,'authoritativeBoundaryMomentum'),false);assert.deepEqual(z.boundaryMomentum,advancePartitionHardSpheres(s,1).boundaryMomentum);
});
test('deterministic relative flux ensemble, not an equilibrium trajectory',async()=>{
 const {thermalWallUniforms}=await import('../js/molecular-thermal-wall.js');let seed=8123,N=8192,s=0,s2=0,q=0,q2=0;
 for(let i=0;i<N;i++){let d=thermalWallUniforms(seed);let rel=Math.sqrt(-2*Math.log(d.uniforms[1])/1.2);let a=seeded({m:2,partitionMass:3,velocity:[.6*rel,0,0],partitionVelocity:-.4*rel,side:-1,kT:1},d.nextSeed);seed=a.nextSeed;assert.notEqual(a.heatIn,null);let e=.6*a.outgoingRelative*a.outgoingRelative;s+=e;s2+=e*e;q+=a.heatIn;q2+=a.heatIn*a.heatIn;}
 const se=(x,x2)=>Math.sqrt((x2-x*x/N)/(N-1)/N);assert.ok(Math.abs(s/N-1)<5*se(s,s2));assert.ok(Math.abs(q/N)<5*se(q,q2));
});
