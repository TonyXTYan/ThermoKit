import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateDryBuoyantParcel as sim} from '../js/dynamic-dry-buoyant-parcel.js';
import {dryAdiabaticParcel,dryAtmosphereState} from '../js/gravitational-thermodynamics.js';
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('exact neutral fixed state and zero-duration',()=>{
 const z=sim({initialHeight:100,duration:10,heatRelaxationRate:.2,dragRate:.3});assert.equal(z.status,'complete');assert.equal(z.final.displacement,0);assert.equal(z.final.velocity,0);assert.equal(z.final.rawHeatIn,0);assert.equal(z.final.dragLoss,0);assert.equal(z.final.energyChange,0);assert.equal(z.final.buoyantAcceleration,0);
 const x=sim({initialHeight:100,duration:0,initialTemperature:310});assert.equal(x.path.length,1);assert.equal(x.elapsed,0);assert.equal(x.final.parcelTemperature,310);
});
test('dry baseline and energy ledger, finite heat and drag',()=>{
 const c={initialHeight:100,initialTemperature:300,duration:10},z=sim(c);assert.equal(z.status,'complete');assert.ok(z.final.displacement>0);assert.equal(z.final.rawHeatIn,0);assert.equal(z.final.dragLoss,0);
 const a=dryAdiabaticParcel({},100,z.final.height,300);near(a.parcelTemperature,z.final.parcelTemperature,1e-14);assert.ok(Math.abs(z.final.rawBalanceResidual)<1e-6);
 const h=sim({...c,heatRelaxationRate:.1,dragRate:.2});assert.equal(h.status,'complete');assert.ok(h.final.rawHeatIn<0&&h.final.dragLoss>0&&h.final.parcelTemperature<z.final.parcelTemperature);assert.ok(h.final.grossHeatExchange>=Math.abs(h.final.rawHeatIn)*(1-1e-14));assert.ok(Math.abs(h.final.rawBalanceResidual)<1e-5);
});
test('stable and unstable dry lapse, with actual ambient pressure',()=>{
 for(const [lapse,pred] of [[0,-1],[.02,1]]){
  const atmosphere={layers:[{thickness:1000,lapseRate:lapse}]},c={atmosphere,initialHeight:100,initialVelocity:1,duration:4};const z=sim(c);
  assert.equal(z.status,'complete');assert.equal(Math.sign(z.final.velocity-1),pred);near(z.final.pressure,dryAtmosphereState(atmosphere,z.final.height).pressure,1e-14);assert.ok(z.path.every(x=>x.parcelTemperature>0&&x.pressure>0));
 }
});
test('domain and budget stop preserve verified prefix; no false full advance',()=>{
 const a=sim({initialHeight:0,initialVelocity:-10,duration:1,maxStep:.1});assert.equal(a.status,'stopped-domain-or-resolution');assert.equal(a.elapsed,0);assert.equal(a.path.length,1);
 const b=sim({initialHeight:100,initialTemperature:310,duration:10,maxStep:.1,maxSteps:1});assert.equal(b.status,'stopped-domain-or-resolution');assert.equal(b.acceptedSteps,1);assert.ok(b.elapsed>0&&b.elapsed<10);
 assert.throws(()=>sim({heatRelaxationRate:-1}));assert.throws(()=>sim({atmosphere:{layers:[{thickness:.1,lapseRate:0}]}}));
});
import {readFileSync} from 'node:fs';
test('72 independent direct-temperature physical trajectory references',()=>{
 let accepted=0;
 for(const ln of readFileSync(new URL('../oracle/dynamic-dry-parcel-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [a,e]=ln.split(';').map(x=>x.split(',').map(Number));
  const [surfaceTemperature,surfacePressure,molarMass,gravity,gamma,h1,L1,h2,L2,initialHeight,initialTemperature,initialVelocity,heatRelaxationRate,dragRate,duration]=a;
  const atmosphere={surfaceTemperature,surfacePressure,molarMass,gravity,gamma,layers:[{thickness:h1,lapseRate:L1},{thickness:h2,lapseRate:L2}]};
  const z=sim({atmosphere,initialHeight,initialTemperature,initialVelocity,heatRelaxationRate,dragRate,duration,relativeTolerance:1e-9,maxStep:.15});
  if(z.status!=='complete'){assert.ok(z.elapsed<duration);assert.equal(z.final.time,z.elapsed);continue}
  accepted++;const r=z.final;for(const [i,x] of [r.rawDisplacement,r.velocity,r.parcelTemperature,r.rawHeatIn,r.dragLoss,r.grossHeatExchange,r.pressure,r.parcelDensity].entries())near(x,e[i],2e-6);
  assert.ok(Math.abs(r.rawBalanceResidual)<=1e-4+1e-7*r.ledgerScale);
 }
 assert.ok(accepted>=70,`accepted ${accepted}`);
});
test('step refinement against fine reference on a smooth interior case',()=>{
 const c={initialHeight:100,initialTemperature:300,heatRelaxationRate:.2,dragRate:.2,duration:3,relativeTolerance:1e-4};
 const ref=sim({...c,maxStep:.005,relativeTolerance:1e-9}).final;let prev;
 for(const step of [.5,.25,.125]){
  const z=sim({...c,maxStep:step});assert.equal(z.status,'complete');
  const err=Math.hypot(z.final.rawDisplacement-ref.rawDisplacement,z.final.velocity-ref.velocity);
  if(prev!==undefined)assert.ok(prev/err>10&&prev/err<23,`ratio ${prev/err}`);prev=err;
 }
});
test('exact anchored boundary, sub-ULP outward motion must not advance',()=>{
 const atmosphere={layers:[{thickness:10000,lapseRate:0}]};
 for(const v of [1e-10,1e-9,1e-8]){
  const out=sim({atmosphere,initialHeight:10000,initialVelocity:v,duration:1e-6});assert.equal(out.status,'stopped-domain-or-resolution');assert.equal(out.elapsed,0);assert.equal(out.final.rawDisplacement,0);
  const down=sim({atmosphere,initialHeight:0,initialVelocity:-v,duration:1e-6});assert.equal(down.elapsed,0);
  const inside=sim({atmosphere,initialHeight:10000,initialVelocity:-v,duration:1e-6});assert.equal(inside.status,'complete');assert.ok(inside.final.rawDisplacement<0);
  const up=sim({atmosphere,initialHeight:0,initialVelocity:v,duration:1e-6});assert.equal(up.status,'complete');assert.ok(up.final.rawDisplacement>0);
 }
 const zero=sim({atmosphere,initialHeight:10000,initialVelocity:1e-10,duration:0});assert.equal(zero.status,'complete');assert.equal(zero.elapsed,0);
 // Exact top may not equal the rounded sum of supplied layer thicknesses.
 const L={layers:[{thickness:10000,lapseRate:0},{thickness:1+2**-52,lapseRate:0}]};
 const inside=sim({atmosphere:L,initialHeight:10001,initialVelocity:1e-10,duration:1e-6});assert.equal(inside.status,'complete');
 const M={layers:[{thickness:10000,lapseRate:0},{thickness:1.5-2**-52,lapseRate:0}]};
 assert.throws(()=>sim({atmosphere:M,initialHeight:10001.5,duration:0}));
});
