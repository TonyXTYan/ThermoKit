// node particles.mjs — independent workshop fixtures, no browser or packages.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'

let scene
const ctx=createContext({Math,TeXCast:{component(name,c){
 assert.equal(name,'thermo-take')
 scene=c
}}})
for(const file of ['intro/backend.js','intro/letters.js','intro/scene.js','study.js']){
 runInContext(readFileSync(new URL(file,import.meta.url),'utf8'),ctx,{filename:file})
}
const study=(t,game=false)=>ctx.ThermoStudy(scene,t,game)
const points=q=>q.params().live.particles
const copy=q=>Array.from(points(q),p=>({...p}))
const energy=ps=>ps.reduce((s,p)=>s+(p.vx*p.vx+p.vy*p.vy)/2,0)
const momentum=(ps,k)=>ps.reduce((s,p)=>s+p[k],0)
const near=(x,y,msg)=>assert(Math.abs(x-y)<2e-9*Math.max(1,Math.abs(y)),msg+' expected '+y+', got '+x)
const count=(ps,f)=>ps.filter(f).length
const tap=(q,p)=>{q.grab(p);q.drop(true)}
const drag=(q,a,b)=>{q.grab(a);q.move(b);q.drop(false)}
const project=([o,x,y],a,b)=>[0,1].map(i=>o[i]+(x[i]-o[i])*a+(y[i]-o[i])*b)
const centers=(boxes,p)=>project(boxes[+(p.u>=.5)],p.u*2-+(p.u>=.5),p.v)

// Exact integer multiplicity before taking logs, independent of film tables.
function choose(n,k){
 let c=1n
 for(let j=1;j<=Math.min(k,n-k);j++)c=c*BigInt(n-j+1)/BigInt(j)
 return c
}
let checks=0,balance=0,draws=0
function check(q,draw=false){
 const v=q.values(),ps=points(q),t=q.params().time,n=ps.length
 const where=' at '+t+' s, N='+n
 checks++
 assert.equal(v.N,n)
 assert.equal(v.N0,t<5.86?106:192)
 assert(n<=320)
 assert.equal(n,v.N0+v.added-v.removed)
 const k=energy(ps),calculated=v.K0+v.work+v.thermal+v.Q+v.Ein-v.Eout
 near(v.K,k,'kinetic energy'+where)
 near(k,calculated,'first law'+where)
 balance=Math.max(balance,Math.abs(k-calculated))
 assert(v.Ein>=0&&v.Eout>=0)
 for(const p of ps){
  assert(p.u>=0&&p.u<=1&&p.v>=0&&p.v<=1,'wall'+where)
  assert(Number.isFinite(p.vx)&&Number.isFinite(p.vy),'velocity'+where)
  if(t>14.1&&t<20)assert.equal(p.a,p.u<.5,'closed partition'+where)
 }
 if(t<5.86){
  assert.equal(n,106)
  near(v.P*v.V,8.31446261815324*v.T/30,'ideal gas')
  near(v.U,k*v.joules,'physical and reduced energy')
 }else{
  const a=count(ps,p=>p.a),b=n-a
  const la=count(ps,p=>p.a&&p.u<.5),lb=count(ps,p=>!p.a&&p.u<.5)
  assert.deepEqual([v.na,v.nb,v.la,v.lb],[a,b,la,lb])
  if(n)near(v.log,Math.log(Number(choose(a,la)*choose(b,lb)))/n,'ln Ω / N'+where)
  else assert.equal(v.log,null,'empty log multiplicity')
  if(v.game){
   assert.equal(n,192)
   assert.equal(v.game.correct,la+b-lb)
   assert(Number.isFinite(v.game.score))
   near(v.game.remaining,Math.max(0,60-v.elapsed),'remaining challenge time')
   if(v.game.status==='won')assert(v.game.correct>=168&&v.log<=.35)
  }
 }
 if(draw){
  draws++
  const svg=scene.svg(q.params(),{width:160,height:90})
  assert(!/NaN|Infinity|undefined/.test(svg),'non-finite SVG'+where)
  if(t>14.1){
   const areas=[...svg.matchAll(/<g class="(?:sleeve|box|closing)-gas">([\s\S]*?)<\/g>/g)]
   const dots=areas.flatMap(m=>[...m[1].matchAll(/<circle [^>]*?fill="([^"]+)"/g)].map(x=>x[1]))
   assert.equal(dots.length,n,'SVG count'+where)
   assert.equal(count(dots,x=>x==='#ffcf55'),v.na,'gold in SVG'+where)
   assert.equal(count(dots,x=>x==='#5ad2ff'),v.nb,'blue in SVG'+where)
  }
 }
 return v
}

// Fixed-amount opening. The stroke and thermal tools have separate terms.
for(const t of [.45,3.87,5.1]){
 const q=study(t),g=scene.snapshot(t).geometry
 let v=check(q)
 for(const name of ['heat','cool','burst','pull','stir']){
  const p=project(g.tracer,.5*(v.V/.046-2.5)/51.5,.5)
  q.mode(name)
  tap(q,p)
  const next=check(q,true)
  if(name==='heat')assert(next.Q>v.Q)
  if(name==='cool')assert(next.Q<v.Q)
  if(name==='stir')near(next.K,v.K,'stir')
  v=next
 }
 q.mode('auto')
 drag(q,g.power[2],g.power[0])
 assert(Math.abs(check(q).thermal)>1e-9)
 q.step(480)
 check(q,true)
}
console.log('PASS fixed piston count, ideal gas and thermal ledger')

// Mixed gases share the same screen region. Verify the filter leaves every
// other point unchanged, even for a strong local perturbation.
for(const name of ['heat','cool','burst','pull','stir']){
 for(const color of ['gold','blue']){
  const q=study(23),before=copy(q),gold=color==='gold'
  q.mode(name);q.species(color)
  tap(q,[640,240])
  const v=check(q,true),after=points(q)
  let changed=0
  for(const [i,p] of after.entries()){
   const old=before[i]
   const same=p.u===old.u&&p.v===old.v&&p.vx===old.vx&&p.vy===old.vy
   if(p.a!==gold)assert(same,'filter leaked '+name+' '+color)
   if(same)continue
   changed++
   if(name==='stir'){
    assert.equal(p.vx,old.vx);assert.equal(p.vy,old.vy)
   }else{
    assert.equal(p.u,old.u);assert.equal(p.v,old.v)
   }
   if(name==='burst'||name==='pull'){
    const x=p.u-.5,y=(p.v-.5)*.5
    const radial=x*p.vx+y*p.vy
    assert(name==='burst'?radial>0:radial<0,'wrong '+name+' direction')
    near(x*p.vy-y*p.vx,x*old.vy-y*old.vx,'tangential velocity')
   }
  }
  assert(changed>0,name+' missed '+color)
  if(name==='heat'||name==='cool'){
   for(const k of ['vx','vy'])near(momentum(after,k),momentum(before,k),'pair momentum')
   assert(name==='heat'?v.Q>0:v.Q<0)
   near(v.work,0,'no directed work')
  }else if(name!=='stir'){
   assert(v.work>0)
   near(v.Q,0,'directed tool is not heat')
  }
  q.step(480);near(check(q).K,v.K,'free energy after '+name)
 }
}
console.log('PASS filtered pair heat/cool, radial push/pull and position-only stir')

function exchange(q,name,color,p){
 const before=check(q)
 q.mode(name);q.species(color);tap(q,p)
 const v=check(q)
 const dn=v.N-before.N,dk=v.K-before.K
 if(name==='add'){
  assert(dn>=0&&dn<=3)
  near(v.Ein-before.Ein,dk,'incoming energy')
  near(v.Eout,before.Eout,'no outflow')
 }else{
  assert(dn<=0)
  near(v.Eout-before.Eout,-dk,'outgoing energy')
  near(v.Ein,before.Ein,'no inflow')
 }
 if(color==='gold')assert.equal(v.nb,before.nb,'blue count changed')
 if(color==='blue')assert.equal(v.na,before.na,'gold count changed')
 return dn
}
// Changing population on both sides of every chamber handoff. Add largely
// one species so the reference cannot silently keep using C(96, k).
for(const t of [14.11,16.89,16.9,19.999,20,23.4,24.999,25,28.3,30]){
 const q=study(t),boxes=scene.snapshot(t).geometry.boxes
 const center=side=>project(boxes[side],.5,.5)
 check(q,true)
 if(t<20){
  assert.equal(exchange(q,'add','gold',center(1)),0,'gold crossed gate')
  assert.equal(exchange(q,'add','blue',center(0)),0,'blue crossed gate')
 }
 assert(exchange(q,'add','blue',center(1))>0)
 assert(exchange(q,'remove','blue',center(1))<0)
 for(let i=0;i<160&&points(q).length<320;i++){
  const side=t>=20?i%2:0
  exchange(q,'add','gold',project(boxes[side],.05+.9*(i*17%31)/30,.05+.9*(i*23%37)/36))
 }
 assert.equal(check(q,true).N,320,'population cap at '+t)
 assert.equal(exchange(q,'add','both',center(0)),0)
 q.mode('burst');q.species('both');tap(q,center(0))
 const peak=check(q).K
 for(let i=0;i<10;i++){
  q.step(48)
  near(check(q).K,peak,'kinetic energy at cap')
 }
 if(t>=25){
  assert(q.values().impacts>0)
  for(const p of points(q)){
   assert(Math.min(p.u,1-p.u)*1280>=7.3-1e-8,'disk crossed vertical wall')
   assert(Math.min(p.v,1-p.v)*720>=7.3-1e-8,'disk crossed horizontal wall')
  }
 }
 check(q,true)
}
console.log('PASS 320 cap and variable multiplicity across sleeves, closed gates, free flight and elastic disks')

// Drain one color, then both. Empty is distinct from a zero-entropy state.
for(const t of [18,23,28]){
 const q=study(t),boxes=scene.snapshot(t).geometry.boxes
 for(const color of ['gold','blue']){
  for(let i=0;i<192;i++){
   const target=points(q).find(p=>p.a===(color==='gold'))
   if(!target)break
   assert(exchange(q,'remove',color,centers(boxes,target))<0,'targeted removal stalled')
  }
  const v=check(q,true)
  assert.equal(v.na,0)
  assert.equal(v.nb,color==='gold'?96:0)
 }
 for(const mode of ['remove','stir','heat','cool','burst','pull']){
  q.mode(mode);q.species('both');tap(q,project(boxes[0],.5,.5))
  q.step(24)
  const v=check(q,true)
  assert.equal(v.N,0)
  assert.equal(v.K,0)
 }
 assert(exchange(q,'add','gold',project(boxes[0],.5,.5))>0)
 q.step(240)
 check(q,true)
}
console.log('PASS depletion, empty-state tools and restart by insertion')

const fresh=()=>study(23,true)
const frozen=q=>{
 const v=q.values()
 return JSON.stringify([points(q),v.game,v.K,v.elapsed,v.work,v.Q,v.Ein,v.Eout,q.params().live.history])
}
const initial=frozen(fresh())
function terminal(q,status){
 const v=check(q,true)
 assert.equal(v.game.status,status)
 const held=frozen(q)
 for(const name of ['stir','heat','burst','pull','add','remove']){
  q.mode(name);q.species('gold')
  drag(q,[900,240],[430,240])
  tap(q,[640,240]);q.step(48)
  assert(held===frozen(q),status+' accepted '+name)
 }
 assert(initial===frozen(fresh()),'fresh challenge after '+status)
}
{
 const q=fresh()
 assert.equal(check(q).game.status,'playing')
 for(const name of ['add','remove']){
  q.mode(name);tap(q,[640,240])
  const v=check(q)
  assert.equal(v.added+v.removed,0)
 }
 q.step(60*240-1)
 assert.equal(check(q).game.status,'playing')
 q.step(21)
 terminal(q,'timeout')
 near(q.values().elapsed,60,'timeout stops within step batch')
}
{
 const q=fresh()
 q.mode('stir');q.species('both')
 for(let i=0;i<200&&q.values().game.status==='playing';i++){
  drag(q,[310,165],[505,315])
  check(q)
 }
 terminal(q,'budget')
}
{
 const q=fresh()
 q.mode('stir')
 outer:for(let i=0;i<5;i++)for(const y of [110,240,370]){
  for(const color of ['gold','blue']){
   q.species(color)
   if(color==='gold')drag(q,[970,y],[470,y])
   else drag(q,[310,y],[810,y])
   if(check(q).game.status!=='playing')break outer
  }
 }
 terminal(q,'won')
}
console.log('PASS fixed challenge count, live score, timeout, budget, victory, terminal lock and reset')
console.log('PASS',checks,'model checks and',draws,'SVG snapshots. Maximum absolute energy residual',balance)
