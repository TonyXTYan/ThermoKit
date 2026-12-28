import assert from 'node:assert/strict'
let c
globalThis.TeXCast={component:(_,v)=>{c=v}}
for(const file of ['intro/backend.js','intro/letters.js','intro/scene.js','study.js'])await import('./'+file)
const box={width:160,height:90}
const close=(a,b,error=1e-9)=>assert(Math.abs(a-b)<error*Math.max(1,Math.abs(b)),a+' vs '+b)
const state=(q)=>q.params().live
let exact=0
for(let i=0;i<=900;i++){
 const t=i/30,q=ThermoStudy(c,t)
 const live=c.svg(q.params(),box),recorded=c.svg({time:t},box)
 if(live!==recorded){
  let k=0;while(live[k]===recorded[k])k++
  throw Error('Handoff at '+t+' '+live.slice(k-15,k+55)+' vs '+recorded.slice(k-15,k+55))
 }
 exact++
}
console.log('PASS all',exact,'instantaneous handoffs from native drawing to initialized simulation exactly equal')
let ledger=0,totalHeat=0
for(const t of [0,1.2,1.89,3.5,4.2,4.84,5.72,5.859]){
 const q=ThermoStudy(c,t),before=q.values(),start=c.launch(t),a=state(q)
 assert.equal(a.particles.length,106)
 q.step(720)
 assert(start.every((p,i)=>p.v!==a.particles[i].v))
 close(before.T,q.values().T)
 const sample=()=>{
  const r=q.values(),{particles}=state(q)
  assert(particles.every(p=>Math.min(p.u,p.v)>=0&&Math.max(p.u,p.v)<=1))
  const K=particles.reduce((s,p)=>s+.5*(p.vx**2+p.vy**2),0)
  close(K,r.K)
  close(K,r.K0+r.thermal+r.work)
  close(r.U,before.U+r.joules*(r.work+r.thermal))
  close(r.P*r.V,r.T*8.31446261815324/30)
  assert(state(q).heat<=1.50000001)
  assert(r.T<=765.000001)
  ledger++
 }
 for(let i=0;i<70;i++){
  q.mode('auto')
  q.nudge(i%20<10?-1:1,0,false,false)
  const held=q.values()
  q.mode('stir')
  q.nudge(0,0)
  close(q.values().K,held.K)
  q.mode('burst')
  q.nudge(0,0)
  assert(q.values().K>=held.K-1e-9)
  sample();q.step(24);sample()
 }
 assert(q.values().work>0)
 totalHeat+=q.values().work
}
console.log('PASS',ledger,'opening ledger checks across piston changes, bounded heat bursts, free motion, stirring, ideal P V T, internal energy and walls')
for(const t of [5.86,7.2,9,12,14.1,14.3,15.4]){
 const q=ThermoStudy(c,t),s=c.snapshot(t),[o,x,y]=s.geometry.wheel
 const initial=s.phase
 q.step(120)
 close(q.values().angle,(initial+.53)%4*Math.PI/2)
 q.grab(x)
 const held=q.values().angle
 q.step(90)
 close(held,q.values().angle)
 q.move(y);q.drop()
 close((q.values().angle-held+2*Math.PI)%(2*Math.PI),Math.PI/2)
 const svg=c.svg(q.params(),box)
 assert.equal((svg.match(/class="crank-pin"/g)||[]).length,2)
}
console.log('PASS linked crank runs autonomously, holds when grabbed, and turns in the projected plane through the reveal and handoff')
