// Synthetic ideal-gas Victor Meyer displacement reference. No chemical
// handling, device geometry or apparatus construction instructions.
import {R} from './thermo.js';
import {waterSaturation,WATER_TRIPLE_T} from './water-saturation.js';
const EPS=Number.EPSILON;
const bounds=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
function require(ok,msg){if(!ok)throw new RangeError(msg)}
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
function twoProduct(a,b){const p=a*b,s=134217729,ca=s*a,cb=s*b,ah=ca-(ca-a),bh=cb-(cb-b),al=a-ah,bl=b-bh;return [p,((ah*bh-p)+ah*bl+al*bh)+al*bl]}
function triple(a,b,c){const [p,e]=twoProduct(a,b);return [...twoProduct(p,c),...twoProduct(e,c)];}
function pressureSetup(settings={}){
 const {collectionTemperature=298.15,ambientPressure=101325,wet=true,headHeight=0,headDensity=997,gravity=9.80665}=settings;
 require(typeof wet==='boolean'&&bounds(collectionTemperature,wet?WATER_TRIPLE_T:200,wet?373.15:500)&&bounds(ambientPressure,1e3,2e6)&&bounds(headHeight,-2,2)&&bounds(headDensity,500,2000)&&bounds(gravity,.1,30),'Invalid collection pressure/temperature settings');
 const headTerms=triple(headDensity,gravity,headHeight),headPressure=sum(headTerms),gasPressure=sum([ambientPressure,...headTerms]),sat=wet?waterSaturation(collectionTemperature):null,waterPartialPressure=sat?.pressure??0;
 const dryGasPressure=sum([ambientPressure,...headTerms,-waterPartialPressure]);
 const pressureScale=ambientPressure+sum(headTerms.map(Math.abs))+waterPartialPressure;
 require(gasPressure>0&&dryGasPressure>1e-8*pressureScale&&(!wet||dryGasPressure>=1e-4*gasPressure),'Collection dry pressure nonpositive or too cancellation-sensitive');
 return {collectionTemperature,ambientPressure,wet,headHeight,headDensity,gravity,headPressure,gasPressure,waterPartialPressure,dryGasPressure,waterPressureDerivative:sat?.dpdT??0,wetEquilibriumAssumed:wet};
}
export function meyerCollectionPressure(settings={}){return pressureSetup(settings)}
function setup(settings={}){
 const p=pressureSetup(settings);
 const {sampleMass=.0001,hotTemperature=400,hotPressure=p.ambientPressure,vaporizedFraction=1,collectionFraction=1}=settings;
 require(bounds(sampleMass,1e-9,1)&&bounds(hotTemperature,273.16,1000)&&bounds(hotPressure,1e3,2e6)&&(vaporizedFraction===0||bounds(vaporizedFraction,1e-12,1))&&(collectionFraction===0||bounds(collectionFraction,1e-12,1)),'Invalid virtual sample or recovery settings');
 const recoveredFraction=vaporizedFraction*collectionFraction;require(!(vaporizedFraction>0&&collectionFraction>0&&recoveredFraction===0),'Recovery fraction underflow');
 return {...p,sampleMass,hotTemperature,hotPressure,vaporizedFraction,collectionFraction,recoveredFraction};
}
/** Known synthetic molar mass predicts displaced volume. Hot and collected
 * volumes are distinct ideal gas states, with loss factors explicit. */
export function victorMeyerForward(settings={}){
 const p=setup(settings),{molarMass=.046}=settings;
 require(bounds(molarMass,.001,1),'Molar mass outside bounded synthetic domain');
 const initialAmount=p.sampleMass/molarMass,vaporizedAmount=initialAmount*p.vaporizedFraction,recoveredAmount=vaporizedAmount*p.collectionFraction;
 const unvaporizedAmount=initialAmount*(1-p.vaporizedFraction),unrecoveredVapour=vaporizedAmount*(1-p.collectionFraction);
 const hotVapourVolume=vaporizedAmount*R*p.hotTemperature/p.hotPressure,collectionVolume=recoveredAmount*R*p.collectionTemperature/p.dryGasPressure;
 require(Number.isFinite(collectionVolume)&&collectionVolume<=1e4&&Number.isFinite(hotVapourVolume)&&!(recoveredAmount>0&&collectionVolume===0),'Virtual volume outside reference domain');
 return {...p,molarMass,initialAmount,vaporizedAmount,recoveredAmount,unvaporizedAmount,unrecoveredVapour,hotVapourVolume,collectionVolume,wetVapourAmount:p.wet?collectionVolume*p.waterPartialPressure/(R*p.collectionTemperature):0,status:collectionVolume===0?'no-displacement':'predicted'};
}
const uncertaintyKeys=['sampleMass','collectionVolume','collectionTemperature','ambientPressure','headHeight','headDensity','gravity','vaporizedFraction','collectionFraction','waterPressureModel'];
function validateUncertainty(p,uncertainty){
 require(uncertainty&&typeof uncertainty==='object'&&!Array.isArray(uncertainty),'Invalid independent uncertainty settings');
 require(Object.keys(uncertainty).every(k=>uncertaintyKeys.includes(k)),'Unknown uncertainty input');
 const std={};for(const k of uncertaintyKeys){const v=uncertainty[k]===undefined?0:uncertainty[k];require(bounds(v,0,1e10),'Invalid standard uncertainty');std[k]=v;}
 require(p.wet||std.waterPressureModel===0,'Water-pressure model uncertainty applies to wet collection only');return std;
}
function prop(p,volume,M,std){
 const d=p.dryGasPressure,T=p.collectionTemperature;
 const logDerivatives={sampleMass:1/p.sampleMass,collectionVolume:-1/volume,collectionTemperature:1/T+p.waterPressureDerivative/d,ambientPressure:-1/d,headHeight:-p.headDensity*p.gravity/d,headDensity:-p.gravity*p.headHeight/d,gravity:-p.headDensity*p.headHeight/d,vaporizedFraction:1/p.vaporizedFraction,collectionFraction:1/p.collectionFraction,waterPressureModel:p.wet?1/d:0};
 const contributions=Object.fromEntries(uncertaintyKeys.map(k=>[k,logDerivatives[k]*std[k]]));
 const relativeStandardUncertainty=Math.hypot(...Object.values(contributions)),standardUncertainty=M*relativeStandardUncertainty;
 const dryPressureUncertainty=Math.hypot(std.ambientPressure,p.headDensity*p.gravity*std.headHeight,p.gravity*p.headHeight*std.headDensity,p.headDensity*p.headHeight*std.gravity,p.waterPressureDerivative*std.collectionTemperature,std.waterPressureModel);
 const uniformWarning=std.sampleMass>.1*p.sampleMass||std.collectionVolume>.1*volume||std.collectionTemperature>.1*T||std.vaporizedFraction>.1*p.vaporizedFraction||std.collectionFraction>.1*p.collectionFraction||dryPressureUncertainty>.1*d||relativeStandardUncertainty>.2||p.vaporizedFraction+std.vaporizedFraction>1||p.collectionFraction+std.collectionFraction>1||T-std.collectionTemperature<(p.wet?WATER_TRIPLE_T:200)||T+std.collectionTemperature>(p.wet?373.15:500);
 require(Number.isFinite(relativeStandardUncertainty)&&Number.isFinite(standardUncertainty)&&Number.isFinite(dryPressureUncertainty),'Uncertainty outside finite range');
 return {standardUncertainties:std,logDerivatives,relativeContributions:contributions,relativeStandardUncertainty,standardUncertainty,dryPressureUncertainty,linearization:uniformWarning?'large-uncertainty-linearization-warning':'local-first-order'};
}
/** Apparent molar mass treats collection as complete. Corrected value uses
 * only supplied known synthetic recovery fraction, never infers losses. */
export function victorMeyerInfer(settings={}){
 const p=setup(settings),{collectionVolume,uncertainty={}}=settings;
 require(collectionVolume===0||bounds(collectionVolume,1e-100,1e4),'Invalid virtual measured collection volume');
 require(p.recoveredFraction>0||collectionVolume===0,'Nonzero volume incompatible with zero recovery in model');
 const std=validateUncertainty(p,uncertainty);
 const measuredAmount=p.dryGasPressure*collectionVolume/(R*p.collectionTemperature);
 if(collectionVolume===0||measuredAmount===0)return {...p,collectionVolume,measuredAmount,molarMass:null,apparentMolarMass:null,uncertainty:null,status:'no-displacement'};
 const apparentMolarMass=p.sampleMass/measuredAmount,molarMass=apparentMolarMass*p.recoveredFraction;
 require(Number.isFinite(molarMass)&&molarMass>0&&Number.isFinite(apparentMolarMass),'Inferred molar mass outside finite range');
 return {...p,collectionVolume,measuredAmount,apparentMolarMass,molarMass,uncertainty:prop(p,collectionVolume,molarMass,std),status:'inferred'};
}
