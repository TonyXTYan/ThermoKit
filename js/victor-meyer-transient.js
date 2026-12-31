// Virtual displacement-equivalent compartments, not apparatus dynamics.
import {victorMeyerForward,victorMeyerInfer} from './victor-meyer.js';
const require=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const bounds=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const floor=1e-100;
function exposure(rate,time){require(bounds(rate,0,1e6),'Invalid synthetic rate');const x=rate*time;require((rate===0||time===0||x>=floor)&&x<=80,'Exposure outside reference range');return x;}
function sumAtMost(a,b,cap){const s=a+b,z=s-a,e=(a-(s-z))+(b-z);return s<cap||(s===cap&&e<=0);}
function phi(x){return x===0?1:-Math.expm1(-x)/x;}
/** Uniformized finite chain. x,y are dimensionless exposures. The absorbing
 * probability is summed directly (never 1-C-V), preserving rare recovery. */
export function meyerCompartmentFractions(x,c,l){
 require([x,c,l].every(v=>v===0||bounds(v,floor,80))&&sumAtMost(c,l,80),'Invalid exposure');
 const y=c+l,converted=-Math.expm1(-x),condensed=Math.exp(-x);
 if(x===0||y===0)return {condensed,vapour:converted,collected:0,lost:0,converted,absorbed:0,poissonTailEstimate:0,terms:0};
 const lam=Math.max(x,y),a=x/lam,b=y/lam;
 let C=1,V=0,A=0,w=Math.exp(-lam),sum=0,correction=0;
 for(let n=1;n<=512;n++){
  A+=b*V;V=(1-b)*V+a*C;C*=1-a;w*=lam/n;
  const z=w*A-correction,t=sum+z;correction=(t-sum)-z;sum=t;
 }
 const vapour=x*Math.exp(-Math.min(x,y))*phi(Math.abs(x-y));
 // Exact absorption cannot exceed converted fraction; guard numerical overshoot before projection.
 require(sum<=converted+1e-12*converted,'Absorption sum unresolved');
 const absorbed=Math.min(sum,converted),collected=absorbed*(c/y),lost=absorbed*(l/y);
 require(absorbed>0&&(!c||collected>0)&&(!l||lost>0),'Absorption below numerical resolution');
 const tail=w*lam/513/(1-lam/514);
 require([condensed,vapour,collected,lost].every(v=>bounds(v,0,1+1e-12))&&Math.abs(condensed+vapour+collected+lost-1)<1e-12,'Compartment ledger unresolved');
 return {condensed,vapour,collected,lost,converted,absorbed,poissonTailEstimate:tail,terms:512};
}
function validateOptions(s){
 const {duration=1,vaporizationRate=1,collectionRate=1,lossRate=0,thermalRate=1,initialHotTemperature=298.15,targetHotTemperature=400,carrierBlankAmount=0}=s;
 require(bounds(duration,0,1e6)&&bounds(initialHotTemperature,273.16,1000)&&bounds(targetHotTemperature,initialHotTemperature,1000)&&(carrierBlankAmount===0||bounds(carrierBlankAmount,floor,1e3)),'Invalid synthetic transient settings');
 const x=exposure(vaporizationRate,duration),c=exposure(collectionRate,duration),l=exposure(lossRate,duration),z=exposure(thermalRate,duration);
 return {duration,x,c,l,z,initialHotTemperature,targetHotTemperature,carrierBlankAmount};
}
export function victorMeyerTransient(settings={}){
 const o=validateOptions(settings),f=meyerCompartmentFractions(o.x,o.c,o.l);
 const deltaHot=(o.targetHotTemperature-o.initialHotTemperature)*(-Math.expm1(-o.z)),hotTemperature=o.initialHotTemperature+deltaHot;
 const base=victorMeyerForward({...settings,hotTemperature,vaporizedFraction:1,collectionFraction:1});
 const n=base.initialAmount,unitVolume=base.collectionVolume/n;
 const condensedAmount=n*f.condensed,vapourAmount=n*f.vapour,collectedAmount=n*f.collected,lostAmount=n*f.lost;
 const carrierDisplacedAmount=o.carrierBlankAmount*(deltaHot/hotTemperature);
 const sampleVolume=base.collectionVolume*f.collected,blankVolume=unitVolume*carrierDisplacedAmount,observedVolume=sampleVolume+blankVolume;
 require(bounds(observedVolume,0,1e4)&&[condensedAmount,vapourAmount,collectedAmount,lostAmount,carrierDisplacedAmount].every(Number.isFinite),'Virtual amount/volume outside reference domain');
 const rawBlankCorrectedVolume=observedVolume-blankVolume;
 const measurementResolved=sampleVolume===0?blankVolume===0||rawBlankCorrectedVolume===0:rawBlankCorrectedVolume>1e-10*(observedVolume+blankVolume);
 const blankCorrectedVolume=measurementResolved?rawBlankCorrectedVolume:null;
 let inference=null;
 const collectionFraction=f.converted===0?0:f.collected/f.converted;
 // Parent bounded inference deliberately refuses recovery fractions <1e-12.
 if(blankCorrectedVolume!==null&&blankCorrectedVolume>=floor&&f.converted>=1e-12&&collectionFraction>=1e-12){
  inference=victorMeyerInfer({...settings,hotTemperature,vaporizedFraction:Math.min(1,f.converted),collectionFraction:Math.min(1,collectionFraction),collectionVolume:blankCorrectedVolume,uncertainty:{}});
 }
 return {...o,fractions:f,initialAmount:n,condensedAmount,vapourAmount,collectedAmount,lostAmount,amountResidual:(condensedAmount+vapourAmount+collectedAmount+lostAmount)-n,
 hotTemperature,deltaHot,hotTemperatureRiseStatus:deltaHot===0?'exact-zero':hotTemperature===o.initialHotTemperature?'analytic-only':'stored-visible',collectionTemperature:base.collectionTemperature,dryGasPressure:base.dryGasPressure,gasPressure:base.gasPressure,waterPartialPressure:base.waterPartialPressure,
 virtualVapourVolume:base.hotVapourVolume*f.vapour,carrierDisplacedAmount,sampleVolume,blankVolume,observedVolume,rawBlankCorrectedVolume,blankCorrectedVolume,measurementResolved,collectionFraction,
 apparentMolarMass:inference?.apparentMolarMass??null,molarMass:inference?.molarMass??null,
 status:sampleVolume===0?'no-sample-displacement':!measurementResolved?'blank-unresolved':inference?'inferred':'below-inference-domain'};
}
export function victorMeyerTransientTrace(settings={},panels=64){
 require(Number.isInteger(panels)&&panels>=1&&panels<=256,'Invalid trace panel count');
 const {duration}=validateOptions(settings);if(duration===0)return [victorMeyerTransient({...settings,duration:0})];
 return Array.from({length:panels+1},(_,i)=>victorMeyerTransient({...settings,duration:i===panels?duration:duration*i/panels}));
}
