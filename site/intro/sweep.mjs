import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'
let c
globalThis.TeXCast={component:(_,v)=>c=v}
for(const name of ['backend','letters','scene'])await import('./intro/'+name+'.js')
function load(name){
 const ctx={Math},src=readFileSync(name,'utf8')
 if(name.startsWith('reference'))assert.equal(createHash('sha256').update(src).digest('hex'),'2e5cce84b0e95cfea048698cefb6c5608cb5f49a3060b00d8b8378b8b8b687dc')
 runInNewContext(src,ctx)
 return ctx.ThermoStudy
}
const prior=load('reference/workshop-study.js'),current=load('study.js')
const particles=q=>q.params().live.particles
function pass(model,mode,n,ticks=0,warm=0){
 const q=model(c,22),ps=particles(q)
 const distance=(p,x)=>Math.hypot(250+780*p.u-x,45+390*p.v-227)
 q.mode(mode);q.grab([470,227]);q.step(warm)
 const cohort=Array.from(ps).filter(p=>distance(p,470)<92)
 for(let i=1;i<=n;i++){
  q.move([470+i*340/n,227])
  q.step(Math.floor(ticks*i/n)-Math.floor(ticks*(i-1)/n))
 }
 q.drop()
 const v=q.values(),kept=cohort.filter(p=>distance(p,810)<92)
 const before=ps.map(p=>[p.u,p.v,p.vx,p.vy])
 q.step(16)
 const energy=q.values()
 for(const k of ['work','Q','Ein','Eout','N'])assert.equal(v[k],energy[k])
 return {K:v.K,Q:v.Q,W:v.work,N:v.N,before,kept:kept.length,cohort:cohort.length}
}
for(const mode of ['pull','burst','heat','cool','add','remove']){
 const first=pass(current,mode,1)
 for(const n of [2,4,10,17,34,68,100,340]){
  const s=pass(current,mode,n)
  for(const k of ['K','Q','W','N'])assert(Math.abs(s[k]-first[k])<1e-9,k+' at '+n+' '+mode+' '+s[k]+' / '+first[k])
  let max=0
  for(let i=0;i<s.before.length;i++)for(let j=0;j<4;j++)max=Math.max(max,Math.abs(s.before[i][j]-first.before[i][j]))
  assert(max<1e-9,mode+' deviation '+max)
 }
 const old=[1,340].map(n=>pass(prior,mode,n))
 console.log('PASS',mode,'1–340 input segments. New K',first.K.toFixed(5),'N',first.N,'prior K',old.map(x=>x.K.toFixed(5)),'N',old.map(x=>x.N))
}
for(const [name,ticks,warm] of [['stir',0,0],['stir',144,0],['pull',144,140]]){
 const old=pass(prior,name,24,ticks,warm),now=pass(current,name,24,ticks,warm)
 const result=x=>x.kept+'/'+x.cohort
 console.log('FOLLOW',name,ticks/240+' s sweep, within 92 px on release. Prior',result(old),'new',result(now))
 assert(now.kept/now.cohort>old.kept/old.cohort)
}
const still=pass(current,'stir',1)
const fine=pass(current,'stir',340)
const ds=still.before.map(([x,y,v,w],i)=>{
 const p=fine.before[i]
 assert.equal(v,p[2]);assert.equal(w,p[3])
 return Math.hypot((x-p[0])*780,(y-p[1])*390)
}).sort((x,y)=>x-y)
console.log('Stir coarse / fine path differences, px. 95th percentile',ds[Math.floor(.95*ds.length)].toFixed(3),'max',ds.at(-1).toFixed(3))
