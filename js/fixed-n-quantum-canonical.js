// Fixed-N noninteracting canonical occupation DP, bounded finite spectrum.
// Physical energy inputs share units with kT; entropy in k_B units.
const fail=msg=>{throw new RangeError(msg)};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const sum=xs=>{let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c;};
function state(d,z=0){return {z,logz:z===0?-Infinity:Math.log(z),logScale:0,entropy:0,entropyScale:0,m:Array(d).fill(0),cov:Array(d*d).fill(0),scale:Array(d*d).fill(0)};}
function merge(a,bz,bl,bls,be,bes,bm,bc,bs,d){
 if(bz===0)return a;
 if(a.z===0)return {z:bz,logz:bl,logScale:bls,entropy:be,entropyScale:bes,m:bm,cov:bc,scale:bs};
 const z=a.z+bz,p=a.z/z,q=bz/z,delta=bm.map((m,i)=>m-a.m[i]),m=a.m.map((v,i)=>p>=q?v+q*delta[i]:bm[i]-p*delta[i]);
 const cov=[],scale=[];
 for(let i=0;i<d;i++)for(let j=0;j<d;j++){
  const k=i*d+j,c=p*q*delta[i]*delta[j],x=p*a.cov[k],y=q*bc[k];
  cov[k]=sum([x,y,c]);scale[k]=p*a.scale[k]+q*bs[k]+Math.abs(c);
 }
 const top=Math.max(a.logz,bl),inc=Math.log1p(Math.exp(-Math.abs(a.logz-bl))),logz=top+inc,logScale=p*a.logScale+q*bls+Math.abs(top)+inc;
 const mix=p>=q?-p*Math.log1p(-q)-q*Math.log(q):-q*Math.log1p(-p)-p*Math.log(p),entropy=sum([p*a.entropy,q*be,mix]),entropyScale=p*a.entropyScale+q*bes+mix;
 return {z,logz,logScale,entropy,entropyScale,m,cov,scale};
}
function coefficients(stat,g,x,N){
 const a=[1],logs=[0],scales=[0],multiplicityLogs=[0];let choose=1n,mb=1;
 for(let n=1;n<=N;n++){
  if(stat==='fermi'&&n>g){a.push(0);logs.push(-Infinity);scales.push(0);multiplicityLogs.push(0);continue;}
  let multiplicity;
  if(stat==='boltzmann'){mb*=g/n;multiplicity=mb;}
  else{choose=choose*BigInt(stat==='bose'?g+n-1:g-n+1)/BigInt(n);multiplicity=Number(choose);}
  const logMultiplicity=Math.log(multiplicity);
  a.push(multiplicity*Math.exp(-n*x));logs.push(logMultiplicity-n*x);scales.push(Math.abs(logMultiplicity)+n*x);multiplicityLogs.push(logMultiplicity);
 }
 return {a,logs,scales,multiplicityLogs};
}
function checkedAbsolute(a,b){
 const v=sum([a,b]),scale=Math.abs(a)+Math.abs(b);
 return Number.isFinite(v)&&(scale===0||Math.abs(v)>1e-10*scale||a===0||b===0)?v:null;
}
// Independent pair marginals retain holes when a conditional mean rounds
// to an integer. Integer-centred products are summed before subtraction.
function pairMoments(cs,N,roots,Z){
 const L=cs.length,means=[],variances=[],cov=Array.from({length:L},()=>Array(L).fill(null)),scales=Array.from({length:L},()=>Array(L).fill(0));
 function excluding(i,j){
  let d=Array(N+1).fill(0);d[0]=1;
  for(let l=0;l<L;l++)if(l!==i&&l!==j){const n=Array(N+1).fill(0);for(let t=0;t<=N;t++)n[t]=sum(Array.from({length:t+1},(_,k)=>d[t-k]*cs[l].a[k]));d=n;}
  return d;
 }
 for(let i=0;i<L;i++)for(let j=i;j<L;j++){
  const d=excluding(i,j),a=[],b=[],ab=[],ws=[];
  for(let k=0;k<=N;k++)for(let l=0;l<=(i===j?0:N-k);l++){
   const w=cs[i].a[k]*(i===j?1:cs[j].a[l])*d[N-k-l]/Z;if(!w)continue;
   const x=k-roots[i],y=i===j?x:l-roots[j];ws.push(w);a.push(w*x);b.push(w*y);ab.push(w*x*y);
  }
  const wa=sum(ws),ma=sum(a)/wa,mb=sum(b)/wa,cross=sum(ab)/wa,c=sum([cross,-ma*mb]),sc=sum(ab.map(Math.abs))/wa+sum(a.map(Math.abs))*sum(b.map(Math.abs))/(wa*wa);
  if(i===j){
   means[i]=roots[i]+ma;variances[i]=c;cov[i][i]=c;scales[i][i]=sc;
  }else{cov[i][j]=cov[j][i]=sc===0||Math.abs(c)>1e-9*sc?c:null;scales[i][j]=scales[j][i]=sc;}
 }
 return {means,variances,cov,scales};
}
export function fixedNCanonicalGas({statistics,levels,particles,kT}={}){
 if(!['bose','fermi','boltzmann'].includes(statistics)||!Array.isArray(levels)||levels.length<1||levels.length>12||!Number.isInteger(particles)||particles<0||particles>24||!finite(kT)||kT<1e-100||kT>1e100)fail('Invalid bounded canonical gas');
 for(let i=0;i<levels.length;i++){const l=levels[i];if(!l||!finite(l.energy)||Math.abs(l.energy)>1e100||!Number.isInteger(l.degeneracy)||l.degeneracy<1||l.degeneracy>64)fail('Invalid level');}
 if(statistics==='fermi'&&particles>sum(levels.map(l=>l.degeneracy)))fail('Fermi fixed-N capacity exceeded');
 let min=Math.min(...levels.map(l=>l.energy)),x=levels.map(l=>(l.energy-min)/kT);
 if (particles>0&&Math.max(...x)*particles>300)fail('Canonical thermal spread exceeds finite weight domain');
 // Distinct stored levels must remain distinguishable both in reduced
 // coordinate and pair gaps. No inferred DC identity from rounded splitting.
 if(x.some((v,i)=>!finite(v)||v>300||levels[i].energy!==min&&(v<1e-50)))fail('Reduced gap outside representable domain');
 for(let i=0;i<x.length;i++)for(let j=0;j<i;j++)if(levels[i].energy!==levels[j].energy&&Math.abs(x[i]-x[j])<1e-50)fail('Distinct reduced energies unresolved');
 const L=levels.length,d=L+1,N=particles;
 const allCoefficients=levels.map((l,i)=>coefficients(statistics,l.degeneracy,x[i],N));
 let dp=Array.from({length:N+1},()=>state(d));dp[0].z=1;dp[0].logz=0;
 for(let i=0;i<L;i++){
  const c=allCoefficients[i],next=Array.from({length:N+1},()=>state(d));
  for(let n=0;n<=N;n++)for(let k=0;k<=n;k++){
   const prev=dp[n-k],z=prev.z*c.a[k];if(z===0)continue;
   const m=prev.m.slice();m[i]=k;m[L]+=k*x[i];
   next[n]=merge(next[n],z,prev.logz+c.logs[k],prev.logScale+c.scales[k],prev.entropy+c.multiplicityLogs[k],prev.entropyScale+Math.abs(c.multiplicityLogs[k]),m,prev.cov,prev.scale,d);
  }
  dp=next;
 }
 const a=dp[N];if(!(a.z>0&&finite(a.z)))fail('Canonical partition unresolved');
 const rawZ=a.logz,z=a.logScale===0||Math.abs(rawZ)>1e-10*a.logScale?rawZ:null,u=a.m[L],rawV=a.cov[L*d+L];
 const pair=pairMoments(allCoefficients,N,a.m.slice(0,L).map(Math.round),a.z),mean=pair.means,variance=pair.variances,covariance=pair.cov;
 // Fixed total N permits shifting *all* energy coordinates by any
 // reference. Try each stored level and choose the best-conditioned
 // covariance contraction, forming pair gaps directly from inputs.
 let v=null,best=-1;
 for(const ref of levels){
  const dx=levels.map(l=>(l.energy-ref.energy)/kT),weightedCov=[],weightedScale=[];let unresolved=false;
  for(let i=0;i<L;i++)for(let j=0;j<L;j++){const cv=covariance[i][j],factor=dx[i]*dx[j];if(cv===null&&factor!==0)unresolved=true;weightedCov.push((cv??0)*factor);weightedScale.push(pair.scales[i][j]*Math.abs(factor));}
  const vs=sum(weightedCov),sc=sum(weightedScale),condition=sc===0?(vs===0?1:-1):vs/sc;
  if(!unresolved&&condition>1e-9&&condition>best){v=vs;best=condition;}
 }
 const physicalShift=N*min,absShift=physicalShift/kT,shiftResolved=physicalShift===0||Math.abs(absShift)>=2.2250738585072014e-308,absZ=z===null||!shiftResolved?null:checkedAbsolute(z,-absShift),free=z===null?null:checkedAbsolute(physicalShift,-kT*z);
 const absoluteU=checkedAbsolute(kT*u,physicalShift);
 const covarianceRowResidual=covariance.map(row=>row.some(v=>v===null)?null:sum(row));
 const countResidual=sum(mean)-N;
 if(!finite(rawV)||rawV<0||variance.some(v=>!finite(v)||v<0)||Math.abs(countResidual)>1e-10*Math.max(1,N))fail('Canonical moment invariant failed');
 const entropy=a.entropyScale===0||Math.abs(a.entropy)>1e-9*a.entropyScale?a.entropy:null;
 // Physical scale is optional; avoid false infinity and underflowed zero.
 const energyScale=kT*u,energyAboveReference=finite(energyScale)&&(u===0||energyScale!==0)?energyScale:null;
 return {statistics,particles,referenceEnergy:min,relativeLogPartition:z,rawRelativeLogPartition:rawZ,absoluteLogPartition:absZ,freeEnergy:free!==null&&finite(free)?free:null,meanEnergy: absoluteU,energyAboveReference,meanEnergyOverKTAboveReference:u,varianceEnergyOverKT2:v,rawVarianceEnergyOverKT2:rawV,heatCapacityOverKB:v,entropyOverKB:entropy,meanOccupation:mean,varianceOccupation:variance,covarianceOccupation:covariance,covarianceRowResidual,countResidual,model:'fixed-N-canonical'};
}
