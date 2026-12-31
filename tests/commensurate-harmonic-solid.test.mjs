import test from 'node:test';
import assert from 'node:assert/strict';
import {harmonicShell as shell,harmonicShellCounts as counts,harmonicCanonicalSpectrum as canonical} from '../js/commensurate-harmonic-solid.js';
import {multiplicity} from '../js/entropy.js';
const near=(x,y,t=1e-12)=>assert.ok(Math.abs(x-y)<=t*Math.max(1e-300,Math.abs(x),Math.abs(y)),`${x} != ${y}`);
test('exact weighted shell, marginal moments and split',()=>{
 const s=shell({weights:[1,2,3],excitation:4,splitIndex:1});assert.equal(s.shellCount,'4');assert.deepEqual(s.marginals[0].counts,['1','1','1','0','1']);assert.equal(s.marginals[0].occupationNumerator,'7');assert.equal(s.marginals[0].occupationSecondNumerator,'21');near(s.marginals[0].varianceOccupation,2.1875);assert.deepEqual(s.subsystem.counts,['1','1','1','0','1']);
 assert.deepEqual(counts([2,4],8),['1','0','1','0','2','0','2','0','3']);
 const gap=shell({weights:[2,4],excitation:3});assert.equal(gap.reachable,false);assert.equal(gap.marginals,null);const even=shell({weights:[2,4],excitation:4});assert.equal(even.betaForward,null);assert.equal(even.betaBackward,null);
});
test('equal spacing stars-and-bars and maximum exact count/moments',()=>{
 const w=Array(24).fill(1),s=shell({weights:w,excitation:192,splitIndex:12});assert.equal(s.shellCount,String(multiplicity(24,192)));assert.equal(s.equalWeightReference,s.shellCount);
 let n=0n;for(const x of s.marginals){assert.equal(x.counts.reduce((a,b)=>a+BigInt(b),0n),BigInt(s.shellCount));n+=BigInt(x.occupationNumerator)*BigInt(x.weight);near(x.meanOccupation,8)}
 assert.equal(n,192n*BigInt(s.shellCount));assert.equal(s.subsystem.counts.reduce((a,b)=>a+BigInt(b),0n),BigInt(s.shellCount));near(s.subsystem.meanExcitation,96);
});
test('positive temperature independent groups, canonical cutoff and tail',()=>{
 const w=[1,2,2,4],v=canonical({weights:w,maxExcitation:40,kT:1});
 near(v.logZThermal,-w.reduce((s,x)=>s+Math.log1p(-Math.exp(-x)),0));near(v.thermalEnergy,w.reduce((s,x)=>s+x/Math.expm1(x),0));assert.ok(v.capturedProbability+v.omittedUpper>=1-1e-14);
 const hot=canonical({weights:w,maxExcitation:40,kT:1e6});near(hot.heatCapacity,4,1e-11);assert.ok(hot.capturedProbability<1e-15);
 const cold=canonical({weights:[64,64],maxExcitation:192,kT:.25});assert.ok(cold.heatCapacity>0);assert.equal(cold.omittedProbability,null);assert.equal(cold.logProbability[1],-Infinity);
 assert.throws(()=>canonical({weights:[1],maxExcitation:1,kT:-1}));assert.throws(()=>counts(new Array(2),1));assert.throws(()=>counts([0],1));
});
import {readFileSync} from 'node:fs';
test('independent exact and high precision fixtures',()=>{
 for(const line of readFileSync(new URL('../oracle/commensurate-harmonic-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [kind,ws,qs,other,...ref]=line.split('|'),weights=ws.split(',').map(Number),q=Number(qs);
  if(kind==='S'){
   const z=shell({weights,excitation:q,splitIndex:Number(other)});assert.equal(z.shellCount,ref[0]);
   if(!z.reachable)continue;
   assert.deepEqual(z.marginals.map(x=>x.counts),ref[1].split(';').map(x=>x.split(',')));
   assert.deepEqual(z.subsystem.counts,ref[2].split(','));
  }else{
   const z=canonical({weights,maxExcitation:q,kT:Number(other)}),r=ref[0].split(',').map(Number);
   for(const [i,x] of [z.logZThermal,z.thermalEnergy,z.heatCapacity,z.entropy,z.capturedProbability].entries())near(x,r[i],2e-12);
   if(z.omittedProbability!==null)near(z.omittedProbability,r[5],1e-3);
   near(z.omittedUpper,r[6],2e-12);
   if(z.absoluteResolved){near(z.logZ,r[7],1e-5);near(z.freeEnergy,r[8],1e-5)}
   assert.ok(r[5]<=z.omittedUpper*(1+1e-12)+Number.MIN_VALUE);
  }
 }
});
