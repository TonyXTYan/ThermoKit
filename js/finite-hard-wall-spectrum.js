// Rectangular hard-wall Dirichlet box. E = E_unit * sum(w_i*n_i^2).
// Integer w_i encode inverse squared side-length ratios, n_i>=1.
const fail=m=>{throw new RangeError(m)};
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const sum=xs=>{let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t;}return s+c;};
const logAdd=(a,b)=>a===-Infinity?b:b===-Infinity?a:Math.max(a,b)+Math.log1p(Math.exp(-Math.abs(a-b)));
const logSum=xs=>xs.reduce(logAdd,-Infinity);
const log1pExp=x=>x>0?x+Math.log1p(Math.exp(-x)):Math.log1p(Math.exp(x));
function check({weights,caps,spin=1}={}){
 if(!Array.isArray(weights)||!Array.isArray(caps)||weights.length<1||weights.length>3||caps.length!==weights.length||!int(spin,1,64))fail('Invalid hard-wall box geometry');
 for(let i=0;i<weights.length;i++)if(!int(weights[i],1,1024)||!int(caps[i],1,64))fail('Invalid integer geometry or cap');
 const groundIndex=sum(weights),firstOmittedIndex=groundIndex+Math.min(...weights.map((w,i)=>w*((caps[i]+1)**2-1)));
 return {weights:[...weights],caps:[...caps],spin,dimension:weights.length,groundIndex,firstOmittedIndex,completeThrough:firstOmittedIndex-1};
}
export function hardWallWeylCount({weights,spin=1,index}={}){
 if(!Array.isArray(weights)||weights.length<1||weights.length>3||!int(spin,1,64)||!Number.isFinite(index)||index<0||index>1e12)fail('Invalid Weyl comparator');
 for(let i=0;i<weights.length;i++)if(!int(weights[i],1,1024))fail('Invalid integer geometry');
 const d=weights.length,p=weights.reduce((a,b)=>a*b,1),orthant=[0,1,Math.PI/4,Math.PI/6][d];
 const raw=spin*orthant*index**(d/2)/Math.sqrt(p);
 return index>0&&raw<2.2250738585072014e-308?Math.exp(Math.log(spin*orthant)+(d/2)*Math.log(index)-.5*Math.log(p)):raw;
}
export function hardWallBoxSpectrum({weights,caps,spin=1,binWidth=1}={}){
 const c=check({weights,caps,spin});if(!int(binWidth,1,1e7))fail('Invalid integer DOS bin width');
 const counts=new Map();function visit(i,E){if(i===c.dimension){counts.set(E,(counts.get(E)??0)+c.spin);return;}for(let n=1;n<=c.caps[i];n++)visit(i+1,E+c.weights[i]*n*n);}
 visit(0,0);let cumulative=0;const bins=new Map();
 const shells=Array.from(counts).sort((a,b)=>a[0]-b[0]).map(([index,degeneracy])=>{cumulative+=degeneracy;const start=Math.floor(index/binWidth)*binWidth;bins.set(start,(bins.get(start)??0)+degeneracy);return {index,degeneracy,cumulativeCount:cumulative,complete:index<=c.completeThrough};});
 const histogram=Array.from(bins).map(([start,count])=>({start,endExclusive:start+binWidth,count,density:count/binWidth,complete:start+binWidth-1<=c.completeThrough}));
 const completeCount=sum(shells.filter(s=>s.complete).map(s=>s.degeneracy));
 return {...c,binWidth,shells,histogram,totalEnumerated:cumulative,completeCount,weylLeadingAtCompleteThrough:hardWallWeylCount({weights:c.weights,spin,index:c.completeThrough}),model:'finite-rectangular-hard-wall'};
}
export function hardWallCountAt({weights,caps,spin=1,index}={}){
 if(!int(index,0,1e12))fail('Invalid count index');
 const s=hardWallBoxSpectrum({weights,caps,spin});let count=0;
 for(const shell of s.shells){if(shell.index>index)break;count=shell.cumulativeCount;}
 return {index,count,complete:index<=s.completeThrough,completeThrough:s.completeThrough,weylLeading:hardWallWeylCount({weights,spin,index})};
}
// Shifted axis partition, positive log moment sums. For the mathematical
// infinite omitted sum r>=M+1, each next-term ratio <= exp[-a(2M+3)].
function axis(w,M,tau){
 const a=w/tau,q=Array.from({length:M},(_,i)=>w*((i+1)**2-1)),logs=q.map(v=>-v/tau);
 const logExcited=logSum(logs.slice(1)),logS=log1pExp(logExcited);
 const meanLog=logSum(q.slice(1).map((v,i)=>logs[i+1]+Math.log(v)))-logS;
 const varianceLogs=[];
 for(let i=0;i<M;i++)for(let j=i+1;j<M;j++)varianceLogs.push(logs[i]+logs[j]+2*Math.log(q[j]-q[i]));
 const varianceLog=logSum(varianceLogs)-2*logS;
 const first=w*((M+1)**2-1),logTailLower=-first/tau,logTailUpper=logTailLower-Math.log(-Math.expm1(-a*(2*M+3)));
 const logTailRatioLower=logTailLower-logS,logTailRatioUpper=logTailUpper-logS;
 return {weight:w,cap:M,logExcitedWeight:logExcited,logShiftedPartition:logS,logMeanIndexAboveGround:meanLog,logVarianceEnergyIndex:varianceLog,meanIndexAboveGround:Math.exp(meanLog),varianceEnergyIndex:Math.exp(varianceLog),logTailLower,logTailUpper,logTailRatioLower,logTailRatioUpper};
}
function productOmittedLog(axes,key){
 const logs=[];for(let mask=1;mask<(1<<axes.length);mask++){let v=0;for(let j=0;j<axes.length;j++)if(mask&(1<<j))v+=axes[j][key];logs.push(v);}return logSum(logs);
}
export function hardWallSingleParticlePartition({weights,caps,spin=1,tau}={}){
 const c=check({weights,caps,spin});if(typeof tau!=='number'||!Number.isFinite(tau)||tau<1e-6||tau>1e12)fail('Invalid reduced temperature tau');
 const axes=c.weights.map((w,i)=>axis(w,c.caps[i],tau));
 const logExcitedSpatialWeight=productOmittedLog(axes,'logExcitedWeight'),logSpatialPartition=log1pExp(logExcitedSpatialWeight),logShiftedPartition=Math.log(spin)+logSpatialPartition,shift=c.groundIndex/tau,rawLogUnshiftedPartition=logShiftedPartition-shift;
 const logUnshiftedPartition=logShiftedPartition===0||Math.abs(rawLogUnshiftedPartition)>1e-8*(logShiftedPartition+shift)?rawLogUnshiftedPartition:null;
 const logOmittedRatioLower=productOmittedLog(axes,'logTailRatioLower'),logOmittedRatioUpper=productOmittedLog(axes,'logTailRatioUpper');
 const logFullShiftedLower=logShiftedPartition+log1pExp(logOmittedRatioLower),logFullShiftedUpper=logShiftedPartition+log1pExp(logOmittedRatioUpper);
 const logOmittedFractionLower=-log1pExp(-logOmittedRatioLower),logOmittedFractionUpper=-log1pExp(-logOmittedRatioUpper);
 const logMeanIndexAboveGround=logSum(axes.map(a=>a.logMeanIndexAboveGround)),logVarianceEnergyIndex=logSum(axes.map(a=>a.logVarianceEnergyIndex)),logHeatCapacityOverKB=logVarianceEnergyIndex-2*Math.log(tau);
 const meanIndexAboveGround=Math.exp(logMeanIndexAboveGround),varianceEnergyIndex=Math.exp(logVarianceEnergyIndex),heatCapacityOverKB=Math.exp(logHeatCapacityOverKB);
 const integrals=c.weights.map(w=>Math.sqrt(Math.PI)*.5*Math.sqrt(tau/w));
 const continuumLogPartition=Math.log(spin)+sum(integrals.map(Math.log));
 const continuumLowerLog=integrals.some(v=>v<=1+1e-8)?-Infinity:Math.log(spin)+sum(integrals.map(v=>Math.log(v-1)));
 return {...c,tau,axes,logExcitedSpatialWeight,logSpatialPartition,logShiftedPartition,logUnshiftedPartition,rawLogUnshiftedPartition,logOmittedRatioLower,logOmittedRatioUpper,logFullShiftedLower,logFullShiftedUpper,logOmittedFractionLower,logOmittedFractionUpper,omittedFractionLower:Math.exp(logOmittedFractionLower),omittedFractionUpper:Math.exp(logOmittedFractionUpper),meanIndexAboveGround,logMeanIndexAboveGround,varianceEnergyIndex,logVarianceEnergyIndex,heatCapacityOverKB,logHeatCapacityOverKB,continuumLogPartition,continuumLowerLog,model:'single-particle-finite-box',bounds:'mathematical-reference-not-certified-floating-point'};
}
