import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {continuumQuantumGas as gas,solveContinuumDensity as solve,continuumBoseCriticalReference as critical,continuumEnergyDistribution as spectrum,continuumQuantumGasSI as si,solveContinuumDensitySI as solveSI,continuumEnergyDistributionSI as spectrumSI} from '../js/massive-continuum-quantum-gas.js';
const close=(a,b,r=1e-9,abs=0)=>assert.ok(Math.abs(a-b)<=Math.max(abs,r*Math.abs(b)),`${a} != ${b}`);
test('classical normalization and dilute common limit, derivative and energy relation',()=>{
 for(let d=1;d<=3;d++){
  const a=gas({statistics:'boltzmann',dimension:d,eta:-20});close(a.numberDensityReduced,Math.exp(-20));close(a.pressureReduced,a.numberDensityReduced);close(a.energyDensityReduced,d/2*a.pressureReduced);assert.equal(a.diluteClassical,true);
  for(const statistics of ['fermi','bose']){
   const b=gas({statistics,dimension:d,eta:-20});close(b.numberDensityReduced,a.numberDensityReduced,2e-9);close(b.pressureReduced,a.pressureReduced,2e-9);
   const h=1e-4,eta=-1,lo=gas({statistics,dimension:d,eta:eta-h}),hi=gas({statistics,dimension:d,eta:eta+h}),v=gas({statistics,dimension:d,eta});
   close((hi.numberDensityReduced-lo.numberDensityReduced)/(2*h),v.numberResponseReduced,1e-7);
   close(v.entropyIdentityResidual,0,0,1e-12);
  }
  const b=gas({statistics:'boltzmann',dimension:d,eta:80});assert.ok(b.entropyDensityReduced<0&&!b.diluteClassical);
 }
});
test('3D saturation distinct from finite box, no finite-T homogeneous saturation in d1/d2',()=>{
 const a=critical();close(a.numberDensityReduced,2.612375348685488);close(a.pressureReduced,1.3414872572509172);assert.equal(a.numberResponseReduced,null);
 const b=solve({statistics:'bose',dimension:3,densityReduced:4});assert.equal(b.status,'condensed-thermodynamic-limit');assert.equal(b.eta,0);close(b.gas.condensedDensityReduced,4-a.numberDensityReduced);assert.equal(b.gas.pressureReduced,a.pressureReduced);assert.equal(b.gas.numberResponseReduced,null);
 assert.equal(solve({statistics:'bose',dimension:3,densityReduced:a.numberDensityReduced}).status,'critical-reference');
 assert.equal(solve({statistics:'bose',dimension:3,densityReduced:a.numberDensityReduced+1e-12}).status,'unresolved');
 assert.equal(solve({statistics:'bose',dimension:3,densityReduced:a.numberDensityReduced-1e-12}).status,'unresolved');
 for(const d of [1,2]){const x=solve({statistics:'bose',dimension:d,densityReduced:4});assert.equal(x.status,'resolved-normal');assert.ok(x.eta<0);assert.equal(x.gas.condensedDensityReduced,0);assert.equal(x.gas.criticalDensityReduced,null);if(d===2)close(x.eta,Math.log1p(-Math.exp(-4)),1e-10);}
 close(b.gas.condensedFraction,1-2.612375348685488/4);assert.equal(solve({statistics:'bose',dimension:2,densityReduced:80}).status,'unresolved');
 for(const dimension of [1,2,3])assert.throws(()=>gas({statistics:'bose',dimension,eta:0}));
});
test('dimensionful projection and DOS endpoint with bounded nonrelativistic scale',()=>{
 const mass=6.646476e-27,temperature=1e-6,kT=1.380649e-23*temperature,lambda=6.62607015e-34/Math.sqrt(2*Math.PI*mass*kT);
 for(let d=1;d<=3;d++){
  const x=si({statistics:'fermi',dimension:d,eta:1,mass,temperature,degeneracy:2}),f=2/lambda**d;close(x.thermalWavelength,lambda);close(x.numberDensity,f*x.numberDensityReduced);close(x.pressure,f*kT*x.pressureReduced);assert.equal(x.pressureUnit,d===3?'Pa':'J/m^'+d);
  const y=solveSI({statistics:'fermi',dimension:d,numberDensity:x.numberDensity,mass,temperature,degeneracy:2});assert.equal(y.status,'resolved-normal');close(y.eta,1,1e-10);
  const a=spectrum({statistics:'fermi',dimension:d,eta:1,energyReduced:3}),b=spectrumSI({statistics:'fermi',dimension:d,eta:1,energy:3*kT,mass,temperature,degeneracy:2});close(b.densityOfStates,f/kT*a.densityOfStatesReduced);close(b.numberDistribution,f/kT*a.numberDistributionReduced);
 }
 assert.equal(spectrum({statistics:'bose',dimension:1,eta:-1,energyReduced:0}).singularEndpoint,true);
 assert.equal(spectrum({statistics:'bose',dimension:3,eta:-1,energyReduced:0}).densityOfStatesReduced,0);
 assert.throws(()=>si({statistics:'fermi',dimension:3,eta:10,mass:1e-35,temperature:1e9}));
 assert.throws(()=>gas({statistics:'fermi',dimension:4,eta:1}));assert.throws(()=>gas({statistics:'bose',dimension:2,eta:-1e-20}));
});
test('390 independent 100-digit polylog, stored-target roots and tail integrals',()=>{
 let n=0;for(const line of readFileSync(new URL('../oracle/massive-continuum-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [tag,statistics,d,ins,outs]=line.split('|'),dimension=Number(d),x=ins.split(',').map(Number),y=outs.split(',').map(Number);
  if(tag==='G'){const a=gas({statistics,dimension,eta:x[0]});const v=[a.numberDensityReduced,a.pressureReduced,a.energyDensityReduced,a.entropyDensityReduced,a.numberResponseReduced];for(let i=0;i<v.length;i++)close(v[i],y[i],1e-9,1e-100);}
  else if(tag==='R'){const a=solve({statistics,dimension,densityReduced:x[0]});assert.equal(a.status,'resolved-normal');close(a.eta,y[0],1e-9,8*a.etaEstimateUncertainty);close(a.gas.numberDensityReduced,x[0],3e-14);}
  else{const a=gas({statistics,dimension,eta:x[0]});for(let i=0;i<4;i++)assert.ok(a.tailUpper[i]>=y[i]*(1-1e-12));}
  n++;
 }assert.equal(n,390);
});

test('dilute Bose stored eta roots and SI signed chemical potential guard',()=>{
 for(const [dimension,eta] of [[2,-77.4013707600534],[2,-74.50846178457141],[1,-77.93074762448668]]){
  const a=gas({statistics:'bose',dimension,eta}),b=solve({statistics:'bose',dimension,densityReduced:a.numberDensityReduced});assert.equal(b.status,'resolved-normal');close(b.eta,eta,1e-14);close(b.gas.numberDensityReduced,a.numberDensityReduced,3e-14);
 }
 const p={statistics:'fermi',dimension:2,mass:9.11e-31,temperature:300,degeneracy:2};const a=si({...p,eta:0}),b=solveSI({...p,numberDensity:a.numberDensity});
 assert.equal(a.chemicalPotential,0);assert.equal(b.authoritativeEta,null);assert.equal(b.authoritativeChemicalPotential,null);assert.equal(b.gas.chemicalPotential,null);assert.ok(Number.isFinite(b.gas.rawChemicalPotential));assert.ok(b.chemicalPotentialEstimateUncertainty>0);
});
