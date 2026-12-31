import test from 'node:test';
import assert from 'node:assert/strict';
import {meyerCompartmentFractions as f,victorMeyerTransient as m,victorMeyerTransientTrace as trace} from '../js/victor-meyer-transient.js';
const close=(a,b,t=2e-13)=>assert.ok(Math.abs(a-b)<=t*Math.max(Math.abs(a),Math.abs(b),1e-300),`${a} != ${b}`);
test('equal exposures, branching and tiny direct absorption',()=>{
 let p=f(1,.25,.75);close(p.condensed,Math.exp(-1));close(p.vapour,Math.exp(-1));close(p.collected,.25*(1-2*Math.exp(-1)));close(p.lost,3*p.collected);
 p=f(1e-100,1e-100,0);close(p.collected,5e-201);close(p.vapour,1e-100);assert.equal(p.lost,0);
});
test('zero exposure, exact zero and large bounded exposure',()=>{
 assert.equal(f(0,1,1).condensed,1);assert.equal(f(1,0,0).collected,0);close(f(1,0,0).vapour,-Math.expm1(-1));
 let p=f(80,80,0);close(p.vapour,80*Math.exp(-80));close(p.collected,1);
 assert.throws(()=>f(1e-101,1,0));assert.throws(()=>f(1,50,40));
});
test('actual parent wet collection, blank and inference',()=>{
 const p=m({duration:2,carrierBlankAmount:.01,wet:true,molarMass:.046});
 assert.ok(p.blankVolume>0&&p.sampleVolume>0&&p.waterPartialPressure>0);close(p.molarMass,.046);close(p.observedVolume-p.blankVolume,p.sampleVolume);close(p.collectionFraction,p.fractions.collected/p.fractions.converted);
 assert.equal(m({duration:0}).status,'no-sample-displacement');assert.equal(m({duration:0}).molarMass,null);
 const q=m({duration:1,carrierBlankAmount:1,sampleMass:1e-9,vaporizationRate:1e-10,collectionRate:1e-10});assert.equal(q.status,'blank-unresolved');assert.equal(q.blankCorrectedVolume,null);assert.ok(q.sampleVolume>0);
});
test('trace finite, monotone cumulative amounts, exact endpoints',()=>{
 const a=trace({duration:2.3,lossRate:.2,carrierBlankAmount:.001},32);assert.equal(a.at(-1).duration,2.3);assert.equal(trace({duration:0}).length,1);
 for(let i=1;i<a.length;i++){assert.ok(a[i].collectedAmount>=a[i-1].collectedAmount&&a[i].lostAmount>=a[i-1].lostAmount&&a[i].blankVolume>=a[i-1].blankVolume);assert.ok(Math.abs(a[i].amountResidual)<1e-14);}
 assert.throws(()=>m({duration:1,initialHotTemperature:400,targetHotTemperature:300}));assert.throws(()=>trace({},257));
});
