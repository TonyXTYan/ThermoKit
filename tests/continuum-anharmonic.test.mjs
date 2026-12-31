import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {continuumAnharmonicCoordinate as f} from '../js/continuum-anharmonic.js';
const near=(x,y,t=1e-8)=>assert.ok(Math.abs(x-y)<=t*Math.max(Math.abs(y),1e-300),`${x} vs ${y}`);
test('90-digit independent continuum fixtures',()=>{
 for(const line of fs.readFileSync(new URL('../oracle/continuum-anharmonic-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [quadratic,cubic,quartic,temperature,...ref]=line.split(',').map(Number);
  const x=f({quadratic,cubic,quartic,temperature});
  [x.scale,x.normalizedPartition,x.logCoordinateIntegral,x.mean,x.variance,x.coordinateEnergyOverKT,x.coordinateHeatCapacityOverKB,x.rawMeanDerivative].forEach((v,i)=>near(v,ref[i]));
 }
});
test('symmetry and coordinate response',()=>{
 const a=f(),b=f({cubic:20}),z=f({cubic:0});
 assert.equal(a.mean,-b.mean);assert.equal(a.meanDerivative,-b.meanDerivative);
 assert.equal(z.mean,0);assert.equal(z.meanDerivative,0);assert.equal(z.unnormalizedDimensionlessTailUpper.firstMoment,0);
 const h=0.01;near(a.meanDerivative,(f({temperature:300+h}).mean-f({temperature:300-h}).mean)/(2*h));
 assert.ok(a.finiteGrid.status==='finite-grid');near(a.finiteGrid.mean,a.mean);
});
test('bounds and refinement',()=>{
 assert.throws(()=>f({quadratic:0}));assert.throws(()=>f({cubic:1000}));assert.throws(()=>f({panels:513}));
 const a=f({quadratic:1e6,cubic:1e-30,quartic:.001,temperature:1});
 near(a.mean,-7.5e-43);near(a.coordinateHeatCapacityOverKB,.5);assert.ok(a.unnormalizedDimensionlessTailUpper.partition<1e-45);
});
