// Closed, bounded 3D hard-sphere gas. Consistent caller units.
import { sweepBalls } from './vendor/cmkit-contact/contacts.js';
import { resolveContact } from './vendor/cmkit-contact/response.js';
const E=Number.EPSILON;
const require=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const dense=a=>Array.isArray(a)&&Array.from({length:a.length},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const vec=a=>dense(a)&&a.length===3&&a.every(Number.isFinite);
const bound=(x,l,h)=>Number.isFinite(x)&&x>=l&&x<=h;
const resolvedSpeed=x=>x===0||Math.abs(x)>=1e-100;
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const norm=a=>Math.hypot(...a);
const scale=(a,x)=>a.map(v=>v*x);
const same=(a,b)=>a.i===b.i&&a.j===b.j&&a.wall===b.wall;
const shares=(a,b)=>a.i===b.i||a.i===b.j||a.j>=0&&(a.j===b.i||a.j===b.j);
// Exact expansion of stored bounded binary64 sums/products (non-underflowing
// geometric terms). Tiny product tails below subnormal cannot change a
// resolvable geometric sign in the admitted radius/box range.
function grow(a,b){let q=b,o=[];for(const x of a){const z=q+x,bv=z-q,y=(q-(z-bv))+(x-bv);if(y)o.push(y);q=z}if(q)o.push(q);return o}
const sum=(a,b)=>b.reduce(grow,a);
function prod(a,b){const p=a*b,ca=134217729*a,cb=134217729*b,ah=ca-(ca-a),bh=cb-(cb-b),al=a-ah,bl=b-bh;const e=((ah*bh-p)+ah*bl+al*bh)+al*bl;return [e,p]}
const mul=(a,b)=>a.reduce((o,x)=>b.reduce((z,y)=>sum(z,prod(x,y)),o),[]);
const esign=a=>Math.sign(a[a.length-1]??0);
const val=a=>a.reduce((x,y)=>x+y,0);
const diff=(x,y)=>sum([x],[-y]);
function radial(a,c,t){let z=[];for(let k=0;k<3;k++){const x=sum(diff(a.x[k],c.x[k]),mul(diff(a.v[k],c.v[k]),[t]));z=sum(z,mul(x,x))}const r=sum([a.r],[c.r]);return sum(z,mul(r,r).map(x=>-x))}
function approach(a,c){let z=[];for(let k=0;k<3;k++)z=sum(z,mul(diff(a.x[k],c.x[k]),diff(a.v[k],c.v[k])));return val(z)}
function anchor(s,p,k,from){const speed=Math.abs(p.v[k]),w=p.v[k]>0;return {g:w?sum(diff(s.box[k],p.r),[-p.x[k]]):diff(p.x[k],p.r),width:sum([s.box[k]],[-2*p.r]),speed,from,hits:0}}
function wallEnd(a,t){return esign(sum(sum(a.g,mul(a.width,[a.hits])),mul(diff(t,a.from),[-a.speed])))}
const tol=s=>128*E*Math.max(...s.box);
const gaps=(p,s,k)=>[p.x[k]-p.r,s.box[k]-p.r-p.x[k]];
function validate(s){
 require(s&&vec(s.box)&&s.box.every(x=>bound(x,.01,100))&&bound(s.t,0,1e8)&&dense(s.particles)&&s.particles.length<=128,'Invalid 3D box/time/count');
 const ids=new Set(),b=tol(s);
 for(const p of s.particles){
  require(p&&Number.isSafeInteger(p.id)&&p.id>=0&&!ids.has(p.id)&&Number.isInteger(p.species)&&p.species>=0&&p.species<=255&&bound(p.m,1e-4,1e4)&&bound(p.r,1e-5,Math.min(...s.box)/2)&&2*p.r<Math.min(...s.box)&&vec(p.x)&&vec(p.v)&&p.v.every(x=>Math.abs(x)<=1e4&&resolvedSpeed(x)),'Invalid sphere');
  require(bound(p.flightLength,0,1e12)&&bound(p.flightTime,0,1e8)&&typeof p.flightKnown==='boolean','Invalid flight history');
  ids.add(p.id);
  for(let k=0;k<3;k++)require(gaps(p,s,k).every(g=>g>=-b)&&(s.t!==0||esign(diff(p.x[k],p.r))>=0&&esign(sum(diff(s.box[k],p.r),[-p.x[k]]))>=0),'Sphere outside box');
 }
 for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){
  const a=s.particles[i],c=s.particles[j];require(sub(a.v,c.v).every(resolvedSpeed),'Unresolved relative velocity component; rescale units');require(norm(sub(a.x,c.x))>=a.r+c.r-b&&(s.t!==0||esign(radial(a,c,0))>=0),'Overlapping spheres');
 }
}
export function initializeHardSpheres(box,particles){
 require(dense(particles),'Expected dense particles');
 const s={box:vec(box)?[...box]:box,t:0,particles:particles.map(p=>({...p,x:vec(p.x)?[...p.x]:p.x,v:vec(p.v)?[...p.v]:p.v,flightLength:0,flightTime:0,flightKnown:false}))};
 validate(s);return s;
}
function totals(s){let energy=0,momentum=[0,0,0];for(const p of s.particles){energy+=p.m*dot(p.v,p.v)/2;for(let k=0;k<3;k++)momentum[k]+=p.m*p.v[k]}return{energy,momentum}}
function contacts(s){const out=[],b=tol(s);
 s.particles.forEach((p,i)=>{for(let k=0;k<3;k++)gaps(p,s,k).forEach((g,w)=>{if(g<=b)out.push({i,j:-1,wall:2*k+w})})});
 for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){const a=s.particles[i],c=s.particles[j];if(norm(sub(a.x,c.x))-a.r-c.r<=b)out.push({i,j,wall:-1})}return out;
}
// CMKit's swept line/sphere contact; explicitly refuse uncertain projected grazing
// using the input-coordinate scale, including subtractions and normalization.
function candidates(s,dt,end,anchors){
 const out=[],b=tol(s);
 s.particles.forEach((p,i)=>{for(let k=0;k<3;k++){
  const v=p.v[k];if(v===0)continue;const w=v>0?1:0,g=gaps(p,s,k)[w],speed=Math.abs(v),t=Math.max(0,g)/speed;
  const band=128*E*Math.max(t,dt);
  if(Number.isFinite(t)&&t<=dt+band&&wallEnd(anchors[i][k],end)<=0)out.push({i,j:-1,wall:2*k+w,t:Math.min(t,dt),near:t>dt});
 }});
 for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){
  const a=s.particles[i],c=s.particles[j],x=sub(a.x,c.x),v=sub(a.v,c.v),r=a.r+c.r,d=norm(x),speed=norm(v);
  if(speed===0)continue;
  const u=scale(v,1/speed),along=-dot(x,u),miss=norm([x[1]*u[2]-x[2]*u[1],x[2]*u[0]-x[0]*u[2],x[0]*u[1]-x[1]*u[0]]);
  const band=256*E*(r+a.x.reduce((z,y)=>z+Math.abs(y),0)+c.x.reduce((z,y)=>z+Math.abs(y),0));
  const start=radial(a,c,0);
  if(esign(start)<=0){
   const n=scale(x,1/d),closing=-dot(v,n);
   const raw=approach(a,c);if(raw<0){const exact=-raw/d;require(closing>0&&Math.abs(closing-exact)<=1e-8*exact,'Unresolved initial contact approach');out.push({i,j,wall:-1,t:0,n,near:false})}
   continue;
  }
  if(along<=0||miss>r+band)continue;
  if(Math.abs(miss-r)<=band){
   const earliest=(along-Math.sqrt(band*(2*r+band))-band)/speed;
   if(earliest<=dt)throw new RangeError('Unresolved grazing pair; rescale inputs');
   continue;
  }
  // Request a geometry-conditioned extension only to recognize exact endpoints.
  const ext=128*E*dt;
  if(along>=speed*dt&&esign(radial(a,c,dt))>0)continue;
  let hit;
  if(d-r>b)hit=sweepBalls(a,c,dt+ext);
  else {
   const half=Math.sqrt((r-miss)*(r+miss)),travel=val(start)/(along+half),t=travel/speed;
   if(t<=dt+ext){const cross=[x[1]*u[2]-x[2]*u[1],x[2]*u[0]-x[0]*u[2],x[0]*u[1]-x[1]*u[0]],y=[u[1]*cross[2]-u[2]*cross[1]-half*u[0],u[2]*cross[0]-u[0]*cross[2]-half*u[1],u[0]*cross[1]-u[1]*cross[0]-half*u[2]];hit={time:t,normal:scale(y,1/norm(y))}}
  }
  if(hit&&dot(v,hit.normal)<0)out.push({i,j,wall:-1,t:Math.min(hit.time,dt),n:hit.normal,near:hit.time>dt});
 }
 return out.sort((a,b)=>a.t-b.t||a.i-b.i||a.j-b.j||a.wall-b.wall);
}
export function advanceHardSpheres(initial,dt,maxEvents=10000){
 validate(initial);require(bound(dt,0,100)&&resolvedSpeed(dt)&&initial.t+dt<=1e8&&(dt===0||initial.t+dt>initial.t)&&Number.isInteger(maxEvents)&&bound(maxEvents,1,10000),'Invalid step/budget');
 const s={box:[...initial.box],t:initial.t,particles:initial.particles.map(p=>({...p,x:[...p.x],v:[...p.v]}))};
 const events=[],flights=[],wallTerms=Array.from({length:6},()=>[]),boundaryTerms=[[],[],[]],errors=s.particles.map(()=>[0,0,0]);
 let elapsed=0,status='complete',tie=[];const anchors=s.particles.map(p=>[0,1,2].map(k=>anchor(s,p,k,0)));
 const drift=t=>{for(let i=0;i<s.particles.length;i++){const p=s.particles[i];for(let k=0;k<3;k++){const z=t*p.v[k]-errors[i][k],y=p.x[k]+z;errors[i][k]=(y-p.x[k])-z;p.x[k]=y}const distance=t*norm(p.v);require(t===0||p.flightTime+t>p.flightTime,'Unrepresentable flight time');require(distance===0||p.flightLength+distance>p.flightLength,'Unrepresentable flight distance');p.flightLength+=distance;p.flightTime+=t}require(t===0||elapsed+t>elapsed&&initial.t+elapsed+t>s.t,'Unrepresentable elapsed time');elapsed+=t;s.t=initial.t+elapsed};
 while(elapsed<dt){
  const remain=dt-elapsed,cs=candidates(s,remain,dt,anchors);if(!cs.length){drift(remain);break}
  const first=cs[0];drift(first.t);
  const touching=contacts(s),active=cs.filter(c=>c.t-first.t<=128*E*Math.max(c.t,first.t)&&touching.some(x=>same(x,c)));
  const conflict=active.some(a=>touching.some(b=>!same(a,b)&&shares(a,b)));
  // No impulse for an unresolved shared active/dormant contact. A wall event
  // just beyond the interval is accepted only if within the geometry band.
  if(conflict){status='ambiguous';tie=touching;break}
  if(!active.length){status='ambiguous';tie=[first];break}
  for(const c of touching){if(active.some(a=>same(a,c)))continue;const p=s.particles[c.i];if(c.j<0){const k=c.wall>>1,w=c.wall%2;if((w?p.v[k]>0:p.v[k]<0)&&esign(w?sum(diff(s.box[k],p.r),[-p.x[k]]):diff(p.x[k],p.r))<=0)throw new RangeError('Unresolved rounded wall handoff')}else{const q=s.particles[c.j];if(esign(radial(p,q,0))<=0&&approach(p,q)<0)throw new RangeError('Unresolved rounded pair handoff')}}
  if(events.length+active.length>maxEvents){status='budget';break}
  for(const c of active){
   const p=s.particles[c.i],v=p.v;
   if(c.j<0){const k=c.wall>>1,w=c.wall%2,imp=2*p.m*Math.abs(v[k]);p.x[k]=w?s.box[k]-p.r:p.r;errors[c.i][k]=0;p.v=[...v];p.v[k]=-v[k];anchors[c.i][k].hits++;const ip=prod(2*p.m,Math.abs(v[k]));wallTerms[c.wall]=sum(wallTerms[c.wall],ip);boundaryTerms[k]=sum(boundaryTerms[k],ip.map(x=>w?-x:x));events.push({time:s.t,id:p.id,wall:c.wall,impulse:imp})}
   else{
    const q=s.particles[c.j],n=c.n;
    for(const r of [p,q]){flights.push({id:r.id,species:r.species,length:r.flightLength,time:r.flightTime,complete:r.flightKnown});r.flightLength=0;r.flightTime=0;r.flightKnown=true}
    const ans=resolveContact(p,q,{normal:n,depth:0});p.v=ans.a.v;q.v=ans.b.v;for(const i of [c.i,c.j])anchors[i]=[0,1,2].map(k=>anchor(s,s.particles[i],k,elapsed));events.push({time:s.t,id:p.id,other:q.id,impulse:scale(sub(p.v,v),p.m)});
   }
  }
  validate(s);
 }
 if(status==='complete'&&dt>0){for(let i=0;i<s.particles.length;i++){const p=s.particles[i];for(let k=0;k<3;k++){const v=p.v[k];if(v!==0)require(esign(v>0?sum(diff(s.box[k],p.r),[-p.x[k]]):diff(p.x[k],p.r))>0,'Unresolved outward wall endpoint; rescale or shorten step')}}for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){const a=s.particles[i],b=s.particles[j];require(esign(radial(a,b,0))>0||approach(a,b)>=0,'Unresolved approaching pair endpoint')}}
 validate(s);const wallImpulse=wallTerms.map(val),boundary=boundaryTerms.map(val),deltaP=[[],[],[]];let deltaE=[];for(let i=0;i<s.particles.length;i++){const a=initial.particles[i],b=s.particles[i];for(let k=0;k<3;k++){deltaP[k]=sum(deltaP[k],mul(diff(b.v[k],a.v[k]),[a.m]));deltaE=sum(deltaE,mul(mul(diff(b.v[k],a.v[k]),sum([b.v[k]],[a.v[k]])),[a.m/2]));}}
 const areas=[s.box[1]*s.box[2],s.box[0]*s.box[2],s.box[0]*s.box[1]];
 const pressure=elapsed===0?null:wallImpulse.map((x,i)=>x===0?0:x/areas[i>>1]/elapsed);
 require(!pressure||pressure.every(Number.isFinite),'Unrepresentable pressure');
 return{state:s,elapsed,remaining:dt-elapsed,status,tie,events,flights,wallImpulse,wallPressure:pressure,energyChange:val(deltaE),momentumResidual:deltaP.map((x,i)=>val(sum(x,boundaryTerms[i].map(x=>-x)))),boundaryMomentum:boundary};
}
export function hardSphereObservables(s){
 validate(s);const groups=new Map();
 for(const p of s.particles){const g=groups.get(p.species)??{species:p.species,count:0,mass:0,energy:0,momentumTerms:[[],[],[]],speeds:[]};g.count++;g.mass+=p.m;g.energy+=p.m*dot(p.v,p.v)/2;g.speeds.push(norm(p.v));for(let k=0;k<3;k++)g.momentumTerms[k]=sum(g.momentumTerms[k],prod(p.m,p.v[k]));groups.set(p.species,g)}
 return [...groups.values()].sort((a,b)=>a.species-b.species).map(({momentumTerms,...g})=>({...g,momentum:momentumTerms.map(val),kTInertial:2*g.energy/(3*g.count)}));
}
// Completed intermolecular paths only. First observed collision closes a
// left-censored path; currently active paths are right-censored and excluded.
export function hardSphereFlightSummary(s,flights){
 validate(s);require(dense(flights),'Expected dense flight records');
 const groups=new Map(),get=k=>{if(!groups.has(k))groups.set(k,{species:k,complete:0,leftCensored:0,rightCensored:0,doubleCensored:0,completeDistance:0,completeTime:0});return groups.get(k)};
 for(const f of flights){require(f&&Number.isInteger(f.species)&&bound(f.species,0,255)&&bound(f.length,0,1e12)&&bound(f.time,0,1e8)&&typeof f.complete==='boolean','Invalid flight record');const g=get(f.species);if(f.complete){g.complete++;g.completeDistance+=f.length;g.completeTime+=f.time}else g.leftCensored++}
 for(const p of s.particles){const g=get(p.species);if(p.flightKnown)g.rightCensored++;else g.doubleCensored++}
 return [...groups.values()].sort((a,b)=>a.species-b.species).map(g=>({...g,meanFreePath:g.complete?g.completeDistance/g.complete:null,meanFreeTime:g.complete?g.completeTime/g.complete:null}));
}
