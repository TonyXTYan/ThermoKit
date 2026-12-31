// Synthetic finite ideal allocation at common fixed kT. Positive transfer to left.
import {classicalMixturePartition,chemicalExchange} from './thermodynamic-potentials.js';
const check=(b,m)=>{if(!b)throw new RangeError(m)};
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const rateOK=x=>x===0||bounded(x,1e-12,1000);
const logAdd=(a,b)=>Math.max(a,b)+Math.log1p(Math.exp(-Math.abs(a-b)));
function twoProduct(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b);return [p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh)]}
function expansion(xs){
 let e=[];for(const x of xs){let q=x,next=[];for(const v of e){const s=q+v,b=s-q,r=(q-(s-b))+(v-b);if(r!==0)next.push(r);q=s}if(q!==0)next.push(q);e=next}return e.reduce((a,b)=>a+b,0);
}
function distribution(n,p,r){
 const pmf=[],logPmf=[];let lc=0;
 for(let i=0;i<=n;i++){
  const l=(i>0&&p===0)||(i<n&&r===0)?-Infinity:lc+(i===0?0:i*Math.log(p))+(i===n?0:(n-i)*Math.log(r));
  pmf.push(Math.exp(l));logPmf.push(l===-Infinity?null:l);
  if(i<n)lc+=Math.log((n-i)/(i+1));
 }
 return {pmf,logPmf,meanLeft:n*p,meanRight:n*r,varianceLeft:n*p*r,normalizationResidual:expansion(pmf)-1};
}
// Generalized KL positive terms, with the same signed offset for both tails.
function klTerm(p,q,d){
 const s=d/q;if(Math.abs(s)<.125){let term=s*s/2,a=term;for(let j=3;j<=24;j++){term*=-s*(j-2)/j;a+=term}return q*a}
 return p===0?q:p*Math.log(p/q)-d;
}
function speciesState(spec,L,R,kT,t){
 const {count:n,initialLeftProbability:p0,biasOverKT:bias,rate}=spec??{};
 check(Number.isSafeInteger(n)&&n>=0&&n<=128&&bounded(bias,-16,16)&&rateOK(rate)&&bounded(p0,0,1)&&(p0===0||p0===1||bounded(p0,1e-12,1-1e-12))&&rate*t<=80,'Invalid finite reservoir species domain');
 const z=rate*t,a=-Math.expm1(-z),decay=Math.exp(-z),r0=1-p0;
 const logL=Math.log(L),logR=Math.log(R)-bias,lam=(Math.abs(L-R)<.5*R?Math.log1p((L-R)/R):Math.log(L/R))+bias;
 const e=Math.exp(-Math.abs(lam)),den=1+e;
 const q=bias===0?L/(L+R):lam>=0?1/den:e/den,qr=bias===0?R/(L+R):lam>=0?e/den:1/den;
 // Preserve exact stored-input unbiased allocation residual, including
 // exactly proportional volumes/initial probability.
 const d0=bias===0?expansion([...twoProduct(p0,L),...twoProduct(p0,R),-L])/(L+R):lam>=0?qr-r0:p0-q;
 const margin=(1e-9+4096*Number.EPSILON*(1+Math.abs(lam)))*Math.min(Math.max(p0,q),Math.max(r0,qr));
 const resolved=bias===0||Math.abs(d0)>margin,dt=d0*decay;
 const unchanged=z===0||(resolved&&d0===0);
 const p=unchanged?p0:p0*decay+q*a,r=unchanged?r0:r0*decay+qr*a;
 const gap=(P,R,D)=>n*kT*(klTerm(P,q,D)+klTerm(R,qr,-D));
 const g0=n===0?0:resolved?gap(p0,r0,d0):null,g1=n===0?0:resolved?gap(p,r,dt):null;
 const rawLoss=g0===null||g1===null?null:g0-g1;
 let loss=n===0||z===0||(resolved&&d0===0)?0:null;
 let direction='unresolved',deltaMu=null,affinityStatus='unresolved';
 if(n===0){direction='absent';affinityStatus='absent'}
 else if(resolved){
  if(p===0||r===0){direction=p===0?'right-to-left':'left-to-right';affinityStatus='one-sided-infinite'}
  else{
   const mismatch=Math.abs(dt/q)<.5&&Math.abs(dt/qr)<.5?Math.log1p(dt/q)-Math.log1p(-dt/qr):Math.log(p/q)-Math.log(r/qr);
   if(loss===null&&z>0){const step=d0*a;loss=n*kT*(klTerm(p0,p,step)+klTerm(r0,r,-step)+step*mismatch);check(Number.isFinite(loss)&&loss>=0,'Unresolved free-energy dissipation')}
   deltaMu=kT*mismatch;direction=chemicalExchange({kTLeft:kT,kTRight:kT,muLeft:deltaMu,muRight:0}).direction;affinityStatus='resolved';
  }
 }
 const logSingleCombined=bias===0&&(L+R)>.5&&(L+R)<1.5?Math.log1p(expansion([L,R,-1])):bias===0?Math.log(L+R):logAdd(logL,logR);
 return {count:n,biasOverKT:bias,rate,logSingleCombined,equilibriumLeftProbability:q,equilibriumRightProbability:qr,
  leftProbability:p,rightProbability:r,rawInitialLeftOffset:d0,rawFinalLeftOffset:dt,offsetResolved:resolved,
  meanTransferLeft:n===0||unchanged?0:resolved?-n*d0*a:null,instantaneousFluxLeft:n===0||rate===0||(resolved&&d0===0)?0:resolved?-n*rate*dt:null,
  equilibrium:distribution(n,q,qr),initial:distribution(n,p0,r0),final:distribution(n,p,r),
  leftDensity:n*p/L,rightDensity:n*r/R,equilibriumLeftDensity:n*q/L,equilibriumRightDensity:n*qr/R,
  reducedChemicalPotentialLeft:n===0||p===0?null:Math.log(n*p)-logL,reducedChemicalPotentialRight:n===0||r===0?null:Math.log(n*r)-logR,
  deltaMu,direction,affinityStatus,initialFreeEnergyGap:g0,finalFreeEnergyGap:g1,rawFreeEnergyDecrease:rawLoss,freeEnergyDecrease:loss,entropyProductionOverKB:loss===null?null:loss/kT,
  rateLeftToRight:rate*qr,rateRightToLeft:rate*q,balanceResidual:q*(rate*qr)-qr*(rate*q)};
}
export function finiteIdealReservoirExchange({leftVolume:L,rightVolume:R,kT,duration:t,species}={}){
 check(bounded(L,.001,1000)&&bounded(R,.001,1000)&&bounded(kT,1e-6,1e6)&&rateOK(t)&&Array.isArray(species)&&species.length===2,'Invalid common-temperature reservoir');
 const results=Array.from(species,s=>speciesState(s,L,R,kT,t));
 const equilibriumPartition=classicalMixturePartition({countA:results[0].count,countB:results[1].count,logSingleA:results[0].logSingleCombined,logSingleB:results[1].logSingleCombined,kT});
 const total=k=>results.some(s=>s[k]===null)?null:results.reduce((a,s)=>a+s[k],0);
 // Parent partition is conditional on supplied rounded log weights. Apply an
 // upstream practical cancellation guard except direct unbiased N<=1 factors.
 const direct=results.every(s=>s.count===0||(s.count===1&&s.biasOverKT===0));
 const scale=results.reduce((a,s)=>a+s.count*(1+Math.abs(Math.log(L))+Math.abs(Math.log(R))+Math.abs(s.biasOverKT)),0)+equilibriumPartition.logFactA+equilibriumPartition.logFactB;
 const logZ=equilibriumPartition.logZ,partitionResolved=logZ!==null&&(direct||Math.abs(logZ)>512*Number.EPSILON*scale);
 return {leftVolume:L,rightVolume:R,kT,duration:t,species:results,equilibriumPartition,partitionResolved,equilibriumLogZ:partitionResolved?logZ:null,equilibriumFreeEnergy:partitionResolved?(logZ===0?0:-kT*logZ):null,totalFreeEnergyDecrease:total('freeEnergyDecrease'),totalEntropyProductionOverKB:total('entropyProductionOverKB')};
}
