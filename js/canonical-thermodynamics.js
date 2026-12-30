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
function weighted(lp,p,d,power=1){
 const a=Math.abs(d);if(a===0)return 0;
 const v=p*a**power;
 if(p>=1e-280&&Number.isFinite(v)&&v!==0)return v;
 return Math.exp(lp+power*Math.log(a));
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
 const meanX=sum(x.map((v,i)=>weighted(logProb[i],prob[i],v)));
 const meanAboveGround=sum(d.map((v,i)=>weighted(logProb[i],prob[i],v)));
 const variance=sum(d.map((v,i)=>weighted(logProb[i],prob[i],v-meanAboveGround,2)));
 const heatCapacity=sum(x.map((v,i)=>weighted(logProb[i],prob[i],v-meanX,2)));
 const logZ=z.log-ground/kT,freeEnergyRelative=-Math.exp(Math.log(kT)+z.logLog);
 const meanEnergy=Math.max(...x)<=.5?
  (sum(es.map((e,i)=>gs[i]*e))+sum(es.map((e,i)=>gs[i]*e*Math.expm1(-x[i]))))/(sum(gs)+sum(gs.map((g,i)=>g*Math.expm1(-x[i])))):ground+meanAboveGround;
 const entropy=z.log+meanX,levelEntropy=sum(logProb.map((lp,i)=>weighted(lp,prob[i],lp)));
 return {...finiteFields({kT,ground,logZ,Z:zVisible(logZ),shiftedLogZ:z.log,freeEnergy:ground+freeEnergyRelative,freeEnergyRelative,meanEnergy,meanAboveGround,variance,entropy,levelEntropy,heatCapacity}),
  levels:es.map((energy,i)=>({energy,degeneracy:gs[i],logBoltzmannFactor:-x[i],boltzmannFactor:Math.exp(-x[i]),prob:prob[i],logProb:logProb[i]})),prob,logProb};
}
// Synthetic dimensionless scores only (formal energies = -logits).
export function syntheticSoftmax(logits,temperature){
 check(dense(logits)&&logits.length>0&&logits.every(v=>bounded(v,-MAX,MAX))&&thermal(temperature),'Invalid synthetic scores or temperature');
 const r=canonicalGibbs({levels:logits.map(v=>({energy:-v})),kT:temperature});
 return {temperature,logSumExp:r.logZ,shiftedLogSumExp:r.shiftedLogZ,formalFreeEnergy:r.freeEnergy,formalFreeEnergyRelative:r.freeEnergyRelative,entropy:r.entropy,prob:r.prob,logProb:r.logProb};
}
function checkedDistribution(prob){
 check(dense(prob)&&prob.length>0&&prob.every(p=>bounded(p,0,1)),'Invalid probability distribution');
 const z=sum(prob);check(z>0&&Math.abs(z-1)<=64*Number.EPSILON*prob.length,'Probabilities must sum to one');return prob.map(p=>p/z);
}
// Uniform within each degenerate level. F_trial - F_Gibbs = kT D(q||p).
// Use log probabilities even when p has rounded to zero.
export function canonicalVariationalGap({levels,kT,trial}={}){
 const r=canonicalGibbs({levels,kT}),q=checkedDistribution(trial);check(q.length===r.prob.length,'Mismatched trial length');
 const terms=q.map((p,i)=>p===0?0:p*(Math.log(p)-r.logProb[i])),raw=sum(terms);
 check(raw>=-64*Number.EPSILON*Math.max(1,sum(terms.map(Math.abs))),'Unresolved relative entropy');
 const divergence=Math.max(0,raw),gap=kT*divergence;
 return finiteFields({divergence,gap,trialFreeEnergy:r.freeEnergy+gap});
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
 const x=spacing/kT,ld=oscillatorLogDen(x),logOccupation=-x-ld,occupation=Math.exp(logOccupation),logZThermal=-ld;
 const thermalEnergy=Math.exp(Math.log(spacing)+logOccupation),zeroPointEnergy=spacing/2;
 const thermalFreeEnergy=-Math.exp(Math.log(kT)+(x>37?-x:Math.log(logZThermal)));
 const entropy=logZThermal+Math.exp(Math.log(x)+logOccupation),heatCapacity=modeCapacity(x);
 const perMode=finiteFields({logZ:logZThermal-x/2,logZThermal,Z:zVisible(logZThermal-x/2),occupation,logOccupation,thermalEnergy,zeroPointEnergy,meanEnergy:zeroPointEnergy+thermalEnergy,thermalFreeEnergy,freeEnergy:zeroPointEnergy+thermalFreeEnergy,entropy,heatCapacity});
 const total={};for(const key of ['logZ','logZThermal','thermalEnergy','zeroPointEnergy','meanEnergy','thermalFreeEnergy','freeEnergy','entropy','heatCapacity'])total[key]=modes*perMode[key];
 total.Z=zVisible(total.logZ);return {spacing,kT,modes,x,perMode,total:finiteFields(total)};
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
 let fn,L,logScale,tail=0;
 if(x<=1){fn=u=>u*u*modeCapacity(x*u);L=1;logScale=Math.log(9);}
 else{L=Math.min(x,64);fn=z=>z*z*modeCapacity(z);logScale=Math.log(9)-3*Math.log(x);if(x>64){tail=Math.exp(logScale-64+Math.log(64**4+4*64**3+12*64**2+24*64+24)-2*Math.log1p(-Math.exp(-64)));}}
 const coarse=simpson(fn,L,panels/2),fine=simpson(fn,L,panels);
 const scaled=v=>v===0?0:Math.exp(logScale+Math.log(v));
 const perAtom=scaled(fine),quadratureEstimate=scaled(Math.abs(fine-coarse)/15);
 return finiteFields({theta,kT,atoms,x,panels,perAtom,heatCapacity:atoms*perAtom,quadratureEstimate:atoms*quadratureEstimate,tailBound:atoms*tail,lowTemperatureReference:x>=1?Math.exp(Math.log(12*Math.PI**4/5)-3*Math.log(x)):null,highTemperatureLimit:3*atoms});
}
// H = -mu*field*s, s=±1, independent spins at positive T.
export function equilibriumParamagnet({field,moment,kT,spins=1}={}){
 check(bounded(field,-1e60,1e60)&&(field===0||Math.abs(field)>=MIN)&&bounded(moment,1e-60,1e60)&&thermal(kT)&&count(spins),'Invalid paramagnet settings');
 const h=moment*field,x=h/kT,a=Math.abs(x),lq=-2*a,q=Math.exp(lq),logDen=Math.log1p(q),logZ=a+logDen;
 const magnetisation=moment*Math.tanh(x),meanEnergy=-h*Math.tanh(x);
 const entropy=logDen+(a===0?0:Math.exp(Math.log(2*a)+lq-logDen));
 const heatCapacity=a===0?0:Math.exp(Math.log(4)+2*Math.log(a)+lq-2*logDen);
 const susceptibility=Math.exp(2*Math.log(moment)-Math.log(kT)+Math.log(4)+lq-2*logDen);
 const freeEnergy=-Math.abs(h)-Math.exp(Math.log(kT)+(a>18.5?lq:Math.log(logDen)));
 const probUp=(x>=0?1:q)/(1+q),probDown=(x>=0?q:1)/(1+q);
 const perSpin=finiteFields({logZ,Z:zVisible(logZ),probUp,probDown,logProbUp:x>=0?-logDen:lq-logDen,logProbDown:x>=0?lq-logDen:-logDen,magnetisation,meanEnergy,entropy,heatCapacity,susceptibility,freeEnergy});
 const total={};for(const key of ['logZ','magnetisation','meanEnergy','entropy','heatCapacity','susceptibility','freeEnergy'])total[key]=spins*perSpin[key];total.Z=zVisible(total.logZ);
 return {field,moment,kT,spins,x,perSpin,total:finiteFields(total)};
}
