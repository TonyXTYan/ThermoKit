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
 const z=prepare({...c,box:[.1,.1,.1],groups:[{count:0,m:4,r:50,kT:0,species:0},{count:1,m:1,r:.01,kT:0,species:0}]});assert.deepEqual(z.state.particles[0].v,[0,0,0]);assert.equal(z.drawBlocks,2);
});
test('COM convention, deterministic bounded refusal and invalid inputs',()=>{
 const a=prepare({...c,removeCOM:true}),b=prepare(c);near(a.after.energy,b.before.energy-a.driftEnergy);for(const v of a.after.momentum)near(v,0);assert.equal(a.nextSeed,b.nextSeed);
 const one=prepare({...c,groups:[{...c.groups[0],count:1}],removeCOM:true});assert.deepEqual(one.state.particles[0].v,[0,0,0]);assert.equal(one.after.energy,0);
 assert.throws(()=>prepare({...c,box:[1,1,1],groups:[{count:128,m:1,r:.4,kT:1,species:0}]}),/capacity/);
 assert.throws(()=>prepare({...c,box:[1,1,1],groups:[{count:2,m:1,r:.49,kT:1,species:0}],attemptsPerParticle:1}));
 assert.throws(()=>prepare({...c,groups:new Array(2)}));assert.throws(()=>prepare({...c,partition:{},aperture:[2,4,2,4]}));assert.throws(()=>prepare({...c,seed:0}));
});
test('observed seeded Maxwell moments and mass scaling (no IID guarantee)',()=>{
 let seed=1234567,mean=[0,0,0],cov=Array.from({length:3},()=>[0,0,0]);const n=1024;
 for(let i=0;i<n;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;if(seed===0)seed=1;
  const f={box:[2,2,2],groups:[{count:1,m:1,r:.05,kT:1,species:0}],seed};
  const a=prepare(f).state.particles[0].v,b=prepare({...f,groups:[{...f.groups[0],m:4}]}).state.particles[0].v;
  for(let j=0;j<3;j++){near(b[j],a[j]/2);mean[j]+=a[j]/n;for(let k=0;k<3;k++)cov[j][k]+=a[j]*a[k]/n;}
 }
 for(let i=0;i<3;i++){assert.ok(Math.abs(mean[i])<.1);for(let j=0;j<3;j++)assert.ok(Math.abs(cov[i][j]-(i===j?1:0))<.14);}
});
import {readFileSync} from 'node:fs';
test('independent stored-coordinate placement, seed and 100-digit Maxwell oracle',()=>{
 const parse=s=>s===''?[]:s.split(',').map(Number);
 for(const line of readFileSync(new URL('../oracle/molecular-3d-preparation-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [bs,cs,gs,out,X,V,Z]=line.split('|'),box=parse(bs),[seed,attemptsPerParticle,mode,com]=parse(cs),groups=gs.split(';').map(g=>{const [count,m,r,kT,species,side]=parse(g);return {count,m,r,kT,species,side}});
  const extra=mode===1?{partition:{x:box[0]*.5,min:box[0]*.25,max:box[0]*.75,m:10,v:0}}:mode===2?{aperture:[box[1]*.25,box[1]*.75,box[2]*.25,box[2]*.75]}:{};
  const c={box,groups,seed,attemptsPerParticle,removeCOM:!!com,...extra};
  if(out==='R'){assert.throws(()=>prepare(c));continue}
  const a=prepare(c),[next,tries,blocks]=parse(out);assert.equal(a.nextSeed,next);assert.equal(a.placementAttempts,tries);assert.equal(a.drawBlocks,blocks);assert.deepEqual(a.state.particles.flatMap(p=>p.x),parse(X));
  const v=parse(V),scale=Math.max(1e-8,...groups.map(g=>Math.sqrt(g.kT/g.m)));a.state.particles.flatMap(p=>p.v).forEach((x,i)=>assert.ok(Math.abs(x-v[i])<=2e-12*scale));
  const z=parse(Z),got=[...a.before.centerVelocity,...a.after.centerVelocity,a.before.energy,a.after.energy,a.driftEnergy];got.forEach((x,i)=>assert.ok(Math.abs(x-z[i])<=2e-12*Math.max(i<6?scale:Math.abs(z[i]),1e-8)));
 }
});
test('inactive same species is ignored for replay and zero population consumes no blocks',()=>{
 const inactive={count:0,species:0,m:4,r:50,kT:0},active={count:1,species:0,m:1,r:.01,kT:0};
 const c={box:[.1,.1,.1],seed:1};
 assert.deepEqual(prepare({...c,groups:[inactive,active]}),prepare({...c,groups:[active]}));
 const e=prepare({...c,groups:[inactive],removeCOM:true});assert.equal(e.nextSeed,1);assert.equal(e.drawBlocks,0);assert.equal(e.after.mass,0);
});
