import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {finiteGrandGas,solveFiniteGrandMean,photonCavityEquilibrium,photonAdiabaticExpansion,photonDirectionMoments,photonIsotropicMoments,photonCavitySpectrum} from '../js/quantum-photon-equilibrium.js';
const stats=['bose','fermi','classical'];
function cfg(v){const levels=[];for(let i=3;i<v.length;i+=2)levels.push({energy:v[i],degeneracy:v[i+1]});return {statistics:stats[v[0]],kT:v[1],levels,...(v[0]===0?{logReducedGap:v[2]}:{reducedMu:v[2]})}}
const gasFields=['meanNumber','logMeanNumber','holeCount','logHoleCount','numberVariance','logNumberVariance','numberResponse','meanEnergyAboveGround','meanEnergy','energyVariance','relativeEnergyVariance','relativeNumberEnergyCovariance','fixedMeanHeatCapacityOverKb','entropyOverKb','logXi','grandPotential','groundFraction','reducedMu'];
const phFields=['energyDensity','pressure','U','numberDensity','N','entropy','F','logXi','heatCapacity','exitance','energyVariance','numberVariance'];
function near(a,b,n='',tol=2e-8){if(a===null){assert.ok(b===0,n+' unexpected unresolved value '+b);return}assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=Math.max(Math.abs(b)*tol,1e-322,Math.abs(b)<1e-12?1e-13*Math.abs(b):0),n+' '+a+' vs '+b)}
test('Independent high-precision finite gas and photon equilibrium fixtures',()=>{
 for(const line of readFileSync(new URL('../oracle/quantum-photon-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const[k,n,p,b]=line.split('|'),v=p.split(',').map(Number),ref=b.split(',').map(Number);let actual;
  if(k==='F'||k==='R'){let r;if(k==='R'){const s=solveFiniteGrandMean(cfg(v),v[2]);assert.equal(s.status,'resolved',n+' root');near(s.coordinate,ref.shift(),n+' coordinate',1e-7);r=s.state;}else r=finiteGrandGas(cfg(v));actual=gasFields.map(f=>r[f]);if(v[0]!==1){actual[2]=actual[3]=0}}
  else if(k==='P'){const r=photonCavityEquilibrium({T:v[0],V:v[1]});actual=phFields.map(f=>r[f]);near(r.exitance,r.blackbodyExitance,n+' native blackbody');}
  else{const r=photonAdiabaticExpansion({T:v[0],V:v[1]},v[2]);actual=[r.final.T,r.work];near(r.initial.N,r.final.N,n+' mean photon count');near(r.initial.entropy,r.final.entropy,n+' entropy');}
  assert.equal(actual.length,ref.length);actual.forEach((x,i)=>near(x,ref[i],n+' '+i));
 }
});
test('Grand mean rather than canonical number; pole, hole and plateau',()=>{
 const base={levels:[{energy:0,degeneracy:4}],kT:1};
 for(const st of stats){const r=solveFiniteGrandMean({...base,statistics:st},2);assert.equal(r.status,'resolved');near(r.state.meanNumber,2);assert.equal(r.state.ensemble,'grand-canonical');assert.equal(r.state.fixedMeanHeatCapacityOverKb,0);assert.ok(r.state.numberVariance>0)}
 const pole=solveFiniteGrandMean({statistics:'bose',levels:[{energy:1e16,degeneracy:1},{energy:1e16+2,degeneracy:1}],kT:.01},1e6);assert.equal(pole.status,'resolved');assert.equal(pole.state.mu,1e16);assert.ok(pole.state.reducedMu<0&&pole.state.groundFraction>.999999);
 const nearFull=solveFiniteGrandMean({...base,statistics:'fermi'},4-2**-51);assert.equal(nearFull.status,'resolved');assert.equal(nearFull.solvesHoles,true);near(nearFull.state.holeCount,2**-51,'holes');
 const plateau=solveFiniteGrandMean({statistics:'fermi',levels:[{energy:0},{energy:1000}],kT:1},1);assert.equal(plateau.status,'unresolved-plateau-or-precision');assert.equal(plateau.state,null);
 for(const t of [0,4])assert.throws(()=>solveFiniteGrandMean({...base,statistics:'fermi'},t));
});
test('Aggregate subnormal tails, shifted/gauge references and stable pair variance',()=>{
 const cold=finiteGrandGas({statistics:'fermi',levels:[{energy:0,degeneracy:1000000}],kT:1,reducedMu:-750});assert.equal(cold.levels[0].meanPerOrbital,0);assert.ok(cold.meanNumber>0&&cold.numberVariance>0&&cold.entropyOverKb>0);
 const p={statistics:'bose',levels:[{energy:0,degeneracy:1},{energy:2,degeneracy:1}],logReducedGap:-20,kT:1};const a=finiteGrandGas(p);assert.ok(a.fixedMeanHeatCapacityOverKb>0);const shifted=finiteGrandGas({...p,levels:p.levels.map(l=>({...l,energy:l.energy+1e16}))});near(a.meanNumber,shifted.meanNumber);near(a.fixedMeanHeatCapacityOverKb,shifted.fixedMeanHeatCapacityOverKb);near(a.meanEnergyAboveGround,shifted.meanEnergyAboveGround);
 const merged=finiteGrandGas({statistics:'fermi',levels:[{energy:0,degeneracy:3},{energy:1,degeneracy:2}],kT:1,reducedMu:.1}),split=finiteGrandGas({statistics:'fermi',levels:[{energy:1},{energy:0,degeneracy:3},{energy:1}],kT:1,reducedMu:.1});near(merged.meanNumber,split.meanNumber);near(merged.fixedMeanHeatCapacityOverKb,split.fixedMeanHeatCapacityOverKb);
 const dilute=stats.map(statistics=>finiteGrandGas({statistics,levels:[{energy:0},{energy:1}],kT:1,...(statistics==='bose'?{logReducedGap:Math.log(20)}:{reducedMu:-20})}));near(dilute[0].meanNumber,dilute[1].meanNumber,'dilute');near(dilute[1].meanNumber,dilute[2].meanNumber,'dilute');
});
test('Photon cavity pressure vs directional flux and adiabatic energy',()=>{
 const a=photonCavityEquilibrium({T:300,V:1}),b=photonAdiabaticExpansion({T:300,V:1},8);near(a.pressure,a.energyDensity/3);near(a.exitance,299792458*a.energyDensity/4);near(b.final.T,150);near(b.final.U,a.U/2);near(b.work,a.U/2);near(b.final.N,a.N);near(b.final.entropy,a.entropy);
 const beam=photonDirectionMoments([{direction:[0,0,1]}]);assert.equal(beam.zz,1);assert.equal(beam.outgoingFluxFraction,1);
 const m=photonIsotropicMoments(64,16),d=photonIsotropicMoments(128,16);near(m.xx+m.yy+m.zz,1);near(m.zz,(1-1/64**2)/3);near(m.outgoingFluxFraction,.25);assert.ok(Math.abs(d.zz-1/3)<Math.abs(m.zz-1/3));assert.ok(Math.abs(m.xy)<1e-14);
 assert.ok(photonCavitySpectrum({T:300},1e12).density>0);
});
test('Domain and ensemble guards',()=>{
 for(const f of [()=>finiteGrandGas({statistics:'bose',levels:new Array(1),kT:1,logReducedGap:0}),()=>finiteGrandGas({statistics:'fermi',levels:[{energy:0,degeneracy:0}],kT:1,reducedMu:0}),()=>finiteGrandGas({statistics:'bose',levels:[{energy:0}],kT:0,logReducedGap:0}),()=>finiteGrandGas({statistics:'classical',levels:[{energy:0}],kT:1,reducedMu:101}),()=>photonCavityEquilibrium({T:0}),()=>photonAdiabaticExpansion({},0),()=>photonDirectionMoments([{direction:[1,1,0]}]),()=>photonDirectionMoments([{direction:new Array(3)}]),()=>photonIsotropicMoments(3,8)])assert.throws(f);
});
test('Distinct stored levels retain ground identity and log heat despite reduced-gap underflow',()=>{
 for(const energies of [[0,1e-225],[-1e-225,0],[0,Number.MIN_VALUE]]){const s=finiteGrandGas({statistics:'fermi',levels:energies.map(energy=>({energy})),kT:1e100,reducedMu:0});near(s.groundFraction,.5);assert.ok(Number.isFinite(s.logFixedMeanHeatCapacityOverKb));assert.ok(Number.isFinite(s.logMeanEnergyAboveGround));assert.ok(Number.isFinite(s.logRelativeNumberEnergyCovariance));if(energies[1]-energies[0]>=1e-225){near(s.meanEnergyAboveGround,5e-226);near(s.relativeNumberEnergyCovariance,2.5e-226);}}
});
test('Absolute chemical potential uses stored product remainder; angular tensor retains signed tails',()=>{
 const r=finiteGrandGas({statistics:'fermi',levels:[{energy:1.1000000000000001e99}],kT:1e99,reducedMu:-1.1});near(r.mu,8.116568609973877e82,'absolute chemical potential',1e-12);
 const a=Math.SQRT1_2;
 for(const sign of [-1,1]){const s=[{direction:[a,a,0],weight:1e100},{direction:[a,sign*a,0],weight:1},{direction:[a,-a,0],weight:1e100}];for(const p of [s,[s[0],s[2],s[1]],[s[1],s[2],s[0]]]){const m=photonDirectionMoments(p);near(m.xy,sign*2.5e-101,'signed cross tail',1e-12);assert.equal(m.crossResolution,'resolved');}}
});
test('Opposite signed log-domain energy and formal MB entropy report unresolved near cancellation',()=>{
 const e=1e99*(1+4e-14),base={statistics:'fermi',levels:[{energy:-1e99},{energy:e}],kT:1e95,reducedMu:1e6};
 for(const l of [base.levels,[...base.levels].reverse()]){const r=finiteGrandGas({...base,levels:l});assert.equal(r.meanEnergy,null);assert.equal(r.energyResolution,'unresolved-cancellation');assert.ok(r.meanEnergyAboveGround>0);}
 const zero=finiteGrandGas({statistics:'fermi',levels:[{energy:0}],kT:1,reducedMu:0});assert.equal(zero.meanEnergy,0);
 const mb=finiteGrandGas({statistics:'classical',levels:[{energy:0},{energy:2**-39}],kT:1,reducedMu:1+2**-40});assert.equal(mb.entropyOverKb,null);assert.equal(mb.entropyResolution,'unresolved-cancellation');
});
test('FD displayed per-level filling never exceeds degeneracy',()=>{
 const r=finiteGrandGas({statistics:'fermi',levels:[{energy:0,degeneracy:9}],kT:1,reducedMu:100});assert.equal(r.levels[0].meanCount,9);assert.ok(r.holeCount>0);
});
test('Positive angular diagonal aggregates individually underflowed terms',()=>{
 const s=[{direction:[0,0,1],weight:1e100},...Array.from({length:1000},()=>({direction:[1e-63,0,1],weight:1e-100}))];
 const r=photonDirectionMoments(s);assert.equal(r.xx,1e-323);near(r.xz,1e-260,'signed xz tail',1e-12);assert.equal(r.zz,1);
});
test('Positive angular partially rounded subnormals do not accumulate per-term rounding',()=>{
 for(const n of [1000,10000]){
  const diag=[{direction:[0,0,1],weight:1e100},...Array.from({length:n},()=>({direction:[1e-61,0,1],weight:1e-100}))];
  const r=photonDirectionMoments(diag),expected=n===1000?1e-319:1e-318;
  assert.ok(Math.abs(r.xx-expected)<=Number.MIN_VALUE);
  const flux=[{direction:[1,0,0],weight:1e100},...Array.from({length:n},()=>({direction:[1,0,1e-122],weight:1e-100}))];
  assert.ok(Math.abs(photonDirectionMoments(flux).outgoingFluxFraction-expected)<=Number.MIN_VALUE);
 }
});
