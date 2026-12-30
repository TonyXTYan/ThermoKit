// Bounded headless canonical equilibrium, one consistent energy unit.
// All entropies and heat capacities in k_B, unless noted.
const MIN=1e-120,MAX=1e120,MAX_LEVELS=1024,MAX_MODES=1_000_000_000;
const check=(ok,message)=>{if(!ok)throw new RangeError(message)};
const bounded=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
const dense=a=>Array.isArray(a)&&a.length<=MAX_LEVELS&&Array.from({length:a.length},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const count=n=>Number.isSafeInteger(n)&&n>=1&&n<=MAX_MODES;
const thermal=t=>bounded(t,MIN,MAX);
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c;}
function partition(logs){
 const m=Math.max(...logs),j=logs.indexOf(m),others=logs.filter((_,i)=>i!==j).map(x=>x-m);
 let lt=-Infinity;if(others.length){const b=Math.max(...others);lt=b+Math.log(sum(others.map(x=>Math.exp(x-b))))}
 const correction=Math.log1p(Math.exp(lt)),l=m+correction;
 return {log:l,top:m,correction,logLog:m===0&&lt<-37?lt:Math.log(l)};
}
function logSum(logs){const m=Math.max(-Infinity,...logs);return m===-Infinity?m:m+Math.log(sum(logs.map(x=>Math.exp(x-m))));}
function weightedSum(lp,p,ds,power=1){
 const logs=ds.map((d,i)=>d===0?-Infinity:lp[i]+power*Math.log(Math.abs(d)));
 // Aggregate before rounding individual tails below the storage range.
 const direct=ds.map((d,i)=>p[i]*Math.abs(d)**power);
 return direct.every((v,i)=>Number.isFinite(v)&&(logs[i]===-Infinity||(p[i]>=1e-280&&v>=1e-280)))?sum(direct):Math.exp(logSum(logs));
}
const scaled=(value,logValue,n)=>Math.abs(value)>=1e-280?value*n:Math.exp(logValue+Math.log(n));
const unresolved=(a,b)=>a>0&&b>0&&Math.abs(a-b)<=64*Number.EPSILON*(a+b);
function absolutePair(logA,logB,energyA,energyB){
 const resolved=!unresolved(logA,logB)&&!unresolved(energyA,energyB);
 return {absoluteResolved:resolved,logZ:resolved?logA-logB:null,freeEnergy:resolved?energyA-energyB:null};
}
function twoSum(a,b){const s=a+b,z=s-a;return [s,(a-(s-z))+(b-z)];}
function twoProduct(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b),al=a-ah,bl=b-bh;return [p,((ah*bh-p)+ah*bl+al*bh)+al*bl];}
function dotExpansion(a,b){
 let parts=[];
 for(let i=0;i<a.length;i++)for(const v of twoProduct(a[i],b[i])){
  let q=v,ns=[];for(const p of parts){const [s,e]=twoSum(q,p);if(e!==0)ns.push(e);q=s}if(q!==0)ns.push(q);parts=ns;
 }
 return {value:sum(parts),scale:sum(parts.map(Math.abs))};
}
const zVisible=log=>{const z=Math.exp(log);return Number.isFinite(z)&&z>0?z:null};
function finiteFields(o){check(Object.values(o).every(x=>x===null||typeof x!=='number'||Number.isFinite(x)),'Unrepresentable result');return o;}
// Level degeneracy counts microstates. probabilities are grouped by energy
// level; logProb remains finite when the display probability underflows.
export function canonicalGibbs({levels,kT}={}){
 check(dense(levels)&&levels.length>0&&thermal(kT),'Invalid levels or thermal energy');
 const es=[],gs=[];
 for(const l of levels){check(l&&bounded(l.energy,-MAX,MAX)&&Number.isSafeInteger(l.degeneracy??1)&&(l.degeneracy??1)>=1,'Invalid energy or degeneracy');es.push(l.energy);gs.push(l.degeneracy??1)}
 const ground=Math.min(...es),d=es.map(e=>e-ground),x=d.map(e=>e/kT),logs=x.map((v,i)=>Math.log(gs[i])-v),z=partition(logs);
 const logProb=logs.map(v=>(v-z.top)-z.correction),prob=logProb.map(Math.exp);
 const meanX=weightedSum(logProb,prob,x),meanAboveGround=weightedSum(logProb,prob,d);
 const variance=weightedSum(logProb,prob,d.map(v=>v-meanAboveGround),2),heatCapacity=weightedSum(logProb,prob,x.map(v=>v-meanX),2);
 const freeEnergyRelative=-scaled(z.log,z.logLog,kT);
 const absolute=absolutePair(z.log,ground/kT,ground,-freeEnergyRelative);
 let meanEnergy,meanScale;
 if(Math.max(...x)<=.5){
  const baseline=dotExpansion(gs,es),corrections=es.map((e,i)=>gs[i]*e*Math.expm1(-x[i])),den=sum(gs)+sum(gs.map((g,i)=>g*Math.expm1(-x[i])));
  meanEnergy=(baseline.value+sum(corrections))/den;meanScale=(baseline.scale+sum(corrections.map(Math.abs)))/den;
 }else{
  const positive=weightedSum(logProb,prob,es.map(e=>Math.max(0,e))),negative=weightedSum(logProb,prob,es.map(e=>Math.max(0,-e)));
  meanEnergy=positive-negative;meanScale=positive+negative;
 }
 const meanResolved=meanScale===0||Math.abs(meanEnergy)>128*Number.EPSILON*meanScale;
 if(!meanResolved)meanEnergy=null;
 const entropy=z.log+meanX,levelEntropy=weightedSum(logProb,prob,logProb);
 return {...finiteFields({kT,ground,...absolute,Z:absolute.absoluteResolved?zVisible(absolute.logZ):null,shiftedLogZ:z.log,freeEnergyRelative,meanEnergy,meanResolved,meanAboveGround,variance,entropy,levelEntropy,heatCapacity}),
  levels:es.map((energy,i)=>({energy,degeneracy:gs[i],logBoltzmannFactor:-x[i],boltzmannFactor:Math.exp(-x[i]),prob:prob[i],logProb:logProb[i]})),prob,logProb};
}
// Synthetic dimensionless scores only (formal energies = -logits).
export function syntheticSoftmax(logits,temperature){
 check(dense(logits)&&logits.length>0&&logits.every(v=>bounded(v,-MAX,MAX))&&thermal(temperature),'Invalid synthetic scores or temperature');
 const r=canonicalGibbs({levels:logits.map(v=>({energy:-v})),kT:temperature});
 return {temperature,absoluteResolved:r.absoluteResolved,logSumExp:r.logZ,shiftedLogSumExp:r.shiftedLogZ,formalFreeEnergy:r.freeEnergy,formalFreeEnergyRelative:r.freeEnergyRelative,entropy:r.entropy,prob:r.prob,logProb:r.logProb};
}
function checkedDistribution(prob){
 check(dense(prob)&&prob.length>0&&prob.every(p=>bounded(p,0,1)),'Invalid probability distribution');
 const z=sum(prob);check(z>0&&Math.abs(z-1)<=64*Number.EPSILON*prob.length,'Probabilities must sum to one');return prob.map(p=>p/z);
}
// Uniform within each degenerate level. F_trial - F_Gibbs = kT D(q||p).
// Use log probabilities even when p has rounded to zero.
function klTermLog(delta,logp){
 if(delta===0)return -Infinity;if(delta<=-1)return logp;
 if(Math.abs(delta)<.01){const f=.5+delta*(-1/6+delta*(1/12+delta*(-1/20+delta*(1/30+delta*(-1/42+delta/56)))));return logp+2*Math.log(Math.abs(delta))+Math.log(f)}
 return logp+Math.log((1+delta)*Math.log1p(delta)-delta);
}
function nearUniformKL(levels,kT,trial,q){
 const g0=levels[0].degeneracy??1,e0=levels[0].energy;
 const d=[],errs=[];for(const l of levels){
  const g=l.degeneracy??1,dg=(g-g0)/g0,a=(e0-l.energy)/kT;
  if(Math.abs(dg)>.01||Math.abs(a)>.01)return null;
  const ex=(g/g0)*Math.expm1(a);d.push(dg+ex);errs.push(64*Number.EPSILON*(Math.abs(dg)+Math.abs(ex)));
 }
 const ds=sum(d),errSum=sum(errs),total=sum(trial),n=levels.length,logs=[],errors=[];
 for(let i=0;i<n;i++){
  const diffs=trial.map(v=>trial[i]-v),base=sum(diffs)/total,correction=q[i]*ds;
  const delta=q[i]===0?-1:sum([base,correction,-d[i]])/(1+d[i]);
  const logp=Math.log1p(d[i])-Math.log(n+ds);logs.push(klTermLog(delta,logp));
  const err=q[i]===0?0:(64*Number.EPSILON*(sum(diffs.map(Math.abs))/total+Math.abs(base)+Math.abs(correction)+Math.abs(d[i]))+q[i]*errSum+errs[i])/(1+d[i]);
  errors.push(err===0?-Infinity:logp+2*Math.log(err));
 }
 const logD=logSum(logs),logError=logSum(errors);
 return {logD,resolved:logError===-Infinity||logD>logError+Math.log(1024)};
}
export function canonicalVariationalGap({levels,kT,trial}={}){
 const r=canonicalGibbs({levels,kT}),q=checkedDistribution(trial);check(q.length===r.prob.length,'Mismatched trial length');
 const uniform=nearUniformKL(levels,kT,trial,q);let logD,resolved;
 if(uniform){({logD,resolved}=uniform)}
 else{
  const p=checkedDistribution(r.prob),logs=q.map((v,i)=>{
   const pi=p[i],lp=r.logProb[i];
   if(v===0)return pi>=1e-280?Math.log(pi):lp;
   if(pi>=1e-280){
    const d=(v-pi)/pi;if(d===0)return -Infinity;
    if(d<-.5){const ratio=v/pi;return Math.log(pi)+Math.log(1+ratio*(Math.log(ratio)-1))}
    return klTermLog(d,Math.log(pi));
   }
   const a=Math.log(v)-lp;if(a===0)return -Infinity;
   if(Math.abs(a)<.01){const f=.5+a*(-1/6+a*(1/24+a*(-1/120+a*(1/720-a/5040))));return Math.log(v)+2*Math.log(Math.abs(a))+Math.log(f)}
   if(a<-.5)return lp+Math.log1p(Math.exp(a)*(a-1));
   return Math.log(v)+Math.log(a+Math.expm1(-a));
  });
  logD=logSum(logs);
  // Away from the resolved relative-weight regime, rounded display
  // probabilities cannot certify a tiny near-equilibrium divergence.
  resolved=logD>Math.log(1e-24);
 }
 if(!resolved)return {divergenceResolved:false,divergence:null,gap:null,trialFreeEnergy:null,trialResolved:false};
 const divergence=Math.exp(logD),gap=scaled(divergence,logD,kT),trialResolved=r.absoluteResolved&&!unresolved(gap,-r.freeEnergy);
 return finiteFields({divergenceResolved:true,divergence,gap,trialFreeEnergy:trialResolved?r.freeEnergy+gap:null,trialResolved});
}

export function sampleCanonical(prob,draws,seed=1){
 const p=checkedDistribution(prob);check(Number.isInteger(draws)&&draws>=0&&draws<=1_000_000&&Number.isInteger(seed)&&seed>=1&&seed<=0xffffffff,'Invalid sampling count or seed');
 let rng=seed>>>0;const counts=Array(p.length).fill(0),cdf=[];let total=0,last=0;
 p.forEach((v,i)=>{total+=v;cdf.push(total);if(v>0)last=i});
 for(let k=0;k<draws;k++){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;const u=((rng>>>0)+.5)/4294967296*total;let lo=0,hi=cdf.length;while(lo<hi){const m=(lo+hi)>>1;if(cdf[m]>u)hi=m;else lo=m+1}counts[lo<cdf.length?lo:last]++;}
 return {counts,nextSeed:rng>>>0};
}
function modeCapacity(x){
 if(x===0)return 1;
 if(x<50){const a=x/(-Math.expm1(-x));return a*a*Math.exp(-x);}
 return Math.exp(2*Math.log(x)-x);
}
function oscillatorLogDen(x){return x<Math.LN2?Math.log(-Math.expm1(-x)):Math.log1p(-Math.exp(-x));}
export function einsteinCanonical({spacing,kT,modes=1}={}){
 check(thermal(spacing)&&thermal(kT)&&count(modes),'Invalid oscillator spacing, thermal energy or mode count');
 const x=spacing/kT,ld=oscillatorLogDen(x),logOccupation=-x-ld,occupation=Math.exp(logOccupation),logZThermal=-ld,logLogZ=x>37?-x:Math.log(logZThermal);
 const uLog=Math.log(spacing)+logOccupation,thermalEnergy=Math.exp(uLog),zeroPointEnergy=spacing/2;
 const fLog=Math.log(kT)+logLogZ,thermalFreeEnergy=-scaled(logZThermal,logLogZ,kT);
 const sLog=logSum([logLogZ,Math.log(x)+logOccupation]),entropy=Math.exp(sLog),cLog=2*Math.log(x)-x-2*ld,heatCapacity=modeCapacity(x);
 const abs=absolutePair(logZThermal,x/2,zeroPointEnergy,-thermalFreeEnergy);
 const perMode=finiteFields({...abs,logZThermal,Z:abs.absoluteResolved?zVisible(abs.logZ):null,occupation,logOccupation,thermalEnergy,zeroPointEnergy,meanEnergy:zeroPointEnergy+thermalEnergy,thermalFreeEnergy,entropy,heatCapacity});
 const tLogZ=scaled(logZThermal,logLogZ,modes),tu=scaled(thermalEnergy,uLog,modes),tf=-scaled(-thermalFreeEnergy,fLog,modes),tz=modes*zeroPointEnergy;
 const totalAbs=absolutePair(tLogZ,modes*x/2,tz,-tf);
 const total={...totalAbs,logZThermal:tLogZ,thermalEnergy:tu,zeroPointEnergy:tz,meanEnergy:tz+tu,thermalFreeEnergy:tf,entropy:scaled(entropy,sLog,modes),heatCapacity:scaled(heatCapacity,cLog,modes)};
 total.Z=totalAbs.absoluteResolved?zVisible(totalAbs.logZ):null;return {spacing,kT,modes,x,perMode,total:finiteFields(total)};
}
// Truncated geometric population, with exact analytic remaining tail.
export function oscillatorPopulation({spacing,kT,maxOccupation}={}){
 check(thermal(spacing)&&thermal(kT)&&Number.isInteger(maxOccupation)&&maxOccupation>=0&&maxOccupation<MAX_LEVELS,'Invalid oscillator population request');
 const x=spacing/kT,ld=oscillatorLogDen(x),logProb=Array.from({length:maxOccupation+1},(_,n)=>ld-n*x);
 return {prob:logProb.map(Math.exp),logProb,tail:Math.exp(-(maxOccupation+1)*x),logTail:-(maxOccupation+1)*x};
}
function simpson(fn,L,n){let vals=[fn(0),fn(L)];for(let i=1;i<n;i++)vals.push((i%2?4:2)*fn(L*i/n));return (L/n/3)*sum(vals);}
export function debyeCapacity({theta,kT,atoms=1,panels=2048}={}){
 check(thermal(theta)&&thermal(kT)&&count(atoms)&&Number.isInteger(panels)&&panels>=32&&panels<=65536&&panels%4===0,'Invalid Debye settings');
 const x=theta/kT;
 let fn,L,logScale,tailLog=-Infinity;
 if(x<=1){fn=u=>u*u*modeCapacity(x*u);L=1;logScale=Math.log(9);}
 else{L=Math.min(x,64);fn=z=>z*z*modeCapacity(z);logScale=Math.log(9)-3*Math.log(x);if(x>64){tailLog=logScale-64+Math.log(64**4+4*64**3+12*64**2+24*64+24)-2*Math.log1p(-Math.exp(-64));}}
 const coarse=simpson(fn,L,panels/2),fine=simpson(fn,L,panels);
 const fineLog=logScale+Math.log(fine),errLog=logScale+Math.log(Math.abs(fine-coarse)/15);
 const perAtom=Math.exp(fineLog),quadratureEstimate=scaled(Math.exp(errLog),errLog,atoms);
 return finiteFields({theta,kT,atoms,x,panels,perAtom,heatCapacity:scaled(perAtom,fineLog,atoms),quadratureEstimate,tailBound:scaled(Math.exp(tailLog),tailLog,atoms),lowTemperatureReference:x>=1?Math.exp(Math.log(12*Math.PI**4/5)-3*Math.log(x)):null,highTemperatureLimit:3*atoms});
}
// H = -mu*field*s, s=±1, independent spins at positive T.
export function equilibriumParamagnet({field,moment,kT,spins=1}={}){
 check(bounded(field,-1e60,1e60)&&(field===0||Math.abs(field)>=MIN)&&bounded(moment,1e-60,1e60)&&thermal(kT)&&count(spins),'Invalid paramagnet settings');
 const h=moment*field,x=h/kT,a=Math.abs(x),lq=-2*a,q=Math.exp(lq),logDen=Math.log1p(q),logZ=a+logDen;
 const magnetisation=moment*Math.tanh(x),meanEnergy=-h*Math.tanh(x);
 const sLog=logSum([a>18.5?lq:Math.log(logDen),a===0?-Infinity:Math.log(2*a)+lq-logDen]),entropy=Math.exp(sLog);
 const cLog=a===0?-Infinity:Math.log(4)+2*Math.log(a)+lq-2*logDen,heatCapacity=Math.exp(cLog);
 const chiLog=2*Math.log(moment)-Math.log(kT)+Math.log(4)+lq-2*logDen,susceptibility=Math.exp(chiLog);
 const freeEnergy=-Math.abs(h)-Math.exp(Math.log(kT)+(a>18.5?lq:Math.log(logDen)));
 const probUp=(x>=0?1:q)/(1+q),probDown=(x>=0?q:1)/(1+q);
 const perSpin=finiteFields({logZ,Z:zVisible(logZ),probUp,probDown,logProbUp:x>=0?-logDen:lq-logDen,logProbDown:x>=0?lq-logDen:-logDen,magnetisation,meanEnergy,entropy,heatCapacity,susceptibility,freeEnergy});
 const total={logZ:spins*logZ,magnetisation:Math.sign(x)*scaled(Math.abs(magnetisation),Math.log(moment)+Math.log(Math.abs(Math.tanh(x))),spins),meanEnergy:-scaled(Math.abs(meanEnergy),Math.log(Math.abs(h))+Math.log(Math.abs(Math.tanh(x))),spins),entropy:scaled(entropy,sLog,spins),heatCapacity:scaled(heatCapacity,cLog,spins),susceptibility:scaled(susceptibility,chiLog,spins),freeEnergy:spins*freeEnergy};total.Z=zVisible(total.logZ);
 return {field,moment,kT,spins,x,perSpin,total:finiteFields(total)};
}
