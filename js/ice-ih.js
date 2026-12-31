// Complete Ice Ih Gibbs equation, IAPWS R10-06(2009), Tables 1–4.
// International Association for the Properties of Water and Steam.
// https://iapws.org/public/documents/S1atB/Ice-Rev2009.pdf
import {ICE_TRIPLE_T,ICE_TRIPLE_P,iceIhMeltingPressure,iceIhSublimationPressure,iceIhBoundaryTemperature,waterIcePhaseReference} from './ice-ih-boundaries.js';
const Tt=ICE_TRIPLE_T,Pt=ICE_TRIPLE_P,P0=101325;
const g0=[-632020.233335886,.655022213658955,-1.89369929326131e-8,3.39746123271053e-15,-5.56464869058991e-22];
const s0=-3327.33756492168,t1=[.0368017112855051,.0510878114959572],t2=[.337315741065416,.335449415919309];
const r1=[44.7050716285388,65.6876847463481],r20=[-72.5974574329220,-78.1008427112870],r21=[-5.57107698030123e-5,4.64578634580806e-5],r22=[2.34801409215913e-11,-2.85651142904972e-11];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],scale=(a,s)=>[a[0]*s,a[1]*s];
const mul=(a,b)=>[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]],realMul=(a,b)=>a[0]*b[0]-a[1]*b[1];
const log=a=>[Math.log(Math.hypot(...a)),Math.atan2(a[1],a[0])],inv=a=>{const d=a[0]*a[0]+a[1]*a[1];return [a[0]/d,-a[1]/d]};
function thermal(t,tau){
 const m=[t[0]-tau,t[1]],p=[t[0]+tau,t[1]],lm=log(m),lp=log(p),lt=log(t),it=inv(t);
 const f=sub(sub(add(mul(m,lm),mul(p,lp)),scale(mul(t,lt),2)),scale(it,tau*tau));
 const ft=sub(sub(lp,lm),scale(it,2*tau));
 const ftt=sub(add(inv(m),inv(p)),scale(it,2));return [f,ft,ftt];
}
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const bounded=(x,l,h)=>Number.isFinite(x)&&x>=l&&x<=h;
export function iceIhState(T,p){
 check(bounded(T,100,Tt)&&bounded(p,0,1e8),'Outside bounded Ice Ih EOS domain');
 const tau=T/Tt,x=(p-P0)/Pt,[f1,d1,dd1]=thermal(t1,tau),[f2,d2,dd2]=thermal(t2,tau);
 const pg=((((g0[4]*x+g0[3])*x+g0[2])*x+g0[1])*x+g0[0]);
 const gp0=(((4*g0[4]*x+3*g0[3])*x+2*g0[2])*x+g0[1])/Pt;
 const gpp0=((12*g0[4]*x+6*g0[3])*x+2*g0[2])/(Pt*Pt);
 const r2=add(r20,scale(add(r21,scale(r22,x)),x)),r2p=scale(add(r21,scale(r22,2*x)),1/Pt),r2pp=scale(r22,2/(Pt*Pt));
 const gibbs=pg-s0*T+Tt*(realMul(r1,f1)+realMul(r2,f2));
 const gT=-s0+realMul(r1,d1)+realMul(r2,d2),gp=gp0+Tt*realMul(r2p,f2);
 const gTT=(realMul(r1,dd1)+realMul(r2,dd2))/Tt,gTp=realMul(r2p,d2),gpp=gpp0+Tt*realMul(r2pp,f2);
 const specificVolume=gp,density=1/gp,entropy=-gT,enthalpy=gibbs-T*gT,internalEnergy=enthalpy-p*gp,helmholtzEnergy=gibbs-p*gp,cp=-T*gTT;
 const expansion=gTp/gp,pressureCoefficient=-gTp/gpp,kappaT=-gpp/gp,kappaS=(gTp*gTp-gTT*gpp)/(gp*gTT);
 check([gibbs,gT,gp,gTT,gTp,gpp,density,entropy,enthalpy,internalEnergy,helmholtzEnergy,cp,expansion,pressureCoefficient,kappaT,kappaS].every(Number.isFinite)&&gp>0&&cp>0&&gpp<0&&kappaS>0,'Invalid Ice Ih state');
 // Use raw numerical diagnostics; near arbitrary reference origins withhold
 // authoritative signs that cannot reliably survive cancellation.
 const authoritativeReference={gibbs:Math.abs(gibbs)>1e-5?gibbs:null,helmholtzEnergy:Math.abs(helmholtzEnergy)>1e-5?helmholtzEnergy:null};
 return {T,p,gibbs,gT,gp,gTT,gTp,gpp,specificVolume,density,entropy,enthalpy,internalEnergy,helmholtzEnergy,cp,expansion,pressureCoefficient,kappaT,kappaS,authoritativeReference,phaseReference:waterIcePhaseReference(T,p).phase,referenceState:'IAPWS-95',model:'IAPWS-R10-06-2009-Ice-Ih'};
}

import {iapws95IceBoundaryDensity,iapws95Coexistence} from './iapws95-water.js';
// Numerical coexistence of actual IAPWS-95 fluid and R10-06 Ice Ih Gibbs.
// Correlation is used only to bracket; no boundary result is substituted.
export function iceIhGibbsCoexistence(T,kind){
 check(kind==='melting'||kind==='sublimation','Expected Ice Ih coexistence kind');
 const phase=kind==='melting'?'liquid':'vapour';
 check(bounded(T,phase==='liquid'?266:230,Tt),'Outside actual Ice Ih Gibbs coexistence corridor');
 const ref=(kind==='melting'?iceIhMeltingPressure(T):iceIhSublimationPressure(T));
 let densityPolishCount=0;
 function evaluate(p){
  const root=iapws95IceBoundaryDensity(T,p,phase),ice=iceIhState(T,p),fluid=root.state,deltaG=fluid.gibbs-ice.gibbs,deltaV=1/fluid.rho-ice.specificVolume;
  check((kind==='melting'?deltaV<0:deltaV>0)&&Number.isFinite(deltaG),'Unexpected Gibbs derivative sign on boundary corridor');
  if(root.status==='resolved-polished-bracket')densityPolishCount++;
  return {p,ice,fluid,deltaG,deltaV,fluidPressureResidual:root.pressureResidual,fluidDensityBracket:root.bracket,fluidDensityStatus:root.status};
 }
 let lo=.98*ref.pressure,hi=Math.min(1.02*ref.pressure,1e8),a=evaluate(lo),b=evaluate(hi),iterations=0;
 const orient=kind==='melting'?-1:1;
 check(orient*a.deltaG<=0&&orient*b.deltaG>=0,'Gibbs equality not bracketed in boundary corridor');
 for(;iterations<80;iterations++){
  const mid=lo+(hi-lo)/2;if(mid===lo||mid===hi)break;const r=evaluate(mid);
  if(orient*r.deltaG<=0){lo=mid;a=r}else{hi=mid;b=r}
  if(Math.abs(r.deltaG)<=1e-7&&hi-lo<=Math.max(kind==='melting'?.005:1e-9,mid*1e-12))break;
 }
 const best=Math.abs(a.deltaG)<Math.abs(b.deltaG)?a:b;
 check(Math.abs(best.deltaG)<=1e-5,'Ice-fluid Gibbs equality unresolved');
 const latentEnthalpy=best.fluid.enthalpy-best.ice.enthalpy,latentEntropy=best.fluid.entropy-best.ice.entropy;
 check(latentEnthalpy>0&&latentEntropy>0,'Unexpected phase energy/entropy ordering');
 return {T,kind,pressure:best.p,ice:best.ice,fluid:best.fluid,deltaG:best.deltaG,deltaV:best.deltaV,fluidPressureResidual:best.fluidPressureResidual,fluidPressureNumericalTolerance:Math.max(3e-5,2e-11*best.p),fluidPressureComparisonTolerance:Math.max(1e-4,2e-11*best.p),fluidDensityBracket:best.fluidDensityBracket,fluidDensityStatus:best.fluidDensityStatus,densityPolishCount,latentEnthalpy,latentEntropy,dpdt:latentEntropy/best.deltaV,referencePressure:ref.pressure,referenceDpdt:ref.dpdt,bracket:[lo,hi],iterations,status:'resolved-numerical-Gibbs-equality',model:'IAPWS-R10-06-2009+R6-95-2018'};
}
// Compare actual three Gibbs energies at the reviewed parent fluid triple
// pressure; keep official experimental and numerical pressures distinct.
export function iceIhTripleComparison(){
 const c=iapws95Coexistence(Tt),ice=iceIhState(Tt,c.pressure);
 return {T:Tt,pressure:c.pressure,referencePressure:ICE_TRIPLE_P,ice,liquid:c.liquid,vapour:c.vapour,liquidMinusIce:c.liquid.gibbs-ice.gibbs,vapourMinusIce:c.vapour.gibbs-ice.gibbs,liquidMinusVapour:c.gibbsResidual,model:'IAPWS-equations-triple-comparison'};
}

// Actual inverse: temperature root of the same two Gibbs potentials at a
// fixed pressure, not the published correlation inverse. Correlation band
// is used only to limit the below-triple fluid evaluations.
export function iceIhGibbsBoundaryTemperature(pressure,kind){
 check(kind==='melting'||kind==='sublimation','Expected Ice Ih coexistence kind');
 const phase=kind==='melting'?'liquid':'vapour',minT=kind==='melting'?266:230,curve=kind==='melting'?iceIhMeltingPressure:iceIhSublimationPressure;
 const p0=curve(minT).pressure,p1=curve(Tt).pressure,minP=Math.min(p0,p1),maxP=Math.max(p0,p1);
 check(bounded(pressure,.98*minP,Math.min(1.02*maxP,1e8)),'Pressure outside actual Ice Ih Gibbs inverse corridor');
 const clamp=p=>Math.min(maxP,Math.max(minP,p)),aT=iceIhBoundaryTemperature(clamp(pressure/1.01),kind).state.T,bT=iceIhBoundaryTemperature(clamp(pressure/.99),kind).state.T;
 let lo=Math.min(aT,bT),hi=Math.max(aT,bT),densityPolishCount=0;
 function evaluate(T){
  const root=iapws95IceBoundaryDensity(T,pressure,phase),ice=iceIhState(T,pressure),fluid=root.state,deltaG=fluid.gibbs-ice.gibbs,latentEntropy=fluid.entropy-ice.entropy,deltaV=1/fluid.rho-ice.specificVolume;
  check(latentEntropy>0&&(kind==='melting'?deltaV<0:deltaV>0),'Unexpected Gibbs temperature derivative or phase-volume sign');
  if(root.status==='resolved-polished-bracket')densityPolishCount++;
  return {T,ice,fluid,deltaG,latentEntropy,deltaV,fluidPressureResidual:root.pressureResidual,fluidDensityBracket:root.bracket,fluidDensityStatus:root.status};
 }
 let a=evaluate(lo),b=evaluate(hi),iterations=0,endpoint=false;
 if(a.deltaG<0||b.deltaG>0){
  const candidate=Math.abs(a.deltaG)<Math.abs(b.deltaG)?a:b;
  check((candidate.T===minT||candidate.T===Tt)&&Math.abs(candidate.deltaG)<=1e-7,'Temperature Gibbs equality not numerically bracketed');
  lo=hi=candidate.T;a=b=candidate;endpoint=true;
 }
 if(lo===hi)endpoint=true;
 if(!endpoint)for(;iterations<80;iterations++){
  const mid=lo+(hi-lo)/2;if(mid===lo||mid===hi)break;const q=evaluate(mid);
  if(q.deltaG>=0){lo=mid;a=q}else{hi=mid;b=q}
  if(Math.abs(q.deltaG)<=1e-7&&hi-lo<=1e-9)break;
 }
 const best=Math.abs(a.deltaG)<Math.abs(b.deltaG)?a:b;
 check(Math.abs(best.deltaG)<=1e-5,'Temperature Gibbs equality unresolved');
 const referenceTemperature=bounded(pressure,minP,maxP)?iceIhBoundaryTemperature(pressure,kind).state.T:null;
 return {...best,pressure,kind,referenceTemperature,fluidPressureNumericalTolerance:Math.max(3e-5,2e-11*pressure),fluidPressureComparisonTolerance:Math.max(1e-4,2e-11*pressure),densityPolishCount,latentEnthalpy:best.fluid.enthalpy-best.ice.enthalpy,dpdt:best.latentEntropy/best.deltaV,temperatureBracket:[lo,hi],iterations,status:endpoint?'numerical-endpoint-compatible':'resolved-numerical-Gibbs-equality-temperature',model:'IAPWS-R10-06-2009+R6-95-2018'};
}
