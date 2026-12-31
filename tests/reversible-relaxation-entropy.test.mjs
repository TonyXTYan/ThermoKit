import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {reversibleRelaxationEntropy as relax} from '../js/reversible-relaxation-entropy.js';
const near=(a,b,r=1e-10,abs=0)=>assert.ok(Math.abs(a-b)<=Math.max(r*Math.abs(b),abs),`${a} vs ${b}`);
const config=(w,edges,start=0)=>({weights:w,edges:w.map((_,i)=>w.map((_,j)=>edges.some(([a,b])=>a===i&&b===j||a===j&&b===i))),start});
test('exact Fraction trajectories and 150-digit path logarithms',()=>{
 for(const line of fs.readFileSync(new URL('../oracle/reversible-relaxation-entropy-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [ws,e,st,iw,ss,ds,ts,states,hist]=line.split('|'),w=ws.split(',').map(Number),n=w.length,D=BigInt(ds),edges=w.map((_,i)=>w.map((_,j)=>e[i*n+j]==='1')),c={weights:w,edges,start:Number(st)},opts={initialWeights:iw.split(',').map(Number),steps:Number(ss)};
  if(D===0n){assert.throws(()=>relax(c,opts));continue}
  const z=relax(c,opts),T=w.map((_,i)=>ts.split(',').slice(i*n,i*n+n).map(BigInt));assert.equal(BigInt(z.transitionDenominator),D);
  const records=states.split(';').map(x=>{const [d,p,v]=x.split(':');return [BigInt(d),p.split(',').map(BigInt),v.split(',').map(Number)]});
  assert.equal(z.states.length,records.length);
  for(let i=0;i<records.length;i++){const [d,p,v]=records[i],s=z.states[i];assert.equal(BigInt(s.denominator),d);assert.deepEqual(s.numerators.map(BigInt),p);near(s.relativeFreeEnergyOverKT,v[0]);near(s.shannonEntropyOverKB,v[1]);near(s.totalVariationToConditionalTarget,v[2]);}
  const H=hist?hist.split(';'):[];
  for(let step=0;step<H.length;step++){
   const [ds,vs]=H[step].split(':'),[prod,drop,shannon]=vs.split(',').map(Number),h=z.history[step],[d,p]=records[step];
   assert.equal(h.jointDenominator,ds);assert.equal(BigInt(ds),d*D*D);near(h.pathEntropyProductionOverKB,prod);near(h.rawRelativeFreeEnergyDropOverKT,drop,1e-9,1e-14);near(h.rawShannonChangeOverKB,shannon,1e-9,1e-14);
   const next=w.map((_,j)=>p.reduce((s,a,i)=>s+a*T[i][j],0n)),expected=[];
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){const f=p[i]*T[i][j]*D,r=next[j]*T[j][i];if(f||r)expected.push({from:i,to:j,forwardNumerator:String(f),reverseNumerator:String(r)})}
   assert.deepEqual(h.jointFlows,expected);near(h.pathIdentityResidual,0,0,1e-13);
  }
 }
});
test('deep finite near-equilibrium tail, support and cap',()=>{
 const c=config([1,2],[[0,1]]),z=relax(c,{initialWeights:[0,1],steps:50});
 assert.ok(z.states.at(-1).relativeFreeEnergyOverKT>0);assert.ok(z.history.at(-1).pathEntropyProductionOverKB>0);assert.ok(z.states.at(-1).relativeFreeEnergyOverKT<1e-58);assert.throws(()=>relax(c,{initialWeights:[0,1],steps:51}));
 const fixed=relax(c,{initialWeights:[1,2],steps:128});assert.ok(fixed.states.every(x=>x.stationaryExact&&x.relativeFreeEnergyOverKT===0));assert.equal(fixed.cumulativePathEntropyProductionOverKB,0);
 assert.throws(()=>relax(config([1,2,3],[[0,1]]),{initialWeights:[1,0,1]}));assert.throws(()=>relax(c,{initialWeights:new Array(2)}));assert.throws(()=>relax(c,{steps:129}));
});
test('Shannon entropy decrease is distinct from relative free energy',()=>{
 const z=relax(config([1,2],[[0,1]]),{initialWeights:[1,1]});assert.ok(z.history[0].rawShannonChangeOverKB<0);assert.ok(z.history[0].pathEntropyProductionOverKB>0);
});
