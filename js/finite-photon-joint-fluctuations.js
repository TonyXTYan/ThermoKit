// Finite normalized thermal PEC modes, independent geometric occupations per polarization.
import {finitePhotonSpectrum,finitePhotonThermodynamics} from './finite-thermal-photon-modes.js';
const check=(b,m)=>{if(!b)throw new RangeError(m)};
const names=['number','energyOverKT','stressXOverKT','stressYOverKT','stressZOverKT'];
const logAdd=(a,b)=>a===-Infinity?b:b===-Infinity?a:Math.max(a,b)+Math.log1p(Math.exp(-Math.abs(a-b)));
const nullable=x=>x===-Infinity?null:x;
const features=m=>[1,m.x,...m.directionFractions.map(f=>m.x*f)];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
function joint(s){
 const {lengths,kT,cap}=s,base=finitePhotonThermodynamics({lengths,kT,cap}),v=base.volume,ls=Math.log(kT/v);
 const logMean=Array(5).fill(-Infinity),logCov=Array.from({length:5},()=>Array(5).fill(-Infinity));
 for(const m of s.modes){
  const a=features(m).map(Math.log);
  for(let i=0;i<5;i++){
   logMean[i]=logAdd(logMean[i],m.logNumber+a[i]);
   for(let j=i;j<5;j++)logCov[i][j]=logAdd(logCov[i][j],m.logNumberVariance+a[i]+a[j]);
  }
 }
 for(let i=0;i<5;i++)for(let j=0;j<i;j++)logCov[i][j]=logCov[j][i];
 const mean=logMean.map(Math.exp),covariance=logCov.map(r=>r.map(Math.exp));
 const correlation=logCov.map((r,i)=>r.map((x,j)=>logCov[i][i]===-Infinity||logCov[j][j]===-Infinity?null:i===j?1:Math.exp(Math.min(0,x-(logCov[i][i]+logCov[j][j])/2))));
 const upper=names.map((_,i)=>i===0?base.tail.logUpper.numberVariance:base.tail.logUpper.heatCapacityOverKB);
 const logOmittedCovarianceUpper=upper.map(a=>upper.map(b=>(a+b)/2));
 return {names:[...names],lengths,kT,cap,volume:v,polarizedModes:s.polarizedModes,
  mean,logMean:logMean.map(nullable),covariance,logCovariance:logCov.map(r=>r.map(nullable)),correlation,
  pressureMean:logMean.slice(2).map(x=>Math.exp(x+ls)),pressureCovariance:logCov.slice(2).map(r=>r.slice(2).map(x=>Math.exp(x+2*ls))),
  logPressureCovariance:logCov.slice(2).map(r=>r.slice(2).map(x=>nullable(x+2*ls))),
  numberPressureCovariance:logCov[0].slice(2).map(x=>Math.exp(x+ls)),
  logNumberPressureCovariance:logCov[0].slice(2).map(x=>nullable(x+ls)),
  logOmittedCovarianceUpper,omittedCovarianceUpper:logOmittedCovarianceUpper.map(r=>r.map(Math.exp)),
  energyTraceResidual:mean[1]-sum(mean.slice(2)),varianceTraceResidual:covariance[1][1]-sum(covariance.slice(2).flatMap(r=>r.slice(2))),
  parentVarianceResidual:covariance[1][1]-base.heatCapacityOverKB};
}
export function finitePhotonJointFluctuations(config){return joint(finitePhotonSpectrum(config))}
// The ideal uniform inverse CDF uses half-open bins; near any positive integer
// quotient, the evaluated binary64 geometry/log cannot resolve the bin.
function occupation(u,x){
 const q=-Math.log1p(-u)/x,n=Math.round(q);
 check(n===0||Math.abs(q-n)>128*Number.EPSILON*Math.max(1,q),'Unresolved geometric occupation threshold');
 return Math.floor(q);
}
export function finitePhotonThermalSamples({uniforms,...config}={}){
 const s=finitePhotonSpectrum(config),expected=joint(s),g=s.polarizedModes;
 check(Array.isArray(uniforms)&&uniforms.length>=1&&uniforms.length<=4096&&uniforms.length*g<=1000000,'Invalid bounded sample batch');
 const rows=Array.from(uniforms);
 check(rows.every(r=>Array.isArray(r)&&r.length===g&&Array.from(r).every(u=>Number.isFinite(u)&&u>=0&&u<1)),'Invalid dense uniform rows');
 const vectors=[],mean=Array(5).fill(0),m2=Array.from({length:5},()=>Array(5).fill(0));
 for(const r of rows){
  const a=Array(5).fill(0),c=Array(5).fill(0);let k=0;
  for(const m of s.modes){
   let n=0;for(let p=0;p<m.polarizations;p++)n+=occupation(r[k++],m.x);
   for(const [i,f] of features(m).entries()){
    const x=n*f,t=a[i]+x;c[i]+=Math.abs(a[i])>=Math.abs(x)?(a[i]-t)+x:(x-t)+a[i];a[i]=t;
   }
  }
  const sample=a.map((x,i)=>x+c[i]);vectors.push(sample);
  const d=sample.map((x,i)=>x-mean[i]),factor=(vectors.length-1)/vectors.length;
  for(let i=0;i<5;i++){mean[i]+=d[i]/vectors.length;for(let j=i;j<5;j++)m2[i][j]+=factor*d[i]*d[j]}
 }
 for(let i=0;i<5;i++)for(let j=0;j<i;j++)m2[i][j]=m2[j][i];
 const sampleCovariance=rows.length>1?m2.map(r=>r.map(x=>x/(rows.length-1))):null;
 return {expected,samples:vectors,sampleMean:mean,sampleCovariance,sampleVariance:sampleCovariance?.map((r,i)=>r[i])??null,
  conditionalMeanStandardError:expected.logCovariance.map((r,i)=>r[i]===null?0:Math.exp((r[i]-Math.log(rows.length))/2)),sampleCount:rows.length,
  realizedPressure:vectors.map(r=>r.slice(2).map(x=>x*s.kT/expected.volume))};
}
