import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {waterCoexistenceQuality as q,waterCoexistenceEndpoints as e} from '../js/water-coexistence-quality.js';
const kinds=['vaporization','melting','sublimation'];
function near(x,y,rt=2e-8,at=0){assert.ok(Math.abs(x-y)<=Math.max(rt*Math.abs(y),at),`${x} vs ${y}`)}
test('independent 90-digit actual EOS phase mixtures',()=>{
 for(const line of fs.readFileSync(new URL('../oracle/water-coexistence-quality-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [k,temperature,value,mass,...ref]=line.split(',').map(Number);const z=q({kind:kinds[k],temperature,value,mass});
  const [a,b]=z.endpoints;const out=[z.pressure,1/a.v,1/b.v,z.specificVolume,z.specificInternalEnergy,z.specificEnthalpy,z.specificEntropy,z.specificGibbsRaw,z.secondPhaseVolumeFraction,z.density,z.totalVolume,z.totalInternalEnergy,z.totalEnthalpy,z.totalEntropy,...z.phaseMasses];
  // Reference-state cancellation is expected near triple endpoints. Pressure
  // numerical root near triple melting has a separate known absolute floor.
  const abs=[.002,0,0,0,1e-4,1e-4,1e-6,1e-4,0,0,0,1e-4*mass,1e-4*mass,1e-6*mass,0,0];
  out.forEach((v,i)=>near(v,ref[i],2e-8,abs[i]));near(z.enthalpyLedgerResidual,0,0,1e-8);near(z.volumeLedgerResidual,0,0,1e-13*Math.max(1,z.totalVolume));
 }
});
test('conditioned inverses, exact endpoints and phase volume reversal',()=>{
 for(const [temperature,kind] of [[273.16,'vaporization'],[450,'vaporization'],[646.9,'vaporization'],[270,'melting'],[250,'sublimation']]){
  const z=q({temperature,kind,value:.37});const [a,b]=z.endpoints;
  assert.equal(Math.sign(b.v-a.v),kind==='melting'?-1:1);
  for(const [coordinate,key,property] of [['specificVolume','v','specificVolume'],['specificEnthalpy','h','specificEnthalpy']]){
   const r=q({temperature,kind,coordinate,value:z[property]});near(r.fraction,.37,1e-12);
   for(const [i,o] of [[0,a],[1,b]]){const x=q({temperature,kind,coordinate,value:o[key]});assert.equal(x.fraction,i);assert.equal(x.status,'exact-stored-model-endpoint')}
   const v=a[key]+(b[key]-a[key])*1e-12;
   if(v!==a[key])assert.throws(()=>q({temperature,kind,coordinate,value:v}));
  }
 }
 const z=q({temperature:273.16,value:0});assert.equal(z.referenceResolved.internalEnergy,null);assert.equal(z.referenceResolved.entropy,null);
 const w=q({temperature:450,value:.37});assert.ok(w.secondPhaseVolumeFraction>.99);assert.equal(w.fraction,.37);
});
test('bounded pair domain, no extrapolation or classification',()=>{
 assert.throws(()=>e(647.096));assert.throws(()=>e(265,'melting'));assert.throws(()=>e(229,'sublimation'));assert.throws(()=>q({temperature:300,value:1.01}));assert.throws(()=>q({temperature:300,value:1e-101}));assert.throws(()=>q({temperature:300,value:0,mass:0}));
 const a=e(300);assert.throws(()=>q({temperature:300,coordinate:'specificVolume',value:a.endpoints[0].v*.9}));
});
