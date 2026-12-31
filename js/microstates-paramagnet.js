// Finite microstate dynamics and noninteracting bath-coupled spins.
// Energies use one consistent unit; magnetisation is moment times signed spin
// count. Heat enters and work is done ON the system (unlike some engine labs).
import {canonicalGibbs,equilibriumParamagnet} from './canonical-thermodynamics.js';
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const dense=(a,n)=>Array.isArray(a)&&a.length===n&&Array.from({length:n},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const int=(x,lo,hi)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const bounded=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
const sum=a=>a.reduce((s,v)=>s+v,0);
function gcd(a,b){while(b){const t=a%b;a=b;b=t}return Math.abs(a)}
function graph(config){
 const {energy,allowed,transitions,denominator,start}=config??{},n=energy?.length;
 check(int(n,1,64)&&dense(energy,n)&&energy.every(v=>bounded(v,-1e80,1e80))&&dense(allowed,n)&&allowed.every(v=>typeof v==='boolean')&&int(start,0,n-1)&&allowed[start]&&int(denominator,1,1e6)&&dense(transitions,n),'Invalid finite graph');
 check(transitions.every((row,i)=>dense(row,n)&&row.every((v,j)=>int(v,0,denominator)&&((allowed[i]&&allowed[j])||v===0))&&sum(row)===(allowed[i]?denominator:0)),'Invalid transition row');
 return {energy,allowed,transitions,denominator,start,n};
}
function reach(g,start,reverse=false){
 const seen=Array(g.n).fill(false),depth=Array(g.n).fill(-1),queue=[start];seen[start]=true;depth[start]=0;
 for(let k=0;k<queue.length;k++){const i=queue[k];for(let j=0;j<g.n;j++)if((reverse?g.transitions[j][i]:g.transitions[i][j])>0&&!seen[j]){seen[j]=true;depth[j]=depth[i]+1;queue.push(j)}}
 return {indices:queue.slice().sort((a,b)=>a-b),seen,depth};
}
function exactCertificate(g,weights){
 if(weights===undefined)return null;
 check(dense(weights,g.n)&&weights.every((v,i)=>int(v,0,1e6)&&(!g.allowed[i]?v===0:true))&&sum(weights)>0,'Invalid integer stationary weights');
 const residual=g.energy.map((_,j)=>sum(weights.map((w,i)=>w*g.transitions[i][j]))-weights[j]*g.denominator);
 const currents=g.energy.map((_,i)=>g.energy.map((_,j)=>weights[i]*g.transitions[i][j]-weights[j]*g.transitions[j][i]));
 return {stationary:residual.every(v=>v===0),detailedBalance:currents.every(r=>r.every(v=>v===0)),residual,currents,probability:weights.map(w=>w/sum(weights)),totalWeight:sum(weights)};
}
export function microstateAccessibility(config){
 const g=graph(config),a=reach(g,g.start),b=reach(g,g.start,true);
 const component=a.indices.filter(i=>b.seen[i]),closed=component.length===a.indices.length;
 let period=null;if(closed){period=0;for(const i of component)for(const j of component)if(g.transitions[i][j])period=gcd(period,a.depth[i]+1-a.depth[j]);}
 const allowedIndices=g.energy.map((_,i)=>i).filter(i=>g.allowed[i]);
 const kT=config.kT;check(bounded(kT,1e-80,1e80),'Invalid thermal energy');
 const ensemble=indices=>({indices,gibbs:canonicalGibbs({levels:indices.map(i=>({energy:g.energy[i]})),kT})});
 return {totalCount:g.n,allowedCount:allowedIndices.length,reachableCount:a.indices.length,reachable:a.indices,communicating:component,componentClosed:closed,period,irreducible:closed&&component.length===allowedIndices.length,certificate:exactCertificate(g,config.stationaryWeights),allowedEnsemble:ensemble(allowedIndices),reachableEnsemble:ensemble(a.indices)};
}
export function microstateWalk(config,{steps,tickets}={}){
 const g=graph(config);check(int(steps,0,4096)&&dense(tickets,steps)&&tickets.every(v=>int(v,0,g.denominator-1)),'Expected one integer ticket per step');
 let current=g.start,prob=g.energy.map((_,i)=>i===current?1:0),history=[current],counts=prob.slice();
 for(let k=0;k<steps;k++){
  const next=g.energy.map((_,j)=>sum(prob.map((p,i)=>p*g.transitions[i][j]))/g.denominator);prob=next;
  let ticket=tickets[k];for(let j=0;j<g.n;j++){ticket-=g.transitions[current][j];if(ticket<0){current=j;break}}
  history.push(current);counts[current]++;
 }
 const histogram=counts.map(c=>c/(steps+1)),entropy=-sum(histogram.map(p=>p===0?0:p*Math.log(p)));
 return {history,counts,histogram,histogramEntropy:entropy,distribution:prob,distributionMass:sum(prob)};
}
// A bath with independent per-spin rates gamma*p_eq and gamma*(1-p_eq).
// The exact transition over a constant field uses 1-exp(-gamma*time).
function bath(c){
 const {field,moment,kT,rate,time,spins}=c??{};
 check(bounded(field,-1e30,1e30)&&bounded(moment,1e-30,1e30)&&bounded(kT,1e-60,1e60)&&bounded(rate,0,1e12)&&bounded(time,0,1e12)&&int(spins,1,1024),'Invalid spin-bath settings');
 const h=moment*field,x=h/kT,z=rate*time;
 // Moderate bounded model: reject unresolved nonzero dimensionless values and
 // exponential tails that exceed this teaching kernel's sampling precision.
 check(Math.abs(x)<=40&&(field===0||Math.abs(x)>=1e-100)&&(rate===0||time===0||z>=1e-100),'Spin-bath scale outside resolved range');
 const equilibrium=equilibriumParamagnet({field,moment,kT,spins}),a=-Math.expm1(-z);
 return {h,x,z,a,equilibrium,up:equilibrium.perSpin.probUp*a,down:equilibrium.perSpin.probDown*a};
}
function previousField(c){check(bounded(c.previousField,-1e30,1e30)&&(c.previousField===0||Math.abs(c.previousField)>=1e-120),'Invalid previous field');return c.previousField}
function ledger(c,b,initial,d,heatResolved){
 const workOn=-c.moment*(c.field-previousField(c))*(initial*c.spins);
 const heatIn=heatResolved?(-b.h*c.spins*b.a)*d:null,net=heatResolved?workOn+heatIn:null;
 const energyResolved=heatResolved&&(workOn===0||heatIn===0||Math.abs(net)>1e-10*(Math.abs(workOn)+Math.abs(heatIn)));
 return {workOn,heatIn,deltaEnergy:energyResolved?net:null,heatResolved,energyResolved};
}
export function expectedParamagnetStep(config){
 const b=bath(config),m=config.meanSpin;check(bounded(m,-1,1),'Invalid mean spin');
 const target=Math.tanh(b.x),p=b.equilibrium.perSpin;
 const terms=Math.abs(m)>.9?[(1-m)*p.probUp,-(1+m)*p.probDown]:[target,-m];
 const d=sum(terms),resolved=b.a===0||b.x===0||Math.abs(d)>1e-10*sum(terms.map(Math.abs));
 const delta=b.a*d,parts=[m*Math.exp(-b.z),target*b.a],rawMean=sum(parts),roundedMeanSpin=Math.max(-1,Math.min(1,rawMean));
 const meanSpinResolved=parts[0]===0||parts[1]===0||Math.sign(parts[0])===Math.sign(parts[1])||Math.abs(rawMean)>1e-10*sum(parts.map(Math.abs));
 const scaledMean=scale=>{if(scale===0)return 0;const first=scale*m*Math.exp(-b.z),tail=Math.abs(first)<1e-280&&m!==0?Math.sign(scale)*Math.sign(m)*Math.exp(Math.log(Math.abs(scale))+Math.log(Math.abs(m))-b.z):first;return tail+scale*target*b.a};
 // meanSpin may round unchanged; meanSpinChange represents the theoretical
 // increment for this single step, or null where rounding masks its sign.
 const e=ledger(config,b,m,d,resolved||b.h===0);
 return {meanSpin:meanSpinResolved?roundedMeanSpin:null,roundedMeanSpin,meanSpinResolved,meanSpinChange:resolved?delta:null,targetMeanSpin:target,magnetisation:meanSpinResolved?scaledMean(config.moment*config.spins):null,energy:meanSpinResolved?scaledMean(-b.h*config.spins):null,flipUp:b.up,flipDown:b.down,equilibrium:b.equilibrium,...e};
}
function twoProduct(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b),al=a-ah,bl=b-bh;return [p,((ah*bh-p)+ah*bl+al*bh)+al*bl]}
function twoSum(a,b){const t=a+b,z=t-a;return [t,(a-(t-z))+(b-z)]}
function exactDifference(a,b,c,d){const [p,pl]=twoProduct(a,b),[q,ql]=twoProduct(c,d),[r,rl]=twoSum(p,-q),[s,sl]=twoSum(pl,-ql),[t,tl]=twoSum(r,s);return t+(rl+sl+tl)}
export function sampledParamagnetStep(config){
 const b=bath(config),n=config.spins,s=config.state,uniforms=config.uniforms;
 check(dense(s,n)&&s.every(v=>v===-1||v===1)&&dense(uniforms,n)&&uniforms.every(u=>bounded(u,0,1)&&u<1),'Invalid spins or supplied uniforms');
 const next=s.map((v,i)=>uniforms[i]<(v===1?b.down:b.up)?-v:v),before=sum(s),after=sum(next),delta=after-before;
 const workOn=-config.moment*(config.field-previousField(config))*before,heatIn=-b.h*delta;
 return {state:next,up:(n+after)/2,flips:next.filter((v,i)=>v!==s[i]).length,magnetisation:config.moment*after,energy:-b.h*after,workOn,heatIn,deltaEnergy:config.moment*exactDifference(config.previousField,before,config.field,after),flipUp:b.up,flipDown:b.down,equilibrium:b.equilibrium};
}
