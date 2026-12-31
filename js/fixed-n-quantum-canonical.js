// Fixed-N noninteracting canonical occupation DP, bounded finite spectrum.
// Physical energy inputs share units with kT; entropy in k_B units.
const fail=msg=>{throw new RangeError(msg)};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const sum=xs=>{let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c;};
function state(d,z=0){return {z,logz:z===0?-Infinity:Math.log(z),logScale:0,m:Array(d).fill(0),cov:Array(d*d).fill(0),scale:Array(d*d).fill(0)};}
function merge(a,bz,bl,bls,bm,bc,bs,d){
 if(bz===0)return a;
 if(a.z===0)return {z:bz,logz:bl,logScale:bls,m:bm,cov:bc,scale:bs};
 const z=a.z+bz,p=a.z/z,q=bz/z,delta=bm.map((m,i)=>m-a.m[i]),m=a.m.map((v,i)=>p>=q?v+q*delta[i]:bm[i]-p*delta[i]);
 const cov=[],scale=[];
 for(let i=0;i<d;i++)for(let j=0;j<d;j++){
  const k=i*d+j,c=p*q*delta[i]*delta[j],x=p*a.cov[k],y=q*bc[k];
  cov[k]=sum([x,y,c]);scale[k]=p*a.scale[k]+q*bs[k]+Math.abs(c);
 }
 const top=Math.max(a.logz,bl),inc=Math.log1p(Math.exp(-Math.abs(a.logz-bl))),logz=top+inc,logScale=p*a.logScale+q*bls+Math.abs(top)+inc;
 return {z,logz,logScale,m,cov,scale};
}
function coefficients(stat,g,x,N){
 const a=[1],logs=[0],scales=[0],e=Math.exp(-x);
 for(let n=1;n<=N;n++){
  if(stat==='fermi'&&n>g){a.push(0);logs.push(-Infinity);scales.push(0);continue;}
  const ratio=stat==='bose'?(g+n-1)/n:stat==='fermi'?(g-n+1)/n:g/n;
  a.push(a[n-1]*ratio*e);logs.push(logs[n-1]+Math.log(ratio)-x);scales.push(scales[n-1]+Math.abs(Math.log(ratio))+x);
 }
 return {a,logs,scales};
}
function checkedAbsolute(a,b){
 const v=sum([a,b]),scale=Math.abs(a)+Math.abs(b);
 return Number.isFinite(v)&&(scale===0||Math.abs(v)>1e-10*scale||a===0||b===0)?v:null;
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
 let dp=Array.from({length:N+1},()=>state(d));dp[0].z=1;dp[0].logz=0;
 for(let i=0;i<L;i++){
  const c=coefficients(statistics,levels[i].degeneracy,x[i],N),next=Array.from({length:N+1},()=>state(d));
  for(let n=0;n<=N;n++)for(let k=0;k<=n;k++){
   const prev=dp[n-k],z=prev.z*c.a[k];if(z===0)continue;
   const m=prev.m.slice();m[i]=k;m[L]+=k*x[i];
   next[n]=merge(next[n],z,prev.logz+c.logs[k],prev.logScale+c.scales[k],m,prev.cov,prev.scale,d);
  }
  dp=next;
 }
 const a=dp[N];if(!(a.z>0&&finite(a.z)))fail('Canonical partition unresolved');
 const rawZ=a.logz,z=a.logScale===0||Math.abs(rawZ)>1e-10*a.logScale?rawZ:null,u=a.m[L],rawV=a.cov[L*d+L];
 const weightedCov=[],weightedScale=[];for(let i=0;i<L;i++)for(let j=0;j<L;j++){weightedCov.push(a.cov[i*d+j]*x[i]*x[j]);weightedScale.push(a.scale[i*d+j]*x[i]*x[j]);}
 const vSum=sum(weightedCov),vScale=sum(weightedScale),v=(vScale===0&&rawV===0)||(vScale>0&&rawV>1e-9*vScale&&Math.abs(rawV-vSum)<=1e-7*rawV)?rawV:null;
 const absShift=N*(min/kT),absZ=z===null?null:checkedAbsolute(z,-absShift),free=absZ===null?null:-kT*absZ;
 const absoluteU=checkedAbsolute(kT*u,N*min);
 const mean=a.m.slice(0,L),variance=mean.map((_,i)=>a.cov[i*d+i]),covariance=mean.map((_,i)=>mean.map((_,j)=>{
  const k=i*d+j,c=a.cov[k],sc=a.scale[k];return i===j||sc===0||Math.abs(c)>1e-9*sc?c:null;
 }));
 const covarianceRowResidual=covariance.map(row=>row.some(v=>v===null)?null:sum(row));
 const countResidual=sum(mean)-N;
 if(!finite(rawV)||rawV<0||variance.some(v=>!finite(v)||v<0)||Math.abs(countResidual)>1e-10*Math.max(1,N))fail('Canonical moment invariant failed');
 const entropy=z===null?null:checkedAbsolute(z,u);
 // Physical scale is optional; avoid false infinity and underflowed zero.
 const energyScale=kT*u,energyAboveReference=finite(energyScale)&&(u===0||energyScale!==0)?energyScale:null;
 return {statistics,particles,referenceEnergy:min,relativeLogPartition:z,rawRelativeLogPartition:rawZ,absoluteLogPartition:absZ,freeEnergy:free!==null&&finite(free)?free:null,meanEnergy: absoluteU,energyAboveReference,meanEnergyOverKTAboveReference:u,varianceEnergyOverKT2:v,rawVarianceEnergyOverKT2:rawV,heatCapacityOverKB:v,entropyOverKB:entropy,meanOccupation:mean,varianceOccupation:variance,covarianceOccupation:covariance,covarianceRowResidual,countResidual,model:'fixed-N-canonical'};
}
