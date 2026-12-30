//! Event-driven closed planar hard-disc gas; consistent caller units.
//! Pair swept-chord formula follows CMKit MIT contacts.js (8a3dc41b).
pub type Checked<T> = Result<T, &'static str>;
pub type V = [f64;2];
#[derive(Clone,Debug,PartialEq)]
pub struct Particle {pub m:f64,pub r:f64,pub x:V,pub v:V,pub species:u8,pub side:i8}
#[derive(Clone,Debug,PartialEq)]
pub struct Partition {pub x:f64,pub v:f64,pub m:f64,pub min:f64,pub max:f64}
#[derive(Clone,Debug,PartialEq)]
pub struct State {pub size:V,pub t:f64,pub particles:Vec<Particle>,pub partition:Option<Partition>}
#[derive(Clone,Copy,Debug,PartialEq,Eq,PartialOrd,Ord)]
pub enum Kind{Wall,Stop,Partition,Pair}
#[derive(Clone,Debug)]
pub struct Candidate {pub time:f64,pub kind:Kind,pub i:usize,pub j:usize,pub n:V,pub wall:usize}
#[derive(Clone,Debug)]
pub struct Event {pub contact:Candidate,pub time:f64,pub elapsed:f64,pub impulse:V}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Status {Complete,Budget,Ambiguous}
#[derive(Clone,Debug)]
pub struct Advance {pub state:State,pub elapsed:f64,pub remaining:f64,pub status:Status,pub tie:Vec<Candidate>,pub events:Vec<Event>,pub wall_impulse:[f64;4],pub partition_impulse:V,pub boundary_momentum:V,pub energy_change:f64,pub momentum_residual:V,pub wall_pressure:Option<[f64;4]>,pub partition_pressure:Option<V>}
const NONE:usize=usize::MAX;
fn bounded(x:f64,lo:f64,hi:f64)->bool{x.is_finite()&&x>=lo&&x<=hi}
fn sub(a:V,b:V)->V{[a[0]-b[0],a[1]-b[1]]}
fn dot(a:V,b:V)->f64{a[0]*b[0]+a[1]*b[1]}
fn norm(a:V)->f64{a[0].hypot(a[1])}
fn unit(a:V)->V{let s=a[0].abs().max(a[1].abs());let v=[a[0]/s,a[1]/s];let n=norm(v);[v[0]/n,v[1]/n]}
fn snap(a:f64,b:f64)->f64{if (a-b).abs()<=16.*f64::EPSILON*b{b}else{a}}
fn validate(s:&State)->Checked<()>{
 let [w,h]=s.size;let tol=64.*f64::EPSILON*w.max(h);
 if !bounded(w,1e-3,1e3)||!bounded(h,1e-3,1e3)||!bounded(s.t,0.,1e12)||s.particles.len()>256{return Err("Invalid box/time/count")}
 if let Some(q)=&s.partition{if !bounded(q.m,1e-6,1e6)||!bounded(q.v,-1e8,1e8)||!bounded(q.min,0.,w)||!bounded(q.max,0.,w)||q.min>=q.max||!bounded(q.x,q.min-tol,q.max+tol){return Err("Invalid partition")}}
 for p in &s.particles{
  if !bounded(p.m,1e-6,1e6)||!bounded(p.r,1e-6,w.min(h)/2.)||2.*p.r>=w.min(h)||!p.v.iter().all(|&v|bounded(v,-1e8,1e8))||!bounded(p.x[0],p.r-tol,w-p.r+tol)||!bounded(p.x[1],p.r-tol,h-p.r+tol){return Err("Invalid disc")}
  match &s.partition{Some(q)=>{if ![-1,1].contains(&p.side)||(p.side as f64)*(p.x[0]-q.x)<p.r-tol{return Err("Wrong partition side")}},None=>if p.side!=0{return Err("Unexpected side")}}
 }
 for (i,a) in s.particles.iter().enumerate(){for b in s.particles.iter().skip(i+1){if a.side==b.side&&norm(sub(a.x,b.x))<a.r+b.r-tol{return Err("Overlapping discs")}}}
 Ok(())
}
pub fn totals(s:&State)->(f64,V){
 let(mut e,mut p)=(0.,[0.,0.]);for a in &s.particles{e+=a.m*dot(a.v,a.v)/2.;for k in 0..2{p[k]+=a.m*a.v[k]}}
 if let Some(q)=&s.partition{e+=q.m*q.v*q.v/2.;p[0]+=q.m*q.v}
 (e,p)
}
fn sweep(a:&Particle,b:&Particle,dt:f64)->Option<(f64,V)>{
 let x=sub(a.x,b.x);let v=sub(a.v,b.v);let rad=a.r+b.r;let distance=norm(x);let d=snap(distance,rad);
 if d<=rad{return Some((0.,if d==0.{[1.,0.]}else{unit(x)}))}
 let speed=norm(v);if speed==0.{return None}
 let u=unit(v);let along=-dot(x,u);if along<=0.{return None}
 let c=[(x[0]*u[1]-x[1]*u[0])*u[1],(x[1]*u[0]-x[0]*u[1])*u[0]];
 let miss=snap(norm(c),rad);if miss>rad{return None}
 let half=rad*(((rad-miss)/rad)*(1.+miss/rad)).sqrt();
 let travel=if half<=along/2.{along-half}else{(distance-rad)*((1.+rad/distance)/(along/distance+half/distance))};
 let t=travel/speed;let t=if t<=dt{t}else if snap(t,dt)==dt{dt}else{return None};
 Some((t,unit([c[0]-half*u[0],c[1]-half*u[1]])))
}
fn candidates(s:&State,dt:f64)->Vec<Candidate>{
 let mut cs=vec![];let [w,h]=s.size;
 {let mut add=|gap:f64,closing:f64,kind,i,j,n,wall|{if closing>0.{let time=gap.max(0.)/closing;if time<=dt{cs.push(Candidate{time,kind,i,j,n,wall})}}};
 for (i,p) in s.particles.iter().enumerate(){
  add(p.x[0]-p.r,-p.v[0],Kind::Wall,i,NONE,[1.,0.],0);
  add(w-p.r-p.x[0],p.v[0],Kind::Wall,i,NONE,[-1.,0.],1);
  add(p.x[1]-p.r,-p.v[1],Kind::Wall,i,NONE,[0.,1.],2);
  add(h-p.r-p.x[1],p.v[1],Kind::Wall,i,NONE,[0.,-1.],3);
  if let Some(q)=&s.partition{let d=p.side as f64;add(d*(p.x[0]-q.x)-p.r,-d*(p.v[0]-q.v),Kind::Partition,i,NONE,[d,0.],if p.side==-1{0}else{1});}
 }
 if let Some(q)=&s.partition{add(q.x-q.min,-q.v,Kind::Stop,NONE,NONE,[1.,0.],0);add(q.max-q.x,q.v,Kind::Stop,NONE,NONE,[-1.,0.],1);}}
 for (i,a) in s.particles.iter().enumerate(){for (j,b) in s.particles.iter().enumerate().skip(i+1){if a.side!=b.side{continue}if let Some((time,n))=sweep(a,b,dt){if dot(sub(a.v,b.v),n)<0.{cs.push(Candidate{time,kind:Kind::Pair,i,j,n,wall:NONE})}}}}
 cs.sort_by(|a,b|a.time.partial_cmp(&b.time).unwrap().then(a.kind.cmp(&b.kind)).then(a.i.cmp(&b.i)).then(a.j.cmp(&b.j)).then(a.wall.cmp(&b.wall)));
 cs
}
fn resources(e:&Candidate)->Vec<usize>{match e.kind{Kind::Pair=>vec![e.i,e.j],Kind::Partition=>vec![e.i,NONE],Kind::Stop=>vec![NONE],Kind::Wall=>vec![e.i]}}
fn shares(a:&Candidate,b:&Candidate)->bool{let r=resources(b);resources(a).iter().any(|i|r.contains(i))}
fn drift(s:&mut State,dt:f64){for p in &mut s.particles{for k in 0..2{p.x[k]+=dt*p.v[k]}}if let Some(q)=&mut s.partition{q.x+=dt*q.v}}
fn response(a:V,b:V,n:V,ma:f64,mb:Option<f64>)->(V,V){
 let n=unit(n);let speed=dot(sub(a,b),n);if speed>=0.{return(a,b)}
 let delta=[n[0]*(-2.*speed),n[1]*(-2.*speed)];
 let (sa,sb)=if let Some(mb)=mb{let m=ma.max(mb);let (ma,mb)=(ma/m,mb/m);(mb/(ma+mb),-ma/(ma+mb))}else{(1.,0.)};
 ([a[0]+sa*delta[0],a[1]+sa*delta[1]],[b[0]+sb*delta[0],b[1]+sb*delta[1]])
}
pub fn advance(initial:&State,dt:f64,max_events:usize)->Checked<Advance>{
 validate(initial)?;
 if !bounded(dt,0.,1e3)||!(1..=10000).contains(&max_events)||initial.t+dt>1e12||(dt>0.&&initial.t+dt<=initial.t){return Err("Invalid duration or budget")}
 let mut s=initial.clone();let (before_e,before_p)=totals(&s);let mut events=vec![];let mut tie=vec![];let(mut wall_impulse,mut partition_impulse,mut boundary_momentum)=([0.;4],[0.;2],[0.;2]);let mut elapsed=0.;let mut status=Status::Complete;
 while dt>0.&&elapsed<=dt{
  let rem=dt-elapsed;let cs=candidates(&s,rem);
  if cs.is_empty(){drift(&mut s,rem);elapsed=dt;s.t=initial.t+elapsed;break}
  if events.len()>=max_events{status=Status::Budget;break}
  let e=cs[0].clone();let band=64.*f64::EPSILON*rem.max(e.time).max(1e-12);
  let conflict=cs.iter().skip(1).filter(|x|(x.time-e.time).abs()<=band&&shares(&e,x)).cloned().collect::<Vec<_>>();
  drift(&mut s,e.time);elapsed+=e.time;s.t=initial.t+elapsed;
  if !conflict.is_empty(){status=Status::Ambiguous;tie.push(e);tie.extend(conflict);break}
  let impulse;
  if e.kind==Kind::Stop{let q=s.partition.as_mut().unwrap();let old=q.v;q.v=-q.v;impulse=[q.m*(q.v-old),0.];boundary_momentum[0]+=impulse[0]}
  else{
   let a=&s.particles[e.i];let (old,ma)=(a.v,a.m);let (b,mb)=match e.kind{Kind::Pair=>{let b=&s.particles[e.j];(b.v,Some(b.m))},Kind::Partition=>{let q=s.partition.as_ref().unwrap();([q.v,0.],Some(q.m))},_ => ([0.,0.],None)};
   let (a_new,b_new)=response(old,b,e.n,ma,mb);s.particles[e.i].v=a_new;impulse=[ma*(a_new[0]-old[0]),ma*(a_new[1]-old[1])];
   match e.kind{Kind::Pair=>s.particles[e.j].v=b_new,Kind::Partition=>{s.partition.as_mut().unwrap().v=b_new[0];partition_impulse[e.wall]+=impulse[0].abs()},Kind::Wall=>{wall_impulse[e.wall]+=norm(impulse);for k in 0..2{boundary_momentum[k]+=impulse[k]}},_=>unreachable!()}
  }
  events.push(Event{contact:e,time:s.t,elapsed,impulse});validate(&s)?;
 }
 validate(&s)?;let (after_e,after_p)=totals(&s);let lengths=[s.size[1],s.size[1],s.size[0],s.size[0]];
 let wall_pressure=if elapsed>0.{Some(std::array::from_fn(|i|wall_impulse[i]/(elapsed*lengths[i])))}else{None};
 let partition_pressure=if elapsed>0.{Some(partition_impulse.map(|v|v/(elapsed*s.size[1])))}else{None};
 Ok(Advance{state:s,elapsed,remaining:dt-elapsed,status,tie,events,wall_impulse,partition_impulse,boundary_momentum,energy_change:after_e-before_e,momentum_residual:std::array::from_fn(|i|after_p[i]-before_p[i]-boundary_momentum[i]),wall_pressure,partition_pressure})
}
#[derive(Clone,Debug)]
pub struct Preparation {pub count:usize,pub m:f64,pub r:f64,pub kt:f64,pub species:u8,pub side:i8}
fn uniform(seed:&mut u32)->f64{*seed^=*seed<<13;*seed^=*seed>>17;*seed^=*seed<<5;(*seed as f64+0.5)/4294967296.}
pub fn prepare(size:V,groups:&[Preparation],partition:Option<Partition>,mut seed:u32)->Checked<State>{
 let mut s=State{size,t:0.,particles:vec![],partition};validate(&s)?;
 if seed==0||groups.is_empty()||groups.len()>256{return Err("Invalid preparation")}
 for g in groups{if g.count>256||!bounded(g.m,1e-6,1e6)||!bounded(g.r,1e-6,size[0].min(size[1])/2.)||!bounded(g.kt,0.,1e6)||!(if s.partition.is_some(){[-1,1].contains(&g.side)}else{g.side==0}){return Err("Invalid group")}}
 let sides:Vec<i8>=if s.partition.is_some(){vec![-1,1]}else{vec![0]};
 for side in sides{
  let gs:Vec<_>=groups.iter().filter(|g|g.side==side).collect();let count:usize=gs.iter().map(|g|g.count).sum();if count==0{continue}
  if count+s.particles.len()>256{return Err("Too many particles")}
  let lo=if side==1{s.partition.as_ref().unwrap().x}else{0.};let hi=if side==-1{s.partition.as_ref().unwrap().x}else{size[0]};
  let diam=2.*gs.iter().map(|g|g.r).fold(0.,f64::max);let max_nx=((hi-lo)/diam).floor() as usize;let max_ny=(size[1]/diam).floor() as usize;
  if max_nx==0||max_ny==0||max_nx.saturating_mul(max_ny)<count{return Err("Particles do not fit")}
  let nx=((count as f64*(hi-lo)/size[1]).sqrt().ceil() as usize).clamp(count.div_ceil(max_ny).max(1),max_nx.min(count));let ny=count.div_ceil(nx);
  let mut i=0;for g in gs{for _ in 0..g.count{let u=uniform(&mut seed);let v=uniform(&mut seed);let speed=(-2.*u.ln()*g.kt/g.m).sqrt();let angle=2.*std::f64::consts::PI*v;
   s.particles.push(Particle{m:g.m,r:g.r,x:[lo+((i%nx) as f64+0.5)*(hi-lo)/(nx as f64),((i/nx) as f64+0.5)*size[1]/(ny as f64)],v:[speed*angle.cos(),speed*angle.sin()],species:g.species,side});i+=1}}
 }
 validate(&s)?;Ok(s)
}
#[derive(Clone,Debug)]
pub struct GroupObservable {pub side:i8,pub count:usize,pub mass:f64,pub momentum:V,pub energy:f64,pub thermal_energy:f64,pub kt:Option<f64>,pub kt_without_com:Option<f64>,pub ideal_pressure:Option<f64>,pub area:f64,pub species:Vec<(u8,usize)>}
pub fn observables(s:&State)->Checked<Vec<GroupObservable>>{
 validate(s)?;let sides:Vec<i8>=if s.partition.is_some(){vec![-1,1]}else{vec![0]};let mut out=vec![];
 for side in sides{
  let ps:Vec<_>=s.particles.iter().filter(|p|p.side==side).collect();let count=ps.len();let mass: f64=ps.iter().map(|p|p.m).sum();
  let momentum:V=std::array::from_fn(|k|ps.iter().map(|p|p.m*p.v[k]).sum());let com=if mass>0.{momentum.map(|v|v/mass)}else{[0.,0.]};
  let energy:f64=ps.iter().map(|p|p.m*dot(p.v,p.v)/2.).sum();let thermal_energy:f64=ps.iter().map(|p|{let v=sub(p.v,com);p.m*dot(v,v)/2.}).sum();
  let area=(if side==-1{s.partition.as_ref().unwrap().x}else if side==1{s.size[0]-s.partition.as_ref().unwrap().x}else{s.size[0]})*s.size[1];
  let mut species=std::collections::BTreeMap::new();for p in ps{*species.entry(p.species).or_insert(0)+=1;}
  out.push(GroupObservable{side,count,mass,momentum,energy,thermal_energy,kt:(count>0).then(||energy/count as f64),kt_without_com:(count>1).then(||thermal_energy/(count-1) as f64),ideal_pressure:(area>0.).then(||energy/area),area,species:species.into_iter().collect()});
 }
 Ok(out)
}
#[derive(Clone,Debug,PartialEq)]
pub struct Histogram{pub counts:Vec<usize>,pub below:usize,pub above:usize}
pub fn speed_histogram(s:&State,edges:&[f64])->Checked<Histogram>{
 validate(s)?;if !(2..=257).contains(&edges.len())||edges.iter().any(|v|!v.is_finite()||*v<0.)||edges.windows(2).any(|p|p[0]>=p[1]){return Err("Invalid bins")}
 let mut h=Histogram{counts:vec![0;edges.len()-1],below:0,above:0};for p in &s.particles{let v=norm(p.v);if v<edges[0]{h.below+=1}else if v>=*edges.last().unwrap(){h.above+=1}else{h.counts[edges.partition_point(|x|*x<=v)-1]+=1}}Ok(h)
}
#[cfg(test)]mod tests{
 use super::*;
 fn vals(s:&str)->Vec<f64>{s.split(',').map(|v|v.parse().unwrap()).collect()}
 fn rows(s:&str)->Vec<Vec<f64>>{if s=="-"{vec![]}else{s.split(';').map(vals).collect()}}
 fn particle(v:&[f64])->Particle{Particle{m:v[0],r:v[1],x:[v[2],v[3]],v:[v[4],v[5]],species:v[6] as u8,side:v[7] as i8}}
 fn partition(s:&str)->Option<Partition>{if s=="-"{None}else{let v=vals(s);Some(Partition{x:v[0],v:v[1],m:v[2],min:v[3],max:v[4]})}}
 fn p_row(p:&Particle)->[f64;8]{[p.m,p.r,p.x[0],p.x[1],p.v[0],p.v[1],p.species as f64,p.side as f64]}
 fn q_row(q:&Option<Partition>)->Vec<f64>{if let Some(q)=q{vec![q.x,q.v,q.m,q.min,q.max]}else{vec![]}}
 fn near(a:f64,b:f64,name:&str){assert!((a-b).abs()<=2e-10*b.abs().max(1.),"{name}: {a} vs {b}")}
 fn compare(a:&[f64],b:&[f64],name:&str){assert_eq!(a.len(),b.len(),"{name}");for (a,b) in a.iter().zip(b){near(*a,*b,name)}}
 #[test]fn exact_fixtures(){
  let lines=include_str!("../../oracle/molecular-fixtures.txt");assert_eq!(lines.lines().count(),42);
  for line in lines.lines(){let f:Vec<_>=line.split('|').collect();let w=vals(f[1]);let s=State{size:[w[0],w[1]],t:0.,partition:partition(f[2]),particles:rows(f[3]).iter().map(|p|particle(p)).collect()};let run=vals(f[4]);let r=advance(&s,run[0],run[1] as usize).unwrap_or_else(|e|panic!("{}: {}",f[0],e));
   assert_eq!(r.status,match f[5]{"complete"=>Status::Complete,"budget"=>Status::Budget,_=>Status::Ambiguous},"{}",f[0]);near(r.elapsed,f[6].parse().unwrap(),f[0]);
   compare(&r.state.particles.iter().flat_map(p_row).collect::<Vec<_>>(),&rows(f[8]).into_iter().flatten().collect::<Vec<_>>(),f[0]);compare(&q_row(&r.state.partition),&q_row(&partition(f[9])),f[0]);
   let ev:Vec<_>=if f[7]=="-"{vec![]}else{f[7].split(';').collect()};assert_eq!(r.events.len(),ev.len(),"{}",f[0]);
   for (a,b) in r.events.iter().zip(ev){let v:Vec<_>=b.split(',').collect();let kind=match v[0]{"wall"=>Kind::Wall,"stop"=>Kind::Stop,"partition"=>Kind::Partition,_=>Kind::Pair};assert_eq!(a.contact.kind,kind);let idx=|s:&str|if s=="-1"{NONE}else{s.parse().unwrap()};assert_eq!(a.contact.i,idx(v[1]));assert_eq!(a.contact.j,idx(v[2]));assert_eq!(a.contact.wall,idx(v[3]));compare(&[a.elapsed,a.impulse[0],a.impulse[1]],&v[4..].iter().map(|x|x.parse().unwrap()).collect::<Vec<_>>(),f[0]);}
   compare(&[r.wall_impulse.as_slice(),r.partition_impulse.as_slice(),r.boundary_momentum.as_slice()].concat(),&vals(f[10]),f[0]);near(r.energy_change,0.,f[0]);compare(&r.momentum_residual,&[0.,0.],f[0]);
  }
 }
 #[test]fn seed_and_statistics(){
  let g=[Preparation{count:128,m:1.,r:0.02,kt:1.,species:0,side:0},Preparation{count:128,m:4.,r:0.02,kt:1.,species:1,side:0}];
  let s=prepare([10.,10.],&g,None,42).unwrap();assert_eq!(s,prepare([10.,10.],&g,None,42).unwrap());assert_ne!(s,prepare([10.,10.],&g,None,43).unwrap());let a=observables(&s).unwrap();assert_eq!(a[0].count,256);assert_eq!(a[0].mass,640.);
  for species in [0,1]{let mean=s.particles.iter().filter(|p|p.species==species).map(|p|p.m*dot(p.v,p.v)/2.).sum::<f64>()/128.;assert!((mean-1.).abs()<5./128_f64.sqrt())}
  let h=speed_histogram(&s,&[0.,0.5,1.,2.,4.,8.]).unwrap();assert_eq!(h.counts.iter().sum::<usize>()+h.below+h.above,256);
  let gs=[Preparation{count:4,m:1.,r:0.125,kt:1.,species:0,side:-1},Preparation{count:4,m:4.,r:0.125,kt:2.,species:1,side:1}];
  let seeded=prepare([10.,10.],&gs,Some(Partition{x:5.,v:0.,m:2.,min:1.,max:9.}),42).unwrap();compare(&seeded.particles.iter().flat_map(p_row).collect::<Vec<_>>(),&rows(include_str!("../../oracle/molecular-prepare.txt").trim()).into_iter().flatten().collect::<Vec<_>>(),"seeded reference");
  let mut bad=s.clone();bad.particles[1].x=bad.particles[0].x;assert!(advance(&bad,1.,100).is_err());assert!(advance(&s,-1.,100).is_err());assert!(prepare([10.,10.],&g,None,0).is_err());
 }
}
