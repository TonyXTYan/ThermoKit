import test from 'node:test';import assert from 'node:assert/strict';
import {pancakeGammaTwoZoneRates as rates,pancakeGammaTwoZoneTrace as trace} from '../js/pancake-gamma-two-zone.js';
const near=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('stationary isothermal no-drive exact zeros',()=>{
 const c={turnsPerTime:0,hotBath:1,coldBath:1,initial:{hotTemperature:1,coldTemperature:1,regeneratorTemperature:1}};
 const q=rates(c);assert.equal(q.rawHotMoleRate,0);assert.equal(q.hotHeatRate,0);assert.equal(q.workRate,0);assert.ok(q.dx.every(x=>x===0));assert.equal(q.regeneratorHeatRate,0);
 const z=trace(c);near(z.final.hotTemperature,1);near(z.final.coldTemperature,1);near(z.final.regeneratorTemperature,1);assert.equal(z.ledger.heatHot,0);assert.equal(z.ledger.work,0);assert.equal(z.ledger.entropyProduction,0);assert.equal(z.status,'resolved-practical-refinement');
});
test('finite two-zone rate algebra, both flow directions and regenerator limits',()=>{
 for(const turnsPerTime of [-.2,.2]){const q=rates({turnsPerTime,initial:{phaseTurns:.13,hotTemperature:1.15,coldTemperature:.9,regeneratorTemperature:1}});
  near(q.hotMoles+q.coldMoles,1);near(q.hotRateResidual,0);near(q.coldRateResidual,0);assert.ok(q.rawHotMoleRate!==0);assert.ok(q.bathEntropyRate>=0&&q.regeneratorEntropyRate>=0&&q.mixingEntropyRate>=0);assert.ok(q.exitTemperature>=Math.min(q.sourceTemperature,q.regeneratorTemperature)&&q.exitTemperature<=Math.max(q.sourceTemperature,q.regeneratorTemperature));
 }
 const a=rates({effectiveness:0,initial:{phaseTurns:.13,hotTemperature:1.15,coldTemperature:.9,regeneratorTemperature:1}});assert.equal(a.exitTemperature,a.sourceTemperature);assert.equal(a.regeneratorHeatRate,0);assert.equal(a.regeneratorEntropyRate,0);
 const b=rates({effectiveness:1,initial:{phaseTurns:.13,hotTemperature:1.15,coldTemperature:.9,regeneratorTemperature:1}});near(b.exitTemperature,1);
});
test('finite-time mass, energy, entropy, and practical refinement',()=>{
 const z=trace({initial:{phaseTurns:.13,hotTemperature:1.1,coldTemperature:.95,regeneratorTemperature:1.02},duration:1,steps:128});
 assert.equal(z.status,'resolved-practical-refinement');near(z.ledger.massResidual,0,1e-7);near(z.ledger.energyResidual,0,1e-7);near(z.ledger.entropyResidual,0,1e-7);assert.ok(z.ledger.entropyProduction>=0);assert.ok(z.ledger.absoluteMoleTransfer>0);
 const a=trace({initial:{phaseTurns:.13,hotTemperature:1.1,coldTemperature:.95,regeneratorTemperature:1.02},duration:1,steps:64});assert.ok(z.scaledRefinement<a.scaledRefinement);
 assert.throws(()=>trace({duration:4,steps:16}));assert.throws(()=>trace({initial:{hotTemperature:0}}));
});
test('rounded cardinal is explicitly unresolved; true stored cardinal remains exact',()=>{
 const a=trace({initial:{phaseTurns:.4},turnsPerTime:.2,duration:.5,steps:32}).final;
 assert.equal(a.phaseTurns,.5);assert.equal(a.phaseResidual,2**-55);assert.equal(a.geometryResolved,false);assert.equal(a.authoritativeVolumeRate,null);assert.equal(a.authoritativeWorkRate,null);assert.equal(a.hotMoleRate,null);
 const b=trace({initial:{phaseTurns:.375},turnsPerTime:.25,duration:.5,steps:32}).final;assert.equal(b.phaseTurns,.5);assert.equal(b.phaseResidual,0);assert.equal(b.authoritativeVolumeRate,0);assert.equal(b.geometryResolved,true);
});
