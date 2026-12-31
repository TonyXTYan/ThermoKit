// Small-strain diagonal thermoelastic reference. Actual scalar law reused
// from the exact reviewed parent #50; no material strength/safety model.
import {thermalLogStrain} from './thermal-expansion.js';
const E=128*Number.EPSILON;
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
const scalar=(x,lo,hi)=>typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi&&(x===0||Math.abs(x)>=1e-100);
const dense3=a=>Array.isArray(a)&&a.length===3&&[0,1,2].every(i=>Object.hasOwn(a,i));
function exactishSum(xs){let e=[];for(const t of xs){let q=t,next=[];for(const x of e){const s=q+x,b=s-q,r=(q-(s-b))+(x-b);if(r!==0)next.push(r);q=s}if(q!==0)next.push(q);e=next}return e.reduce((a,b)=>a+b,0)}
function diag(raw,error){if(raw===0)raw=0;return {raw,value:error===0||Math.abs(raw)>10000*error?raw:null,errorEstimate:error};}
const term=x=>diag(x,E*Math.abs(x));
const combine=(...xs)=>diag(exactishSum(xs.map(x=>x.raw)),xs.reduce((s,x)=>s+x.errorEstimate+E*Math.abs(x.raw),0));
const times=(x,k)=>diag(x.raw*k,Math.abs(k)*(x.errorEstimate+E*Math.abs(x.raw)));
function rem(x){if(Math.abs(x)<.02){let t=x*x/2,s=t;for(let k=3;k<=14;k++){t*=x/k;s+=t}return s}return Math.expm1(x)-x;}
function square(x){return diag(x.raw*x.raw,2*Math.abs(x.raw)*x.errorEstimate+x.errorEstimate**2+E*x.raw*x.raw);}
export function mixedThermoelasticConstraints({young,poisson,laws,imposed}={}){
 check(scalar(young,1e3,1e13)&&scalar(poisson,-.8,.49)&&dense3(laws)&&dense3(imposed)&&imposed.every(x=>x===null||scalar(x,-.01,.01)),'Invalid elastic domain/axes');
 check(laws.every(x=>x&&typeof x==='object'&&x.from===laws[0].from&&x.to===laws[0].to),'Common start/end temperature required');
 const integrated=laws.map(thermalLogStrain),logs=integrated.map(x=>x.logStrain),free=logs.map(s=>Math.expm1(s)),rems=logs.map(rem);
 check(free.every(x=>Math.abs(x)<=.01),'Outside small thermal strain');
 const locked=imposed.map(x=>x!==null),f=locked.filter(x=>!x).length,den=1+(f-2)*poisson,G=young/(2*(1+poisson)),K=young/(3*(1-2*poisson));
 const constrainedTerms=imposed.flatMap((v,i)=>v===null?[]:[v,-logs[i],-rems[i]]);
 const S=diag(exactishSum(constrainedTerms),E*constrainedTerms.reduce((a,b)=>a+Math.abs(b),0)),coupling=poisson/den;
 const mechanical=imposed.map((v,i)=>v===null?times(S,-coupling):diag(exactishSum([v,-logs[i],-rems[i]]),E*(Math.abs(v)+Math.abs(logs[i])+Math.abs(rems[i]))));
 const trace=times(S,(1-2*poisson)/den),total=imposed.map((v,i)=>v===null?combine(term(logs[i]),term(rems[i]),mechanical[i]):diag(v,0));
 check(total.every(x=>Number.isFinite(x.raw)&&Math.abs(x.raw)<=.01)&&mechanical.every(x=>Math.abs(x.raw)<=.02),'Outside small strain after elimination');
 const shift=times(S,coupling),stress=locked.map((v,i)=>v?times(combine(mechanical[i],shift),2*G):diag(0,0));
 const pair=(i,j)=>{const equal=(!locked[i]&&!locked[j])||(locked[i]&&locked[j]&&imposed[i]===imposed[j]&&["from","to","reference","alpha0","slope"].every(k=>integrated[i][k]===integrated[j][k]));return equal?diag(0,0):combine(mechanical[i],times(mechanical[j],-1));};
 const distortional=times(combine(...[[0,1],[0,2],[1,2]].map(([i,j])=>square(pair(i,j)))),G/3),volumetric=times(square(trace),K/2),energy=combine(distortional,volumetric);
 return {thermalLogStrain:logs,thermalStrain:free,locked,freeAxes:f,young,poisson,shearModulus:G,bulkModulus:K,eliminationDenominator:den,mechanicalStrain:mechanical,totalStrain:total,traceMechanical:trace,traceTotal:combine(...total),normalStress:stress,meanNormalStress:times(trace,K),distortionalEnergyDensity:distortional,volumetricEnergyDensity:volumetric,energyDensity:energy};
}
