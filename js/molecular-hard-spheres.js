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
const resources=c=>[...(c.i>=0?[c.i]:[]),...(c.j>=0?[c.j]:[]),...(c.wall>=6?[-1]:[])];
const shares=(a,b)=>resources(a).some(i=>resources(b).includes(i));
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
function partitionGap(p,q){return sum(diff(p.x[0],q.x).map(x=>p.side*x),[-p.r])}
function relativeRate(p,q){return diff(p.v[0],q.v).map(x=>p.side*x)}
function stopGap(q,w){return w===0?diff(q.x,q.min):diff(q.max,q.x)}
function partitionAnchor(s,i,from){const q=s.partition,p=s.particles[i];return {g:partitionGap(p,q),rate:relativeRate(p,q),from}}
function stopAnchor(q,from){const w=q.v>0?1:0;return {g:stopGap(q,w),rate:[-Math.abs(q.v)],from}}
function scalarEnd(a,t){return esign(sum(a.g,mul(diff(t,a.from),a.rate)))}
function scalarCandidate(out,g,rate,dt,end,anchor,i,wall){
 const closing=-val(rate);if(closing<=0)return;
 const t=Math.max(0,val(g))/closing;
 if(Number.isFinite(t)&&t<=dt+128*E*Math.max(t,dt)&&scalarEnd(anchor,end)<=0)out.push({i,j:-1,wall,t:Math.min(t,dt)});
}
function unresolvedContact(s,c){
 if(c.wall>=8){const q=s.partition,w=c.wall-8;return (w?q.v>0:q.v<0)&&esign(stopGap(q,w))<=0}
 const p=s.particles[c.i];
 if(c.wall>=6)return esign(partitionGap(p,s.partition))<=0&&esign(relativeRate(p,s.partition))<0;
 if(c.j<0){const k=c.wall>>1,w=c.wall%2;return (w?p.v[k]>0:p.v[k]<0)&&esign(w?sum(diff(s.box[k],p.r),[-p.x[k]]):diff(p.x[k],p.r))<=0}
 const q=s.particles[c.j];return esign(radial(p,q,0))<=0&&approach(p,q)<0;
}
const tol=s=>128*E*Math.max(...s.box);
const gaps=(p,s,k)=>[p.x[k]-p.r,s.box[k]-p.r-p.x[k]];
function validate(s){
 require(s&&vec(s.box)&&s.box.every(x=>bound(x,.01,100))&&bound(s.t,0,1e8)&&dense(s.particles)&&s.particles.length<=128,'Invalid 3D box/time/count');
 const ids=new Set(),b=tol(s),q=s.partition;
 if(q!==undefined)require(q&&bound(q.m,1e-4,1e4)&&bound(q.v,-1e4,1e4)&&resolvedSpeed(q.v)&&bound(q.min,0,s.box[0])&&bound(q.max,0,s.box[0])&&q.min<q.max&&bound(q.x,q.min-b,q.max+b)&&(s.t!==0||q.x>=q.min&&q.x<=q.max),'Invalid moving partition or stops');
 for(const p of s.particles){
  require(p&&Number.isSafeInteger(p.id)&&p.id>=0&&!ids.has(p.id)&&Number.isInteger(p.species)&&p.species>=0&&p.species<=255&&bound(p.m,1e-4,1e4)&&bound(p.r,1e-5,Math.min(...s.box)/2)&&2*p.r<Math.min(...s.box)&&vec(p.x)&&vec(p.v)&&p.v.every(x=>Math.abs(x)<=1e4&&resolvedSpeed(x)),'Invalid sphere');
  require(bound(p.flightLength,0,1e12)&&bound(p.flightTime,0,1e8)&&typeof p.flightKnown==='boolean','Invalid flight history');
  ids.add(p.id);
  if(q!==undefined){require([-1,1].includes(p.side)&&resolvedSpeed(p.v[0]-q.v)&&val(partitionGap(p,q))>=-b&&(s.t!==0||esign(partitionGap(p,q))>=0),'Wrong chamber or unresolved partition contact');require(p.side<0?esign(diff(q.min,2*p.r))>=0:esign(sum(diff(s.box[0],q.max),[-2*p.r]))>=0,'Stop permits chamber narrower than sphere diameter')}
  for(let k=0;k<3;k++)require(gaps(p,s,k).every(g=>g>=-b)&&(s.t!==0||esign(diff(p.x[k],p.r))>=0&&esign(sum(diff(s.box[k],p.r),[-p.x[k]]))>=0),'Sphere outside box');
 }
 for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){
  const a=s.particles[i],c=s.particles[j];if(q!==undefined&&a.side!==c.side)continue;require(sub(a.v,c.v).every(resolvedSpeed),'Unresolved relative velocity component; rescale units');require(norm(sub(a.x,c.x))>=a.r+c.r-b&&(s.t!==0||esign(radial(a,c,0))>=0),'Overlapping spheres');
 }
}
function initialState(box,particles){
 require(dense(particles),'Expected dense particles');
 const s={box:vec(box)?[...box]:box,t:0,particles:particles.map(p=>({...p,x:vec(p.x)?[...p.x]:p.x,v:vec(p.v)?[...p.v]:p.v,flightLength:0,flightTime:0,flightKnown:false}))};
 return s;
}
export function initializeHardSpheres(box,particles){const s=initialState(box,particles);validate(s);return s;}
export function initializePartitionHardSpheres(box,particles,partition){
 const s=initialState(box,particles);s.partition={...partition};validate(s);return s;
}
function totals(s){let energy=0,momentum=[0,0,0];for(const p of s.particles){energy+=p.m*dot(p.v,p.v)/2;for(let k=0;k<3;k++)momentum[k]+=p.m*p.v[k]}return{energy,momentum}}
function contacts(s){const out=[],b=tol(s);
 s.particles.forEach((p,i)=>{for(let k=0;k<3;k++)gaps(p,s,k).forEach((g,w)=>{if(g<=b)out.push({i,j:-1,wall:2*k+w})})});
 if(s.partition!==undefined){const q=s.partition;for(let i=0;i<s.particles.length;i++){const p=s.particles[i];if(val(partitionGap(p,q))<=b)out.push({i,j:-1,wall:p.side<0?6:7})}for(let w=0;w<2;w++)if(val(stopGap(q,w))<=b)out.push({i:-1,j:-1,wall:8+w})}
 for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){const a=s.particles[i],c=s.particles[j];if(s.partition!==undefined&&a.side!==c.side)continue;if(norm(sub(a.x,c.x))-a.r-c.r<=b)out.push({i,j,wall:-1})}return out;
}
// CMKit's swept line/sphere contact; explicitly refuse uncertain projected grazing
// using the input-coordinate scale, including subtractions and normalization.
function candidates(s,dt,end,anchors,pa,sa){
 const out=[],b=tol(s);
 s.particles.forEach((p,i)=>{for(let k=0;k<3;k++){
  const v=p.v[k];if(v===0)continue;const w=v>0?1:0,g=gaps(p,s,k)[w],speed=Math.abs(v),t=Math.max(0,g)/speed;
  const band=128*E*Math.max(t,dt);
  if(Number.isFinite(t)&&t<=dt+band&&wallEnd(anchors[i][k],end)<=0)out.push({i,j:-1,wall:2*k+w,t:Math.min(t,dt),near:t>dt});
 }});
 if(s.partition!==undefined){const q=s.partition;for(let i=0;i<s.particles.length;i++){const p=s.particles[i];scalarCandidate(out,partitionGap(p,q),relativeRate(p,q),dt,end,pa[i],i,p.side<0?6:7)}if(q.v!==0){const w=q.v>0?1:0;scalarCandidate(out,stopGap(q,w),[-Math.abs(q.v)],dt,end,sa,-1,8+w)}}
 for(let i=0;i<s.particles.length;i++)for(let j=i+1;j<s.particles.length;j++){
  const a=s.particles[i],c=s.particles[j];if(s.partition!==undefined&&a.side!==c.side)continue;const x=sub(a.x,c.x),v=sub(a.v,c.v),r=a.r+c.r,d=norm(x),speed=norm(v);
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
export function advanceHardSpheres(initial,dt,maxEvents=10000){require(initial?.partition===undefined,'Use advancePartitionHardSpheres for moving partition');return advanceMode(initial,dt,maxEvents)}
export function advancePartitionHardSpheres(initial,dt,maxEvents=10000){require(initial?.partition!==undefined,'Missing moving partition');return advanceMode(initial,dt,maxEvents)}
function advanceMode(initial,dt,maxEvents){
 validate(initial);require(bound(dt,0,100)&&resolvedSpeed(dt)&&initial.t+dt<=1e8&&(dt===0||initial.t+dt>initial.t)&&Number.isInteger(maxEvents)&&bound(maxEvents,1,10000),'Invalid step/budget');
 const s={box:[...initial.box],t:initial.t,particles:initial.particles.map(p=>({...p,x:[...p.x],v:[...p.v]})),...(initial.partition!==undefined?{partition:{...initial.partition}}:{})};
 const events=[],flights=[],wallTerms=Array.from({length:6},()=>[]),boundaryTerms=[[],[],[]],errors=s.particles.map(()=>[0,0,0]);
 let elapsed=0,status='complete',tie=[];const anchors=s.particles.map(p=>[0,1,2].map(k=>anchor(s,p,k,0)));
 let pa=s.partition!==undefined?s.particles.map((_,i)=>partitionAnchor(s,i,0)):null,sa=s.partition!==undefined?stopAnchor(s.partition,0):null,qe=0;const sideTerms=[[],[]],stopTerms=[[],[]];let qTravel=[],qPath=0;const relTravel=s.particles.map(()=>[]),relPath=s.particles.map(()=>0);
 const resetP=i=>{if(pa!==null)pa[i]=partitionAnchor(s,i,elapsed)};
 const resetQ=()=>{if(pa!==null){pa=s.particles.map((_,i)=>partitionAnchor(s,i,elapsed));sa=stopAnchor(s.partition,elapsed)}};
 const drift=t=>{if(s.partition!==undefined){const q=s.partition,delta=prod(t,q.v);qTravel=sum(qTravel,delta);qPath+=Math.abs(val(delta));for(let i=0;i<s.particles.length;i++){const d=mul(relativeRate(s.particles[i],q),[t]);relTravel[i]=sum(relTravel[i],d);relPath[i]+=Math.abs(val(d))}}for(let i=0;i<s.particles.length;i++){const p=s.particles[i];for(let k=0;k<3;k++){const z=t*p.v[k]-errors[i][k],y=p.x[k]+z;errors[i][k]=(y-p.x[k])-z;p.x[k]=y}const distance=t*norm(p.v);require(t===0||p.flightTime+t>p.flightTime,'Unrepresentable flight time');require(distance===0||p.flightLength+distance>p.flightLength,'Unrepresentable flight distance');p.flightLength+=distance;p.flightTime+=t}if(s.partition!==undefined){let q=s.partition,z=t*q.v-qe,y=q.x+z;qe=(y-q.x)-z;q.x=y}require(t===0||elapsed+t>elapsed&&initial.t+elapsed+t>s.t,'Unrepresentable elapsed time');elapsed+=t;s.t=initial.t+elapsed};
 while(elapsed<dt){
  const remain=dt-elapsed,cs=candidates(s,remain,dt,anchors,pa,sa);if(!cs.length){drift(remain);break}
  const first=cs[0];drift(first.t);
  const touching=contacts(s),active=cs.filter(c=>c.t-first.t<=128*E*Math.max(c.t,first.t)&&touching.some(x=>same(x,c)));
  const conflict=active.some(a=>touching.some(b=>!same(a,b)&&shares(a,b)));
  // No impulse for an unresolved shared active/dormant contact. A wall event
  // just beyond the interval is accepted only if within the geometry band.
  if(conflict){status='ambiguous';tie=touching;break}
  if(!active.length){status='ambiguous';tie=[first];break}
  for(const c of touching)if(!active.some(a=>same(a,c))&&unresolvedContact(s,c))throw new RangeError('Unresolved rounded '+(c.wall>=6?'partition/stop':c.j<0?'wall':'pair')+' handoff');
  if(events.length+active.length>maxEvents){status='budget';break}
  for(const c of active){
   if(c.wall>=8){const q=s.partition,w=c.wall-8,ip=prod(2*q.m,Math.abs(q.v));q.x=w?q.max:q.min;qe=0;q.v=-q.v;stopTerms[w]=sum(stopTerms[w],ip);boundaryTerms[0]=sum(boundaryTerms[0],ip.map(x=>w?-x:x));resetQ();events.push({time:s.t,stop:w,impulse:val(ip)});continue}
   const p=s.particles[c.i],v=p.v;
   if(c.wall>=6){const q=s.partition,qv=q.v,side=c.wall-6,rel=p.v[0]-q.v,ma=Math.max(p.m,q.m),a=p.m/ma,b=q.m/ma;
    const du=-2*rel*b/(a+b),dq=2*rel*a/(a+b);p.v=[p.v[0]+du,p.v[1],p.v[2]];q.v+=dq;
    const actualP=val(diff(p.v[0],v[0])),actualQ=val(diff(q.v,qv));require(du!==0&&dq!==0&&Math.abs(actualP-du)<=1e-8*Math.abs(du)&&Math.abs(actualQ-dq)<=1e-8*Math.abs(dq),'Unresolved partition velocity update');
    const ip=mul(diff(p.v[0],v[0]),[p.m]);sideTerms[side]=sum(sideTerms[side],ip.map(x=>side?x:-x));anchors[c.i][0]=anchor(s,p,0,elapsed);resetQ();events.push({time:s.t,id:p.id,partitionSide:side?1:-1,impulse:val(ip)});continue}
   if(c.j<0){const k=c.wall>>1,w=c.wall%2,imp=2*p.m*Math.abs(v[k]);p.x[k]=w?s.box[k]-p.r:p.r;errors[c.i][k]=0;p.v=[...v];p.v[k]=-v[k];anchors[c.i][k].hits++;if(k===0)resetP(c.i);const ip=prod(2*p.m,Math.abs(v[k]));wallTerms[c.wall]=sum(wallTerms[c.wall],ip);boundaryTerms[k]=sum(boundaryTerms[k],ip.map(x=>w?-x:x));events.push({time:s.t,id:p.id,wall:c.wall,impulse:imp})}
   else{
    const q=s.particles[c.j],n=c.n;
    for(const r of [p,q]){flights.push({id:r.id,species:r.species,length:r.flightLength,time:r.flightTime,complete:r.flightKnown});r.flightLength=0;r.flightTime=0;r.flightKnown=true}
    const ans=resolveContact(p,q,{normal:n,depth:0});p.v=ans.a.v;q.v=ans.b.v;for(const i of [c.i,c.j]){anchors[i]=[0,1,2].map(k=>anchor(s,s.particles[i],k,elapsed));resetP(i)}events.push({time:s.t,id:p.id,other:q.id,impulse:scale(sub(p.v,v),p.m)});
   }
  }
  validate(s);
 }
 if(status==='complete'&&dt>0){for(const c of contacts(s))require(!unresolvedContact(s,c),'Unresolved '+(c.wall>=6?'partition/stop':c.j<0?'outward wall':'approaching pair')+' endpoint')}
 if(s.partition!==undefined){const a=initial.partition,b=s.partition;
  const err=Math.abs(val(sum(diff(b.x,a.x),qTravel.map(x=>-x))));
  require(err<=1e-8*qPath,'Unresolved planar displacement at continuation handoff');
  for(let i=0;i<s.particles.length;i++){const start=partitionGap(initial.particles[i],a),end=partitionGap(s.particles[i],b);const err=Math.abs(val(sum(sum(end,start.map(x=>-x)),relTravel[i].map(x=>-x))));const scale=relPath[i]||Math.abs(val(start));require(err<=1e-8*scale,'Unresolved relative partition displacement at continuation handoff')}
 }
 validate(s);const wallImpulse=wallTerms.map(val),boundary=boundaryTerms.map(val),deltaP=[[],[],[]];let deltaE=[];for(let i=0;i<s.particles.length;i++){const a=initial.particles[i],b=s.particles[i];for(let k=0;k<3;k++){deltaP[k]=sum(deltaP[k],mul(diff(b.v[k],a.v[k]),[a.m]));deltaE=sum(deltaE,mul(mul(diff(b.v[k],a.v[k]),sum([b.v[k]],[a.v[k]])),[a.m/2]));}}
 const gasEnergyChange=val(deltaE);let partitionEnergyChange=0;
 if(s.partition!==undefined){const p=initial.partition,q=s.partition;const de=mul(mul(diff(q.v,p.v),sum([q.v],[p.v])),[p.m/2]);partitionEnergyChange=val(de);deltaE=sum(deltaE,de);deltaP[0]=sum(deltaP[0],mul(diff(q.v,p.v),[p.m]))}
 const areas=[s.box[1]*s.box[2],s.box[0]*s.box[2],s.box[0]*s.box[1]];
 const pressure=elapsed===0?null:wallImpulse.map((x,i)=>x===0?0:x/areas[i>>1]/elapsed);
 require(!pressure||pressure.every(Number.isFinite),'Unrepresentable pressure');
 const result={state:s,elapsed,remaining:dt-elapsed,status,tie,events,flights,wallImpulse,wallPressure:pressure,energyChange:val(deltaE),momentumResidual:deltaP.map((x,i)=>val(sum(x,boundaryTerms[i].map(x=>-x)))),boundaryMomentum:boundary};
 if(s.partition!==undefined){const partitionImpulse=sideTerms.map(val),stopImpulse=stopTerms.map(val),partitionPressure=elapsed===0?null:partitionImpulse.map(x=>x===0?0:x/areas[0]/elapsed);require(!partitionPressure||partitionPressure.every(Number.isFinite),'Unrepresentable partition pressure');Object.assign(result,{partitionImpulse,partitionPressure,stopImpulse,gasEnergyChange,partitionEnergyChange})}return result;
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

export function partitionHardSphereObservables(s){require(s?.partition!==undefined,'Missing moving partition');validate(s);const area=s.box[1]*s.box[2];return [-1,1].map(side=>({side,volume:area*(side<0?s.partition.x:s.box[0]-s.partition.x),groups:hardSphereObservables({...s,particles:s.particles.filter(p=>p.side===side)})}));}
