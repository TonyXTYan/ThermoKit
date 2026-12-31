// Finite grand-canonical modes and SI continuum photon equilibrium. No
// massive-particle continuum density of states or canonical fixed-N solver.
import {quantumMode,photonSpectrum} from './quantum-modes.js';
import {radiation} from './radiation.js';
const EPS=Number.EPSILON;
const K_B=1.380649e-23,H_PLANCK=6.62607015e-34,C_LIGHT=299792458,ZETA3=1.2020569031595942854;
const bounds=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
function require(v,m){if(!v)throw new RangeError(m)}
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
function logsum(xs){if(!xs.length)return -Infinity;const m=Math.max(...xs);return m===-Infinity?m:m+Math.log(sum(xs.map(x=>Math.exp(x-m))))}
function logadd(a,b){const m=Math.max(a,b);return m===-Infinity?m:m+Math.log1p(Math.exp(Math.min(a,b)-m))}
const value=log=>Math.exp(log);
function twoDiff(a,b){let x=a-b,z=x-a;return [x,(a-(x-z))-(b+z)]}
function twoProduct(a,b){const p=a*b,s=134217729,ca=s*a,cb=s*b,ah=ca-(ca-a),bh=cb-(cb-b),al=a-ah,bl=b-bh;return [p,((ah*bh-p)+ah*bl+al*bh)+al*bl]}
function parse(settings){
 const {statistics,levels,kT}=settings??{};
 require(['bose','fermi','classical'].includes(statistics)&&Array.isArray(levels)&&levels.length>=1&&levels.length<=256&&bounds(kT,1e-100,1e100),'Invalid finite gas settings');
 const list=Array.from(levels,l=>{require(l&&bounds(l.energy,-1e100,1e100)&&Number.isSafeInteger(l.degeneracy??1)&&bounds(l.degeneracy??1,1,1e6),'Invalid energy or degeneracy');return {energy:l.energy,degeneracy:l.degeneracy??1}});
 const minimum=Math.min(...list.map(l=>l.energy)),capacity=list.reduce((s,l)=>s+l.degeneracy,0);
 for(const l of list){l.difference=twoDiff(l.energy,minimum);l.absoluteGap=sum(l.difference);l.logAbsoluteGap=l.energy===minimum?-Infinity:Math.log(l.absoluteGap);l.gap=sum(l.difference.map(x=>x/kT));require(bounds(l.gap,0,1e6),'Reduced energy span exceeds bounded reference domain');}
 return {statistics,kT,list,minimum,capacity};
}
// Log per orbital properties retain aggregated cold tails. Native
// quantumMode is reused for the ordinary occupation/log-partition path.
function orbital(stat,x,entropyFactor=1+x){
 if(stat==='bose'){
  require(x>0,'Bose chemical potential must be strictly below ground');
  const meanLog=-x-Math.log(-Math.expm1(-x)),varianceLog=meanLog-Math.log(-Math.expm1(-x));
  const native=quantumMode({statistics:'bose',x}),logXiLog=x>40?-x:Math.log(native.logZ);
  return {mean:native.mean,variance:native.variance,logXi:native.logZ,meanLog,varianceLog,logXiLog,holeLog:null,entropyLog:logadd(Math.log(x)+meanLog,logXiLog),entropySign:1};
 }
 if(stat==='fermi'){
  const a=Math.abs(x),q=Math.exp(-a),d=Math.log1p(q),meanLog=-Math.max(x,0)-d,holeLog=-Math.max(-x,0)-d,varianceLog=meanLog+holeLog;
  const native=quantumMode({statistics:'fermi',x}),softLog=a>40?-a:Math.log(d),logXiLog=x<0?logadd(Math.log(-x),softLog):softLog;
  return {mean:native.mean,variance:native.variance,logXi:native.logZ,meanLog,holeLog,varianceLog,logXiLog,entropyLog:logadd(softLog,a===0?-Infinity:Math.log(a)-a-d),entropySign:1};
 }
 const meanLog=-x,sign=Math.sign(entropyFactor);
 require(meanLog<=100,'Classical occupation exceeds bounded reference domain');
 return {mean:value(meanLog),variance:value(meanLog),logXi:value(meanLog),meanLog,varianceLog:meanLog,logXiLog:meanLog,holeLog:null,entropyLog:sign===0?-Infinity:meanLog+Math.log(Math.abs(entropyFactor)),entropySign:sign};
}
function orbitalX(p,l,coordinate){
 if(p.statistics==='bose')return l.gap+Math.exp(coordinate);
 // Preserve small E−μ by subtracting the exact product reducedMu*kT
 // before dividing; no subtraction of rounded absolute chemical potential.
 const m=twoProduct(coordinate,p.kT);
 return sum([...l.difference,-m[0],-m[1]])/p.kT;
}
function moments(p,coordinate){
 const bose=p.statistics==='bose';
 require(bounds(coordinate,bose?-40:-1e6,bose?Math.log(1e6):1e6),'Reduced chemical coordinate outside bounded domain');
 const modes=p.list.map(l=>{const x=orbitalX(p,l,coordinate),m=p.statistics==='classical'?twoProduct(coordinate,p.kT):null,entropyFactor=m===null?1+x:sum([p.kT,...l.difference,-m[0],-m[1]])/p.kT,o=orbital(p.statistics,x,entropyFactor),g=Math.log(l.degeneracy);return {...l,x,...o,g,logCount:g+o.meanLog,logVariance:g+o.varianceLog};});
 const logNumber=logsum(modes.map(m=>m.logCount)),logVariance=logsum(modes.map(m=>m.logVariance));
 const logHoles=p.statistics==='fermi'?logsum(modes.map(m=>m.g+m.holeLog)):null;
 return {modes,logNumber,logVariance,logHoles};
}
function signedSum(terms,logs){
 const scaleLog=logsum(logs);
 if(scaleLog===-Infinity)return {value:0,logAbs:-Infinity,sign:0};
 const relative=sum(terms.map((sgn,i)=>sgn*Math.exp(logs[i]-scaleLog)));
 // A small result compared with absolute summands cannot be labelled a
 // resolved signed quantity by a compensated binary64 sum alone.
 const finiteLogs=logs.filter(Number.isFinite);
 const error=64*EPS*(1+Math.abs(scaleLog)+Math.max(...finiteLogs.map(Math.abs)));
 if(Math.abs(relative)*1e-3<=error)return {value:null,logAbs:null,sign:null};
 const logAbs=scaleLog+Math.log(Math.abs(relative));return {value:Math.sign(relative)*value(logAbs),logAbs,sign:Math.sign(relative)};
}
function result(p,coordinate,m){
 const {modes,logNumber,logVariance,logHoles}=m,number=p.statistics==='fermi'?Math.min(p.capacity,value(logNumber)):value(logNumber),numberVariance=value(logVariance);
 const energyLog=logsum(modes.filter(x=>x.energy!==p.minimum).map(x=>x.logCount+x.logAbsoluteGap));
 const absolute=signedSum(modes.map(x=>Math.sign(x.energy)),modes.map(x=>x.energy===0?-Infinity:x.logCount+Math.log(Math.abs(x.energy))));
 const entropy=signedSum(modes.map(x=>x.entropySign),modes.map(x=>x.g+x.entropyLog));
 const logXiLog=logsum(modes.map(x=>x.g+x.logXiLog)),logXi=value(logXiLog);
 // Pairwise form of the centered weighted variance: Σ_{i<j} wi wj
 // (Ei−Ej)^2 / Σw. It retains dilute tails even if the variance-weighted
 // center would round to a dominant level.
 const heatTerms=[];
 for(let i=0;i<modes.length;i++)for(let j=0;j<i;j++){
  const diff=sum(twoDiff(modes[i].energy,modes[j].energy));
  if(diff!==0)heatTerms.push(modes[i].logVariance+modes[j].logVariance-logVariance+2*(Math.log(Math.abs(diff))-Math.log(p.kT)));
 }
 const heatLog=logsum(heatTerms);
 const absoluteVarianceLog=logsum(modes.filter(x=>x.energy!==0).map(x=>x.logVariance+2*Math.log(Math.abs(x.energy))));
 const relativeCovLog=logsum(modes.filter(x=>x.energy!==p.minimum).map(x=>x.logVariance+x.logAbsoluteGap));
 const relativeVarianceLog=logsum(modes.filter(x=>x.energy!==p.minimum).map(x=>x.logVariance+2*x.logAbsoluteGap));
 const groundLog=logsum(modes.filter(x=>x.energy===p.minimum).map(x=>x.logCount)),reducedMu=p.statistics==='bose'?-Math.exp(coordinate):coordinate;
 const muProduct=twoProduct(reducedMu,p.kT),absoluteMu=sum([p.minimum,...muProduct]);
 const mu=p.statistics==='bose'&&Math.abs(absoluteMu)<=64*EPS*Math.max(Math.abs(p.minimum),Math.abs(muProduct[0]))?null:absoluteMu;
 const dilute=modes.every(x=>x.meanLog<=Math.log(.01));
 return {statistics:p.statistics,kT:p.kT,groundEnergy:p.minimum,reducedMu,logReducedGap:p.statistics==='bose'?coordinate:null,mu,muResolution:mu===null?'unresolved-cancellation':'resolved',ensemble:'grand-canonical',capacity:p.statistics==='fermi'?p.capacity:null,meanNumber:number,logMeanNumber:logNumber,holeCount:logHoles===null?null:Math.min(p.capacity,value(logHoles)),logHoleCount:logHoles,numberVariance,logNumberVariance:logVariance,numberResponse:value(logVariance-Math.log(p.kT)),meanEnergyAboveGround:value(energyLog),logMeanEnergyAboveGround:energyLog,meanEnergy:absolute.value,logAbsMeanEnergy:absolute.logAbs,energyResolution:absolute.value===null?'unresolved-cancellation':'resolved',energyVariance:value(absoluteVarianceLog),relativeEnergyVariance:value(relativeVarianceLog),logRelativeEnergyVariance:relativeVarianceLog,relativeNumberEnergyCovariance:value(relativeCovLog),logRelativeNumberEnergyCovariance:relativeCovLog,fixedMeanHeatCapacityOverKb:value(heatLog),logFixedMeanHeatCapacityOverKb:heatLog,entropyOverKb:entropy.value,logAbsEntropyOverKb:entropy.logAbs,entropyResolution:entropy.value===null?'unresolved-cancellation':'resolved',logXi,logLogXi:logXiLog,grandPotential:-value(logXiLog+Math.log(p.kT)),groundFraction:Math.min(1,Math.exp(groundLog-logNumber)),diluteClassicalApproximation:dilute,levels:modes.map(x=>({energy:x.energy,degeneracy:x.degeneracy,reducedEnergy:x.x,meanPerOrbital:x.mean,variancePerOrbital:x.variance,logMeanPerOrbital:x.meanLog,logVariancePerOrbital:x.varianceLog,meanCount:p.statistics==='fermi'?Math.min(x.degeneracy,value(x.logCount)):value(x.logCount),logMeanCount:x.logCount,logXiPerOrbital:x.logXi,logHolePerOrbital:x.holeLog}))};
}
export function finiteGrandGas(settings={}){
 const p=parse(settings),coordinate=p.statistics==='bose'?settings.logReducedGap:settings.reducedMu;return result(p,coordinate,moments(p,coordinate));
}
/** Fix grand mean, not canonical particle number. Bisection is in log
 * BE pole gap or reduced μ; FD high filling solves holes rather than
 * subtracting rounded occupations from full capacity. */
export function solveFiniteGrandMean(settings={},target){
 const p=parse(settings);require(bounds(target,1e-200,1e12)&&(p.statistics!=='fermi'||target<p.capacity),'Target outside finite grand mean domain');
 const holes=p.statistics==='fermi'&&target>p.capacity/2,logTarget=Math.log(holes?p.capacity-target:target),bose=p.statistics==='bose';
 if(p.statistics==='classical'){
  const weights=p.list.map(l=>l.energy===p.minimum?l.degeneracy:Math.exp(Math.log(l.degeneracy)-l.gap));
  const z=sum(weights),delta=sum([target,...weights.map(w=>-w)])/z;
  const coordinate=Math.abs(delta)<.5?Math.log1p(delta):logTarget-Math.log(z),m=moments(p,coordinate),residual=m.logNumber-logTarget;
  const uncertain=64*EPS*sum(weights.filter((_,i)=>p.list[i].energy!==p.minimum))/z;
  const resolved=uncertain===0||Math.abs(coordinate)*1e-3>uncertain;
  return {status:resolved?'resolved':'unresolved-precision',state:resolved?result(p,coordinate,m):null,coordinate,bracket:[coordinate,coordinate],logResidual:residual,coordinateUncertainty:uncertain,iterations:0,solvesHoles:false,target};
 }
 let lo=bose?-40:-1e6,hi=bose?Math.log(1e6):1e6;
 const metric=m=>holes?m.logHoles:m.logNumber;
 const residual=m=>(bose||holes?-1:1)*(metric(m)-logTarget);
 if(residual(moments(p,lo))>0||residual(moments(p,hi))<0)return {status:'unresolved-outside-bracket',state:null,coordinate:null,bracket:[lo,hi],logResidual:null,iterations:0,solvesHoles:holes,target};
 let mid=lo,m=moments(p,mid),iterations=0;
 for(;iterations<160;iterations++){
  mid=lo+(hi-lo)/2;m=moments(p,mid);const r=residual(m);
  if(mid===lo||mid===hi||r===0)break;
  if(r<0)lo=mid;else hi=mid;
 }
 const lr=metric(m)-logTarget,relativeSlope=Math.exp(m.logVariance-metric(m)+(bose?mid:0));
 // Binary64 count/log comparison cannot identify a root on a plateau.
 const uncertainty=64*EPS*Math.max(1,Math.abs(logTarget))/relativeSlope;
 const resolved=Number.isFinite(uncertainty)&&uncertainty<=1e-7&&Math.abs(lr)<=1e-9;
 return {status:resolved?'resolved':'unresolved-plateau-or-precision',state:resolved?result(p,mid,m):null,coordinate:mid,bracket:[lo,hi],logResidual:lr,coordinateUncertainty:Number.isFinite(uncertainty)?uncertainty:null,iterations,solvesHoles:holes,target};
}
// Cavity equilibrium continuum; two transverse polarizations, zero μ,
// vacuum subtraction; SI units. The existing radiation flux gives σT⁴.
const A_RAD=8*Math.PI**5*K_B**4/(15*H_PLANCK**3*C_LIGHT**3);
const N_COEFF=16*Math.PI*ZETA3*(K_B/(H_PLANCK*C_LIGHT))**3;
export function photonCavityEquilibrium({T=300,V=1}={}){
 require(bounds(T,1e-3,1e8)&&bounds(V,1e-18,1e18),'Invalid photon cavity domain');
 const u=A_RAD*T**4,p=u/3,U=u*V,numberDensity=N_COEFF*T**3,N=numberDensity*V,entropy=4*U/(3*T),F=-U/3,logXi=U/(3*K_B*T),heatCapacity=4*U/T;
 return {T,V,chemicalPotential:0,energyDensity:u,pressure:p,U,numberDensity,N,entropy,F,logXi,heatCapacity,exitance:C_LIGHT*u/4,blackbodyExitance:radiation({T,wavelength:1}).flux,energyVariance:K_B*T*T*heatCapacity,numberVariance:Math.PI**2/(6*ZETA3)*N};
}
export function photonCavitySpectrum(settings={},frequency){return photonSpectrum({T:settings.T??300,frequency});}
export function photonAdiabaticExpansion(settings={},finalVolume){
 const initial=photonCavityEquilibrium(settings);require(bounds(finalVolume,1e-18,1e18),'Invalid final cavity volume');
 const ratio=(finalVolume-initial.V)/initial.V,logRatio=Math.abs(ratio)<.5?Math.log1p(ratio):Math.log(finalVolume/initial.V);
 const final=photonCavityEquilibrium({T:initial.T*Math.exp(-logRatio/3),V:finalVolume}),work=-initial.U*Math.expm1(-logRatio/3);
 return {initial,final,work,heat:0,deltaU:-work,deltaEntropy:0,deltaMeanNumber:0,logTemperatureRatio:-logRatio/3};
}
/** Energy-weighted direction moments (not wall collision impulses).
 * A single +z beam has zz=1 and outgoing-normal flux fraction 1. */
// Non-overlapping expansion for signed direction cross-moments. Scaling by
// a power of two avoids spurious absolute-weight underflow. Each weighted
// triple product is decomposed before accumulating cancellation.
function expansion(){const partials=[];return {
 add(v){let x=v,j=0;for(let y of partials){if(Math.abs(x)<Math.abs(y))[x,y]=[y,x];const hi=x+y,lo=y-(hi-x);if(lo!==0)partials[j++]=lo;x=hi;}partials.length=j;if(x!==0)partials.push(x);},
 value(){return sum(partials);}
};}
function triple(w,x,y){const [p,e]=twoProduct(w,x);return [...twoProduct(p,y),...twoProduct(e,y)];}
export function photonDirectionMoments(samples){
 require(Array.isArray(samples)&&samples.length>=1&&samples.length<=65536,'Invalid direction sample list');
 let maximum=0;
 for(const s of samples){require(s&&Array.isArray(s.direction)&&s.direction.length===3&&Array.from(s.direction).every(x=>bounds(x,-1,1))&&bounds(s.weight??1,1e-100,1e100),'Invalid directional sample');
  const [x,y,z]=s.direction;require(Math.abs(x*x+y*y+z*z-1)<=1e-10,'Expected unit direction');maximum=Math.max(maximum,s.weight??1);}
 const scale=2**Math.floor(Math.log2(maximum)),acc=Array.from({length:8},expansion),underflow=[false,false,false],positiveUnderflow=[false,false,false,false];
 for(const s of samples){const [x,y,z]=s.direction,w=(s.weight??1)/scale;
  acc[0].add(w);
  const pairs=[[x,x],[y,y],[z,z],[x,y],[x,z],[y,z]];
  for(let i=0;i<pairs.length;i++){const [a,b]=pairs[i];for(const term of triple(w,a,b))acc[i+1].add(term);
   if(a!==0&&b!==0&&(Math.abs(w*a)<2.2250738585072014e-308||Math.abs(w*a*b)<2.2250738585072014e-308)){if(i>=3)underflow[i-3]=true;else positiveUnderflow[i]=true;}}
  for(const term of twoProduct(w,Math.max(z,0)))acc[7].add(term);if(z>0&&w*z<2.2250738585072014e-308)positiveUnderflow[3]=true;
 }
 const total=acc[0].value(),vals=acc.slice(1).map(a=>a.value()/total);
 // Positive individual products may underflow while their normalized sum
 // is representable. Log-aggregate before rounding if expansion is tiny.
 for(let i=0;i<4;i++){const idx=i===3?6:i;if(positiveUnderflow[i]&&Math.abs(vals[idx])<=8*samples.length*Number.MIN_VALUE/total){
  const logs=samples.map(s=>{const x=i===3?Math.max(s.direction[2],0):Math.abs(s.direction[i]);return x===0?-Infinity:Math.log((s.weight??1)/scale)+(i===3?1:2)*Math.log(x);});
  vals[idx]=Math.exp(logsum(logs)-Math.log(total));
 }}
 const signed=vals.slice(3,6).map((v,i)=>underflow[i]&&Math.abs(v)<=8*samples.length*Number.MIN_VALUE/total?null:v);
 return {count:samples.length,xx:vals[0],yy:vals[1],zz:vals[2],xy:signed[0],xz:signed[1],yz:signed[2],crossResolution:signed.some(x=>x===null)?'underflow-unresolved':'resolved',outgoingFluxFraction:vals[6]};
}
export function photonIsotropicMoments(polar=64,azimuth=16){
 require(Number.isSafeInteger(polar)&&polar>=4&&polar<=256&&polar%2===0&&Number.isSafeInteger(azimuth)&&azimuth>=4&&azimuth<=256&&azimuth%2===0,'Invalid even angular resolution');
 const samples=[];for(let i=0;i<polar;i++){const z=-1+(2*i+1)/polar,r=Math.sqrt(1-z*z);for(let j=0;j<azimuth;j++){const a=2*Math.PI*j/azimuth;samples.push({direction:[r*Math.cos(a),r*Math.sin(a),z]});}}
 return photonDirectionMoments(samples);
}
