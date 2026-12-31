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
import {readFileSync} from 'node:fs';
test('219 independent exact rational graph and 120-digit spin fixtures',()=>{
 const seq=s=>s===''?[]:s.split(',').map(Number);
 for(const line of readFileSync(new URL('../oracle/microstates-paramagnet-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const p=line.split('|');
  if(p[0]==='G'){
   const [,ns,as,ds,ss,rs,ws,reach,comp,period,res,cur,ticks,hist,dist]=p,n=+ns,v=seq(rs);
   const g={energy:Array.from({length:n},(_,i)=>i),allowed:seq(as).map(Boolean),denominator:+ds,start:+ss,transitions:Array.from({length:n},(_,i)=>v.slice(i*n,(i+1)*n)),stationaryWeights:seq(ws),kT:1};
   const a=microstateAccessibility(g);assert.deepEqual(a.reachable,seq(reach));assert.deepEqual(a.communicating,seq(comp));assert.equal(a.period,+period<0?null:+period);assert.deepEqual(a.certificate.residual,seq(res));assert.deepEqual(a.certificate.currents.flat(),seq(cur));
   const tickets=seq(ticks),w=microstateWalk(g,{steps:tickets.length,tickets});assert.deepEqual(w.history,seq(hist));w.distribution.forEach((v,i)=>close(v,seq(dist)[i]));
  }else{
   const [field,previousField,moment,kT,rate,time,spins,meanSpin,m,d,up,down,w,q,de]=p.slice(1).map(Number);
   const a=expectedParamagnetStep({field,previousField,moment,kT,rate,time,spins,meanSpin});
   for(const [x,y] of [[a.meanSpin,m],[a.meanSpinChange,d],[a.flipUp,up],[a.flipDown,down],[a.workOn,w],[a.heatIn,q],[a.deltaEnergy,de]])if(x!==null)close(x,y,1e-9);
  }
 }
});
test('net-energy cancellation retains a sampled endpoint residual, expected net explicitly unresolved',()=>{
 const cfg={field:1,previousField:1/3,moment:1,kT:1,rate:1,time:100,spins:3,state:[1,1,1],uniforms:[0,.9,.9]};
 const v=sampledParamagnetStep(cfg);assert.deepEqual(v.state,[-1,1,1]);assert.equal(v.deltaEnergy,-(2**(-54)));
 const e=expectedParamagnetStep({...cfg,previousField:1.3307180880980858,rate:1,time:1,spins:1,meanSpin:.5});assert.equal(e.energyResolved,false);assert.equal(e.deltaEnergy,null);
});
test('representable total heat survives per-spin underflow',()=>{
 const a=expectedParamagnetStep({field:1.01e-100,previousField:1.01e-100,moment:1e-30,kT:1e-30,rate:1e-95,time:1,spins:1024,meanSpin:0});
 assert.equal(a.heatIn,-1.04e-322);assert.equal(a.deltaEnergy,-1.04e-322);assert.ok(a.heatResolved);
});
test('mean crossing is explicitly unresolved, true zero field zero population remains resolved',()=>{
 const c={field:Math.atanh(.5),previousField:0,moment:1,kT:1,rate:1,time:Math.LN2,spins:1,meanSpin:-.5};
 for(const k of [1,-1]){const a=expectedParamagnetStep({...c,field:k*c.field,meanSpin:k*c.meanSpin});assert.equal(a.meanSpin,null);assert.equal(a.magnetisation,null);assert.equal(a.energy,null);assert.ok(Number.isFinite(a.roundedMeanSpin));}
 const z=expectedParamagnetStep({...c,field:0,meanSpin:0});assert.ok(z.meanSpin===0&&z.meanSpinResolved);
});
