// Constant logarithmic-volume rate, internally equilibrated monatomic ideal gas,
// one finite isothermal wall node, fixed ambient bath. Units: SI.
const R=8.31446261815324,E=8192*Number.EPSILON,N=6;
const scalar=(x,lo,hi,name)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<lo||x>hi||(x!==0&&Math.abs(x)<1e-100))throw new RangeError(name+' outside bounded domain');return x;};
const zero=()=>Array.from({length:N},()=>Array(N).fill(0));
const identity=()=>{const t=zero();for(let i=0;i<N;i++)t[i][i]=1;return t;};
const mul=(a,b)=>{const c=zero();for(let i=0;i<N;i++)for(let k=0;k<N;k++)if(a[i][k]!==0)for(let j=0;j<N;j++)c[i][j]+=a[i][k]*b[k][j];return c;};
// Positive shifted Taylor exponential, scaling and squaring. Shift ensures
// every matrix entry nonnegative, avoiding cancellation in transfer weights.
function expResponse(a,g,w,b){
 const m=zero();m[0][0]=-2*a/3-g;m[0][1]=g;m[1][0]=w;m[1][1]=-w-b;m[0][2]=1;m[1][3]=1;m[4][0]=1;m[5][1]=1;
 const shift=Math.max(0,-m[0][0],-m[1][1]);for(let i=0;i<N;i++)m[i][i]+=shift;
 const norm=Math.max(...m.map(r=>r.reduce((x,y)=>x+y,0))),s=Math.max(0,Math.ceil(Math.log2(Math.max(1,norm)))),scale=2**s;
 for(let i=0;i<N;i++)for(let j=0;j<N;j++)m[i][j]/=scale;
 let acc=identity(),term=identity();for(let k=1;k<=24;k++){term=mul(term,m);for(let i=0;i<N;i++)for(let j=0;j<N;j++){term[i][j]/=k;acc[i][j]+=term[i][j];}}
 const factor=Math.exp(-shift/scale);for(let i=0;i<N;i++)for(let j=0;j<N;j++)acc[i][j]*=factor;for(let k=0;k<s;k++)acc=mul(acc,acc);
 return acc;
}
const diag=(raw,error)=>{raw=raw===0?0:raw;return {raw,value:error===0||Math.abs(raw)>10000*error?raw:null,errorEstimate:error};};
const combine=(...xs)=>{let raw=0,c=0,err=0,scale=0;for(const x of xs){const y=raw+x.raw;c+=Math.abs(raw)>=Math.abs(x.raw)?(raw-y)+x.raw:(x.raw-y)+raw;raw=y;err+=x.errorEstimate;scale+=Math.abs(x.raw);}return diag(raw+c,err+E*scale);};
const term=(v,scale=Math.abs(v))=>diag(v,E*scale);
const times=(x,k)=>diag(x.raw*k,Math.abs(k)*(x.errorEstimate+E*Math.abs(x.raw)));
const sumWeights=(a,fg,fw)=>combine(times(fg,a[2]),times(fw,a[3]));
function logRatio(v1,v0){return Math.abs(v1-v0)<=.5*v0?Math.log1p((v1-v0)/v0):Math.log(v1/v0);}
export function finiteCapacityPistonWall(c){
 const n=scalar(c.n,1e-6,1e6,'n'),V0=scalar(c.volume0,1e-9,1e9,'volume0'),V1=scalar(c.volume1,1e-9,1e9,'volume1'),Tg=scalar(c.gasTemperature,.01,1e6,'gasTemperature'),Tw=scalar(c.wallTemperature,.01,1e6,'wallTemperature'),Ta=scalar(c.ambientTemperature,.01,1e6,'ambientTemperature'),Cw=scalar(c.wallCapacity,1e-6,1e12,'wallCapacity'),Kg=scalar(c.gasWallConductance,0,1e12,'gasWallConductance'),Kb=scalar(c.wallBathConductance,0,1e12,'wallBathConductance'),dt=scalar(c.duration,0,1e6,'duration'),Cg=1.5*n*R,a=logRatio(V1,V0),g=Kg*dt/Cg,w=Kg*dt/Cw,b=Kb*dt/Cw;
 if(Math.abs(a)>10||g>128||w>128||b>128||(dt===0&&V0!==V1)||[g,w,b].some(x=>x!==0&&x<1e-100))throw new RangeError('bounded dimensionless path');
 const A=expResponse(a,g,w,b),fg=combine(term(-2*a*Tg/3),term(g*(Tw-Tg))),fw=combine(term(w*(Tg-Tw)),term(b*(Ta-Tw)));
 const dg=sumWeights(A[0],fg,fw),dw=sumWeights(A[1],fg,fw),ig=sumWeights(A[4],fg,fw),iw=sumWeights(A[5],fg,fw),T1=Tg+dg.raw,W1=Tw+dw.raw;
 if(!Number.isFinite(T1)||!Number.isFinite(W1)||!(T1>0&&W1>0)||T1<=100*dg.errorEstimate||W1<=100*dw.errorEstimate)throw new RangeError('temperature unresolved');
 const work=times(combine(term(Tg),ig),n*R*a),qg=times(combine(term(Tw-Tg),iw,times(ig,-1)),Kg*dt),qb=times(combine(term(Ta-Tw),times(iw,-1)),Kb*dt),dUg=times(dg,Cg),dUw=times(dw,Cw);
 const entropyGas=Kg===0?diag(0,0):combine(times(diag(Math.log1p(dg.raw/Tg),dg.errorEstimate/T1+E*Math.abs(Math.log1p(dg.raw/Tg))),Cg),term(n*R*a));
 const entropyWall=times(diag(Math.log1p(dw.raw/Tw),dw.errorEstimate/W1+E*Math.abs(Math.log1p(dw.raw/Tw))),Cw),entropyBath=times(qb,-1/Ta),entropyTotal=combine(entropyGas,entropyWall,entropyBath);
 // Raw signed diagnostics are always returned; an authoritative value is null
 // near numerically unresolved cancellation. Errors are empirical guards,
 // not rigorous directed-rounding bounds.
 if(entropyTotal.value!==null&&entropyTotal.value<0)throw new RangeError('entropy sign unresolved');
 return {gasTemperature:T1,wallTemperature:W1,pressure:n*R*T1/V1,volume:V1,logVolumeRatio:a,gasCapacity:Cg,gasWallNumber:g,wallGasNumber:w,wallBathNumber:b,gasDelta:dg,wallDelta:dw,gasMeanTemperature:Tg+ig.raw,wallMeanTemperature:Tw+iw.raw,workByGas:work,heatIntoGas:qg,heatIntoWallFromBath:qb,gasEnergyChange:dUg,wallEnergyChange:dUw,gasResidual:dUg.raw-qg.raw+work.raw,wallResidual:dUw.raw+qg.raw-qb.raw,totalResidual:dUg.raw+dUw.raw+work.raw-qb.raw,entropyGas,entropyWall,entropyBath,entropyTotal};
}
