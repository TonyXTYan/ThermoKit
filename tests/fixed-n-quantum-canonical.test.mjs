import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {fixedNCanonicalGas as model} from '../js/fixed-n-quantum-canonical.js';
const close=(a,b,r=1e-8,abs=1e-220)=>{if(a===null)return;assert.ok(Math.abs(a-b)<=Math.max(r*Math.abs(b),abs),`${a} != ${b}`);};
const L=(energy,degeneracy=1)=>({energy,degeneracy});
test('exact equal level combinatorics and fixed N constraints',()=>{
 for(const [statistics,z,v] of [['bose',6,5/9],['fermi',3,2/9],['boltzmann',4.5,4/9]]){
  const a=model({statistics,levels:[L(0,1),L(0,2)],particles:2,kT:1});
  close(a.relativeLogPartition,Math.log(z));assert.ok(a.relativeLogPartition!==null);
  close(a.meanOccupation[0],2/3);close(a.varianceOccupation[0],v);close(a.covarianceOccupation[0][1],-v);assert.equal(a.heatCapacityOverKB,0);close(a.countResidual,0,0,1e-13);
 }
 const a=model({statistics:'fermi',levels:[L(0,2),L(1,3)],particles:5,kT:1});
 assert.deepEqual(a.meanOccupation,[2,3]);assert.deepEqual(a.varianceOccupation,[0,0]);assert.equal(a.heatCapacityOverKB,0);
});
test('unrestricted dilute grand mean does not equal exact canonical total variance',()=>{
 const a=model({statistics:'boltzmann',levels:[L(0),L(0)],particles:3,kT:1});
 close(a.varianceOccupation[0],.75);close(a.covarianceOccupation[0][1],-.75);assert.equal(a.covarianceRowResidual[0],0);
 const b=model({statistics:'bose',levels:[L(0),L(300)],particles:1,kT:1});
 assert.ok(b.relativeLogPartition>0);close(b.relativeLogPartition,Math.log1p(Math.exp(-300)));close(b.meanOccupation[1],Math.exp(-300));assert.ok(b.heatCapacityOverKB>0);
});
test('reject malformed, dense holes and invalid spread, preserve reference shift',()=>{
 const base={statistics:'fermi',levels:[L(0),L(1)],particles:1,kT:1};
 for(const v of [{...base,levels:new Array(2)},{...base,particles:3},{...base,kT:0},{...base,levels:[L(0),L(1e-60)]},{...base,levels:[L(0),L(301)]}])assert.throws(()=>model(v));
 const a=model(base),b=model({...base,levels:[L(10),L(11)]});close(a.relativeLogPartition,b.relativeLogPartition);close(a.meanEnergy+10,b.meanEnergy);close(a.freeEnergy+10,b.freeEnergy);
});
test('198 independent exhaustive 260-digit canonical references',()=>{
 let count=0,log=0,cv=0;
 for(const line of readFileSync(new URL('../oracle/fixed-n-canonical-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [statistics,ins,outs]=line.split('|'),[particles,kT,...lev]=ins.split(',').map(Number),y=outs.split(',').map(Number),levels=[];for(let i=0;i<lev.length;i+=2)levels.push(L(lev[i],lev[i+1]));const a=model({statistics,kT,particles,levels}),n=levels.length;
  const got=[a.relativeLogPartition,a.absoluteLogPartition,a.meanEnergy,a.meanEnergyOverKTAboveReference,a.heatCapacityOverKB,a.entropyOverKB,...a.meanOccupation,...a.varianceOccupation,...a.covarianceOccupation.flat()];
  for(let i=0;i<got.length;i++)close(got[i],y[i],1e-7,1e-220);
  close(a.countResidual,0,0,1e-10);for(const v of a.covarianceRowResidual)close(v,0,0,1e-10);
  count++;log+=a.relativeLogPartition!==null;cv+=a.heatCapacityOverKB!==null;
 }
 assert.equal(count,198);assert.ok(log>190&&cv>190);
});
test('rare Fermi holes retain both cross covariance tails under permutation',()=>{
 const levels=[L(0),L(50),L(50+1e-12)],a=model({statistics:'fermi',levels,particles:2,kT:1});
 close(a.covarianceOccupation[0][1],-4.821874619904963e-23,1e-12);
 close(a.covarianceOccupation[0][2],-4.8218746199097946e-23,1e-12);
 assert.ok(a.covarianceOccupation[0][1]!==null&&a.covarianceOccupation[0][2]!==null);close(a.heatCapacityOverKB,2.41093981928872e-19,1e-8);
 for(const perm of [[1,2,0],[2,0,1],[2,1,0],[1,0,2],[0,2,1]]){
  const b=model({statistics:'fermi',levels:perm.map(i=>levels[i]),particles:2,kT:1});
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)close(b.covarianceOccupation[i][j],a.covarianceOccupation[perm[i]][perm[j]],1e-10);
 }
});
test('physical free energy survives reduced absolute log shift underflow',()=>{
 for(const E of [1e-300,-1e-300,1e-224,-1e-224,0]){
  const a=model({statistics:'fermi',levels:[L(E)],particles:1,kT:1e100});
  assert.equal(a.freeEnergy,E);assert.equal(a.meanEnergy,E);assert.equal(a.absoluteLogPartition,E===0?0:null);assert.equal(a.entropyOverKB,0);
 }
});
