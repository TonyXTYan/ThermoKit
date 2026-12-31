// Finite energy shells of distinguishable independent harmonic modes.
// Integer weights in a common excitation-energy unit ε; entropy in kB.
import {einsteinCanonical} from './canonical-thermodynamics.js';
import {multiplicity} from './entropy.js';
const MAXQ=192,MAXMODES=24,MAXW=64,EPS=Number.EPSILON;
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
function inputs(weights,q){check(Array.isArray(weights)&&int(weights.length,1,MAXMODES)&&Array.from(weights).every(w=>int(w,1,MAXW))&&int(q,0,MAXQ),'Invalid commensurate harmonic modes or shell');return [...weights]}
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
function logsum(xs){const m=Math.max(...xs);return m===-Infinity?m:m+Math.log(sum(xs.map(x=>Math.exp(x-m))))}
function counts(w,q){const a=Array(q+1).fill(0n);a[0]=1n;for(const x of w)for(let i=x;i<=q;i++)a[i]+=a[i-x];return a}
function logRatio(a,b){if(a===0n||b===0n)return null;const d=Number(a-b)/Number(b);return d>-.5?Math.log1p(d):Math.log(Number(a)/Number(b))}
const strings=a=>a.map(String);
function distribution(c,total){const probability=c.map(x=>Number(x)/Number(total));return {counts:strings(c),probability}}
export function harmonicShell({weights,excitation,splitIndex=null}={}){
 const w=inputs(weights,excitation),q=excitation;
 check(splitIndex===null||int(splitIndex,0,w.length),'Invalid subsystem split');
 const all=counts(w,Math.min(MAXQ,q+1)),omega=all[q];
 const shellCount=String(omega),neighbors=[q>0?String(all[q-1]):null,q<MAXQ?String(all[q+1]):null];
 if(!omega)return {weights:w,excitation:q,shellCount,reachable:false,entropy:null,neighbors,betaBackward:null,betaForward:null,marginals:null,subsystem:null,equalWeightReference:null};
 const entropy=Math.log(Number(omega)),marginals=w.map((v,j)=>{
  const others=counts(w.filter((_,i)=>i!==j),q),c=Array.from({length:Math.floor(q/v)+1},(_,n)=>others[q-v*n]);
  let first=0n,second=0n;for(let n=0;n<c.length;n++){first+=BigInt(n)*c[n];second+=BigInt(n*n)*c[n]}
  const mean=Number(first)/Number(omega),variance=sum(c.map((x,n)=>Number(x)/Number(omega)*(n-mean)**2));
  return {weight:v,...distribution(c,omega),occupationNumerator:String(first),occupationSecondNumerator:String(second),meanOccupation:mean,varianceOccupation:variance,meanExcitation:v*mean};
 });
 let subsystem=null;
 if(splitIndex!==null){
  const a=counts(w.slice(0,splitIndex),q),b=counts(w.slice(splitIndex),q),c=a.map((x,e)=>x*b[q-e]);
  let numerator=0n;for(let i=0;i<c.length;i++)numerator+=BigInt(i)*c[i];
  subsystem={splitIndex,...distribution(c,omega),excitationNumerator:String(numerator),meanExcitation:Number(numerator)/Number(omega)};
 }
 return {weights:w,excitation:q,shellCount,reachable:true,entropy,neighbors,betaBackward:q>0?logRatio(omega,all[q-1]):null,betaForward:q<MAXQ?logRatio(all[q+1],omega):null,marginals,subsystem,equalWeightReference:w.every(x=>x===w[0])?String(multiplicity(w.length,q/w[0])):null};
}
export function harmonicShellCounts(weights,maxExcitation){return strings(counts(inputs(weights,maxExcitation),maxExcitation))}
export function harmonicCanonicalSpectrum({weights,maxExcitation,kT}={}){
 const w=inputs(weights,maxExcitation),q=maxExcitation;
 check(Number.isFinite(kT)&&kT>=.25&&kT<=1e6,'Positive reduced thermal energy outside supported range');
 const groups=[...new Set(w)].sort((a,b)=>a-b).map(spacing=>einsteinCanonical({spacing,kT,modes:w.filter(x=>x===spacing).length}));
 const total=k=>sum(groups.map(x=>x.total[k]));
 const logZThermal=total('logZThermal'),zeroPointEnergy=sum(w)/2,thermalEnergy=total('thermalEnergy'),entropy=total('entropy'),heatCapacity=total('heatCapacity');
 const zp=zeroPointEnergy/kT,rawLogZ=logZThermal-zp,rawFreeEnergy=zeroPointEnergy-kT*logZThermal;
 const absoluteResolved=Math.abs(rawLogZ)>1e-10*(logZThermal+zp)&&Math.abs(rawFreeEnergy)>1e-10*(zeroPointEnergy+kT*logZThermal);
 const c=counts(w,q),logProbability=c.map((n,e)=>n===0n?-Infinity:Math.log(Number(n))-e/kT-logZThermal);
 const rawLogCaptured=logsum(logProbability),error=64*EPS*(1+Math.abs(logZThermal)+q/kT+Math.log(q+1));
 check(rawLogCaptured<=error,'Unresolved canonical shell normalization');
 const logCaptured=Math.min(0,rawLogCaptured),capturedProbability=Math.exp(logCaptured),omittedProbability=rawLogCaptured< -1000*error?-Math.expm1(rawLogCaptured):null;
 // If sum of energies > q, at least one of M modes contributes > q/M.
 const logOmittedUpper=Math.min(0,logsum(w.map(v=>-v*(Math.floor(q/(w.length*v))+1)/kT)));
 return {weights:w,maxExcitation:q,kT,groups:groups.map(g=>({weight:g.spacing,modes:g.modes,meanOccupation:g.perMode.occupation})),shellCounts:strings(c),logProbability,probability:logProbability.map(Math.exp),logZThermal,zeroPointEnergy,thermalEnergy,meanEnergy:zeroPointEnergy+thermalEnergy,thermalFreeEnergy:-kT*logZThermal,entropy,heatCapacity,varianceExcitation:heatCapacity*kT*kT,absoluteResolved,rawLogZ,rawFreeEnergy,logZ:absoluteResolved?rawLogZ:null,freeEnergy:absoluteResolved?rawFreeEnergy:null,rawLogCaptured,logCaptured,capturedProbability,omittedProbability,logOmittedUpper,omittedUpper:Math.exp(logOmittedUpper),normalizationErrorScale:error,highTemperatureHeatCapacity:w.length};
}
