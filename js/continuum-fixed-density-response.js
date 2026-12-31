// Fixed-number-density local thermodynamics of the existing ideal continuum gas.
// No new quadrature or density root; dimensionless responses use n kBT.
import {continuumQuantumGas,solveContinuumDensity,continuumQuantumGasSI,solveContinuumDensitySI} from './massive-continuum-quantum-gas.js';
const E=Number.EPSILON,KB=1.380649e-23;
const fail=m=>{throw new RangeError(m)};
const finitePos=x=>Number.isFinite(x)&&x>0;
const signed=(raw,err)=>Math.abs(raw)>1000*err||err===0?raw:null;
function err(g,i,x){return 8*g.quadratureDifference[i]+g.tailUpper[i]+64*E*Math.abs(x)}
function response(g,D,etaUncertainty=0){
 const {statistics,dimension,eta,regime}=g,s=dimension/2,P=g.pressureReduced,A=g.numberDensityReduced,R=g.numberResponseReduced;
 if(!finitePos(D)||!finitePos(P)||!(etaUncertainty>=0&&Number.isFinite(etaUncertainty)))fail('Unresolved fixed-density input');
 if(statistics==='boltzmann'&&eta+etaUncertainty> -5)fail('Outside dilute classical response domain');
 const v=P/D,entropyPerParticle=g.entropyDensityReduced/D;
 const idealMB=statistics==='boltzmann',condensed=R===null;
 if(!condensed&&!finitePos(R))fail('Invalid normal number response');
 if(!condensed&&statistics==='bose'&&etaUncertainty>=-eta/2)fail('Bose root too near singular response');
 let vError=0,rError=0,etaError=etaUncertainty;
 let r=condensed?0:idealMB?1:D/R;
 const pv=idealMB?1:v;
 if(!condensed&&!idealMB){
  const aerr=err(g,0,A)+Math.abs(A-D),perr=err(g,1,P),rerr=err(g,2,R);
  const factor=statistics==='bose'?1+2/Math.expm1(-eta-etaUncertainty):1;
  const growth=factor*etaUncertainty;
  if(growth>.001)fail('Root-conditioned response unresolved');
  // Positive occupation derivative envelopes, plus numerical quadrature indicators.
  const relativeR=rerr/R+Math.expm1(growth)+64*E;
  const relativeP=perr/P+etaUncertainty*(A+aerr)/P*Math.exp(growth)+64*E;
  if(relativeR>=.001||relativeP>=.001)fail('Response uncertainty exceeds bounded domain');
  rError=r*relativeR/(1-relativeR);
  vError=pv*relativeP;
 }else if(condensed){vError=64*E*pv}
 const pressureDerivativeRaw=(s+1)*pv-s*r;
 const pressureDerivativeError=(s+1)*vError+s*rError+64*E*((s+1)*pv+s*r);
 const pressureTemperatureDerivativeOverDensityKB=idealMB?1:signed(pressureDerivativeRaw,pressureDerivativeError);
 if(pressureTemperatureDerivativeOverDensityKB===null||pressureTemperatureDerivativeOverDensityKB<=0)fail('Positive fixed-density pressure derivative unresolved');
 const cv=s*pressureTemperatureDerivativeOverDensityKB;
 const bulkAdiabatic=(1+1/s)*pv;
 const cp=condensed?null:cv+pressureTemperatureDerivativeOverDensityKB**2/r;
 const fRaw=eta-pv,muTRaw=eta-s*r;
 const fError=etaError+vError+64*E*(Math.abs(eta)+pv);
 const muTError=etaError+s*rError+64*E*(Math.abs(eta)+s*r);
 const helmholtzPerParticleOverKT=signed(fRaw,fError);
 const muTemperatureDerivativeOverKB=condensed?0:signed(muTRaw,muTError);
 return {statistics,dimension,eta,regime,densityReduced:D,pressurePerParticleOverKT:pv,entropyPerParticleOverKB:entropyPerParticle,
  numberResponseReduced:R,etaEstimateUncertainty:etaError,
  rawHelmholtzPerParticleOverKT:fRaw,helmholtzPerParticleOverKT,helmholtzErrorScale:fError,
  rawMuTemperatureDerivativeOverKB:muTRaw,muTemperatureDerivativeOverKB,muTemperatureDerivativeErrorScale:muTError,
  etaLogTemperatureDerivative:-s*r,pressureTemperatureDerivativeOverDensityKB,pressureTemperatureDerivativeErrorScale:pressureDerivativeError,
  heatCapacityVolumePerParticleOverKB:cv,heatCapacityPressurePerParticleOverKB:cp,heatCapacityRatio:cp===null?null:cp/cv,
  isothermalBulkModulusOverDensityKT:r,adiabaticBulkModulusOverDensityKT:bulkAdiabatic,isothermalCompressibilityTimesDensityKT:condensed?null:1/r,adiabaticCompressibilityTimesDensityKT:1/bulkAdiabatic,
  thermalExpansionTimesT:condensed?null:pressureTemperatureDerivativeOverDensityKB/r,
  isothermalStatus:condensed?'singular-ideal-bose':'finite-normal',constantPressureStatus:condensed?'undefined-ideal-bose':'finite-normal',
  pressureRatioErrorScale:vError,bulkRatioErrorScale:rError,freeEnergyIdentityResidual:entropyPerParticle-((s+1)*pv-eta)};
}
export function continuumFixedDensityResponse(input){const gas=continuumQuantumGas(input);return {gas,response:response(gas,gas.numberDensityReduced)}}
function fromSolution(solution){
 if(!solution.gas)return {solution,response:null,status:'unresolved',reason:solution.reason};
 try{return {solution,response:response(solution.gas,solution.targetDensityReduced,solution.etaEstimateUncertainty??0),status:solution.status,reason:null}}
 catch(e){if(e instanceof RangeError)return {solution,response:null,status:'unresolved',reason:e.message};throw e}
}
export function solveContinuumFixedDensityResponse(input){return fromSolution(solveContinuumDensity(input))}
function project(r,gas,n,T){
 const kT=KB*T,nkT=n*kT,nkB=n*KB;
 return {...r,numberDensity:n,temperature:T,
  helmholtzEnergyPerParticle:r.helmholtzPerParticleOverKT===null?null:r.helmholtzPerParticleOverKT*kT,helmholtzEnergyDensity:r.helmholtzPerParticleOverKT===null?null:r.helmholtzPerParticleOverKT*nkT,
  muTemperatureDerivative:r.muTemperatureDerivativeOverKB===null?null:r.muTemperatureDerivativeOverKB*KB,
  heatCapacityVolumeDensity:r.heatCapacityVolumePerParticleOverKB*nkB,heatCapacityPressureDensity:r.heatCapacityPressurePerParticleOverKB===null?null:r.heatCapacityPressurePerParticleOverKB*nkB,
  pressureTemperatureDerivative:r.pressureTemperatureDerivativeOverDensityKB*nkB,isothermalBulkModulus:r.isothermalBulkModulusOverDensityKT*nkT,adiabaticBulkModulus:r.adiabaticBulkModulusOverDensityKT*nkT,
  isothermalCompressibility:r.isothermalCompressibilityTimesDensityKT===null?null:r.isothermalCompressibilityTimesDensityKT/nkT,adiabaticCompressibility:r.adiabaticCompressibilityTimesDensityKT/nkT,
  thermalExpansion:r.thermalExpansionTimesT===null?null:r.thermalExpansionTimesT/T,
  pressureUnit:gas.pressureUnit,compressibilityUnit:'m^'+r.dimension+'/J',heatCapacityDensityUnit:'J/(K m^'+r.dimension+')'};
}
export function continuumFixedDensityResponseSI(input){const gas=continuumQuantumGasSI(input),r=response(gas,gas.numberDensityReduced);return {gas,response:project(r,gas,gas.numberDensity,gas.temperature)}}
export function solveContinuumFixedDensityResponseSI(input){
 const solution=solveContinuumDensitySI(input),r=fromSolution(solution);
 return {...r,response:r.response?project(r.response,solution.gas,solution.numberDensityRequested,solution.gas.temperature):null};
}
