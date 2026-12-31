import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {moistParcelReference as ref,moistParcelAtPressure as progress} from '../js/moist-parcel-onset.js';
const near=(a,b,r=1e-10,abs=0)=>assert.ok(Math.abs(a-b)<=Math.max(r*Math.abs(b),abs),`${a} vs ${b}`);
test('independent 100-digit liquid saturation and ideal parcel roots',()=>{
 for(const l of fs.readFileSync(new URL('../oracle/moist-parcel-onset-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [raw,status,vals]=l.split('|'),[temperature,pressure,relativeHumidity,target]=raw.split(',').map(Number),v=vals.split(',').map(x=>x==='-'?null:Number(x)),c={temperature,pressure,relativeHumidity};const z=ref(c),p=progress(c,target);
  assert.equal(p.status,status);assert.ok(p.state);const s=p.state;
  const out=[z.mixingRatio,z.specificHumidity,z.vapourMoleFraction,z.gasConstant,z.cp,z.cv,z.kappa,z.minimumModelPressure,z.dewpoint.temperature,z.lcl?.temperature??null,z.lcl?.pressure??null,s.temperature,s.pressure,s.relativeHumidity,s.partialVapourPressure,s.density,s.relativeDensityDeficit,s.virtualTemperatureExcess,s.temperatureChange,s.specificInternalEnergyChange];
  for(let i=0;i<v.length;i++){if(v[i]===null)assert.equal(out[i],null);else near(out[i],v[i],1e-10,i===18?1e-12:i===19?1e-9:0)}
  assert.equal(s.specificHeatIn,0);assert.equal(s.specificWorkOut,-s.specificInternalEnergyChange);
  if(z.lcl&&z.status==='resolved-liquid-onset'){near(z.lcl.pressure,v[10],0,z.lcl.pressureErrorIndicator);near(z.lcl.temperature,v[9],0,z.lcl.temperatureErrorIndicator)}
  assert.ok(s.pressure>=target||Math.abs(s.pressure-target)<=1e-9);assert.ok(s.relativeHumidity<=1);
 }
});
test('liquid boundary and near-onset refusal are explicit',()=>{
 const c={temperature:300,pressure:100000,relativeHumidity:.24021143923160912};assert.equal(ref(c).status,'liquid-boundary-onset-unresolved');assert.equal(progress(c,30000).state,null);
 const r=ref({relativeHumidity:1-Number.EPSILON});assert.equal(r.status,'onset-near-initial-unresolved');assert.equal(progress({relativeHumidity:1-Number.EPSILON},90000).state,null);
 const ordinary=ref();assert.equal(progress({},ordinary.lcl.pressure+ordinary.lcl.pressureErrorIndicator/2).state,null);
 const tiny=progress({temperature:300,pressure:110000,relativeHumidity:1-2**-40},100000);assert.equal(tiny.status,'condensation-onset');assert.ok(tiny.state.temperatureChange<0);assert.equal(tiny.state.temperatureChangeResolved,null);assert.equal(tiny.state.specificWorkOutResolved,null);
 const dry=ref({relativeHumidity:0});assert.equal(dry.lcl,null);assert.equal(dry.dewpoint.temperature,null);assert.equal(dry.initial.relativeDensityDeficit,0);
 const wet=ref({relativeHumidity:1});assert.equal(wet.lcl.temperature,300);assert.equal(progress({relativeHumidity:1},50000).state.pressure,100000);
});
test('bounded domain and no ascent beyond thermal event',()=>{
 assert.throws(()=>ref({temperature:273}));assert.throws(()=>ref({temperature:331}));assert.throws(()=>ref({relativeHumidity:1.01}));assert.throws(()=>ref({relativeHumidity:1e-101}));assert.throws(()=>progress({},100001));assert.throws(()=>progress({},9999));
 const z=progress({},80000);assert.equal(z.status,'condensation-onset');assert.equal(z.state.relativeHumidity,1);assert.ok(z.state.pressure>80000);assert.ok(z.state.specificWorkOutResolved>0);
});
