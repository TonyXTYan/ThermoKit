// Synthetic Newtonian virial equilibrium and dry ideal-gas hydrostatics.
// SI throughout: Pa, metres, kg, J, mol, K, seconds.
import { R } from './thermo.js';
export const gravitationalConstant = 6.67430e-11;
const C_LIGHT=299792458, EPS=Number.EPSILON;
function require(test,msg){if(!test)throw new RangeError(msg)}
const bound=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const sum=values=>{let s=0,c=0;for(const x of values){const q=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-q)+x:(x-q)+s;s=q}return s+c};
function logRatio(a,b){const d=(b-a)/a;return Math.abs(d)<.5?Math.log1p(d):Math.log(b/a)}
function expPositive(log){const x=Math.exp(log);return x>0&&Number.isFinite(x)?x:null}
/** Uniform-density sphere, nonrelativistic quasi-static virial assumption,
 * mean kinetic temperature, fixed molar mass. Neither hydrostatic
 * temperature profile nor real stellar structure is solved. */
export function virialSphere({mass=1e30,radius=7e8,molarMass=.001,gravityConstant=gravitationalConstant}={}){
 require(bound(mass,1e10,1e32)&&bound(radius,1e2,1e14)&&bound(molarMass,1e-4,.2)&&bound(gravityConstant,1e-12,1e-9),'Invalid virial sphere domain');
 const compactness=gravityConstant*mass/(radius*C_LIGHT**2);
 require(compactness<=.001,'Outside Newtonian nonrelativistic reference domain');
 const amount=mass/molarMass,heatCapacity=1.5*amount*R,kinetic=.3*gravityConstant*mass/radius*mass,temperature=kinetic/heatCapacity;
 require(bound(temperature,1e-8,1e8),'Outside classical reference temperature domain');
 return {mass,radius,molarMass,gravityConstant,amount,compactness,density:mass/(4*Math.PI*radius**3/3),kinetic,potential:-2*kinetic,totalEnergy:-kinetic,temperature,heatCapacity:-heatCapacity,confinedGasHeatCapacity:heatCapacity,virialResidual:0};
}
/** Fraction is extracted energy relative to |E|; negative fraction injects.
 * Delta fields remain meaningful if display endpoints round together. */
export function virialEnergyExchange(settings={},fraction=.1){
 require(bound(fraction,-.9,10),'Energy exchange fraction outside bounded reference domain');
 const initial=virialSphere(settings),factor=1+fraction,final=virialSphere({...settings,radius:initial.radius/factor});
 const deltaEnergy=-initial.kinetic*fraction,deltaTemperature=initial.temperature*fraction,deltaRadius=-initial.radius*(fraction/factor);
 return {initial,final,fraction,deltaEnergy,deltaTemperature,deltaRadius,deltaKinetic:-deltaEnergy,deltaPotential:2*deltaEnergy};
}
/** A canonical system, when its Z is finite and derivatives exist, has
 * C=Var(E)/(kB T²); here the inputs are per-particle or whole-system J². */
export function canonicalVarianceHeatCapacity(variance,temperature){
 require(bound(variance,0,1e100)&&bound(temperature,1e-8,1e8),'Invalid canonical variance or temperature');
 const capacity=variance/(1.380649e-23*temperature**2);require(Number.isFinite(capacity),'Unrepresentable heat capacity');return capacity;
}
function log1pOverX(x){return x===0?1:Math.log1p(x)/x}
function atmosphericParameters(cfg={}){
 const {surfaceTemperature=288.15,surfacePressure=101325,molarMass=.0289647,gravity=9.80665,gamma=1.4,layers=[{thickness:20000,lapseRate:.0065}]}=cfg;
 require(bound(surfaceTemperature,100,2000)&&bound(surfacePressure,1,1e9)&&bound(molarMass,.001,.2)&&bound(gravity,.001,100)&&bound(gamma,1.01,2)&&Array.isArray(layers)&&layers.length>=1&&layers.length<=64,'Invalid atmosphere parameters');
 let top=0,T=surfaceTemperature,profile=[],topError=0,tempError=0;
 for(let i=0;i<layers.length;i++){const l=layers[i];require(l&&bound(l.thickness,.001,1e6)&&bound(l.lapseRate,-.1,.1),'Invalid atmosphere layer');
  const end=top+l.thickness,Tend=T-l.lapseRate*l.thickness;
  require(end<=1e6&&end>top&&bound(Tend,100,2000),'Atmosphere exceeds bounded height or temperature domain');
  const roundoff=Math.abs(top)>=Math.abs(l.thickness)?(top-end)+l.thickness:(l.thickness-end)+top;
  const endError=topError+Math.abs(roundoff);
  const endTempError=tempError+16*EPS*(Math.abs(T)+Math.abs(l.lapseRate*l.thickness));
  profile.push({bottom:top,top:end,T,Tend,lapseRate:l.lapseRate,bottomError:topError,topError:endError,tempError});
  top=end;T=Tend;topError=endError;tempError=endTempError;
 }
 const gravityOverRT=gravity*molarMass/R,dryLapseRate=((gamma-1)/gamma)*gravityOverRT;
 return {surfaceTemperature,surfacePressure,molarMass,gravity,gamma,gravityOverRT,dryLapseRate,profile,top};
}
function temperatureAt(p,h){require(bound(h,0,p.top),'Height outside atmosphere');const l=p.profile.find(x=>h<=x.top);return h===l.top?l.Tend:l.T-l.lapseRate*(h-l.bottom)}
/** Exact analytical integral for linear local temperature, continuous in
 * zero lapse: ∫ dz/T(z). Also integrate the departure from dry adiabat
 * without subtracting two almost equal absolute parcel temperatures. */
function integrate(p,from,to){
 require(bound(from,0,p.top)&&bound(to,0,p.top),'Height outside atmosphere');
 const lo=Math.min(from,to),hi=Math.max(from,to),sgn=to>=from?1:-1,weights=[],ratios=[],unc=[];
 for(const l of p.profile){const a=Math.max(lo,l.bottom),b=Math.min(hi,l.top);
  const diff=l.lapseRate-p.dryLapseRate,coefficientScale=Math.abs(l.lapseRate)+p.dryLapseRate;
  if(b<=a){if(hi>=l.bottom-l.bottomError&&lo<=l.top+l.topError)unc.push((l.bottomError+l.topError)*coefficientScale/100);continue;}
  const length=b-a,T=l.T-l.lapseRate*(a-l.bottom),x=-l.lapseRate*length/T;
  const w=(length/T)*log1pOverX(x);
  weights.push(w);ratios.push(w*diff);
  // Exact sum-residual magnitudes bound cumulative boundary rounding, so
  // short layers at large altitudes cannot manufacture a near-neutral sign.
  const lengthError=(Math.abs(lo-l.bottom)<=l.bottomError||a===l.bottom?l.bottomError:0)+(Math.abs(hi-l.top)<=l.topError||b===l.top?l.topError:0);
  const tError=l.tempError+Math.abs(l.lapseRate)*l.bottomError+16*EPS*(Math.abs(T)+Math.abs(l.lapseRate*length));
  const wError=lengthError/100+w*tError/100+32*EPS*w;
  unc.push(32*EPS*w*coefficientScale+wError*coefficientScale);
 }
 return {weight:sgn*sum(weights),neutralDeparture:sgn*sum(ratios),uncertainty:sum(unc)};
}
function ambient(p,height){
 const temperature=temperatureAt(p,height),w=integrate(p,0,height).weight,logPressureRatio=-p.gravityOverRT*w,logPressure=Math.log(p.surfacePressure)+logPressureRatio;
 const pressure=logPressureRatio>=-700?p.surfacePressure*Math.exp(logPressureRatio):expPositive(logPressure),logDensity=logPressure+Math.log(p.molarMass/(R*temperature)),density=expPositive(logDensity);
 return {height,temperature,pressure,logPressure,logPressureRatio,pressureRelativeChange:Math.expm1(logPressureRatio),density,logDensity,scaleHeight:temperature/p.gravityOverRT,dryLapseRate:p.dryLapseRate,pressureGradient:density===null?null:-p.gravity*density};
}
export function dryAtmosphereState(settings={},height=0){return ambient(atmosphericParameters(settings),height)}
export function dryAtmosphereProfile(settings={},heights=[0,1000,5000]){
 const p=atmosphericParameters(settings);require(Array.isArray(heights)&&heights.length<=4096,'Invalid sample heights');
 return Array.from(heights,h=>ambient(p,h));
}
/** Instantaneous buoyancy of a dry parcel in pressure equilibrium, with
 * prescribed height (not a trajectory or terminal velocity). */
export function dryAdiabaticParcel(settings={},from=0,to=1000,initialTemperature=undefined){
 const p=atmosphericParameters(settings),initialAmbient=ambient(p,from),endAmbient=ambient(p,to),T0=initialTemperature===undefined?initialAmbient.temperature:initialTemperature;
 require(bound(T0,100,2000),'Invalid initial parcel temperature');
 const integral=integrate(p,from,to),logPressureChange=-p.gravityOverRT*integral.weight,logParcelTemperatureChange=((p.gamma-1)/p.gamma)*logPressureChange;
 const parcelTemperature=T0*Math.exp(logParcelTemperatureChange);
 require(bound(parcelTemperature,1e-6,1e6),'Parcel outside representable dry model temperature');
 const departure0=logRatio(initialAmbient.temperature,T0);
 const departure=sum([departure0,integral.neutralDeparture]);
 const initialProfileError=initialTemperature!==undefined&&from!==0&&T0!==initialAmbient.temperature?64*EPS*(p.profile.length+1):0;
 const error=integral.uncertainty+32*EPS*Math.abs(departure0)+initialProfileError;
 // Exactly identical initial ambient at identical height is neutral.
 const exactNeutral=from===to&&T0===initialAmbient.temperature;
 const resolved=exactNeutral||Math.abs(departure)*1e-3>error||error===0;
 const temperatureRatioMinusOne=Math.expm1(departure);
 const parcelDensity=expPositive(endAmbient.logPressure+Math.log(p.molarMass/(R*parcelTemperature)));
 const buoyantAcceleration=resolved?p.gravity*temperatureRatioMinusOne:null;
 return {from,to,initialTemperature:T0,initialAmbient,endAmbient,parcelTemperature,parcelDensity,logPressureChange,logParcelTemperatureChange,logTemperatureRatio:resolved?departure:null,rawLogTemperatureRatio:departure,temperatureContrastErrorScale:error,buoyancyResolution:resolved?'resolved':'near-neutral-unresolved',buoyantAcceleration,buoyancyDirection:buoyantAcceleration===null?'unresolved':buoyantAcceleration>0?'up':buoyantAcceleration<0?'down':'neutral',dryLapseRate:p.dryLapseRate};
}
/** Confined one-dimensional height distribution at uniform temperature,
 * gravitational Boltzmann factor, continuous configurational normalization
 * (units m), not a complete molecular partition function. */
export function isothermalHeightDistribution({temperature=288.15,molarMass=.0289647,gravity=9.80665,heightLimit=10000}={},height=0){
 require(bound(temperature,100,2000)&&bound(molarMass,.001,.2)&&bound(gravity,.001,100)&&bound(heightLimit,.001,1e6)&&bound(height,0,heightLimit),'Invalid confined height distribution');
 const H=R*temperature/(molarMass*gravity),x=heightLimit/H,normalizer=H*(-Math.expm1(-x)),logFactor=-height/H;
 const y=-logFactor,cdf=height===heightLimit?1:y<.01?(height/normalizer)*(y===0?1:-Math.expm1(-y)/y):-Math.expm1(logFactor)/(-Math.expm1(-x));
 let meanFraction,varianceFraction;
 if(x<.01){const q=x*x;meanFraction=.5-x*(1/12-q*(1/720-q/30240));varianceFraction=1/12-q*(1/240-q*(1/6048-q/172800));}
 else {const e=Math.exp(-x),den=-Math.expm1(-x);meanFraction=1/x-e/den;varianceFraction=1/(x*x)-e/(den*den);}
 return {height,heightLimit,scaleHeight:H,logBoltzmannFactor:logFactor,boltzmannFactor:expPositive(logFactor),normalizer,logDensity:logFactor-Math.log(normalizer),density:expPositive(logFactor-Math.log(normalizer)),cdf,meanHeight:heightLimit*meanFraction,varianceHeight:heightLimit**2*varianceFraction};
}
