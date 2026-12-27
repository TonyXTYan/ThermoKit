// node contact.mjs — fixed-time local interaction fixtures, no browser required.
import assert from 'node:assert/strict'
let scene
globalThis.TeXCast={component:(name,c)=>{assert.equal(name,'thermo-take');scene=c}}
for(const file of ['intro/backend.js','intro/letters.js','intro/scene.js','study.js'])await import('./'+file)

const study=t=>ThermoStudy(scene,t),ps=q=>q.params().live.particles
const center=[640,230],modes=['burst','pull','heat','cool','stir','add','remove']
const near=(a,b,msg)=>assert(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b)),msg+' expected '+b+', got '+a)
const energy=points=>points.reduce((k,p)=>k+(p.vx*p.vx+p.vy*p.vy)*.5,0)
const copy=q=>Array.from(ps(q),p=>({...p}))
const cloneFields=v=>[v.N,v.added,v.removed,v.work,v.Q,v.thermal,v.Ein,v.Eout]
const state=q=>JSON.stringify([q.values(),q.params().live])
const all=(points,gold)=>points.filter(p=>p.a===gold).map(p=>[p.u,p.v,p.vx,p.vy])
const reflect=x=>1-Math.abs(x-2*Math.floor(x/2)-1)
let worst=0,checks=0,minPull=0
function audit(q,t){
 const v=q.values(),points=ps(q),k=energy(points)
 const predicted=v.K0+v.work+v.thermal+v.Q+v.Ein-v.Eout
 checks++
 assert.equal(q.params().time,t,'cinematic clock advanced')
 near(v.K,k,'total kinetic energy')
 near(k,predicted,'external work, heat and particle transfer')
 worst=Math.max(worst,Math.abs(k-predicted))
 assert.equal(v.N,points.length)
 assert.equal(v.N,v.N0+v.added-v.removed)
 assert(v.N>=0&&v.N<=320)
 assert(points.every(p=>p.u>=0&&p.u<=1&&p.v>=0&&p.v<=1),'escaped wall')
 if(t>14.1&&t<20)assert(points.every(p=>(p.u<.5)===p.a),'escaped closed gate')
 if(t>14.1){
  const a=points.filter(p=>p.a),b=points.filter(p=>!p.a)
  assert.deepEqual([v.na,v.nb,v.la,v.lb],[a.length,b.length,a.filter(p=>p.u<.5).length,b.filter(p=>p.u<.5).length])
 }
 return v
}

// A lifted contact can no longer add heat, work, material or displacement.
// The mixing stage consists of free point particles in a 2:1 rectangle.
function released(q,t,n=96){
 const before=copy(q),v=audit(q,t)
 q.move([990,310]) // pointer motion after release must be inert
 q.step(n)
 const after=audit(q,t)
 assert.deepEqual(cloneFields(after),cloneFields(v),'inputs continued after release at '+t)
 near(after.K,v.K,'released energy')
 if(t>=20&&t<25){
  for(const [i,p] of ps(q).entries()){
   const s=before[i]
   assert.equal(p.a,s.a)
   near(p.u,reflect(s.u+s.vx*n/240),'ballistic x after release')
   near(p.v,reflect(s.v+2*s.vy*n/240),'ballistic y after release')
   near(Math.abs(p.vx),Math.abs(s.vx),'released vx')
   near(Math.abs(p.vy),Math.abs(s.vy),'released vy')
  }
 }
}

// In the 22 s view the full chamber is [250,1030] × [45,435].
// Track the same initial cohort, including those driven outside the brush.
const distance=p=>Math.hypot(250+780*p.u-center[0],45+390*p.v-center[1])
function median(a){
 const sorted=[...a].sort((a,b)=>a-b),n=a.length
 assert(n>0)
 return (sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2
}
const free=study(22)
free.step(144)
function response(name,held,filter='both'){
 const q=study(22),initial=copy(q)
 q.mode(name);q.species(filter);q.grab(center)
 if(!held)q.drop(true)
 q.step(144)
 if(held)q.drop(false)
 const v=audit(q,22),points=ps(q)
 near(v.elapsed,.6,'contact time')
 if(filter==='gold')assert.deepEqual(all(points,false),all(ps(free),false),name+' affected blue particles')
 const selected=p=>filter==='both'||p.a
 const radii=points.filter(selected).map(distance)
 const cohort=name==='burst'||name==='pull'
  ?points.filter((p,i)=>selected(p)&&distance(initial[i])<=112).map(distance):[]
 const result={work:v.work,Q:v.Q,N:v.N,median:cohort.length?median(cohort):null,count:cohort.length,
  near50:radii.filter(r=>r<=50).length,near90:radii.filter(r=>r<=90).length,
  positions:JSON.stringify(points.map(p=>[p.u,p.v,p.vx,p.vy]))}
 released(q,22)
 return result
}
const pull=response('pull',true),push=response('burst',true)
const tapPull=response('pull',false),tapPush=response('burst',false)
console.table([['Push tap',tapPush],['Push hold',push],['Pull tap',tapPull],['Pull hold',pull]].map(([input,r])=>({
 input,cohort:r.count,median_px:+r.median.toFixed(2),within_50:r.near50,within_90:r.near90,work:+r.work.toFixed(6)
})))
assert(pull.median<push.median&&pull.near90>push.near90,'held pull must concentrate relative to push')
assert(pull.median<tapPull.median&&pull.near90>tapPull.near90,'hold should concentrate more than a single pull')
assert(push.positions!==tapPush.positions,'a held push had only the tap response')
for(const name of modes){
 const tap=response(name,false,'gold'),hold=response(name,true,'gold')
 assert(tap.positions!==hold.positions,'holding acted just like tapping '+name)
 if(name==='heat')assert(hold.Q>tap.Q)
 if(name==='cool')assert(hold.Q<tap.Q)
 if(name==='add')assert(hold.N>tap.N)
 if(name==='remove')assert(hold.N<tap.N)
}
console.log('PASS seven held tools, untouched blue trajectories and ballistic motion on release')

// Run the same contact schedule using coarse and deliberately uneven tick batches.
function schedule(name,split){
 const q=study(22)
 q.mode(name);q.species('gold')
 const advance=n=>{
  if(!split)q.step(n)
  else for(const k of [1,3,11,n-15])q.step(k)
  audit(q,22)
 }
 q.grab(center);advance(120)
 q.move([710,265]);advance(77)
 q.move([684,185]);advance(43)
 q.drop(false);advance(72)
 return state(q)
}
for(const name of modes)assert(schedule(name,false)===schedule(name,true),'step batching changed '+name)
console.log('PASS deterministic single and split batches with moving contact')

// Repeated contact across the close-up, both projected sleeves, closed
// chambers, mixing and the final elastic disks. Pull may remove kinetic energy.
const project=([o,x,y],u,v)=>[0,1].map(i=>o[i]+(x[i]-o[i])*u+(y[i]-o[i])*v)
const times=[.8,4.27,14.9,16.9,19.99,22,24.99,25,28.5,30]
for(const t of times){
 const q=study(t),g=scene.snapshot(t).geometry
 const p=t<5.86?project(g.tracer,(q.values().V/.046-2.5)/103,.5):
  t>=20&&t<25?center:project(g.boxes[0],.5,.5)
 for(let j=0;j<2;j++)for(const name of modes){
  if(t<5.86&&(name==='add'||name==='remove'))continue
  q.mode(name)
  if(t>14.1)q.species(j?'both':'gold')
  const start=audit(q,t)
  q.grab(p)
  let lastWork=start.work
  for(let k=0;k<15;k++){
   q.step(8)
   const v=audit(q,t)
   if(name==='pull')minPull=Math.min(minPull,v.work-lastWork)
   lastWork=v.work
  }
  q.move([p[0]+48,p[1]-12]);q.step(72);q.drop(false)
  released(q,t,48)
 }
}
console.log('PASS repeated contacts across',times.length,'paused times. Most negative pull work increment',minPull)
console.log('PASS',checks,'state checks. Maximum absolute energy residual',worst)
