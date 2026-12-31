// Synthetic token logits only: dimensionless mathematical Gibbs analogy.
import { syntheticSoftmax, sampleCanonical } from './canonical-thermodynamics.js';
const EPS=Number.EPSILON;
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const dense=a=>Array.isArray(a)&&Array.from({length:a.length},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const sum=a=>{let s=0,c=0;for(const x of a){let t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c};
function lse(a){if(!a.length)return -Infinity;const m=Math.max(...a);if(m===-Infinity)return m;let first=a.indexOf(m);return m+Math.log1p(sum(a.filter((_,i)=>i!==first).map(x=>Math.exp(x-m))))}
function product(a,b){const p=a*b,ca=134217729*a,cb=134217729*b,ah=ca-(ca-a),bh=cb-(cb-b),al=a-ah,bl=b-bh;return[p,((ah*bh-p)+ah*bl+al*bh)+al*bl]}
function rationalCmp(k,n,p){const [hi,lo]=product(p,n);if(k!==hi)return Math.sign(k-hi);return -Math.sign(lo)}
// Numerically compare exact mathematical cumulative support to threshold.
// Uniform branch is exact integer-vs-stored-binary64 comparison. General
// branch compares the smaller tail in log space; gray band refuses.
const logAdd=(a,b)=>a===-Infinity?b:b===-Infinity?a:Math.max(a,b)+Math.log1p(Math.exp(-Math.abs(a-b)));
function prefixTable(logs){const n=logs.length,prefix=Array(n+1).fill(-Infinity),suffix=Array(n+1).fill(-Infinity);for(let i=0;i<n;i++)prefix[i+1]=logAdd(prefix[i],logs[i]);for(let i=n-1;i>=0;i--)suffix[i]=logAdd(suffix[i+1],logs[i]);return {n,prefix,suffix}}
function comparePrefix(table,k,p,uniform){
 const {n,prefix,suffix}=table;
 if(k===n)return p===1?0:1;
 if(p===1)return -1;
 if(p===0)return 1;
 if(uniform)return rationalCmp(k,n,p);
 const low=p<.5,lp=low?prefix[k]:suffix[k],target=low?Math.log(p):Math.log1p(-p);
 const d=low?lp-target:target-lp,band=256*EPS*Math.max(1,Math.abs(lp),Math.abs(target),n);
 check(Math.abs(d)>band,'Unresolved cumulative threshold; choose a less conditioned cutoff');
 return Math.sign(d);
}
function select(table,p,uniform,strict){
 let lo=1,hi=table.n;
 while(lo<hi){const k=(lo+hi)>>1,c=comparePrefix(table,k,p,uniform);if(strict?c>0:c>=0)hi=k;else lo=k+1}
 return lo;
}
function partitionMass(logs,selected){
 const kept=lse(logs.slice(0,selected)),omitted=lse(logs.slice(selected));
 if(omitted===-Infinity)return {retainedMass:1,excludedMass:0,logRetainedMass:0,logExcludedMass:null,divergence:0,logDivergence:null};
 const z=lse([kept,omitted]),lr0=kept-z,le0=omitted-z;
 let lr,le;
 if(lr0<-.6931471805599453){lr=lr0;le=Math.log1p(-Math.exp(lr))}
 else{le=le0;lr=Math.log1p(-Math.exp(le))}
 const divergence=-lr,logDivergence=le<-36?le:Math.log(divergence);
 return {retainedMass:Math.exp(lr),excludedMass:Math.exp(le),logRetainedMass:lr,logExcludedMass:le,divergence,logDivergence};
}
export function syntheticTokenSupport({logits,temperature,topK=null,nucleus=1}={}){
 const full=syntheticSoftmax(logits,temperature);
 const n=logits.length,k=topK===null?n:topK;
 check(Number.isInteger(k)&&k>=1&&k<=n&&Number.isFinite(nucleus)&&nucleus>0&&nucleus<=1,'Invalid top-k or nucleus threshold');
 const ranked=Array.from({length:n},(_,i)=>i).sort((a,b)=>logits[a]===logits[b]?a-b:(logits[a]>logits[b]?-1:1));
 const candidates=ranked.slice(0,k),scores=candidates.map(i=>logits[i]);
 const base=syntheticSoftmax(scores,temperature);
 const count=nucleus===1?k:select(prefixTable(base.logProb),nucleus,scores.every(x=>x===scores[0]),false);
 const ids=ranked.slice(0,count),cond=syntheticSoftmax(ids.map(i=>logits[i]),temperature);
 const mass=partitionMass(ranked.map(i=>full.logProb[i]),count);
 const withinTopK=partitionMass(base.logProb,count);
 const probs=Array(n).fill(0),logs=Array(n).fill(null);
 ids.forEach((id,i)=>{probs[id]=cond.prob[i];logs[id]=cond.logProb[i]});
 return {temperature,topK:k,nucleus,ranked,ids,prob:probs,logProb:logs,entropy:cond.entropy,effectiveVocabulary:Math.exp(cond.entropy),shiftedLogSumExp:cond.shiftedLogSumExp,formalFreeEnergyRelative:cond.formalFreeEnergyRelative,logSumExp:cond.logSumExp,formalFreeEnergy:cond.formalFreeEnergy,fullEntropy:full.entropy,fullShiftedLogSumExp:full.shiftedLogSumExp,withinTopK,mass};
}
export function sampleSyntheticTokens(config,draws,seed=1){
 const s=syntheticTokenSupport(config),r=sampleCanonical(s.ids.map(i=>s.prob[i]),draws,seed),counts=Array(s.prob.length).fill(0);
 s.ids.forEach((id,i)=>{counts[id]=r.counts[i]});return {counts,nextSeed:r.nextSeed};
}
export function quantileSyntheticTokens(config,uniforms){
 const s=syntheticTokenSupport(config);
 check(dense(uniforms)&&uniforms.length<=1_000_000&&uniforms.every(u=>Number.isFinite(u)&&u>=0&&u<1),'Invalid supplied uniforms');
 const scores=s.ids.map(i=>config.logits[i]),logs=s.ids.map(i=>s.logProb[i]),uniform=scores.every(x=>x===scores[0]);
 const table=prefixTable(logs);return uniforms.map(u=>s.ids[select(table,u,uniform,true)-1]);
}
