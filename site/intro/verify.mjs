// node verify.mjs [path/to/approved/intro]
// Read-only regression against the published-to-review scene source. No browser dependencies.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {createContext,runInContext} from 'node:vm'
import {createHash} from 'node:crypto'

const here=fileURLToPath(new URL('.',import.meta.url))
const reference=process.argv[2]?resolve(process.argv[2]):resolve(here,'reference/intro')
assert.notEqual(reference,resolve(here,'intro'),'Use the approved source as the reference')
const box={width:160,height:90}
function load(dir){
 const scene={}
 const context=createContext({Math,TeXCast:{component(name,c){
  assert.equal(name,'thermo-take')
  scene.c=c
 }}})
 for(const name of ['backend.js','letters.js','scene.js']){
  const filename=join(dir,name)
  runInContext(readFileSync(filename,'utf8'),context,{filename})
 }
 // Record the projection used by the reference without changing its return value.
 const gamma=context.TK.gamma
 context.TK.gamma=f=>{
  const result=gamma(f)
  scene.view=result.c
  return result
 }
 scene.path=context.TK.gammaStirling({lead:90})
 scene.svg=(time,phase)=>scene.c.svg(phase===undefined?{time}:{time,phase},box)
 return scene
}
const approved=load(reference),live=load(join(here,'intro'))
const digest=createHash('sha256')
function identical(original,actual,where){
 const a=Buffer.from(original,'utf8'),b=Buffer.from(actual,'utf8')
 if(!a.equals(b)){
  let n=0
  while(n<a.length&&n<b.length&&a[n]===b[n])n++
  assert.fail(where+' differs at byte '+n+'\nexpected '+a.subarray(n,n+90)+'\nreceived '+b.subarray(n,n+90))
 }
}
for(let i=0;i<=900;i++){
 const t=i/30,baseline=approved.svg(t)
 identical(baseline,live.svg(t),'Unmodified frame '+i+' at '+t+' s')
 digest.update(baseline)
}
console.log('PASS 901 byte-identical default SVGs (0–30 s, inclusive, 30 Hz), concatenated UTF-8 SHA-256',digest.digest('hex'))

const near=(a,b,msg,tol=1e-8)=>assert(Math.abs(a-b)<tol,msg+': '+a+' vs '+b)
const xy=p=>p.join(' ')
const drive=approved.path
const initial=approved.c.gas(0)
const attrs=s=>Object.fromEntries([...s.matchAll(/([\w-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]))
const camera=svg=>svg.match(/transform="(translate\([^)]+\) scale\([^)]+\) translate\([^)]+\))"/)?.[1]
// At fixed time, change only the phase. Inspect the emitted geometry, not just the API.
function checkOpening(t,u,s,svg,view){
 const lift=approved.c.liftAt(t,s.power)
 const V=(8+46*lift)*.046,T=300+210*(1-s.power),P=8.31446261815324*T/(30*V)
 const a=live.c.gas(t,u)
 near(a.T,T,'temperature');near(a.V,V,'volume');near(a.P,P,'pressure')
 const rod=svg.match(/<g class="rod"><path d="M([^"]+)"/)
 assert(rod,'opening linkage absent')
 const [wx,wy,,py]=rod[1].split(/[L ]/).map(Number)
 const [x,y]=view.pt([-167+46*lift,-126,0])
 near(wx,x,'piston x');near(wy,y,'piston y')
 if(t<=4.76)near(wy,py,'horizontal rod')
 if(t<4.15){
  const sizes=[Math.sqrt(P/initial.P),V/initial.V,1,1,1,(T/initial.T)**.8]
  // Soft limits on the two extreme glyph sizes outside filmed values.
  if(sizes[0]>1.8)sizes[0]=1.8-.28*Math.expm1((1.8-sizes[0])/.28)
  if(sizes[1]<.51)sizes[1]=.51+.13*Math.expm1((sizes[1]-.51)/.13)
  const glyphs=[...svg.matchAll(/translate\(([^ ]+) 109\) scale\(([^)]+)\) translate\(([^ ]+) 341\)/g)]
  assert.equal(glyphs.length,6,'equation glyph count')
  glyphs.forEach((m,i)=>near(+m[2],.13*sizes[i],'scale of '+'PV=nRT'[i]))
  near(+glyphs[5][1],921,'T x pivot');near(+glyphs[5][3],-4651,'T local center')
 }
}
function checkEngine(t,u,s,svg,view){
 const joints=[...svg.matchAll(/<g class="crank-link">([\s\S]*?)<\/g>/g)]
 assert.equal(joints.length,2,'visible crank pair')
 const hubs=new Set()
 for(const [,body] of joints){
  const nodes=[...body.matchAll(/<(?:path|circle)\b[^>]*>/g)].map(m=>attrs(m[0]))
  const find=name=>nodes.find(n=>n.class===name)
  const point=name=>{const a=find(name);return a.cx+' '+a.cy}
  const hub=point('crank-hub'),pin=point('crank-pin'),power=hub===xy(view.pt([0,-126,0]))
  const y=power?-126:14,theta=(u+(power?0:1))*Math.PI/2,len=power?144:102
  const px=-23*Math.cos(theta),pz=23*Math.sin(theta)
  const wrist=xy(view.pt([px-Math.sqrt(len**2-pz**2),y,0]))
  assert.equal(hub,xy(view.pt([0,y,0])),'shaft hub')
  assert.equal(pin,xy(view.pt([px,y,pz])),'quarter-turn crank pin')
  assert.equal(find('crank-web').d,'M'+hub+'L'+pin,'crank web')
  assert.equal(find('connecting-rod').d,'M'+pin+'L'+wrist,'pin to wrist')
  hubs.add(hub)
 }
 assert.equal(hubs.size,2)
 if(t>=8.15){
  const [x,y]=approved.c.loopPoint(s)
  const dot=svg.match(/<circle cx="([^"]+)" cy="([^"]+)" r="9" fill="#ffcf55"/)
  assert(dot,'P–v tracking marker')
  near(+dot[1],x,'marker x',.00051);near(+dot[2],y,'marker y',.00051)
 }
}
const phases=[0,3.999,2,1,3,...Array.from({length:32},(_,i)=>(i+.5)/8)]
for(const t of [.8,3.85,4.45,6.1,8.6,10.45,13.15]){
 const original=approved.svg(t),view=approved.view,fixed=camera(original)
 assert(fixed,'reference camera missing')
 const unique=new Set()
 for(const u of phases){
  const svg=live.svg(t,u),s=drive.at(u),g=live.c.phase(u)
  assert(!/NaN|undefined|Infinity/.test(svg))
  assert.equal(camera(svg),fixed,'camera moved at '+t+' s, phase '+u)
  for(const key of ['angle','power','displacer','P','v','T'])near(g[key],s[key],key)
  if(t<6.8)checkOpening(t,u,s,svg,view)
  if(t>=5.8)checkEngine(t,u,s,svg,view)
  unique.add(svg)
 }
 assert(unique.size>=17,'insufficient phase variation')
 identical(original,live.svg(t),'After phase release at '+t)
}
for(const t of [0,6,14,17,21,26,30])identical(approved.svg(t),live.svg(t),'After scrub at '+t)
console.log('PASS',phases.length*7,'paused samples: fixed camera, opening P/V/T, glyphs and wrist, both crank joints, P–v marker and release')

// Keep P and V legible while T remains stationary and grows monotonically.
for(const time of [0,3.7,3.92,4.2,4.55]){
 let last=null
 for(let i=0;i<=100;i++){
  const svg=live.svg(time,2+i/50)
  const glyphs=[...svg.matchAll(/translate\(([^ ]+) 109\) scale\(([^)]+)\) translate\(([^ ]+) 341\)/g)]
  const [p,v,,,,T]=glyphs.map(m=>+m[2]/.13)
  assert(glyphs.length===6&&p<=2.08&&v>=.38&&+glyphs[5][1]===921)
  if(last)assert(p>last.p&&v<last.v&&T>last.T)
  last={p,v,T}
 }
}
console.log('PASS 505 extra manual positions, monotone P, V and T scales, readable limits and fixed T pivot')
