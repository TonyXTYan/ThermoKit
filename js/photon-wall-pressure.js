// Normalized virtual specular rays (c=1), no real apparatus or thermalization.
const fail=m=>{throw new RangeError(m)};
const finite=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const EPS=Number.EPSILON,ZETA3=1.2020569031595942854,ZETA4=Math.PI**4/90;
const sum=xs=>{let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t;}return s+c;};
const logAdd=(a,b)=>a===-Infinity?b:b===-Infinity?a:Math.max(a,b)+Math.log1p(Math.exp(-Math.abs(a-b)));
const logSum=xs=>xs.reduce(logAdd,-Infinity);
function vec(v,a,b){if(!Array.isArray(v)||v.length!==3)fail('Expected dense three-vector');for(let i=0;i<3;i++)if(!finite(v[i],a,b))fail('Invalid finite three-vector');return [...v];}
const view=new DataView(new ArrayBuffer(8));
// Exact nonnegative binary64 dyadic representation.
function dyadic(x){if(x===0)return [0n,0];view.setFloat64(0,x,false);let b=view.getBigUint64(0,false),e=Number((b>>52n)&2047n),m=b&((1n<<52n)-1n);if(e!==0)m|=1n<<52n;return [m,e===0?-1074:e-1023-52];}
function product(x,y,extra=0){let [a,e]=dyadic(x),[b,f]=dyadic(y);return [a*b,e+f+extra];}
function scaled([m,e],ref){return m===0n?0n:m<<BigInt(e-ref);}
function rounded(m,e){if(m===0n)return 0;const b=m.toString(2).length,cut=Math.max(0,b-53,-1074-e);let hi=m>>BigInt(cut);if(cut){const half=1n<<BigInt(cut-1),lo=m-(hi<<BigInt(cut));if(lo>half||(lo===half&&(hi&1n)))hi++;}
 return Number(hi)*2**(e+cut);}
function logExact(m,e){if(m===0n)return -Infinity;const b=m.toString(2).length,cut=Math.max(0,b-53);return Math.log(Number(m>>BigInt(cut)))+(e+cut)*Math.LN2;}
function exactSum(terms){const nz=terms.filter(([m])=>m!==0n);if(!nz.length)return [0n,0];const e=Math.min(...nz.map(t=>t[1]));return [nz.reduce((s,t)=>s+scaled(t,e),0n),e];}
function signedDifference(a,b){const e=Math.min(a[1],b[1]),x=scaled(a,e)-scaled(b,e);return x<0n?-rounded(-x,e):rounded(x,e);}
function momentumBalance(wplus,wminus,cplus,cminus){const e=Math.min(wplus[1],wminus[1],cplus[1],cminus[1]);if(scaled(wplus,e)+scaled(cplus,e)!==scaled(wminus,e)+scaled(cminus,e))fail('Exact momentum balance failed');}
function axis(L,x,v,dt){
 if(v>0&&x===L||v<0&&x===0)fail('Outward initial boundary; use inward post-reflection state');
 if(v===0||dt===0)return {position:x,velocity:v,minus:0,plus:0,exactBoundary:x===0||x===L};
 const dl=dyadic(L),dx=dyadic(x),dp=product(Math.abs(v),dt),e=Math.min(dl[1],dx[0]===0n?dl[1]:dx[1],dp[0]===0n?dl[1]:dp[1]);
 const li=scaled(dl,e),xi=scaled(dx,e),di=scaled(dp,e),z=v>0?xi:li-xi;
 const total=z+di,q=total/li,r=total%li;
 if(q>100000001n)fail('Hit count exceeds admitted window');
 const n=Number(q),far=Math.ceil(n/2),near=Math.floor(n/2),oriented=n%2?li-r:r,px=v>0?oriented:li-oriented,p=rounded(px,e);
 // Never mistake a rounded interior state for an exact wall endpoint.
 if(px!==0n&&px!==li&&(p===0||p===L))fail('Interior endpoint rounds to wall; unresolved resume state');
 const velocity=n%2?-v:v;
 return {position:p,velocity,minus:v>0?near:far,plus:v>0?far:near,exactBoundary:px===0n||px===li};
}
function geometry(lengths){return vec(lengths,1e-3,1e3);}
function photonState(photon,L){if(!photon||!finite(photon.energy,Number.MIN_VALUE,1e6))fail('Invalid normalized photon energy');let position=vec(photon.position,0,1e3),direction=vec(photon.direction,-1,1);if(position.some((x,i)=>x>L[i]))fail('Photon outside box');
 const normResidual=sum(direction.map(x=>x*x))-1;if(Math.abs(normResidual)>1e-12)fail('Expected unit direction within guard');return {position,direction,energy:photon.energy,normResidual};}
function windowTime(dt){if(!finite(dt,0,1e5)||(dt!==0&&dt<1e-8))fail('Invalid finite virtual time window');}
export function virtualPhotonFold({lengths,photon,time}={}){
 const L=geometry(lengths);windowTime(time);const p=photonState(photon,L),a=L.map((l,i)=>axis(l,p.position[i],p.direction[i],time));
 const counts=a.flatMap(v=>[v.minus,v.plus]),impulses=[],net=[],momentumChange=[];
 for(let i=0;i<3;i++){const t=product(p.energy,Math.abs(p.direction[i]),1),m=[t[0]*BigInt(counts[2*i]),t[1]],q=[t[0]*BigInt(counts[2*i+1]),t[1]];
  impulses.push(rounded(...m),rounded(...q));const delta=signedDifference(q,m),flip=a[i].velocity!==p.direction[i],cp=flip&&p.direction[i]<0?t:[0n,0],cm=flip&&p.direction[i]>0?t:[0n,0];momentumBalance(q,m,cp,cm);net.push(delta);momentumChange.push(signedDifference(cp,cm));
 }
 return {photon:{position:a.map(v=>v.position),direction:a.map(v=>v.velocity),energy:p.energy},counts,wallImpulses:impulses,netWallMomentum:net,photonMomentumChange:momentumChange,momentumResidual:[0,0,0],energyChange:0,normResidual:p.normResidual,exactBoundary:a.map(v=>v.exactBoundary)};
}
function exactPressure(m,e,den){const value=rounded(m,e),log=logExact(m,e)-Math.log(den);return {value:value>=2.2250738585072014e-308?value/den:Math.exp(log),log};}
export function virtualPhotonPressure({lengths,photons,time}={}){
 const L=geometry(lengths);windowTime(time);if(!Array.isArray(photons)||photons.length<1||photons.length>4096)fail('Invalid finite photon ensemble');
 const V=L[0]*L[1]*L[2],areas=L.map((_,i)=>L[(i+1)%3]*L[(i+2)%3]),terms=Array.from({length:6},()=>[]),changeTerms=Array.from({length:6},()=>[]),counts=Array(6).fill(0),frames=[],energies=[],expectedLogs=[[],[],[]],envelopeLogs=[[],[],[]];
 for(let j=0;j<photons.length;j++){
  const p=photonState(photons[j],L),a=L.map((l,i)=>axis(l,p.position[i],p.direction[i],time));energies.push(p.energy);frames.push({position:a.map(v=>v.position),direction:a.map(v=>v.velocity),energy:p.energy});
  for(let i=0;i<3;i++){
   const z=Math.abs(p.direction[i]),t=product(p.energy,z,1);
   counts[2*i]+=a[i].minus;counts[2*i+1]+=a[i].plus;terms[2*i].push([t[0]*BigInt(a[i].minus),t[1]]);terms[2*i+1].push([t[0]*BigInt(a[i].plus),t[1]]);
   if(a[i].velocity!==p.direction[i])changeTerms[2*i+(p.direction[i]<0?1:0)].push(t);
   if(z>0){expectedLogs[i].push(Math.log(p.energy)+2*Math.log(z));envelopeLogs[i].push(Math.log(2*p.energy)+Math.log(z));}
  }
 }
 const totals=terms.map(exactSum),wallImpulses=totals.map(t=>rounded(...t)),netWallMomentum=[0,1,2].map(i=>signedDifference(totals[2*i+1],totals[2*i])),changeTotals=changeTerms.map(exactSum),photonMomentumChange=[0,1,2].map(i=>{momentumBalance(totals[2*i+1],totals[2*i],changeTotals[2*i+1],changeTotals[2*i]);return signedDifference(changeTotals[2*i+1],changeTotals[2*i]);}),totalEnergy=sum(energies);
 const expectedPressure=expectedLogs.map(xs=>Math.exp(logSum(xs)-Math.log(V))),logExpectedPressure=expectedLogs.map(xs=>logSum(xs)-Math.log(V));
 const pressure=time===0?null:totals.map(([m,e],i)=>exactPressure(m,e,areas[Math.floor(i/2)]*time).value),logPressure=time===0?null:totals.map(([m,e],i)=>exactPressure(m,e,areas[Math.floor(i/2)]*time).log);
 const logFiniteWindowEnvelope=time===0?null:envelopeLogs.map((xs,i)=>logSum(xs)-Math.log(areas[i]*time)),finiteWindowEnvelope=logFiniteWindowEnvelope?.map(Math.exp)??null;
 const isotropicPressureReference=totalEnergy/(3*V),logIsotropicConditionalSE=.5*(Math.log(4/45)+logSum(energies.map(e=>2*Math.log(e))))-Math.log(V),isotropicConditionalSE=Math.exp(logIsotropicConditionalSE);
 return {lengths:L,time,photons:frames,totalEnergy,energyChange:0,volume:V,wallAreas:areas,counts,wallImpulses,netWallMomentum,photonMomentumChange,momentumResidual:[0,0,0],pressure,logPressure,expectedPressure,logExpectedPressure,finiteWindowEnvelope,logFiniteWindowEnvelope,isotropicPressureReference,isotropicConditionalSE,logIsotropicConditionalSE,model:'virtual-specular-ray-window'};
}
export function virtualIsotropicDirection(u,v){
 if(!finite(u,0,1)||u===1||!finite(v,0,1)||v===1)fail('Expected supplied uniforms in [0,1)');
 const z=2*u-1,r=Math.sqrt(4*u*(1-u)),nearest=Math.round(4*v),quadrant=nearest%4,angle=(4*v-nearest)*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
 const [x,y]=[[c,s],[-s,c],[-c,-s],[s,-c]][quadrant];return [r*x,r*y,z].map(v=>v===0?0:v);
}
export function virtualPlanckPhotonNumberSample({uniforms,kMax=1024}={}){
 if(!Number.isSafeInteger(kMax)||kMax<1||kMax>4096||!Array.isArray(uniforms)||uniforms.length!==4)fail('Invalid Planck sample input');
 for(let i=0;i<4;i++)if(!finite(uniforms[i],0,1)||uniforms[i]===1||(i>0&&uniforms[i]===0))fail('Expected supplied mixture/gamma uniforms');
 const weights=Array.from({length:kMax},(_,i)=>1/(i+1)**3),Z=sum(weights),target=uniforms[0]*Z;let k=kMax,c=0,comp=0;
 for(let j=0;j<kMax;j++){let t=c+weights[j];comp+=Math.abs(c)>=weights[j]?(c-t)+weights[j]:(weights[j]-t)+c;c=t;const prefix=c+comp;
  if(j<kMax-1&&Math.abs(target-prefix)<=8*EPS*Z)fail('Mixture threshold unresolved');
  if(target<prefix){k=j+1;break;}
 }
 const x=-sum(uniforms.slice(1).map(Math.log))/k;
 return {energyOverKT:x,mixtureIndex:k,kMax,conditionalMeanEnergyOverKT:3*sum(weights.map((w,i)=>w/(i+1)))/Z,fullMeanEnergyOverKT:3*ZETA4/ZETA3,omittedProbabilityLower:1/(2*(kMax+1)**2*ZETA3),omittedProbabilityUpper:1/(2*kMax*kMax*ZETA3),model:'truncated-Planck-number-mixture'};
}
