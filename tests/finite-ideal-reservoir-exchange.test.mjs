import test from 'node:test';import assert from 'node:assert/strict';
import {finiteIdealReservoirExchange as exchange} from '../js/finite-ideal-reservoir-exchange.js';
const near=(a,b,t=1e-12)=>assert.ok(Math.abs(a-b)<=t*Math.max(Math.abs(a),Math.abs(b),1e-300),`${a} != ${b}`);
const cfg={leftVolume:1,rightVolume:3,kT:2,duration:1,species:[{count:12,initialLeftProbability:.75,biasOverKT:0,rate:1},{count:5,initialLeftProbability:.2,biasOverKT:Math.log(3),rate:2}]};
test('conservative finite allocations, common-T exchange and unequal density equilibrium',()=>{
 const z=exchange(cfg);const [a,b]=z.species;near(a.equilibriumLeftProbability,.25);near(b.equilibriumLeftProbability,.5);near(a.equilibriumLeftDensity,a.equilibriumRightDensity);near(b.equilibriumLeftDensity,3*b.equilibriumRightDensity);assert.equal(a.direction,'left-to-right');assert.equal(b.direction,'right-to-left');near(a.final.meanLeft+a.final.meanRight,12);near(a.meanTransferLeft,12*(.25-.75)*(-Math.expm1(-1)));assert.ok(z.totalFreeEnergyDecrease>0);near(z.totalEntropyProductionOverKB,z.totalFreeEnergyDecrease/2);
 for(const s of z.species)for(const d of [s.initial,s.final,s.equilibrium]){near(d.pmf.reduce((a,b)=>a+b),1);near(d.pmf.reduce((a,b,i)=>a+i*b,0),d.meanLeft)}
});
test('exact balance, zero rate/time and one-sided pure endpoints',()=>{
 const c={...cfg,species:[{...cfg.species[0],initialLeftProbability:.25},{...cfg.species[1],count:0}]};const z=exchange(c);assert.equal(z.species[0].rawInitialLeftOffset,0);assert.equal(z.species[0].deltaMu,0);assert.equal(z.totalFreeEnergyDecrease,0);assert.equal(z.species[1].direction,'absent');
 const e=exchange({...cfg,duration:0,species:[{...cfg.species[0],initialLeftProbability:0},{...cfg.species[1],initialLeftProbability:1}]});assert.equal(e.species[0].affinityStatus,'one-sided-infinite');assert.equal(e.species[0].direction,'right-to-left');assert.equal(e.species[1].direction,'left-to-right');assert.equal(e.totalFreeEnergyDecrease,0);
});
test('exact unbiased adjacent probability, conservative biased cancellation and small-step nonnegative loss',()=>{
 const f={...cfg,species:[{...cfg.species[0],initialLeftProbability:.25+Number.EPSILON/4},{...cfg.species[1],initialLeftProbability:.5}]};
 const z=exchange(f);assert.ok(z.species[0].deltaMu>0);assert.ok(z.species[0].initialFreeEnergyGap>0);assert.equal(z.species[1].offsetResolved,false);assert.equal(z.species[1].deltaMu,null);
 const q=exchange({...cfg,duration:1e-12,species:cfg.species.map(s=>({...s,rate:1e-12}))});assert.ok(q.species[0].meanTransferLeft<0);assert.ok(q.species[0].freeEnergyDecrease>0);
 assert.throws(()=>exchange({...cfg,species:new Array(2)}));assert.throws(()=>exchange({...cfg,duration:1000}));assert.throws(()=>exchange({...cfg,species:[{...cfg.species[0],initialLeftProbability:1e-20},cfg.species[1]]}));
});

test('independent conditioning regressions, positive Bregman loss at tiny step',()=>{
 const a=exchange({leftVolume:3,rightVolume:1,kT:1,duration:1,species:[{count:1,initialLeftProbability:.44982254494180235,biasOverKT:-1.3,rate:1},{count:0,initialLeftProbability:0,biasOverKT:0,rate:0}]}).species[0];assert.equal(a.offsetResolved,false);assert.equal(a.freeEnergyDecrease,null);
 const b=exchange({leftVolume:126.27785355377627,rightVolume:.004224088624450059,kT:.00273110702383277,duration:1.0062170606070664e-10,species:[{count:50,initialLeftProbability:.999999999999,biasOverKT:0,rate:7.02104802792937e-5},{count:0,initialLeftProbability:0,biasOverKT:0,rate:0}]}).species[0];near(b.freeEnergyDecrease,5.590904647e-19,2e-9);
});

test('structurally stationary state returns exact identical allocation',()=>{
 const z=exchange({leftVolume:3,rightVolume:29,kT:1,duration:.5797688663005829,species:[{count:128,initialLeftProbability:.09375,biasOverKT:0,rate:1},{count:0,initialLeftProbability:0,biasOverKT:0,rate:0}]}).species[0];
 assert.equal(z.rawInitialLeftOffset,0);assert.equal(z.leftProbability,.09375);assert.equal(z.rightProbability,.90625);assert.deepEqual(z.final,z.initial);assert.equal(z.meanTransferLeft,0);assert.equal(z.instantaneousFluxLeft,0);
});
import {readFileSync} from 'node:fs';
test('96 independent 300-digit allocation and thermodynamic references',()=>{
 const parse=s=>s.split(',').map(Number);
 for(const row of readFileSync(new URL('../oracle/finite-ideal-reservoir-fixtures.txt',import.meta.url),'utf8').trim().split('\n')){
  const [c,N,values,P,Q]=row.split('|'),[L,R,T,t,p0,bias,rate]=parse(c),count=Number(N),v=parse(values);
  const a=exchange({leftVolume:L,rightVolume:R,kT:T,duration:t,species:[{count,initialLeftProbability:p0,biasOverKT:bias,rate},{count:0,initialLeftProbability:0,biasOverKT:0,rate:0}]}).species[0];
  const got=[a.equilibriumLeftProbability,a.equilibriumRightProbability,a.leftProbability,a.rightProbability,a.offsetResolved?a.rawInitialLeftOffset:null,a.offsetResolved?a.rawFinalLeftOffset:null,a.meanTransferLeft,a.instantaneousFluxLeft,a.deltaMu,a.initialFreeEnergyGap,a.finalFreeEnergyGap,a.freeEnergyDecrease,a.logSingleCombined,a.final.varianceLeft];
  got.forEach((x,i)=>{if(x!==null){if(i===12)assert.ok(Math.abs(x-v[i])<=2e-12*Math.max(1,Math.abs(v[i])));else near(x,v[i],2e-7)}});
  for(const [x,y] of [[a.final.pmf,parse(P)],[a.equilibrium.pmf,parse(Q)]])x.forEach((w,i)=>near(w,y[i],2e-10));
 }
});
test('biased near-equilibrium relative conditioning on both signs',()=>{
 for(const d of [-1e-11,1e-11]){const a=exchange({leftVolume:3,rightVolume:1,kT:1,duration:1,species:[{count:1,initialLeftProbability:.4498225449417468+d,biasOverKT:-1.3,rate:1},{count:0,initialLeftProbability:0,biasOverKT:0,rate:0}]}).species[0];assert.equal(a.offsetResolved,false);assert.equal(a.deltaMu,null);assert.equal(a.freeEnergyDecrease,null)}
});

test('unbiased absolute partition exact reference and stored signed log tails',()=>{
 for(const L of [.25,.25+Number.EPSILON/4,.25-Number.EPSILON/8]){
 const z=exchange({leftVolume:L,rightVolume:.75,kT:1,duration:1,species:[{count:1,initialLeftProbability:.5,biasOverKT:0,rate:1},{count:0,initialLeftProbability:0,biasOverKT:0,rate:0}]});
 assert.equal(z.partitionResolved,true);assert.equal(z.equilibriumLogZ,Math.log1p(L-.25));assert.equal(z.equilibriumFreeEnergy,L===.25?0:-Math.log1p(L-.25)); }
});
test('biased absolute and aggregate partition cancellation remain explicitly unresolved',()=>{
 const a={count:1,initialLeftProbability:.5,biasOverKT:Math.log(4/3),rate:1},b={count:0,initialLeftProbability:0,biasOverKT:2,rate:0};
 const z=exchange({leftVolume:.25,rightVolume:1,kT:1,duration:1,species:[a,b]});assert.equal(z.partitionResolved,false);assert.equal(z.equilibriumLogZ,null);assert.equal(z.equilibriumFreeEnergy,null);
 const g=exchange({leftVolume:.5,rightVolume:Math.SQRT2-.5,kT:1,duration:1,species:[{...a,count:2,biasOverKT:0},b]});assert.equal(g.partitionResolved,false);assert.equal(g.equilibriumFreeEnergy,null);
 const empty=exchange({leftVolume:.25,rightVolume:1,kT:1,duration:1,species:[{...a,count:0},b]});assert.equal(empty.partitionResolved,true);assert.equal(empty.equilibriumFreeEnergy,0);
});
