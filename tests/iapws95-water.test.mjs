import test from 'node:test';
import assert from 'node:assert/strict';
import {iapws95WaterState as state,iapws95DensityAtPressure as density,iapws95Coexistence as coex,WATER_IAPWS95_R} from '../js/iapws95-water.js';
const close=(a,b,t=1e-8,a0=0)=>assert.ok(Math.abs(a-b)<=Math.max(a0,t*Math.abs(b)),`${a} != ${b}`);
test('IAPWS R6-95(2018) Table 6: all 12 ideal and residual derivatives',()=>{
 const r=state(500,838.025,'liquid');
 const i=[2.04797733,.384236747,9.04611106,-.147637878,-1.93249185,0],v=[-3.42693206,-.364366650,-5.81403435,.856063701,-2.23440737,-1.12176915];
 r.ideal.forEach((x,j)=>close(x,i[j],1e-8));r.residual.forEach((x,j)=>close(x,v[j],1e-8));
});
test('IAPWS Table 7 subcritical states and thermodynamic equalities',()=>{
 for(const [t,rho,branch,p,cv,entropy] of [[300,996.556,'liquid',99241.8352,4130.18112,393.062643],[300,1005.308,'liquid',20002251.5,4067.98347,387.405401],[300,1188.202,'liquid',700004704,3461.35580,132.609616],[500,.435,'vapour',99967.9423,1508.17541,7944.88271],[500,4.532,'vapour',999938.125,1669.91025,6825.02725],[500,838.025,'liquid',10000385.8,3221.06219,2566.90919],[500,1084.564,'liquid',700000405,3074.37693,2032.37509]]){
  const a=state(t,rho,branch);close(a.pressure,p,2e-8);close(a.cv,cv,2e-8);close(a.entropy,entropy,2e-8);close(a.gibbs,a.helmholtzEnergy+a.pressure/rho,1e-10);close(a.enthalpy,a.internalEnergy+a.pressure/rho,1e-10);close(a.internalEnergy,a.helmholtzEnergy+t*a.entropy,1e-10);assert.ok(a.cp>=a.cv&&a.dpdrho>0);
 }
 assert.equal(WATER_IAPWS95_R,461.51805);
});
test('IAPWS Table 8 coexistence independently resolves equality of p and g',()=>{
 const a=[[275,698.451167,999.887406,.00550664919,7759.72202,2504289.95,28.3094670,9106.60121],[450,932203.564,890.341250,4.81200360,749161.585,2774410.78,2108.65845,6609.21221],[625,16908269.3,567.090385,118.290280,1686269.76,2550716.25,3801.94683,5185.06121]];
 for(const [t,p,l,v,hl,hv,sl,sv] of a){let r=coex(t);for(const [x,y] of [[r.pressure,p],[r.liquid.rho,l],[r.vapour.rho,v],[r.liquid.enthalpy,hl],[r.vapour.enthalpy,hv],[r.liquid.entropy,sl],[r.vapour.entropy,sv]])close(x,y,2e-8);close(r.latentEnthalpy,t*r.latentEntropy,1e-9);close(r.dpdt,r.latentEnthalpy/(t*r.deltaSpecificVolume),1e-9);assert.ok(r.iterations<10);close(r.liquid.pressure,r.pressure,2e-11,3e-5);close(r.liquid.gibbs,r.vapour.gibbs,0,1e-6);}
 const triple=coex(273.16);close(triple.pressure,611.654771,2e-8);assert.ok(Math.abs(triple.pressureResidual)<=1.5e-5);
});
test('branch-specific brackets, derivative checks and 101-temperature trace',()=>{
 for(let i=0;i<=100;i++){
  const t=273.16+(635-273.16)*i/100,r=coex(t);
  for(const ph of ['liquid','vapour']){const d=density(t,r.pressure,ph);assert.ok(d.state.rho>=d.bracket[0]&&d.state.rho<=d.bracket[1]);close(d.state.rho,r[ph].rho,1e-9);close(d.state.pressure,r.pressure,2e-11,3e-5);}
  if(i>0&&i<100){const dt=.0005;close((coex(t+dt).pressure-coex(t-dt).pressure)/(2*dt),r.dpdt,3e-6);}
 }
 assert.throws(()=>coex(647.096));assert.throws(()=>state(500,322,'vapour'));assert.throws(()=>density(300,1e8,'vapour'));assert.throws(()=>density(300,NaN,'liquid'));assert.throws(()=>state(300,996.5,'ice'));
});
import {readFileSync} from 'node:fs';
import {water} from '../js/fluid-data.js';
test('83 independent 75-digit complete-formula state and coexistence cases',()=>{
 for(const line of readFileSync(new URL('../oracle/iapws95-water-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [k,ins,outs]=line.split('|'),[t,rho,b]=ins.split(',').map(Number),e=outs.split(',').map(Number);
  const a=k==='C'?coex(t):state(t,rho,b?'liquid':'vapour');
  const vals=k==='C'?[a.pressure,a.liquid.rho,a.vapour.rho,a.liquid.enthalpy,a.vapour.enthalpy,a.liquid.entropy,a.vapour.entropy,a.latentEnthalpy,a.latentEntropy,a.deltaSpecificVolume,a.dpdt]:
   [a.pressure,a.helmholtzEnergy,a.gibbs,a.internalEnergy,a.entropy,a.enthalpy,a.cv,a.cp,a.dpdrho,a.dpdT,...a.ideal,...a.residual];
  vals.forEach((v,j)=>close(v,e[j],1e-8,k==='C'&&[3,5].includes(j)?5e-6:1e-9));
 }
});
test('55 saved CoolProp 7.2 saturation reference rows (not runtime CoolProp)',()=>{
 assert.equal(water.sat.length,55);
 for(let i=0;i<water.sat.length;i++){const t=water.start+water.step*i+273.15,r=coex(t),a=water.sat[i];
  for(const [x,y] of [[r.pressure,a[0]*1000],[1/r.liquid.rho,a[3]],[1/r.vapour.rho,a[7]],[r.liquid.enthalpy,a[1]*1000],[r.vapour.enthalpy,a[6]*1000],[r.liquid.entropy,a[2]*1000]])close(x,y,1e-8);
 }
});
test('arbitrary triple-point reference origins and resolved comparison diagnostics',()=>{
 const a=coex(273.16);assert.equal(a.liquid.absoluteReference.internalEnergy,null);assert.equal(a.liquid.absoluteReference.entropy,null);assert.ok(a.liquid.absoluteReference.gibbs!==null);
 assert.ok(Math.abs(a.pressureResidual)<=a.pressureNumericalTolerance);assert.equal(a.pressureComparisonTolerance,1e-4);
 const b=coex(273.1600000001);assert.ok(Math.abs(b.pressureResidual)<=b.pressureNumericalTolerance);
});
test('dense near-triple and broad trace use same guards after bounded local polishing',()=>{
 let count=0;
 for(let i=0;i<=2000;i++)for(const t of [273.16+.1*i/2000,273.16+(635-273.16)*i/2000]){
  const a=coex(t);assert.ok(Math.abs(a.pressureResidual)<=a.pressureNumericalTolerance);assert.ok(Math.abs(a.gibbsResidual)<=Math.max(3e-7,WATER_IAPWS95_R*t*2e-12));if(a.polished)count++;
 }
 assert.ok(count>0);
});
