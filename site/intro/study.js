/* Paused exploration. Geometry is expressed in the component's 1280 × 720 viewBox.
   The sandbox has its own tick counter. It never writes to the film or uses wall time. */
(()=>{
'use strict';
const limit=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const wrap=u=>u-4*Math.floor(u/4);
const add=(a,b,f=1)=>[a[0]+f*b[0],a[1]+f*b[1]];
const sub=(a,b)=>add(a,b,-1);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const dist=(a,b)=>Math.hypot(...sub(a,b));
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const bounce=x=>1-Math.abs(x-2*Math.floor(x/2)-1);
function axes([o,x,y]){
 const a=sub(x,o),b=sub(y,o),det=cross(a,b);
 if(Math.abs(det)<1e-6)throw new Error('Degenerate camera projection');
 return {
  point:(u,v)=>add(add(o,a,u),b,v),
  local:p=>[cross(sub(p,o),b)/det,cross(a,sub(p,o))/det]
 };
}
function study(scene,time,challenge=false){
 if(challenge)time=23;
 const base=scene.snapshot(time),{kind,geometry:g}=base;
 const wheel=g.wheel&&axes(g.wheel),boxes=g.boxes.map(axes);
 const engine=kind==='engine'||kind==='handoff',closed=time<20;
 let u=base.phase,handle=null,modeName='auto',ticks=0,edited=false,work=0,thermal=0;
 const particles=scene.launch(time),gas=kind==='gas',finale=kind==='finale';
 const mixed=kind==='mixing',N0=particles?.length||0,history=[],hz=240,maxN=320;
 let N=N0,filter=challenge?'gold':'both',Q=0,Ein=0,Eout=0,added=0,removed=0,seed=(Math.round(time*30000)^67519)>>>0;
 let message='',Qin=0,Qout=0,Win=0,Wout=0;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const selected=p=>gas||filter==='both'||p.a===(filter==='gold');
 const energy=p=>.5*(p.vx*p.vx+p.vy*p.vy);
 const canExchange=!!particles&&!gas&&!challenge;
 const game=challenge?{correct:0,score:0,goal:168,target:.35,status:'playing',remaining:60,credits:100}:null;
 const ended=()=>game&&game.status!=='playing';
 if(finale)particles.forEach((p,i)=>p.shade=i);
 const kinetic=()=>particles?particles.reduce((k,p)=>k+.5*(p.vx*p.vx+p.vy*p.vy),0):0;
 const K0=kinetic(),original=gas?scene.gas(time):null;
 const initialLog=mixed?scene.measure(particles).log:null;
 const height=gas?36/51.5:finale?720/1280:.5;
 let width=gas?(original.V/.046-2.5)/51.5:1;
 const tracer=gas?axes(g.tracer):null;
 const strokeK=()=>gas?K0*scene.gas(time,u).T/original.T:K0;
 const heat=()=>gas&&(Win||Qin||Qout)?kinetic()/strokeK():1;
 // A challenge is a fresh, fixed-composition experiment. Checking both the
 // orientation and the count prevents winning by exchanging or reversing gases.
 function score(){
  if(!game||ended())return;
  const m=scene.measure(particles);
  game.correct=game.score=m.la+m.nb-m.lb;
  game.remaining=Math.max(0,60-ticks/hz);
  if(m.na!==96||m.nb!==96)throw new Error('Challenge population changed');
  if(game.correct>=game.goal&&m.log<=game.target)game.status='won';
  else if(!game.remaining)game.status='timeout';
  else if(game.credits<=1e-8){game.credits=0;game.status='budget'}
 }
 function spend(cost){
  if(!game)return true;
  if(ended())return false;
  if(game.credits<cost){game.credits=0;score();return false}
  game.credits-=cost;
  return true;
 }
 const allowance=()=>game?K0*game.credits/10:Infinity;
 function charge(dK){
  if(game)game.credits=Math.max(0,game.credits-10*Math.abs(dK)/K0);
 }
 const ceiling=()=>(gas?1.5:6)*strokeK();
 function changes(){edited=true;record();score()}
 function record(){
  if(!mixed)return;
  const s=game?100-game.credits:ticks/hz,level=scene.measure(particles).log;
  if(history.length&&history.at(-1)[0]===s)history.at(-1)[1]=level;
  else history.push([s,level]);
  while(history.length>600||!game&&history[0][0]<s-14.1)history.shift();
 }
 record();score();
 if(game)modeName='stir';
 let tool=kind==='gas'?'power':engine?'wheel':'brush';
 if(kind==='handoff'&&time>=14.65)tool='brush';
 let cursor=gas?tracer.point(width*.5,.5):boxes.length?(closed?boxes[0].point(.5,.5):boxes[0].point(.98,.5)):[640,360];
 const radius=game?95:gas?103:time<16.9?Math.min(90,dist(g.boxes[0]?.[0]||[0,0],g.boxes[0]?.[2]||[0,0])*.5):time>=25?116:92;
 const angle=p=>{const [a,b]=wheel.local(p);return Math.atan2(b,a)*2/Math.PI};
 const stroke=(which)=>scene.phase(u)[which];
 function track(which){
  const [lo,hi]=g[which],v=sub(hi,lo);
  return {v,p:add(lo,v,stroke(which))};
 }
 // Each slider coordinate has two inverse crank angles. Keep the branch at
 // grab time (including strokes past a turning point) and the 90° linkage.
 function invert(which,value,origin){
  const lead=which==='power'?0:1;
  let lo=0,hi=2;
  for(let i=0;i<28;i++){
   const m=(lo+hi)/2;
   if(scene.phase(wrap(m-lead))[which]<value)lo=m;else hi=m;
  }
  const turn=value<=0?0:value>=1?2:(lo+hi)/2;
  return wrap((wrap(origin+lead)<=2?turn:4-turn)-lead);
 }
 function choose(p){
  if(modeName!=='auto'&&particles)return 'brush';
  if(kind==='gas')return 'power';
  if(!engine)return 'brush';
  if(kind==='handoff'){
   const onGlass=boxes.some(b=>b.local(p).every(k=>k>=-.14&&k<=1.14));
   if(onGlass||Math.hypot(...wheel.local(p))>1.25)return 'brush';
   return 'wheel';
  }
  for(const [id,rad] of [['power',76],['displacer',102]]){
   const {v,p:q}=track(id),d=sub(p,q);
   if(dist(p,q)<rad&&Math.abs(dot(d,v))<dot(v,v)*.54)return id;
  }
  if(Math.hypot(...wheel.local(p))<=1.35)return 'wheel';
  return time<6.45?'power':'turn';
 }
 // Elastic points for the two-gas lab. The finale alone has finite discs.
 // Coordinates u,v are fractions of the bounds, while both velocity
 // components use the same length unit per simulation second.
 const heads=new Int16Array(82*49),links=new Int16Array(maxN);
 function wall(p,x,lo,hi){
  const pos=x?'u':'v',vel=x?'vx':'vy';
  if(p[pos]>=lo&&p[pos]<=hi)return;
  const rel=(p[pos]-lo)/(hi-lo);
  p[pos]=lo+(hi-lo)*bounce(rel);
  if(Math.floor(rel)%2)p[vel]*=-1;
 }
 function bounds(p,r){
  const l=closed&&!gas&&!p.a?.5:r/width;
  const h=closed&&!gas&&p.a?.5-1e-14:1-r/width;
  wall(p,true,l,h);wall(p,false,r/height,1-r/height);
 }
 let impacts=0;
 function contact(p,q,r){
  const x=q.u-p.u,y=height*(q.v-p.v),d2=x*x+y*y;
  if(d2>=4*r*r)return;
  const d=Math.sqrt(d2),nx=d?x/d:1,ny=d?y/d:0,h=r-d*.5;
  p.u-=h*nx;p.v-=h*ny/height;q.u+=h*nx;q.v+=h*ny/height;
  const impulse=(p.vx-q.vx)*nx+(p.vy-q.vy)*ny;
  if(impulse>0){
   p.vx-=impulse*nx;p.vy-=impulse*ny;
   q.vx+=impulse*nx;q.vy+=impulse*ny;
   impacts++;
  }
 }
 function disks(r){
  heads.fill(-1);
  for(let i=0;i<N;i++){
   const p=particles[i],key=1+Math.floor(p.u*80)+82*(1+Math.floor(p.v*height*80));
   for(let row=key-82;row<=key+82;row+=82){
    for(let b=row-1;b<=row+1;b++){
     for(let j=heads[b];j>=0;j=links[j])contact(p,particles[j],r);
    }
   }
   links[i]=heads[key];heads[key]=i;
  }
  for(const p of particles)bounds(p,r);
 }
 function discRadius(){
  if(!finale)return 0;
  const a=limit((time-25+ticks/hz)/.65);
  return 7.3/1280*a*a*(3-2*a);
 }
 function step(n=1){
  if(!Number.isSafeInteger(n)||n<0||n>240*120)throw new RangeError('Invalid tick batch');
  for(let i=0;i<n;i++){
   if(ended())break;
   ticks++;
   if(engine&&(!handle||tool==='brush'))u=wrap(u+1.06/hz);
   if(!particles)continue;
   if(handle?.live&&tool==='brush'){
    sustain(ticks-handle.since);
    if(ended()){score();record();break}
   }
   const r=discRadius();
   let micro=1;
   if(finale){
    let fastest=0;
    for(const p of particles)fastest=Math.max(fastest,p.vx*p.vx+p.vy*p.vy);
    micro=limit(Math.ceil(Math.sqrt(fastest)/(hz*Math.max(.002,r*.7))),1,8);
   }
   const dt=1/(hz*micro);
   for(let m=0;m<micro;m++){
    for(const p of particles){
     p.u+=p.vx*dt/width;p.v+=p.vy*dt/height;
     bounds(p,r);
    }
    if(finale)disks(r);
   }
   if(game)score();
   if(ticks%24===0||ended())record();
  }
 }
 // Opening tracer velocities describe the displayed pattern. Rescale the
 // ensemble under a prescribed piston stroke and separately account for
 // this thermal input. The original 3D gas state supplies the conversion to J.
 function setPhase(value){
  if(gas){
   const before=kinetic(),a=scene.gas(time,u),b=scene.gas(time,value);
   const ratio=Math.sqrt(b.T/a.T);
   width=(b.V/.046-2.5)/51.5;
   for(const p of particles){p.vx*=ratio;p.vy*=ratio}
   thermal+=kinetic()-before;
  }
  u=value;edited=true;
 }
 function project(p){
  if(gas)return {pt:tracer.point(p.u*width,p.v),inverse:([x,y])=>[x/width,y],box:tracer};
  const side=closed?(p.a?0:1):+(p.u>=.5),box=boxes[side];
  return {pt:box.point(2*p.u-side,p.v),inverse:([x,y])=>[(side+x)/2,y],box};
 }
 // A moving brush transports the center of the cloud with the pointer.
 // In the rim, curl a stream function (dx*y - dy*x)*f(r²) for return
 // flow. Midpoint integration keeps the edge from collapsing into a line.
 // The game is deliberately more selective and uses a gentler return flow.
 function carry(x,y,dx,dy){
  const z=(x*x+y*y)/(radius*radius);
  if(z>=1)return [0,0];
  const core=game?.26:.30;
  if(z<=core)return [dx,dy];
  const t=(z-core)/(1-core),f=(1-t)**2*(1+2*t);
  const df=6*t*(t-1)/(1-core);
  const turn=(game?.12:.68)*2*df*(dx*y-dy*x)/(radius*radius);
  return [f*dx+y*turn,f*dy-x*turn];
 }
 function brush(center,delta,twist){
  const r2=radius*radius,[dx,dy]=delta;
  for(const p of particles){
   if(!selected(p))continue;
   const {pt,inverse,box}=project(p),[x,y]=sub(pt,center),rel=(x*x+y*y)/r2;
   if(rel>=1)continue;
   let X,Y;
   if(twist){
    const a=twist*(1-rel)**2,c=Math.cos(a),s=Math.sin(a);
    X=center[0]+x*c-y*s;Y=center[1]+x*s+y*c;
   }else{
    const [a,b]=carry(x,y,dx,dy);
    const [u,v]=carry(x+(a-dx)*.5,y+(b-dy)*.5,dx,dy);
    X=pt[0]+u;Y=pt[1]+v;
   }
   const [h,k]=inverse(box.local([X,Y]));
   p.u=closed&&!gas?((p.a?0:1)+Math.min(1-1e-12,bounce(2*h-(p.a?0:1))))/2:bounce(h);
   p.v=bounce(k);
   if(finale){
    const r=discRadius(),mirror=(x,m)=>m+(1-2*m)*bounce((x-m)/(1-2*m));
    p.u=mirror(p.u,r);p.v=mirror(p.v,r/height);
   }
  }
  changes();
 }
 function sweep(a,b){
  const d=dist(a,b);
  if(!d)return;
  const n=Math.ceil(d/Math.min(7,radius*.085)),delta=sub(b,a).map(x=>x/n);
  for(let i=0;i<n;i++){
   if(!spend(d/(120*n)))break;
   brush(add(a,delta,i),delta,0);
   if(ended())break;
  }
  cursor=b;
 }
 // A bounded push or pull. Keep the tangential velocity. Set the
 // new signed radial velocity from ΔK, including for incoming points.
 // This makes the work nonnegative and exact for every affected particle.
 function impulse(center,strength=1){
  const K=kinetic(),ref=strokeK(),budget=Math.min(allowance(),Math.max(0,ceiling()-K));
  if(budget<1e-10){message='Energy limit reached';return}
  const kicks=[];
  let sum=0;
  for(let i=0;i<N;i++){
   const p=particles[i];if(!selected(p))continue;
   const {pt,inverse,box}=project(p);
   const r=dist(pt,center)/(1.22*radius);
   if(r>=1)continue;
   const [a,b]=inverse(box.local(center)),x=(p.u-a)*width,y=(p.v-b)*height;
   const d=Math.hypot(x,y),nx=d>1e-10?x/d:Math.cos(i),ny=d>1e-10?y/d:Math.sin(i);
   const dK=Math.max(0,Math.min(4.5*strength*(1-r*r)**2*ref/N0,
                16*ref/N0-.5*(p.vx*p.vx+p.vy*p.vy)));
   if(dK>0){kicks.push({p,nx,ny,dK});sum+=dK}
  }
  if(!kicks.length){message='Aim at nearby particles';return}
  const scale=Math.min(1,budget/sum);
  for(const {p,nx,ny,dK} of kicks){
   const old=p.vx*nx+p.vy*ny;
   const j=(modeName==='pull'?-1:1)*Math.sqrt(old*old+2*scale*dK)-old;
   p.vx+=j*nx;p.vy+=j*ny;p.kick=ticks;p.tone=modeName;
  }
  Win+=sum*scale;work=Win-Wout;charge(sum*scale);changes();
 }
 // Local thermal reservoir. Equal masses pair within the same open region.
 // v1,2 = V ± d. The pair's relative energy is |d|², independent of its
 // drift V. Heating rotates d by a seeded random angle and injects energy.
 // Cooling shrinks d. Net momentum is unchanged by either operation.
 function bath(center,strength){
  const hot=modeName==='heat',ref=strokeK(),unit=ref/N0;
  let budget=Math.max(0,Math.min(allowance(),hot?ceiling()-kinetic():kinetic()-(gas?.22:0)*ref));
  if(budget<1e-10){message=hot?'Energy limit reached':'Cooling limit reached';return}
  const groups=[[],[]];
  for(const p of particles){
   if(!selected(p))continue;
   const r=dist(project(p).pt,center)/(radius*1.22);
   if(r<1)groups[closed&&!gas&&!p.a?1:0].push({p,r});
  }
  let changed=0;
  for(const group of groups){
   group.sort((a,b)=>a.r-b.r);
   for(let i=1;i<group.length&&budget>1e-12;i+=2){
    const {p:a}=group[i-1],{p:b,r}=group[i];
    const x=(a.vx+b.vx)*.5,y=(a.vy+b.vy)*.5,dx=(a.vx-b.vx)*.5,dy=(a.vy-b.vy)*.5;
    const k=dx*dx+dy*dy,w=(1-r*r)**2*strength;
    const delta=hot?Math.min(budget,6*unit*w,Math.max(0,30*unit-x*x-y*y-k)):
      -Math.min(budget,.85*w*k);
    if(Math.abs(delta)<1e-12)continue;
    const angle=hot?random()*Math.PI*2:Math.atan2(dy,dx);
    const magnitude=Math.sqrt(Math.max(0,k+delta));
    const ux=magnitude*Math.cos(angle),uy=magnitude*Math.sin(angle);
    a.vx=x+ux;a.vy=y+uy;b.vx=x-ux;b.vy=y-uy;
    a.kick=b.kick=ticks;a.tone=b.tone=modeName;
    changed+=delta;
    budget-=Math.abs(delta);
   }
  }
  if(!changed){message='Aim at a pair of particles';return}
  Q+=changed;if(changed>0)Qin+=changed;else Qout-=changed;
  charge(changed);changes();
 }
 // Add at the initial RMS speed. Keep a margin even during the finale's
 // contact ramp. The closed gate admits only its original species on each side.
 function insert(center){
  const sides=boxes.map((b,i)=>[i,...b.local(center)]);
  const side=sides.find(([,x,y])=>x>=0&&x<=1&&y>=0&&y<=1);
  if(!side){message='Tap inside a chamber';return}
  const [j,x,y]=side;
  if(closed&&filter!=='both'&&(filter==='gold')!==(j===0)){
   message=j?'Right chamber takes blue':'Left chamber takes gold';return;
  }
  let made=0;
  const e=K0/N0,v=Math.sqrt(2*e),r=finale?7.3/1280:.008;
  const both=!closed&&filter==='both',amount=both?2:3;
  let space=ceiling()-kinetic();
  for(let i=0;i<amount;i++){
   if(N>=maxN||space<e-1e-12){message=N>=maxN?'Limit of 320 particles':'Energy limit reached';break}
   const a=closed?!j:both?(added%2===0):filter==='gold';
   const left=closed?j*.5+r:r,right=closed?(j+1)*.5-r:1-r;
   let pos=null;
   for(let trial=0;trial<20;trial++){
    const angle=2*Math.PI*random(),d=.058*Math.sqrt(random());
    const u=limit((x+j)/2+d*Math.cos(angle),left,right),z=limit(y+d*Math.sin(angle)/height,r/height,1-r/height);
    if(particles.every(p=>(p.u-u)**2+((p.v-z)*height)**2>=4*r*r)){pos={u,v:z};break}
   }
   if(!pos)continue;
   const angle=2*Math.PI*random();
   const p={...pos,a,vx:v*Math.cos(angle),vy:v*Math.sin(angle),shade:(N0+added)%192};
   particles.push(p);N++;added++;made++;space-=e;Ein+=energy(p);
  }
  if(made)changes();else if(!message)message='Try an emptier spot';
 }
 function remove(center){
  const nearest=particles.filter(selected).map(p=>[p,dist(project(p).pt,center)])
    .filter(([,d])=>d<=radius).sort((a,b)=>a[1]-b[1]).slice(0,3);
  if(!nearest.length){message=N?'Aim at a matching particle':'Empty chamber';return}
  for(const [p] of nearest){
   particles.splice(particles.indexOf(p),1);N--;removed++;Eout+=energy(p);
  }
  changes();
 }
 const exchangeMode=()=>modeName==='add'||modeName==='remove';
 const stirMode=()=>modeName==='stir'||modeName==='auto';
 function apply(p,strength=1){
  if(ended()||!particles)return;
  message='';
  if(exchangeMode()){
   if(!canExchange)return;
   if(modeName==='add')insert(p);else remove(p);
  }else if(stirMode())brush(p,[0,0],1.42);
  else if(modeName==='heat'||modeName==='cool')bath(p,strength);
  else impulse(p,strength);
  score();
 }
 function species(name){
  if(!['gold','blue','both'].includes(name))throw new RangeError('Unknown species');
  if(!ended()&&!gas&&particles){filter=name;message=''}
 }
 function mode(name){
  if(name==='push')name='burst';
  if(!['auto','stir','burst','pull','heat','cool','add','remove'].includes(name))throw new RangeError('Unknown input mode');
  if(ended())return;
  message='';
  // An invalid exchange tool is inert even if a caller bypasses disabled UI.
  modeName=particles?name:'auto';
  tool=modeName!=='auto'?'brush':gas?'power':engine&&(kind!=='handoff'||time<14.65)?'wheel':'brush';
  if(gas)cursor=tracer.point(width*.5,.5);
 }
 // While held, Pull steers toward a small moving cluster of soft targets.
 // The targets are deterministic and never replace particle positions. A
 // damped force lets the cloud follow a drag and coast naturally on release.
 // Push supplies outward thrust. Track work in both directions separately.
 function field(age){
  const pull=modeName==='pull',R=radius*1.22;
  const cur=kinetic(),ref=strokeK(),unit=ref/N0,dt=2/hz;
  let incoming=0,outgoing=0;
  const edits=[];
  for(let i=0;i<N;i++){
   const p=particles[i];if(!selected(p))continue;
   const {pt,inverse,box}=project(p);
   const rel=((pt[0]-cursor[0])**2+(pt[1]-cursor[1])**2)/(R*R);
   if(rel>=1)continue;
   const weight=(1-rel)**2*(1+2*rel);
   let x=p.vx,y=p.vy;
   if(pull){
    const a=i*2.399963+3.8*age/hz,r=R*(.055+.47*Math.sqrt((.414214*i+.31)%1));
    const [h,k]=inverse(box.local([cursor[0]+r*Math.cos(a),cursor[1]+r*Math.sin(a)]));
    x+=dt*weight*(420*width*(h-p.u)-28*x);
    y+=dt*weight*(420*height*(k-p.v)-28*y);
   }else{
    const [h,k]=inverse(box.local(cursor)),dx=width*(p.u-h),dy=height*(p.v-k),d=Math.hypot(dx,dy);
    const nx=d?dx/d:Math.cos(i),ny=d?dy/d:Math.sin(i);
    const speed=Math.sqrt(2*unit),dv=dt*weight*12*Math.max(0,2*speed-(x*nx+y*ny));
    x+=dv*nx;y+=dv*ny;
   }
   const before=energy(p),mag=.5*(x*x+y*y);
   const after=Math.min(mag,Math.max(before,16*unit));
   const change=after-before;
   if((!pull&&change<0)||!mag)continue;
   if(change>=0)incoming+=change;else outgoing-=change;
   edits.push({p,x,y,before,mag,change});
  }
  const upper=Math.max(0,ceiling()-cur),lower=Math.max(0,cur-(gas?.22*ref:0));
  const gross=incoming+outgoing;
  const toBudget=gross>0?Math.min(1,allowance()/gross):1;
  const up=incoming>0?Math.min(toBudget,upper/incoming):1;
  const down=outgoing>0?Math.min(toBudget,lower/outgoing):1;
  let delivered=0,returned=0;
  for(const {p,x,y,mag,before,change} of edits){
   const part=change>=0?up:down;
   if(!part)continue;
   const d=change*part,scale=Math.sqrt(Math.max(0,before+d)/mag);
   p.vx=x*scale;p.vy=y*scale;p.kick=ticks;p.tone=modeName;
   if(d>0)delivered+=d;else returned-=d;
  }
  Win+=delivered;Wout+=returned;work=Win-Wout;
  if(delivered||returned){charge(delivered+returned);edited=true;message=''}
 }
 function sustain(age){
  if(ended())return;
  if(modeName==='pull'||modeName==='burst'){
   if(age>=6&&age%2===0)field(age);
  }else if(stirMode()){
   if(ticks-handle.moved>=40&&age%4===0&&spend(3*4/hz)){
    brush(cursor,[0,0],5.4*4/hz);handle.acted=true;
   }
  }else if(exchangeMode()){
   if(age%56===0&&handle.stamps<5&&canExchange){apply(cursor);handle.stamps++}
  }else if(age%30===0&&spend(.25)){
   apply(cursor,.32);
  }
 }
 // Selection preview in projected space. Thermal tools pair points on
 // each side of a closed gate separately. Removal selects the nearest three.
 function targets(center){
  if(!particles||modeName==='add'||ended())return [];
  const R=radius*(stirMode()||exchangeMode()?1:1.22);
  const bands=[[],[]],pair=modeName==='heat'||modeName==='cool';
  for(const p of particles){
   if(!selected(p))continue;
   const pt=project(p).pt,d=dist(center,pt);
   if(d>=R)continue;
   bands[pair&&closed&&!gas&&!p.a?1:0].push([pt[0],pt[1],d,p.a==null?'#ecf6ff':p.a?'#ffcf55':'#5ad2ff']);
  }
  for(const band of bands){
   band.sort((a,b)=>a[2]-b[2]);
   if(pair&&band.length%2)band.pop();
   if(modeName==='remove'&&band.length>3)band.length=3;
  }
  return bands.flat();
 }
 function grab(p,live=true){
  if(exchangeMode()&&!canExchange)return tool;
  if(ended()||!spend(1))return tool;
  tool=choose(p);
  handle={start:p,prev:p,u,live,since:ticks,moved:ticks,travel:0,acted:false,power:stroke('power'),displacer:stroke('displacer'),stamps:0};
  if(tool==='wheel'&&Math.hypot(...wheel.local(p))<.18)tool='turn';
  if(tool==='brush'){
   cursor=p;message='';
   if(live&&!stirMode()){apply(p);handle.stamps++}
  }
  return tool;
 }
 function move(p){
  if(!handle||ended())return;
  const {prev,start}=handle;
  if(tool==='brush'){
   handle.live=true;
   handle.moved=ticks;
   if(!stirMode()){
    // Integrate arc length instead of stamping once per input event.
    // This gives pens, touch and coalesced mouse events the same spacing.
    const d=dist(prev,p),stride=exchangeMode()?44:30;
    if(d>0){
     let at=stride-handle.travel;
     while(at<=d+1e-8){
      if(handle.stamps>=(exchangeMode()?5:48)||ended())break;
      if(!spend(1))break;
      const pos=add(prev,sub(p,prev),at/d);
      apply(pos,modeName==='pull'?.17:.33);handle.stamps++;
      at+=stride;
     }
     handle.travel=(handle.travel+d)%stride;
     if(handle.travel>stride-1e-8)handle.travel=0;
    }
    cursor=p;
   }else sweep(prev,p);
  }else if(tool==='power'||tool==='displacer'){
   const {v}=track(tool),value=limit(handle[tool]+dot(sub(p,start),v)/dot(v,v));
   setPhase(invert(tool,value,handle.u));
  }else if(tool==='wheel'){
   if(Math.hypot(...wheel.local(p))<.12)return;
   setPhase(wrap(u+angle(p)-angle(prev)));
  }else setPhase(wrap(handle.u+(p[0]-start[0]-(p[1]-start[1])*.35)/116));
  handle.prev=p;
 }
 function drop(tap=false){
  if(tap&&tool==='brush'&&handle&&stirMode()&&!handle.acted&&!ended())apply(cursor);
  handle=null;score();
 }
 function nudge(x,y,fine=false,other=false,aim=false){
  if(ended()||exchangeMode()&&!canExchange)return;
  const sign=x||-y,amount=fine?.25:1;
  if(gas&&modeName==='auto'){
   tool='power';
   setPhase(invert(tool,limit(stroke(tool)+sign*amount*.055),u));
  }else if(engine&&modeName==='auto'&&(kind!=='handoff'||(time<14.65)!==other)){
   tool='wheel';setPhase(wrap(u+sign*amount/12));
  }else{
   tool='brush';
   const next=[limit(cursor[0]+x*amount*42,0,1280),limit(cursor[1]+y*amount*42,0,720)];
   if(aim&&(x||y)){cursor=next;return}
   if(!stirMode()||(!x&&!y)){
    cursor=next;
    if(!spend(1))return;
    apply(cursor);
   }else sweep(cursor,next);
  }
 }
 function values(){
  const K=kinetic();
  let px=0,py=0;
  if(particles)for(const p of particles){px+=p.vx;py+=p.vy}
  const drift=N?(px*px+py*py)/(2*N):0;
  const info={kind,tool,K,K0,work,Win,Wout,thermal,Q,Qin,Qout,Ein,Eout,added,removed,filter,canExchange,message,
   game:game&&{...game},drift,fluctuation:Math.max(0,K-drift),
   elapsed:ticks/hz,impacts,N,N0,mode:modeName,capped:!!N&&K>=ceiling()-1e-9};
  if(gas)return {...info,...scene.gasState(time,u,heat()),joules:original.U/K0};
  const {P,v,angle,power,displacer}=scene.phase(u);
  return {...info,P,v,angle,power,displacer,...(particles?scene.measure(particles):{})};
 }
 // Brief velocity marks after a kick, clipped to the appropriate
 // chamber. These are direction/speed indicators, not path histories.
 function streaks(){
  if(!particles||!Win&&!Wout&&!Qin&&!Qout)return [];
  const marks=[];
  for(const p of particles){
   if(p.kick==null||ticks-p.kick>hz*.32)continue;
   const {pt,box}=project(p);
   const du=p.vx/width,dv=p.vy/height;
   const lo=closed&&!gas&&!p.a?.5:0,hi=closed&&!gas&&p.a?.5:1;
   let d=finale?.07:.043;
   if(du)d=Math.min(d,(p.u-(du>0?lo:hi))/du);
   if(dv)d=Math.min(d,(p.v-(dv>0?0:1))/dv);
   const uPrev=p.u-d*du,vPrev=p.v-d*dv;
   const j=closed?(p.a?0:1):+(p.u>=.5);
   const a=gas?box.point(width*uPrev,vPrev):box.point(2*uPrev-j,vPrev);
   const length=dist(a,pt);
   if(length<3)continue;
   const b=add(pt,sub(a,pt),Math.min(1,25/length));
   let opacity=(p.tone==='pull'?.56:.78)*(1-(ticks-p.kick)/(hz*.32));
   if(time<5.86)opacity*=limit((5.86-time)/.5);
   if(time>14&&time<14.9)opacity*=limit((time-14.1)/.8);
   if(time>25.5)opacity*=limit((Math.abs(pt[0]-640)/443)**3+(Math.abs(pt[1]-350)/215)**3-.85);
   const tone=({burst:'#ffab82',pull:'#beacff',heat:'#ff704f',cool:'#8fe9ff'})[p.tone];
   marks.push([pt,b,opacity,tone]);
  }
  return marks;
 }
 function params(){
  const q={time,live:{elapsed:ticks/hz,game:game&&{...game,filter},particles,history,initialLog,edited,heat:heat(),marks:streaks()}};
  if(u!==base.phase)q.phase=u;
  return q;
 }
 return {grab,move,drop,nudge,choose,params,values,kind,time,step,mode,species,targets,
  get age(){return handle?(ticks-handle.since)/hz:0},
  get edited(){return edited||ticks>0},
  get cursor(){return tool==='brush'?[...cursor,radius*(stirMode()||exchangeMode()?1:1.22)]:null}};
}
globalThis.ThermoStudy=study;
})();
