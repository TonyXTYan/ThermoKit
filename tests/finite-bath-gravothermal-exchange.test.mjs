import test from 'node:test';
import assert from 'node:assert/strict';
import {finiteBathGravothermalExchange as exchange} from '../js/finite-bath-gravothermal-exchange.js';
const near=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<=t*Math.max(1e-300,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('negative capacity stable, marginal, unstable and ordinary comparator',()=>{
 for(const [c,kind,sign] of [[.5,'stable',-1],[1,'marginal',0],[2,'unstable',1]]){
  const r=exchange({bathCapacityRatio:c,bathTemperatureRatio:.9,rate:.2,duration:5});assert.equal(r.status,'complete');assert.equal(r.classification,kind);assert.equal(Math.sign(r.growthRate),sign);
  near(r.temperatureDifferenceRatio,.1*Math.exp(1-1/c));assert.ok(r.starTemperatureChange>0&&r.final.sphere.radius<r.initial.sphere.radius);assert.ok(r.entropyChange>0);assert.equal(r.starEnergyChange,-r.bathEnergyChange);
 }
 const z=exchange({model:'confined',bathCapacityRatio:2,bathTemperatureRatio:.9,rate:.2,duration:5});assert.equal(z.classification,'stable');assert.ok(z.starTemperatureChange<0&&z.bathTemperatureChange>0);near(z.temperatureDifferenceRatio,.1*Math.exp(-1.5));assert.equal(z.final.sphere,null);
});
test('heat injection cools virial sphere; disabled, neutral, domain refusal',()=>{
 const z=exchange({bathTemperatureRatio:1.1,bathCapacityRatio:1,duration:2});assert.ok(z.starTemperatureChange<0&&z.final.sphere.radius>z.initial.sphere.radius&&z.starEnergyChange>0&&z.entropyChange>0);
 for(const x of [{rate:0},{duration:0},{bathTemperatureRatio:1}]){const r=exchange(x);assert.equal(r.signedExtractedFraction,0);assert.equal(r.entropyChange,0);assert.equal(r.starEnergyChange,-r.bathEnergyChange)}
 const r=exchange({bathCapacityRatio:10,bathTemperatureRatio:.1,rate:2,duration:100});assert.equal(r.status,'domain-limit-or-resolution');assert.equal(r.elapsed,0);assert.equal(r.final,null);
 assert.throws(()=>exchange({bathCapacityRatio:0}));assert.throws(()=>exchange({rate:-1}));
});
test('near equilibrium entropy and exact marginal adjacent capacity',()=>{
 const d=Number.EPSILON,r=exchange({bathTemperatureRatio:1-d,bathCapacityRatio:1,rate:.1,duration:1});near(r.signedExtractedFraction,.1*d);near(r.entropyChangeOverCapacity,.1*d*d,1e-12);assert.ok(r.starTemperatureChange>0&&r.final.starTemperatureRatio===1);
 const a=exchange({bathCapacityRatio:1-d,duration:1}),b=exchange({bathCapacityRatio:1+d,duration:1});assert.equal(a.classification,'stable');assert.equal(b.classification,'unstable');assert.ok(a.growthRate<0&&b.growthRate>0);
});
test('deep finite-bath relaxation retains physical heat-rate tail',()=>{
 const r=exchange({bathCapacityRatio:.2,bathTemperatureRatio:.9,rate:2,duration:100});
 assert.equal(r.status,'complete');assert.equal(r.temperatureDifferenceRatio,null);assert.ok(r.starHeatRate<0&&r.starHeatRate!==0);near(Math.log(Math.abs(r.starHeatRate)),r.logAbsHeatRate,1e-12);assert.equal(r.entropyProductionRate,null);assert.ok(Number.isFinite(r.logEntropyProductionRate));
});

import {readFileSync} from 'node:fs';
test('independent 180-digit exact stored model fixtures',()=>{
 const lines=readFileSync(new URL('../oracle/finite-bath-gravothermal-fixtures.txt',import.meta.url),'utf8').trim().split('\n');
 for(const line of lines){
  const [s,c,b,rate,duration,j,ts,tb,entropy,growth,delta,logDelta]=line.split(',').map(x=>x==='-inf'?-Infinity:Number(x));
  const z=exchange({model:s<0?'virial':'confined',bathCapacityRatio:c,bathTemperatureRatio:b,rate,duration});
  assert.equal(z.status,'complete',line);
  for(const [a,e] of [[z.signedExtractedFraction,j],[z.final.starTemperatureRatio,ts],[z.final.bathTemperatureRatio,tb],[z.growthRate,growth]])near(a,e,1e-11);
  if(z.entropyChangeOverCapacity!==null)near(z.entropyChangeOverCapacity,entropy,1e-9);
  if(delta!==0&&Math.abs(delta)>1e-300)near(z.temperatureDifferenceRatio,delta,1e-10);
  if(Number.isFinite(logDelta))near(z.logAbsTemperatureDifference,logDelta,1e-10);
  else assert.equal(z.logAbsTemperatureDifference,-Infinity);
 }
});
