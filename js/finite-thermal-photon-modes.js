// Virtual rectangular PEC eigenmodes in normalized units; no vacuum energy.
// E_unit=π ħ c/L_unit, sides in L_unit, kT in E_unit; μ=0.
const check=(b,m)=>{if(!b)throw new RangeError(m)};
const bounded=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
function dimensions(lengths,kT){check(Array.isArray(lengths)&&lengths.length===3&&Array.from(lengths).every(x=>bounded(x,.25,4))&&bounded(kT,.02,8),'Outside normalized cavity domain');return [...lengths]}
function index(indices){check(Array.isArray(indices)&&indices.length===3&&Array.from(indices).every(x=>int(x,0,64)),'Invalid mode indices');return [...indices]}
function multiplicity(n){const p=n.filter(v=>v>0).length;return p===3?2:p===2?1:0}
export function finitePhotonModeCount(cap){check(int(cap,0,64),'Invalid mode cutoff');return {cap,indexTriples:cap**3+3*cap**2,polarizedModes:2*cap**3+3*cap**2}}
function logsum(xs){const m=Math.max(...xs);return m+Math.log(xs.reduce((a,x)=>a+Math.exp(x-m),0))}
function evalMode(n,L,kT){
 const g=multiplicity(n);if(g===0)return {indices:n,allowed:false,polarizations:0};
 const y=n.map((v,i)=>v/L[i]),energy=Math.hypot(...y),x=energy/kT,d=-Math.expm1(-x),ld=Math.log(d),lg=Math.log(g);
 const logOccupation=-x-ld,logNumber=lg+logOccupation,logPartitionContribution=lg+(x>37?-x:Math.log(-Math.log1p(-Math.exp(-x))));
 const logThermalEnergyOverKT=logNumber+Math.log(x),logHeatCapacity=lg+2*Math.log(x)-x-2*ld,logNumberVariance=lg-x-2*ld;
 const number=Math.exp(logNumber),logZ=Math.exp(logPartitionContribution),thermalEnergyOverKT=Math.exp(logThermalEnergyOverKT),heatCapacityOverKB=Math.exp(logHeatCapacity),numberVariance=Math.exp(logNumberVariance);
 const directionFractions=y.map(v=>(v/energy)**2);
 const stressWorkOverKT=directionFractions.map(f=>f===0?0:Math.exp(logThermalEnergyOverKT+Math.log(f)));
 return {indices:n,allowed:true,polarizations:g,energyReduced:energy,x,logOccupation,occupation:Math.exp(logOccupation),logNumber,number,logPartitionContribution,logZ,logThermalEnergyOverKT,thermalEnergyOverKT,entropyOverKB:logZ+thermalEnergyOverKT,logHeatCapacity,heatCapacityOverKB,logNumberVariance,numberVariance,directionFractions,stressWorkOverKT};
}
export function finitePhotonMode({indices,lengths,kT}={}){return evalMode(index(indices),dimensions(lengths,kT),kT)}
export function finitePhotonSpectrum({lengths,kT,cap}={}){
 const L=dimensions(lengths,kT);check(int(cap,0,20),'Invalid listed spectrum cutoff');
 const modes=[];for(let i=0;i<=cap;i++)for(let j=0;j<=cap;j++)for(let k=0;k<=cap;k++){const n=[i,j,k];if(multiplicity(n))modes.push(evalMode(n,L,kT))}
 return {lengths:L,kT,...finitePhotonModeCount(cap),modes};
}
// For omitted modes n_j>=cap+1 for some j, x≥S=Σ n_i/(√3 L_i kT)
// and x≤√3 S. Extend to all nonnegative triples and at most two polarizations.
function tail(L,kT,cap){
 const z=L.map(v=>1/(Math.sqrt(3)*v*kT)),ld=z.map(x=>Math.log(-Math.expm1(-x))),q=z.map(x=>Math.exp(-x));
 const baseLog=-ld.reduce((a,b)=>a+b,0),mean=z.reduce((a,x,i)=>a+x*q[i]/(-Math.expm1(-x)),0),variance=z.reduce((a,x,i)=>a+x*x*q[i]/(-Math.expm1(-x))**2,0);
 const m=cap+1,minX=m/(Math.max(...L)*kT),logden=Math.log(-Math.expm1(-minX)),lp=z.map(x=>Math.LN2+baseLog-m*x);
 const nlog=logsum(lp)-logden;
 const ulog=logsum(lp.map((v,i)=>v+.5*Math.log(3)+Math.log(mean+m*z[i])))-logden;
 const clog=logsum(lp.map((v,i)=>v+Math.log(3)+Math.log((mean+m*z[i])**2+variance)))-2*logden;
 const nvlog=logsum(lp)-2*logden;
 const slog=logsum([nlog,ulog]);
 const logs={number:nlog,logZ:nlog,thermalEnergyOverKT:ulog,entropyOverKB:slog,heatCapacityOverKB:clog,numberVariance:nvlog,stressWorkOverKT:ulog};
 return {minimumOmittedX:minX,logUpper:logs,upper:Object.fromEntries(Object.entries(logs).map(([k,v])=>[k,Math.exp(v)]))};
}
function accumulator(n){const s=Array(n).fill(0),c=Array(n).fill(0);return {add(xs){for(let i=0;i<n;i++){const x=xs[i],t=s[i]+x;c[i]+=Math.abs(s[i])>=Math.abs(x)?(s[i]-t)+x:(x-t)+s[i];s[i]=t}},values(){return s.map((x,i)=>x+c[i])}}}
export function finitePhotonThermodynamics({lengths,kT,cap}={}){
 const L=dimensions(lengths,kT),count=finitePhotonModeCount(cap),a=accumulator(8);let n=0,g=0;
 for(let i=0;i<=cap;i++)for(let j=0;j<=cap;j++)for(let k=0;k<=cap;k++){
  const v=evalMode([i,j,k],L,kT);if(!v.allowed)continue;n++;g+=v.polarizations;
  a.add([v.number,v.logZ,v.thermalEnergyOverKT,v.heatCapacityOverKB,v.numberVariance,...v.stressWorkOverKT]);
 }
 check(n===count.indexTriples&&g===count.polarizedModes,'Mode count mismatch');
 const [number,logZ,thermalEnergyOverKT,heatCapacityOverKB,numberVariance,...stressWorkOverKT]=a.values(),volume=L[0]*L[1]*L[2],thermalEnergy=kT*thermalEnergyOverKT;
 const pressure=stressWorkOverKT.map(v=>v*kT/volume),isotropicPressureComparator=thermalEnergy/(3*volume),traceResidual=stressWorkOverKT.reduce((x,y)=>x+y,0)-thermalEnergyOverKT;
 const scaledVolume=volume*kT**3,continuumLogZ=Math.PI**5/45*scaledVolume;
 const continuum={logZ:continuumLogZ,number:2*Math.PI*1.2020569031595943*scaledVolume,thermalEnergyOverKT:3*continuumLogZ,entropyOverKB:4*continuumLogZ,heatCapacityOverKB:12*continuumLogZ,pressure:kT*continuumLogZ/volume};
 return {lengths:L,kT,volume,...count,number,logZ,thermalEnergyOverKT,thermalEnergy,freeEnergy:-kT*logZ,entropyOverKB:logZ+thermalEnergyOverKT,heatCapacityOverKB,numberVariance,thermalEnergyVariance:kT*kT*heatCapacityOverKB,stressWorkOverKT,pressure,isotropicPressureComparator,traceResidual,tail:tail(L,kT,cap),continuum};
}
