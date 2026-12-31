import {iapws95Coexistence,iapws95UpperSubcriticalCoexistence,WATER_IAPWS95_R} from './iapws95-water.js';
import {iceIhGibbsCoexistence} from './ice-ih.js';
const EPS=Number.EPSILON;
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const finite=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
const abs=Math.abs;
function fluidEndpoint(s,p,logError,pError){
 const v=1/s.rho,u=s.internalEnergy,h=u+p*v,entropy=s.entropy;
 const ve=v*logError+64*EPS*v;
 const ue=abs((s.pressure-s.T*s.dpdT)*v)*logError+Math.max(1e-5,1e-10*abs(u));
 const he=ue+p*ve+v*pError+64*EPS*abs(h);
 const se=abs(s.dpdT*v)*logError+Math.max(1e-7,1e-10*abs(entropy));
 return {v,u,h,s:entropy,g:h-s.T*entropy,ve,ue,he,se,sourceEnthalpy:s.enthalpy,sourceGibbs:s.gibbs};
}
function iceEndpoint(i,p,pError){
 const v=i.specificVolume,u=i.internalEnergy,h=u+p*v,s=i.entropy;
 const ve=abs(i.gpp)*pError+64*EPS*v;
 const ue=abs(i.T*i.gTp+p*i.gpp)*pError+Math.max(1e-5,1e-10*abs(u));
 return {v,u,h,s,g:h-i.T*s,ve,ue,he:ue+p*ve+v*pError+64*EPS*abs(h),se:abs(i.gTp)*pError+Math.max(1e-7,1e-10*abs(s)),sourceEnthalpy:i.enthalpy,sourceGibbs:i.gibbs};
}
/** A two-phase pair at a fixed temperature, never a global phase classifier. */
export function waterCoexistenceEndpoints(temperature,kind='vaporization'){
 let a,b,p,dpdt,pressureResidual,gibbsResidual,pressureIndicator,phases;
 if(kind==='vaporization'){
  const z=temperature<=635?iapws95Coexistence(temperature):iapws95UpperSubcriticalCoexistence(temperature);
  const l=z.liquid,v=z.vapour,rt=WATER_IAPWS95_R*temperature;
  p=z.pressure;dpdt=z.dpdt;pressureResidual=z.pressureResidual;gibbsResidual=z.gibbsResidual;pressureIndicator=z.pressureComparisonTolerance;
  const gTolerance=Math.max(1e-6,rt*2e-11),gap=l.delta-v.delta;
  const lp=z.liquidLogDensityErrorIndicator??(pressureIndicator/(rt*322)+v.delta*gTolerance/rt)/(gap*l.stiffness);
  const vp=z.vapourLogDensityErrorIndicator??(pressureIndicator/(rt*322)+l.delta*gTolerance/rt)/(gap*v.stiffness);
  check(Number.isFinite(lp)&&Number.isFinite(vp)&&Math.max(lp,vp)<=1e-5,'Phase endpoint conditioning unresolved');
  a=fluidEndpoint(l,p,lp,pressureIndicator);b=fluidEndpoint(v,p,vp,pressureIndicator);phases=['liquid','vapour'];
 }else{
  check(kind==='melting'||kind==='sublimation','Expected water coexistence kind');
  const z=iceIhGibbsCoexistence(temperature,kind),f=z.fluid;
  p=z.pressure;dpdt=z.dpdt;pressureResidual=z.fluidPressureResidual;gibbsResidual=z.deltaG;
  pressureIndicator=Math.max(z.bracket[1]-z.bracket[0],1e-5/abs(z.deltaV),z.fluidPressureComparisonTolerance);
  const le=(pressureIndicator+z.fluidPressureComparisonTolerance)/(f.rho*f.dpdrho)+64*EPS;
  check(Number.isFinite(le)&&le<=1e-5,'Phase endpoint conditioning unresolved');
  a=iceEndpoint(z.ice,p,pressureIndicator);b=fluidEndpoint(f,p,le,pressureIndicator);phases=['ice-Ih',kind==='melting'?'liquid':'vapour'];
 }
 check(a.v>0&&b.v>0&&a.h<b.h&&a.s<b.s&&a.v!==b.v,'Invalid distinct phase endpoints');
 return {temperature,kind,pressure:p,phases,endpoints:[a,b],dpdt,pressureResidual,gibbsResidual,pressureIndicator,scope:'two-phase-equilibrium-pair-only'};
}
function lerp(a,b,x){return x===0?a:x===1?b:x<=.5?a+x*(b-a):b+(1-x)*(a-b)}
/** SI mass basis: kg, m³/kg, J/kg, K. fraction is mass fraction of phases[1].
 * Endpoint inversion is relative to the numerical model's stored endpoints. */
export function waterCoexistenceQuality({temperature,kind='vaporization',coordinate='fraction',value,mass=1}={}){
 check(finite(mass,1e-12,1e12)&&Number.isFinite(value),'Expected bounded mass and finite coordinate');
 check(['fraction','specificVolume','specificEnthalpy'].includes(coordinate),'Unknown quality coordinate');
 const pair=waterCoexistenceEndpoints(temperature,kind),[a,b]=pair.endpoints,p=pair.pressure;
 let x,error=0,status='specified-mass-fraction';
 if(coordinate==='fraction'){
  check(finite(value,0,1)&&(value===0||value>=1e-100),'Expected bounded mass fraction');x=value;
 }else{
  const key=coordinate==='specificVolume'?'v':'h',ek=key+'e',gap=b[key]-a[key];
  const endpointError=Math.max(a[ek],b[ek])+64*EPS*Math.max(abs(a[key]),abs(b[key]));
  check(abs(gap)>100*endpointError,'Lever-rule endpoints unresolved');
  error=endpointError/(abs(gap)-2*endpointError);
  check(value>=Math.min(a[key],b[key])&&value<=Math.max(a[key],b[key]),'Coordinate outside computed two-phase segment');
  if(value===a[key]||value===b[key]){x=value===a[key]?0:1;status='exact-stored-model-endpoint'}
  else{x=(value-a[key])/gap;check(x>2*error&&1-x>2*error,'Inverse quality unresolved near phase endpoint');status='interior-conditioned-inverse'}
 }
 const v=lerp(a.v,b.v,x),u=lerp(a.u,b.u,x),h=lerp(a.h,b.h,x),s=lerp(a.s,b.s,x),g=h-temperature*s;
 const ue=lerp(a.ue,b.ue,x)+error*abs(b.u-a.u),he=lerp(a.he,b.he,x)+error*(b.h-a.h),se=lerp(a.se,b.se,x)+error*(b.s-a.s),ge=he+temperature*se+64*EPS*(abs(h)+abs(temperature*s));
 const reliable=(r,e)=>abs(r)>100*e?r:null;
 const referenceResolved={internalEnergy:reliable(u,ue),enthalpy:reliable(h,he),entropy:reliable(s,se),gibbs:reliable(g,ge)};
 const quality=[1-x,x],phaseMasses=[mass*(1-x),mass*x],phaseVolumes=[mass*(1-x)*a.v,mass*x*b.v];
 return {...pair,coordinate,value,mass,fraction:x,fractionErrorIndicator:error,status,quality,phaseMasses,phaseVolumes,secondPhaseVolumeFraction:x*b.v/v,specificVolume:v,density:1/v,specificInternalEnergy:u,specificEnthalpy:h,specificEntropy:s,specificGibbsRaw:g,referenceResolved,totalVolume:mass*v,totalInternalEnergy:mass*u,totalEnthalpy:mass*h,totalEntropy:mass*s,enthalpyLedgerResidual:h-u-p*v,volumeLedgerResidual:phaseVolumes[0]+phaseVolumes[1]-mass*v,latentIdentityResidual:(b.h-a.h)-temperature*(b.s-a.s)};
}
