// Ideal homogeneous nonrelativistic massive gas in d=1,2,3.
// Dimensionless D=n lambda_T^d/g, P=p lambda_T^d/(g kT).
const fail=s=>{throw new RangeError(s)};
const GX=[.1834346424956498,.525532409916329,.7966664774136267,.9602898564975363],GW=[.362683783378362,.3137066458778873,.2223810344533745,.1012285362903763];
const EPS=Number.EPSILON,MIN_GAP=1e-16,DC=2.6123753486854883433,PC=1.3414872572509171798;
const KB=1.380649e-23,H=6.62607015e-34,C=299792458;
const gamma=d=>[0,Math.sqrt(Math.PI),1,Math.sqrt(Math.PI)/2][d];
const bounded=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const valid=(statistics,d)=>['bose','fermi','boltzmann'].includes(statistics)&&Number.isInteger(d)&&d>=1&&d<=3;
const sum=xs=>{let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t;}return s+c;};
function occupations(stat,y){
 if(stat==='fermi'){const t=Math.exp(-Math.abs(y)),p=y>=0?t/(1+t):1/(1+t),r=t/(1+t)**2;return [p,r,Math.log1p(t)+Math.abs(y)*t/(1+t)];}
 if(stat==='bose'){const t=Math.exp(-y),den=-Math.expm1(-y),p=t/den;return [p,p/den,(y<.5?-Math.log(den):-Math.log1p(-t))+y*p];}
 const p=Math.exp(-y);return [p,p,(1+y)*p];
}
function grid(stat,eta,X){
 const top=Math.sqrt(X),b=[0,top];
 for(let u=.5;u<top;u+=.5)b.push(u);
 if(stat==='bose'&&-eta<1){for(let u=Math.sqrt(-eta);u<1;u*=2)b.push(u);b.push(1);}
 if(stat==='fermi'&&eta>0){for(const dx of [-16,-8,-4,-2,-1,0,1,2,4,8,16]){const x=eta+dx;if(x>0&&x<X)b.push(Math.sqrt(x));}}
 return [...new Set(b)].sort((a,b)=>a-b);
}
function integrate(stat,d,eta,g,n){
 const norm=2/gamma(d),s=d/2,acc=[[],[],[],[]];
 for(let i=0;i<g.length-1;i++){
  const h=(g[i+1]-g[i])/(2*n);
  for(let k=0;k<n;k++)for(let j=0;j<GX.length;j++)for(const sign of [-1,1]){
   const t=g[i]+(2*k+1+sign*GX[j])*h,x=t*t,y=x-eta,[p,r,entropy]=occupations(stat,y),weight=GW[j]*h*norm*t**(d-1);
   acc[0].push(weight*p);acc[1].push(weight*p*x/s);acc[2].push(weight*r);acc[3].push(weight*entropy);
  }
 }
 return acc.map(sum);
}
// Integer gamma tail polynomial: integral_X^infty x^k exp(-x) dx
// = exp(-X) * polynomial(k,X). Positive comparator for fractional powers.
function polyTail(k,X){let q=1;for(let j=1;j<=k;j++)q=X**j+j*q;return q;}
function tail(stat,d,eta,X){
 const s=d/2,base=Math.exp(eta-X)/gamma(d),den=stat==='bose'?-Math.expm1(eta-X):1,k=Math.ceil(s-1),p=polyTail(k,X),q=polyTail(Math.ceil(s),X);
 return [base*p/den,base*q/(s*den),base*p/(den*den),base*((1+Math.abs(eta))*p+polyTail(k+1,X))/den];
}
function result(statistics,dimension,eta,values,errs,tails,panels,cutoff){
 const [number,pressure,response,entropy]=values,s=dimension/2;
 const energy=s*pressure,gibbsEntropy=(s+1)*pressure-eta*number,formalMB=statistics==='boltzmann';
 return {statistics,dimension,eta,regime:'normal',numberDensityReduced:number,thermalDensityReduced:number,condensedDensityReduced:0,condensedFraction:0,criticalDensityReduced:statistics==='bose'&&dimension===3?DC:null,pressureReduced:pressure,energyDensityReduced:energy,entropyDensityReduced:entropy,numberResponseReduced:response,entropyIdentityResidual:entropy-gibbsEntropy,quadratureDifference:errs,tailUpper:tails,panels,cutoff,diluteClassical:formalMB&&eta<=-5,model:'massive-ideal-continuum'};
}
export function continuumQuantumGas({statistics,dimension,eta}={}){
 if(!valid(statistics,dimension)||!bounded(eta,-80,80)||(statistics==='bose'&&eta>-MIN_GAP))fail('Invalid bounded normal continuum gas');
 if(statistics==='boltzmann'){const z=Math.exp(eta),s=dimension/2;return result(statistics,dimension,eta,[z,z,z,(s+1-eta)*z],[0,0,0,0],[0,0,0,0],0,null);}
 const X=Math.max(64,eta+64),g=grid(statistics,eta,X),tails=tail(statistics,dimension,eta,X);
 let a=integrate(statistics,dimension,eta,g,1),b,errs;for(let n=2;n<=8;n*=2){b=integrate(statistics,dimension,eta,g,n);errs=b.map((v,i)=>Math.abs(v-a[i]));
  if(b.every((v,i)=>v>0&&Number.isFinite(v)&&errs[i]<=2e-11*v&&tails[i]<=2e-11*v))return result(statistics,dimension,eta,b,errs,tails,n*(g.length-1),X);
  a=b;
 }
 fail('Continuum quadrature unresolved in admitted interval');
}
export function continuumBoseCriticalReference(){
 return {statistics:'bose',dimension:3,eta:0,regime:'critical-reference',numberDensityReduced:DC,thermalDensityReduced:DC,condensedDensityReduced:0,condensedFraction:0,criticalDensityReduced:DC,pressureReduced:PC,energyDensityReduced:1.5*PC,entropyDensityReduced:2.5*PC,numberResponseReduced:null,entropyIdentityResidual:0,quadratureDifference:null,tailUpper:null,panels:0,cutoff:null,diluteClassical:false,model:'massive-ideal-continuum'};
}
function unresolved(statistics,dimension,target,why){return {statistics,dimension,targetDensityReduced:target,status:'unresolved',reason:why,eta:null,authoritativeEta:null,etaEstimateUncertainty:null,gas:null,bracket:null,densityResidual:null};}
function solved(statistics,dimension,target,status,gas,bracket){
 const residual=gas.numberDensityReduced-target,r=gas.numberResponseReduced;
 const densityError=gas.quadratureDifference===null?null:8*gas.quadratureDifference[0]+gas.tailUpper[0]+64*EPS*gas.numberDensityReduced;
 const uncertainty=r===null?null:(Math.abs(residual)+densityError)/r+Math.abs(bracket[1]-bracket[0]);
 return {statistics,dimension,targetDensityReduced:target,status,eta:gas.eta,authoritativeEta:statistics==='boltzmann'||uncertainty===null||Math.abs(gas.eta)>uncertainty?gas.eta:null,etaEstimateUncertainty:uncertainty,gas,bracket,densityResidual:residual};
}
export function solveContinuumDensity({statistics,dimension,densityReduced}={}){
 if(!valid(statistics,dimension)||!bounded(densityReduced,1e-36,1e36))fail('Invalid continuum density target');
 const target=densityReduced;
 if(statistics==='boltzmann'){let eta=Math.log(target);if(!bounded(eta,-80,80))return unresolved(statistics,dimension,target,'outside-normal-eta-range');let gas=continuumQuantumGas({statistics,dimension,eta});return solved(statistics,dimension,target,'resolved-normal',gas,[eta,eta]);}
 if(statistics==='bose'&&dimension===3){
  if(target===DC){const gas=continuumBoseCriticalReference();return solved(statistics,dimension,target,'critical-reference',gas,[0,0]);}
  if(target>DC){if(target-DC<=1e-9*DC)return unresolved(statistics,dimension,target,'critical-density-cancellation');const gas={...continuumBoseCriticalReference(),regime:'condensed-thermodynamic-limit',numberDensityReduced:target,condensedDensityReduced:target-DC,condensedFraction:(target-DC)/target};return solved(statistics,dimension,target,'condensed-thermodynamic-limit',gas,[0,0]);}
 }
 const map=statistics==='bose'?v=>v<=0?v-1:-Math.exp(-v):v=>v;
 let left=statistics==='bose'?-79:-80,right=statistics==='bose'?-Math.log(MIN_GAP):80;
 const evalGas=v=>continuumQuantumGas({statistics,dimension,eta:statistics==='bose'?Math.max(-80,Math.min(-MIN_GAP,map(v))):map(v)});
 let a=continuumQuantumGas({statistics,dimension,eta:-80}),b=continuumQuantumGas({statistics,dimension,eta:statistics==='bose'?-MIN_GAP:80});if(target<a.numberDensityReduced||target>b.numberDensityReduced)return unresolved(statistics,dimension,target,'outside-normal-density-range');
 if(target===a.numberDensityReduced)return solved(statistics,dimension,target,'resolved-normal',a,[a.eta,a.eta]);if(target===b.numberDensityReduced)return solved(statistics,dimension,target,'resolved-normal',b,[b.eta,b.eta]);
 let gas=a;for(let i=0;i<96;i++){
  const mid=left+(right-left)/2;gas=evalGas(mid);let q=gas.numberDensityReduced;
  if(q<target){left=mid;a=gas;}else{right=mid;b=gas;}
  const residual=q-target;
  if(Math.abs(residual)<=2e-14*target&&right-left<=1e-10*Math.max(1,Math.abs(mid)))return solved(statistics,dimension,target,'resolved-normal',gas,[a.eta,b.eta]);
  if(left===right)break;
 }
 return unresolved(statistics,dimension,target,'density-root-unresolved');
}
export function continuumEnergyDistribution({statistics,dimension,eta,energyReduced}={}){
 if(!valid(statistics,dimension)||!bounded(eta,-80,80)||(statistics==='bose'&&eta>-MIN_GAP)||!bounded(energyReduced,0,200))fail('Invalid continuum occupation sample');
 const x=energyReduced,[occupation,response]=occupations(statistics,x-eta),dos=x===0&&dimension===1?Infinity:x**(dimension/2-1)/gamma(dimension);
 return {energyReduced:x,densityOfStatesReduced:dos,occupation,numberDistributionReduced:dos*occupation,densityResponseReduced:dos*response,singularEndpoint:!Number.isFinite(dos)};
}
function physicalScale({dimension,mass,temperature,degeneracy}){
 if(!Number.isInteger(dimension)||dimension<1||dimension>3||!bounded(mass,1e-35,1e-20)||!bounded(temperature,1e-9,1e9)||!Number.isInteger(degeneracy)||degeneracy<1||degeneracy>1024)fail('Invalid SI continuum input');
 const kT=KB*temperature;if(64*kT/(mass*C*C)>.01)fail('Outside bounded nonrelativistic scale');const thermalWavelength=H/Math.sqrt(2*Math.PI*mass*kT),densityScale=degeneracy/thermalWavelength**dimension;
 return {kT,thermalWavelength,densityScale};
}
function project(gas,mass,temperature,degeneracy){
 const {dimension,eta}=gas,c=physicalScale({dimension,mass,temperature,degeneracy});
 if((Math.max(0,eta)+64)*c.kT/(mass*C*C)>.01)fail('Outside bounded nonrelativistic scale');
 const f=c.densityScale,k=c.kT;return {...gas,mass,temperature,degeneracy,thermalWavelength:c.thermalWavelength,densityScale:f,chemicalPotential:eta*k,rawChemicalPotential:eta*k,numberDensity:f*gas.numberDensityReduced,thermalDensity:f*gas.thermalDensityReduced,condensedDensity:f*gas.condensedDensityReduced,pressure:f*k*gas.pressureReduced,energyDensity:f*k*gas.energyDensityReduced,entropyDensity:f*KB*gas.entropyDensityReduced,numberResponse:gas.numberResponseReduced===null?null:f*gas.numberResponseReduced/k,densityUnit:'m^(-'+dimension+')',pressureUnit:dimension===3?'Pa':'J/m^'+dimension};
}
export function continuumQuantumGasSI({statistics,dimension,eta,mass,temperature,degeneracy=1}={}){
 return project(continuumQuantumGas({statistics,dimension,eta}),mass,temperature,degeneracy);
}
export function solveContinuumDensitySI({statistics,dimension,numberDensity,mass,temperature,degeneracy=1}={}){
 if(!bounded(numberDensity,1e-100,1e100))fail('Invalid SI number density');
 const c=physicalScale({dimension,mass,temperature,degeneracy}),r=solveContinuumDensity({statistics,dimension,densityReduced:numberDensity/c.densityScale});
 const projected=r.gas?project(r.gas,mass,temperature,degeneracy):null;
 if(projected&&r.authoritativeEta===null)projected.chemicalPotential=null;
 return {...r,numberDensityRequested:numberDensity,authoritativeChemicalPotential:r.authoritativeEta===null?null:r.authoritativeEta*c.kT,chemicalPotentialEstimateUncertainty:r.etaEstimateUncertainty===null?null:r.etaEstimateUncertainty*c.kT,gas:projected};
}

export function continuumEnergyDistributionSI({statistics,dimension,eta,energy,mass,temperature,degeneracy=1}={}){
 const c=physicalScale({dimension,mass,temperature,degeneracy});
 if(!bounded(energy,0,200*c.kT)||(Math.max(0,eta)+Math.max(64,energy/c.kT))*c.kT/(mass*C*C)>.01)fail('Outside bounded SI energy domain');
 const q=continuumEnergyDistribution({statistics,dimension,eta,energyReduced:energy/c.kT}),factor=c.densityScale/c.kT;
 return {...q,energy,thermalWavelength:c.thermalWavelength,densityOfStates:factor*q.densityOfStatesReduced,numberDistribution:factor*q.numberDistributionReduced,distributionUnit:'m^(-'+dimension+') J^(-1)'};
}
