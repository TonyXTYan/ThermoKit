import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {advanceMolecularGas,prepareMolecularGas,molecularGasObservables,molecularSpeedHistogram} from '../js/molecular-collisions.js';
const parse=s=>s.split(',').map(Number),rows=s=>s==='-'?[]:s.split(';').map(parse);
const particle=([m,r,x,y,vx,vy,species,side])=>({m,r,x:[x,y],v:[vx,vy],species,side});
const partition=s=>{if(s==='-')return null;const [x,v,m,min,max]=parse(s);return {x,v,m,min,max}};
const pRow=p=>[p.m,p.r,...p.x,...p.v,p.species,p.side],qRow=q=>q?[q.x,q.v,q.m,q.min,q.max]:[];
const near=(a,b,c)=>assert.ok(Math.abs(a-b)<=2e-10*Math.max(1,Math.abs(b)),c+': '+a+' vs '+b);
const compare=(a,b,c)=>{assert.equal(a.length,b.length,c);a.forEach((v,i)=>near(v,b[i],c))};
test('independent exact events and immutable snapshots',()=>{
 let lines=readFileSync(new URL('../oracle/molecular-fixtures.txt',import.meta.url),'utf8').trim().split('\n');assert.equal(lines.length,55);
 for(const line of lines){
  const [name,size,q,p,run,status,elapsed,ev,end,qe,imp]=line.split('|'),[dt,budget]=parse(run);
  const input={box:parse(size),t:0,partition:partition(q),particles:rows(p).map(particle)},copy=structuredClone(input),r=advanceMolecularGas(input,dt,budget);
  assert.deepEqual(input,copy,name);assert.equal(r.status,status,name);near(r.elapsed,+elapsed,name);near(r.remaining,dt-r.elapsed,name);
  compare(r.state.particles.flatMap(pRow),rows(end).flat(),name);compare(qRow(r.state.partition),qRow(partition(qe)),name);
  const events=ev==='-'?[]:ev.split(';').map(x=>x.split(','));assert.equal(r.events.length,events.length,name);
  r.events.forEach((e,i)=>{const [k,a,b,w,...v]=events[i];assert.equal(e.kind,k,name);assert.equal(e.i,+a,name);assert.equal(e.j,+b,name);assert.equal(e.wall,+w,name);compare([e.elapsed,...e.impulse],v.map(Number),name)});
  compare([...r.wallImpulse,...r.partitionImpulse,...r.boundaryMomentum],parse(imp),name);near(r.energyChange,0,name);compare(r.momentumResidual,[0,0],name);
 }
});
test('seeded distribution, independent rows, split step',()=>{
 const setup={box:[10,10],groups:[{side:0,species:0,count:128,m:1,r:.02,kT:1},{side:0,species:1,count:128,m:4,r:.02,kT:1}],seed:42};
 const a=prepareMolecularGas(setup);assert.deepEqual(a,prepareMolecularGas(setup));assert.notDeepEqual(a,prepareMolecularGas({...setup,seed:43}));
 const obs=molecularGasObservables(a);assert.equal(obs.groups[0].count,256);assert.equal(obs.groups[0].mass,640);
 for(const species of [0,1]){let v=a.particles.filter(p=>p.species===species).map(p=>p.m*(p.v[0]**2+p.v[1]**2)/2);assert.ok(Math.abs(v.reduce((x,y)=>x+y,0)/v.length-1)<5/Math.sqrt(v.length))}
 const h=molecularSpeedHistogram(a,[0,.5,1,2,4,8]);assert.equal(h.counts.reduce((x,y)=>x+y,0)+h.below+h.above,256);
 const seeded=prepareMolecularGas({box:[10,10],partition:{x:5,v:0,m:2,min:1,max:9},groups:[{side:-1,species:0,count:4,m:1,r:.125,kT:1},{side:1,species:1,count:4,m:4,r:.125,kT:2}],seed:42});
 compare(seeded.particles.flatMap(pRow),rows(readFileSync(new URL('../oracle/molecular-prepare.txt',import.meta.url),'utf8').trim()).flat(),'seeded reference');
 const s={box:[10,10],t:0,partition:{x:5,v:0,m:2,min:1,max:9},particles:[particle([1,.5,2,5,2,0,0,-1])]};
 const r=advanceMolecularGas(s,2),h1=advanceMolecularGas(advanceMolecularGas(s,1).state,1);
 compare(r.state.particles.flatMap(pRow),h1.state.particles.flatMap(pRow),'split');compare(qRow(r.state.partition),qRow(h1.state.partition),'split');
});
test('analytical single-disc pressure',()=>{
 const s={box:[10,10],t:0,partition:null,particles:[particle([1,.5,2,3,3,2,0,0])]},r=advanceMolecularGas(s,18);
 assert.equal(r.status,'complete');compare(r.wallPressure,[.1,.1,2/45,2/45],'force per length');assert.equal(r.events.length,10);near(r.energyChange,0,'energy');compare(r.momentumResidual,[0,0],'momentum');
 let o=molecularGasObservables(s);near(o.groups[0].kT,6.5,'2D energy');assert.equal(o.groups[0].kTWithoutCOM,null);
});
test('invalid states, initial overlap and budget',()=>{
 const a=particle([1,.5,2,2,0,0,0,0]),s={box:[10,10],t:0,partition:null,particles:[]};
 assert.throws(()=>advanceMolecularGas({...s,particles:[a,{...a,x:[2.2,2]}]},1),/Overlapping/);
 assert.throws(()=>advanceMolecularGas({...s,particles:[{...a,x:[.1,2]}]},1));assert.throws(()=>advanceMolecularGas({...s,particles:[{...a,side:1}]},1));
 assert.throws(()=>advanceMolecularGas(s,-1));assert.throws(()=>advanceMolecularGas(s,1,0));
 assert.throws(()=>prepareMolecularGas({box:[10,10],groups:[{side:0,species:0,count:1,m:1,r:.1,kT:1}],seed:0}));
});
test('mirrored shared partition tie rejected without arbitrary impulse',()=>{
 const left=particle([1,.25,3,3,1,0,0,-1]),right=particle([1,.25,7,7,-1,0,1,1]),base={box:[10,10],t:0,partition:{x:5,v:0,m:2,min:1,max:9}};
 const results=[[left,right],[right,left]].map(particles=>advanceMolecularGas({...base,particles},2));
 for(const r of results){assert.equal(r.status,'ambiguous');near(r.elapsed,1.75,'tie');assert.equal(r.events.length,0);assert.equal(r.tie.length,2);assert.equal(r.state.partition.v,0);assert.equal(r.partitionImpulse[0]+r.partitionImpulse[1],0)}
 assert.deepEqual(results[0].state.particles,results[1].state.particles.slice().reverse());assert.deepEqual(results[0].state.partition,results[1].state.partition);
});
test('dilute independent trajectory wall pressure ratios',()=>{
 let ratios=[];for(let seed=1;seed<=12;seed++){
  const s=prepareMolecularGas({box:[10,10],groups:[{side:0,species:0,count:16,m:1,r:.015,kT:1}],seed:seed*15731}),r=advanceMolecularGas(s,60),ideal=molecularGasObservables(s).groups[0].idealPressure;
  assert.equal(r.status,'complete');near(r.energyChange,0,'energy');compare(r.momentumResidual,[0,0],'momentum');ratios.push(r.wallPressure.reduce((a,b)=>a+b,0)/4/ideal);
 }
 const mean=ratios.reduce((a,b)=>a+b,0)/ratios.length,se=Math.sqrt(ratios.reduce((a,b)=>a+(b-mean)**2,0)/(ratios.length-1)/ratios.length);assert.ok(Math.abs(mean-1)<5*se+.005);
});

test('dormant and near partition contacts are split-step invariant, incl exact endpoint',()=>{
 const left=particle([1,.25,3,2,1,0,0,-1]),right=particle([1,.25,7+2**-46,4,-1,0,1,1]);
 for(const particles of [[left,right],[right,left]]){
  const s={box:[10,5],t:0,partition:{x:5,v:0,m:2,min:1,max:9},particles};
  for(const dt of [1.75,2]){
   const r=advanceMolecularGas(s,dt);assert.equal(r.status,'ambiguous');assert.equal(r.elapsed,1.75);assert.equal(r.events.length,0);assert.equal(r.state.partition.v,0);assert.equal(r.tie.length,2);
  }
  const earlier=advanceMolecularGas(s,1);assert.equal(earlier.status,'complete');
  const later=advanceMolecularGas(earlier.state,.75);assert.equal(later.status,'ambiguous');assert.equal(later.state.t,1.75);assert.equal(later.events.length,0);
 }
});
test('tiny duration pressure and dense input domain',()=>{
 const s={box:[.001,.001],t:0,partition:null,particles:[]};
 const r=advanceMolecularGas(s,Number.MIN_VALUE);assert.deepEqual(r.wallPressure,[0,0,0,0]);assert.deepEqual(r.partitionPressure,[0,0]);
 const a=particle([1,.0001,.0001,.0005,-1,0,0,0]);assert.throws(()=>advanceMolecularGas({...s,particles:[a]},1e-320),/Unrepresentable pressure/);
 const b=particle([1,.0001,.0005,.0005,2,0,0,0]);
 assert.throws(()=>molecularGasObservables({...s,particles:[{...b,v:new Array(2)}]}));
 assert.throws(()=>advanceMolecularGas({...s,box:new Array(2)},1));
 assert.throws(()=>advanceMolecularGas({...s,particles:new Array(1)},1));
 const edges=[0,1];edges.length=3;assert.throws(()=>molecularSpeedHistogram({...s,particles:[b]},edges));
 assert.throws(()=>prepareMolecularGas({box:[10,10],groups:new Array(1)}));
 const group={side:0,species:0,count:100,m:1,r:.1,kT:1};
 assert.deepEqual(prepareMolecularGas({box:[10,10],groups:[group,{...group,count:0,r:4.9,species:1}]}),prepareMolecularGas({box:[10,10],groups:[group]}));
});

// Independent unfolded-wall schedules. Quarter-unit lengths and velocities;
// exact integer cross-products order rational times, avoiding scheduler drift.
test('800 deterministic rational endpoint schedules, reflected coordinates and impulses',()=>{
 let corners=0,complete=0;
 for(let id=0;id<800;id++){
  const k=id%2,other=1-k,sgn=id%4<2?1:-1,R=1+id%3;
  const size=[0,0],P=[0,0],V=[0,0];size[k]=4*(20+id%17);size[other]=4*(5+id%7);
  const L=size.map(w=>w-2*R);P[k]=R+1+(id*37+11)%(L[k]-1);P[other]=R+1+(id*19+3)%(L[other]-1);
  V[k]=sgn*(2**(Math.floor(id/4)%4));V[other]=(id%8<4?1:-1)*(11+(id*13)%41);
  const D=V[k]>0?size[k]-R-P[k]:P[k]-R,Den=Math.abs(V[k]),dt=D/Den,m=(1+id%13)/4;
  const times=[];
  for(let a=0;a<2;a++){
   const n=Math.abs(V[a]),first=V[a]>0?size[a]-R-P[a]:P[a]-R;
   for(let d=first,b=0;d*Den<=D*n;d+=L[a],b++)times.push({d,n,a,sign:(V[a]>0?1:-1)*(b%2===0?1:-1)});
  }
  times.sort((a,b)=>a.d*b.n-b.d*a.n);
  let stop=times.findIndex((e,i)=>i+1<times.length&&e.d*times[i+1].n===times[i+1].d*e.n),used=stop<0?times:times.slice(0,stop),t=stop<0?dt:times[stop].d/times[stop].n;
  if(stop<0)complete++;else corners++;
  const s={box:size.map(v=>v/4),t:0,partition:null,particles:[particle([m,R/4,P[0]/4,P[1]/4,V[0]/4,V[1]/4,0,0])]},r=advanceMolecularGas(s,dt),label='schedule '+id;
  assert.equal(r.status,stop<0?'complete':'ambiguous',label);near(r.elapsed,t,label);assert.ok(r.elapsed<=dt,label);
  assert.equal(r.events.length,used.length,label);
  const vel=V.map(v=>v/4),ledger=[0,0,0,0];
  used.forEach((e,i)=>{const j=2*e.a+(e.sign>0?1:0),event=r.events[i];assert.equal(event.wall,j,label);near(event.elapsed,e.d/e.n,label);ledger[j]+=2*m*Math.abs(vel[e.a]);vel[e.a]*=-1});
  compare(r.state.particles[0].v,vel,label);compare(r.wallImpulse,ledger,label);
  const pos=P.map((p,a)=>{const q=((p-R+V[a]*t)%(2*L[a])+2*L[a])%(2*L[a]);return (R+Math.min(q,2*L[a]-q))/4});
  compare(r.state.particles[0].x,pos,label);near(r.energyChange,0,label);
 }
 assert.equal(complete+corners,800);assert.ok(corners>0&&complete>700);
});

test('resolved endpoint, no premature reflection, and grazing reliability',()=>{
 const s={box:[23,18],t:0,partition:null,particles:[particle([3.5,.25,3.25,2.25,.75,1.75,0,0])]};
 const d=26-1e-8,a=advanceMolecularGas(s,d);assert.equal(a.events.length,2);assert.equal(a.state.particles[0].v[0],.75);
 const b=advanceMolecularGas(a.state,26-d),c=advanceMolecularGas(s,26);
 assert.equal(b.events.length,1);assert.equal(b.events[0].wall,1);compare(b.state.particles.flatMap(pRow),c.state.particles.flatMap(pRow),'split endpoint');
 const base={box:[10,10],t:0,partition:null};
 const pair=y=>[particle([1,.5,2,y,2,0,0,0]),particle([1,.5,5,2,0,0,1,0])];
 assert.equal(advanceMolecularGas({...base,particles:pair(3+2**-50)},2).events.length,0);
 assert.equal(advanceMolecularGas({...base,particles:pair(3-2**-50)},2).events.length,1);
 assert.throws(()=>advanceMolecularGas({...base,particles:[particle([1,.5,4.6,2.8,3,4,0,0]),particle([1,.5,5,5,0,0,1,0])]},1),/Unresolved near-tangent/);
});

// Exact dyadic positions, Pythagorean direction and radius, independent
// analytic closest approach: at t=1, offset=(q,-p)*b, length=h*b.
test('1000 scaled nonaxial tangent families and one-ULP inward/outward',()=>{
 const bits=new DataView(new ArrayBuffer(8));
 const adjacent=(x,sign)=>{bits.setFloat64(0,x);bits.setBigUint64(0,bits.getBigUint64(0)+BigInt(sign));return bits.getFloat64(0)};
 for(let id=0;id<1000;id++){
  const exp=-6+id%16,W=2**exp,large=Math.floor(id/16)%2===1;
  const p=(id%4<2?1:-1)*(large?5:3),q=(id%8<4?1:-1)*(large?12:4),h=large?13:5;
  const b=2**Math.min(-20+Math.floor(id/32)%13,exp-8),r=h*b/2,v=[p*W/64,q*W/64],B=[W*(id%3===0?3/8:5/8),W/2];
  const make=f=>({box:[W,W],t:0,partition:null,particles:[particle([1,r,B[0]-v[0]+q*b*f,B[1]-v[1]-p*b*f,...v,0,0]),particle([1,r,...B,0,0,1,0])]});
  const tangent=make(1),label='tangent family '+id;
  assert.throws(()=>advanceMolecularGas(tangent,2),/Unresolved near-tangent/,label);
  for(const sign of [-1,1]){
   const s=make(1);s.particles[0].x[0]=adjacent(s.particles[0].x[0],sign*Math.sign(q));
   assert.throws(()=>advanceMolecularGas(s,2),/Unresolved near-tangent/,label);
  }
  assert.equal(advanceMolecularGas(tangent,.5).events.length,0,label);
  const hit=advanceMolecularGas(make(15/16),2),miss=advanceMolecularGas(make(17/16),2);
  assert.equal(hit.status,'complete',label);assert.equal(hit.events.length,1,label);assert.equal(hit.events[0].kind,'pair',label);
  const speed=Math.hypot(...v),chord=h*b*Math.sqrt(31)/16;
  near(hit.events[0].elapsed,1-chord/speed,label);
  assert.ok(Math.abs(Math.hypot(...hit.events[0].impulse)-speed*Math.sqrt(31)/16)<=1e-6*speed,label);
  assert.equal(miss.status,'complete',label);assert.equal(miss.events.length,0,label);
 }
 const s={box:[1000,1000],t:0,partition:null,particles:[particle([1,5*2**-21,497.00000381469727,595.999997138977,3,4,0,0]),particle([1,5*2**-21,500,600,0,0,1,0])]};
 assert.throws(()=>advanceMolecularGas(s,2),/Unresolved near-tangent/);
});
