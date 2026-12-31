import test from 'node:test';
import assert from 'node:assert/strict';
import {finitePhotonMode as mode,finitePhotonModeCount as count,finitePhotonSpectrum as spectrum,finitePhotonThermodynamics as thermo} from '../js/finite-thermal-photon-modes.js';
const near=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<=t*Math.max(1e-300,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
const c={lengths:[1,1,1],kT:1,cap:8};
test('exact mode counts and polarization constraints',()=>{
 assert.deepEqual(count(2),{cap:2,indexTriples:20,polarizedModes:28});
 let z=spectrum({...c,cap:2});assert.equal(z.modes.length,20);assert.equal(z.modes.reduce((a,x)=>a+x.polarizations,0),28);
 assert.equal(mode({...c,indices:[0,0,1]}).allowed,false);assert.equal(mode({...c,indices:[0,1,1]}).polarizations,1);assert.equal(mode({...c,indices:[1,1,1]}).polarizations,2);
 assert.throws(()=>mode({...c,indices:new Array(3)}));assert.throws(()=>thermo({...c,lengths:new Array(3)}));assert.throws(()=>count(65));
});
test('stress trace, cube symmetry and actual geometry derivative',()=>{
 const z=thermo(c);for(const p of z.pressure)near(p,z.isotropicPressureComparator);
 const x={...c,lengths:[.8,1.1,1.4]},u=thermo(x);near(u.stressWorkOverKT.reduce((a,b)=>a+b,0),u.thermalEnergyOverKT);
 assert.ok(Math.abs(u.pressure[0]-u.pressure[2])>1e-3);
 for(let i=0;i<3;i++){const a=[...x.lengths],b=[...x.lengths],h=1e-5;a[i]*=Math.exp(h);b[i]*=Math.exp(-h);near((thermo({...x,lengths:a}).logZ-thermo({...x,lengths:b}).logZ)/(2*h),u.stressWorkOverKT[i],1e-8)}
 const p=thermo({...x,lengths:[1.4,.8,1.1]});near(p.thermalEnergy,u.thermalEnergy);near(p.pressure[0],u.pressure[2]);
});
test('uniform reversible scale preserves mode populations and entropy',()=>{
 const x={...c,lengths:[.8,1.1,1.4]},u=thermo(x),v=thermo({...x,lengths:x.lengths.map(x=>2*x),kT:x.kT/2});
 near(u.number,v.number);near(u.entropyOverKB,v.entropyOverKB);near(v.thermalEnergy,u.thermalEnergy/2);near(v.pressure[1],u.pressure[1]/16);
});
test('positive omitted-tail envelope, empty cutoff, cold log mode',()=>{
 const a=thermo(c),b=thermo({...c,cap:16});for(const k of ['number','logZ','thermalEnergyOverKT','entropyOverKB','heatCapacityOverKB','numberVariance'])assert.ok(b[k]-a[k]>=0&&b[k]-a[k]<=a.tail.upper[k]*(1+1e-12));
 const z=thermo({...c,cap:0});assert.equal(z.polarizedModes,0);assert.equal(z.thermalEnergy,0);
 const cold=mode({lengths:[1,2,3],kT:.02,indices:[64,64,64]});assert.equal(cold.number,0);assert.ok(cold.logNumber<-700&&Number.isFinite(cold.logHeatCapacity));
});
import {readFileSync} from 'node:fs';
test('64 independent high precision cavities and geometric moment tail bounds',()=>{
 for(const ln of readFileSync(new URL('../oracle/finite-thermal-photon-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [l,t,k,vs,bs]=ln.split('|'),lengths=l.split(',').map(Number),kT=Number(t),cap=Number(k),v=vs.split(',').map(Number),b=bs.split(',').map(Number);
  const z=thermo({lengths,kT,cap}),actual=[z.number,z.logZ,z.thermalEnergyOverKT,z.entropyOverKB,z.heatCapacityOverKB,z.numberVariance,...z.stressWorkOverKT];
  for(let j=0;j<actual.length;j++)near(actual[j],v[j],2e-11);
  const a=z.tail.logUpper;for(const [i,x] of [a.number,a.logZ,a.thermalEnergyOverKT,a.entropyOverKB,a.heatCapacityOverKB,a.numberVariance,a.stressWorkOverKT].entries())near(x,b[i],2e-11);
 }
});
