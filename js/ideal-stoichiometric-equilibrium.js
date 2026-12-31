// Abstract mA <=> nB at common fixed temperature and pressure; no chemistry kinetics.
import {binaryMixture} from './thermodynamic-potentials.js';
const E=Number.EPSILON;
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const bound=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const softplus=x=>Math.max(x,0)+Math.log1p(Math.exp(-Math.abs(x)));
function sum(xs){let e=[];for(let t of xs){const n=[];for(const x of e){const s=t+x,b=s-t,r=(t-(s-b))+(x-b);if(r)n.push(r);t=s}if(t)n.push(t);e=n}return e.reduce((a,b)=>a+b,0)}
function product(a,b){const p=a*b,aa=134217729*a,bb=134217729*b,h=aa-(aa-a),k=bb-(bb-b);return [p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k)]}
function config(c={}){
 const {m=1,n=1,conserved=1,kT=1,muA0OverKT=0,muB0OverKT=0}=c;
 check(Number.isInteger(m)&&m>=1&&m<=4&&Number.isInteger(n)&&n>=1&&n<=4&&bound(conserved,1e-9,1e9)&&bound(kT,1e-20,1e20)&&bound(muA0OverKT,-20,20)&&bound(muB0OverKT,-20,20),'Invalid abstract reaction model');
 const stdTerms=[...product(n,muB0OverKT),...product(-m,muA0OverKT)],standard=sum(stdTerms),exactSymmetry=m===n&&muA0OverKT===muB0OverKT;
 return {m,n,conserved,kT,muA0OverKT,muB0OverKT,stdTerms,standard,exactSymmetry};
}
function probabilities(z){
 if(z===Infinity)return {xA:0,xB:1,logA:-Infinity,logB:0};
 if(z===-Infinity)return {xA:1,xB:0,logA:0,logB:-Infinity};
 const logA=-softplus(z),logB=-softplus(-z);return {xA:Math.exp(logA),xB:Math.exp(logB),logA,logB};
}
function residual(c,z){
 const {m,n,stdTerms}=c;
 // Avoid subtracting nearly equal logs when the majority is saturated.
 const linear=(z>=0?m:n),bend=(m-n)*Math.log1p(Math.exp(-Math.abs(z)));
 const terms=[...stdTerms,...product(linear,z),bend],raw=sum(terms);
 // Rounded log1p only contributes when m!=n; exact products/sum retain standard shifts.
 const error=64*E*(Math.abs(bend)+Math.abs(raw))+Number.MIN_VALUE;
 const structuralZero=m===n&&raw===0;
 return {raw,error,authoritative:structuralZero?0:Math.abs(raw)>1000*error?raw:null};
}
function state(c,z){
 check(z===Infinity||z===-Infinity||bound(z,-400,400),'Composition logit outside bounded reference');
 const {m,n,conserved:I,kT,muA0OverKT:a0,muB0OverKT:b0}=c,p=probabilities(z);
 const denom=n*p.xA+m*p.xB,N=I/denom,A=N*p.xA,B=N*p.xB;
 const conversionA=n*p.xA/denom,conversionB=m*p.xB/denom;
 // Preserve the minority as the parent routine's primary x; return explicit label map.
 const swapped=p.xB<p.xA,parent=binaryMixture({x:swapped?p.xB:p.xA,kT,N,muA0:kT*(swapped?b0:a0),muB0:kT*(swapped?a0:b0),interaction:0});
 const r=Number.isFinite(z)?residual(c,z):null,delta=r?.authoritative??null;
 const direction=z===-Infinity?'forward':z===Infinity?'reverse':delta===null?'unresolved':delta<0?'forward':delta>0?'reverse':'equilibrium';
 return {logitBOverA:z,...p,totalAmount:N,amountA:A,amountB:B,conserved:I,rawConservedResidual:sum([...product(n,A),...product(m,B),-I]),
  conversionA,conversionB,logConversionA:p.logA+Math.log(n)-Math.log(denom),logConversionB:p.logB+Math.log(m)-Math.log(denom),
  rawDeltaOverKT:r?.raw??null,deltaOverKT:delta,affinityOverKT:delta===null?null:-delta,affinityErrorScale:r?.error??null,direction,
  affinityDerivativeLogitOverKT:Number.isFinite(z)?n*p.xA+m*p.xB:null,
  gibbsCurvatureExtentOverKT:Number.isFinite(z)?denom*denom/(N*p.xA*p.xB):null,
  gibbsEnergy:parent.G,entropyMixOverKB:parent.entropyMix,parentMixture:parent,parentSwapped:swapped};
}
export function idealStoichiometricState(settings={},logitBOverA=0){return state(config(settings),logitBOverA)}
function expm1mxOverX2(x){let v=.5,s=v;for(let k=3;k<=16;k++){v*=x/k;s+=v}return s}
function log1pmxOverX2(x){let v=-1,s=-.5;for(let k=3;k<=24;k++){v*=-x;s+=v/k}return s}
function scaledKl(initial,eq,scale){
 if(initial.logitBOverA===-Infinity)return -scale*eq.logA;
 if(initial.logitBOverA===Infinity)return -scale*eq.logB;
 const delta=eq.logitBOverA-initial.logitBOverA;
 if(delta===0)return 0;
 if(Math.abs(delta)<=.125){
  const p=initial.logitBOverA>0?initial.xA:initial.xB,d=initial.logitBOverA>0?-delta:delta;
  const e=Math.expm1(d),ratio=p*(e/d);
  const factor=sum([p*expm1mxOverX2(d),ratio*ratio*log1pmxOverX2(p*e)]);
  return ((scale*factor)*d)*d;
 }
 return scale*sum([initial.xA*(initial.logA-eq.logA),initial.xB*(initial.logB-eq.logB)]);
}
function conversionDifference(a,b,scale){
 if(a.logitBOverA===-Infinity)return scale*b.conversionB;
 if(a.logitBOverA===Infinity)return -scale*b.conversionA;
 const d=b.logitBOverA-a.logitBOverA;
 if(Math.abs(d)<=.125){const e=Math.expm1(d);return (scale*a.conversionA)*a.conversionB*e/(1+a.conversionB*e)}
 return scale*(a.conversionB>.5&&b.conversionB>.5?a.conversionA-b.conversionA:b.conversionB-a.conversionB);
}
export function solveIdealStoichiometricEquilibrium(settings={},initialLogitBOverA=0){
 const c=config(settings),initial=state(c,initialLogitBOverA);
 let lo=-400,hi=400,iterations=0;
 if(c.m===c.n){lo=c.muA0OverKT-c.muB0OverKT;hi=lo;}else{
  for(;iterations<100;iterations++){const mid=lo+(hi-lo)/2;if(mid===lo||mid===hi)break;
   const r=residual(c,mid);if(r.raw>0)hi=mid;else if(r.raw<0)lo=mid;else{lo=mid;hi=mid;break}
  }
 }
 const z=lo+(hi-lo)/2,r=residual(c,z),rootError=c.m===c.n&&r.raw===0?0:(Math.abs(r.raw)+r.error)/Math.min(c.m,c.n)+4*E*Math.abs(z);
 check(Number.isFinite(z)&&rootError<1e-9,'Affinity root unresolved');
 const equilibrium=state(c,z),distance=Math.abs(z-initialLogitBOverA),same=c.m===c.n&&r.raw===0&&initialLogitBOverA===z;
 const rawExtent=conversionDifference(initial,equilibrium,c.conserved/(c.m*c.n));
 const changeResolved=same||(distance>1e4*rootError&&rawExtent!==0);
 const rawGap=scaledKl(initial,equilibrium,initial.totalAmount*c.kT);
 const gapResolved=changeResolved&&rawGap>=0&&(rawGap!==0||same);
 return {status:'equilibrium-reference',initial,equilibrium,iterations,rawRootBracket:[lo,hi],rootErrorScale:rootError,rootResidualOverKT:r.raw,
  rawFreeEnergyDecrease:rawGap,freeEnergyDecrease:gapResolved?rawGap:null,deltaG:gapResolved?-rawGap:null,
  rawExtentChange:rawExtent,extentChange:changeResolved?rawExtent:null,changeResolved,
  direction:!changeResolved?'unresolved':rawExtent>0?'forward':rawExtent<0?'reverse':'equilibrium'};
}
