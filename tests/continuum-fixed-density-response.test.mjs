import test from 'node:test';
import assert from 'node:assert/strict';
import {continuumFixedDensityResponse as direct,solveContinuumFixedDensityResponse as solve,continuumFixedDensityResponseSI as directSI,solveContinuumFixedDensityResponseSI as solveSI} from '../js/continuum-fixed-density-response.js';
const near=(x,y,t=1e-10)=>assert.ok(Math.abs(x-y)<=t*Math.max(1e-300,Math.abs(x),Math.abs(y)),`${x} != ${y}`);
test('dilute MB exact response and thermodynamic identities',()=>{
 for(let d=1;d<=3;d++){
  const r=direct({statistics:'boltzmann',dimension:d,eta:-5}).response;
  assert.equal(r.heatCapacityVolumePerParticleOverKB,d/2);assert.equal(r.heatCapacityPressurePerParticleOverKB,d/2+1);assert.equal(r.thermalExpansionTimesT,1);assert.equal(r.isothermalBulkModulusOverDensityKT,1);assert.equal(r.isothermalCompressibilityTimesDensityKT,1);near(r.helmholtzPerParticleOverKT,-6);
  assert.throws(()=>direct({statistics:'boltzmann',dimension:d,eta:0}));
 }
});
test('normal quantum response from actual parent and fixed-density identity',()=>{
 for(const statistics of ['bose','fermi'])for(let dimension=1;dimension<=3;dimension++){
  const x=direct({statistics,dimension,eta:statistics==='bose'?-.2:10}),r=x.response;
  assert.ok(r.heatCapacityVolumePerParticleOverKB>0);
  near(r.heatCapacityPressurePerParticleOverKB-r.heatCapacityVolumePerParticleOverKB,r.pressureTemperatureDerivativeOverDensityKB**2/r.isothermalBulkModulusOverDensityKT);
  near(r.isothermalCompressibilityTimesDensityKT/r.adiabaticCompressibilityTimesDensityKT,r.heatCapacityRatio);
  const y=solve({statistics,dimension,densityReduced:x.gas.numberDensityReduced});assert.ok(y.response,y.reason);near(y.response.heatCapacityVolumePerParticleOverKB,r.heatCapacityVolumePerParticleOverKB);
 }
});
test('homogeneous Bose critical and condensed singular response',()=>{
 const z=solve({statistics:'bose',dimension:3,densityReduced:4});const r=z.response;assert.equal(r.isothermalStatus,'singular-ideal-bose');assert.equal(r.isothermalBulkModulusOverDensityKT,0);assert.equal(r.isothermalCompressibilityTimesDensityKT,null);assert.equal(r.thermalExpansionTimesT,null);assert.equal(r.heatCapacityPressurePerParticleOverKB,null);near(r.heatCapacityVolumePerParticleOverKB,1.5*2.5*1.341487257250917/4);
 const crit=solve({statistics:'bose',dimension:3,densityReduced:2.612375348685488});assert.equal(crit.response.regime,'critical-reference');
 assert.equal(solve({statistics:'bose',dimension:2,densityReduced:80}).response,null);
 const normal=solve({statistics:'bose',dimension:2,densityReduced:4});assert.ok(normal.response);assert.equal(normal.response.isothermalStatus,'finite-normal');
});
test('SI projection has dimension-aware units and parent density',()=>{
 const x=directSI({statistics:'fermi',dimension:2,eta:1,mass:9.11e-31,temperature:300,degeneracy:2});
 const r=x.response;assert.equal(r.pressureUnit,'J/m^2');assert.equal(r.compressibilityUnit,'m^2/J');near(r.heatCapacityVolumeDensity,r.numberDensity*1.380649e-23*r.heatCapacityVolumePerParticleOverKB);
 near(r.isothermalCompressibility*r.isothermalBulkModulus,1);
 const y=solveSI({statistics:'fermi',dimension:2,numberDensity:r.numberDensity,mass:9.11e-31,temperature:300,degeneracy:2});assert.ok(y.response,y.reason);near(y.response.heatCapacityVolumeDensity,r.heatCapacityVolumeDensity);
});
