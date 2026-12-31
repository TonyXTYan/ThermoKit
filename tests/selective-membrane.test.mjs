import test from 'node:test';
import assert from 'node:assert/strict';
import {selectiveMembraneState as state,advanceSelectiveMembrane as advance} from '../js/selective-membrane.js';
const c={leftVolume:1,rightVolume:1,leftSolute:.02,rightSolute:.01,soluteMobility:.001,gravity:0,permeability:.001};
const close=(a,b,t=1e-9)=>assert.ok(Math.abs(a-b)<=t*Math.max(1e-14,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('two independent directions and conservative continuation',()=>{
 let q=0,s=0;
 for(let i=0;i<10;i++){let z=advance(c,q,s,.1);assert.equal(z.status,'complete');assert.ok(z.solventVolumeChange<0&&z.soluteAmountChange>0);assert.ok(z.freeEnergyChange<0);q=z.state.solventTransfer;s=z.state.soluteTransfer;close(z.state.leftVolume+z.state.rightVolume,2);close(z.state.leftSolute+z.state.rightSolute,.03)}
});
test('blocked solute and blocked solvent limits',()=>{
 let z=advance({...c,soluteMobility:0},0,0,.1);assert.equal(z.status,'complete');assert.equal(z.soluteAmountChange,0);assert.equal(z.state.leftSolute,.02);
 z=advance({...c,permeability:0},0,0,.1);assert.equal(z.status,'complete');assert.equal(z.solventVolumeChange,0);assert.ok(z.soluteAmountChange>0)
});
test('balanced and domain refusal atomic',()=>{
 let z=advance({...c,leftSolute:.01},0,0,.1);assert.equal(z.status,'complete');assert.equal(z.freeEnergyChange,0);
 z=advance({...c,soluteMobility:1e-30},0,0,.1);assert.equal(z.status,'unresolved');assert.equal(z.elapsed,0);assert.equal(z.state.solventTransfer,0);assert.equal(z.state.soluteTransfer,0);
 assert.throws(()=>state({...c,leftSolute:0}));assert.throws(()=>state({...c,leftVanTHoff:2}));
});
import {readFileSync} from 'node:fs';
test('180 independent 100-digit implicit root and common energy fixtures',()=>{
 let accepted=0;
 for (const line of readFileSync(new URL('../oracle/selective-membrane-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [v,e]=line.split(';').map(x=>x.split(',').map(Number));
  const [leftVolume,rightVolume,leftSolute,rightSolute,temperature,permeability,soluteMobility,gravity,leftExternalPressure,rightExternalPressure,q,s,dt]=v;
  const z=advance({leftVolume,rightVolume,leftSolute,rightSolute,temperature,permeability,soluteMobility,gravity,leftExternalPressure,rightExternalPressure},q,s,dt);
  if(z.status!=='complete'){assert.equal(z.elapsed,0);assert.equal(z.state.solventTransfer,q);assert.equal(z.state.soluteTransfer,s);continue}
  accepted++;
  for(let i=0;i<5;i++)close([z.state.solventTransfer,z.state.soluteTransfer,z.solventEnergyChange,z.soluteEnergyChange,z.freeEnergyChange][i],e[i],1e-6);
 }
 assert.ok(accepted>=175,`accepted ${accepted}`);
});
test('exact stored bounds are not rounded into the admitted domain',()=>{
 const x={...c,leftVolume:1e-6,leftSolute:1e-8,soluteMobility:0};
 assert.throws(()=>state(x,2**-74,0));assert.doesNotThrow(()=>state(x,0,0));
 const y={...c,leftVolume:1e6};
 assert.throws(()=>state(y,-(2**-36),0));assert.doesNotThrow(()=>state(y,0,0));
 const r={...c,rightVolume:1e-6,rightSolute:1e-8};
 assert.throws(()=>state(r,-(2**-74),0));assert.doesNotThrow(()=>state(r,0,0));
 const u={...c,rightVolume:1e6};assert.throws(()=>state(u,2**-36,0));
});
test('mirror symmetry and first-order split refinement against independent continuous ODE',()=>{
 const x={...c,rightVolume:1.7,leftSolute:.04,soluteMobility:.01,gravity:3,leftExternalPressure:103,rightExternalPressure:99};
 const m={...x,leftVolume:x.rightVolume,rightVolume:x.leftVolume,leftSolute:x.rightSolute,rightSolute:x.leftSolute,leftExternalPressure:x.rightExternalPressure,rightExternalPressure:x.leftExternalPressure};
 let u=advance(x,0,0,.2),v=advance(m,0,0,.2);assert.equal(u.status,'complete');assert.equal(v.status,'complete');assert.equal(u.solventVolumeChange,-v.solventVolumeChange);assert.equal(u.soluteAmountChange,-v.soluteAmountChange);assert.equal(u.freeEnergyChange,v.freeEnergyChange);
 // Independent SciPy DOP853 at fixed t=.5, rtol 2.3e-14, atol 2.3e-16.
 const ref=[-.03172009140267666,.007301539856048625];let previous;
 for(let n of [5,10,20,40]){
  let q=0,s=0;for(let j=0;j<n;j++){const z=advance(x,q,s,.5/n);assert.equal(z.status,'complete');q=z.state.solventTransfer;s=z.state.soluteTransfer}
  const err=Math.hypot(q-ref[0],s-ref[1]);if(previous)assert.ok(previous/err>1.8&&previous/err<2.1);previous=err;
 }
});
