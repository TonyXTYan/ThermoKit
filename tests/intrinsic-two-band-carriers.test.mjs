import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {intrinsicTwoBandCarriers as carriers,intrinsicBandOccupation as sample} from '../js/intrinsic-two-band-carriers.js';
const near=(a,b,r=1e-10,abs=0)=>assert.ok(Math.abs(a-b)<=Math.max(r*Math.abs(b),abs),`${a} vs ${b}`);
test('independent 100-digit two-band FD polylog roots and occupations',()=>{
 for(const l of fs.readFileSync(new URL('../oracle/intrinsic-two-band-carriers-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [temperature,gapEv,electronMassRatio,holeMassRatio,electronDegeneracy,holeDegeneracy,x,...v]=l.split(',').map(Number),cfg={temperature,gapEv,electronMassRatio,holeMassRatio,electronDegeneracy,holeDegeneracy};
  const z=carriers(cfg),o=sample(cfg,x),m=z.mbReference;
  const out=[Number(z.exactPrefactorSymmetry),z.gapOverKT,z.kTEv,z.referenceThermalWavelength,z.electronDensityScale,z.holeDensityScale,z.electronEta,z.holeEta,z.rawMidgapOffsetOverKT,z.electronDensity,z.holeDensity,z.intrinsicDensity,z.electronFormalPressure,z.holeFormalPressure,z.neutralityLogSlope,m.rawMidgapOffsetOverKT,m.carrierDensity,o.conductionOccupation,o.holeOccupation,o.electronDOSPerEv,o.holeDOSPerEv,o.electronDistributionPerEv,o.holeDistributionPerEv];
  out.forEach((a,i)=>near(a,v[i],1e-10,i>=6&&i<=8?z.offsetEstimateUncertainty:i===15?m.offsetErrorIndicator:0));
  near(z.intrinsicDensity,v[11],0,z.intrinsicDensityErrorIndicator+64*Number.EPSILON*v[11]);
  if(z.midgapOffsetOverKT!==null)near(z.midgapOffsetOverKT,v[8],1e-10,z.offsetEstimateUncertainty);
  else assert.equal(z.chemicalPotentialEv,null);
  if(z.exactPrefactorSymmetry){assert.equal(z.electronDensity,z.holeDensity);assert.equal(z.netCarrierDensity,0);assert.equal(z.midgapOffsetOverKT,0)}
  else assert.equal(z.netCarrierDensity,null);
  assert.ok(Math.abs(z.relativeNeutralityResidual)<=2.1e-12);assert.ok(o.holeOccupation>0);
 }
});
test('structural equality, adjacent unequal and mirror symmetry',()=>{
 const exact=carriers({electronMassRatio:.5625,holeMassRatio:1,electronDegeneracy:64,holeDegeneracy:27});assert.equal(exact.status,'exact-symmetry');
 const a=new DataView(new ArrayBuffer(8));a.setFloat64(0,4);a.setBigUint64(0,a.getBigUint64(0)+1n);const z=carriers({electronMassRatio:a.getFloat64(0),holeMassRatio:1,electronDegeneracy:1,holeDegeneracy:8});assert.equal(z.exactPrefactorSymmetry,false);assert.equal(z.midgapOffsetOverKT,null);assert.equal(z.mbReference.midgapOffsetOverKT,null);
 const b=carriers({electronMassRatio:.2,holeMassRatio:.8,electronDegeneracy:1,holeDegeneracy:3}),c=carriers({electronMassRatio:.8,holeMassRatio:.2,electronDegeneracy:3,holeDegeneracy:1});near(b.rawMidgapOffsetOverKT,-c.rawMidgapOffsetOverKT);near(b.intrinsicDensity,c.intrinsicDensity);
});
test('degenerate departure from MB, distinct hole tail and domain',()=>{
 const z=carriers({gapEv:.01,temperature:1000,electronMassRatio:.01,holeMassRatio:10,electronDegeneracy:1,holeDegeneracy:64});assert.equal(z.mbReference.diluteReferenceApplicable,false);assert.ok(z.electronEta>0);assert.ok(z.intrinsicDensity<z.mbReference.carrierDensity/10);
 const o=sample({},200);assert.equal(o.valenceElectronOccupationDisplay,1);assert.ok(o.holeOccupation>0);assert.ok(o.holeDistributionPerEv>0);
 assert.throws(()=>carriers({gapEv:4,temperature:50}));assert.throws(()=>carriers({electronDegeneracy:65}));assert.throws(()=>carriers({electronMassRatio:.001}));assert.throws(()=>sample({},201));
});
