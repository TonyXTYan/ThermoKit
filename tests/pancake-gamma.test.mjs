import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {pancakeGammaGeometry,pancakeGammaIsothermalState,pancakeGammaIsothermalCycle,pancakeGammaFiniteCycle,defaultPancakeGeometry} from '../js/pancake-gamma.js';
import {gammaSlider,gammaStirling,gammaTwoZonePressure,linkage} from '../js/gamma.js';
const keys=['chamberRadius','displacerRadius','displacerThickness','hotClearance','coldClearance','displacerCrank','displacerRod','powerRadius','powerCrank','powerRod','powerClearance','ductVolume'];
const fields=['power','displacer','hotGap','coldGap','powerGap','hotVolume','coldChamberVolume','powerVolume','annularVolume','ductVolume','totalVolume','coldVolume','dHotVolume','dColdVolume','dTotalVolume','hotContactFraction','coldContactFraction','P','T','hotMoles','coldMoles','dHotMoles','workPerRadian','hotExpansionPerRadian'];
const cfg=v=>({geometry:Object.fromEntries(keys.map((k,i)=>[k,v[i]])),lead:v[12],hot:v[13],cold:v[14],n:v[15]});
const controls=v=>({rpm:v[0],hotConductance:v[1],coldConductance:v[2],leakConductance:v[3],insulatedInitialTemperature:v[4]});
const near=(a,b,n='',tol=5e-9)=>assert.ok(a!==null&&Number.isFinite(a)&&Math.abs(a-b)<=Math.max(Math.abs(b)*tol,Math.abs(b)<1e-60?1e-12:1e-16),n+' '+a+' vs '+b);
test('87 independent, 75-digit geometry/isothermal/frozen panels and continuous ODE fixtures',()=>{
 const lines=readFileSync(new URL('../oracle/pancake-gamma-fixtures.txt',import.meta.url),'utf8').trim().split('\n');assert.equal(lines.length,87);
 for(const l of lines){const[k,n,p0,c0,b0]=l.split('|'),p=cfg(p0.split(',').map(Number)),c=c0.split(',').map(Number),b=b0.split(',').map(Number);
  if(k==='S'){const s=pancakeGammaIsothermalState({...p,angle:c[0]});fields.forEach((key,i)=>near(s[key],b[i],n+' '+key));near(s.hotMoles+s.coldMoles,p.n,n+' charge');near(s.hotVolume+s.coldVolume,s.totalVolume,n+' volume');near(s.dHotVolume+s.dColdVolume,s.dTotalVolume,n+' volume derivative')}
  else if(k==='I'){const r=pancakeGammaIsothermalCycle(p,c[0]);[r.W,r.Qh,r.Qc,r.carnot].forEach((a,i)=>near(a,b[i],n+' cycle '+i));assert.equal(r.convergence,'resolved');}
  else if(k==='F'){const r=pancakeGammaFiniteCycle({...p,...controls(c)},c[5]);assert.equal(r.closure,true,n+' closure');[r.initialT,r.finalT,r.minTemperature,r.maxTemperature,r.work,r.gasQh,r.gasQc,r.Qh,r.Qc,r.gasEntropy,r.entropyProduction,r.directLeakHeat].forEach((a,i)=>near(a,b[i],n+' finite '+i,2e-8));assert.ok(r.entropyProduction>=0);near(r.rawWork,r.work,n+' raw work',2e-7);assert.ok(Math.abs(r.energyResidual)<1e-10*Math.max(r.grossEnergy,1e-30));}
  else{const s={...p,...controls(c)},a=pancakeGammaFiniteCycle(s,64),d=pancakeGammaFiniteCycle(s,128),e=pancakeGammaFiniteCycle(s,256);const errors=[a,d,e].map(r=>Math.abs(r.work-b[2]));assert.ok(errors[0]/errors[1]>3.5&&errors[0]/errors[1]<4.5,n+' convergence 1 '+errors);assert.ok(errors[1]/errors[2]>3.5&&errors[1]/errors[2]<4.5,n+' convergence 2 '+errors);near(e.initialT,b[0],n+' continuous initial',1e-5);}
 }
});
test('geometry roles, native helper equivalence and annular bypass',()=>{
 const g=defaultPancakeGeometry;const a=pancakeGammaGeometry({geometry:g,angle:90,lead:90}),b=pancakeGammaGeometry({geometry:g,angle:90,lead:-90});near(a.totalVolume,b.totalVolume);assert.ok(a.hotVolume>b.hotVolume);assert.ok(a.annularVolume>0);near(a.hotVolume+a.coldVolume,a.totalVolume);near(a.dHotVolume+a.dColdVolume,a.dTotalVolume);
 const x=pancakeGammaGeometry({angle:0}),y=pancakeGammaGeometry({angle:360});near(x.totalVolume,y.totalVolume);near(x.hotVolume,y.hotVolume);
 let native=gammaStirling();for(const angle of [0,45,90,135,180,225,270,315,360]){const a=angle*Math.PI/180,point=native.at(angle/90);near(gammaSlider(a,linkage.powerRod)[0],point.power,'native travel');near(gammaTwoZonePressure(.287,point.vHot,point.vCold,900,300),point.P,'native pressure')}
});
test('physical output limits, leakage and phase reversal; no passive equal-temperature output',()=>{
 const ideal=pancakeGammaIsothermalCycle(),reverse=pancakeGammaIsothermalCycle({lead:-90});assert.ok(ideal.W>0);near(ideal.W,-reverse.W);assert.equal(ideal.efficiency,ideal.carnot);assert.equal(pancakeGammaIsothermalCycle({hot:300,cold:300}).W,0);assert.equal(pancakeGammaIsothermalCycle({lead:0}).W,0);
 const a=pancakeGammaFiniteCycle(),b=pancakeGammaFiniteCycle({leakConductance:.1}),r=pancakeGammaFiniteCycle({hot:300,cold:300}),one=pancakeGammaFiniteCycle({hotConductance:0}),none=pancakeGammaFiniteCycle({hotConductance:0,coldConductance:0});
 near(a.work,b.work);assert.ok(b.Qh>a.Qh&&b.entropyProduction>a.entropyProduction&&b.efficiency<a.efficiency);assert.ok(r.work<=0&&r.entropyProduction>=0);assert.ok(one.work<=0);assert.equal(none.work,0);assert.equal(none.entropyProduction,0);assert.equal(a.mechanicalDynamics,'prescribed-crank-only');
 for(const s of a.points){assert.ok(s.T>0&&s.totalVolume>0);near(s.hotMoles+s.coldMoles,.001);assert.ok(s.entropyProduction===null||s.entropyProduction>=0)}
 assert.equal(a.points[0].time,0);near(a.points.at(-1).time,a.period);near(a.points.at(-1).T,a.initialT);assert.ok(a.efficiency===null||a.efficiency<=a.carnot);
});
test('invalid geometry, temperature, panel and stiffness limits fail closed',()=>{
 for(const s of [{geometry:{displacerRadius:.04}},{geometry:{displacerRod:.001}},{geometry:{powerCrank:0}},{lead:181},{hot:299,cold:300},{n:0}])assert.throws(()=>pancakeGammaIsothermalCycle(s));assert.throws(()=>pancakeGammaGeometry({angle:-1}));assert.throws(()=>pancakeGammaFiniteCycle({},63));assert.throws(()=>pancakeGammaFiniteCycle({rpm:0}));assert.throws(()=>pancakeGammaFiniteCycle({hotConductance:-1}));assert.throws(()=>pancakeGammaFiniteCycle({hotConductance:1000,n:1e-6,rpm:1},64));
});
test('tiny stroke one-bath cycles never manufacture positive work or heat',()=>{
 const geometry={chamberRadius:.2,displacerRadius:.1999,displacerThickness:.003,hotClearance:.02,coldClearance:.02,displacerCrank:.001,displacerRod:.02,powerRadius:.0005,powerCrank:.00001,powerRod:.001,powerClearance:.03,ductVolume:.1};
 for(const p of [{hot:300,cold:300,hotConductance:.1,rpm:60},{hot:330,cold:300,hotConductance:1e-5,rpm:600}]){
  const r=pancakeGammaFiniteCycle({geometry,n:.001,coldConductance:0,...p},64);
  assert.equal(r.efficiency,null);assert.equal(r.gasQc,0);
  assert.equal(r.gasQh,r.work);assert.ok(r.work===null||r.work<=0);
  assert.equal(r.closure,false);assert.equal(r.convergence,'refine-or-unresolved');assert.equal(r.gasQh,null);
  assert.ok(r.rawGasQh>0); // deliberately diagnostic only
 }
});
