import test from 'node:test';
import assert from 'node:assert/strict';
import {microstateAccessibility,microstateWalk,expectedParamagnetStep,sampledParamagnetStep} from '../js/microstates-paramagnet.js';
const close=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<=t*Math.max(Math.abs(b),1e-200),`${a} != ${b}`);
const graph={energy:[0,1,2,3],allowed:[true,true,true,false],transitions:[[0,2,0,0],[2,0,0,0],[0,0,2,0],[0,0,0,0]],denominator:2,start:0,kT:1,stationaryWeights:[1,1,4,0]};
test('allowed sets, disconnected component, period, exact stationary certificate, canonical subset',()=>{
 const a=microstateAccessibility(graph);assert.equal(a.totalCount,4);assert.equal(a.allowedCount,3);assert.deepEqual(a.reachable,[0,1]);assert.deepEqual(a.communicating,[0,1]);assert.equal(a.period,2);assert.equal(a.irreducible,false);assert.equal(a.certificate.stationary,true);assert.equal(a.certificate.detailedBalance,true);close(a.reachableEnsemble.gibbs.Z,1+Math.exp(-1));close(a.allowedEnsemble.gibbs.Z,1+Math.exp(-1)+Math.exp(-2));
 const w=microstateWalk(graph,{steps:3,tickets:[0,1,0]});assert.deepEqual(w.history,[0,1,0,1]);assert.deepEqual(w.counts,[2,2,0,0]);assert.deepEqual(w.distribution,[0,1,0,0]);close(w.histogramEntropy,Math.LN2);
});
test('directed communicating component and stationary circulation',()=>{
 const g={energy:[0,0,0],allowed:[true,true,true],transitions:[[0,1,0],[0,0,1],[1,0,0]],denominator:1,start:0,kT:1,stationaryWeights:[1,1,1]};const a=microstateAccessibility(g);assert.equal(a.period,3);assert.equal(a.irreducible,true);assert.equal(a.certificate.stationary,true);assert.equal(a.certificate.detailedBalance,false);
 g.transitions[2]=[0,0,1];const b=microstateAccessibility(g);assert.equal(b.componentClosed,false);assert.equal(b.period,null);assert.deepEqual(b.communicating,[0]);assert.equal(b.certificate.stationary,false);
});
test('dense graph, row support and ticket verification',()=>{
 assert.throws(()=>microstateAccessibility({...graph,allowed:new Array(4)}));assert.throws(()=>microstateAccessibility({...graph,transitions:[[0,1,1,1],...graph.transitions.slice(1)]}));assert.throws(()=>microstateWalk(graph,{steps:1,tickets:new Array(1)}));assert.throws(()=>microstateWalk(graph,{steps:1,tickets:[2]}));assert.throws(()=>microstateAccessibility({...graph,stationaryWeights:[1,1,1,1]}));
});
const h=Math.LN2,c={field:-h,previousField:h,moment:1,kT:1,rate:1,time:0,spins:1};
test('field step preserves population, exact bath relaxation and heat/work signs',()=>{
 const a=expectedParamagnetStep({...c,meanSpin:.6});close(a.meanSpin,.6);close(a.workOn,1.2*h);assert.ok(a.heatIn===0);close(a.energy,.6*h);close(a.targetMeanSpin,-.6);
 const b=expectedParamagnetStep({...c,previousField:-h,time:100,meanSpin:.6});close(b.meanSpin,-.6);close(b.heatIn,-1.2*h);assert.ok(b.workOn===0);close(b.deltaEnergy,b.heatIn);
 const m=expectedParamagnetStep({...c,field:0,previousField:0,time:2,meanSpin:.6});close(m.meanSpin,.6*Math.exp(-2));assert.ok(m.heatIn===0);
 const tiny=expectedParamagnetStep({...c,field:40,previousField:40,time:1,meanSpin:1});close(tiny.meanSpinChange,-2*Math.exp(-80)*(-Math.expm1(-1)));assert.ok(tiny.heatIn>0);
});
test('supplied uniforms reproducibility, isolated spin identities and live field sequence',()=>{
 const g={...c,spins:5,state:[1,1,1,1,-1],uniforms:[0,0,0,0,0]};const a=sampledParamagnetStep(g);assert.deepEqual(a.state,g.state);close(a.workOn,6*h);assert.ok(a.heatIn===0);
 const b=sampledParamagnetStep({...g,previousField:-h,time:100,uniforms:[0,0,0.9,0,0.9]});assert.deepEqual(b.state,[-1,-1,1,-1,-1]);close(b.heatIn,-6*h);close(b.energy,-3*h);
 assert.throws(()=>sampledParamagnetStep({...g,uniforms:new Array(5)}));assert.throws(()=>sampledParamagnetStep({...g,uniforms:[1,0,0,0,0]}));
});
