import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {virtualPhotonFold as fold,virtualPhotonPressure as pressure,virtualIsotropicDirection as direction,virtualPlanckPhotonNumberSample as sample} from '../js/photon-wall-pressure.js';
const close=(a,b,r=1e-10,abs=2*Number.MIN_VALUE)=>assert.ok(Math.abs(a-b)<=Math.max(abs,r*Math.abs(b)),`${a} != ${b}`);
const p=(position,direction,energy=1)=>({position,direction,energy});
test('exact endpoints, split continuation, corner reflections and explicit boundary refusal',()=>{
 const lengths=[1,1,1],photon=p([.25,.5,.5],[1,0,0],2),a=fold({lengths,photon,time:.75});assert.deepEqual(a.counts,[0,1,0,0,0,0]);assert.deepEqual(a.photon.position,[1,.5,.5]);assert.deepEqual(a.photon.direction,[-1,0,0]);assert.deepEqual(a.exactBoundary,[true,false,false]);
 const b=fold({lengths,photon:a.photon,time:1}),c=fold({lengths,photon,time:1.75});assert.deepEqual(b.photon,c.photon);assert.deepEqual(c.counts,a.counts.map((n,i)=>n+b.counts[i]));assert.deepEqual(c.momentumResidual,[0,0,0]);
 const v=Math.SQRT1_2,d=fold({lengths,photon:p([1-v,1-v,.5],[v,v,0]),time:1});assert.deepEqual(d.counts,[0,1,0,1,0,0]);assert.equal(d.photon.position[0],1);assert.equal(d.photon.position[1],1);
 assert.throws(()=>fold({lengths,photon:p([1,.5,.5],[1,0,0]),time:1}));assert.throws(()=>fold({lengths,photon:p([.5,.5,.5],[1,0,0]),time:.49999999999999994}));
 const z=pressure({lengths,photons:[photon],time:0});assert.equal(z.pressure,null);assert.equal(z.finiteWindowEnvelope,null);assert.equal(z.energyChange,0);
});
test('exact net momentum across opposite impulses and retained positive subnormal scale',()=>{
 const lengths=[1,1,1],a=pressure({lengths,photons:[p([.75,.5,.5],[1,0,0],1e6),p([.25,.5,.5],[-1,0,0],1e6),p([.75,.5,.5],[1,0,0],1e-20)],time:.5});
 close(a.netWallMomentum[0],2e-20,1e-14,0);close(a.photonMomentumChange[0],-2e-20,1e-14,0);assert.deepEqual(a.momentumResidual,[0,0,0]);assert.equal(a.energyChange,0);
 const b=pressure({lengths:[.001,.001,.001],photons:[p([.0005,.0005,.0005],[1,0,0],Number.MIN_VALUE)],time:.001});assert.ok(b.isotropicConditionalSE>0);assert.ok(b.expectedPressure[0]>0);
});
test('supplied isotropic directions and Planck mixture, finite-window sample convergence',()=>{
 let seed=620042;const u=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed+.5)/2**32;};
 const photons=Array.from({length:1024},()=>p([u(),u(),u()],direction(u(),u()),1)),a=pressure({lengths:[1,1,1],photons,time:100});
 for(let i=0;i<3;i++){assert.ok(Math.abs(a.expectedPressure[i]-a.isotropicPressureReference)<=5*a.isotropicConditionalSE);
 for(let j=0;j<2;j++)assert.ok(Math.abs(a.pressure[2*i+j]-a.expectedPressure[i])<=a.finiteWindowEnvelope[i]+1e-8);}
 let s=0,mean=0;for(let i=0;i<1024;i++){const x=sample({uniforms:[u(),u(),u(),u()],kMax:128});s+=x.energyOverKT;mean=x.conditionalMeanEnergyOverKT;assert.ok(x.omittedProbabilityUpper>=x.omittedProbabilityLower);}
 assert.ok(Math.abs(s/1024-mean)<.2);assert.deepEqual(direction(.5,.25),[0,1,0]);assert.throws(()=>sample({uniforms:[1,.1,.2,.3]}));
});
test('444 independent Fraction event, pressure and high-precision supplied sample fixtures',()=>{
 let n=0;for(const line of readFileSync(new URL('../oracle/photon-wall-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [tag,ins,outs]=line.split('|'),x=ins.split(',').map(Number),y=outs.split(',').map(Number);
  if(tag==='F'||tag==='R'){
   const c={lengths:x.slice(0,3),photon:p(x.slice(3,6),x.slice(6,9),x[9]),time:x[10]};
   if(tag==='R')assert.throws(()=>fold(c));else{const a=fold(c),v=[...a.counts,...a.photon.position,...a.photon.direction,...a.wallImpulses,...a.netWallMomentum,...a.photonMomentumChange,...a.exactBoundary.map(Number)];for(let i=0;i<v.length;i++)assert.ok(v[i]===y[i],`F ${i}: ${v[i]} != ${y[i]}`);assert.deepEqual(a.momentumResidual,[0,0,0]);}
  }else if(tag==='P'){
   const photons=[];for(let i=0;i<x[4];i++){let j=5+7*i;photons.push(p(x.slice(j,j+3),x.slice(j+3,j+6),x[j+6]));}
   const a=pressure({lengths:x.slice(0,3),time:x[3],photons}),v=[...a.counts,...a.wallImpulses,...a.photonMomentumChange,a.totalEnergy,...a.pressure,...a.expectedPressure,...a.finiteWindowEnvelope,a.isotropicPressureReference,a.isotropicConditionalSE];
   for(let i=0;i<v.length;i++)close(v[i],y[i],1e-10);assert.deepEqual(a.momentumResidual,[0,0,0]);
  }else if(tag==='S'){
   const a=sample({kMax:x[0],uniforms:x.slice(1)}),v=[a.mixtureIndex,a.energyOverKT,a.conditionalMeanEnergyOverKT,a.fullMeanEnergyOverKT,a.omittedProbabilityLower,a.omittedProbabilityUpper];assert.equal(v[0],y[0]);for(let i=1;i<v.length;i++)close(v[i],y[i],1e-10);
  }else{const a=direction(...x);for(let i=0;i<3;i++)close(a[i],y[i],1e-10,1e-100);}
  n++;
 }assert.equal(n,444);
});
