// Homogeneous phenomenological reduced van der Waals potential and local
// natural derivatives. Existing phase solver is the only coexistence solver.
import {pressure,coexistence} from './phases.js';
const Z=8/3,E=128*Number.EPSILON;
const check=(p,s)=>{if(!p)throw new RangeError(s)};
const bounded=(x,lo,hi)=>typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi;
function ssum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t;}return s+c}
function diag(raw,error){if(raw===0)raw=0;return {raw,value:error===0||Math.abs(raw)>1000*error?raw:null,errorEstimate:error};}
const term=x=>diag(x,E*Math.abs(x));
const combine=(...xs)=>diag(ssum(xs.map(x=>x.raw)),xs.reduce((s,x)=>s+x.errorEstimate+E*Math.abs(x.raw),0));
const times=(x,k)=>diag(x.raw*k,Math.abs(k)*(x.errorEstimate+E*Math.abs(x.raw)));
const terms=(...xs)=>combine(...xs.map(term));
const sym=(a,b,c,d,e,f)=>[[a,b,c],[b,d,e],[c,e,f]];
function volLog(v){return Math.log1p(1.5*(v-1));}
function deriv(t,v){
 const d=3*v-1,pt=8/d,sv=3/d,vc=v*v*v,scale=6/vc+24*t/(d*d);
 // Factored critical cancellation: p_v= -6[(v−1)^2(4v−1)+4(t−1)v^3]/[v^3(3v−1)^2].
 const pv=times(terms((v-1)**2*(4*v-1),4*(t-1)*vc),-6/(vc*d*d));
 const p=terms(8*t/d,-3/(v*v));
 return {p,pt,pv,sv,pvScale:scale};
}
export function reducedVdwThermodynamics({t,v,particles:n=1,cv=1.5}={}){
 check(bounded(t,.8,5)&&bounded(v,.34,20)&&bounded(n,1e-3,1e6)&&bounded(cv,.5,10),'Bounded reduced homogeneous vdW state');
 const {p,pt,pv,sv,pvScale}=deriv(t,v),s=terms(cv*Math.log(t),volLog(v)),u=terms(Z*cv*t,-3/v),f=combine(u,times(s,-Z*t)),h=combine(u,times(p,v)),mu=combine(f,times(p,v)),volume=n*v,S=times(s,n);
 const tn=times(combine(term(v*sv),times(s,-1)),t/(n*cv)),ts=t/(n*cv),tv=-t*sv/(n*cv),mut=combine(times(s,-Z),term(v*pt));
 const U={value:times(u,n),variables:['S/kB','V/vc','N'],gradient:[term(Z*t),times(p,-1),mu],hessian:sym(term(Z*ts),term(Z*tv),times(tn,Z),combine(times(pv,-1/n),term(-pt*tv)),combine(times(tn,-pt),times(pv,v/n)),combine(times(tn,mut.raw),times(pv,-v*v/n)))};
 // U_NN product inherits uncertainty in both factors.
 U.hessian[2][2]=combine(diag(tn.raw*mut.raw,Math.abs(tn.raw)*mut.errorEstimate+Math.abs(mut.raw)*tn.errorEstimate+tn.errorEstimate*mut.errorEstimate+E*Math.abs(tn.raw*mut.raw)),times(pv,-v*v/n));
 const F={value:times(f,n),variables:['T/Tc','V/vc','N'],gradient:[times(S,-Z),times(p,-1),mu],hessian:sym(term(-Z*n*cv/t),term(-pt),mut,times(pv,-1/n),times(pv,v/n),times(pv,-v*v/n))};
 const H={value:times(h,n),variables:['S/kB','P/pc','N'],gradient:[term(Z*t),term(volume),mu],hessian:null};
 const G={value:times(mu,n),variables:['T/Tc','P/pc','N'],gradient:[times(S,-Z),term(volume),mu],hessian:null};
 const stability=pv.value===null?'marginal-unresolved':pv.value===0?'singular':pv.value<0?'locally-stable':'unstable';
 const responseResolved=stability==='locally-stable'&&-pv.raw>1e-6*pvScale;
 let response=null;
 if(responseResolved){const cp=cv-t*sv*pt/pv.raw,vt=-pt/pv.raw,vp=1/pv.raw,entropyErr=s.errorEstimate,deltaCP=cp-cv,relativeGuard=(E*pvScale+pv.errorEstimate)/Math.abs(pv.raw),rt=x=>diag(x,(relativeGuard+E)*Math.abs(x)),rs=(x,k)=>{const v=times(x,k);return diag(v.raw,v.errorEstimate+relativeGuard*Math.abs(v.raw));};
  // Local conditional Hessians, not globally unique phase inversions.
  G.hessian=sym(rt(-Z*n*cp/t),rt(n*vt),times(s,-Z),rt(n*vp),term(v),diag(0,0));
  H.hessian=sym(rt(Z*t/(n*cp)),rt(-t*pt/(cp*pv.raw)),rs(s,-Z*t/(n*cp)),rt(n*cv/(cp*pv.raw)),combine(term(v),rs(s,t*pt/(cp*pv.raw))),diag(Z*t*s.raw*s.raw/(n*cp),Z*t*(2*Math.abs(s.raw)*entropyErr+entropyErr**2+(relativeGuard+E)*s.raw*s.raw)/(n*cp)));
  response={cv,cp,cpMinusCv:-t*sv*pt/pv.raw,isothermalCompressibility:-1/(v*pv.raw),thermalExpansivity:vt/v,adiabaticCompressibility:-cv/(v*pv.raw*cp),dvDtAtPressure:vt,dvDpAtTemperature:vp,responseCondition:pvScale/Math.abs(pv.raw),relativeGuard,cpIdentityResidual:deltaCP+t*sv*pt/pv.raw};
 }
 return {t,v,particles:n,cv,volume,entropyOverKB:S,entropyPerParticle:s,pressure:p,nativePhasePressure:pressure(t,v),pressureT:pt,pressureV:pv,entropyV:sv,localStability:stability,responseResolved,response,U,H,F,G,chemicalPotential:mu,maxwellResidual:pt-Z*sv};
}
export function reducedVdwFromSVN({entropyOverKB:S,volume:V,particles:n=1,cv=1.5}={}){
 check(bounded(S,-1e8,1e8)&&bounded(V,.00034,2e7)&&bounded(n,1e-3,1e6)&&bounded(cv,.5,10),'Bounded SVN coordinates');
 const v=V/n;check(bounded(v,.34,20),'Bounded volume per particle');
 const lt=times(terms(S/n,-volLog(v)),1/cv),t=Math.exp(lt.raw),state=reducedVdwThermodynamics({t,v,particles:n,cv});
 const exactCritical=S===0&&V===n,ve=exactCritical?0:E*Math.abs(v),te=exactCritical?0:t*(lt.errorEstimate+E+state.entropyV*ve/cv),lo=v-ve,den=3*lo-1;
 check(exactCritical||(lo>=.34&&v+ve<=20&&t-te>=.8&&t+te<=5),"Inverse coordinates near bounded domain unresolved");
 const pvError=state.pressureV.errorEstimate+24*te/(den*den)+(216*(t+te)/(den**3)+18/lo**4)*ve;
 const pressureError=state.pressure.errorEstimate+8*te/den+(24*(t+te)/(den*den)+6/lo**3)*ve;
 check(exactCritical||(state.pressureV.value!==null&&Math.abs(state.pressureV.raw)>10*pvError&&Math.abs(state.pressure.raw)>10*pressureError),"Inverse coordinate stability or pressure sign unresolved");
 if(state.responseResolved&&pvError/Math.abs(state.pressureV.raw)>1e-6){state.responseResolved=false;state.response=null;state.H.hessian=null;state.G.hessian=null;}
 return {...state,logTemperatureFromSVN:lt,inputEntropyOverKB:S,inputVolume:V,reconstructedEntropyResidual:state.entropyOverKB.raw-S,reconstructedVolumeResidual:state.volume-V,inverseCoordinateConditioning:{temperatureErrorEstimate:te,volumePerParticleErrorEstimate:ve,pressureVErrorEstimate:pvError,pressureErrorEstimate:pressureError}};
}
export function reducedVdwCoexistenceDiagnostics({t,liquid:l,vapour:r,p,cv=1.5}={}){
 check(bounded(t,.8,1)&&bounded(l,.34,20)&&bounded(r,.34,20)&&bounded(p,0,20)&&bounded(cv,.5,10)&&r>=l,'Bounded supplied coexistence endpoints');
 const gap=r-l;
 const blank=(status,raw=null)=>({t,liquid:l,vapour:r,p,status,raw,entropyJumpPerParticle:null,latentHeatPerParticle:null,clapeyronSlope:null,endpointConditioningEstimate:null});
 if(t===1&&l===1&&r===1&&p===1)return {...blank('critical-limit'),criticalLimitSlope:4};
 if(t===1||!(l<1&&r>1)||gap<=1e-6*Math.max(1,l,r))return blank('coalescing-or-invalid');
 const left=deriv(t,l),right=deriv(t,r),pl=pressure(t,l),pr=pressure(t,r),log=Math.log1p(3*gap/(3*l-1)),attraction=3*gap/(l*r),area=ssum([Z*t*log,-attraction]),gibbs=ssum([-Z*t*log,attraction,p*gap]),areaResidual=area-p*gap;
 const raw={leftPressureResidual:pl-p,rightPressureResidual:pr-p,areaResidual,chemicalPotentialResidual:gibbs,latentIdentityResidual:ssum([attraction,p*gap,-Z*t*log])};
 const tol=1e-9*Math.max(1,Math.abs(p),Math.abs(pl),Math.abs(pr));
 if(left.pv.value===null||right.pv.value===null||left.pv.value>=0||right.pv.value>=0||Math.abs(pl-p)>tol||Math.abs(pr-p)>tol||Math.abs(areaResidual)>tol*gap||Math.abs(gibbs)>tol*gap)return blank('unresolved-or-inconsistent',raw);
 const endpointConditioningEstimate=(Math.max(Math.abs(pl-p),Math.abs(pr-p),Math.abs(areaResidual)/gap,Math.abs(gibbs)/gap)+E*(Math.abs(p)+8*t/(3*l-1)+3/l**2+8*t/(3*r-1)+3/r**2))/Math.min(-left.pv.raw,-right.pv.raw);if(endpointConditioningEstimate>.01*gap)return {...blank('coalescing-conditioned',raw),endpointConditioningEstimate};
 return {t,liquid:l,vapour:r,p,status:'verified-numerical',raw,entropyJumpPerParticle:log,latentHeatPerParticle:Z*t*log,enthalpyJumpPerParticle:attraction+p*gap,clapeyronSlope:Z*log/gap,endpointConditioningEstimate};
}
export function reducedVdwExistingCoexistence(t){check(bounded(t,.8,5),"Bounded coexistence temperature");const sat=coexistence(t);return sat===null?null:reducedVdwCoexistenceDiagnostics({t,...sat});}
