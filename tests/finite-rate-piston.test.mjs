import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {finiteRatePistonStep,finiteRatePistonTrace} from '../js/finite-rate-piston.js';
import {state,process,entropyChange,R} from '../js/thermo.js';
function config(v){const[n,T,V,dim,endVolume,duration,conductance,ambientTemperature]=v;return {initial:{n,T,V,dim},endVolume,duration,conductance,ambientTemperature}}
const near=(a,b,name='',tol=3e-9)=>assert.ok(a!==null&&Number.isFinite(a)&&Math.abs(a-b)<=Math.max(Math.abs(b)*tol, b===0?1e-12:1e-300),name+' '+a+' vs '+b);
test('115 independent 100-digit finite-rate state and trace fixtures',()=>{
 const lines=readFileSync(new URL('../oracle/finite-rate-piston-fixtures.txt',import.meta.url),'utf8').trim().split('\n');assert.equal(lines.length,115);
 let unresolved=0;
 for(const line of lines){const[k,name,c,f,b]=line.split('|'),p=config(c.split(',').map(Number)),frac=Number(f),r=k==='S'?finiteRatePistonStep(p):finiteRatePistonTrace(p,9).points[frac*8],expected=b.split(',').map(Number);
  const v=[r.state.T,r.state.V,r.state.P,r.state.U,r.temperatureChange,r.meanTemperature,r.Q,r.W,r.dU,r.dSgas,r.dSbath,r.dStotal,r.heatRate,r.workRate,r.volumeRate];
  for(const[i,a]of v.entries()){
   if(a===null){unresolved++;assert.ok([4,6,8,9,10,11,12].includes(i),name+' unexpected null');const scale=[9,10,11].includes(i)?p.initial.n*R:Math.max(r.state.U,p.conductance*p.ambientTemperature);assert.ok(Math.abs(expected[i])<=1e-7*Math.max(1,scale),name+' null '+i+' '+expected[i]);}
   else near(a,expected[i],name+' field '+i,[9,10,11].includes(i)?1e-6:3e-9);
  }
  if(r.firstLawResidual!==null)assert.ok(Math.abs(r.firstLawResidual)<=128*Number.EPSILON*Math.max(Math.abs(r.dU),Math.abs(r.W),Math.abs(r.Q),1e-300),name+' first law');
  assert.ok(r.dStotal===null||r.dStotal>=0,name+' entropy');
 }
 assert.ok(unresolved>0,'explicit unresolved cancellation cases exercised');
});
test('native insulated limits, relaxation and slow conductive limit',()=>{
 for(const dim of [2,3]){const s=state(2,400,5,dim,'ideal');for(const V of [3,8]){const r=finiteRatePistonStep({initial:s,endVolume:V,duration:1,conductance:0}),old=process(s,'adiabatic',V);near(r.state.T,old.T);near(r.W,old.W);near(r.dU,old.dU);assert.equal(r.Q,0);assert.equal(r.dStotal,0);near(r.effectivePolytropicExponent,1+2/dim);const reverse=finiteRatePistonStep({initial:r.state,endVolume:s.V,duration:1,conductance:0});near(reverse.state.T,s.T);near(reverse.W,-r.W);}
  const r=finiteRatePistonStep({initial:s,endVolume:s.V,duration:2,conductance:4,ambientTemperature:200});const C=dim/2*s.n*R;near(r.state.T,200+(s.T-200)*Math.exp(-8/C));assert.equal(r.W,0);assert.equal(r.Q,r.dU);near(r.dSgas,entropyChange(s,r.state));assert.ok(r.dStotal>0);near(r.diagnostics.thermalTime,C/4);
  const slow=finiteRatePistonStep({initial:s,endVolume:8,duration:1e5,conductance:1e6,ambientTemperature:s.T});near(slow.state.T,s.T,'slow',1e-8);const iso=process(s,'isothermal',8);near(slow.W,iso.W,'work');near(slow.Q,iso.Q,'heat');
 }
});
test('actual time samples and finite-rate reversal, acoustic warning',()=>{
 const p={initial:{n:1,T:300,V:1},endVolume:2,duration:10,conductance:3,ambientTemperature:330,geometry:{area:.01,molarMass:.028}},r=finiteRatePistonTrace(p,101);assert.equal(r.points.length,101);assert.equal(r.points[0].time,0);assert.equal(r.points[0].Q,0);assert.equal(r.points[100].time,10);assert.equal(r.points[100].state.V,2);assert.equal(r.diagnostics.regime,'acoustic-estimate-only');for(let i=1;i<r.points.length;i++){assert.ok(r.points[i].state.V>r.points[i-1].state.V);assert.ok(r.points[i].dStotal===null||r.points[i].dStotal>=0);}
 const reverse=finiteRatePistonStep({...p,initial:r.end.state,endVolume:1});assert.ok(reverse.W<0);assert.ok(r.end.W>0);assert.notEqual(reverse.state.T,p.initial.T);assert.ok(reverse.dStotal>0);const rapid=finiteRatePistonStep({...p,duration:1e-6,conductance:0});assert.equal(rapid.diagnostics.regime,'rapid-compression-warning');assert.ok(rapid.diagnostics.acoustic.machUpper>.1);
});
test('extreme removable limits and explicit invalid state domains',()=>{
 const p={initial:{n:1,T:300,V:2,dim:3},endVolume:1,duration:1,conductance:R*Math.log(2),ambientTemperature:300};const r=finiteRatePistonStep(p);assert.ok(Math.abs(r.relaxationExponent)<1e-14);near(r.state.T,300+300*r.thermalNumber);
 for(const [V,endVolume,sg,st] of [[1,2,2.7539807995364416e-11,7.351885077198675e-12],[2,1,-1.9654955603442386e-11,7.038819515872164e-12]]){const nearAdiabat=finiteRatePistonStep({initial:{n:1,T:300,V},endVolume,duration:1,conductance:1e-10,ambientTemperature:301});near(nearAdiabat.dSgas,sg,'near-adiabatic gas entropy',1e-12);near(nearAdiabat.dStotal,st,'near-adiabatic combined entropy',1e-12);}
 const tinyEntropy=finiteRatePistonStep({initial:{n:1,T:300,V:1},endVolume:Math.exp(1.5e-9),duration:1,conductance:1.5*R*1e-9,ambientTemperature:300});near(tinyEntropy.dStotal,4.157230756876879e-27,'tiny positive entropy',1e-8);assert.equal(tinyEntropy.entropyMethod,'positive-gauss16-32');
 const tail=finiteRatePistonStep({initial:{n:1,T:300,V:1},endVolume:1,duration:.000009353770445422395,conductance:1e9,ambientTemperature:600});assert.ok(tail.heatRate>5.69e-315&&tail.heatRate<5.71e-315);
 const high=finiteRatePistonStep({initial:{n:1e-6,T:300,V:1},endVolume:2,duration:1e9,conductance:1e9,ambientTemperature:300});assert.equal(high.state.T,300);assert.ok(high.heatRate>0);near(high.heatRate,high.workRate);assert.ok(high.dU<0);assert.ok(high.Q>0);assert.equal(high.dStotal,null);
 for(const q of [{...p,duration:0},{...p,conductance:-1},{...p,ambientTemperature:NaN},{...p,endVolume:0},{...p,initial:{n:1,T:300,V:1,dim:4}},{...p,geometry:{area:0,molarMass:.02}},{...p,initial:{n:1,T:10000,V:1},endVolume:1e-6,conductance:0}])assert.throws(()=>finiteRatePistonStep(q));assert.throws(()=>finiteRatePistonTrace(p,1));assert.throws(()=>finiteRatePistonTrace(p,1025));
});
