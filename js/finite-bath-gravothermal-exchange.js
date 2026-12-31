// Closed virtual two-reservoir quasistatic virial/positive-C comparison.
// Normalize temperature by initial sphere T0 and heat by K0=|C_s|T0.
import {virialSphere,virialEnergyExchange} from './gravitational-thermodynamics.js';
const E=Number.EPSILON;
const bound=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const nonnegative=(x,max)=>x===0||bound(x,1e-30,max);
const check=(b,m)=>{if(!b)throw new RangeError(m)};
function sum(xs){let e=[];for(let t of xs){const n=[];for(const x of e){const s=t+x,b=s-t,r=(t-(s-b))+(x-b);if(r)n.push(r);t=s}if(t)n.push(t);e=n}return e.reduce((a,b)=>a+b,0)}
function product(a,b){const p=a*b,aa=134217729*a,bb=134217729*b,h=aa-(aa-a),k=bb-(bb-b);return [p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k)]}
function log1pmx(x){if(Math.abs(x)>=.01)return Math.log1p(x)-x;let p=-x*x,s=p/2;for(let k=3;k<=14;k++){p*=-x;s+=p/k}return s}
function phi(x){return x===0?1:Math.expm1(x)/x}
function negative(xs){return xs.map(x=>-x)}
export function finiteBathGravothermalExchange({sphere={},model='virial',bathCapacityRatio=1,bathTemperatureRatio=.9,rate=.1,duration=1}={}){
 const c=bathCapacityRatio,b=bathTemperatureRatio;
 check(['virial','confined'].includes(model)&&bound(c,.1,10)&&bound(b,.1,10)&&nonnegative(rate,2)&&nonnegative(duration,100),'Invalid finite-bath model');
 const initialSphere=virialSphere(sphere),C=initialSphere.confinedGasHeatCapacity,T0=initialSphere.temperature,K0=initialSphere.kinetic,s=model==='virial'?-1:1;
 // dDelta/dt=rate*kappa*Delta, with kappa=-s-1/c; near c=1 use Sterbenz subtraction.
 const kappa=s===-1?(c-1)/c:-(1+1/c),growth=rate*kappa,classification=s===1?'stable':c<1?'stable':c>1?'unstable':'marginal';
 const delta0=1-b,x=rate*duration*kappa,rt=rate*duration;
 const J=delta0*rt*phi(x),Jerr=64*E*Math.abs(J)*(1+Math.abs(x));
 const initial={sphere:model==='virial'?initialSphere:null,matchedHeatCapacityMagnitude:C,starTemperature:T0,bathTemperature:T0*b,starTemperatureRatio:1,bathTemperatureRatio:b};
 const refusal=(reason)=>({model,status:'domain-limit-or-resolution',reason,classification,growthRate:growth,initial,final:null,requestedDuration:duration,elapsed:0});
 if(!Number.isFinite(J)||!Number.isFinite(Jerr))return refusal('transfer-overflow');
 const dtStar=-s*J,dtBath=J/c,starRatio=sum([1,dtStar]),bathRatio=sum([b,dtBath]);
 const starLow=sum([1,dtStar,-.1]),starHigh=sum([11,-1,-dtStar]);
 const cb=product(c,b),bathLow=sum([...cb,J,...negative(product(c,.01))]),bathHigh=sum([...product(c,100),...negative(cb),-J]);
 if(!bound(starRatio,.1,11)||!bound(bathRatio,.01,100)||starLow<Jerr||starHigh<Jerr||bathLow<Jerr||bathHigh<Jerr)return refusal('temperature-domain');
 let exchange=null;
 if(model==='virial'){
  if(J<-.9||J>10)return refusal('virial-transfer-domain');
  try{exchange=virialEnergyExchange(sphere,J)}catch(e){if(e instanceof RangeError)return refusal('virial-state-domain');throw e}
 }
 const logAbsTemperatureDifference=delta0===0?-Infinity:Math.log(Math.abs(delta0))+x;
 const directDelta=delta0*Math.exp(x),rawDelta=delta0!==0&&Math.abs(directDelta)<2.2250738585072014e-308?Math.sign(delta0)*Math.exp(logAbsTemperatureDifference):directDelta,differenceRatio=delta0===0?0:rawDelta===0?null:rawDelta;
 const dSterms=[J*delta0/b,s*log1pmx(dtStar),c*log1pmx(J/(c*b))];
 const entropyRaw=sum(dSterms);
 // Exact derivative dS/dJ=Delta/(Ts Tb), not a subtraction of two almost equal inverses.
 const derivativeError=(Math.abs(rawDelta)+(1+1/c)*Jerr)/((starRatio-Jerr)*(bathRatio-Jerr/c))*Jerr;
 const entropyError=derivativeError+128*E*sum(dSterms.map(Math.abs));
 const entropy=entropyError===0||Math.abs(entropyRaw)>1000*entropyError?entropyRaw:null;
 if(entropy!==null&&entropy<0)return refusal('entropy-resolution');
 const heat=-K0*J,bathHeat=K0*J;
 const directHeatRate=-K0*rate*rawDelta,logAbsHeatRate=delta0===0||rate===0?-Infinity:Math.log(K0)+Math.log(rate)+logAbsTemperatureDifference;
 const heatRateRaw=delta0!==0&&rate!==0&&(Math.abs(rawDelta)<2.2250738585072014e-308||Math.abs(directHeatRate)<2.2250738585072014e-308)?-Math.sign(delta0)*Math.exp(logAbsHeatRate):directHeatRate;
 const heatRate=delta0===0||rate===0?0:heatRateRaw===0?null:heatRateRaw;
 const logEntropyProductionRate=delta0===0||rate===0?-Infinity:Math.log(C)+Math.log(rate)+2*logAbsTemperatureDifference-Math.log(starRatio)-Math.log(bathRatio);
 const rawEntropyProductionRate=Math.exp(logEntropyProductionRate),entropyProductionRate=delta0===0||rate===0?0:rawEntropyProductionRate===0?null:rawEntropyProductionRate;
 const final={sphere:exchange?.final??null,starTemperature:exchange?.final.temperature??T0*starRatio,bathTemperature:T0*bathRatio,starTemperatureRatio:starRatio,bathTemperatureRatio:bathRatio};
 return {model,status:'complete',reason:null,classification,growthRate:growth,initial,final,requestedDuration:duration,elapsed:duration,bathCapacityRatio:c,normalizedRate:rate,transport:rate===0?'disabled':'active',
  signedExtractedFraction:J,transferErrorScale:Jerr,starTemperatureChangeRatio:dtStar,bathTemperatureChangeRatio:dtBath,starTemperatureChange:T0*dtStar,bathTemperatureChange:T0*dtBath,
  initialTemperatureDifferenceRatio:delta0,rawTemperatureDifferenceRatio:rawDelta,temperatureDifferenceRatio:differenceRatio,logAbsTemperatureDifference,
  starEnergyChange:heat,bathEnergyChange:bathHeat,energyResidual:0,rawStarHeatRate:heatRateRaw,starHeatRate:heatRate,logAbsHeatRate,rawEntropyProductionRate,entropyProductionRate,logEntropyProductionRate,
  rawEntropyChangeOverCapacity:entropyRaw,entropyErrorScale:entropyError,entropyChangeOverCapacity:entropy,entropyChange:entropy===null?null:C*entropy,
  starHeatCapacity:s*C,bathHeatCapacity:c*C,starInitialEnergy:model==='virial'?initialSphere.totalEnergy:K0};
}
