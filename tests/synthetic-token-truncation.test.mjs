import test from 'node:test';import assert from 'node:assert/strict';
import {syntheticTokenSupport as support, sampleSyntheticTokens as sample,quantileSyntheticTokens as quantile} from '../js/synthetic-token-truncation.js';
import {syntheticSoftmax,sampleCanonical} from '../js/canonical-thermodynamics.js';
const cfg=(logits,temperature=1,topK=null,nucleus=1)=>({logits,temperature,topK,nucleus});
test('top-k rank and top-k-first conditional nucleus, exact ties',()=>{const s=support(cfg([1,3,3,2],1,3,.6));assert.deepEqual(s.ranked,[1,2,3,0]);assert.deepEqual(s.ids,[1,2]);assert.deepEqual(s.prob,[0,.5,.5,0]);assert.equal(s.logProb[0],null);assert.equal(s.entropy,Math.LN2);assert.equal(s.effectiveVocabulary,2);assert.ok(Math.abs(s.mass.divergence+Math.log(s.mass.retainedMass))<1e-15);assert.deepEqual(support(cfg([0,0,0,0],1,3,.5)).ids,[0,1]);assert.deepEqual(support(cfg([0,0,0],1,null,1/3)).ids,[0]);assert.deepEqual(support(cfg([0,0,0],1,null,1/3+Number.EPSILON/4)).ids,[0,1]);});
test('positive omitted log tails and no fabricated excluded support',()=>{let s=support(cfg([0,-750],1,1));assert.equal(s.mass.excludedMass,0);assert.equal(s.mass.logExcludedMass,-750);assert.equal(s.mass.logDivergence,-750);assert.deepEqual(s.logProb,[0,null]);s=support(cfg([0,-750],1,null,1));assert.deepEqual(s.ids,[0,1]);assert.equal(s.mass.logExcludedMass,null);assert.equal(s.mass.logDivergence,null);assert.equal(s.logProb[1],-750);});
test('supplied uniform half-open ties and deterministic rank sampling',()=>{let c=cfg([0,0,0,0],1,3,1);assert.deepEqual(quantile(c,[0,1/3,1/3+Number.EPSILON/4,2/3,2/3+Number.EPSILON/2,.99]),[0,0,1,1,2,2]);let r=sample(c,10000,42),a=sampleCanonical([1/3,1/3,1/3],10000,42);assert.deepEqual(r.counts,[...a.counts,0]);assert.equal(r.nextSeed,a.nextSeed);assert.equal(r.counts.reduce((x,y)=>x+y,0),10000);});
test('nonuniform threshold gray band refuses; malformed and sparse inputs refuse',()=>{let c=cfg([0,-1,-2]);let p=syntheticSoftmax(c.logits,1).prob[0];assert.throws(()=>support({...c,nucleus:p}),/Unresolved/);assert.throws(()=>quantile(c,[p]),/Unresolved/);assert.throws(()=>support(cfg(new Array(2))));assert.throws(()=>support(cfg([1],1,0)));assert.throws(()=>quantile(c,[1]));});
import fs from 'node:fs';
test('independent stored-input high precision support/entropy/mass fixtures',()=>{
 for(const line of fs.readFileSync(new URL('../oracle/synthetic-token-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){const a=line.split(' ').map(Number),[n,t,k,p,c]=a,logits=a.slice(5,5+n),ids=a.slice(5+n,5+n+c),[h,lr,le,lk,...q]=a.slice(5+n+c);const s=support(cfg(logits,t,k,p));assert.deepEqual(s.ids,ids,line);
 const eq=(x,y)=>Number.isNaN(y)?x===null:Math.abs(x-y)<=3e-13*Math.max(1,Math.abs(y));
 for(const [x,y]of [[s.entropy,h],[s.mass.logRetainedMass,lr],[s.mass.logExcludedMass,le],[s.mass.logDivergence,lk],...ids.map((id,i)=>[s.prob[id],q[i]])])assert.ok(eq(x,y),line+' got '+x+' expected '+y)}
});
test('seeded stored-CDF behavior distinct from guarded supplied mathematical threshold',()=>{
 const c=cfg([.06073458871868542,0]);assert.deepEqual(sample(c,1,1126366929).counts,[0,1]);assert.throws(()=>quantile(c,[.5151789815863594]),/Unresolved/);
});
