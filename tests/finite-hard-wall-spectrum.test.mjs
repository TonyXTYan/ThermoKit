import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {hardWallBoxSpectrum as box,hardWallCountAt as count,hardWallWeylCount as weyl,hardWallSingleParticlePartition as partition} from '../js/finite-hard-wall-spectrum.js';
function close(a,b,r=1e-10){if(!Number.isFinite(a)||!Number.isFinite(b)){assert.equal(a,b);return;}assert.ok(Math.abs(a-b)<=Math.max(2*Number.MIN_VALUE,r*Math.abs(b)),`${a} != ${b}`);}
test('Dirichlet positive modes, exact degeneracy, partial count cutoff and widths',()=>{
 const a=box({weights:[1,1],caps:[2,2],spin:2,binWidth:2});assert.deepEqual(a.shells.map(s=>[s.index,s.degeneracy]),[[2,2],[5,4],[8,2]]);assert.equal(a.completeThrough,9);assert.equal(a.completeCount,8);assert.equal(a.totalEnumerated,8);
 const b=box({weights:[1,3],caps:[1,4],spin:1,binWidth:4});assert.equal(b.firstOmittedIndex,7);assert.equal(b.completeThrough,6);assert.ok(b.shells.some(s=>!s.complete));assert.equal(count({weights:[1,3],caps:[1,4],index:6}).count,1);assert.equal(count({weights:[1,3],caps:[1,4],index:7}).complete,false);assert.equal(b.histogram.find(v=>v.start===4).complete,false);
 assert.equal(weyl({weights:[1],index:16}),4);close(weyl({weights:[1,1],index:16}),4*Math.PI);close(weyl({weights:[1,1,1],index:16}),64*Math.PI/6);assert.equal(weyl({weights:[1,1,1],spin:64,index:1e-216}),7*Number.MIN_VALUE);
});
test('factorized partition finite energy moments and cutoff convergence',()=>{
 const a=partition({weights:[1,2],caps:[3,4],spin:3,tau:5});let z=0,m=0;
 const e=[];for(let i=1;i<=3;i++)for(let j=1;j<=4;j++){const q=i*i-1+2*(j*j-1),w=Math.exp(-q/5);e.push([q,w]);z+=w;m+=q*w;}
 m/=z;const v=e.reduce((a,[q,w])=>a+w*(q-m)**2,0)/z;
 close(a.logShiftedPartition,Math.log(3*z));close(a.meanIndexAboveGround,m);close(a.varianceEnergyIndex,v);close(a.heatCapacityOverKB,v/25);
 const b=partition({weights:[1,2],caps:[12,12],spin:3,tau:5});assert.ok(b.logOmittedRatioUpper<a.logOmittedRatioUpper&&b.logShiftedPartition>a.logShiftedPartition);
 const c=partition({weights:[1],caps:[1],tau:10});assert.equal(c.heatCapacityOverKB,0);assert.equal(c.logHeatCapacityOverKB,-Infinity);
 const d=partition({weights:[1,1,1],caps:[2,2,2],tau:3/750});assert.ok(Number.isFinite(d.logVarianceEnergyIndex));assert.ok(d.heatCapacityOverKB>0);assert.ok(d.varianceEnergyIndex>0||d.logVarianceEnergyIndex<-740);
});
test('invalid domains, dense arrays and maximum enumeration',()=>{
 for(const c of [{weights:new Array(1),caps:[1]},{weights:[1],caps:[0]},{weights:[1,2],caps:[1]},{weights:[0],caps:[1]},{weights:[1],caps:[65]},{weights:[1],caps:[1],spin:0},{weights:[1],caps:[1],binWidth:0}])assert.throws(()=>box(c));
 assert.throws(()=>partition({weights:[1],caps:[1],tau:0}));assert.throws(()=>partition({weights:[1],caps:[1],tau:1e13}));
 const a=box({weights:[1024,1023,1022],caps:[64,64,64],spin:64,binWidth:1024});assert.equal(a.totalEnumerated,64**4);assert.equal(a.histogram.reduce((s,b)=>s+b.count,0),a.totalEnumerated);assert.equal(a.shells.reduce((s,b)=>s+b.degeneracy,0),a.totalEnumerated);
});
test('independent exact spectra and 100-digit Gaussian/Jacobi reference',()=>{
 let cases=0;
 for(const line of readFileSync(new URL('../oracle/finite-hard-wall-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [tag,ins,outs]=line.split('|'),x=ins.split(',').map(Number),y=outs.split(',').map(v=>v==='-inf'?-Infinity:v==='inf'?Infinity:Number(v)),[d,spin,param,...v]=x,weights=v.slice(0,d),caps=v.slice(d);
  if(tag==='S'){
   const a=box({weights,caps,spin,binWidth:param}),got=[a.groundIndex,a.firstOmittedIndex,a.completeThrough,a.totalEnumerated,a.completeCount,a.shells.length,...a.shells.flatMap(s=>[s.index,s.degeneracy]),a.histogram.length,...a.histogram.flatMap(b=>[b.start,b.count])];assert.deepEqual(got,y);
  }else{
   const a=partition({weights,caps,spin,tau:param}),got=[a.logSpatialPartition,a.logShiftedPartition,a.logUnshiftedPartition,a.logOmittedRatioLower,a.logOmittedRatioUpper,y[5],a.logFullShiftedLower,a.logFullShiftedUpper,a.logOmittedFractionLower,a.logOmittedFractionUpper,a.meanIndexAboveGround,a.logMeanIndexAboveGround,a.varianceEnergyIndex,a.logVarianceEnergyIndex,a.heatCapacityOverKB,a.logHeatCapacityOverKB,a.continuumLogPartition,a.continuumLowerLog];
   for(let i=0;i<got.length;i++)if(got[i]!==null)close(got[i],y[i],1e-9);
   const tol=1e-10*Math.max(1,Math.abs(y[5]));assert.ok(a.logOmittedRatioLower<=y[5]+tol&&a.logOmittedRatioUpper>=y[5]-tol);
  }
  cases++;
 }
 assert.equal(cases,263);
});

test('tiny aggregate excited spatial log and nullable absolute cancellation',()=>{
 const a=partition({weights:[1,1,1],caps:[2,2,2],tau:3/746});assert.equal(a.logSpatialPartition,Number.MIN_VALUE);assert.ok(a.logExcitedSpatialWeight<-740);
 const b=partition({weights:[1],caps:[1],spin:2,tau:1/Math.log(2)});assert.equal(b.logUnshiftedPartition,null);
 for(const tau of [3.102847453599489,3.1028474535994897])assert.equal(partition({weights:[1],caps:[2],tau}).logUnshiftedPartition,null);
 assert.equal(partition({weights:[1],caps:[2],tau:1.2732395447351628}).continuumLowerLog,-Infinity);
});
