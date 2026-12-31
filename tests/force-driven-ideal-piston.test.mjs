import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateForceDrivenIdealPiston as run} from '../js/force-driven-ideal-piston.js';
const near=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<=t*Math.max(1e-300,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('exact equilibrium, disabled duration and model domain',()=>{
 const z=run();assert.equal(z.status,'complete');assert.deepEqual([z.final.volume,z.final.velocity,z.final.temperature],[1,0,1]);assert.equal(z.ledger.rawTotalResidual,0);assert.equal(z.entropyProduction,0);assert.equal(z.refinementIndicator,0);
 const q=run({duration:0,initial:{volume:.8,velocity:.2,temperature:1.2}});assert.equal(q.status,'complete');assert.equal(q.fineSteps,0);assert.equal(q.points.length,1);assert.equal(q.final.time,0);
 for(const cfg of [{inertia:0},{steps:0},{initial:{volume:.1}},{damping:1e-20}])assert.throws(()=>run(cfg),RangeError);
});
test('insulated reversible gas, force-driven work and finite-step convergence',()=>{
 const c={initial:{volume:.8,temperature:1.2,velocity:.2},damping:0,heatConductance:0,duration:1};
 const a=run({...c,steps:16}),b=run({...c,steps:32}),z=run({...c,steps:64});for(const q of [a,b,z])assert.equal(q.status,'complete');
 near(z.final.temperature,z.initial.temperature*(z.initial.volume/z.final.volume)**(2/3),1e-12);
 assert.equal(z.ledger.heatIntoGas,0);assert.equal(z.ledger.dampingEnergyToBath,0);assert.equal(z.entropyProduction,0);assert.ok(z.ledger.workByGas>0);
 assert.ok(Math.abs(z.ledger.rawGasResidual)<1e-12);assert.ok(Math.abs(z.ledger.rawTotalResidual)<1e-5);
 assert.ok(b.refinementIndicator<a.refinementIndicator/3&&z.refinementIndicator<b.refinementIndicator/3);
 assert.equal(z.points.length,129);assert.equal(z.final.time,1);
});
test('heat into gas and damping into bath, shared analytic substeps',()=>{
 const z=run({initial:{volume:1,temperature:1.2,velocity:0},duration:1});
 assert.equal(z.status,'complete');assert.ok(z.final.volume>1&&z.final.temperature<1.2);assert.ok(z.ledger.heatIntoGas<0&&z.ledger.workByGas>0&&z.ledger.dampingEnergyToBath>0&&z.entropyProduction>0);
 near(z.ledger.deltaGasEnergy,z.ledger.heatIntoGas-z.ledger.workByGas,1e-10);
 assert.ok(Math.abs(z.ledger.rawTotalResidual)<1e-5);
 const q=run({externalPressure:1,initial:{volume:1,velocity:0,temperature:1},ambientTemperature:1.5,damping:0,duration:.5});
 assert.equal(q.status,'complete');assert.ok(q.ledger.heatIntoGas>0&&q.final.temperature>1&&q.entropyProduction>0);
});
test('atomic refusal: drift beyond bound, underresolved motion and large panel error',()=>{
 for(const c of [{initial:{volume:4,velocity:.001,temperature:.25},inertia:.25,externalPressure:4,spring:4,heatConductance:0,damping:0,duration:.001,steps:1},{initial:{volume:4,velocity:.1,temperature:1},duration:.1},{initial:{volume:1,velocity:1e-100,temperature:1},duration:1},{duration:5,steps:1,initial:{volume:.8,temperature:1.2,velocity:.2}}]){
  const z=run(c);assert.equal(z.status,'domain-or-resolution');assert.equal(z.final,null);assert.equal(z.elapsed,0);
 }
});

import {readFileSync} from 'node:fs';
test('52 independent 100-digit split references',()=>{
 const rows=readFileSync(new URL('../oracle/force-driven-ideal-piston-fixtures.txt',import.meta.url),'utf8').trim().split('\n');
 for(const row of rows){
  const p=row.split(',').map(Number),[volume,velocity,temperature,inertia,externalPressure,spring,damping,heatConductance,ambientTemperature,duration,steps]=p;
  const r=run({initial:{volume,velocity,temperature},inertia,externalPressure,spring,damping,heatConductance,ambientTemperature,duration,steps});
  assert.equal(r.status,'complete',row);const got=[r.final.volume,r.final.velocity,r.final.temperature,r.ledger.rawHeatIntoGas,r.ledger.rawWorkByGas,r.ledger.dampingEnergyToBath,r.entropyProduction,r.ledger.rawTotalResidual];
  got.forEach((a,i)=>{if(a!==null)assert.ok(Math.abs(a-p[i+11])<=2e-10*Math.max(1,Math.abs(a),Math.abs(p[i+11])),row)});
 }
});
