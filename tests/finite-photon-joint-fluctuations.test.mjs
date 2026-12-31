import test from 'node:test';import assert from 'node:assert/strict';
import {finitePhotonJointFluctuations as joint,finitePhotonThermalSamples as sample} from '../js/finite-photon-joint-fluctuations.js';
import {finitePhotonSpectrum as spectrum,finitePhotonThermodynamics as thermo} from '../js/finite-thermal-photon-modes.js';
const near=(a,b,t=2e-12)=>assert.ok(Math.abs(a-b)<=t*Math.max(1e-300,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
const c={lengths:[.7,1.3,2],kT:1.1,cap:3};
test('finite Gram, trace, pressure and omitted covariance envelope',()=>{
 const a=joint(c),b=joint({...c,cap:6}),p=thermo(c);
 near(a.mean[0],p.number);near(a.covariance[0][0],p.numberVariance);near(a.covariance[1][1],p.heatCapacityOverKB);
 near(a.mean[1],a.mean.slice(2).reduce((a,b)=>a+b));near(a.covariance[1][1],a.covariance.slice(2).flatMap(r=>r.slice(2)).reduce((a,b)=>a+b));
 for(let i=0;i<5;i++)for(let j=0;j<5;j++){assert.equal(a.covariance[i][j],a.covariance[j][i]);assert.ok(a.correlation[i][j]>=0&&a.correlation[i][j]<=1);assert.ok(b.covariance[i][j]-a.covariance[i][j]<=a.omittedCovarianceUpper[i][j]);}
 for(const w of [[1,-2,3,-4,5],[0,1,-1,-1,-1]])assert.ok(w.reduce((z,x,i)=>z+w.reduce((q,y,j)=>q+x*y*a.covariance[i][j],0),0)>=-1e-10);
});
test('zero cutoff, cold positive log tails and shape permutation',()=>{
 const e=joint({...c,cap:0});assert.ok(e.correlation.flat().every(x=>x===null));assert.ok(e.covariance.flat().every(x=>x===0));
 const a=joint({lengths:[.25,.25,.25],kT:.02,cap:1});assert.ok(a.covariance[0][0]>0); // lowest x≈282
 const cold=joint({lengths:[.25,.25,4],kT:.02,cap:2});assert.ok(cold.logCovariance.flat().every(Number.isFinite));
 const q=joint(c),p=joint({...c,lengths:[2,.7,1.3]});near(q.covariance[4][2],p.covariance[2][3]);
});
test('supplied independent polarization draws, trace, uncertainty and threshold rejection',()=>{
 const f={lengths:[1,1,1],kT:2,cap:1},s=spectrum(f),g=s.polarizedModes;
 const rows=[Array(g).fill(0),Array(g).fill(.9)],a=sample({...f,uniforms:rows});
 assert.equal(a.samples[0][0],0);assert.equal(a.samples[1][0],s.modes.reduce((n,m)=>n+m.polarizations*Math.floor(-Math.log1p(-.9)/m.x),0));
 for(const r of a.samples)near(r[1],r.slice(2).reduce((a,b)=>a+b,0));near(a.sampleMean[0],a.samples[1][0]/2);near(a.conditionalMeanStandardError[0],Math.sqrt(a.expected.covariance[0][0]/2));
 const bad=Array(g).fill(0);bad[0]=-Math.expm1(-s.modes[0].x);assert.throws(()=>sample({...f,uniforms:[bad]}),/threshold/);
 assert.throws(()=>sample({...f,uniforms:[new Array(g)]}));assert.throws(()=>sample({...f,uniforms:new Array(2)}));assert.throws(()=>sample({...f,uniforms:[Array(g).fill(1)]}));
 assert.equal(sample({...f,cap:0,uniforms:[[]]}).sampleVariance,null);
});
