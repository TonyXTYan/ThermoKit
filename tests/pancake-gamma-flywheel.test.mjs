import test from 'node:test';
import assert from 'node:assert/strict';
import {pancakeGammaGeometry} from '../js/pancake-gamma.js';
import {simulatePancakeGammaFlywheel as run} from '../js/pancake-gamma-flywheel.js';
const near=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<=t*Math.max(1e-300,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('actual fixed geometry mapping, dead-center thermal stall and zero time',()=>{
 for(const q of [0,.5,-.5,1]){
  const r=run({initial:{phaseTurns:q,spin:0,temperature:1},duration:1,steps:32});
  assert.equal(r.status,'complete');assert.equal(r.final.phaseTurns,q);assert.equal(r.final.spin,0);assert.equal(r.final.gasTorque,0);assert.equal(r.ledger.loadWork,0);assert.equal(r.ledger.rawGasWork,0);
  const H=.5*r.initial.hotContactFraction,K=.5*r.initial.coldContactFraction,eq=(H*1.1+K)/(H+K);
  near(r.final.temperature,eq+(1-eq)*Math.exp(-(H+K)/2.5),1e-9);
  const y=run({initial:{phaseTurns:q,spin:0,temperature:1},hotTemperature:1,coldTemperature:1});
  assert.equal(y.status,'complete');assert.equal(y.final.temperature,1);assert.equal(y.ledger.entropyProduction,0);
 }
 const z=run({initial:{phaseTurns:.25,spin:.3,temperature:1},duration:0});assert.equal(z.status,'complete');assert.equal(z.fineSteps,0);assert.equal(z.points.length,1);
 const ref=pancakeGammaGeometry({angle:90}),v0=pancakeGammaGeometry({angle:0}).totalVolume;
 near(z.final.volume,ref.totalVolume/v0);near(z.final.volumeDerivative,2*Math.PI*ref.dTotalVolume/v0);near(z.final.hotContactFraction,ref.hotContactFraction);
});
test('insulated coupled rotor, gas adiabat and finite-panel energy convergence',()=>{
 const c={initial:{phaseTurns:.2,spin:.5,temperature:1},duration:2,hotConductance:0,coldConductance:0,friction:0,load:0};
 const a=run({...c,steps:8}),r=run({...c,steps:32}),z=run({...c,steps:128});for(const t of [a,r,z])assert.equal(t.status,'complete');
 near(z.final.temperature*(z.final.volume/z.initial.volume)**.4,z.initial.temperature,1e-10);
 assert.equal(z.ledger.entropyProduction,0);assert.equal(z.ledger.heatHot,0);assert.equal(z.ledger.heatCold,0);assert.equal(z.ledger.loadWork,0);
 assert.ok(Math.abs(z.ledger.rawTotalResidual)<1e-10);assert.ok(r.refinementIndicator<a.refinementIndicator/10&&z.refinementIndicator<r.refinementIndicator/10);
});
test('two-bath coupling and passive load, one-bath finite-time ledger',()=>{
 const r=run();assert.equal(r.status,'complete');assert.ok(r.final.phaseTurns>0&&r.final.spin<1&&r.ledger.loadWork>0&&r.ledger.frictionHeat>0&&r.ledger.entropyProduction>0);
 assert.ok(r.ledger.heatHot>0&&r.ledger.heatCold<0);assert.ok(Math.abs(r.ledger.rawTotalResidual)<1e-7);
 const q=run({hotConductance:0,coldTemperature:1,hotTemperature:1,initial:{phaseTurns:.15,spin:1,temperature:1},duration:2});
 assert.equal(q.status,'complete');assert.equal(q.ledger.heatHot,0);assert.ok(q.ledger.loadWork>=0&&q.ledger.entropyProduction>=0);
 near(q.ledger.deltaTotalEnergy,q.ledger.rawHeatCold-q.ledger.frictionHeat-q.ledger.loadWork,1e-7);
});
test('atomic phase/increment/refinement refusal and invalid normalized settings',()=>{
 for(const x of [{initial:{phaseTurns:-1e-20,spin:0,temperature:1},duration:1},{initial:{phaseTurns:1e-200,spin:1,temperature:1},duration:1},{initial:{phaseTurns:.2,spin:1e-100,temperature:1},duration:1},{duration:12,steps:1,inertia:.01,friction:.1,load:.1}]){
  const z=run(x);assert.equal(z.status,'domain-or-resolution');assert.equal(z.final,null);assert.equal(z.elapsed,0);
 }
 for(const x of [{inertia:0},{lead:181},{hotTemperature:.8,coldTemperature:1},{steps:257},{load:1e-20}])assert.throws(()=>run(x),RangeError);
});
import {readFileSync} from 'node:fs';
test('42 independent 80-digit direct geometry RK4 references',()=>{
 const rows=readFileSync(new URL('../oracle/pancake-gamma-flywheel-fixtures.txt',import.meta.url),'utf8').trim().split('\n');
 for(const row of rows){
  const p=row.split(',').map(Number),[phaseTurns,spin,temperature,lead,hotTemperature,coldTemperature,hotConductance,coldConductance,inertia,externalPressure,friction,load,duration,steps]=p;
  const r=run({initial:{phaseTurns,spin,temperature},lead,hotTemperature,coldTemperature,hotConductance,coldConductance,inertia,externalPressure,friction,load,duration,steps});assert.equal(r.status,'complete',row);
  const z=[r.final.phaseTurns,r.final.spin,r.final.temperature,r.ledger.rawHeatHot,r.ledger.rawHeatCold,r.ledger.rawGasWork,r.ledger.frictionHeat,r.ledger.loadWork,r.ledger.entropyProduction];
  z.forEach((v,i)=>assert.ok(Math.abs(v-p[14+i])<=1e-10*Math.max(1,Math.abs(v),Math.abs(p[14+i])),row));
 }
});
