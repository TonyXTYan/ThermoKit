import test from 'node:test';
import assert from 'node:assert/strict';
import {iapws95UpperSubcriticalCoexistence as c,iapws95Coexistence as old,iapws95WaterState,iapws95DensityAtPressure,iapws95IceBoundaryDensity,IAPWS95_CRITICAL_REFERENCE as critical} from '../js/iapws95-water.js';
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<=t*Math.max(1e-300,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('identical shared EOS at 635K and preserved inherited public boundaries',()=>{
 const z=c(635),q=old(635);
 for(const k of ['pressure','latentEnthalpy','latentEntropy','deltaSpecificVolume','dpdt','pressureResidual','gibbsResidual'])assert.equal(z[k],q[k]);
 assert.equal(z.liquid.rho,q.liquid.rho);assert.equal(z.vapour.rho,q.vapour.rho);
 for(const t of [634.999999,646.90000001,647.096,647.1,NaN])assert.throws(()=>c(t),RangeError);
 assert.throws(()=>old(635.0001),RangeError);assert.throws(()=>iapws95WaterState(640,450,'liquid'),RangeError);assert.throws(()=>iapws95DensityAtPressure(640,20200000,'vapour'),RangeError);
 assert.throws(()=>iapws95IceBoundaryDensity(635,1e6,'liquid'),RangeError);
 assert.deepEqual([critical.T,critical.pressure,critical.density],[647.096,22064000,322]);assert.equal(critical.status,'reference-only-not-solved');
});
test('2001 bounded upper-subcritical phase solves and separated conditioning',()=>{
 let previous=null;
 for(let i=0;i<=2000;i++){
  const t=635+11.9*i/2000,z=c(t),l=z.liquid,v=z.vapour;
  assert.equal(z.scope,'upper-subcritical-separated');assert.ok(l.rho>322&&v.rho<322&&z.densityGap>.5*z.ancillaryDensityGap);
  assert.ok(l.localMechanicalStable&&v.localMechanicalStable&&l.localThermalStable&&v.localThermalStable);
  assert.ok(Math.abs(z.pressureResidual)<=z.pressureNumericalTolerance&&Math.abs(z.gibbsResidual)<=Math.max(3e-7,461.51805*t*2e-12));
  assert.ok(z.latentEnthalpy>0&&z.latentEntropy>0&&z.deltaSpecificVolume>0&&z.dpdt>0);
  near(z.latentEnthalpy,t*z.latentEntropy,1e-9);near(z.dpdt,z.latentEntropy/z.deltaSpecificVolume,1e-12);
  assert.ok(Math.max(z.liquidLogDensityErrorIndicator,z.vapourLogDensityErrorIndicator)<=1e-5);
  if(previous){assert.ok(z.pressure>previous.pressure&&l.rho<previous.liquid.rho&&v.rho>previous.vapour.rho&&z.densityGap<previous.densityGap&&z.latentEnthalpy<previous.latentEnthalpy);}
  previous=z;
 }
 assert.ok(previous.pressure<critical.pressure&&previous.T<critical.T);
});
test('Clapeyron slope compared to independent numerical pressure derivative',()=>{
 for(const t of [635.01,636,640,644,646,646.8]){const z=c(t),h=.001;
  near((c(t+h).pressure-c(t-h).pressure)/(2*h),z.dpdt,2e-6);
 }
});

import {readFileSync} from 'node:fs';
test('42 independent 90-digit complete decimal-coefficient phase roots',()=>{
 const data=readFileSync(new URL('../oracle/iapws95-upper-subcritical-fixtures.txt',import.meta.url),'utf8').trim().split('\n');
 for(const line of data){
  const [T,values]=line.split('|'),a=values.split(',').map(Number),r=c(+T),l=r.liquid,v=r.vapour;
  const b=[r.pressure,l.rho,v.rho,l.enthalpy,v.enthalpy,l.entropy,v.entropy,r.latentEnthalpy,r.latentEntropy,r.deltaSpecificVolume,r.dpdt];
  for(let i=0;i<a.length;i++)near(b[i],a[i],1e-7);
  assert.ok(Math.abs(Math.log(l.rho/a[1]))<=r.liquidLogDensityErrorIndicator, line);
  assert.ok(Math.abs(Math.log(v.rho/a[2]))<=r.vapourLogDensityErrorIndicator,line);
 }
});
