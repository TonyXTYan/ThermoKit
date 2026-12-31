import test from 'node:test';import assert from 'node:assert/strict';
import {initializeEffusionHardSpheres as init,advanceEffusionHardSpheres as advance,advanceHardSpheres} from '../js/molecular-hard-spheres.js';
const p=(id,x,v,r=.25,m=1)=>({id,x,v,r,m,species:id%2});
const a=[4,6,4,6],box=[10,10,10];
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-12,x+' != '+y);
test('center clear escape exact endpoint, stable identity and open ledger',()=>{const s=init(box,[p(7,[8,5,5],[1,0,0]),p(9,[3,3,3],[0,0,0])],a);const r=advance(s,2);assert.equal(r.status,'complete');assert.deepEqual(r.state.particles.map(p=>p.id),[9]);assert.equal(r.escaped[0].id,7);assert.equal(r.escaped[0].time,2);assert.deepEqual(r.escaped[0].particle.x,[10,5,5]);assert.equal(r.escapedMass,1);assert.equal(r.escapedEnergy,.5);assert.deepEqual(r.escapedMomentum,[1,0,0]);assert.equal(r.energyChange,0);assert.deepEqual(r.momentumResidual,[0,0,0]);assert.equal(r.countResidual,0);assert.equal(r.escapedBySpecies[0].escapedCount,1);assert.equal(r.escapedBySpecies[0].numberFlux,1/8);assert.throws(()=>advanceHardSpheres(s,2));});
test('solid right face reflects and pressure uses solid area',()=>{const r=advance(init(box,[p(0,[8,2,5],[1,0,0])],a),2);assert.equal(r.events[0].wall,1);assert.equal(r.state.particles[0].v[0],-1);assert.equal(r.wallImpulse[1],2);close(r.wallPressure[1],2/(96*2));assert.equal(r.escaped.length,0);assert.deepEqual(r.momentumResidual,[0,0,0]);});
test('exact rim normal at 3-4-5 contact, rim separated from wall pressure',()=>{const r=advance(init(box,[p(0,[10-3/16,4+4/16,5],[1,0,0],5/16)],a),.125);assert.equal(r.status,"complete");assert.equal(r.elapsed,.125);assert.equal(r.events[0].rim,2);close(r.state.particles[0].v[0],.28);close(r.state.particles[0].v[1],.96);assert.equal(r.wallImpulse[1],0);close(r.rimImpulse[0],-.72);close(r.rimImpulse[1],.96);close(r.energyChange,0);assert.ok(r.momentumResidual.every(x=>Math.abs(x)<1e-12));});
test('sparse/malformed, initial solid overlap and rounded crossing refusal',()=>{assert.throws(()=>init(box,[],new Array(4)));assert.throws(()=>init(box,[p(0,[9.9,2,5],[1,0,0])],a));const s=init(box,[p(0,[8,5,5],[1,0,0])],a);assert.equal(advance(s,2-8*Number.EPSILON).escaped.length,0);assert.throws(()=>advance(s,2-Number.EPSILON));});

test('escaped and surviving changed velocities both count in open ledger, independent storage order',()=>{const ps=[p(0,[8,5,5],[1,0,0]),p(1,[8,2,5],[1,0,0])];for(const parts of [ps,[...ps].reverse()]){const r=advance(init(box,parts,a),2);assert.equal(r.status,'complete');assert.deepEqual(r.boundaryMomentum,[-2,0,0]);assert.deepEqual(r.momentumResidual,[0,0,0]);assert.equal(r.energyChange,0);assert.equal(r.escaped[0].id,0);assert.equal(r.state.particles[0].id,1)}});

test('sub-ULP open-axis movement fails closed across split handoff, exact direct exit succeeds',()=>{
 const s=init([1,1,1],[p(0,[1-2**-53,.5,.5],[2**-54,0,0],.125)],[.25,.75,.25,.75]);assert.throws(()=>advance(s,.5),/displacement/);const r=advance(s,2);assert.equal(r.status,'complete');assert.equal(r.escaped[0].time,2);assert.equal(r.state.particles.length,0);
});
import fs from 'node:fs';
import {idealEffusionReference} from '../js/molecular-collisions.js';
test('independent exact face/rim/escape fixtures across all four edges',()=>{
 for(const line of fs.readFileSync(new URL('../oracle/hard-sphere-effusion-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){const v=line.split(' ').map(Number),[code,r,m]=v,s=init(box,[p(0,v.slice(3,6),v.slice(6,9),r,m)],a),z=advance(s,v[9]);assert.equal(z.status,'complete',line);assert.equal(z.events.length,1,line);const e=z.events[0];assert.equal(e.escape?14:e.rim!==undefined?e.rim+10:e.wall,code,line);assert.ok(Math.abs(e.time-v[10])<1e-10,line);assert.equal(z.state.particles.length,v[11]);const out=z.state.particles[0]??z.escaped[0].particle;for(const [i,x]of [...out.x,...out.v,...z.boundaryMomentum].entries())assert.ok(Math.abs(x-v[12+i])<1e-10,line+' '+i+' '+x);assert.ok(Math.abs(z.energyChange)<1e-10);assert.ok(z.momentumResidual.every(x=>Math.abs(x)<1e-10))}
});
test('shared rim corner/face ambiguity refuses arbitrary multiple impulses',()=>{const r=advance(init(box,[p(0,[8,4,4],[1,0,0])],a),2);assert.equal(r.status,'ambiguous');assert.equal(r.events.length,0);});
test('actual finite dilute 3D Maxwell effusion: flux and escaping energy with sample uncertainty',()=>{
 let seed=20261231;const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return((seed>>>0)+.5)/2**32},normal=()=>Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand());
 const L=2,r=.0001,dt=.2,N=20000,opening=[.5,1.5,.5,1.5],area=(1-2*r)**2,volume=(L-2*r)**3,stats=[];
 for(const mass of [1,4]){let ex=0,e=0,e2=0,rejected=0,cdf=[0,0,0];
  for(let i=0;i<N;i++){const x=[rand(),rand(),rand()].map(u=>r+(L-2*r)*u),v=[normal(),normal(),normal()].map(z=>z/Math.sqrt(mass));let z;
   try{z=advance(init([L,L,L],[p(i,x,v,r,mass)],opening),dt)}catch(err){if(!(err instanceof RangeError))throw err;rejected++;continue}
   if(z.status!=='complete'){rejected++;continue}
   assert.equal(z.countResidual,0);
   if(z.escaped.length){ex++;const h=z.escaped[0].energy;e+=h;e2+=h*h;const scaled=Math.sqrt(2*h);for(let k=0;k<3;k++)if(scaled<=k+1)cdf[k]++}
  }
  const ref=idealEffusionReference(1/volume,1,mass,3),prob=area*dt*ref.flux,expected=N*prob,mean=e/ex,se=Math.sqrt(Math.max(0,(e2-e*e/ex)/(ex-1))/ex);
  assert.ok(rejected<=10);assert.ok(Math.abs(ex-expected)<=5*Math.sqrt(expected*(1-prob))+4);assert.ok(Math.abs(mean-ref.meanEscapedEnergy)<=5*se+.06);for(let k=0;k<3;k++){const y=(k+1)**2/2,f=1-(1+y)*Math.exp(-y);assert.ok(Math.abs(cdf[k]/ex-f)<=5*Math.sqrt(f*(1-f)/ex)+.02)}
  stats.push({mass,ex,rejected,expected,mean,se,cdf});
 }
 console.log('dilute 3D supplied ensemble',JSON.stringify(stats));
});
import {hardSphereObservables,hardSphereFlightSummary} from '../js/molecular-hard-spheres.js';
test('partially protruding valid live particle observables retain open-domain validation',()=>{const s=init(box,[p(0,[9.875,5,5],[1,0,0])],a);assert.equal(hardSphereObservables(s)[0].count,1);assert.equal(hardSphereFlightSummary(s,[])[0].doubleCensored,1);});
