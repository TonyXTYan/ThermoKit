import test from 'node:test';import assert from 'node:assert/strict';
import {prepareHardSphereGas3D as prepare} from '../js/molecular-3d-preparation.js';
import {advanceHardSpheres,advancePartitionHardSpheres,advanceEffusionHardSpheres,hardSphereObservables} from '../js/molecular-hard-spheres.js';
import {thermalWallUniforms} from '../js/molecular-thermal-wall.js';
const c={box:[8,9,10],groups:[{count:12,m:1,r:.1,kT:1,species:0},{count:6,m:4,r:.2,kT:2,species:1}],seed:74523};
const near=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<=t*Math.max(Math.abs(a),Math.abs(b),1),`${a} != ${b}`);
test('reproducible exact seed blocks, geometry, ids and actual advance',()=>{
 const a=prepare(c),b=prepare(c);assert.deepEqual(a,b);assert.equal(a.state.particles.length,18);assert.equal(a.drawBlocks,a.placementAttempts+18);
 let rng=c.seed;for(let i=0;i<a.drawBlocks;i++)rng=thermalWallUniforms(rng).nextSeed;assert.equal(a.nextSeed,rng);
 for(const [i,p] of a.state.particles.entries()){assert.equal(p.id,i);assert.equal(p.flightKnown,false);for(let k=0;k<3;k++)assert.ok(p.x[k]>p.r&&p.x[k]<c.box[k]-p.r);for(const q of a.state.particles.slice(0,i))assert.ok(Math.hypot(...p.x.map((x,k)=>x-q.x[k]))>p.r+q.r)}
 const step=advanceHardSpheres(a.state,.001);assert.equal(step.status,'complete');assert.equal(step.state.particles.length,18);near(step.energyChange,0);assert.ok(hardSphereObservables(a.state).length>0);
});
test('actual partition and aperture initializers, zero groups and cold seed consumption',()=>{
 const partition={x:4,min:2,max:6,m:10,v:0},g=[{...c.groups[0],side:-1},{...c.groups[1],side:1}];
 const a=prepare({...c,groups:g,partition});assert.ok(a.state.particles.every(p=>p.side<0?p.x[0]+p.r<4:p.x[0]-p.r>4));assert.equal(advancePartitionHardSpheres(a.state,.001).status,'complete');
 const e=prepare({...c,aperture:[2,4,2,4]});assert.equal(advanceEffusionHardSpheres(e.state,.001).status,'complete');
 const z=prepare({...c,box:[.1,.1,.1],groups:[{count:0,m:1,r:50,kT:0,species:4},{count:1,m:1,r:.01,kT:0,species:0}]});assert.deepEqual(z.state.particles[0].v,[0,0,0]);assert.equal(z.drawBlocks,2);
});
test('COM convention, deterministic bounded refusal and invalid inputs',()=>{
 const a=prepare({...c,removeCOM:true}),b=prepare(c);near(a.after.energy,b.before.energy-a.driftEnergy);for(const v of a.after.momentum)near(v,0);assert.equal(a.nextSeed,b.nextSeed);
 const one=prepare({...c,groups:[{...c.groups[0],count:1}],removeCOM:true});assert.deepEqual(one.state.particles[0].v,[0,0,0]);assert.equal(one.after.energy,0);
 assert.throws(()=>prepare({...c,box:[1,1,1],groups:[{count:128,m:1,r:.4,kT:1,species:0}]}),/capacity/);
 assert.throws(()=>prepare({...c,box:[1,1,1],groups:[{count:2,m:1,r:.49,kT:1,species:0}],attemptsPerParticle:1}));
 assert.throws(()=>prepare({...c,groups:new Array(2)}));assert.throws(()=>prepare({...c,partition:{},aperture:[2,4,2,4]}));assert.throws(()=>prepare({...c,seed:0}));
});
