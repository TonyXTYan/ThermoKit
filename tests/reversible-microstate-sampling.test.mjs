import test from 'node:test';
import assert from 'node:assert/strict';
import {reversibleMicrostateKernel as kernel,reversibleMicrostateWalk as walk} from '../js/reversible-microstate-sampling.js';
const graph=(weights,links,start=0)=>({weights,start,edges:weights.map((_,i)=>weights.map((_,j)=>links.some(([a,b])=>i===a&&j===b||j===a&&i===b)))});
const near=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<=t*Math.max(1e-300,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('exact weighted ticket construction and conditional reachable equilibrium',()=>{
 const g=graph([2,3,5,7,0],[[0,1],[1,2]]),k=kernel(g);
 assert.equal(k.graph.denominator,90);assert.deepEqual(k.graph.transitions,[[75,15,0,0,0],[10,65,15,0,0],[0,9,81,0,0],[0,0,0,90,0],[0,0,0,0,0]]);
 assert.deepEqual(k.component,[0,1,2]);assert.deepEqual(k.conditionalWeights,[2,3,5,0,0]);assert.deepEqual(k.conditionalProbability,[.2,.3,.5,0,0]);
 assert.ok(k.accessibility.certificate.detailedBalance&&k.conditionalCertificate.detailedBalance);assert.equal(k.minorization.blockLength,2);assert.equal(k.minorization.minTicket,9);near(k.minorization.minorization,.01);
 const z=walk(g,[75,75,0,89]);assert.deepEqual(z.walk.history,[0,1,2,1,2]);assert.equal(z.completedBlocks,2);near(z.totalVariationBound,.99**2);assert.ok(z.rawDistributionTotalVariation<=z.totalVariationBound+1e-14);
});
test('singleton has exact zero mixing error and disconnected target',()=>{
 const g=graph([2,8,0],[],0),k=walk(g,[0,1,0]);assert.equal(k.minorization.blockLength,0);assert.equal(k.totalVariationBound,0);assert.equal(k.rawDistributionTotalVariation,0);assert.equal(k.rawHistogramTotalVariation,0);assert.deepEqual(k.conditionalProbability,[1,0,0]);assert.equal(k.logTotalVariationBound,-Infinity);
 const d=walk(graph([4],[]),[0,1]);assert.equal(d.graph.denominator,2);assert.deepEqual(d.walk.history,[0,0,0]);
});
test('near-unity numeric bound retains informative log and exact certificate',()=>{
 const n=16,g=graph(Array.from({length:n},(_,i)=>i%2?30000:1),Array.from({length:n-1},(_,i)=>[i,i+1])),z=walk(g,Array(60).fill(0));
 assert.equal(z.graph.denominator,900000);assert.equal(z.minorization.blockLength,15);assert.equal(z.minorization.minTicket,1);assert.equal(z.totalVariationBound,1);assert.ok(z.logTotalVariationBound<0);assert.ok(z.minorization.minorization>0);
});
test('invalid graph, sparse arrays, tickets and LCM cap fail closed',()=>{
 for(const x of [graph([1,999983],[[0,1]]),graph([1,0],[[0,1]]),{weights:[1,1],edges:[[false,true],[false,false]]},{weights:[1],edges:[[true]]},{weights:Array(2),edges:[[false,false],[false,false]]},graph([0],[])])assert.throws(()=>kernel(x),RangeError);
 const g=graph([1,1],[[0,1]]);assert.throws(()=>walk(g,Array(1)),RangeError);assert.throws(()=>walk(g,[2]),RangeError);
});

import {readFileSync} from 'node:fs';
test('independent Fraction kernels, supplied walks and mathematical TV bounds',()=>{
 const f=readFileSync(new URL('../oracle/reversible-microstate-fixtures.txt',import.meta.url),'utf8').trim().split('\n'),nums=s=>s===''?[]:s.split(',').map(Number);
 for(const line of f){
  const [weights,edges,start,D,tickets,transitions,p,k,m,h,dist,tvs]=line.split('|'),w=nums(weights),n=w.length,g={weights:w,start:+start,edges:w.map((_,i)=>w.map((_,j)=>edges[i*n+j]==='1'))};
  if(+D===0){assert.throws(()=>kernel(g),RangeError);continue}
  const z=walk(g,nums(tickets));assert.equal(z.graph.denominator,+D);assert.deepEqual(z.graph.transitions.flat(),nums(transitions));assert.deepEqual(z.walk.history,nums(h));assert.equal(z.minorization.blockLength,+k);assert.equal(z.minorization.minTicket,+m);
  for(const [a,b] of [[z.conditionalProbability,nums(p)],[z.walk.distribution,nums(dist)]])a.forEach((v,i)=>near(v,b[i]));
  const ref=nums(tvs);[z.rawDistributionTotalVariation,z.rawHistogramTotalVariation,z.totalVariationBound].forEach((v,i)=>assert.ok(Math.abs(v-ref[i])<1e-13,line));
 }
});
