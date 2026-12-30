import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advanceMolecularGas,prepareEffusionGas,molecularEffusionSummary,idealEffusionReference,effusionScaledSpeedDensity} from '../js/molecular-collisions.js';
const P=(id,x,y,vx,vy,r=.5,m=1,species=0)=>({id,x:[x,y],v:[vx,vy],r,m,species,side:0});
const S=(particles,aperture=[4,6])=>({box:[10,10],t:0,particles,partition:null,aperture});
const near=(a,b,msg='')=>assert.ok(Math.abs(a-b)<=2e-10*Math.max(1,Math.abs(b)),msg+' '+a+' vs '+b);
const check=r=>{assert.equal(r.countResidual,0);near(r.energyResidual,0);r.momentumResidual.forEach(v=>near(v,0));};
test('aperture escape, swept rim, solid wall and signed ledger',()=>{
 for(const id of [0,4294967295]){
  const s=S([P(id,8,5,2,0)]),copy=structuredClone(s),r=advanceMolecularGas(s,1);
  assert.deepEqual(s,copy);assert.equal(r.status,'complete');assert.equal(r.state.particles.length,0);assert.equal(r.escaped.length,1);assert.equal(r.escaped[0].id,id);assert.equal(r.events[0].id,id);assert.equal(r.events[0].kind,'escape');near(r.escaped[0].time,1);near(r.escaped[0].energy,2);assert.deepEqual(r.escapedMomentum,[2,0]);check(r);
  const sum=molecularEffusionSummary(r,[0,1,3]);assert.deepEqual(sum.escaped.counts,[0,1]);assert.equal(sum.species[0].flux,.5);
 }
 const r=advanceMolecularGas(S([P(1,8,2,2,0)]),1);assert.equal(r.events[0].kind,'wall');near(r.events[0].elapsed,.75);near(r.state.particles[0].x[0],9);near(r.wallPressure[1],4/8);check(r);
 for(const sign of [-1,1]){
  const r=advanceMolecularGas(S([P(2,8.2,5+sign*.4,1,0,1)]),1.25);assert.equal(r.events.length,1);assert.equal(r.events[0].kind,'rim');near(r.events[0].elapsed,1);near(r.state.particles[0].v[0],-.28);near(r.state.particles[0].v[1],-sign*.96);assert.equal(r.escaped.length,0);near(r.rimImpulse[sign<0?0:1],1.6);check(r);
 }
});
test('ambiguous rim escape and dormant pair, ID stability, split/budget/resume',()=>{
 for(const y of [4.5,5.5]){
  const r=advanceMolecularGas(S([P(1,8,y,2,0)]),1);assert.equal(r.status,'ambiguous');assert.equal(r.events.length,0);assert.equal(r.escaped.length,0);assert.equal(r.tie.length,2);check(r);
 }
 const chain=[P(40,8.5,5,1.5,0),P(10,7.5,5,1.5,0)];
 for(const p of [chain,chain.slice().reverse()]){const r=advanceMolecularGas(S(p),1);assert.equal(r.status,'ambiguous');assert.equal(r.escaped.length,0);assert.ok(r.tie.some(e=>e.kind==='pair'));check(r)}
 const initial=S([P(99,8,4.75,2,0,.125),P(11,8,5.25,2,0,.125),P(17,2,2,0,0,.125)]);
 const r=advanceMolecularGas(initial,1);assert.deepEqual(r.escaped.map(p=>p.id),[99,11]);assert.deepEqual(r.state.particles.map(p=>p.id),[17]);check(r);
 const a=advanceMolecularGas(initial,.75);assert.equal(a.escaped.length,0);assert.equal(a.state.particles[0].x[0],9.5);const b=advanceMolecularGas(a.state,.25);assert.deepEqual(b.escaped.map(p=>p.id),[99,11]);check(b);
 const c=advanceMolecularGas(initial,1,1);assert.equal(c.status,'budget');assert.equal(c.escaped.length,1);const d=advanceMolecularGas(c.state,.1);assert.equal(d.escaped[0].id,11);check(c);check(d);
 assert.throws(()=>advanceMolecularGas(S([P(1,2,2,0,0),P(1,3,5,0,0)]),1));assert.throws(()=>advanceMolecularGas(S([P(1,9.75,3,0,0)]),1));
 assert.throws(()=>advanceMolecularGas({...initial,partition:{x:5,v:0,m:1,min:1,max:9}},1));
 const blocked=advanceMolecularGas(S([P(1,8,5,2,0,.75)],[4.5,5.5]),1);assert.equal(blocked.status,'ambiguous');assert.equal(blocked.escaped.length,0);
});
test('seeded accessible-centre preparation, real event effusion flux and energy',()=>{
 const N=100000,box=[2,2],aperture=[.6,1.4],radius=.0001,dt=.15,kT=1,L=aperture[1]-aperture[0]-2*radius;
 let seed=123456789,rate=[],energy=[];
 for(const [species,m] of [[0,1],[1,4]]){
  let n=0,e=0,e2=0,normal=0,tangent=0,bulk=0,cdf=[0,0,0];
  for(let i=0;i<N;i++){
   const p=prepareEffusionGas({box,aperture,groups:[{side:0,species,count:1,m,r:radius,kT}],seed});seed=p.nextSeed;
   bulk+=m*p.state.particles[0].v.reduce((s,v)=>s+v*v,0)/2;const a=advanceMolecularGas(p.state,dt);assert.equal(a.status,'complete');
   if(a.escaped.length){const z=a.escaped[0];n++;[1,2,3].forEach((t,j)=>{if(Math.sqrt(m)*z.speed<t)cdf[j]++});e+=z.energy;e2+=z.energy*z.energy;normal+=m*z.v[0]**2/2;tangent+=m*z.v[1]**2/2;check(a)}
  }
  const predicted=N*L*dt/4*Math.sqrt(kT/(2*Math.PI*m)),se=Math.sqrt(predicted);assert.ok(Math.abs(n-predicted)<5*se+2);
  const mean=e/n,err=Math.sqrt((e2/n-mean*mean)/n);assert.ok(Math.abs(mean-1.5)<5*err+.02);assert.ok(Math.abs(normal/n-1)<.15);assert.ok(Math.abs(tangent/n-.5)<.1);assert.ok(Math.abs(bulk/N-1)<.02);
  const expect=[.1987480430987992,.7385358700508893,.9707091134651118];expect.forEach((p,j)=>assert.ok(Math.abs(cdf[j]/n-p)<5*Math.sqrt(p*(1-p)/n)+.005));
  rate.push(n);energy.push(mean);console.log(JSON.stringify({species,m,n,predicted,mean,err,normal:normal/n,tangent:tangent/n,bulk:bulk/N,cdf:cdf.map(x=>x/n)}));
 }
 assert.ok(Math.abs(rate[0]/rate[1]-2)<.3);
 // Nonintersecting multi-disc preparation, deterministic seed and split ledger.
 const cfg={box:[10,10],aperture:[3,7],groups:[{side:0,species:0,count:12,m:1,r:.1,kT:1},{side:0,species:1,count:12,m:4,r:.1,kT:1}],seed:42};
 const a=prepareEffusionGas(cfg);assert.deepEqual(a,prepareEffusionGas(cfg));const b=advanceMolecularGas(a.state,5);assert.equal(b.status,'complete');check(b);
});

test('independent direct-quadratic exact aperture fixtures',()=>{
 const a=idealEffusionReference(1,1,1,2),b=idealEffusionReference(1,1,4,3);near(a.flux/b.flux,2);assert.equal(a.meanEscapedEnergy,1.5);assert.equal(b.meanEscapedEnergy,2);near(effusionScaledSpeedDensity(1,2),.48394144903828673);near(effusionScaledSpeedDensity(1,3),.3032653298563167);assert.throws(()=>idealEffusionReference(1,1,1,4));
 const parse=s=>s.split(',').map(Number),lines=readFileSync(new URL('../oracle/effusion-fixtures.txt',import.meta.url),'utf8').trim().split('\n');assert.equal(lines.length,28);
 for(const line of lines){
  const [name,ap,input,status,kind,wall,time,end,imp,escaped]=line.split('|'),[m,r,x,y,vx,vy,dt]=parse(input);
  const result=advanceMolecularGas(S([P(42,x,y,vx,vy,r,m)],parse(ap)),dt);assert.equal(result.status,status,name);assert.equal(result.escaped.length,+escaped,name);
  const p=result.escaped[0]??result.state.particles[0];[...p.x,...p.v].forEach((v,k)=>near(v,parse(end)[k],name));check(result);
  if(kind==='none'){assert.equal(result.events.length,0,name);near(result.elapsed,+time,name)}else{assert.equal(result.events.length,1,name);const e=result.events[0];assert.equal(e.kind,kind,name);assert.equal(e.wall,+wall,name);near(e.elapsed,+time,name);e.impulse.forEach((v,k)=>near(v,parse(imp)[k],name))}
 }
});

test('effusion preparation always requires a valid explicit aperture',()=>{
 for(const count of [0,1]){
  const base={box:[10,10],groups:[{side:0,species:0,count,m:1,r:.1,kT:1}],seed:42};
  for(const aperture of [undefined,null,[],new Array(2),[4,NaN],[4,Infinity],[4],{0:4,1:6}])
   assert.throws(()=>prepareEffusionGas({...base,aperture}),/Expected a dense finite aperture vector/);
  for(const aperture of [[4,4],[6,4],[0,6],[4,10]])assert.throws(()=>prepareEffusionGas({...base,aperture}),/Invalid aperture/);
  const r=prepareEffusionGas({...base,aperture:[4,6]});assert.deepEqual(r.state.aperture,[4,6]);assert.equal(r.state.particles.length,count);
 }
});
