// Event-driven hard discs in one inertial frame. Consistent caller units.
import { sweepBalls, sweepSegment } from './vendor/cmkit-contact/contacts.js';
import { resolveContact } from './vendor/cmkit-contact/response.js';
const MAX_PARTICLES=256, EPS=Number.EPSILON;
const valid=(ok,message)=>{if(!ok)throw new RangeError(message)};
const bounded=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
const dense=x=>Array.isArray(x)&&Array.from({length:x.length},(_,i)=>Object.hasOwn(x,i)).every(Boolean);
const vec=x=>Array.isArray(x)&&x.length===2&&dense(x)&&x.every(Number.isFinite);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const clone=s=>({box:[...s.box],t:s.t,particles:s.particles.map(p=>({...p,x:[...p.x],v:[...p.v]})),partition:s.partition?{...s.partition}:null,...(s.aperture?{aperture:[...s.aperture]}:{})});
const tolerance=s=>64*EPS*Math.max(...s.box);
const opening=s=>s.aperture!==undefined;
const segmentOffset=(p,w,lo,hi)=>[p.x[0]-w,p.x[1]-Math.max(lo,Math.min(hi,p.x[1]))];
function clearRight(p,w,h,ap,tol){
 return Math.hypot(...segmentOffset(p,w,0,ap[0]))>=p.r-tol&&Math.hypot(...segmentOffset(p,w,ap[1],h))>=p.r-tol;
}
function validateState(s){
 valid(s&&vec(s.box)&&s.box.every(v=>bounded(v,1e-3,1e3))&&bounded(s.t,0,1e12),'Invalid box or time');
 valid(Array.isArray(s.particles)&&s.particles.length<=MAX_PARTICLES&&dense(s.particles),'Expected at most 256 particles');
 const [w,h]=s.box,tol=tolerance(s),q=s.partition,ap=s.aperture;
 if(opening(s))valid(q===null&&vec(ap)&&ap[0]>tol&&ap[1]<h-tol&&ap[1]-ap[0]>2*tol,'Invalid aperture or concurrent partition');
 const ids=new Set();
 if(q!==null)valid(q&&bounded(q.m,1e-6,1e6)&&bounded(q.v,-1e8,1e8)&&bounded(q.min,0,w)&&bounded(q.max,0,w)&&q.min<q.max&&bounded(q.x,q.min-tol,q.max+tol),'Invalid partition or stops');
 for(const p of s.particles){
  valid(p&&bounded(p.m,1e-6,1e6)&&bounded(p.r,1e-6,Math.min(w,h)/2)&&2*p.r<Math.min(w,h)&&vec(p.x)&&vec(p.v)&&p.v.every(v=>Math.abs(v)<=1e8)&&Number.isInteger(p.species)&&p.species>=0&&p.species<=255&&(q?[-1,1].includes(p.side):p.side===0),'Invalid hard disc, species or side');
  valid(p.x[0]>=p.r-tol&&p.x[0]<=(ap?w:w-p.r)+tol&&p.x[1]>=p.r-tol&&p.x[1]<=h-p.r+tol,'Disc outside outer wall');
  if(ap){valid(Number.isInteger(p.id)&&p.id>=0&&p.id<=0xffffffff&&!ids.has(p.id),'Invalid or repeated particle ID');ids.add(p.id);valid(clearRight(p,w,h,ap,tol),'Disc intersects solid right wall or aperture rim')}
  if(q)valid(p.side*(p.x[0]-q.x)>=p.r-tol,'Disc intersects partition or wrong side');
 }
 for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){const a=s.particles[i],b=s.particles[j];if(a.side===b.side)valid(Math.hypot(...sub(a.x,b.x))>=a.r+b.r-tol,'Overlapping discs')}
}
function totals(s){let energy=0,px=0,py=0;for(const p of s.particles){energy+=p.m*dot(p.v,p.v)/2;px+=p.m*p.v[0];py+=p.m*p.v[1]}if(s.partition){const p=s.partition;energy+=p.m*p.v*p.v/2;px+=p.m*p.v}return {energy,momentum:[px,py]}}
function candidates(s,dt,stepDuration){
 const ans=[],[w,h]=s.box,q=s.partition,tol=tolerance(s),ap=s.aperture;
 const add=(gap,closing,kind,i,j,n,wall)=>{if(closing<=0)return;let time=Math.max(0,gap)/closing;
  if(time>dt&&gap-closing*dt<=tol&&time-dt<=64*EPS*Math.max(stepDuration,time))time=dt;
  if(time<=dt)ans.push({time,kind,i,j,n,wall})};
 s.particles.forEach((p,i)=>{
  add(p.x[0]-p.r,-p.v[0],'wall',i,-1,[1,0],0);
  if(!ap)add(w-p.r-p.x[0],p.v[0],'wall',i,-1,[-1,0],1);
  else {
   if(p.v[0]>0){
    const t=Math.max(0,w-p.r-p.x[0])/p.v[0],y=p.x[1]+t*p.v[1];
    if(y<=ap[0]||y>=ap[1])add(w-p.r-p.x[0],p.v[0],'wall',i,-1,[-1,0],1);
    const e=Math.max(0,w-p.x[0])/p.v[0],ey=p.x[1]+e*p.v[1];
    if(ey>=ap[0]+p.r-tol&&ey<=ap[1]-p.r+tol)add(w-p.x[0],p.v[0],'escape',i,-1,[1,0],-1);
   }
   for(let k=0;k<2;k++){
    const tip=[w,ap[k]],b={x:tip,v:[0,0],r:0},near=unsnappedNearGraze(p,b,dt);
    const hit=near===false?null:near??sweepSegment(p,{start:tip,end:tip},dt);
    if(hit&&dot(p.v,hit.normal)<0){const y=p.x[1]+hit.time*p.v[1];if(k===0?y>ap[k]:y<ap[k])ans.push({time:hit.time,kind:'rim',i,j:-1,n:hit.normal,wall:k})}
   }
  }
  add(p.x[1]-p.r,-p.v[1],'wall',i,-1,[0,1],2);add(h-p.r-p.x[1],p.v[1],'wall',i,-1,[0,-1],3);
  if(q)add(p.side*(p.x[0]-q.x)-p.r,-p.side*(p.v[0]-q.v),'partition',i,-1,[p.side,0],p.side===-1?0:1);
 });
 if(q){add(q.x-q.min,-q.v,'stop',-1,-1,[1,0],0);add(q.max-q.x,q.v,'stop',-1,-1,[-1,0],1)}
 for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){
  const a=s.particles[i],b=s.particles[j];if(a.side!==b.side)continue;const near=unsnappedNearGraze(a,b,dt),hit=near===false?null:near??sweepBalls(a,b,dt);
  if(hit&&dot(sub(a.v,b.v),hit.normal)<0)ans.push({time:hit.time,kind:'pair',i,j,n:hit.normal,wall:-1});
 }
 const order={wall:0,stop:1,partition:2,pair:3,rim:4,escape:5};return ans.sort((a,b)=>a.time-b.time||order[a.kind]-order[b.kind]||a.i-b.i||a.j-b.j||a.wall-b.wall);
}
function resources(e){return e.kind==='pair'?[e.i,e.j]:e.kind==='partition'?[e.i,-1]:e.kind==='stop'?[-1]:[e.i]}
function shares(a,b){return resources(a).some(i=>resources(b).includes(i))}
// Conservative contact graph: a shared touching constraint is unresolved even
// if it is stationary or separating before the proposed impulse.
function touching(s){
 const out=[],[w,h]=s.box,q=s.partition,tol=tolerance(s),ap=s.aperture;
 const add=(gap,kind,i,j,n,wall)=>{if(gap<=tol)out.push({time:0,kind,i,j,n,wall})};
 s.particles.forEach((p,i)=>{
  add(p.x[0]-p.r,'wall',i,-1,[1,0],0);
  if(!ap||p.x[1]<=ap[0]||p.x[1]>=ap[1])add(w-p.r-p.x[0],'wall',i,-1,[-1,0],1);
  else{
   for(let k=0;k<2;k++){const x=sub(p.x,[w,ap[k]]),d=Math.hypot(...x);add(d-p.r,'rim',i,-1,x.map(v=>v/d),k)}
   if(p.x[1]>=ap[0]+p.r-tol&&p.x[1]<=ap[1]-p.r+tol)add(w-p.x[0],'escape',i,-1,[1,0],-1);
  }
  add(p.x[1]-p.r,'wall',i,-1,[0,1],2);add(h-p.r-p.x[1],'wall',i,-1,[0,-1],3);
  if(q)add(p.side*(p.x[0]-q.x)-p.r,'partition',i,-1,[p.side,0],p.side===-1?0:1);
 });
 if(q){add(q.x-q.min,'stop',-1,-1,[1,0],0);add(q.max-q.x,'stop',-1,-1,[-1,0],1)}
 for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){
  const a=s.particles[i],b=s.particles[j];if(a.side!==b.side)continue;
  const x=sub(a.x,b.x),d=Math.hypot(...x);
  add(d-a.r-b.r,'pair',i,j,x.map(v=>v/d),-1);
 }
 return out;
}
const sameContact=(a,b)=>a.kind===b.kind&&a.i===b.i&&a.j===b.j&&a.wall===b.wall;
function pressure(v,elapsed,length){
 if(elapsed===0)return null;
 if(v===0)return 0;
 const p=(v/length)/elapsed;
 valid(Number.isFinite(p),'Unrepresentable pressure; increase interval or rescale units');
 return p;
}
// The vendor deliberately snaps near tangency. Recover a strictly positive
// stored-coordinate chord rather than silently erase a resolved near-graze.
function unsnappedNearGraze(a,b,dt){
 const x=sub(a.x,b.x),v=sub(a.v,b.v),r=a.r+b.r,speed=Math.hypot(...v);
 if(!speed)return null;
 const scale=Math.max(...v.map(Math.abs)),scaled=v.map(z=>z/scale),length=Math.hypot(...scaled),u=scaled.map(z=>z/length);
 const along=-dot(x,u),cross=x[0]*u[1]-x[1]*u[0],miss=Math.abs(cross);
 if(v[0]!==0&&v[1]!==0){
  // Both products in the projected cross can be large and nearly cancel.
  // Guard at the input-coordinate scale (not radius scale), covering the
  // two subtractions, scaled velocity normalization, products and sum.
  const band=128*EPS*(Math.abs(a.x[0])+Math.abs(a.x[1])+Math.abs(b.x[0])+Math.abs(b.x[1])+r);
  if(Math.abs(miss-r)<=band){
   const bound=Math.sqrt(band)*Math.sqrt(2*r+band);
   // Only skip when even the earliest plausible contact lies strictly
   // beyond the interval, or the closest point is definitely behind.
   const travel=speed*dt;
   valid(along+band<0||along-bound-band>travel*(1+128*EPS),
     'Unresolved near-tangent pair; rescale or use higher precision');
   return false;
  }
  return null;
 }
 if(Math.hypot(...x)<=r||along<=0||Math.abs(miss-r)>16*EPS*r)return null;
 // Axis-aligned subtraction of stored operands: two-difference/sum residual
 // captures a rounded-away perpendicular gap or radius increment.
 const k=v[0]===0?0:1,aa=a.x[k],bb=b.x[k],d=aa-bb,z=d-aa,derr=(aa-(d-z))-(bb+z);
 const rr=r-a.r,rerr=(a.r-(r-rr))+(b.r-rr);
 const gap=(r-Math.abs(d))+(rerr-Math.sign(d)*derr);
 if(gap<=0)return false;
 const half=Math.sqrt(gap)*Math.sqrt(r+Math.abs(d));let time=(along-half)/speed;
 if(time>dt&&time-dt<=16*EPS*Math.max(dt,time))time=dt;
 if(time<0||time>dt)return false;
 const c=[cross*u[1]-half*u[0],-cross*u[0]-half*u[1]],n=Math.hypot(...c);
 return {time,normal:c.map(z=>z/n)};
}
function drift(s,dt,err){
 if(dt===0)return;
 const add=(x,d,i,k)=>{const u=d-err[i][k],v=x+u;err[i][k]=(v-x)-u;return v};
 s.particles.forEach((p,i)=>{for(let k=0;k<2;k++)p.x[k]=add(p.x[k],dt*p.v[k],i,k)});
 if(s.partition)s.partition.x=add(s.partition.x,dt*s.partition.v,s.particles.length,0);
}
export function advanceMolecularGas(initial,dt,maxEvents=10000){
 validateState(initial);valid(bounded(dt,0,1e3)&&Number.isInteger(maxEvents)&&maxEvents>=1&&maxEvents<=10000&&initial.t+dt<=1e12&&(dt===0||initial.t+dt>initial.t),'Invalid duration or event budget');
 const s=clone(initial),before=totals(s),events=[],wallImpulse=[0,0,0,0],partitionImpulse=[0,0],boundaryMomentum=[0,0],escaped=[],rimImpulse=[0,0];
 let escapedEnergy=0,escapedMomentum=[0,0];
 const tag=e=>s.aperture?{...e,id:e.i<0?null:s.particles[e.i].id,otherId:e.j<0?null:s.particles[e.j].id}:e;
 const driftError=Array.from({length:s.particles.length+1},()=>[0,0]);
 let elapsed=0,elapsedError=0,status='complete',tie=[];
 while(dt>0&&elapsed<=dt){
  const rem=dt-elapsed,cs=candidates(s,rem,dt);
  if(!cs.length){drift(s,rem,driftError);elapsed=dt;s.t=initial.t+elapsed;break}
  if(events.length>=maxEvents){status='budget';break}
  const first=cs[0],conflict=[];
  drift(s,first.time,driftError);if(first.time>0){const d=first.time-elapsedError,next=elapsed+d;elapsedError=(next-elapsed)-d;elapsed=Math.min(dt,Math.max(elapsed,next))}s.t=initial.t+elapsed;
  for(const e of touching(s)){if(shares(first,e)&&!sameContact(first,e)&&!conflict.some(c=>sameContact(c,e)))conflict.push({...e,time:first.time})}
  if(conflict.length){status='ambiguous';tie=[first,...conflict].map(tag);break}
  let impulse,event=tag(first);
  if(first.kind==='escape'){
   const p=s.particles[first.i];p.x[0]=s.box[0];const energy=p.m*dot(p.v,p.v)/2,momentum=p.v.map(v=>p.m*v);escapedEnergy+=energy;momentum.forEach((v,k)=>escapedMomentum[k]+=v);
   escaped.push({...p,x:[...p.x],v:[...p.v],time:s.t,elapsed,energy,momentum,speed:Math.hypot(...p.v)});s.particles.splice(first.i,1);driftError.splice(first.i,1);impulse=[0,0];
  }else if(first.kind==='stop'){const q=s.partition,old=q.v;q.x=first.wall===0?q.min:q.max;driftError[s.particles.length][0]=0;q.v=-q.v;impulse=[q.m*(q.v-old),0];boundaryMomentum[0]+=impulse[0]}
  else{
   const a=s.particles[first.i],old=[...a.v];
   if(first.kind==='wall'){const k=Math.floor(first.wall/2);a.x[k]=first.wall%2===0?a.r:s.box[k]-a.r;driftError[first.i][k]=0;}
   const b=first.kind==='pair'?s.particles[first.j]:first.kind==='partition'?{m:s.partition.m,x:[s.partition.x,0],v:[s.partition.v,0]}:null;
   const out=resolveContact(a,b,{normal:first.n,depth:0},{restitution:1,friction:0});
   s.particles[first.i]=out.a;impulse=out.a.v.map((v,k)=>a.m*(v-old[k]));
   if(first.kind==='pair')s.particles[first.j]=out.b;
   else if(first.kind==='partition'){s.partition.v=out.b.v[0];partitionImpulse[first.wall]+=Math.abs(impulse[0])}
   else{if(first.kind==='rim')rimImpulse[first.wall]+=Math.hypot(...impulse);else wallImpulse[first.wall]+=Math.hypot(...impulse);boundaryMomentum[0]+=impulse[0];boundaryMomentum[1]+=impulse[1]}
  }
  events.push({...event,time:s.t,elapsed,impulse});validateState(s);
 }
 validateState(s);const after=totals(s),lengths=[s.box[1],s.aperture?s.aperture[0]+s.box[1]-s.aperture[1]:s.box[1],s.box[0],s.box[0]];
 return {state:s,elapsed,remaining:dt-elapsed,status,tie,events,wallImpulse,partitionImpulse,boundaryMomentum,energyChange:after.energy-before.energy,
  momentumResidual:after.momentum.map((v,i)=>v+escapedMomentum[i]-before.momentum[i]-boundaryMomentum[i]),wallPressure:wallImpulse.map((v,i)=>pressure(v,elapsed,lengths[i])),
  partitionPressure:partitionImpulse.map(v=>pressure(v,elapsed,s.box[1])),...(s.aperture?{escaped,escapedEnergy,escapedMomentum,rimImpulse,energyResidual:after.energy+escapedEnergy-before.energy,countResidual:s.particles.length+escaped.length-initial.particles.length}:{})};
}
// Thermal energy kT in chosen energy units. Positions distributed on a grid;
// xorshift32 + Box-Muller samples independent Maxwell components.
export function prepareMolecularGas({box,groups,partition=null,seed=1}){
 valid(vec(box)&&box.every(v=>bounded(v,1e-3,1e3))&&Array.isArray(groups)&&groups.length>=1&&groups.length<=256&&dense(groups)&&Number.isInteger(seed)&&seed>=1&&seed<=0xffffffff,'Invalid preparation');
 const q=partition?{...partition}:null;if(q)validateState({box,t:0,particles:[],partition:q});
 let rng=seed>>>0;const uniform=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return ((rng>>>0)+.5)/4294967296};
 const particles=[];
 for(const side of q?[-1,1]:[0]){
  const all=groups.filter(g=>g?.side===side);
  for(const g of all)valid(Number.isInteger(g.count)&&g.count>=0&&g.count<=MAX_PARTICLES&&bounded(g.m,1e-6,1e6)&&bounded(g.r,1e-6,Math.min(...box)/2)&&bounded(g.kT,0,1e6)&&Number.isInteger(g.species)&&g.species>=0&&g.species<=255,'Invalid species preparation');
  const gs=all.filter(g=>g.count>0);
  const count=gs.reduce((n,g)=>n+g.count,0);if(!count)continue;valid(count+particles.length<=MAX_PARTICLES,'Too many particles');
  const lo=side===1?q.x:0,hi=side===-1?q.x:box[0],diam=2*Math.max(...gs.map(g=>g.r)),maxNx=Math.floor((hi-lo)/diam),maxNy=Math.floor(box[1]/diam);
  valid(maxNx>=1&&maxNy>=1&&maxNx*maxNy>=count,'Particles do not fit on preparation grid');
  const nx=Math.max(Math.ceil(count/maxNy),Math.min(maxNx,count,Math.ceil(Math.sqrt(count*(hi-lo)/box[1])))),ny=Math.ceil(count/nx);
  let i=0;for(const g of gs)for(let j=0;j<g.count;j++,i++){
   const u=uniform(),v=uniform(),speed=Math.sqrt(-2*Math.log(u)*g.kT/g.m),theta=2*Math.PI*v;
   particles.push({m:g.m,r:g.r,x:[lo+(i%nx+.5)*(hi-lo)/nx,(Math.floor(i/nx)+.5)*box[1]/ny],v:[speed*Math.cos(theta),speed*Math.sin(theta)],species:g.species,side});
  }
 }
 valid(groups.every(g=>(q?[-1,1]:[0]).includes(g?.side)),'Invalid preparation side');
 const state={box:[...box],t:0,particles,partition:q};validateState(state);return state;
}
export function molecularGasObservables(state){
 validateState(state);const groups=[];
 for(const side of state.partition?[-1,1]:[0]){
  const ps=state.particles.filter(p=>p.side===side),mass=ps.reduce((s,p)=>s+p.m,0);
  const momentum=[0,1].map(k=>ps.reduce((s,p)=>s+p.m*p.v[k],0)),com=mass?momentum.map(v=>v/mass):[0,0];
  const energy=ps.reduce((s,p)=>s+p.m*dot(p.v,p.v)/2,0),thermal=ps.reduce((s,p)=>{const v=sub(p.v,com);return s+p.m*dot(v,v)/2},0);
  const area=(side===-1?state.partition.x:side===1?state.box[0]-state.partition.x:state.box[0])*state.box[1];
  groups.push({side,count:ps.length,mass,momentum,energy,thermalEnergy:thermal,kT:ps.length?energy/ps.length:null,kTWithoutCOM:ps.length>1?thermal/(ps.length-1):null,idealPressure:area>0?energy/area:null,area,
   species:[...new Set(ps.map(p=>p.species))].sort((a,b)=>a-b).map(species=>({species,count:ps.filter(p=>p.species===species).length}))});
 }
 return {...totals(state),groups};
}
export function molecularSpeedHistogram(state,edges){
 validateState(state);valid(Array.isArray(edges)&&edges.length>=2&&edges.length<=257&&dense(edges)&&edges.every((v,i)=>Number.isFinite(v)&&v>=0&&(!i||v>edges[i-1])),'Invalid speed bin edges');
 const counts=Array(edges.length-1).fill(0);let below=0,above=0;
 for(const p of state.particles){const v=Math.hypot(...p.v);if(v<edges[0])below++;else if(v>=edges.at(-1))above++;else counts[edges.findIndex(x=>x>v)-1]++;}
 return {edges:[...edges],counts,below,above};
}

// Sequential hard-core rejection preparation, uniform proposals in the
// accessible centre domain; many-body joint equilibrium is not asserted.
export function prepareEffusionGas({box,aperture,groups,seed=1}){
 valid(vec(aperture),'Expected a dense finite aperture vector');
 const s={box,t:0,particles:[],partition:null,aperture};validateState(s);
 valid(Array.isArray(groups)&&groups.length>=1&&groups.length<=256&&dense(groups)&&Number.isInteger(seed)&&seed>=1&&seed<=0xffffffff,'Invalid effusion preparation');
 let rng=seed>>>0;const uniform=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return ((rng>>>0)+.5)/4294967296};
 const [w,h]=box;
 for(const g of groups){
  valid(g&&g.side===0&&Number.isInteger(g.count)&&g.count>=0&&g.count<=256&&s.particles.length+g.count<=256&&bounded(g.m,1e-6,1e6)&&bounded(g.r,1e-6,Math.min(w,h)/2)&&2*g.r<Math.min(w,h)&&bounded(g.kT,0,1e6)&&Number.isInteger(g.species)&&g.species>=0&&g.species<=255,'Invalid effusion group');
  for(let j=0;j<g.count;j++){
   let p=null;for(let attempt=0;attempt<10000;attempt++){
    const a={m:g.m,r:g.r,x:[g.r+(w-g.r)*uniform(),g.r+(h-2*g.r)*uniform()],v:[0,0],side:0,species:g.species,id:s.particles.length};
    if(clearRight(a,w,h,aperture,0)&&s.particles.every(b=>Math.hypot(...sub(a.x,b.x))>=a.r+b.r)){p=a;break}
   }
   valid(p,'Effusion preparation packing budget exhausted');
   const u=uniform(),v=uniform(),speed=Math.sqrt(-2*Math.log(u)*g.kT/g.m),theta=2*Math.PI*v;p.v=[speed*Math.cos(theta),speed*Math.sin(theta)];s.particles.push(p);
  }
 }
 validateState(s);return {state:clone(s),nextSeed:rng>>>0};
}
export function molecularEffusionSummary(frame,edges){
 const {state,escaped,elapsed}=frame;validateState(state);valid(state.aperture&&Array.isArray(escaped)&&dense(escaped)&&bounded(elapsed,0,1e3),'Invalid effusion frame');
 // The same half-open bins for current bulk and escaped populations.
 const bulk=molecularSpeedHistogram(state,edges),counts=Array(edges.length-1).fill(0);let below=0,above=0;
 const species=new Map(),row=p=>{if(!species.has(p.species))species.set(p.species,{species:p.species,remaining:0,escaped:0,energy:0,momentum:[0,0]});return species.get(p.species)};
 for(const p of state.particles)row(p).remaining++;
 for(const p of escaped){valid(p&&Number.isFinite(p.speed)&&p.speed>=0&&Number.isFinite(p.energy)&&p.energy>=0&&vec(p.momentum)&&Number.isInteger(p.species)&&p.species>=0&&p.species<=255,'Invalid escaped record');const z=row(p);z.escaped++;z.energy+=p.energy;p.momentum.forEach((v,k)=>z.momentum[k]+=v);if(p.speed<edges[0])below++;else if(p.speed>=edges.at(-1))above++;else counts[edges.findIndex(v=>v>p.speed)-1]++}
 const length=state.aperture[1]-state.aperture[0];
 return {bulk,escaped:{edges:[...edges],counts,below,above},species:[...species.values()].sort((a,b)=>a.species-b.species).map(r=>({...r,meanEscapedEnergy:r.escaped?r.energy/r.escaped:null,flux:elapsed>0?pressure(r.escaped,elapsed,length):null}))};
}

// Dilute Maxwellian initial effusion reference, dimension 2 or 3.
// The density is per area (2D) or volume (3D), flux per opening length/area.
export function idealEffusionReference(numberDensity,kT,m,dimension=2){
 valid(bounded(numberDensity,0,1e12)&&bounded(kT,0,1e6)&&bounded(m,1e-6,1e6)&&[2,3].includes(dimension),'Invalid effusion reference');
 const sigma=Math.sqrt(kT)/Math.sqrt(m);
 return {dimension,flux:numberDensity*sigma/Math.sqrt(2*Math.PI),bulkMeanEnergy:dimension*kT/2,meanEscapedEnergy:kT>0?(dimension+1)*kT/2:null};
}
// Density in dimensionless z=v*sqrt(m/kT), not in physical speed.
export function effusionScaledSpeedDensity(z,dimension=2){
 valid(Number.isFinite(z)&&z>=0&&[2,3].includes(dimension),'Invalid scaled speed');
 if(z===0||z>40)return 0;
 return (dimension===2?Math.sqrt(2/Math.PI):.5)*z**dimension*Math.exp(-z*z/2);
}
