import test from 'node:test';import assert from 'node:assert/strict';
import {virtualBirdAngularDefaults as defaults,virtualBirdAngularMechanics as motion,virtualBirdAngularInitial as initial,virtualBirdAngularStep as step,virtualBirdAngularTrace as trace} from '../js/virtual-bird-angular-cycle.js';
const near=(a,b,t=1e-11)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('discrete gradient conservative/damped/stall mechanics',()=>{
 const c={...defaults,mechanicalDamping:0,loadDamping:0,angle:.5,angularVelocity:.4,fluidFraction:.2,time:.02};
 const z=motion(c);near(z.deltaKinetic+z.deltaPotential,0);near(z.displacement,c.time*(z.angularVelocity+c.angularVelocity)/2);assert.ok(z.iterations<48);
 const d=motion({...c,mechanicalDamping:.1,loadDamping:.03});assert.ok(d.dampingOut>0&&d.workOut>0);near(d.deltaKinetic+d.deltaPotential+d.dampingOut+d.workOut,0);
 const stall=motion({...c,angle:0,angularVelocity:0,fluidFraction:1});assert.equal(stall.angle,0);assert.equal(stall.angularVelocity,0);assert.equal(stall.dampingOut,0);
});
test('tip releases paid potential, return reset does not change speed',()=>{
 const c={...defaults,relativeHumidity:1,driveRate:0},s=initial(c,{angle:1.09,angularVelocity:1,fluidFraction:.7,wet:0});
 const a=step(c,s,.02);assert.equal(a.events[0].kind,'tip');assert.equal(a.state.phase,'returning');assert.equal(a.state.fluidFraction,0);assert.ok(a.ledger.tipDissipationOut>0);near(a.ledger.energyResidual,0);
 const r=initial(c,{angle:.21,angularVelocity:-1,phase:'returning',wet:0});const b=step(c,r,.02);assert.equal(b.events[0].kind,'reset');assert.equal(b.state.phase,'upright');assert.equal(b.events[0].released,0);assert.equal(b.state.angularVelocity,b.mechanics.angularVelocity);assert.equal(b.state.angle,b.mechanics.angle);near(b.ledger.energyResidual,0);
});
test('saturated equilibrium no drive, explicit paid redistribution, zero time',()=>{
 const c={...defaults,relativeHumidity:1},s=initial(c,{angle:0,wet:1});const a=step(c,s,.02);assert.equal(a.state.fluidFraction,0);assert.equal(a.state.angularVelocity,0);assert.equal(a.ledger.storedDriveWork,0);assert.equal(a.ledger.evaporationOut,0);
 const d=step(defaults,initial(defaults,{head:.8,body:1.1}),.02);assert.ok(d.ledger.storedDriveWork>0);near(d.ledger.storedDriveWork,d.ledger.redistributionEnergyChange);near(d.ledger.energyResidual,0);
 const z=step(defaults,d.state,0);assert.deepEqual(z.state,d.state);assert.equal(z.ledger.energyResidual,0);
});
test('observed repeated tips, finite wet inventory, no free reset and event refinement',()=>{
 const z=trace(defaults,initial(defaults),{step:.02,steps:4096});
 assert.ok(z.tipIntervals.length>=2);assert.equal(z.final.wet,0);near(z.totals.inventoryResidual,0);near(z.totals.energyResidual,0);near(z.totals.rawEndpointEnergyResidual,0);near(z.totals.summedStepEnergyResidual,0);
 assert.ok(z.totals.storedDriveWork>0&&z.totals.tipDissipationOut>0&&z.totals.workOut>0);
 assert.ok(z.events.filter(e=>e.kind==='reset').every(e=>e.released===0));
 const a=trace(defaults,initial(defaults),{step:.02,steps:1000}),b=trace(defaults,initial(defaults),{step:.01,steps:2000}),c=trace(defaults,initial(defaults),{step:.005,steps:4000});
 const [ta,tb,tc]=[a,b,c].map(z=>z.events.find(e=>e.kind==='tip').time);assert.ok(Math.abs(tb-tc)<Math.abs(ta-tb));assert.ok(Math.abs(tb-tc)<.03);near(a.totals.energyResidual,0);near(b.totals.energyResidual,0);near(c.totals.energyResidual,0);
});
test('tiny nonzero resolution refuses, exact stall and parent inventory refusal flag',()=>{
 for(const [angle,angularVelocity] of [[Number.MIN_VALUE,0],[0,Number.MIN_VALUE],[1e-300,0],[0,1e-300]])assert.throws(()=>motion({...defaults,angle,angularVelocity,fluidFraction:0,time:.02}),/resolution|resolved/);
 const zero=motion({...defaults,angle:0,angularVelocity:0,fluidFraction:0,time:.02});assert.equal(zero.energy,0);assert.equal(zero.torque,0);
 const ok=motion({...defaults,angle:2e-80,angularVelocity:2e-80,fluidFraction:0,time:.02});assert.ok(ok.energy>0&&ok.kinetic>0);
 const c={...defaults,evaporationRate:1e-20},z=trace(c,initial(c,{wet:1}),{step:.02,steps:1});assert.equal(z.totals.inventoryUnderResolved,true);assert.equal(z.final.wet,1);
});
import {readFileSync} from 'node:fs';
test('independent 220-digit implicit mechanics and actual coupled hybrid fixtures',()=>{
 const parse=s=>s.split(',').map(Number);let accepted=0;
 for(const line of readFileSync(new URL('../oracle/virtual-bird-angular-mechanics.txt',import.meta.url),'utf8').trim().split('\n')){
  const [data,ref]=line.split('|'),[gravity,shift,inertia,mechanicalDamping,loadDamping,angle,angularVelocity,fluidFraction,time]=parse(data),v=parse(ref);
  let z;try{z=motion({gravity,shift,inertia,mechanicalDamping,loadDamping,angle,angularVelocity,fluidFraction,time})}catch(e){assert.match(String(e),/unresolved|domain/);continue}accepted++;
  const got=[z.angle,z.angularVelocity,z.displacement,z.torque,z.potential,z.kinetic,z.deltaKinetic,z.deltaPotential,z.dampingOut,z.workOut];
  got.forEach((x,i)=>assert.ok(Math.abs(x-v[i])<=5e-7*Math.max(Math.abs(x),Math.abs(v[i]),1e-300),`${i}: ${x}, ${v[i]}`));
 }
 assert.ok(accepted>=85);
 for(const line of readFileSync(new URL('../oracle/virtual-bird-angular-hybrid.txt',import.meta.url),'utf8').trim().split('\n')){
  const [data,ref]=line.split('|'),[head,body,wet,angle,angularVelocity,fluidFraction,dt,relativeHumidity,phase]=parse(data),v=parse(ref);
  const c={...defaults,relativeHumidity},z=step(c,initial(c,{head,body,wet,angle,angularVelocity,fluidFraction,phase:phase?'returning':'upright'}),dt),s=z.state,l=z.ledger;
  const got=[s.head,s.body,s.wet,s.angle,s.angularVelocity,s.fluidFraction,s.phase==='returning'?1:0,z.events.length?(z.events[0].kind==='tip'?1:2):0,l.ambientHeatHead,l.ambientHeatBody,l.evaporationOut,l.storedDriveWork,l.redistributionEnergyChange,l.angularDampingOut,l.workOut,l.tipDissipationOut];
  got.forEach((x,i)=>assert.ok(Math.abs(x-v[i])<=2e-7*Math.max(Math.abs(x),Math.abs(v[i]),1e-8),`${i}: ${x}, ${v[i]}`));near(l.energyResidual,0);
 }
});
test('fixed-fluid mechanics converges against independent continuous ODE',()=>{
 for(const line of readFileSync(new URL('../oracle/virtual-bird-angular-ode.txt',import.meta.url),'utf8').trim().split('\n')){
  const [data,ref]=line.split('|'),[gravity,shift,inertia,mechanicalDamping,loadDamping,a,w,fluidFraction,duration]=data.split(',').map(Number),v=ref.split(',').map(Number);
  const run=time=>{let angle=a,angularVelocity=w,D=0,W=0;for(let i=0;i<Math.round(duration/time);i++){const q=motion({gravity,shift,inertia,mechanicalDamping,loadDamping,angle,angularVelocity,fluidFraction,time});angle=q.angle;angularVelocity=q.angularVelocity;D+=q.dampingOut;W+=q.workOut}return Math.hypot(angle-v[0],angularVelocity-v[1],D-v[2],W-v[3]);};
  const lo=run(.02),hi=run(.01);assert.ok(hi<.3*lo&&hi<1e-5,`${lo}, ${hi}`);
 }
});
