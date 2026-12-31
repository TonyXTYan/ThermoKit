import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {periodicAcousticSpectrum as spectrum,periodicAcousticThermodynamics as thermo} from '../js/periodic-acoustic-phonons.js';
const near=(x,y,r=1e-10,a=0)=>assert.ok(Math.abs(x-y)<=Math.max(r*Math.abs(y),a),`${x} versus ${y}`);
test('exact folded-index histogram, all bounded dimensions and sizes',()=>{
 for(let d=1;d<=3;d++)for(let n=2;n<=64;n++){
  const z=spectrum({dimension:d,sitesPerAxis:n}),raw=new Map();
  function walk(a){if(a.length===d){if(a.every(j=>!j))return;const key=a.map(j=>Math.min(j,n-j)).sort((a,b)=>a-b).join(',');raw.set(key,(raw.get(key)||0)+1);return}for(let j=0;j<n;j++)walk([...a,j])}
  walk([]);assert.equal(z.modes,n**d-1);assert.equal(z.groups.length,raw.size);
  for(const g of z.groups)assert.equal(g.multiplicity,raw.get(g.indices.join(',')));
 }
});
test('independent high-precision direct mode sum and Debye integral',()=>{
 for(const l of fs.readFileSync(new URL('../oracle/periodic-acoustic-phonons-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [dimension,sitesPerAxis,baseSpacing,kT,...r]=l.split(',').map(Number);const z=thermo({dimension,sitesPerAxis,baseSpacing,kT});
  const vals=[z.modes,z.minimumGap,z.maximumGap,z.logZThermal,z.thermalEnergy,z.zeroPointEnergy,z.thermalFreeEnergy,z.entropy,z.heatCapacity,z.rawLogZ,z.rawFreeEnergy,z.heatCapacityPerMode,z.debye?.cutoffSpacing??0,z.debye?.heatCapacity??0];
  for(let i=0;i<vals.length;i++)near(vals[i],r[i],1e-10,i===9?1e-12*Math.max(1,z.logZThermal):i===10?1e-12*z.zeroPointEnergy:0);
  if(z.absoluteResolved){near(z.logZ,r[9]);near(z.freeEnergy,r[10])}else{assert.equal(z.logZ,null);assert.equal(z.freeEnergy,null)}
 }
});
test('finite gap, scalar mode count and no false near-zero free energy sign',()=>{
 const cold=thermo({dimension:3,sitesPerAxis:16,kT:.01}),hot=thermo({dimension:3,sitesPerAxis:16,kT:1e4});assert.equal(cold.modes,4095);assert.equal(hot.highTemperatureLimit,4095);assert.ok(cold.heatCapacity<cold.debye.heatCapacity);assert.ok(hot.heatCapacity<4095);near(hot.heatCapacity,4095,1e-8);assert.ok(cold.lowestModeAsymptotic!==null);near(cold.heatCapacity,cold.lowestModeAsymptotic,1e-5);
 const c=thermo({dimension:1,sitesPerAxis:2,kT:1/Math.asinh(.5)});assert.equal(c.absoluteResolved,false);assert.equal(c.debye,null);
 assert.throws(()=>spectrum({dimension:4}));assert.throws(()=>spectrum({sitesPerAxis:65}));assert.throws(()=>thermo({kT:1e5}));assert.throws(()=>thermo({kT:1e-3}));
});
