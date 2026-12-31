import {continuumQuantumGas,continuumQuantumGasSI,continuumEnergyDistribution} from './massive-continuum-quantum-gas.js';
const KB=1.380649e-23,EV=1.602176634e-19,ME=9.1093837139e-31,EPS=Number.EPSILON;
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
function logRatio(a,b){const d=(a-b)/b;return Math.abs(d)<.5?Math.log1p(d):Math.log(a)-Math.log(b)}
function dyadic(x){
 const v=new DataView(new ArrayBuffer(8));v.setFloat64(0,x);const bits=v.getBigUint64(0);
 let m=(bits&((1n<<52n)-1n))|(1n<<52n),e=Number((bits>>52n)&2047n)-1023-52;
 while(!(m&1n)){m>>=1n;e++}return [m,e];
}
// Exact equality of g²*m³ (equivalent to g*m^(3/2) equality).
function equalPrefactors(a,b,ga,gb){
 const [ma,ea]=dyadic(a),[mb,eb]=dyadic(b);
 let na=BigInt(ga)**2n*ma**3n,nb=BigInt(gb)**2n*mb**3n;
 let xa=3*ea,xb=3*eb;while(!(na&1n)){na>>=1n;xa++}while(!(nb&1n)){nb>>=1n;xb++}
 return xa===xb&&na===nb;
}
function prep({temperature=300,gapEv=1.1,electronMassRatio=1,holeMassRatio=1,electronDegeneracy=2,holeDegeneracy=2}={}){
 check(bounded(temperature,50,1500)&&bounded(gapEv,.001,4)&&bounded(electronMassRatio,.01,10)&&bounded(holeMassRatio,.01,10)&&Number.isInteger(electronDegeneracy)&&electronDegeneracy>=1&&electronDegeneracy<=64&&Number.isInteger(holeDegeneracy)&&holeDegeneracy>=1&&holeDegeneracy<=64,'Expected bounded synthetic intrinsic band parameters');
 const kT=KB*temperature,kTEv=kT/EV,gap=gapEv/kTEv,half=gap/2;
 check(bounded(gap,.001,120),'Reduced gap outside admitted FD bracket');
 const base=continuumQuantumGasSI({statistics:'fermi',dimension:3,eta:0,mass:ME,temperature,degeneracy:1});
 // The mathematical synthetic masses are the common reference mass times
 // exact supplied ratios; project density scales using that factorization.
 let nc=base.densityScale*electronDegeneracy*electronMassRatio**1.5,nv=base.densityScale*holeDegeneracy*holeMassRatio**1.5;
 const symmetric=equalPrefactors(electronMassRatio,holeMassRatio,electronDegeneracy,holeDegeneracy);
 const lm=1.5*logRatio(electronMassRatio,holeMassRatio),lg=logRatio(electronDegeneracy,holeDegeneracy);
 const logScaleRatio=symmetric?0:lm+lg;
 if(symmetric)nv=nc;
 check(Number.isFinite(nc)&&nc>0&&Number.isFinite(nv)&&nv>0,'Band density-scale representation unresolved');
 return {temperature,gapEv,electronMassRatio,holeMassRatio,electronDegeneracy,holeDegeneracy,kT,kTEv,gap,half,nc,nv,symmetric,lm,lg,logScaleRatio,referenceThermalWavelength:base.thermalWavelength};
}
function evaluate(c,z){
 const etaC=z-c.half,etaH=-z-c.half;
 const electron=continuumQuantumGas({statistics:'fermi',dimension:3,eta:etaC}),hole=c.symmetric&&z===0?electron:continuumQuantumGas({statistics:'fermi',dimension:3,eta:etaH});
 const dc=electron.numberDensityReduced,dh=hole.numberDensityReduced,rc=electron.numberResponseReduced/dc,rh=hole.numberResponseReduced/dh;
 const residual=c.logScaleRatio+logRatio(dc,dh);
 const relErr=g=>(8*g.quadratureDifference[0]+g.tailUpper[0])/g.numberDensityReduced+64*EPS;
 const ec=relErr(electron),eh=relErr(hole),err=ec+eh+128*EPS*(1+Math.abs(c.lm)+Math.abs(c.lg)+Math.abs(etaC)+Math.abs(etaH));
 check([residual,rc,rh,err].every(Number.isFinite)&&rc>0&&rh>0,'Neutrality response unresolved');
 return {z,electron,hole,etaC,etaH,residual,rc,rh,ec,eh,err};
}
function solve(c){
 if(c.symmetric){const a=evaluate(c,0);return {a,bracket:[0,0],iterations:0,error:0}}
 let lo=-(79-c.half),hi=79-c.half,a=evaluate(c,lo),b=evaluate(c,hi),iterations=0;
 check(a.residual< -a.err&&b.residual>b.err,'Intrinsic neutrality root not robustly bracketed');
 for(;iterations<80;iterations++){
  const m=lo+(hi-lo)/2;if(m===lo||m===hi)break;
  const q=evaluate(c,m);if(q.residual<0){lo=m;a=q}else{hi=m;b=q}
  if(hi-lo<1e-13&&Math.abs(q.residual)<1e-12)break;
 }
 const z=Math.abs(a.residual)<Math.abs(b.residual)?a:b;
 const error=(Math.abs(z.residual)+z.err)/(z.rc+z.rh)+(hi-lo);
 check(Math.abs(z.residual)<=2e-12&&Number.isFinite(error)&&error<=1e-7,'Intrinsic neutrality numerical residual unresolved');
 return {a:z,bracket:[lo,hi],iterations,error};
}
/** Independent ideal 3D parabolic electron and hole gases, intrinsic n=p.
 * Midgap gauge only; not a real semiconductor or device model. */
export function intrinsicTwoBandCarriers(config={}){
 const c=prep(config),r=solve(c),v=r.a,z=v.z,n=c.nc*v.electron.numberDensityReduced,p=c.nv*v.hole.numberDensityReduced;
 const pc=c.nc*c.kT*v.electron.pressureReduced,ph=c.nv*c.kT*v.hole.pressureReduced;
 check([n,p,pc,ph].every(x=>Number.isFinite(x)&&x>0),'Carrier density or formal pressure unresolved');
 const intrinsicDensity=(n+p)/2,intrinsicDensityErrorIndicator=(n*(v.ec+v.rc*r.error)+p*(v.eh+v.rh*r.error))/2;
 const resolved=c.symmetric||Math.abs(z)>10*r.error;
 const mbOffset=c.symmetric?0:-c.logScaleRatio/2,mbDensity=Math.sqrt(c.nc*c.nv)*Math.exp(-c.half);
 const mbDilute=v.etaC<=-5&&v.etaH<=-5,mbOffsetIndicator=64*EPS*(1+Math.abs(c.lm)+Math.abs(c.lg));
 check(Number.isFinite(mbDensity)&&mbDensity>0&&Number.isFinite(intrinsicDensityErrorIndicator),'Carrier projection unresolved');
 return {scope:'synthetic-intrinsic-two-parabolic-3d-bands',temperature:c.temperature,gapEv:c.gapEv,gapOverKT:c.gap,kTEv:c.kTEv,electronMassRatio:c.electronMassRatio,holeMassRatio:c.holeMassRatio,electronDegeneracy:c.electronDegeneracy,holeDegeneracy:c.holeDegeneracy,referenceThermalWavelength:c.referenceThermalWavelength,conductionBandEdgeEv:c.gapEv/2,valenceBandEdgeEv:-c.gapEv/2,electronDensityScale:c.nc,holeDensityScale:c.nv,electronEta:v.etaC,holeEta:v.etaH,rawMidgapOffsetOverKT:z,midgapOffsetOverKT:resolved?z:null,rawChemicalPotentialEv:z*c.kTEv,chemicalPotentialEv:resolved?z*c.kTEv:null,offsetEstimateUncertainty:r.error,rootBracket:r.bracket,iterations:r.iterations,exactPrefactorSymmetry:c.symmetric,status:c.symmetric?'exact-symmetry':resolved?'resolved-intrinsic-neutrality':'density-resolved-offset-unresolved',electronDensity:n,holeDensity:p,intrinsicDensity,intrinsicDensityErrorIndicator,rawNetCarrierDensity:n-p,netCarrierDensity:c.symmetric?0:null,rawLogDensityRatio:v.residual,relativeNeutralityResidual:Math.expm1(v.residual),neutralityLogSlope:v.rc+v.rh,electronFormalPressure:pc,holeFormalPressure:ph,electronGas:v.electron,holeGas:v.hole,mbReference:{rawMidgapOffsetOverKT:mbOffset,midgapOffsetOverKT:c.symmetric||Math.abs(mbOffset)>10*mbOffsetIndicator?mbOffset:null,offsetErrorIndicator:c.symmetric?0:mbOffsetIndicator,carrierDensity:mbDensity,diluteReferenceApplicable:mbDilute,scope:'nondegenerate-MB-comparator-only'}};
}
export function intrinsicBandOccupation(config={},kineticEnergyOverKT=0){
 check(bounded(kineticEnergyOverKT,0,200),'Expected bounded band kinetic energy');
 const z=intrinsicTwoBandCarriers(config),c=continuumEnergyDistribution({statistics:'fermi',dimension:3,eta:z.electronEta,energyReduced:kineticEnergyOverKT}),h=continuumEnergyDistribution({statistics:'fermi',dimension:3,eta:z.holeEta,energyReduced:kineticEnergyOverKT});
 check(c.occupation>0&&h.occupation>0&&[c.densityOfStatesReduced,h.densityOfStatesReduced,c.numberDistributionReduced,h.numberDistributionReduced].every(Number.isFinite),'Band occupation/DOS representation unresolved');
 return {kineticEnergyOverKT,sourceRootStatus:z.status,offsetEstimateUncertainty:z.offsetEstimateUncertainty,conductionEnergyEv:z.conductionBandEdgeEv+kineticEnergyOverKT*z.kTEv,valenceEnergyEv:z.valenceBandEdgeEv-kineticEnergyOverKT*z.kTEv,conductionOccupation:c.occupation,holeOccupation:h.occupation,valenceElectronOccupationDisplay:1-h.occupation,electronDOSPerEv:z.electronDensityScale*c.densityOfStatesReduced/z.kTEv,holeDOSPerEv:z.holeDensityScale*h.densityOfStatesReduced/z.kTEv,electronDistributionPerEv:z.electronDensityScale*c.numberDistributionReduced/z.kTEv,holeDistributionPerEv:z.holeDensityScale*h.numberDistributionReduced/z.kTEv,scope:'valence-hole-tail-separate-from-rounded-filled-display'};
}
