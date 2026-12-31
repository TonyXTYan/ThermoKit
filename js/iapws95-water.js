// Complete IAPWS R6-95(2018) Helmholtz formula, bounded subcritical reference.
// SI mass basis (J/kg, Pa, kg/m³, K); no ice or global phase certification.
import {iceIhMeltingPressure,iceIhSublimationPressure} from './ice-ih-boundaries.js';
import {I,P,G,N} from './iapws95-coefficients.js';
import {waterSaturation,WATER_TRIPLE_T,WATER_CRITICAL_T,WATER_CRITICAL_DENSITY,WATER_CRITICAL_P} from './water-saturation.js';
export const WATER_IAPWS95_R=461.51805;
const R=WATER_IAPWS95_R,TC=WATER_CRITICAL_T,RC=WATER_CRITICAL_DENSITY,MAX_T=635;
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const bounded=(v,l,h)=>Number.isFinite(v)&&v>=l&&v<=h;
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c;}
function vterm(v,d,t,dd,tt,dt){return [v,v*d,v*t,v*(d*d+dd),v*(t*t+tt),v*(d*t+dt)];}
// Returns φ, φδ, φτ, φδδ, φττ, φδτ for ideal and residual separately.
function helmholtz(delta,tau){
 const ideal=[Math.log(delta)+I[0][0]+I[1][0]*tau+I[2][0]*Math.log(tau),1/delta,I[1][0]+I[2][0]/tau,-1/(delta*delta),-I[2][0]/(tau*tau),0];
 for(const [n,g] of I.slice(3)){const e=Math.exp(-g*tau),den=-Math.expm1(-g*tau);ideal[0]+=n*Math.log(den);ideal[2]+=n*g*e/den;ideal[4]-=n*g*g*e/(den*den);}
 const terms=[];
 for(const [n,d,t,c] of P){
  const x=c===0?0:delta**c,v=n*delta**d*tau**t*Math.exp(-x);
  terms.push(vterm(v,(d-c*x)/delta,t/tau,(-d-c*(c-1)*x)/(delta*delta),-t/(tau*tau),0));
 }
 for(const [n,d,t,a,b,g,e] of G){
  const x=delta-e,y=tau-g,v=n*delta**d*tau**t*Math.exp(-a*x*x-b*y*y);
  terms.push(vterm(v,d/delta-2*a*x,t/tau-2*b*y,-d/(delta*delta)-2*a,-t/(tau*tau)-2*b,0));
 }
 for(const [n,a,b,B,C,D,A,beta] of N){
  const r=delta-1,s=Math.abs(r),u=tau-1,k=1/beta,j=2*a;
  const theta=-u+A*s**k,td=A*k*Math.sign(r)*s**(k-1),tdd=A*k*(k-1)*s**(k-2);
  const cap=theta*theta+B*s**j,cd=2*theta*td+B*j*Math.sign(r)*s**(j-1),cdd=2*(td*td+theta*tdd)+B*j*(j-1)*s**(j-2),ct=-2*theta;
  const v=n*delta*cap**b*Math.exp(-C*r*r-D*u*u),ld=cd/cap,lt=ct/cap;
  terms.push(vterm(v,1/delta+b*ld-2*C*r,b*lt-2*D*u,-1/(delta*delta)+b*(cdd/cap-ld*ld)-2*C,b*(2/cap-lt*lt)-2*D,b*(-2*td/cap-ld*lt)));
 }
 const residual=Array.from({length:6},(_,i)=>sum(terms.map(v=>v[i])));
 const z=sum([1,...terms.map(v=>delta*v[1])]);
 const stiffness=sum([1,...terms.map(v=>2*delta*v[1]+delta*delta*v[3])]);
 return {ideal,residual,z,stiffness};
}
function calc(T,rho){
 const delta=rho/RC,tau=TC/T,{ideal,residual,z,stiffness}=helmholtz(delta,tau),rt=R*T;
 const phi=sum([ideal[0],residual[0]]),pt=sum([ideal[2],residual[2]]),ptt=sum([ideal[4],residual[4]]);
 const pressure=rho*rt*z,helmholtzEnergy=rt*phi,gibbs=rt*(phi+z),internalEnergy=rt*tau*pt,entropy=R*(tau*pt-phi),enthalpy=rt*(tau*pt+z),cv=-R*tau*tau*ptt,dpdrho=rt*stiffness;
 // IAPWS fixes arbitrary reference origins at the triple-point liquid.
 // Returned raw values are numerical diagnostics; authoritative absolute
 // signs are withheld if cancellation dominates the resolved reference scale.
 const phiScale=Math.abs(ideal[0])+Math.abs(residual[0]),uScale=tau*(Math.abs(ideal[2])+Math.abs(residual[2]));
 const reliable=(v,scale,floor)=>Math.abs(v)>Math.max(floor,1e-10*scale)?v:null;
 const absoluteReference={helmholtzEnergy:reliable(helmholtzEnergy,rt*phiScale,1e-5),gibbs:reliable(gibbs,rt*(phiScale+Math.abs(z)),1e-5),internalEnergy:reliable(internalEnergy,rt*uScale,1e-5),entropy:reliable(entropy,R*(uScale+phiScale),1e-7),enthalpy:reliable(enthalpy,rt*(uScale+Math.abs(z)),1e-5)};
 const dpdT=rho*R*(z-delta*tau*residual[5]),cp=stiffness>0?cv+R*(z-delta*tau*residual[5])**2/stiffness:null;
 check([pressure,helmholtzEnergy,gibbs,internalEnergy,entropy,enthalpy,cv,dpdrho,dpdT,cp??0].every(Number.isFinite),'Unrepresentable IAPWS state');
 return {T,rho,delta,tau,ideal,residual,z,stiffness,pressure,helmholtzEnergy,gibbs,internalEnergy,entropy,enthalpy,cv,cp,dpdrho,dpdT,absoluteReference,localMechanicalStable:dpdrho>0,localThermalStable:cv>0,model:'IAPWS-95-R6-95-2018'};
}
function limits(T){
 check(bounded(T,WATER_TRIPLE_T,MAX_T),'Outside bounded subcritical IAPWS-95 temperature domain');
 const sat=waterSaturation(T);
 return {sat,vapour:[1e-5,sat.vapourDensity*1.025],liquid:[sat.liquidDensity*.997,1200]};
}
// A homogeneous EOS branch, not a guarantee of global equilibrium or ice
// stability. Deliberately exclude central two-phase/spinodal densities.
export function iapws95WaterState(T,rho,phase){
 const b=limits(T);check(phase==='liquid'||phase==='vapour','Expected explicit liquid or vapour branch');
 check(bounded(rho,...b[phase]),'Density outside bounded homogeneous branch');
 const s=calc(T,rho);check(Math.abs(s.pressure)>=1&&s.pressure<=1e9&&s.localMechanicalStable&&s.localThermalStable,'Unstable/out-of-range homogeneous branch');
 return {...s,branch:phase,globalPhase:'not-classified'};
}
function pressureTolerance(p){return Math.max(3e-5,Math.abs(p)*2e-11);}
export function iapws95DensityAtPressure(T,p,phase){
 const b=limits(T);check(phase==='liquid'||phase==='vapour','Expected explicit liquid or vapour branch');
 check(bounded(p,500,1e8),'Pressure outside bounded density-root domain');
 return densityInBracket(T,p,phase,b[phase]);
}
function densityInBracket(T,p,phase,bracket,allowPolish=false){
 let [lo,hi]=bracket,a=calc(T,lo),c=calc(T,hi);
 // Positive derivative samples provide numerical branch checks, not an
 // interval-arithmetic proof of monotonicity.
 check(a.pressure<=p&&c.pressure>=p,'Pressure not bracketed on selected branch');
 for(let i=0;i<=16;i++){const v=calc(T,lo+(hi-lo)*i/16);check(v.localMechanicalStable&&v.localThermalStable,'Unsupported non-monotone selected branch');}
 let iterations=0;
 for(;iterations<80;iterations++){
  const mid=lo+(hi-lo)/2;if(mid===lo||mid===hi)break;
  const s=calc(T,mid);check(s.localMechanicalStable&&s.localThermalStable,'Unsupported non-monotone selected branch');
  if(s.pressure<=p){lo=mid;a=s}else{hi=mid;c=s}
 }
 let best=Math.abs(a.pressure-p)<Math.abs(c.pressure-p)?a:c,polished=false;
 if(allowPolish&&Math.abs(best.pressure-p)>pressureTolerance(p)){
  // New boundary-fluid corridor only: bounded adjacent stored densities.
  // Keep both numerical bracket signs; never relax the pressure tolerance.
  const view=new DataView(new ArrayBuffer(8));view.setFloat64(0,best.rho);const bits=view.getBigUint64(0);let improved=null;
  for(let k=-64;k<=64;k++){
   view.setBigUint64(0,bits+BigInt(k));const rho=view.getFloat64(0);if(!bounded(rho,...bracket))continue;const q=calc(T,rho);
   const oriented=(rho<=lo&&q.pressure<=p)||(rho>=hi&&q.pressure>=p)||(rho>=lo&&rho<=hi);
   if(oriented&&q.localMechanicalStable&&q.localThermalStable&&Math.abs(q.pressure-p)<=pressureTolerance(p)&&(!improved||Math.abs(q.pressure-p)<Math.abs(improved.pressure-p)))improved=q;
  }
  if(improved){best=improved;lo=Math.min(lo,best.rho);hi=Math.max(hi,best.rho);polished=true;}
 }
 check(Math.abs(best.pressure-p)<=pressureTolerance(p),'Density root residual unresolved');
 return {state:{...best,branch:phase,globalPhase:'not-classified'},bracket:[lo,hi],pressureResidual:best.pressure-p,iterations,status:polished?'resolved-polished-bracket':'resolved-bracket'};
}
// New, explicitly isolated ice-equilibrium fluid extension, restricted to
// ±2% of the primary Ice Ih correlation. The inherited public state/density
// functions retain their previous 273.16–635 K domain.
export function iapws95IceBoundaryDensity(T,p,phase){
 check(phase==='liquid'||phase==='vapour','Expected Ice Ih boundary fluid phase');
 check(bounded(T,phase==='liquid'?266:230,WATER_TRIPLE_T),'Outside bounded ice-equilibrium fluid temperature corridor');
 const ref=(phase==='liquid'?iceIhMeltingPressure(T):iceIhSublimationPressure(T)).pressure;
 check(bounded(p,.98*ref,1.02*ref)&&p<=1e8,'Outside bounded ice-equilibrium fluid pressure corridor');
 const estimate=p/(R*T),bracket=phase==='liquid'?[990,1100]:[.97*estimate,1.03*estimate];
 const root=densityInBracket(T,p,phase,bracket,true);
 return {...root,state:{...root.state,boundaryFluidDomain:'ice-Ih-corridor',globalPhase:'not-classified'},referencePressure:ref};
}
export function iapws95Coexistence(T){return coexistenceInLimits(T,limits(T));}
function coexistenceInLimits(T,b){
 const rt=R*T;
 let v=calc(T,b.sat.vapourDensity),l=calc(T,b.sat.liquidDensity),iterations=0;
 const valid=(l,v)=>l.localMechanicalStable&&v.localMechanicalStable&&l.localThermalStable&&v.localThermalStable&&l.rho>v.rho&&v.pressure>0&&bounded(l.rho,...b.liquid)&&bounded(v.rho,...b.vapour);
 const merit=(l,v)=>Math.max(Math.abs(l.pressure-v.pressure)/rt/RC,Math.abs(l.gibbs-v.gibbs)/rt);
 check(valid(l,v),'Invalid ancillary initial branches');
 for(;iterations<30;iterations++){
  const fp=(l.pressure-v.pressure)/(rt*RC),fg=(l.gibbs-v.gibbs)/rt;
  if(Math.abs(l.pressure-v.pressure)<=pressureTolerance(v.pressure)*.25&&Math.abs(l.gibbs-v.gibbs)<=Math.max(3e-7,rt*2e-12))break;
  const dl=(-fp+v.delta*fg)/((l.delta-v.delta)*l.stiffness),dv=(-fp+l.delta*fg)/((l.delta-v.delta)*v.stiffness);
  const initial=merit(l,v);let accepted=false;
  for(let k=0;k<16;k++){const scale=2**(-k),lrho=l.rho*Math.exp(scale*dl),vrho=v.rho*Math.exp(scale*dv);
   if(!bounded(lrho,...b.liquid)||!bounded(vrho,...b.vapour))continue;
   const ln=calc(T,lrho),vn=calc(T,vrho);if(valid(ln,vn)&&merit(ln,vn)<initial){l=ln;v=vn;accepted=true;break;}
  }
  if(!accepted)break;
 }
 // If Newton has reached the floating density lattice, test a bounded
 // local neighbourhood on the liquid branch. This does not relax the
 // pressure or Gibbs thresholds; reject when none meets both.
 let polished=false;
 const gt=Math.max(3e-7,rt*2e-12),pt=pressureTolerance(v.pressure)*.5;
 if(Math.abs(l.pressure-v.pressure)>pt||Math.abs(l.gibbs-v.gibbs)>gt){
  const view=new DataView(new ArrayBuffer(8));view.setFloat64(0,l.rho);const bits=view.getBigUint64(0);let best=null;
  for(let k=-64;k<=64;k++){
   view.setBigUint64(0,bits+BigInt(k));const rho=view.getFloat64(0);
   if(!bounded(rho,...b.liquid))continue;const q=calc(T,rho);
   if(valid(q,v)&&Math.abs(q.pressure-v.pressure)<=pt&&Math.abs(q.gibbs-v.gibbs)<=gt&&(!best||Math.abs(q.pressure-v.pressure)<Math.abs(best.pressure-v.pressure)))best=q;
  }
  if(best){l=best;polished=true;}
 }
 const pressureResidual=l.pressure-v.pressure,gibbsResidual=l.gibbs-v.gibbs;
 check(valid(l,v)&&Math.abs(pressureResidual)<=pressureTolerance(v.pressure)*.5&&Math.abs(gibbsResidual)<=Math.max(3e-7,rt*2e-12),'Coexistence residual unresolved');
 const latentEnthalpy=v.enthalpy-l.enthalpy,latentEntropy=v.entropy-l.entropy,deltaSpecificVolume=1/v.rho-1/l.rho;
 check(latentEnthalpy>0&&latentEntropy>0&&deltaSpecificVolume>0,'Invalid coexistence phase differences');
 return {T,pressure:v.pressure,liquid:l,vapour:v,latentEnthalpy,latentEntropy,deltaSpecificVolume,dpdt:latentEntropy/deltaSpecificVolume,pressureResidual,gibbsResidual,pressureNumericalTolerance:pressureTolerance(v.pressure)*.5,pressureComparisonTolerance:Math.max(1e-4,Math.abs(v.pressure)*2e-11),polished,iterations,ancillaryPressure:b.sat.pressure,model:'IAPWS-95-R6-95-2018-coexistence',status:'resolved-equal-pressure-gibbs'};
}


// IAPWS R6-95(2018) constants; not an evaluated singular EOS state.
export const IAPWS95_CRITICAL_REFERENCE=Object.freeze({T:WATER_CRITICAL_T,pressure:WATER_CRITICAL_P,density:WATER_CRITICAL_DENSITY,source:'IAPWS R6-95(2018) critical constants',status:'reference-only-not-solved'});
// Separated upper-subcritical branches. Do not extend the inherited public
// homogeneous/density-root/ice ranges or bridge to the critical singularity.
function upperLimits(T){
 check(bounded(T,635,646.9),'Outside bounded upper-subcritical coexistence domain');
 const sat=waterSaturation(T),gap=sat.liquidDensity-sat.vapourDensity;
 check(gap>0&&sat.vapourDensity<RC&&sat.liquidDensity>RC,'Invalid separated ancillary seeds');
 const liquid=[Math.max(RC+.05*gap,sat.liquidDensity-.15*gap),sat.liquidDensity+.25*gap];
 const vapour=[sat.vapourDensity-.25*gap,Math.min(RC-.05*gap,sat.vapourDensity+.15*gap)];
 check(vapour[0]>0&&vapour[1]<liquid[0],'Invalid separated branch corridor');
 return {sat,liquid,vapour};
}
export function iapws95UpperSubcriticalCoexistence(T){
 const b=upperLimits(T),z=coexistenceInLimits(T,b),l=z.liquid,v=z.vapour,rt=R*T;
 const gap=l.rho-v.rho,seedGap=b.sat.liquidDensity-b.sat.vapourDensity,deltaGap=gap/RC;
 // Use the inverse of the dimensionless two-equation Newton Jacobian
 // to expose a practical residual/conditioning scale. The comparison
 // margins are empirically tested, not proven outward-rounded bounds.
 const gibbsComparisonTolerance=Math.max(1e-6,rt*2e-11);
 const pScale=z.pressureComparisonTolerance/(rt*RC),gScale=gibbsComparisonTolerance/rt;
 const liquidLogDensityErrorIndicator=(pScale+v.delta*gScale)/(deltaGap*l.stiffness);
 const vapourLogDensityErrorIndicator=(pScale+l.delta*gScale)/(deltaGap*v.stiffness);
 check(gap>.5*seedGap&&l.rho>RC&&v.rho<RC&&l.stiffness>0&&v.stiffness>0&&Number.isFinite(liquidLogDensityErrorIndicator)&&Number.isFinite(vapourLogDensityErrorIndicator)&&Math.max(liquidLogDensityErrorIndicator,vapourLogDensityErrorIndicator)<=1e-5,'Upper-subcritical phase branches unresolved/ill-conditioned');
 const latentConsistencyResidual=z.latentEnthalpy-T*z.latentEntropy;
 check(Math.abs(latentConsistencyResidual)<=Math.max(1e-4,1e-9*z.latentEnthalpy),'Upper-subcritical latent thermodynamic identity unresolved');
 return {...z,scope:'upper-subcritical-separated',densityGap:gap,ancillaryDensityGap:seedGap,gibbsComparisonTolerance,liquidLogDensityErrorIndicator,vapourLogDensityErrorIndicator,latentConsistencyResidual,liquidDensityBand:b.liquid,vapourDensityBand:b.vapour};
}
