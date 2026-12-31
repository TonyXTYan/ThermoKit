import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {waterSaturation,waterSaturationTemperature,WATER_TRIPLE_T,WATER_CRITICAL_T,WATER_CRITICAL_P} from '../js/water-saturation.js';
import {victorMeyerForward,victorMeyerInfer,meyerCollectionPressure} from '../js/victor-meyer.js';
import {water} from '../js/fluid-data.js';
const satFields=['tau','pressure','logPressureRatio','pressureDeficit','dpdT','dLogPressure','liquidDensity','vapourDensity','liquidSpecificVolume','vapourSpecificVolume','deltaSpecificVolume','latentEntropy','latentEnthalpy'];
const pressureFields=['headPressure','gasPressure','waterPartialPressure','dryGasPressure','waterPressureDerivative'];
const forwardFields=[...pressureFields,'initialAmount','vaporizedAmount','recoveredAmount','unvaporizedAmount','unrecoveredVapour','hotVapourVolume','collectionVolume','wetVapourAmount'];
const uncKeys=['sampleMass','collectionVolume','collectionTemperature','ambientPressure','headHeight','headDensity','gravity','vaporizedFraction','collectionFraction','waterPressureModel'];
function cfg(v){return {wet:!!v[0],collectionTemperature:v[1],ambientPressure:v[2],headHeight:v[3],headDensity:v[4],gravity:v[5],sampleMass:v[6],hotTemperature:v[7],hotPressure:v[8],vaporizedFraction:v[9],collectionFraction:v[10]}}
const near=(a,b,n='',tol=2e-9)=>{if(a===null){assert.ok(b===0,n+' unexpected null '+b);return}assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=Math.max(Math.abs(b)*tol,1e-100),n+' '+a+' vs '+b)};
test('204 independent 100-digit IAPWS and virtual displacement/uncertainty fixtures',()=>{
 const lines=readFileSync(new URL('../oracle/victor-meyer-water-fixtures.txt',import.meta.url),'utf8').trim().split('\n');assert.equal(lines.length,204);
 for(const l of lines){const[k,n,p,b]=l.split('|'),v=p.split(',').map(Number),ref=b.split(',').map(Number);let actual;
  if(k==='S'){const s=waterSaturation(v[0]);actual=satFields.map(f=>s[f]);}
  else if(k==='I'){const r=waterSaturationTemperature(v[0]);actual=[r.state.T];assert.ok(Math.abs(r.pressureResidual)<=Math.max(1e-8,v[0]*1e-13));}
  else if(k==='F'){const s=victorMeyerForward({...cfg(v),molarMass:v[11]}),r=victorMeyerInfer({...cfg(v),collectionVolume:s.collectionVolume});actual=[...forwardFields.map(f=>s[f]),r.apparentMolarMass,r.molarMass];near(s.initialAmount,s.unvaporizedAmount+s.unrecoveredVapour+s.recoveredAmount,n+' material balance');if(s.collectionVolume>0)near(r.molarMass,v[11],n+' recovery');}
  else{const r=victorMeyerInfer({...cfg(v),collectionVolume:v[11],uncertainty:Object.fromEntries(uncKeys.map((k,i)=>[k,v[12+i]]))}),u=r.uncertainty;actual=[r.molarMass,r.apparentMolarMass,r.measuredAmount,u.relativeStandardUncertainty,u.standardUncertainty,u.dryPressureUncertainty,...uncKeys.map(k=>u.logDerivatives[k]),...uncKeys.map(k=>u.relativeContributions[k])];}
  assert.equal(actual.length,ref.length,n);actual.forEach((x,i)=>near(x,ref[i],n+' '+i));
 }
});
test('Official IAPWS anchors and existing CoolProp-derived table comparison',()=>{
 for(const [T,P,dp,ld,vd] of [[273.16,611.657,44.436693,999.789,.00485426],[373.1243,101325,3616,958.365,.597586],[647.096,22064000,268000,322,322]]){
  const s=waterSaturation(T);near(s.pressure,P,'official p',2e-6);near(s.dpdT,dp,'official dpdT',2e-4);near(s.liquidDensity,ld,'official liquid',2e-6);near(s.vapourDensity,vd,'official vapour',2e-6);
 }
 const critical=waterSaturation(WATER_CRITICAL_T);assert.equal(critical.pressure,WATER_CRITICAL_P);assert.equal(critical.liquidDensity,critical.vapourDensity);assert.equal(critical.latentEnthalpy,0);assert.equal(critical.deltaSpecificVolume,0);
 let previous=0;for(let i=0;i<=1000;i++){const T=i===1000?WATER_CRITICAL_T:WATER_TRIPLE_T+(WATER_CRITICAL_T-WATER_TRIPLE_T)*i/1000;const s=waterSaturation(T);assert.ok(s.pressure>previous&&s.dpdT>0&&s.deltaSpecificVolume>=0);previous=s.pressure;if(i%20===0)near(waterSaturationTemperature(s.pressure).state.T,T,'round-trip T',1e-12);}
 for(let i=0;i<water.sat.length;i++){const s=waterSaturation(water.start+water.step*i+273.15),r=water.sat[i];near(s.pressure,r[0]*1000,'CoolProp saved pressure',1e-4);near(s.liquidSpecificVolume,r[3],'CoolProp saved liquid volume',4e-4);near(s.vapourSpecificVolume,r.at(-1),'CoolProp saved vapour volume',2e-4);near(s.latentEnthalpy,(r.at(-2)-r[1])*1000,'CoolProp saved latent',2e-4);}
});
test('Collection pressure signs, hot versus collection temperature, and recovery sensitivity',()=>{
 const p=meyerCollectionPressure(),dry=meyerCollectionPressure({wet:false});assert.ok(p.dryGasPressure<dry.dryGasPressure);assert.equal(dry.waterPartialPressure,0);assert.equal(dry.waterPressureDerivative,0);assert.ok(meyerCollectionPressure({headHeight:.1}).dryGasPressure>p.dryGasPressure);assert.ok(meyerCollectionPressure({headHeight:-.1}).dryGasPressure<p.dryGasPressure);
 const a=victorMeyerForward({molarMass:.04,vaporizedFraction:.8,collectionFraction:.5}),b=victorMeyerForward({molarMass:.04,vaporizedFraction:.8,collectionFraction:.5,hotTemperature:500});assert.equal(a.collectionVolume,b.collectionVolume);assert.ok(b.hotVapourVolume>a.hotVapourVolume);
 const r=victorMeyerInfer({collectionVolume:a.collectionVolume,vaporizedFraction:.8,collectionFraction:.5});near(r.molarMass,.04);near(r.apparentMolarMass,.04/.4);const no=victorMeyerForward({vaporizedFraction:0});assert.equal(no.collectionVolume,0);assert.equal(victorMeyerInfer({collectionVolume:0,vaporizedFraction:0}).molarMass,null);
 const wrong=victorMeyerInfer({collectionVolume:a.collectionVolume,vaporizedFraction:.8,collectionFraction:.5,wet:false});assert.ok(wrong.molarMass<r.molarMass);
});
test('Uncertainty derivative and model-domain guards',()=>{
 const a=victorMeyerForward({vaporizedFraction:.9,collectionFraction:.95,headHeight:.1});const r=victorMeyerInfer({vaporizedFraction:.9,collectionFraction:.95,headHeight:.1,collectionVolume:a.collectionVolume,uncertainty:{collectionTemperature:.1,sampleMass:1e-6,collectionVolume:1e-7,ambientPressure:10,headHeight:1e-3,vaporizedFraction:.001}});assert.equal(r.uncertainty.linearization,'local-first-order');assert.ok(r.uncertainty.logDerivatives.collectionTemperature>0&&r.uncertainty.logDerivatives.ambientPressure<0&&r.uncertainty.logDerivatives.headHeight<0);const q=victorMeyerInfer({collectionVolume:a.collectionVolume,uncertainty:{collectionVolume:a.collectionVolume}});assert.equal(q.uncertainty.linearization,'large-uncertainty-linearization-warning');
 for(const f of [()=>waterSaturation(273.15),()=>waterSaturation(647.097),()=>waterSaturationTemperature(0),()=>meyerCollectionPressure({collectionTemperature:373.15,ambientPressure:101325}),()=>meyerCollectionPressure({wet:false,ambientPressure:1000,headHeight:-2}),()=>victorMeyerForward({molarMass:0}),()=>victorMeyerForward({vaporizedFraction:1e-300}),()=>victorMeyerInfer({collectionVolume:1e-320}),()=>victorMeyerInfer({collectionVolume:1e-5,collectionFraction:0}),()=>victorMeyerInfer({collectionVolume:0,uncertainty:{sampleMass:-1}}),()=>victorMeyerInfer({collectionVolume:0,wet:false,uncertainty:{waterPressureModel:1}}),()=>victorMeyerInfer({collectionVolume:0,uncertainty:{typo:1}})])assert.throws(f);
});
