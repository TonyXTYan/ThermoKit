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
fn sweep(a:&Particle,b:&Particle,dt:f64)->Checked<Option<(f64,V)>>{
 let x=sub(a.x,b.x);let v=sub(a.v,b.v);let rad=a.r+b.r;let distance=norm(x);let d=snap(distance,rad);
 let speed=norm(v);if speed==0.{return Ok(None)}
 let u=unit(v);let along=-dot(x,u);let cross=x[0]*u[1]-x[1]*u[0];let c=[cross*u[1],-cross*u[0]];
 let raw_miss=cross.abs();
 if v[0]!=0.&&v[1]!=0.{
  let band=128.*f64::EPSILON*(a.x[0].abs()+a.x[1].abs()+b.x[0].abs()+b.x[1].abs()+rad);
  if (raw_miss-rad).abs()<=band{
   let bound=band.sqrt()*(2.*rad+band).sqrt();let travel=speed*dt;
   if !(along+band<0.||along-bound-band>travel*(1.+128.*f64::EPSILON)){return Err("Unresolved near-tangent pair; rescale or use higher precision")}
   return Ok(None)
  }
 }
 if d<=rad{return Ok(Some((0.,if d==0.{[1.,0.]}else{unit(x)})))}
 if along<=0.{return Ok(None)}
 let half=if (raw_miss-rad).abs()<=16.*f64::EPSILON*rad{
  let k=if v[0]==0.{0}else{1};let aa=a.x[k];let bb=b.x[k];let d=aa-bb;let z=d-aa;let derr=(aa-(d-z))-(bb+z);
  let rr=rad-a.r;let rerr=(a.r-(rad-rr))+(b.r-rr);
  let gap=(rad-d.abs())+(rerr-d.signum()*derr);
  if gap<=0.{return Ok(None)}gap.sqrt()*(rad+d.abs()).sqrt()
 }else{
  if raw_miss>rad{return Ok(None)}
  rad*(((rad-raw_miss)/rad)*(1.+raw_miss/rad)).sqrt()
 };
 let travel=if half<=along/2.{along-half}else{(distance-rad)*((1.+rad/distance)/(along/distance+half/distance))};
 let mut t=travel/speed;if t>dt&&t-dt<=16.*f64::EPSILON*t.max(dt){t=dt}if t>dt{return Ok(None)}
 Ok(Some((t,unit([c[0]-half*u[0],c[1]-half*u[1]]))))
}
fn candidates(s:&State,dt:f64,step_duration:f64)->Checked<Vec<Candidate>>{
 let mut cs=vec![];let [w,h]=s.size;let tol=64.*f64::EPSILON*w.max(h);
 {let mut add=|gap:f64,closing:f64,kind,i,j,n,wall|{if closing>0.{let mut time=gap.max(0.)/closing;if time>dt&&gap-closing*dt<=tol&&time-dt<=64.*f64::EPSILON*time.max(step_duration){time=dt}if time<=dt{cs.push(Candidate{time,kind,i,j,n,wall})}}};
 for (i,p) in s.particles.iter().enumerate(){
  add(p.x[0]-p.r,-p.v[0],Kind::Wall,i,NONE,[1.,0.],0);
  add(w-p.r-p.x[0],p.v[0],Kind::Wall,i,NONE,[-1.,0.],1);
  add(p.x[1]-p.r,-p.v[1],Kind::Wall,i,NONE,[0.,1.],2);
  add(h-p.r-p.x[1],p.v[1],Kind::Wall,i,NONE,[0.,-1.],3);
  if let Some(q)=&s.partition{let d=p.side as f64;add(d*(p.x[0]-q.x)-p.r,-d*(p.v[0]-q.v),Kind::Partition,i,NONE,[d,0.],if p.side==-1{0}else{1});}
 }
 if let Some(q)=&s.partition{add(q.x-q.min,-q.v,Kind::Stop,NONE,NONE,[1.,0.],0);add(q.max-q.x,q.v,Kind::Stop,NONE,NONE,[-1.,0.],1);}}
 for (i,a) in s.particles.iter().enumerate(){for (j,b) in s.particles.iter().enumerate().skip(i+1){if a.side!=b.side{continue}if let Some((time,n))=sweep(a,b,dt)?{if dot(sub(a.v,b.v),n)<0.{cs.push(Candidate{time,kind:Kind::Pair,i,j,n,wall:NONE})}}}}
 cs.sort_by(|a,b|a.time.partial_cmp(&b.time).unwrap().then(a.kind.cmp(&b.kind)).then(a.i.cmp(&b.i)).then(a.j.cmp(&b.j)).then(a.wall.cmp(&b.wall)));
 Ok(cs)
}
fn resources(e:&Candidate)->Vec<usize>{match e.kind{Kind::Pair=>vec![e.i,e.j],Kind::Partition=>vec![e.i,NONE],Kind::Stop=>vec![NONE],Kind::Wall=>vec![e.i]}}
fn shares(a:&Candidate,b:&Candidate)->bool{let r=resources(b);resources(a).iter().any(|i|r.contains(i))}
fn same_contact(a:&Candidate,b:&Candidate)->bool{a.kind==b.kind&&a.i==b.i&&a.j==b.j&&a.wall==b.wall}
fn touching(s:&State)->Vec<Candidate>{
 let mut out=vec![];let [w,h]=s.size;let tol=64.*f64::EPSILON*w.max(h);
 let mut add=|gap:f64,kind,i,j,n,wall|{if gap<=tol{out.push(Candidate{time:0.,kind,i,j,n,wall})}};
 for(i,p)in s.particles.iter().enumerate(){
  add(p.x[0]-p.r,Kind::Wall,i,NONE,[1.,0.],0);add(w-p.r-p.x[0],Kind::Wall,i,NONE,[-1.,0.],1);
  add(p.x[1]-p.r,Kind::Wall,i,NONE,[0.,1.],2);add(h-p.r-p.x[1],Kind::Wall,i,NONE,[0.,-1.],3);
  if let Some(q)=&s.partition{let d=p.side as f64;add(d*(p.x[0]-q.x)-p.r,Kind::Partition,i,NONE,[d,0.],if p.side==-1{0}else{1});}
 }
 if let Some(q)=&s.partition{add(q.x-q.min,Kind::Stop,NONE,NONE,[1.,0.],0);add(q.max-q.x,Kind::Stop,NONE,NONE,[-1.,0.],1);}
 for(i,a)in s.particles.iter().enumerate(){for(j,b)in s.particles.iter().enumerate().skip(i+1){if a.side==b.side{let x=sub(a.x,b.x);let d=norm(x);add(d-a.r-b.r,Kind::Pair,i,j,[x[0]/d,x[1]/d],NONE);}}}
 out
}
fn pressure<const N:usize>(impulse:[f64;N],elapsed:f64,length:[f64;N])->Checked<Option<[f64;N]>>{
 if elapsed==0.{return Ok(None)}
 let p=std::array::from_fn(|i|if impulse[i]==0.{0.}else{(impulse[i]/length[i])/elapsed});
 if p.iter().any(|x|!x.is_finite()){return Err("Unrepresentable pressure; increase interval or rescale units")}
 Ok(Some(p))
}
fn drift(s:&mut State,dt:f64,err:&mut [V]){
 if dt==0.{return}
 fn add(x:f64,d:f64,e:&mut f64)->f64{let u=d-*e;let v=x+u;*e=(v-x)-u;v}
 for(i,p)in s.particles.iter_mut().enumerate(){for k in 0..2{p.x[k]=add(p.x[k],dt*p.v[k],&mut err[i][k])}}
 if let Some(q)=&mut s.partition{q.x=add(q.x,dt*q.v,&mut err[s.particles.len()][0])}
}
fn response(a:V,b:V,n:V,ma:f64,mb:Option<f64>)->(V,V){
 let n=unit(n);let speed=dot(sub(a,b),n);if speed>=0.{return(a,b)}
 let delta=[n[0]*(-2.*speed),n[1]*(-2.*speed)];
 let (sa,sb)=if let Some(mb)=mb{let m=ma.max(mb);let (ma,mb)=(ma/m,mb/m);(mb/(ma+mb),-ma/(ma+mb))}else{(1.,0.)};
 ([a[0]+sa*delta[0],a[1]+sa*delta[1]],[b[0]+sb*delta[0],b[1]+sb*delta[1]])
}
pub fn advance(initial:&State,dt:f64,max_events:usize)->Checked<Advance>{
 validate(initial)?;
 if !bounded(dt,0.,1e3)||!(1..=10000).contains(&max_events)||initial.t+dt>1e12||(dt>0.&&initial.t+dt<=initial.t){return Err("Invalid duration or budget")}
 let mut s=initial.clone();let (before_e,before_p)=totals(&s);let mut events=vec![];let mut tie=vec![];let(mut wall_impulse,mut partition_impulse,mut boundary_momentum)=([0.;4],[0.;2],[0.;2]);let mut elapsed=0.;let mut elapsed_error=0.;let mut drift_error=vec![[0.;2];s.particles.len()+1];let mut status=Status::Complete;
 while dt>0.&&elapsed<=dt{
  let rem=dt-elapsed;let cs=candidates(&s,rem,dt)?;
  if cs.is_empty(){drift(&mut s,rem,&mut drift_error);elapsed=dt;s.t=initial.t+elapsed;break}
  if events.len()>=max_events{status=Status::Budget;break}
  let e=cs[0].clone();let mut conflict=Vec::new();
  drift(&mut s,e.time,&mut drift_error);if e.time>0.{let d=e.time-elapsed_error;let next=elapsed+d;elapsed_error=(next-elapsed)-d;elapsed=next.max(elapsed).min(dt);}s.t=initial.t+elapsed;
  for mut c in touching(&s){if shares(&e,&c)&&!same_contact(&e,&c)&&!conflict.iter().any(|x|same_contact(x,&c)){c.time=e.time;conflict.push(c)}}
  if !conflict.is_empty(){status=Status::Ambiguous;tie.push(e);tie.extend(conflict);break}
  let impulse;
  if e.kind==Kind::Stop{let q=s.partition.as_mut().unwrap();let old=q.v;q.x=if e.wall==0{q.min}else{q.max};drift_error[s.particles.len()][0]=0.;q.v=-q.v;impulse=[q.m*(q.v-old),0.];boundary_momentum[0]+=impulse[0]}
  else{
   if e.kind==Kind::Wall{let k=e.wall/2;let a=&mut s.particles[e.i];a.x[k]=if e.wall%2==0{a.r}else{s.size[k]-a.r};drift_error[e.i][k]=0.;}
   let a=&s.particles[e.i];let (old,ma)=(a.v,a.m);let (b,mb)=match e.kind{Kind::Pair=>{let b=&s.particles[e.j];(b.v,Some(b.m))},Kind::Partition=>{let q=s.partition.as_ref().unwrap();([q.v,0.],Some(q.m))},_ => ([0.,0.],None)};
   let (a_new,b_new)=response(old,b,e.n,ma,mb);s.particles[e.i].v=a_new;impulse=[ma*(a_new[0]-old[0]),ma*(a_new[1]-old[1])];
   match e.kind{Kind::Pair=>s.particles[e.j].v=b_new,Kind::Partition=>{s.partition.as_mut().unwrap().v=b_new[0];partition_impulse[e.wall]+=impulse[0].abs()},Kind::Wall=>{wall_impulse[e.wall]+=norm(impulse);for k in 0..2{boundary_momentum[k]+=impulse[k]}},_=>unreachable!()}
  }
  events.push(Event{contact:e,time:s.t,elapsed,impulse});validate(&s)?;
 }
 validate(&s)?;let (after_e,after_p)=totals(&s);let lengths=[s.size[1],s.size[1],s.size[0],s.size[0]];
 let wall_pressure=pressure(wall_impulse,elapsed,lengths)?;
 let partition_pressure=pressure(partition_impulse,elapsed,[s.size[1];2])?;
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
  let gs:Vec<_>=groups.iter().filter(|g|g.side==side&&g.count>0).collect();let count:usize=gs.iter().map(|g|g.count).sum();if count==0{continue}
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
  let lines=include_str!("../../oracle/molecular-fixtures.txt");assert_eq!(lines.lines().count(),55);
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

 #[test]fn split_contact_pressure_and_empty_groups(){
  let left=Particle{m:1.,r:0.25,x:[3.,2.],v:[1.,0.],species:0,side:-1};
  let right=Particle{m:1.,r:0.25,x:[7.+2_f64.powi(-46),4.],v:[-1.,0.],species:1,side:1};
  for particles in [vec![left.clone(),right.clone()],vec![right,left]]{
   let s=State{size:[10.,5.],t:0.,particles,partition:Some(Partition{x:5.,v:0.,m:2.,min:1.,max:9.})};
   for dt in [1.75,2.]{let r=advance(&s,dt,100).unwrap();assert_eq!(r.status,Status::Ambiguous);assert_eq!(r.elapsed,1.75);assert!(r.events.is_empty());assert_eq!(r.tie.len(),2);assert_eq!(r.state.partition.unwrap().v,0.);}
   let a=advance(&s,1.,100).unwrap();let b=advance(&a.state,0.75,100).unwrap();assert_eq!(b.status,Status::Ambiguous);assert_eq!(b.state.t,1.75);assert!(b.events.is_empty());
  }
  let mut s=State{size:[0.001,0.001],t:0.,particles:vec![],partition:None};let a=advance(&s,f64::from_bits(1),100).unwrap();
  assert_eq!(a.wall_pressure,Some([0.;4]));assert_eq!(a.partition_pressure,Some([0.;2]));
  s.particles.push(Particle{m:1.,r:0.0001,x:[0.0001,0.0005],v:[-1.,0.],species:0,side:0});assert!(advance(&s,1e-320,100).unwrap_err().contains("Unrepresentable pressure"));
  let g=Preparation{count:100,m:1.,r:0.1,kt:1.,species:0,side:0};let z=Preparation{count:0,r:4.9,species:1,..g.clone()};
  assert_eq!(prepare([10.,10.],&[g.clone()],None,1).unwrap(),prepare([10.,10.],&[g,z],None,1).unwrap());
 }

 #[test]fn rational_endpoint_schedules(){
  let(mut complete,mut corners)=(0,0);
  for id in 0_i64..800{
   let k=(id%2)as usize;let other=1-k;let sign=if id%4<2{1}else{-1};let rad=1+id%3;
   let(mut size,mut pos,mut vel)=([0_i64;2],[0_i64;2],[0_i64;2]);size[k]=4*(20+id%17);size[other]=4*(5+id%7);
   let l=size.map(|w|w-2*rad);pos[k]=rad+1+(id*37+11)%(l[k]-1);pos[other]=rad+1+(id*19+3)%(l[other]-1);
   vel[k]=sign*(1<<(id/4%4));vel[other]=(if id%8<4{1}else{-1})*(11+(id*13)%41);
   let d=if vel[k]>0{size[k]-rad-pos[k]}else{pos[k]-rad};let den=vel[k].abs();let dt=d as f64/den as f64;let m=(1+id%13)as f64/4.;
   let mut times=vec![];
   for a in 0..2{let n=vel[a].abs();let mut q=if vel[a]>0{size[a]-rad-pos[a]}else{pos[a]-rad};let mut sign=vel[a].signum();
    while q*den<=d*n{times.push((q,n,a,sign));q+=l[a];sign= -sign;}
   }
   times.sort_by(|a,b|(a.0*b.1).cmp(&(b.0*a.1)));
   let stop=times.windows(2).position(|w|w[0].0*w[1].1==w[1].0*w[0].1);let (used,t,status)=if let Some(i)=stop{corners+=1;(&times[..i],times[i].0 as f64/times[i].1 as f64,Status::Ambiguous)}else{complete+=1;(&times[..],dt,Status::Complete)};
   let s=State{size:size.map(|v|v as f64/4.),t:0.,partition:None,particles:vec![Particle{m,r:rad as f64/4.,x:pos.map(|v|v as f64/4.),v:vel.map(|v|v as f64/4.),species:0,side:0}]};let r=advance(&s,dt,10000).unwrap();let tag=format!("schedule {id}");
   assert_eq!(r.status,status,"{tag}");near(r.elapsed,t,&tag);assert!(r.elapsed<=dt);assert_eq!(r.events.len(),used.len(),"{tag}");
   let mut vv=vel.map(|v|v as f64/4.);let mut ledger=[0.;4];
   for(e,a)in used.iter().zip(r.events.iter()){let j=2*e.2+usize::from(e.3>0);assert_eq!(a.contact.wall,j,"{tag}");near(a.elapsed,e.0 as f64/e.1 as f64,&tag);ledger[j]+=2.*m*vv[e.2].abs();vv[e.2]*= -1.;}
   compare(&r.state.particles[0].v,&vv,&tag);compare(&r.wall_impulse,&ledger,&tag);
   let pp=std::array::from_fn::<_,2,_>(|a|{let z=(pos[a]as f64-rad as f64+vel[a]as f64*t).rem_euclid(2.*l[a]as f64);(rad as f64+z.min(2.*l[a]as f64-z))/4.});
   compare(&r.state.particles[0].x,&pp,&tag);near(r.energy_change,0.,&tag);
  }
  assert_eq!(complete+corners,800);assert!(corners>0&&complete>700);
 }

 #[test]fn split_endpoint_and_grazing(){
  let s=State{size:[23.,18.],t:0.,partition:None,particles:vec![Particle{m:3.5,r:0.25,x:[3.25,2.25],v:[0.75,1.75],species:0,side:0}]};
  let d=26.-1e-8;let a=advance(&s,d,100).unwrap();assert_eq!(a.events.len(),2);assert_eq!(a.state.particles[0].v[0],0.75);
  let b=advance(&a.state,26.-d,100).unwrap();let c=advance(&s,26.,100).unwrap();assert_eq!(b.events.len(),1);assert_eq!(b.events[0].contact.wall,1);compare(&p_row(&b.state.particles[0]),&p_row(&c.state.particles[0]),"split endpoint");
  let pair=|y|State{size:[10.,10.],t:0.,partition:None,particles:vec![Particle{m:1.,r:0.5,x:[2.,y],v:[2.,0.],species:0,side:0},Particle{m:1.,r:0.5,x:[5.,2.],v:[0.,0.],species:1,side:0}]};
  assert!(advance(&pair(3.+2_f64.powi(-50)),2.,100).unwrap().events.is_empty());assert_eq!(advance(&pair(3.-2_f64.powi(-50)),2.,100).unwrap().events.len(),1);
  let mut q=pair(2.8);q.particles[0].x=[4.6,2.8];q.particles[0].v=[3.,4.];q.particles[1].x=[5.,5.];assert!(advance(&q,1.,100).unwrap_err().contains("Unresolved near-tangent"));
 }

 #[test]fn scaled_nonaxial_tangent_families(){
  for id in 0_i32..1000{
   let exp=-6+id%16;let w=2_f64.powi(exp);let large=id/16%2==1;
   let p=(if id%4<2{1.}else{-1.})*(if large{5.}else{3.});let q=(if id%8<4{1.}else{-1.})*(if large{12.}else{4.});let h=if large{13.}else{5.};
   let b=2_f64.powi((-20+id/32%13).min(exp-8));let r=h*b/2.;let v=[p*w/64.,q*w/64.];let bb=[w*(if id%3==0{3./8.}else{5./8.}),w/2.];
   let make=|f:f64|State{size:[w,w],t:0.,partition:None,particles:vec![Particle{m:1.,r,x:[bb[0]-v[0]+q*b*f,bb[1]-v[1]-p*b*f],v,species:0,side:0},Particle{m:1.,r,x:bb,v:[0.,0.],species:1,side:0}]};
   let tag=format!("tangent family {id}");let tangent=make(1.);
   assert!(advance(&tangent,2.,100).unwrap_err().contains("Unresolved near-tangent"),"{tag}");
   for sign in [-1.,1.]{let mut s=make(1.);let x=s.particles[0].x[0];s.particles[0].x[0]=f64::from_bits(if sign*q>0.{x.to_bits()+1}else{x.to_bits()-1});assert!(advance(&s,2.,100).unwrap_err().contains("Unresolved near-tangent"),"{tag}");}
   assert!(advance(&tangent,0.5,100).unwrap().events.is_empty(),"{tag}");
   let hit=advance(&make(15./16.),2.,100).unwrap();let miss=advance(&make(17./16.),2.,100).unwrap();
   assert_eq!(hit.status,Status::Complete,"{tag}");assert_eq!(hit.events.len(),1,"{tag}");assert_eq!(hit.events[0].contact.kind,Kind::Pair);
   let speed=norm(v);let chord=h*b*31_f64.sqrt()/16.;near(hit.events[0].elapsed,1.-chord/speed,&tag);
   assert!((norm(hit.events[0].impulse)-speed*31_f64.sqrt()/16.).abs()<=1e-6*speed,"{tag}");
   assert_eq!(miss.status,Status::Complete,"{tag}");assert!(miss.events.is_empty(),"{tag}");
  }
  let s=State{size:[1000.,1000.],t:0.,partition:None,particles:vec![Particle{m:1.,r:5.*2_f64.powi(-21),x:[497.00000381469727,595.999997138977],v:[3.,4.],species:0,side:0},Particle{m:1.,r:5.*2_f64.powi(-21),x:[500.,600.],v:[0.,0.],species:1,side:0}]};
  assert!(advance(&s,2.,100).unwrap_err().contains("Unresolved near-tangent"));
 }
}
