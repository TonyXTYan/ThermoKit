import test from 'node:test';import assert from 'node:assert/strict';
import {virtualBirdThermalNode as thermal,virtualBirdReversibleDrive as drive,virtualBirdPressureReference as pressure,virtualBirdDefaults as defaults,virtualBirdInitial as init,virtualBirdStep as step,virtualBirdTrace as trace} from '../js/virtual-drinking-bird.js';
const close=(a,b,t=1e-10,abs=1e-13)=>assert.ok(Math.abs(a-b)<=Math.max(abs,t*Math.abs(b)),`${a} != ${b}`);
test('analytic thermal exchange and constrained sensible entropy generation',()=>{
 const a=thermal({temperature:1.7,ambient:1,capacity:2,conductance:.8,sink:.3,time:.4});
 const z=.8*.4/2,eq=1-.3/.8,t=eq+(1.7-eq)*Math.exp(-z);close(a.temperature,t);close(a.ambientHeat,2*(t-1.7)+.12);close(a.evaporationOut,.12);assert.ok(a.sensibleEntropyProduction>0);
 const b=thermal({temperature:1,ambient:1,capacity:1,conductance:0,sink:.2,time:.5});close(b.temperature,.9);assert.equal(b.ambientHeat,0);assert.equal(b.sensibleEntropyProduction,0);
 const zero=thermal({temperature:1,ambient:1,capacity:1,conductance:5,sink:0,time:1});assert.equal(zero.temperature,1);assert.equal(zero.ambientHeat,0);assert.equal(zero.sensibleEntropyProduction,0);
});
test('exact finite reversible entropy transfer funds actual stored energy',()=>{
 const x={head:.8,body:1.2,headCapacity:1.5,bodyCapacity:2,rate:3,pressureSensitivity:2,time:.3};
 const a=drive(x);const expected=1.5*2/3.5*Math.log(1.2/.8)*(-Math.expm1(-3*.3*.8));
 close(a.entropyTransfer,expected);close(a.head,.8*Math.exp(expected/1.5));close(a.body,1.2*Math.exp(-expected/2));close(a.workStored,1.5*(.8-a.head)+2*(1.2-a.body));assert.ok(a.workStored>0);close(a.entropyResidual,0);
 const b=drive({...x,head:1,body:1});assert.equal(b.workStored,0);assert.equal(b.head,1);assert.equal(pressure(1,1,2).pressureDifference,0);assert.ok(pressure(1,1.1,2).pressureDifference>0);
 const tiny=drive({...x,head:1,body:1+2**(-40)});assert.equal(tiny.workStored,0);assert.equal(tiny.status,'under-resolved-drive');
});
test('finite wet inventory exhaustion splits exact thermal step and no-drive case',()=>{
 const c={...defaults,evaporationRate:.5,latentCost:1,relativeHumidity:0,driveRate:0};
 const s=init(c,{wet:.02});const a=step(c,s,.1);assert.equal(a.state.wet,0);close(a.ledger.evaporated,.02);close(a.ledger.evaporationOut,.02);const wet=thermal({temperature:1,ambient:1,capacity:1,conductance:.8,sink:.5,time:.04});const dry=thermal({temperature:wet.temperature,ambient:1,capacity:1,conductance:.8,sink:0,time:.06});close(a.state.head,dry.temperature);close(a.ledger.energyResidual,0);
 for(const k of [{...defaults,relativeHumidity:1},{...defaults,evaporationRate:0}]){const z=trace(k,init(k),{step:.1,steps:100});assert.equal(z.events.length,0);assert.equal(z.totals.evaporationOut,0);assert.equal(z.final.head,1);assert.equal(z.final.body,1);}
 const dryTrace=trace(defaults,init(defaults,{wet:0}),{step:.1,steps:100});assert.equal(dryTrace.events.length,0);assert.equal(dryTrace.totals.workOut,0);
 const tiny={...defaults,evaporationRate:1e-20};const q=step(tiny,init(tiny),.1);assert.equal(q.ledger.evaporationOut,0);assert.equal(q.state.wet,10);assert.ok(q.ledger.inventoryUnderResolved);
});
test('accounted hybrid events are deterministic, preserve wet inventory, no free reset',()=>{
 const c=defaults,s=init(c,{wet:.5}),p={step:.05,steps:800},a=trace(c,s,p),b=trace(c,s,p);
 assert.deepEqual(a,b);assert.equal(a.final.wet,0);assert.ok(a.events.length>2);
 let prior=s.wet;for(const f of a.frames){assert.ok(f.wet>=0&&f.wet<=prior);prior=f.wet;}
 for(const e of a.events){assert.ok(e.time>=e.bracket[0]&&e.time<=e.bracket[1]);if(e.kind==='tip'){close(e.released,e.workOut+e.dampingOut);assert.ok(e.released>=c.tipEnergy);assert.ok(e.thresholdOvershoot>=0);}else{assert.equal(e.released,0);assert.equal(e.workOut,0);assert.equal(e.dampingOut,0);}}
 for(let j=1;j<a.events.length;j++)assert.notEqual(a.events[j-1].kind,a.events[j].kind);
 close(a.totals.inventoryResidual,0);close(a.totals.energyResidual,0,1e-9,1e-10);
 assert.ok(a.totals.sensibleEntropyProduction>=0&&a.totals.dampingEntropyProduction>=0);
 const s0=init(c,{wet:0,head:.8,body:1.2});const a0=trace(c,s0,{step:.05,steps:1000});assert.equal(a0.totals.evaporationOut,0);assert.ok(a0.totals.workOut+a0.totals.dampingOut<.2);assert.ok(a0.events.filter(e=>e.kind==='tip').length<20);
});
test('step refinement of threshold demonstration, no continuum period claim',()=>{
 let times=[];for(const h of [.1,.05,.025,.0125]){let a=trace(defaults,init(defaults,{wet:1}),{step:h,steps:Math.round(4/h)});times.push(a.events.find(e=>e.kind==='tip').time);}
 assert.ok(Math.abs(times[3]-times[2])<.06);assert.ok(Math.abs(times[2]-times[1])<.1);
 assert.throws(()=>step(defaults,init(defaults),.21));assert.throws(()=>step(defaults,{...init(defaults),wet:-1},.1));assert.throws(()=>step(defaults,{...init(defaults),lift:1},.1));
});
test('stiff sensible entropy and exact stored near-equilibrium heat rate, nullable cancelling ambient heat',()=>{
 for(const T of [.25,.5,2]){const x=thermal({temperature:T,ambient:1,capacity:.1,conductance:10,sink:0,time:1});const e=.1*Math.log(1/T)-.1*(1-T);close(x.sensibleEntropyProduction,e,1e-8,0);}
 const a=thermal({temperature:.9,ambient:1,capacity:1,conductance:1,sink:.1,time:1});close(a.temperatureChange,-1.75448699687596e-17,1e-12,0);
 const b=thermal({temperature:.6359337415592987,ambient:1.1964915324933827,capacity:8.45754946009256,conductance:2.4076283178028838e-11,sink:1.3496148112179292e-11,time:5.706101079578526e-7});close(b.temperatureChange,-1.58430e-37,5e-6,0);
 const q=thermal({temperature:1.1,ambient:1,capacity:1,conductance:1,sink:.17182818284590465,time:1});assert.equal(q.authoritativeAmbientHeat,null);assert.equal(q.ambientHeatResolved,false);
});
import {readFileSync} from 'node:fs';
test('270 independent 100-digit thermal/entropy/drive references incl tuned steady cases',()=>{
 for(const line of readFileSync(new URL('../oracle/virtual-bird-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [tag,ins,outs]=line.split('|'),x=ins.split(',').map(Number),y=outs.split(',').map(Number);
  if(tag==='T'){
   const [temperature,ambient,capacity,conductance,sink,time]=x,a=thermal({temperature,ambient,capacity,conductance,sink,time});
   close(a.temperature,y[0],1e-12,0);close(a.temperatureChange,y[1],1e-9,1e-90);
   if(a.ambientHeatResolved)close(a.ambientHeat,y[2],1e-7,1e-90);
   close(a.evaporationOut,y[3],1e-12,0);close(a.sensibleEntropyProduction,y[4],1e-8,1e-90);
  }else if(tag==='H'){
   const [ambient,relativeHumidity,headCapacity,bodyCapacity,headConductance,bodyConductance,evaporationRate,latentCost,driveRate,pressureSensitivity,tipEnergy,dwell,damping,head,body,wet,dt,n]=x;
   const c={ambient,relativeHumidity,headCapacity,bodyCapacity,headConductance,bodyConductance,evaporationRate,latentCost,driveRate,pressureSensitivity,tipEnergy,dwell,damping},a=trace(c,init(c,{head,body,wet}),{step:dt,steps:n}),f=a.final,l=a.totals,tips=a.events.filter(e=>e.kind==='tip');
   [f.head,f.body,f.wet,f.lift,f.time,f.dwellRemaining,l.ambientHeatHead,l.ambientHeatBody,l.evaporationOut,l.evaporated,l.workOut,l.dampingOut].forEach((v,i)=>close(v,y[i],i===6||i===7?5e-4:2e-5,1e-9));
   assert.equal(tips.length,y[12]);assert.equal(a.events.filter(e=>e.kind==='reset').length,y[13]);
   y.slice(14).forEach((v,i)=>close(tips[i].time,v,0,1e-8));
  }else{
   const [head,body,headCapacity,bodyCapacity,rate,pressureSensitivity,time]=x,a=drive({head,body,headCapacity,bodyCapacity,rate,pressureSensitivity,time});
   close(a.analyticWork,y[2],1e-9,1e-90);
   if(a.status==='resolved-drive'){close(a.head,y[0],1e-12,0);close(a.body,y[1],1e-12,0);close(a.workStored,y[2],1.1e-7,1e-90);close(a.entropyTransfer,y[3],1e-10,1e-90);}else{assert.equal(a.workStored,0);}
  }
 }
});

test('wet/dry bath cancellation propagates to step and trace flags',()=>{
 const c={...defaults,ambient:1,headCapacity:1,bodyCapacity:1,headConductance:1,bodyConductance:0,evaporationRate:1,relativeHumidity:0,latentCost:1,driveRate:0};
 const s=init(c,{head:1.06,body:1,wet:.1}),dt=.12157402024413859,a=step(c,s,dt),b=trace(c,s,{step:dt,steps:1});
 assert.ok(a.ledger.ambientHeadUnresolved);assert.ok(b.totals.ambientHeadUnresolved);assert.equal(a.ledger.authoritativeAmbientHeatHead,null);assert.equal(b.totals.authoritativeAmbientHeatHead,null);assert.equal(b.totals.partialEntropyProduction,b.totals.sensibleEntropyProduction+b.totals.dampingEntropyProduction);
});
