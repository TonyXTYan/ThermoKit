//! Bounded closed three-dimensional hard-sphere gas; consistent caller units.
pub type V=[f64;3];
pub type Checked<T>=Result<T,&'static str>;
#[derive(Clone,Debug,PartialEq)]
pub struct Sphere{pub id:u64,pub species:u8,pub m:f64,pub r:f64,pub x:V,pub v:V,pub flight_length:f64,pub flight_time:f64,pub flight_known:bool}
#[derive(Clone,Debug,PartialEq)]
pub struct State{pub size:V,pub t:f64,pub particles:Vec<Sphere>}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum Status{Complete,Ambiguous,Budget}
#[derive(Clone,Copy,Debug)]
pub struct Contact{pub i:usize,pub j:Option<usize>,pub wall:Option<usize>,pub t:f64,pub n:V}
#[derive(Clone,Debug)]
pub struct Flight{pub id:u64,pub species:u8,pub length:f64,pub time:f64,pub complete:bool}
#[derive(Clone,Debug)]
pub struct Event{pub time:f64,pub contact:Contact,pub impulse:V}
#[derive(Clone,Debug)]
pub struct Advance{pub state:State,pub elapsed:f64,pub remaining:f64,pub status:Status,pub tie:Vec<Contact>,pub events:Vec<Event>,pub flights:Vec<Flight>,pub wall_impulse:[f64;6],pub wall_pressure:Option<[f64;6]>,pub energy_change:f64,pub momentum_residual:V,pub boundary_momentum:V}
const E:f64=f64::EPSILON;
fn bound(x:f64,l:f64,h:f64)->bool{x.is_finite()&&x>=l&&x<=h}
fn dot(a:V,b:V)->f64{a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
fn sub(a:V,b:V)->V{std::array::from_fn(|i|a[i]-b[i])}
fn scale(a:V,b:f64)->V{a.map(|x|x*b)}
fn norm(a:V)->f64{a[0].hypot(a[1]).hypot(a[2])}
fn cross(a:V,b:V)->V{[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
fn tol(s:&State)->f64{128.*E*s.size.iter().copied().fold(0.,f64::max)}
fn gap(s:&State,p:&Sphere,k:usize,w:usize)->f64{if w==0{p.x[k]-p.r}else{s.size[k]-p.r-p.x[k]}}
fn same(a:Contact,b:Contact)->bool{a.i==b.i&&a.j==b.j&&a.wall==b.wall}
fn share(a:Contact,b:Contact)->bool{a.i==b.i||b.j==Some(a.i)||a.j==Some(b.i)||a.j.is_some()&&a.j==b.j}
pub fn validate(s:&State)->Checked<()>{
 if !s.size.iter().all(|&x|bound(x,0.01,100.))||!bound(s.t,0.,1e8)||s.particles.len()>128{return Err("Invalid box/time/count")}
 let b=tol(s);let d=s.size.iter().copied().fold(f64::INFINITY,f64::min);
 for (i,p) in s.particles.iter().enumerate(){
  if p.id>9007199254740991||s.particles[..i].iter().any(|q|q.id==p.id)||!bound(p.m,1e-4,1e4)||!bound(p.r,1e-5,d/2.)||2.*p.r>=d||!p.x.iter().all(|x|x.is_finite())||!p.v.iter().all(|&x|bound(x,-1e4,1e4))||!bound(p.flight_length,0.,1e12)||!bound(p.flight_time,0.,1e8){return Err("Invalid sphere")}
  for k in 0..3{for w in 0..2{if gap(s,p,k,w)< -b{return Err("Outside box")}}}
  for q in s.particles.iter().skip(i+1){if norm(sub(p.x,q.x))<p.r+q.r-b{return Err("Overlapping spheres")}}
 }Ok(())
}
fn wall(i:usize,w:usize,t:f64)->Contact{Contact{i,j:None,wall:Some(w),t,n:[0.;3]}}
fn pair(i:usize,j:usize,t:f64,n:V)->Contact{Contact{i,j:Some(j),wall:None,t,n}}
fn touching(s:&State)->Vec<Contact>{let mut out=vec![];let b=tol(s);for(i,p)in s.particles.iter().enumerate(){for k in 0..3{for w in 0..2{if gap(s,p,k,w)<=b{out.push(wall(i,2*k+w,0.))}}}for(j,q)in s.particles.iter().enumerate().skip(i+1){if norm(sub(p.x,q.x))-p.r-q.r<=b{out.push(pair(i,j,0.,[0.;3]))}}}out}
fn candidates(s:&State,dt:f64)->Checked<Vec<Contact>> {
 let mut out=vec![];let b=tol(s);
 for(i,p)in s.particles.iter().enumerate(){
  for k in 0..3{let v=p.v[k];if v==0.{continue}let w=usize::from(v>0.);let t=gap(s,p,k,w).max(0.)/v.abs();if t.is_finite()&&t<=dt+128.*E*t.max(dt){out.push(wall(i,2*k+w,t.min(dt)))}}
  for(j,q)in s.particles.iter().enumerate().skip(i+1){
   let x=sub(p.x,q.x);let v=sub(p.v,q.v);let d=norm(x);let r=p.r+q.r;let speed=norm(v);if speed==0.{continue}let u=scale(v,1./speed);let along=-dot(x,u);let c=cross(x,u);let miss=norm(c);
   let band=256.*E*(r+p.x.iter().map(|x|x.abs()).sum::<f64>()+q.x.iter().map(|x|x.abs()).sum::<f64>());
   if d-r<=b{let n=scale(x,1./d);if dot(v,n)<0.{out.push(pair(i,j,0.,n))}continue}
   if along<=0.||miss>r+band{continue}
   if (miss-r).abs()<=band{if (along-(band*(2.*r+band)).sqrt()-band)/speed<=dt{return Err("Unresolved grazing pair")}continue}
   // Same swept chord and rationalized travel as pinned CMKit 2D/3D JS.
   let half=((r-miss)*(r+miss)).sqrt();
   let travel=if half<=along/2.{along-half}else{(d-r)*(1.+r/d)/(along/d+half/d)};
   let t=travel/speed;
   if t<0.||!t.is_finite()||t>dt+128.*E*dt{continue}
   let closest=cross(u,c);let y=std::array::from_fn(|k|closest[k]-half*u[k]);let n=scale(y,1./norm(y));
   if dot(v,n)<0.{out.push(pair(i,j,t.min(dt),n))}
  }
 }
 out.sort_by(|a,b|a.t.total_cmp(&b.t).then(a.i.cmp(&b.i)).then(a.j.cmp(&b.j)).then(a.wall.cmp(&b.wall)));Ok(out)
}
fn totals(s:&State)->(f64,V){let mut e=0.;let mut m=[0.;3];for p in &s.particles{e+=p.m*dot(p.v,p.v)/2.;for k in 0..3{m[k]+=p.m*p.v[k]}}(e,m)}
pub fn advance(initial:&State,dt:f64,max_events:usize)->Checked<Advance>{
 validate(initial)?;if !bound(dt,0.,100.)||max_events==0||max_events>10000{return Err("Invalid step/budget")}
 let mut s=initial.clone();let (e0,p0)=totals(&s);let mut events=vec![];let mut flights=vec![];let mut wi=[0.;6];let mut boundary=[0.;3];let mut err=vec![[0.;3];s.particles.len()];let mut elapsed=0.;let mut status=Status::Complete;let mut tie=vec![];
 while elapsed<dt{
  let remain=dt-elapsed;let cs=candidates(&s,remain)?;let t=cs.first().map_or(remain,|c|c.t);
  for(i,p)in s.particles.iter_mut().enumerate(){for k in 0..3{let z=t*p.v[k]-err[i][k];let y=p.x[k]+z;err[i][k]=(y-p.x[k])-z;p.x[k]=y}p.flight_length+=t*norm(p.v);p.flight_time+=t}elapsed+=t;s.t=initial.t+elapsed;
  if cs.is_empty(){break}let first=cs[0];let touch=touching(&s);
  let active:Vec<_>=cs.into_iter().filter(|c|c.t-first.t<=128.*E*c.t.max(first.t)&&touch.iter().any(|&x|same(x,*c))).collect();
  if active.iter().any(|&a|touch.iter().any(|&b|!same(a,b)&&share(a,b))){status=Status::Ambiguous;tie=touch;break}
  if active.is_empty(){status=Status::Ambiguous;tie=vec![first];break}
  if events.len()+active.len()>max_events{status=Status::Budget;break}
  for c in active{
   let p=&mut s.particles[c.i];let old=p.v;
   if let Some(w)=c.wall{let k=w/2;let imp=2.*p.m*old[k].abs();p.x[k]=if w%2==1{s.size[k]-p.r}else{p.r};err[c.i][k]=0.;p.v[k]=-old[k];wi[w]+=imp;let signed=if w%2==1{-imp}else{imp};boundary[k]+=signed;let mut v=[0.;3];v[k]=signed;events.push(Event{time:s.t,contact:c,impulse:v});}
   else if let Some(j)=c.j{let (a,b)=s.particles.split_at_mut(j);let p=&mut a[c.i];let q=&mut b[0];for r in [&mut *p,&mut *q]{flights.push(Flight{id:r.id,species:r.species,length:r.flight_length,time:r.flight_time,complete:r.flight_known});r.flight_length=0.;r.flight_time=0.;r.flight_known=true}
    let kick=-2.*dot(sub(p.v,q.v),c.n);let ma=p.m.max(q.m);let ap=p.m/ma;let aq=q.m/ma;
    for k in 0..3{p.v[k]+=c.n[k]*kick*aq/(ap+aq);q.v[k]-=c.n[k]*kick*ap/(ap+aq)}
    events.push(Event{time:s.t,contact:c,impulse:scale(sub(p.v,old),p.m)});
   }
  }
  validate(&s)?;
 }
 let areas=[s.size[1]*s.size[2],s.size[0]*s.size[2],s.size[0]*s.size[1]];let pressure=if elapsed==0.{None}else{Some(std::array::from_fn(|i|if wi[i]==0.{0.}else{wi[i]/areas[i/2]/elapsed}))};
 if pressure.is_some_and(|p|!p.iter().all(|x|x.is_finite())){return Err("Unrepresentable pressure")}
 let (e,p)=totals(&s);Ok(Advance{state:s,elapsed,remaining:dt-elapsed,status,tie,events,flights,wall_impulse:wi,wall_pressure:pressure,energy_change:e-e0,momentum_residual:sub(sub(p,p0),boundary),boundary_momentum:boundary})
}
#[cfg(test)] mod tests{
 use super::*;
 fn p(id:u64,x:V,v:V)->Sphere{Sphere{id,species:0,m:1.,r:0.5,x,v,flight_length:0.,flight_time:0.,flight_known:false}}
 fn state(particles:Vec<Sphere>)->State{State{size:[10.;3],t:0.,particles}}
 #[test]fn head_on(){let a=advance(&state(vec![p(0,[2.,5.,5.],[1.,0.,0.]),p(1,[5.,5.,5.],[0.;3])]),3.,100).unwrap();assert_eq!(a.status,Status::Complete);assert_eq!(a.state.particles[0].v,[0.;3]);assert_eq!(a.state.particles[1].v,[1.,0.,0.]);assert_eq!(a.events[0].time,2.);assert!(!a.flights[0].complete);assert_eq!(a.energy_change,0.);assert_eq!(a.momentum_residual,[0.;3]);}
 #[test]fn endpoint(){for k in 0..3{for s in [-1.,1.]{let mut v=[0.;3];v[k]=s;let a=advance(&state(vec![p(0,[5.;3],v)]),4.5,100).unwrap();assert_eq!(a.events.len(),1);assert_eq!(a.state.particles[0].v[k],-s);assert_eq!(a.wall_impulse[2*k+usize::from(s>0.)],2.);assert_eq!(a.momentum_residual,[0.;3]);}}}
 #[test]fn dormant(){let a=advance(&state(vec![p(0,[1.,5.,5.],[1.,0.,0.]),p(1,[3.,5.,5.],[0.;3]),p(2,[4.,5.,5.],[0.;3])]),2.,100).unwrap();assert_eq!(a.status,Status::Ambiguous);assert_eq!(a.elapsed,1.);assert!(a.events.is_empty());}
 #[test]fn grazing(){assert!(advance(&state(vec![p(0,[2.,4.,5.],[1.,0.,0.]),p(1,[5.;3],[0.;3])]),4.,100).is_err());}
}
