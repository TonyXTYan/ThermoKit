import {waterSaturation,waterSaturationTemperature,WATER_TRIPLE_T} from './water-saturation.js';
const RD=287.05,RV=461.51805,CPD=1005,CPV=1850,EPS=Number.EPSILON;
const check=(v,m)=>{if(!v)throw new RangeError(m)};
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const logRh=r=>r===0?-Infinity:r>.5?Math.log1p(r-1):Math.log(r);
function prepare({temperature=300,pressure=100000,relativeHumidity=.5}={}){
 check(bounded(temperature,WATER_TRIPLE_T,330)&&bounded(pressure,50000,110000)&&bounded(relativeHumidity,0,1)&&(relativeHumidity===0||relativeHumidity>=1e-100),'Expected bounded liquid-range initial moist ideal state');
 const sat=waterSaturation(temperature),triple=waterSaturation(WATER_TRIPLE_T),e=relativeHumidity*sat.pressure,x=e/pressure;
 check(x<1,'Water partial pressure exceeds total');
 const mixingRatio=(RD/RV)*x/(1-x),specificHumidity=mixingRatio/(1+mixingRatio),gasConstant=RD+specificHumidity*(RV-RD),cp=CPD+specificHumidity*(CPV-CPD),cv=cp-gasConstant,kappa=gasConstant/cp;
 const limitLogPressure=Math.log1p((WATER_TRIPLE_T-temperature)/temperature)/kappa,minimumModelPressure=pressure*Math.exp(limitLogPressure);
 return {temperature,pressure,relativeHumidity,sat,triple,e,x,mixingRatio,specificHumidity,gasConstant,cp,cv,kappa,initialLogRH:logRh(relativeHumidity),minimumModelPressure,limitLogPressure};
}
function evalCooling(c,T){
 const logPressureRatio=Math.log1p((T-c.temperature)/c.temperature)/c.kappa,s=waterSaturation(T);
 const logRelativeHumidity=c.initialLogRH+logPressureRatio+c.sat.logPressureRatio-s.logPressureRatio;
 const errorIndicator=128*EPS*(1+Math.abs(logPressureRatio)+Math.abs(c.sat.logPressureRatio)+Math.abs(s.logPressureRatio));
 const logHumidityCoolingSlope=T*s.dLogPressure-1/c.kappa;
 check(logHumidityCoolingSlope>.8,'Liquid saturation monotonicity condition unresolved');
 return {T,pressure:c.pressure*Math.exp(logPressureRatio),logPressureRatio,logRelativeHumidity,errorIndicator,logHumidityCoolingSlope,s};
}
function onset(c){
 if(c.relativeHumidity===0)return {status:'dry-no-liquid-saturation',lcl:null};
 if(c.relativeHumidity===1)return {status:'initially-saturated',lcl:{temperature:c.temperature,pressure:c.pressure,logRelativeHumidityResidual:0,temperatureBracket:[c.temperature,c.temperature],logHumidityErrorIndicator:0,temperatureErrorIndicator:0,pressureErrorIndicator:0,iterations:0}};
 const initial=evalCooling(c,c.temperature),last=evalCooling(c,WATER_TRIPLE_T);
 if(-c.initialLogRH<=initial.errorIndicator)return {status:'onset-near-initial-unresolved',lcl:null};
 if(last.logRelativeHumidity< -last.errorIndicator)return {status:'no-liquid-onset-within-domain',lcl:null};
 if(last.logRelativeHumidity<=last.errorIndicator)return {status:'liquid-boundary-onset-unresolved',lcl:null};
 let lo=WATER_TRIPLE_T,hi=c.temperature,best=Math.abs(last.logRelativeHumidity)<Math.abs(initial.logRelativeHumidity)?last:initial,iterations=0;
 for(;iterations<80;iterations++){
  const m=lo+(hi-lo)/2;if(m===lo||m===hi)break;
  const s=evalCooling(c,m);if(Math.abs(s.logRelativeHumidity)<Math.abs(best.logRelativeHumidity))best=s;
  if(s.logRelativeHumidity>0)lo=m;else hi=m;
 }
 // Choose only within final raw numerical sign bracket (not a formal enclosure).
 const options=[evalCooling(c,lo),evalCooling(c,hi)];
 best=options.reduce((a,b)=>Math.abs(a.logRelativeHumidity)<Math.abs(b.logRelativeHumidity)?a:b);
 check(Math.abs(best.logRelativeHumidity)<=best.errorIndicator,'Numerical liquid onset unresolved');
 const pressureErrorIndicator=best.pressure*(2*best.errorIndicator/.8/c.kappa+64*EPS);
 return {status:'resolved-liquid-onset',lcl:{temperature:best.T,pressure:best.pressure,logRelativeHumidityResidual:best.logRelativeHumidity,temperatureBracket:[lo,hi],logHumidityErrorIndicator:best.errorIndicator,temperatureErrorIndicator:best.T*2*best.errorIndicator/.8,pressureErrorIndicator,iterations}};
}
function dewpoint(c){
 if(c.relativeHumidity===0)return {status:'dry-no-dewpoint',temperature:null};
 if(c.relativeHumidity===1)return {status:'initially-saturated',temperature:c.temperature,pressureResidual:0};
 const logAtTriple=c.initialLogRH+c.sat.logPressureRatio-c.triple.logPressureRatio;
 const err=128*EPS*(1+Math.abs(c.sat.logPressureRatio)+Math.abs(c.triple.logPressureRatio));
 if(logAtTriple< -err)return {status:'below-liquid-domain',temperature:null};
 if(Math.abs(logAtTriple)<=err||-c.initialLogRH<=err)return {status:'dewpoint-endpoint-unresolved',temperature:null};
 const z=waterSaturationTemperature(c.e);
 check(z.state.T<c.temperature&&z.state.T>=WATER_TRIPLE_T,'Dewpoint root unresolved');
 return {status:'resolved-liquid-dewpoint',temperature:z.state.T,pressureResidual:z.pressureResidual,temperatureBracket:z.bracket};
}
function state(c,T,p,logP,logRH,saturationConstraint=false,rootTemperatureError=0){
 const e=c.x*p, density=p/(c.gasConstant*T),dryDensity=p/(RD*T);
 const relativeHumidity=c.relativeHumidity===0?0:saturationConstraint?1:p===c.pressure?c.relativeHumidity:Math.exp(logRH);
 const temperatureChange=c.temperature*Math.expm1(c.kappa*logP),specificInternalEnergyChange=c.cv*temperatureChange;
 const temperatureChangeErrorIndicator=rootTemperatureError+64*EPS*Math.abs(temperatureChange),energyChangeErrorIndicator=c.cv*temperatureChangeErrorIndicator;
 const changeResolved=temperatureChangeErrorIndicator===0||Math.abs(temperatureChange)>1000*temperatureChangeErrorIndicator;
 return {temperature:T,pressure:p,relativeHumidity,rawLogRelativeHumidity:Number.isFinite(logRH)?logRH:null,partialVapourPressure:e,dryAirPartialPressure:p-e,density,dryDensityAtSameTP:dryDensity,relativeDensityDeficit:c.specificHumidity*(RV-RD)/c.gasConstant,virtualTemperature:T*c.gasConstant/RD,virtualTemperatureExcess:T*c.specificHumidity*(RV-RD)/RD,temperatureChange,temperatureChangeErrorIndicator,energyChangeErrorIndicator,temperatureChangeResolved:changeResolved?temperatureChange:null,specificInternalEnergyChangeResolved:changeResolved?specificInternalEnergyChange:null,specificWorkOutResolved:changeResolved?-specificInternalEnergyChange:null,specificVolume:1/density,specificInternalEnergyChange,specificWorkOut:-specificInternalEnergyChange,specificHeatIn:0};
}
/** Fixed pressure-coordinate ideal unsaturated mixture; liquid saturation onset only. */
export function moistParcelReference(config={}){
 const c=prepare(config),o=onset(c),d=dewpoint(c);
 return {scope:'ideal-unsaturated-constant-cp-liquid-onset-only',mixingRatio:c.mixingRatio,specificHumidity:c.specificHumidity,vapourMoleFraction:c.x,gasConstant:c.gasConstant,cp:c.cp,cv:c.cv,kappa:c.kappa,minimumModelPressure:c.minimumModelPressure,initial:state(c,c.temperature,c.pressure,0,c.initialLogRH,c.relativeHumidity===1),dewpoint:d,...o};
}
export function moistParcelAtPressure(config={},targetPressure){
 const c=prepare(config);
 check(bounded(targetPressure,10000,c.pressure),'Expected ascent pressure in bounded domain');
 const o=onset(c),initial=()=>state(c,c.temperature,c.pressure,0,c.initialLogRH,c.relativeHumidity===1);
 if(targetPressure===c.pressure||o.status==='initially-saturated')return {requestedPressure:targetPressure,status:o.status==='initially-saturated'?'condensation-onset':'initial-state',state:initial(),onset:o};
 if(o.status==='onset-near-initial-unresolved')return {requestedPressure:targetPressure,status:'onset-unresolved-no-advance',state:null,onset:o};
 if(o.lcl){
  const l=o.lcl;
  if(targetPressure===l.pressure||targetPressure<l.pressure-l.pressureErrorIndicator){
   const lp=Math.log1p((l.temperature-c.temperature)/c.temperature)/c.kappa;
   return {requestedPressure:targetPressure,status:'condensation-onset',state:state(c,l.temperature,l.pressure,lp,l.logRelativeHumidityResidual,true,l.temperatureErrorIndicator),onset:o};
  }
  if(Math.abs(targetPressure-l.pressure)<=l.pressureErrorIndicator)return {requestedPressure:targetPressure,status:'requested-pressure-near-onset-unresolved',state:null,onset:o};
 }
 if(targetPressure<=c.minimumModelPressure){
  if(o.status==='liquid-boundary-onset-unresolved')return {requestedPressure:targetPressure,status:'liquid-boundary-onset-unresolved',state:null,onset:o};
  const b=evalCooling(c,WATER_TRIPLE_T);
  return {requestedPressure:targetPressure,status:'liquid-domain-boundary',state:state(c,WATER_TRIPLE_T,c.minimumModelPressure,c.limitLogPressure,b.logRelativeHumidity),onset:o};
 }
 const lp=Math.log1p((targetPressure-c.pressure)/c.pressure),T=c.temperature+c.temperature*Math.expm1(c.kappa*lp);
 if(T<WATER_TRIPLE_T)return {requestedPressure:targetPressure,status:'liquid-boundary-unresolved',state:null,onset:o};
 const v=evalCooling(c,T),lr=c.initialLogRH+lp+c.sat.logPressureRatio-v.s.logPressureRatio;
 if(c.relativeHumidity!==0&&lr>=-v.errorIndicator)return {requestedPressure:targetPressure,status:'requested-pressure-near-onset-unresolved',state:null,onset:o};
 return {requestedPressure:targetPressure,status:'unsaturated-adiabat',state:state(c,T,targetPressure,lp,lr),onset:o};
}
