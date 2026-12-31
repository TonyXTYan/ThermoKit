import {reversibleMicrostateKernel} from './reversible-microstate-sampling.js';
const MAX_DEN=1n<<100n,MAX_JOINT=1n<<120n;
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const dense=(a,n)=>Array.isArray(a)&&a.length===n&&Array.from({length:n},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const isum=a=>a.reduce((s,x)=>s+x,0n);
const fsum=a=>{let s=0,c=0;for(const x of a){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c};
const ratio=(a,b)=>Number(a)/Number(b);
function gcd(a,b){while(b){const r=a%b;a=b;b=r}return a}
function reduced(nums,den){
 check(isum(nums)===den&&den>0n,'Exact probability mass invariant failed');
 const g=nums.reduce(gcd,den),d=den/g;
 check(d<=MAX_DEN,'Exact reduced probability denominator exceeds 2^100');
 return {nums:nums.map(x=>x/g),den:d};
}
// Generalized KL on exact same-denominator nonnegative weights. The
// near-equality branch evaluates (1+d)log(1+d)-d without cancellation.
function klTerm(a,b,den){
 if(a===b)return 0;
 if(a===0n)return ratio(b,den);
 check(b>0n,'Positive path/target mass outside reverse support');
 const delta=ratio(a-b,b),q=ratio(b,den);
 if(Math.abs(delta)<.01){
  let power=delta*delta,v=power/2;
  for(let k=3;k<=14;k++){power*=-delta;v+=power/(k*(k-1))}
  return q*v;
 }
 const l=delta>-.5?Math.log1p(delta):Math.log(ratio(a,b));
 const v=ratio(a,den)*l-ratio(a-b,den);
 check(Number.isFinite(v)&&v>=0,'Generalized KL term unresolved');return v;
}
function diagnostics(p,target,targetSum){
 const {nums,den}=p,common=den*targetSum;
 const probability=nums.map(x=>ratio(x,den));
 const kl=fsum(nums.map((x,i)=>klTerm(x*targetSum,target[i]*den,common)));
 const shannon=fsum(nums.map(x=>x===0n||x===den?0:-ratio(x,den)*(2n*x>den?Math.log1p(-ratio(den-x,den)):Math.log(ratio(x,den)))));
 const tv=.5*fsum(nums.map((x,i)=>Math.abs(ratio(x*targetSum-target[i]*den,common))));
 return {numerators:nums.map(String),denominator:String(den),probability,relativeFreeEnergyOverKT:kl,shannonEntropyOverKB:shannon,totalVariationToConditionalTarget:tv,stationaryExact:nums.every((x,i)=>x*targetSum===target[i]*den)};
}
/** Exact finite distribution evolution on one closed component of actual #86
 * lazy reversible tickets. No stochastic sample or real kinetic time. */
export function reversibleRelaxationEntropy(config,{initialWeights,steps=1}={}){
 check(Number.isSafeInteger(steps)&&steps>=0&&steps<=128,'Expected bounded integer steps');
 const k=reversibleMicrostateKernel(config),n=k.graph.transitions.length,D=BigInt(k.graph.denominator),T=k.graph.transitions.map(row=>row.map(BigInt)),target=k.conditionalWeights.map(BigInt),targetSum=isum(target);
 const w=initialWeights===undefined?Array.from({length:n},(_,i)=>i===k.graph.start?1:0):initialWeights;
 check(dense(w,n)&&w.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=1e6)&&w.some(x=>x>0)&&w.every((x,i)=>x===0||target[i]>0n),'Initial integer weights must be supported in selected component');
 let p=reduced(w.map(BigInt),isum(w.map(BigInt)));
 const states=[diagnostics(p,target,targetSum)],history=[];
 for(let step=0;step<steps;step++){
  const denom=p.den*D,jointDen=denom*D;
  check(jointDen<=MAX_JOINT,'Exact joint denominator exceeds 2^120');
  const next=Array.from({length:n},(_,j)=>isum(p.nums.map((a,i)=>a*T[i][j])));
  check(isum(next)===denom,'Exact transition mass invariant failed');
  const flow=[],terms=[];let fMass=0n,rMass=0n;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const f=p.nums[i]*T[i][j]*D,r=next[j]*T[j][i];
   if(f===0n&&r===0n)continue;
   fMass+=f;rMass+=r;terms.push(klTerm(f,r,jointDen));flow.push({from:i,to:j,forwardNumerator:String(f),reverseNumerator:String(r)});
  }
  check(fMass===jointDen&&rMass===jointDen,'Exact forward/reverse joint normalization failed');
  const production=fsum(terms),before=states.at(-1);
  p=reduced(next,denom);const after=diagnostics(p,target,targetSum);states.push(after);
  const rawDrop=before.relativeFreeEnergyOverKT-after.relativeFreeEnergyOverKT;
  history.push({step:step+1,jointDenominator:String(jointDen),jointFlows:flow,pathEntropyProductionOverKB:production,rawRelativeFreeEnergyDropOverKT:rawDrop,pathIdentityResidual:rawDrop-production,rawShannonChangeOverKB:after.shannonEntropyOverKB-before.shannonEntropyOverKB});
 }
 const cumulativeProduction=fsum(history.map(x=>x.pathEntropyProductionOverKB)),rawDrop=states[0].relativeFreeEnergyOverKT-states.at(-1).relativeFreeEnergyOverKT;
 return {steps,component:k.component,transitionDenominator:k.graph.denominator,transitions:k.graph.transitions,conditionalTargetWeights:k.conditionalWeights,conditionalTargetProbability:k.conditionalProbability,states,history,cumulativePathEntropyProductionOverKB:cumulativeProduction,rawTotalRelativeFreeEnergyDropOverKT:rawDrop,totalPathIdentityResidual:rawDrop-cumulativeProduction,scope:'exact-finite-component-ensemble-not-kinetic-time'};
}
