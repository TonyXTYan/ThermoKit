import test from 'node:test';
import assert from 'node:assert/strict';
import {iceIhState,iceIhGibbsCoexistence,iceIhTripleComparison} from '../js/ice-ih.js';
import {iceIhMeltingPressure as melt,iceIhSublimationPressure as sub,iceIhBoundaryTemperature as inverse,waterIcePhaseReference as phase,ICE_TRIPLE_P,ICE_NUMERICAL_TRIPLE_P} from '../js/ice-ih-boundaries.js';
import {iapws95WaterState,iapws95DensityAtPressure,iapws95IceBoundaryDensity} from '../js/iapws95-water.js';
const close=(a,b,t=1e-8,abs=0)=>assert.ok(Math.abs(a-b)<=Math.max(abs,t*Math.abs(b)),`${a} != ${b}`);
test('Ice-2009 Table 6 all three actual state derivatives and thermodynamic properties',()=>{
 const key=['gibbs','gp','gT','gpp','gTp','gTT','enthalpy','helmholtzEnergy','internalEnergy','entropy','cp','density','expansion','pressureCoefficient','kappaT','kappaS'];
 const states=[
  [273.16,611.657,.611784135,.00109085812737,1220.69433940,-1.28495941571e-13,1.74387964700e-7,-7.67602985875,-333444.253966,-.055446875,-333444.921197,-1220.69433940,2096.78431622,916.709492200,.000159863102566,1357147.64659,1.17793449348e-10,1.14161597779e-10],
  [273.152519,101325,101.34274069,.00109084388214,1220.76932550,-1.28485364928e-13,1.74362219972e-7,-7.67598233365,-333354.873637,-9.18701567,-333465.403393,-1220.76932550,2096.71391024,916.721463419,.000159841589458,1357058.99321,1.17785291765e-10,1.14154442556e-10],
  [100,1e8,-222296.513088,.00106193389260,2611.95122589,-9.41807981761e-14,2.74505162488e-8,-8.66333195517,-483491.635676,-328489.902347,-589685.024936,-2611.95122589,866.333195517,941.678203297,.0000258495528207,291466.166994,8.86880048115e-11,8.86060982687e-11]];
 for(const [T,p,...refs] of states){const s=iceIhState(T,p);key.forEach((k,i)=>close(s[k],refs[i],1e-8));close(s.enthalpy,s.gibbs+T*s.entropy);close(s.internalEnergy,s.enthalpy-p*s.specificVolume);assert.ok(s.kappaT>=s.kappaS);}
});
test('MeltSub primary anchors, triple distinction and inverse branches',()=>{
 close(melt(260).pressure,138268000,1e-6);close(sub(230).pressure,8.94735,4e-7);
 close(melt(251.165).pressure,208566000,3e-6);assert.equal(melt(273.16).pressure,ICE_TRIPLE_P);assert.equal(sub(273.16).pressure,ICE_TRIPLE_P);assert.notEqual(ICE_TRIPLE_P,ICE_NUMERICAL_TRIPLE_P);
 close(sub(273.16).relativePressureUncertainty,1.1e-5);assert.ok(sub(50).relativePressureUncertainty>.05);
 for(let i=0;i<=100;i++)for(const k of ['melting','sublimation']){const T=(k==='melting'?251.165:50)+(273.16-(k==='melting'?251.165:50))*i/100,curve=k==='melting'?melt:sub,a=curve(T),r=inverse(a.pressure,k);close(r.state.T,T,0,2e-12);assert.ok(r.state.T>=r.bracket[0]&&r.state.T<=r.bracket[1]);if(i>0&&i<100)close((curve(T+1e-4).pressure-curve(T-1e-4).pressure)/2e-4,a.dpdt,2e-7);}
});
test('bounded reference classifier and unchanged inherited fluid domain',()=>{
 assert.equal(phase(273.16,611.657).phase,'triple-reference-band');assert.equal(phase(260,1e5).phase,'ice-Ih');assert.equal(phase(230,1).phase,'vapour');assert.equal(phase(270,5e7).phase,'liquid');assert.equal(phase(300,1e5).phase,'liquid');assert.equal(phase(300,100).phase,'vapour');
 assert.equal(phase(50,1e-40).phase,'vapour');assert.equal(phase(50,sub(50).pressure*1.03).phase,'ice-vapour-reference-band');assert.equal(phase(250,0).phase,'unknown-outside-reference');assert.equal(phase(250,2e8).phase,'unknown-outside-reference');assert.equal(phase(49,1e5).phase,'unknown-outside-reference');
 assert.throws(()=>iapws95WaterState(270,1000,'liquid'));assert.throws(()=>iapws95DensityAtPressure(270,1e5,'liquid'));assert.throws(()=>iapws95IceBoundaryDensity(265,1e8,'liquid'));assert.throws(()=>iapws95IceBoundaryDensity(250,2,'vapour'));assert.throws(()=>iceIhState(99,1e5));assert.throws(()=>iceIhState(273.17,1e5));
});
test('actual numerical ice-fluid equality, distinct from correlations, and three-phase comparison',()=>{
 for(const k of ['melting','sublimation'])for(const T of k==='melting'?[266,270,273,273.152519,273.159999,273.16]:[230,250,260,273.15,273.16]){
  const a=iceIhGibbsCoexistence(T,k);assert.ok(a.pressure>=a.bracket[0]&&a.pressure<=a.bracket[1]);assert.ok(Math.abs(a.deltaG)<=1e-5);assert.ok(Math.abs(a.fluidPressureResidual)<=Math.max(3e-5,2e-11*a.pressure));close(a.latentEnthalpy,T*a.latentEntropy,1e-9);close(a.dpdt,a.latentEnthalpy/(T*a.deltaV),1e-9);assert.ok(k==='melting'?a.dpdt<0:a.dpdt>0);close(a.pressure,a.referencePressure,.002);assert.notEqual(a.pressure,a.referencePressure);
 }
 const t=iceIhTripleComparison();close(t.pressure,ICE_NUMERICAL_TRIPLE_P,1e-8);assert.ok(Math.abs(t.liquidMinusIce)<1e-6&&Math.abs(t.vapourMinusIce)<1e-6&&Math.abs(t.liquidMinusVapour)<1e-6);
 close(iceIhGibbsCoexistence(273.152519,'melting').pressure,101325,6e-5);
});
