// Finite bounded independent two-state spins. Exact counts are decimal
// strings; all energies are in positive fixed level-gap units Δ.
import {equilibriumParamagnet} from './canonical-thermodynamics.js';
const check=(p,s)=>{if(!p)throw new RangeError(s)};
const int=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
function row(n){const a=[1n];for(let k=0;k<n;k++)a.push(a[k]*BigInt(n-k)/BigInt(k+1));return a;}
function logRatio(a,b){check(a>0n&&b>0n,'Positive multiplicities required');if(a===b)return 0;return a>b?Math.log1p(Number(a-b)/Number(b)):-Math.log1p(Number(b-a)/Number(a));}
function betaInfo(b){return b===null?{betaGap:null,temperatureOverGap:null,status:'unavailable'}:b===0?{betaGap:0,temperatureOverGap:null,status:'zero-inverse-temperature'}:{betaGap:b,temperatureOverGap:1/b,status:b>0?'positive':'negative'};}
function differences(a,k){return {forward:betaInfo(k+1<a.length?logRatio(a[k+1],a[k]):null),backward:betaInfo(k>0?logRatio(a[k],a[k-1]):null),centered:betaInfo(k>0&&k+1<a.length?logRatio(a[k+1],a[k-1])/2:null)};}
export function isolatedSpinMicrocanonical({spins:n,excitations:k}={}){
 check(int(n,1,120)&&int(k,0,n),'Bounded finite spin count');
 const shell=row(n);let s=0n;const volume=shell.map(v=>{s+=v;return s;}),total=1n<<BigInt(n);
 check(s===total,'Exact state count mismatch');
 const Omega=shell[k],Gamma=volume[k],tail=total-Gamma;
 return {spins:n,excitations:k,energyGapUnits:k-n/2,meanSpin:(n-2*k)/n,populationInverted:2*k>n,shellMultiplicity:Omega.toString(),volumeMultiplicity:Gamma.toString(),totalMultiplicity:total.toString(),excludedHigherMultiplicity:tail.toString(),shellEntropyOverKB:Math.log(Number(Omega)),volumeEntropyOverKB:Math.log(Number(Gamma)),volumeEntropyDeficit:logRatio(total,Gamma),shellInverseTemperature:differences(shell,k),volumeInverseTemperature:differences(volume,k)};
}
function change(a,b){if(a===null)return {deltaEntropyOverKB:null,status:'unavailable'};return {deltaEntropyOverKB:logRatio(a,b),status:a>b?'multiplicity-increases':a<b?'multiplicity-decreases':'equal-multiplicity'};}
export function isolatedSpinExchange({spinsA:nA,spinsB:nB,totalExcitations:k}={}){
 check(int(nA,1,119)&&int(nB,1,119)&&nA+nB<=120&&int(k,0,nA+nB),'Bounded isolated equal-gap exchange');
 const N=nA+nB,a=row(nA),b=row(nB),den=row(N)[k],lo=Math.max(0,k-nB),hi=Math.min(nA,k),weights=Array.from({length:hi-lo+1},(_,i)=>a[i+lo]*b[k-i-lo]),total=weights.reduce((s,v)=>s+v,0n);
 check(total===den,'Exact partition count mismatch');
 const max=weights.reduce((s,w)=>w>s?w:s,0n),modes=[];
 const states=weights.map((w,i)=>{const j=lo+i;if(w===max)modes.push(j);return {excitationsA:j,excitationsB:k-j,multiplicity:w.toString(),probability:Number(w)/Number(den),entropyOverKB:Math.log(Number(w)),towardA:change(i+1<weights.length?weights[i+1]:null,w),towardB:change(i>0?weights[i-1]:null,w)};});
 const meanA=k*nA/N,varianceA=k*(N-k)*nA*nB/(N*N*(N-1));
 return {spinsA:nA,spinsB:nB,totalExcitations:k,minimumExcitationsA:lo,maximumExcitationsA:hi,totalMultiplicity:den.toString(),enumeratedMultiplicity:total.toString(),modesA:modes,meanExcitationsA:meanA,meanNumerator:k*nA,meanDenominator:N,varianceExcitationsA:varianceA,states};
}
export function boundedCanonicalSpinBeta({spins:n,betaGap:b}={}){
 check(int(n,1,120)&&typeof b==='number'&&Number.isFinite(b)&&b>=-100&&b<=100&&(b===0||Math.abs(b)>=1e-100),'Bounded signed reduced inverse temperature');
 // Parameter mapping uses the parent positive-temperature probability law
 // with signed reduced field b/2. The physical Hamiltonian here stays fixed.
 const p=equilibriumParamagnet({field:b/2,moment:1,kT:1,spins:n}),a=Math.abs(b),t=b/2,exc=p.perSpin.probDown,ground=p.perSpin.probUp,rel=Math.log1p(2*Math.sinh(t/2)**2),energy=b===0?0:-n/2*Math.tanh(t),variance=n*exc*ground;
 const thermalTailLog=Math.log1p(Math.exp(-a)),entropy=n*(thermalTailLog+a/(1+Math.exp(a))),deficit=a<1?n*(t*Math.tanh(t)-rel):n*Math.LN2-entropy;
 return {spins:n,betaGap:b,temperature:betaInfo(b),populationInverted:b<0,excitedProbability:exc,groundProbability:ground,logExcitedProbability:p.perSpin.logProbDown,logGroundProbability:p.perSpin.logProbUp,meanExcitations:n*exc,meanGround:n*ground,meanEnergyGapUnits:energy,energyVarianceGapSquared:variance,partitionLog:p.total.logZ,relativeLogPartitionAtBetaZero:n*rel,logPartitionRelativeToDominantLevel:n*thermalTailLog,entropyOverKB:entropy,entropyDeficitOverKB:deficit,heatCapacityOverKB:b*b*variance,freeEnergyOverGap:b===0?null:-p.total.logZ/b};
}
