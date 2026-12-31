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
import {readFileSync} from 'node:fs';
const fixtureConfig=d=>({initial:{phaseTurns:d[0],hotTemperature:d[9],coldTemperature:d[10],regeneratorTemperature:d[11]},lead:d[1],turnsPerTime:d[2],hotBath:d[3],coldBath:d[4],hotConductance:d[5],coldConductance:d[6],regeneratorCapacity:d[7],effectiveness:d[8]});
test('independent 100-digit open-zone solve both directions and entropy',()=>{
 for(const line of readFileSync(new URL('../oracle/pancake-gamma-two-zone-rates.txt',import.meta.url),'utf8').trim().split('\n')){
  const [d,v]=line.split('|').map(s=>s.split(',').map(Number)),q=rates(fixtureConfig(d));
  const a=[q.volumeHot,q.volumeCold,q.volumeRateHot,q.volumeRateCold,q.pressure,q.hotMoles,q.coldMoles,q.hotHeatRate,q.coldHeatRate,q.workRate,q.rawHotMoleRate,q.regeneratorHeatRate,q.pressureRate,q.hotTemperatureRate,q.coldTemperatureRate,q.regeneratorTemperatureRate,q.bathEntropyRate,q.regeneratorEntropyRate,q.mixingEntropyRate,Math.abs(q.rawHotMoleRate)];
  a.forEach((x,i)=>assert.ok(Math.abs(x-v[i])<=2e-9*Math.max(Math.abs(x),Math.abs(v[i]),1e-10),`${i}: ${x} != ${v[i]}`));
 }
});
test('independent continuous DOP853 finite-time two-zone and regenerator trace',()=>{
 for(const line of readFileSync(new URL('../oracle/pancake-gamma-two-zone-traces.txt',import.meta.url),'utf8').trim().split('\n')){
  const [d,v]=line.split('|').map(s=>s.split(',').map(Number)),q=trace({...fixtureConfig(d),duration:d[12],steps:128}),l=q.ledger;
  const a=[q.final.hotTemperature,q.final.coldTemperature,q.final.regeneratorTemperature,l.rawHeatHot,l.rawHeatCold,l.rawWork,l.rawHotMoleTransfer,l.rawRegeneratorHeat,l.bathEntropyProduction,l.regeneratorEntropyProduction,l.mixingEntropyProduction,l.absoluteMoleTransfer];
  a.forEach((x,i)=>assert.ok(Math.abs(x-v[i])<=2e-6*Math.max(1,Math.abs(v[i])),`${i}: ${x} != ${v[i]}`));assert.ok(l.normalizedResidual<2e-7);
 }
});
test('exact requested final time and zero-duration no panels',()=>{
 const a=trace({duration:.735,steps:128,initial:{phaseTurns:.137}});assert.equal(a.frames.at(-1).time,.735);assert.equal(a.frames.at(-1).phaseTurns,a.final.phaseTurns);assert.equal(a.frames.at(-1).pressure,a.final.pressure);
 const b=trace({duration:0,initial:{phaseTurns:.137}});assert.equal(b.panels,0);assert.equal(b.frames.length,1);assert.equal(b.ledger.energyResidual,0);assert.equal(b.ledger.work,0);
});
