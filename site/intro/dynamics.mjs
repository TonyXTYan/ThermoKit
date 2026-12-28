// node dynamics.mjs [path/to/approved/intro]
// Fixed-step physics tests. Uses only Node and the two TeXCast sources.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {createContext,runInContext} from 'node:vm'

const here=fileURLToPath(new URL('.',import.meta.url))
const original=process.argv[2]?resolve(process.argv[2]):join(here,'reference/intro')
assert.notEqual(original,join(here,'intro'),'Choose the independent approved source')
function load(dir){
 const ctx=createContext({Math,TeXCast:{component(name,c){
  assert.equal(name,'thermo-take')
  ctx.scene=c
 }}})
 for(const name of ['backend.js','letters.js','scene.js']){
  const filename=join(dir,name)
  runInContext(readFileSync(filename,'utf8'),ctx,{filename})
 }
 return ctx
}
const approved=load(original).scene,live=load(join(here,'intro'))
const script=join(here,'study.js')
runInContext(readFileSync(script,'utf8'),live,{filename:script})
const scene=live.scene,study=t=>live.ThermoStudy(scene,t),hz=240
const mixing=t=>t>=20&&t<25
const particles=q=>q.params().live.particles
const speed2=p=>p.vx*p.vx+p.vy*p.vy
const energy=ps=>ps.reduce((s,p)=>s+.5*speed2(p),0)
const copy=q=>Array.from(particles(q),p=>({...p}))
const delta=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v)
const near=(a,b,label,tol=1e-9)=>assert(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),label+' expected '+b+', got '+a)
const fact=[0]
for(let i=1;i<=96;i++)fact.push(fact[i-1]+Math.log(i))
const logC=k=>fact[96]-fact[k]-fact[96-k]
let maxBalance=0,maxDrift=0,maxError=0,comparisons=0,samples=0,checks=0
function check(q,t,ticks,k0,edited=false){
 const params=q.params(),{elapsed,particles:ps,history}=params.live
 const v=q.values(),where=' at '+t+' s + '+ticks+' ticks'
 checks++
 assert.equal(params.time,t,'the film clock must stay paused'+where)
 near(elapsed,ticks/hz,'simulation time'+where,1e-11)
 assert.equal(ps.length,192,'count'+where)
 let a=0,b=0
 for(let i=0;i<ps.length;i++){
  const p=ps[i]
  assert.equal(p.a,i<96,'identity '+i+where)
  assert(p.u>=0&&p.u<=1&&p.v>=0&&p.v<=1,'wall '+i+where)
  assert(Number.isFinite(p.vx)&&Number.isFinite(p.vy),'velocity '+i+where)
  if(t<20)assert.equal(p.u<.5,p.a,'crossed closed partition '+i+where)
  if(p.u<.5)p.a?a++:b++
 }
 assert.equal(v.la,a,'left species A'+where)
 assert.equal(v.lb,b,'left species B'+where)
 const log=(logC(a)+logC(b))/192
 near(v.log,log,'log multiplicity per particle'+where,1e-11)
 if(mixing(t)&&(edited||ticks%24===0)){
  const [stamp,value]=history.at(-1)
  near(stamp,elapsed,'history time'+where,1e-10)
  near(value,log,'history ordinate'+where,1e-11)
  samples++
 }
 const k=energy(ps)
 assert(k>0&&Number.isFinite(k),'kinetic energy'+where)
 near(v.K,k,'unit mass kinetic energy'+where)
 near(v.K0,k0,'initial energy'+where)
 near(v.thermal,0,'fixed-volume thermal input'+where)
 near(k,k0+v.work+v.thermal,'energy balance'+where)
 maxBalance=Math.max(maxBalance,Math.abs(k-k0-v.work-v.thermal)/k)
 return k
}

// Compare with the untouched film's exact lab trajectories, not a copy of
// the new integrator. The film clock determines which walls are present.
function free(t){
 const q=study(t),initial=copy(q),k0=energy(initial)
 const seed=scene.snapshot(t).particles
 assert(initial.every((p,i)=>delta(p,seed[i])<1e-9),'paused start moved at '+t)
 if(t<25){
  // A normalized vertical unit spans half the width. At these samples no
  // particle hits a wall during the one-microsecond derivative interval.
  const dt=1e-6,a=approved.sample(t).particles,b=approved.sample(t+dt).particles
  for(const [i,p] of initial.entries()){
   near(p.vx,(b[i].u-a[i].u)/dt,'initial horizontal velocity at '+t,1e-8)
   near(p.vy,(b[i].v-a[i].v)/(2*dt),'initial vertical velocity at '+t,1e-8)
  }
 }
 let exchanges=0
 for(let n=0;n<=40;n++){
  if(n)q.step(24)
  const k=check(q,t,24*n,k0),ps=particles(q)
  near(k,k0,'free energy at '+t)
  near(q.values().work,0,'no imposed work')
  maxDrift=Math.max(maxDrift,Math.abs(k/k0-1))
  if(mixing(t)){
   const ref=approved.sample(t+n/10).particles
   for(let i=0;i<192;i++){
    const e=delta(ps[i],ref[i])
    assert(e<1e-7,'lab trajectory error '+e+' for '+i+' at '+t+' + '+n/10)
    maxError=Math.max(maxError,e)
    comparisons++
   }
  }
  if(n===1)assert(ps.filter((p,i)=>delta(p,initial[i])>1e-8).length>180,'particles stalled at '+t)
  if(n===40)exchanges=ps.filter((p,i)=>Math.abs(speed2(p)-speed2(initial[i]))>1e-8).length
 }
 if(t>=25)assert(exchanges>0,'no disk energy exchange at '+t)
 else assert.equal(exchanges,0,'unforced point particle changed speed at '+t)
 if(mixing(t)){
  const history=q.params().live.history
  for(let j=1;j<history.length;j++)near(history[j][0]-history[j-1][0],.1,'10 Hz history',1e-10)
 }
}
const times=[14.1001,14.73,16.8999,16.9,19.9999,20,20.1837,21.751,24.9999,25,27.128,30]
for(const t of times)free(t)
console.log('PASS',times.length,'paused scenes × 4 s. Maximum relative free energy drift',maxDrift)
console.log('PASS',comparisons,'approved lab positions. Maximum normalized position error',maxError)

// Aim inside an occupied neighborhood in the actual projected chamber.
function point(boxes,t,p){
 const j=t<20?(p.a?0:1):+(p.u>=.5),[o,x,y]=boxes[j]
 return [0,1].map(i=>o[i]+(x[i]-o[i])*(2*p.u-j)+(y[i]-o[i])*p.v)
}
function sameVelocity(after,before,where){
 assert.equal(after.length,before.length)
 for(let i=0;i<after.length;i++){
  near(after[i].vx,before[i].vx,'vx '+i+' '+where,1e-13)
  near(after[i].vy,before[i].vy,'vy '+i+' '+where,1e-13)
 }
}
function perturb(t,split){
 const q=study(t),boxes=scene.snapshot(t).geometry.boxes
 const k0=energy(particles(q))
 let ticks=0
 function advance(n){
  if(split){q.step(1);q.step(n-1)}else q.step(n)
  ticks+=n
  return check(q,t,ticks,k0)
 }
 advance(11)
 q.mode('stir')
 const origin=point(boxes,t,particles(q)[32]),[x,y]=origin,before=copy(q)
 q.grab(origin)
 q.move([x+52,y-12])
 q.move([x-25,y+38])
 q.drop(false)
 const stirred=check(q,t,ticks,k0,true)
 near(stirred,k0,'stir is position-only')
 assert(particles(q).some((p,i)=>delta(p,before[i])>1e-6),'stir had no effect at '+t)
 sameVelocity(particles(q),before,'after stir at '+t)
 q.mode('burst')
 let raised=0
 for(let j=0;j<16;j++){
  const before=advance(13),p=particles(q)[(17+59*j)%192]
  const [x,y]=point(boxes,t,p)
  q.grab([x+4,y+3])
  q.drop(true)
  const after=check(q,t,ticks,k0,true)
  if(after>before+1e-8)raised++
  assert(after>=before-1e-9,'burst extracted energy at '+t)
 }
 assert(raised>=2&&q.values().work>0,'repeated bursts failed at '+t)
 const work=q.values().work
 q.mode('auto')
 for(let k=0;k<20;k++)advance(24)
 near(q.values().work,work,'energy input changed after release')
 near(energy(particles(q)),k0+work,'free energy after bursts')
 const params=q.params()
 const rendered=scene.svg(params,{width:160,height:90})
 assert(!/NaN|undefined|Infinity/.test(rendered),'invalid SVG at '+t)
 if(mixing(t)){
  const plot=rendered.split('<g class="live-history">')[1]
  const marker=plot?.match(/<circle cx="[^"]+" cy="([^"]+)" r="8" fill="#5ad2ff"/)
  assert(marker&&plot.includes('class="trace"><path'),'live entropy trace missing at '+t)
  assert(Math.abs(+marker[1]-(659-259*q.values().log))<.00051,'entropy marker at '+t)
 }
 return JSON.stringify([params.live.particles,params.live.history,q.values()])
}
const stressed=[14.83,17.54,19.9999,20,22.136,24.9999,25,28.333,30]
for(const t of stressed){
 const first=perturb(t,false),again=perturb(t,true)
 assert(first===again,'deterministic replay with different step batches at '+t)
}
console.log('PASS',stressed.length,'stir/16 bursts/replay cases')

// A 30 Hz cinema frame is an exact multiple of eight physics ticks. Binary
// rounding or the player's clock serialization must not select the velocity
// from just before the last contact. Sample 10 ns inside the intended tick.
for(let i=750;i<=900;i++){
 const t=i/30,reference=scene.launch(Math.min(30,t+1e-8))
 for(const stamp of [t,Math.round(t*3e8)/3e8]){
  sameVelocity(scene.launch(stamp),reference,'at closing time '+stamp)
 }
}
console.log('PASS 151 closing velocity snapshots at exact and player-quantized times')

// A positional edit at the edge can put a disk center inside its own
// radius. Reflect the position only. Velocity changes belong to clock ticks.
for(const t of [25.8,27.1,30]){
 const q=study(t),boxes=scene.snapshot(t).geometry.boxes,k0=energy(particles(q))
 const [[x0,y0],,[,y1]]=boxes[0],x1=boxes[1][1][0]
 q.mode('stir')
 for(let i=0;i<31;i++){
  const end=i%2?x1:x0,y=y0+(y1-y0)*(i+.5)/31,before=copy(q)
  q.grab([end+(i%2?-40:40),y])
  q.move([end,y])
  q.drop(false)
  sameVelocity(particles(q),before,'after edge stir at '+t)
  check(q,t,0,k0,true)
 }
}
console.log('PASS 93 edge drags preserved every velocity vector')

// Reach the energy limit, then run 5,000 more ticks without external work.
const longRuns=[14.102,19.9999,20.001,23.4,25.001,28,30]
let worstAfter=0
for(const t of longRuns){
 const q=study(t),boxes=scene.snapshot(t).geometry.boxes,k0=energy(particles(q))
 let ticks=0
 q.mode('burst')
 for(let j=0;j<140;j++){
  const [o,x,y]=boxes[j%2],u=(13*j)%23/23,v=(17*j)%29/29
  q.grab([0,1].map(i=>o[i]+(x[i]-o[i])*u+(y[i]-o[i])*v))
  q.drop(true)
  q.step(1)
  ticks++
  const ratio=check(q,t,ticks,k0)/k0
  assert(ratio<=6+1e-10,'energy cap exceeded at '+t)
  if(Math.abs(ratio-6)<1e-10)break
 }
 const peak=energy(particles(q))
 near(peak/k0,6,'energy cap at '+t)
 q.mode('auto')
 for(let i=0;i<100;i++){
  q.step(50)
  ticks+=50
  const k=check(q,t,ticks,k0)
  near(k,peak,'drift after bursts at '+t)
  worstAfter=Math.max(worstAfter,Math.abs(k/peak-1))
 }
 if(mixing(t)){
  const {history,elapsed}=q.params().live
  assert(history.length>100&&history.length<=600,'rolling history size')
  assert(elapsed-history[0][0]<14.21,'old history was retained')
 }
}
console.log('PASS',longRuns.length,'runs over 20 s at 6× energy. Maximum relative drift',worstAfter)
console.log('PASS maximum relative energy imbalance',maxBalance)
console.log('PASS',checks,'state checks and',samples,'live entropy records')
