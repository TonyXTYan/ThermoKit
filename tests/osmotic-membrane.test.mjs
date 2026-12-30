import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OSMOTIC_R,diluteOsmoticPressure,osmoticState,osmoticEquilibrium,osmoticFreeEnergyChange,advanceOsmosis} from '../js/osmotic-membrane.js';
const keys=['leftVolume','rightVolume','leftSolute','rightSolute','leftVanTHoff','rightVanTHoff','temperature','leftArea','rightArea','density','gravity','leftExternalPressure','rightExternalPressure','permeability','solventMolarVolume'];
const stateKeys=['leftVolume','rightVolume','leftSolute','rightSolute','leftOsmolarity','rightOsmolarity','leftHeight','rightHeight','leftPressure','rightPressure','leftOsmoticPressure','rightOsmoticPressure','pressureDifference','osmoticDifference','rawDrivingPressure','deltaSolventChemicalPotential','volumeFlux'];
const near=(a,b,label='',tol=3e-10)=>assert.ok(a!==null&&Number.isFinite(a)&&Math.abs(a-b)<=Math.max(2e-12,Math.abs(b)*tol),label+' '+a+' vs '+b);
const cfg=(extra={})=>({leftVolume:1,rightVolume:1,...extra});
test('97 independent 100-digit state, equilibrium and implicit reference fixtures',()=>{
 const lines=readFileSync(new URL('../oracle/osmotic-membrane-fixtures.txt',import.meta.url),'utf8').trim().split('\n');assert.equal(lines.length,97);
 for(const line of lines){const[k,name,c,a,b]=line.split('|'),p=Object.fromEntries(c.split(',').map((x,i)=>[keys[i],Number(x)])),v=a.split(',').map(Number),expected=b.split(',').map(Number);
  if(k==='S'){const s=osmoticState(p,v[0]);for(const [i,key] of stateKeys.entries())near(s[key],expected[i],name+' '+key);near(s.leftVolume+s.rightVolume,p.leftVolume+p.rightVolume,name+' volume');assert.equal(s.leftSolute,p.leftSolute);assert.equal(s.rightSolute,p.rightSolute)}
  else if(k==='E'){const e=osmoticEquilibrium(p);assert.ok(['balanced-stored','balance-tolerance','bracket-resolution'].includes(e.status),name+' '+e.status);near(e.transfer,expected[0],name);assert.ok(e.bracket[0]<=e.transfer&&e.transfer<=e.bracket[1]);}
  else{const s=advanceOsmosis(p,v[0],v[1]);assert.equal(s.status,'advanced',name+' '+s.status);near(s.transfer,expected[0],name);near(s.volumeChange,expected[1],name);near(s.state.rawDrivingPressure,expected[2],name);near(s.freeEnergyChange,expected[3],name);assert.ok(s.freeEnergyChange<=0);near(s.freeEnergyChange,osmoticFreeEnergyChange(p,v[0],s.transfer));}
 }
});
test('exact analytic dilute and hydrostatic balance, reversal and zero transport',()=>{
 near(diluteOsmoticPressure({concentration:.01,temperature:300,vanTHoff:2}),OSMOTIC_R*300*.02);
 const p=cfg({leftSolute:.01,rightSolute:.02,gravity:0}),e=osmoticEquilibrium(p);near(e.transfer,1/3);
 assert.equal(osmoticState(p).direction,'left-to-right');assert.equal(osmoticState({...p,rightExternalPressure:200}).direction,'right-to-left');
 assert.equal(osmoticState(cfg({leftSolute:.01,rightSolute:.01})).direction,'balanced-stored');
 const q=cfg({gravity:0,leftSolute:0,rightSolute:0});assert.equal(osmoticEquilibrium(q).status,'neutral');assert.equal(advanceOsmosis(q,0,1).status,'balanced-stored');
 assert.equal(advanceOsmosis({...p,permeability:0},0,1).status,'no-transport');assert.equal(advanceOsmosis(p,0,0).elapsed,0);
 const hydro=cfg({leftVolume:2,rightVolume:1,leftArea:.01,rightArea:.02});near(osmoticEquilibrium(hydro).transfer,1);
 const nearBalance=cfg({leftSolute:0,rightSolute:.01,gravity:0,leftExternalPressure:100,rightExternalPressure:100+OSMOTIC_R*298.15*.01});assert.equal(osmoticState(nearBalance).drivingPressure,null);assert.equal(advanceOsmosis(nearBalance,0,1).status,'balance-unresolved');
});
test('deterministic first-order transport, positivity, conservation and monotone energy',()=>{
 const p=cfg({leftVolume:2,rightVolume:1,leftArea:.001,rightArea:.001,permeability:.1}),qStar=.5,slope=p.leftArea?2*1000*9.80665/(1e6*p.leftArea):0,t=1,exact=qStar*(1-Math.exp(-p.permeability*slope*t)),errors=[];
 for(const n of [10,20,40,80]){let q=0;for(let i=0;i<n;i++){const s=advanceOsmosis(p,q,t/n);assert.equal(s.status,'advanced');assert.ok(s.transfer>q&&s.transfer<qStar);assert.ok(s.freeEnergyChange===null||s.freeEnergyChange<=0);near(s.state.leftVolume+s.state.rightVolume,3);q=s.transfer;}errors.push(Math.abs(q-exact));}
 for(let i=1;i<errors.length;i++)assert.ok(errors[i-1]/errors[i]>1.8&&errors[i-1]/errors[i]<2.1);
 const osm=cfg({gravity:0,rightSolute:.005,permeability:.01}),dt=.1;let q=0;const K=osm.permeability*OSMOTIC_R*298.15*osm.rightSolute;
 for(let i=0;i<20;i++){const s=advanceOsmosis(osm,q,dt);assert.equal(s.status,'advanced');const r=1+q,dq=2*dt*K/(r+Math.sqrt(r*r+4*dt*K));near(s.transfer,q+dq);q=s.transfer;}
});
test('domain limits and fail closed on rejected steps',()=>{
 for(const p of [cfg({leftVolume:0}),cfg({temperature:Infinity}),cfg({leftSolute:2}),cfg({leftArea:0}),cfg({rightVanTHoff:.5}),cfg({leftSolute:Number.MIN_VALUE}),cfg({permeability:-1})])assert.throws(()=>osmoticState(p));
 assert.throws(()=>osmoticState(cfg(),Infinity));assert.throws(()=>advanceOsmosis(cfg(),0,-1));assert.throws(()=>diluteOsmoticPressure({temperature:300,concentration:.6,vanTHoff:2}));
 const p=cfg({gravity:0,rightSolute:.01,permeability:100});const e=osmoticEquilibrium(p);assert.equal(e.status,'upper-domain-limit');assert.ok(e.state.leftVolume>=1e-6);const rejected=advanceOsmosis(p,0,1e6);assert.equal(rejected.status,'domain-limit');assert.equal(rejected.elapsed,0);assert.equal(rejected.transfer,0);
 const tiny=advanceOsmosis(cfg({rightSolute:.001,gravity:0}),.25,1e-30);assert.equal(tiny.status,'step-unresolved');assert.equal(tiny.elapsed,0);
});

test('tiny exact solvent transfers preserve free energy direction and scale',()=>{const p=cfg({leftSolute:.01,rightSolute:.02,gravity:0});for(const q of [1e-16,1e-20,-1e-16,-1e-20]){const v=osmoticFreeEnergyChange(p,0,q),ref=-OSMOTIC_R*298.15*.01*q;assert.ok(Math.abs((v-ref)/ref)<1e-12);assert.equal(Math.sign(v),-Math.sign(q));}const h=cfg({leftSolute:0,rightSolute:0});assert.ok(osmoticFreeEnergyChange(h,0,1e-20)>0);const b=cfg({leftSolute:.01,rightSolute:.01,gravity:0});assert.equal(osmoticFreeEnergyChange(b,0,1e-20),null);});

test('full mantissa proportional concentrations exactly cancel',()=>{const p={leftVolume:1.0804043064920936,rightVolume:3.241212919476281,leftSolute:.006701088715932335,rightSolute:.020103266147797005,leftVanTHoff:1.7684479591164042,rightVanTHoff:1.7684479591164042,gravity:0};assert.equal(osmoticState(p).rawDrivingPressure,0);assert.equal(osmoticState(p).direction,'balanced-stored');assert.equal(advanceOsmosis(p,0,1).status,'balanced-stored');assert.throws(()=>diluteOsmoticPressure({concentration:.1,temperature:300,vanTHoff:10}));});
