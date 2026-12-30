import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canonicalGibbs,syntheticSoftmax,canonicalVariationalGap,sampleCanonical,einsteinCanonical,oscillatorPopulation,debyeCapacity,equilibriumParamagnet} from '../js/canonical-thermodynamics.js';
import {boltzmann} from '../js/boltzmann.js';
import {quantumMode} from '../js/quantum-modes.js';
const near=(a,b,name='')=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=Math.max(8*Number.MIN_VALUE,Math.abs(b)*3e-10),name+' '+a+' vs '+b);
const same=(a,b,name)=>{assert.equal(a.length,b.length,name);a.forEach((v,i)=>near(v,b[i],name+' ['+i+']'))};
const parse=s=>s.split(',').map(Number);
test('68 independent high-precision canonical, solid and spin cases',()=>{
 const lines=readFileSync(new URL('../oracle/canonical-thermodynamics-fixtures.txt',import.meta.url),'utf8').trim().split('\n');assert.equal(lines.length,68);
 for(const line of lines){const [kind,name,args,...fields]=line.split('|'),v=parse(args);
  if(kind==='C'){
   const e=parse(fields[0]),g=parse(fields[1]),r=canonicalGibbs({levels:e.map((energy,i)=>({energy,degeneracy:g[i]})),kT:v[0]});
   same([r.logZ,r.shiftedLogZ,r.freeEnergy,r.freeEnergyRelative,r.meanEnergy,r.meanAboveGround,r.variance,r.entropy,r.levelEntropy,r.heatCapacity],parse(fields[2]),name);same(r.prob,parse(fields[3]),name+' prob');same(r.logProb,parse(fields[4]),name+' logProb');near(r.prob.reduce((s,x)=>s+x,0),1,name);
  }else if(kind==='E'){const r=einsteinCanonical({spacing:v[0],kT:v[1],modes:3}),p=r.perMode;const actual=[p.logZ,p.logZThermal,p.occupation,p.logOccupation,p.thermalEnergy,p.zeroPointEnergy,p.meanEnergy,p.thermalFreeEnergy,p.freeEnergy,p.entropy,p.heatCapacity];same(actual,parse(fields[0]),name);near(r.total.heatCapacity,3*p.heatCapacity,name);}
  else if(kind==='D'){const r=debyeCapacity({theta:v[0],kT:v[1],atoms:4});near(r.perAtom,+fields[0],name);near(r.heatCapacity,r.perAtom*4,name);}
  else if(kind==='P'){const r=equilibriumParamagnet({field:v[0],moment:v[1],kT:v[2],spins:5}),p=r.perSpin;same([p.logZ,p.probUp,p.probDown,p.logProbUp,p.logProbDown,p.magnetisation,p.meanEnergy,p.entropy,p.heatCapacity,p.susceptibility,p.freeEnergy],parse(fields[0]),name);near(r.total.susceptibility,5*p.susceptibility,name);}
  else if(kind==='K'){const r=canonicalVariationalGap({levels:[{energy:0},{energy:0}],kT:v[0],trial:v.slice(1)});same([r.divergence,r.gap],parse(fields[0]),name);assert.ok(r.divergence>0);}
  else if(kind==='M'){const gs=parse(fields[0]),r=canonicalVariationalGap({levels:[{energy:v[1],degeneracy:gs[0]},{energy:v[2],degeneracy:gs[1]}],kT:v[0],trial:[.5,.5]});assert.equal(r.divergenceResolved,true,name);assert.ok(r.divergence>0);same([r.divergence,r.gap],parse(fields[1]),name);}
  else if(kind==='A'){const ref=parse(fields[0]);assert.notEqual(ref[0],0);if(name.includes('canonical')){const r=canonicalGibbs({levels:[{energy:v[0],degeneracy:2}],kT:v[1]});assert.equal(r.absoluteResolved,false);assert.equal(r.logZ,null);assert.equal(r.freeEnergy,null);near(r.shiftedLogZ,ref[2],name);near(r.freeEnergyRelative,ref[3],name)}else{const r=einsteinCanonical({spacing:v[0],kT:v[1]});assert.equal(r.perMode.absoluteResolved,false);assert.equal(r.perMode.logZ,null);assert.equal(r.perMode.freeEnergy,null);near(r.perMode.logZThermal,ref[2]);near(r.perMode.thermalFreeEnergy,ref[3])}}
  else if(kind==='T'){const levels=[{energy:0},...Array.from({length:1023},()=>({energy:1}))],r=canonicalGibbs({levels,kT:v[0]}),b=canonicalGibbs({levels:[{energy:0},{energy:1,degeneracy:1023}],kT:v[0]});
   assert.ok(r.meanAboveGround>0&&r.variance>0&&r.heatCapacity>0);const ref=parse(fields[0]);same([r.meanAboveGround,r.variance,r.entropy,r.heatCapacity],ref.slice(0,4),name);same([r.meanAboveGround,r.variance,r.entropy,r.heatCapacity],[b.meanAboveGround,b.variance,b.entropy,b.heatCapacity],name+' split/group equivalence');
  }else if(kind==='N'){const ref=parse(fields[0]);let actual;if(name.includes('Debye'))actual=[debyeCapacity({theta:v[0],kT:v[1],atoms:v[2]}).heatCapacity];else if(name.includes('Einstein')){const r=einsteinCanonical({spacing:v[0],kT:v[1],modes:v[2]}).total;actual=[r.thermalEnergy,r.thermalFreeEnergy,r.entropy,r.heatCapacity]}else{const r=equilibriumParamagnet({field:v[0],moment:1,kT:v[1],spins:v[2]}).total;actual=[r.entropy,r.heatCapacity,r.susceptibility]}
   actual.forEach((a,i)=>{if(ref[i]!==0)assert.notEqual(a,0,name+' recovered tail');near(a,ref[i],name)});
  }
 }
});
test('existing six-level Boltzmann and independent oscillator Bose reference agree',()=>{
 for(const T of [0.01,.1,1,10,100,1000,1e6])for(const g of [1,3,9]){
  const old=boltzmann({T,gap:1,g}),r=canonicalGibbs({levels:Array.from({length:6},(_,i)=>({energy:i,degeneracy:i===1?g:1})),kT:T});
  same(r.prob,old.prob,'legacy');near(r.meanEnergy,old.mean);near(r.entropy,old.S);near(r.heatCapacity,old.C);
 }
 for(const x of [.001,.1,1,10,100]){const q=quantumMode({statistics:'bose',x});const r=einsteinCanonical({spacing:x,kT:1});near(r.perMode.occupation,q.mean);near(r.perMode.logZThermal,q.logZ);near(r.perMode.heatCapacity,x*x*q.variance);}
});
test('shift, tied logits, free-energy gap and deterministic sampling',()=>{
 const levels=[{energy:-3,degeneracy:2},{energy:0,degeneracy:3},{energy:2,degeneracy:1}],kT=.8,a=canonicalGibbs({levels,kT}),b=canonicalGibbs({levels:levels.map(l=>({...l,energy:l.energy+16})),kT});
 same(a.prob,b.prob,'shift');near(b.freeEnergy-a.freeEnergy,16);near(a.entropy,b.entropy);near(a.heatCapacity,b.heatCapacity);
 let r=syntheticSoftmax([10002,10002,10000],.5),s=syntheticSoftmax([2,2,0],.5);same(r.prob,s.prob,'logit shift');near(r.formalFreeEnergy-s.formalFreeEnergy,-10000);near(r.prob[0],r.prob[1]);
 r=syntheticSoftmax([1e120,1e120,-1e120],1e-120);same(r.prob,[.5,.5,0],'extreme tie');near(r.entropy,Math.LN2);assert.ok(Number.isFinite(r.logProb[2]));
 const eq=canonicalVariationalGap({levels,kT,trial:a.prob}),other=canonicalVariationalGap({levels,kT,trial:[0,0,1]});assert.ok(!eq.divergenceResolved&&eq.gap===null);near(other.trialFreeEnergy,2);assert.ok(other.gap>0);
 const q=sampleCanonical(a.prob,100000,123456789);assert.deepEqual(q,sampleCanonical(a.prob,100000,123456789));q.counts.forEach((n,i)=>assert.ok(Math.abs(n-100000*a.prob[i])<5*Math.sqrt(100000*a.prob[i]*(1-a.prob[i]))+2));assert.equal(q.counts.reduce((s,v)=>s+v,0),100000);
 assert.deepEqual(sampleCanonical([0,1,0],100,1).counts,[0,100,0]);
 assert.deepEqual(sampleCanonical([.25,.5,.25],100000,123456789),{counts:[24774,50139,25087],nextSeed:2034735925});
});
test('canonical derivative, mode count, Debye convergence and inversion symmetry',()=>{
 const levels=[{energy:-2,degeneracy:2},{energy:1,degeneracy:3},{energy:4}],t=2,dt=1e-5,g=canonicalGibbs({levels,kT:t});
 const lo=canonicalGibbs({levels,kT:t-dt}),hi=canonicalGibbs({levels,kT:t+dt});
 assert.ok(Math.abs((hi.meanEnergy-lo.meanEnergy)/(2*dt)-g.heatCapacity)<1e-9);
 assert.ok(Math.abs(-(hi.freeEnergy-lo.freeEnergy)/(2*dt)-g.entropy)<1e-9);
 const e=einsteinCanonical({spacing:1,kT:t,modes:3}),em=einsteinCanonical({spacing:1,kT:t-dt,modes:3}),ep=einsteinCanonical({spacing:1,kT:t+dt,modes:3});assert.ok(Math.abs((ep.total.meanEnergy-em.total.meanEnergy)/(2*dt)-e.total.heatCapacity)<1e-9);
 near(einsteinCanonical({spacing:1,kT:1e8,modes:3}).total.heatCapacity,3);
 const pop=oscillatorPopulation({spacing:1,kT:t,maxOccupation:10});near(pop.prob.reduce((s,v)=>s+v,0)+pop.tail,1);
 for(const x of [1,5,20,100]){const ref=debyeCapacity({theta:x,kT:1,panels:8192}),coarse=debyeCapacity({theta:x,kT:1,panels:32}),fine=debyeCapacity({theta:x,kT:1,panels:256});assert.ok(Math.abs(fine.perAtom-ref.perAtom)<=Math.abs(coarse.perAtom-ref.perAtom)+1e-14);assert.ok(fine.tailBound>=0);}
 const spin=equilibriumParamagnet({field:.4,moment:2,kT:t,spins:3}),canon=canonicalGibbs({levels:[{energy:-.8},{energy:.8}],kT:t});near(spin.perSpin.entropy,canon.entropy);near(spin.perSpin.heatCapacity,canon.heatCapacity);near(spin.perSpin.meanEnergy,canon.meanEnergy);const minus=equilibriumParamagnet({field:-.4,moment:2,kT:t,spins:3});near(spin.total.magnetisation,-minus.total.magnetisation);near(spin.total.heatCapacity,minus.total.heatCapacity);near(spin.total.entropy,minus.total.entropy);
 const sm=equilibriumParamagnet({field:.4-dt,moment:2,kT:t,spins:3}),sp=equilibriumParamagnet({field:.4+dt,moment:2,kT:t,spins:3});assert.ok(Math.abs((sp.total.magnetisation-sm.total.magnetisation)/(2*dt)-spin.total.susceptibility)<1e-8);
});
test('invalid and sparse domains reject, cold scaled values survive',()=>{
 for(const levels of [[],new Array(2),[{energy:NaN}],[{energy:0,degeneracy:0}],[{energy:0,degeneracy:2.5}]])assert.throws(()=>canonicalGibbs({levels,kT:1}));
 for(const kT of [0,-1,Infinity,NaN,1e-121])assert.throws(()=>canonicalGibbs({levels:[{energy:0}],kT}));
 assert.throws(()=>syntheticSoftmax([0,Infinity],1));assert.throws(()=>sampleCanonical([.4,.4],1));assert.throws(()=>sampleCanonical(new Array(2),1));assert.throws(()=>sampleCanonical([1],1,0));assert.throws(()=>canonicalVariationalGap({levels:[{energy:0}],kT:1,trial:[.5,.5]}));
 assert.throws(()=>einsteinCanonical({spacing:0,kT:1}));assert.throws(()=>oscillatorPopulation({spacing:1,kT:1,maxOccupation:1024}));assert.throws(()=>debyeCapacity({theta:1,kT:1,panels:33}));assert.throws(()=>equilibriumParamagnet({moment:0,field:1,kT:1}));assert.throws(()=>equilibriumParamagnet({moment:1,field:1,kT:-1}));
 const unresolved=canonicalGibbs({levels:[{energy:-1,degeneracy:1},{energy:1,degeneracy:2}],kT:2/Math.LN2});assert.equal(unresolved.meanResolved,false);assert.equal(unresolved.meanEnergy,null);
 const r=canonicalGibbs({levels:[{energy:0},{energy:800e100}],kT:1e100});assert.equal(r.prob[1],0);assert.ok(r.freeEnergyRelative<0&&r.meanAboveGround>0&&r.variance>0);
});
