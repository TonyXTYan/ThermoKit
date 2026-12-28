// Compound loads. Independent kinetic sums and replay under different tick batches.
import assert from 'node:assert/strict'
let scene
globalThis.TeXCast={component:(name,def)=>{scene=def}}
for(const file of ['intro/backend.js','intro/letters.js','intro/scene.js','study.js'])await import('./'+file)
const close=(a,b,label)=>assert(Math.abs(a-b)<2e-9*Math.max(1,Math.abs(b)),label+' '+a+' vs '+b)
let residual=0,ops=0,exchanges=0,peak=0
const tap=(q,c)=>{q.grab(c);q.drop(true)}
function check(q){
 const p=q.params().live.particles,v=q.values(),n=p.length
 const k=p.reduce((sum,x)=>sum+0.5*Math.hypot(x.vx,x.vy)**2,0)
 const x=p.reduce((s,z)=>s+z.vx,0)/Math.max(1,n),y=p.reduce((s,z)=>s+z.vy,0)/Math.max(1,n)
 const random=p.reduce((s,z)=>s+.5*((z.vx-x)**2+(z.vy-y)**2),0)
 assert(n<=320&&n>=0&&n===v.N0+v.added-v.removed)
 assert(p.every(z=>z.u>=0&&z.u<=1&&z.v>=0&&z.v<=1&&Number.isFinite(z.vx+z.vy)))
 close(k,v.K,'direct K')
 close(random,v.fluctuation,'peculiar energy')
 close(v.Q,v.Qin-v.Qout,'thermal flows')
 const expected=v.K0+v.work+v.thermal+v.Qin-v.Qout+v.Ein-v.Eout
 close(k,expected,'net K')
 residual=Math.max(residual,Math.abs(expected-k)/v.K0)
 if(v.kind==='gas'){
  close(v.U,v.joules*k,'U')
  close(v.P*v.V,8.31446261815324*v.T/30,'gas state')
  const t=scene.gas(q.time,q.params().phase).T
  assert(v.T>=.22*t-1e-7&&v.T<=1.5*t+1e-7)
 }else{
  if(q.time<20)assert(p.every(z=>z.a===(z.u<.5)))
  assert(k/v.K0<=6+1e-9)
  peak=Math.max(peak,k/v.K0)
 }
 ++ops
 return v
}
function run(time,split){
 const q=ThermoStudy(scene,time),g=scene.snapshot(time).geometry,gas=time<5.86
 const add=(base,x,y)=>base[0].map((z,i)=>z+x*(base[1][i]-z)+y*(base[2][i]-z))
 for(let j=0;j<150;j++){
  const mode=['heat','heat','burst','cool','pull','cool','heat','remove','add','stir'][j%10]
  q.species(['gold','blue','both'][j%3])
  const before=q.values()
  const x=(j*7%37)/36,y=(j*11%41)/40
  const c=gas?add(g.tracer,x*(before.V/.046-2.5)/51.5,y):add(g.boxes[j%2],x,y)
  if(gas&&['add','remove'].includes(mode)){
   q.mode('auto');q.nudge(j%6<3?1:-1,0)
  }else{
   q.mode(mode)
   q.grab(c)
   if(j%4<2)q.move([c[0]+110,c[1]-30])
   q.drop(j%4>=2)
  }
  const edit=check(q)
  if(['add','remove'].includes(mode)&&!gas){
   assert(Math.abs(edit.N-before.N)<=15)
   exchanges+=Math.abs(edit.N-before.N)
  }else if(mode==='heat'||mode==='cool'){
   assert(mode==='heat'?edit.K>=before.K-1e-10:edit.K<=before.K+1e-10)
   close(edit.K-before.K,edit.Q-before.Q,'thermal only')
   close(edit.fluctuation-before.fluctuation,edit.K-before.K,'same COM')
  }else if(mode==='burst'||mode==='pull')close(edit.K-before.K,edit.work-before.work,'work only')
  if(split){q.step(3);q.step(5)}else q.step(8)
  close(check(q).K,edit.K,'free step')
 }
 return JSON.stringify([q.values(),q.params()])
}
for(const time of [0,3.7,14.51,19.9999,20,22.95,25,27.5,30]){
 const a=run(time,false),b=run(time,true)
 assert(a===b,'split-batch mismatch at '+time)
}
console.log('PASS',ops,'compound state checks,',exchanges,'particle exchanges in 18 runs, max K/K0',peak.toFixed(6),'max normalized energy residual',residual)
for(const mode of ['heat','cool','pull','burst']){
 const q=ThermoStudy(scene,23,true)
 q.mode(mode);q.species('both')
 for(let j=0;j<105&&q.values().game.status==='playing';j++){
  const old=q.values()
  tap(q,[320+(j*167)%600,90+(j*173)%300])
  const v=check(q)
  const cost=1+10*(v.work-old.work+Math.abs(v.Q-old.Q))/old.K0
  close(v.game.credits,Math.max(0,old.game.credits-cost),'effort')
 }
 assert.equal(q.values().game.status,'budget')
}
const q=ThermoStudy(scene,23,true)
const snap=()=>JSON.stringify(q.params())
const before=snap()
for(const name of ['add','remove']){q.mode(name);tap(q,[640,240]);q.nudge(0,0)}
assert.equal(before,snap())
console.log('PASS all four challenge power tools consume a bounded energy-based effort budget, blocked exchanges give no credit')
