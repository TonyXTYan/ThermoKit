import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {virialEnergyExchange,virialSphere,canonicalVarianceHeatCapacity,dryAtmosphereState,dryAtmosphereProfile,dryAdiabaticParcel,isothermalHeightDistribution} from '../js/gravitational-thermodynamics.js';
const sphere=v=>({mass:v[0],radius:v[1],molarMass:v[2],gravityConstant:v[3]});
function atmosphere(v){const layers=[];for(let i=5;i<v.length;i+=2)layers.push({thickness:v[i],lapseRate:v[i+1]});return {surfaceTemperature:v[0],surfacePressure:v[1],molarMass:v[2],gravity:v[3],gamma:v[4],layers}}
const height=v=>({temperature:v[0],molarMass:v[1],gravity:v[2],heightLimit:v[3]});
const ambFields=['temperature','pressure','logPressure','logPressureRatio','pressureRelativeChange','density','logDensity','scaleHeight','dryLapseRate','pressureGradient'];
const near=(a,b,label,rtol=1e-8)=>{if(a===null){assert.ok(b===0,label+' only underflow permitted');return}assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=Math.max(Math.abs(b)*rtol,1e-300),label+' '+a+' vs '+b)};
test('Independent 100-digit gravity sphere, dry profile/parcel and height distribution fixtures',()=>{
 for(const line of readFileSync(new URL('../oracle/gravitational-thermodynamics-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const[k,n,p,b]=line.split('|'),v=p.split(',').map(Number),ref=b.split(',').map(Number);let actual;
  if(k==='S'){const r=virialEnergyExchange(sphere(v),v[4]),s=r.initial;actual=[s.amount,s.compactness,s.density,s.kinetic,s.potential,s.totalEnergy,s.temperature,s.heatCapacity,s.confinedGasHeatCapacity,r.final.radius,r.final.temperature,r.deltaEnergy,r.deltaTemperature,r.deltaRadius,r.deltaKinetic,r.deltaPotential];}
  else if(k==='A'){const r=dryAtmosphereState(atmosphere(v.slice(0,-1)),v.at(-1));actual=ambFields.map(f=>r[f]);}
  else if(k==='P'){const r=dryAdiabaticParcel(atmosphere(v.slice(0,-3)),...v.slice(-3));actual=[r.parcelTemperature,r.parcelDensity,r.logPressureChange,r.logParcelTemperatureChange,r.logTemperatureRatio,r.buoyantAcceleration];}
  else {const r=isothermalHeightDistribution(height(v),v[4]);actual=['scaleHeight','logBoltzmannFactor','boltzmannFactor','normalizer','logDensity','density','cdf','meanHeight','varianceHeight'].map(f=>r[f]);}
  assert.equal(actual.length,ref.length,n);actual.forEach((x,i)=>near(x,ref[i],n+' '+i));
 }
});
test('Virial negative heat capacity and canonical contrast',()=>{
 const s=virialSphere(),r=virialEnergyExchange({},2**-55),e=virialEnergyExchange({},.2);assert.equal(s.potential,-2*s.kinetic);assert.equal(s.totalEnergy,-s.kinetic);assert.equal(s.heatCapacity,-s.confinedGasHeatCapacity);assert.ok(e.final.radius<s.radius&&e.final.temperature>s.temperature&&e.deltaEnergy<0);assert.equal(r.final.radius,s.radius);assert.ok(r.deltaRadius<0&&r.deltaTemperature>0&&r.deltaEnergy<0);assert.equal(r.deltaKinetic+r.deltaPotential,r.deltaEnergy);assert.equal(canonicalVarianceHeatCapacity(0,300),0);assert.ok(canonicalVarianceHeatCapacity(1e-40,300)>0);
});
test('Hydrostatic continuity, dry stability and reversible parcel',()=>{
 const iso={layers:[{thickness:10000,lapseRate:0}]};const a=dryAtmosphereProfile(iso,[0,1,1000,9999,10000]);assert.equal(a[0].pressure,101325);for(let i=1;i<a.length;i++){assert.ok(a[i].pressure<a[i-1].pressure&&a[i].pressureGradient<0);near(a[i].logPressureRatio,-a[i].height/a[i].scaleHeight,'isothermal');}
 const base=dryAtmosphereState();let lapse=base.dryLapseRate;const neutral={layers:[{thickness:1000,lapseRate:lapse}]};const r=dryAdiabaticParcel(neutral,0,1000);assert.ok(r.buoyantAcceleration===null||r.buoyantAcceleration===0);const less={layers:[{thickness:1000,lapseRate:lapse*.5}]};const more={layers:[{thickness:1000,lapseRate:lapse*1.5}]};assert.equal(dryAdiabaticParcel(less,0,1000).buoyancyDirection,'down');assert.equal(dryAdiabaticParcel(more,0,1000).buoyancyDirection,'up');
 const f=dryAdiabaticParcel({},100,800,310),back=dryAdiabaticParcel({},800,100,f.parcelTemperature);near(back.parcelTemperature,310,'reversible');
 const large={surfaceTemperature:300,surfacePressure:1,molarMass:.2,gravity:100,layers:[{thickness:1e6,lapseRate:0}]};const thin=dryAtmosphereState(large,1e6);assert.equal(thin.pressure,null);assert.ok(thin.logPressure< -1000);assert.equal(thin.density,null);
});
test('Height distribution normalized, uniform limit and domain guards',()=>{
 const p={temperature:2000,molarMass:.001,gravity:.001,heightLimit:.001},r=isothermalHeightDistribution(p,.0005);near(r.meanHeight,p.heightLimit/2,'uniform mean');near(r.varianceHeight,p.heightLimit**2/12,'uniform variance');near(r.cdf,.5,'uniform cdf');assert.equal(isothermalHeightDistribution(p,0).cdf,0);assert.equal(isothermalHeightDistribution(p,p.heightLimit).cdf,1);
 for(const f of [()=>virialSphere({mass:-1}),()=>virialSphere({mass:1e32,radius:100}),()=>virialEnergyExchange({},-1),()=>canonicalVarianceHeatCapacity(-1,300),()=>dryAtmosphereState({layers:new Array(1)},0),()=>dryAtmosphereState({layers:[{thickness:1000,lapseRate:1}]},0),()=>dryAtmosphereState({},-1),()=>dryAtmosphereProfile({},new Array(1)),()=>dryAdiabaticParcel({},0,100,-1),()=>isothermalHeightDistribution({},-1)])assert.throws(f);
});
