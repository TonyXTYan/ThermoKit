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
#[derive(Clone,Debug,PartialEq)]
pub struct Partition{pub x:f64,pub v:f64,pub m:f64,pub min:f64,pub max:f64}
#[derive(Clone,Debug,PartialEq)]
pub struct PartitionState{pub gas:State,pub partition:Partition,pub sides:Vec<i8>}
#[derive(Clone,Debug)]
pub struct PartitionAdvance{pub advance:Advance,pub partition:Partition,pub sides:Vec<i8>,pub partition_impulse:[f64;2],pub partition_pressure:Option<[f64;2]>,pub stop_impulse:[f64;2],pub gas_energy_change:f64,pub partition_energy_change:f64}
impl PartitionAdvance{pub fn state(&self)->PartitionState{PartitionState{gas:self.advance.state.clone(),partition:self.partition.clone(),sides:self.sides.clone()}}}
const NONE:usize=usize::MAX;
const E:f64=f64::EPSILON;
fn bound(x:f64,l:f64,h:f64)->bool{x.is_finite()&&x>=l&&x<=h}
fn resolved_speed(x:f64)->bool{x==0.||x.abs()>=1e-100}
fn dot(a:V,b:V)->f64{a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
fn sub(a:V,b:V)->V{std::array::from_fn(|i|a[i]-b[i])}
fn scale(a:V,b:f64)->V{a.map(|x|x*b)}
fn norm(a:V)->f64{a[0].hypot(a[1]).hypot(a[2])}
fn cross(a:V,b:V)->V{[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
fn grow(a:&[f64],b:f64)->Vec<f64>{let mut q=b;let mut o=vec![];for &x in a{let z=q+x;let bv=z-q;let y=(q-(z-bv))+(x-bv);if y!=0.{o.push(y)}q=z}if q!=0.{o.push(q)}o}
fn sum(a:&[f64],b:&[f64])->Vec<f64>{b.iter().fold(a.to_vec(),|a,&x|grow(&a,x))}
fn prod(a:f64,b:f64)->[f64;2]{let p=a*b;[a.mul_add(b,-p),p]}
fn mul(a:&[f64],b:&[f64])->Vec<f64>{let mut o=vec![];for &x in a{for &y in b{o=sum(&o,&prod(x,y));}}o}
fn diff(a:f64,b:f64)->Vec<f64>{sum(&[a],&[-b])}
fn sign(a:&[f64])->f64{a.last().copied().unwrap_or(0.)}
fn radial(a:&Sphere,b:&Sphere,t:f64)->Vec<f64>{let mut o=vec![];for k in 0..3{let x=sum(&diff(a.x[k],b.x[k]),&mul(&diff(a.v[k],b.v[k]),&[t]));o=sum(&o,&mul(&x,&x))}let r=sum(&[a.r],&[b.r]);sum(&o,&mul(&r,&r).iter().map(|x|-x).collect::<Vec<_>>())}
fn approach(a:&Sphere,b:&Sphere)->f64{let mut o=vec![];for k in 0..3{o=sum(&o,&mul(&diff(a.x[k],b.x[k]),&diff(a.v[k],b.v[k])))}o.iter().sum()}
struct Anchor{g:Vec<f64>,width:Vec<f64>,speed:f64,from:f64,hits:usize}
fn anchor(s:&State,p:&Sphere,k:usize,from:f64)->Anchor{Anchor{g:if p.v[k]>0.{sum(&diff(s.size[k],p.r),&[-p.x[k]])}else{diff(p.x[k],p.r)},width:sum(&[s.size[k]],&[-2.*p.r]),speed:p.v[k].abs(),from,hits:0}}
fn wall_end(a:&Anchor,t:f64)->f64{sign(&sum(&sum(&a.g,&mul(&a.width,&[a.hits as f64])),&mul(&diff(t,a.from),&[-a.speed])))}
fn tol(s:&State)->f64{128.*E*s.size.iter().copied().fold(0.,f64::max)}
fn gap(s:&State,p:&Sphere,k:usize,w:usize)->f64{if w==0{p.x[k]-p.r}else{s.size[k]-p.r-p.x[k]}}
fn same(a:Contact,b:Contact)->bool{a.i==b.i&&a.j==b.j&&a.wall==b.wall}
fn share(a:Contact,b:Contact)->bool{(a.i!=NONE&&a.i==b.i)||b.j==Some(a.i)||a.j==Some(b.i)||a.j.is_some()&&a.j==b.j||a.wall.is_some_and(|w|w>=6)&&b.wall.is_some_and(|w|w>=6)}
fn partition_gap(p:&Sphere,q:&Partition,side:i8)->Vec<f64>{sum(&diff(p.x[0],q.x).iter().map(|x|x*side as f64).collect::<Vec<_>>(),&[-p.r])}
fn relative_rate(p:&Sphere,q:&Partition,side:i8)->Vec<f64>{diff(p.v[0],q.v).iter().map(|x|x*side as f64).collect()}
fn stop_gap(q:&Partition,w:usize)->Vec<f64>{if w==0{diff(q.x,q.min)}else{diff(q.max,q.x)}}
struct ScalarAnchor{g:Vec<f64>,rate:Vec<f64>,from:f64}
fn part_anchor(p:&Sphere,q:&Partition,side:i8,from:f64)->ScalarAnchor{ScalarAnchor{g:partition_gap(p,q,side),rate:relative_rate(p,q,side),from}}
fn stop_anchor(q:&Partition,from:f64)->ScalarAnchor{ScalarAnchor{g:stop_gap(q,usize::from(q.v>0.)),rate:vec![-q.v.abs()],from}}
fn scalar_end(a:&ScalarAnchor,t:f64)->f64{sign(&sum(&a.g,&mul(&diff(t,a.from),&a.rate)))}
fn scalar_candidate(out:&mut Vec<Contact>,g:&[f64],rate:&[f64],dt:f64,end:f64,a:&ScalarAnchor,i:usize,w:usize){let closing=-rate.iter().sum::<f64>();if closing<=0.{return}let t=g.iter().sum::<f64>().max(0.)/closing;if t.is_finite()&&t<=dt+128.*E*t.max(dt)&&scalar_end(a,end)<=0.{out.push(wall(i,w,t.min(dt)))}}
fn unresolved(s:&State,q:Option<&Partition>,sides:&[i8],c:Contact)->bool{
 if let Some(w)=c.wall{
  if w>=8{let q=q.unwrap();let w=w-8;return (if w==1{q.v>0.}else{q.v<0.})&&sign(&stop_gap(q,w))<=0.}
  let p=&s.particles[c.i];if w>=6{let q=q.unwrap();return sign(&partition_gap(p,q,sides[c.i]))<=0.&&sign(&relative_rate(p,q,sides[c.i]))<0.}
  let k=w/2;(if w%2==1{p.v[k]>0.}else{p.v[k]<0.})&&sign(&if w%2==1{sum(&diff(s.size[k],p.r),&[-p.x[k]])}else{diff(p.x[k],p.r)})<=0.
 }else{let a=&s.particles[c.i];let b=&s.particles[c.j.unwrap()];sign(&radial(a,b,0.))<=0.&&approach(a,b)<0.}
}
pub fn validate_partition(s:&PartitionState)->Checked<()>{validate_mode(&s.gas,Some(&s.partition),&s.sides)}
pub fn validate(s:&State)->Checked<()>{validate_mode(s,None,&[])}
fn validate_mode(s:&State,part:Option<&Partition>,sides:&[i8])->Checked<()>{
 if !s.size.iter().all(|&x|bound(x,0.01,100.))||!bound(s.t,0.,1e8)||s.particles.len()>128{return Err("Invalid box/time/count")}
 let b=tol(s);let d=s.size.iter().copied().fold(f64::INFINITY,f64::min);
 if let Some(q)=part{if sides.len()!=s.particles.len()||!bound(q.m,1e-4,1e4)||!bound(q.v,-1e4,1e4)||!resolved_speed(q.v)||!bound(q.min,0.,s.size[0])||!bound(q.max,0.,s.size[0])||q.min>=q.max||!bound(q.x,q.min-b,q.max+b)||s.t==0.&&(q.x<q.min||q.x>q.max){return Err("Invalid moving partition or stops")}}
 for (i,p) in s.particles.iter().enumerate(){
  if p.id>9007199254740991||s.particles[..i].iter().any(|q|q.id==p.id)||!bound(p.m,1e-4,1e4)||!bound(p.r,1e-5,d/2.)||2.*p.r>=d||!p.x.iter().all(|x|x.is_finite())||!p.v.iter().all(|&x|bound(x,-1e4,1e4)&&resolved_speed(x))||!bound(p.flight_length,0.,1e12)||!bound(p.flight_time,0.,1e8){return Err("Invalid sphere")}
  if let Some(q)=part{let side=sides[i];let g=partition_gap(p,q,side);if ![-1,1].contains(&side)||!resolved_speed(p.v[0]-q.v)||g.iter().sum::<f64>()< -b||s.t==0.&&sign(&g)<0.||if side<0{sign(&diff(q.min,2.*p.r))<0.}else{sign(&sum(&diff(s.size[0],q.max),&[-2.*p.r]))<0.}{return Err("Invalid chamber or stop clearance")}}
  for k in 0..3{for w in 0..2{if gap(s,p,k,w)< -b||s.t==0.&&sign(&if w==0{diff(p.x[k],p.r)}else{sum(&diff(s.size[k],p.r),&[-p.x[k]])})<0.{return Err("Outside box")}}}
  for(j,q)in s.particles.iter().enumerate().skip(i+1){if part.is_some()&&sides[i]!=sides[j]{continue}if !sub(p.v,q.v).into_iter().all(resolved_speed){return Err("Unresolved relative velocity component")}if norm(sub(p.x,q.x))<p.r+q.r-b||s.t==0.&&sign(&radial(p,q,0.))<0.{return Err("Overlapping spheres")}}
 }Ok(())
}
fn wall(i:usize,w:usize,t:f64)->Contact{Contact{i,j:None,wall:Some(w),t,n:[0.;3]}}
fn pair(i:usize,j:usize,t:f64,n:V)->Contact{Contact{i,j:Some(j),wall:None,t,n}}
fn touching(s:&State,part:Option<&Partition>,sides:&[i8])->Vec<Contact>{let mut out=vec![];let b=tol(s);for(i,p)in s.particles.iter().enumerate(){for k in 0..3{for w in 0..2{if gap(s,p,k,w)<=b{out.push(wall(i,2*k+w,0.))}}}if let Some(q)=part{if partition_gap(p,q,sides[i]).iter().sum::<f64>()<=b{out.push(wall(i,if sides[i]<0{6}else{7},0.))}}for(j,q)in s.particles.iter().enumerate().skip(i+1){if part.is_some()&&sides[i]!=sides[j]{continue}if norm(sub(p.x,q.x))-p.r-q.r<=b{out.push(pair(i,j,0.,[0.;3]))}}}if let Some(q)=part{for w in 0..2{if stop_gap(q,w).iter().sum::<f64>()<=b{out.push(wall(NONE,8+w,0.))}}}out}
fn candidates(s:&State,dt:f64,end:f64,anchors:&[[Anchor;3]],part:Option<&Partition>,sides:&[i8],pa:&[ScalarAnchor],sa:Option<&ScalarAnchor>)->Checked<Vec<Contact>> {
 let mut out=vec![];
 for(i,p)in s.particles.iter().enumerate(){
  for k in 0..3{let v=p.v[k];if v==0.{continue}let w=usize::from(v>0.);let t=gap(s,p,k,w).max(0.)/v.abs();if t.is_finite()&&t<=dt+128.*E*t.max(dt)&&wall_end(&anchors[i][k],end)<=0.{out.push(wall(i,2*k+w,t.min(dt)))}}
  if let Some(q)=part{scalar_candidate(&mut out,&partition_gap(p,q,sides[i]),&relative_rate(p,q,sides[i]),dt,end,&pa[i],i,if sides[i]<0{6}else{7});}
  for(j,q)in s.particles.iter().enumerate().skip(i+1){
   if part.is_some()&&sides[i]!=sides[j]{continue}let x=sub(p.x,q.x);let v=sub(p.v,q.v);let d=norm(x);let r=p.r+q.r;let speed=norm(v);if speed==0.{continue}let u=scale(v,1./speed);let along=-dot(x,u);let c=cross(x,u);let miss=norm(c);
   let band=256.*E*(r+p.x.iter().map(|x|x.abs()).sum::<f64>()+q.x.iter().map(|x|x.abs()).sum::<f64>());
   let start=radial(p,q,0.);if sign(&start)<=0.{let n=scale(x,1./d);let raw=approach(p,q);if raw<0.{let exact=-raw/d;let closing=-dot(v,n);if closing<=0.||(closing-exact).abs()>1e-8*exact{return Err("Unresolved initial contact approach")}out.push(pair(i,j,0.,n))}continue}
   if along<=0.||miss>r+band{continue}
   if (miss-r).abs()<=band{if (along-(band*(2.*r+band)).sqrt()-band)/speed<=dt{return Err("Unresolved grazing pair")}continue}
   // Same swept chord and rationalized travel as pinned CMKit 2D/3D JS.
   let half=((r-miss)*(r+miss)).sqrt();
   if along>=speed*dt&&sign(&radial(p,q,dt))>0.{continue}
   let travel=if half<=along/2.{along-half}else{start.iter().sum::<f64>()/(along+half)};
   let t=travel/speed;
   if t<0.||!t.is_finite()||t>dt+128.*E*dt{continue}
   let closest=cross(u,c);let y=std::array::from_fn(|k|closest[k]-half*u[k]);let n=scale(y,1./norm(y));
   if dot(v,n)<0.{out.push(pair(i,j,t.min(dt),n))}
  }
 }
 if let Some(q)=part{if q.v!=0.{let w=usize::from(q.v>0.);scalar_candidate(&mut out,&stop_gap(q,w),&[-q.v.abs()],dt,end,sa.unwrap(),NONE,w+8)}}
 out.sort_by(|a,b|a.t.total_cmp(&b.t).then(a.i.cmp(&b.i)).then(a.j.cmp(&b.j)).then(a.wall.cmp(&b.wall)));Ok(out)
}
pub fn advance(initial:&State,dt:f64,max_events:usize)->Checked<Advance>{Ok(advance_mode(initial,dt,max_events,None,&[])?.0)}
pub fn advance_partition(initial:&PartitionState,dt:f64,max_events:usize)->Checked<PartitionAdvance>{let (advance,p)=advance_mode(&initial.gas,dt,max_events,Some(&initial.partition),&initial.sides)?;let (partition,partition_impulse,partition_pressure,stop_impulse,gas_energy_change,partition_energy_change)=p.unwrap();Ok(PartitionAdvance{advance,partition,sides:initial.sides.clone(),partition_impulse,partition_pressure,stop_impulse,gas_energy_change,partition_energy_change})}
type PartitionResult=(Partition,[f64;2],Option<[f64;2]>,[f64;2],f64,f64);
fn advance_mode(initial:&State,dt:f64,max_events:usize,part0:Option<&Partition>,sides:&[i8])->Checked<(Advance,Option<PartitionResult>)>{
 validate_mode(initial,part0,sides)?;if !bound(dt,0.,100.)||!resolved_speed(dt)||initial.t+dt>1e8||dt>0.&&initial.t+dt<=initial.t||max_events==0||max_events>10000{return Err("Invalid step/budget")}
 let mut s=initial.clone();let mut events=vec![];let mut flights=vec![];let mut wt:[Vec<f64>;6]=std::array::from_fn(|_|vec![]);let mut bt:[Vec<f64>;3]=std::array::from_fn(|_|vec![]);let mut err=vec![[0.;3];s.particles.len()];let mut elapsed=0.;let mut status=Status::Complete;let mut tie=vec![];let mut anchors:Vec<[Anchor;3]>=s.particles.iter().map(|p|std::array::from_fn(|k|anchor(&s,p,k,0.))).collect();
 let mut part=part0.cloned();let mut pa=if let Some(q)=part.as_ref(){s.particles.iter().enumerate().map(|(i,p)|part_anchor(p,q,sides[i],0.)).collect::<Vec<_>>()}else{vec![]};let mut sa=part.as_ref().map(|q|stop_anchor(q,0.));let mut qe=0.;let mut st:[Vec<f64>;2]=std::array::from_fn(|_|vec![]);let mut qt:[Vec<f64>;2]=std::array::from_fn(|_|vec![]);let mut qtravel=vec![];let mut qpath=0.;let mut reltravel:Vec<Vec<f64>>=vec![vec![];s.particles.len()];let mut relpath=vec![0.;s.particles.len()];
 while elapsed<dt{
  let remain=dt-elapsed;let cs=candidates(&s,remain,dt,&anchors,part.as_ref(),sides,&pa,sa.as_ref())?;let t=cs.first().map_or(remain,|c|c.t);
  if let Some(q)=part.as_ref(){let delta=prod(t,q.v);qtravel=sum(&qtravel,&delta);qpath+=delta.iter().sum::<f64>().abs();for(i,p)in s.particles.iter().enumerate(){let d=mul(&relative_rate(p,q,sides[i]),&[t]);reltravel[i]=sum(&reltravel[i],&d);relpath[i]+=d.iter().sum::<f64>().abs();}}
  for(i,p)in s.particles.iter_mut().enumerate(){for k in 0..3{let z=t*p.v[k]-err[i][k];let y=p.x[k]+z;err[i][k]=(y-p.x[k])-z;p.x[k]=y}let distance=t*norm(p.v);if t>0.&&p.flight_time+t<=p.flight_time||distance>0.&&p.flight_length+distance<=p.flight_length{return Err("Unrepresentable flight accumulation")}p.flight_length+=distance;p.flight_time+=t}if let Some(q)=part.as_mut(){let z=t*q.v-qe;let y=q.x+z;qe=(y-q.x)-z;q.x=y}if t>0.&&(elapsed+t<=elapsed||initial.t+elapsed+t<=s.t){return Err("Unrepresentable elapsed time")}elapsed+=t;s.t=initial.t+elapsed;
  if cs.is_empty(){break}let first=cs[0];let touch=touching(&s,part.as_ref(),sides);
  let active:Vec<_>=cs.into_iter().filter(|c|c.t-first.t<=128.*E*c.t.max(first.t)&&touch.iter().any(|&x|same(x,*c))).collect();
  if active.iter().any(|&a|touch.iter().any(|&b|!same(a,b)&&share(a,b))){status=Status::Ambiguous;tie=touch;break}
  if active.is_empty(){status=Status::Ambiguous;tie=vec![first];break}
  for &c in &touch{if active.iter().any(|&a|same(a,c)){continue}if unresolved(&s,part.as_ref(),sides,c){return Err(if c.wall.is_some_and(|w|w>=6){"Unresolved rounded partition/stop handoff"}else if c.wall.is_some(){"Unresolved rounded wall handoff"}else{"Unresolved rounded pair handoff"})}}
  if events.len()+active.len()>max_events{status=Status::Budget;break}
  for c in active{
   if let Some(w)=c.wall{if w>=8{let q=part.as_mut().unwrap();let w=w-8;let ip=prod(2.*q.m,q.v.abs());q.x=if w==1{q.max}else{q.min};qe=0.;q.v=-q.v;st[w]=sum(&st[w],&ip);let signed=ip.iter().sum::<f64>()*if w==1{-1.}else{1.};bt[0]=sum(&bt[0],&ip.map(|x|if w==1{-x}else{x}));pa=s.particles.iter().enumerate().map(|(i,p)|part_anchor(p,q,sides[i],elapsed)).collect();sa=Some(stop_anchor(q,elapsed));events.push(Event{time:s.t,contact:c,impulse:[signed,0.,0.]});continue}}
   let p=&mut s.particles[c.i];let old=p.v;
   if let Some(w)=c.wall{if w>=6{let q=part.as_mut().unwrap();let side=w-6;let qv=q.v;let rel=p.v[0]-q.v;let m=p.m.max(q.m);let a=p.m/m;let b=q.m/m;let du=-2.*rel*b/(a+b);let dq=2.*rel*a/(a+b);p.v[0]+=du;q.v+=dq;let actual_p=p.v[0]-old[0];let actual_q=q.v-qv;
    if du==0.||dq==0.||(actual_p-du).abs()>1e-8*du.abs()||(actual_q-dq).abs()>1e-8*dq.abs(){return Err("Unresolved partition velocity update")}
    let ip=mul(&diff(p.v[0],old[0]),&[p.m]);qt[side]=sum(&qt[side],&ip.iter().map(|x|if side==0{-x}else{*x}).collect::<Vec<_>>());let signed=ip.iter().sum();anchors[c.i][0]=anchor(&s,&s.particles[c.i],0,elapsed);pa=s.particles.iter().enumerate().map(|(i,p)|part_anchor(p,q,sides[i],elapsed)).collect();sa=Some(stop_anchor(q,elapsed));events.push(Event{time:s.t,contact:c,impulse:[signed,0.,0.]});continue}}

   if let Some(w)=c.wall{let k=w/2;let imp=2.*p.m*old[k].abs();p.x[k]=if w%2==1{s.size[k]-p.r}else{p.r};err[c.i][k]=0.;p.v[k]=-old[k];anchors[c.i][k].hits+=1;if k==0{if let Some(q)=part.as_ref(){pa[c.i]=part_anchor(p,q,sides[c.i],elapsed)}}let ip=prod(2.*p.m,old[k].abs());wt[w]=sum(&wt[w],&ip);let signed=if w%2==1{-imp}else{imp};bt[k]=sum(&bt[k],&ip.map(|x|if w%2==1{-x}else{x}));let mut v=[0.;3];v[k]=signed;events.push(Event{time:s.t,contact:c,impulse:v});}
   else if let Some(j)=c.j{let (a,b)=s.particles.split_at_mut(j);let p=&mut a[c.i];let q=&mut b[0];for r in [&mut *p,&mut *q]{flights.push(Flight{id:r.id,species:r.species,length:r.flight_length,time:r.flight_time,complete:r.flight_known});r.flight_length=0.;r.flight_time=0.;r.flight_known=true}
    let kick=-2.*dot(sub(p.v,q.v),c.n);let ma=p.m.max(q.m);let ap=p.m/ma;let aq=q.m/ma;
    for k in 0..3{p.v[k]+=c.n[k]*kick*aq/(ap+aq);q.v[k]-=c.n[k]*kick*ap/(ap+aq)}
    events.push(Event{time:s.t,contact:c,impulse:scale(sub(p.v,old),p.m)});
    for i in [c.i,j]{anchors[i]=std::array::from_fn(|k|anchor(&s,&s.particles[i],k,elapsed));if let Some(q)=part.as_ref(){pa[i]=part_anchor(&s.particles[i],q,sides[i],elapsed)}}
   }
  }
  validate_mode(&s,part.as_ref(),sides)?;
 }
 if status==Status::Complete&&dt>0.{for c in touching(&s,part.as_ref(),sides){if unresolved(&s,part.as_ref(),sides,c){return Err(if c.wall.is_some_and(|w|w>=6){"Unresolved partition/stop endpoint"}else if c.wall.is_some(){"Unresolved outward wall endpoint"}else{"Unresolved approaching pair endpoint"})}}}
 if let(Some(a),Some(b))=(part0,part.as_ref()){let e=sum(&diff(b.x,a.x),&qtravel.iter().map(|x|-x).collect::<Vec<_>>()).iter().sum::<f64>().abs();if e>1e-8*qpath{return Err("Unresolved planar displacement at continuation handoff")}for(i,p)in s.particles.iter().enumerate(){let g0=partition_gap(&initial.particles[i],a,sides[i]);let g1=partition_gap(p,b,sides[i]);let d=sum(&g1,&g0.iter().map(|x|-x).collect::<Vec<_>>());let e=sum(&d,&reltravel[i].iter().map(|x|-x).collect::<Vec<_>>()).iter().sum::<f64>().abs();let scale=if relpath[i]>0.{relpath[i]}else{g0.iter().sum::<f64>().abs()};if e>1e-8*scale{return Err("Unresolved relative partition displacement at continuation handoff")}}}
 validate_mode(&s,part.as_ref(),sides)?;let wi=wt.map(|o|o.iter().sum::<f64>());let boundary=bt.clone().map(|o|o.iter().sum::<f64>());let mut dp:[Vec<f64>;3]=std::array::from_fn(|_|vec![]);let mut de=vec![];for(a,b)in initial.particles.iter().zip(&s.particles){for k in 0..3{dp[k]=sum(&dp[k],&mul(&diff(b.v[k],a.v[k]),&[a.m]));de=sum(&de,&mul(&mul(&diff(b.v[k],a.v[k]),&sum(&[b.v[k]],&[a.v[k]])),&[a.m/2.]));}}
 let gas_energy_change=de.iter().sum::<f64>();let mut partition_energy_change=0.;
 if let(Some(a),Some(b))=(part0,part.as_ref()){let d=mul(&mul(&diff(b.v,a.v),&sum(&[b.v],&[a.v])),&[a.m/2.]);partition_energy_change=d.iter().sum();de=sum(&de,&d);dp[0]=sum(&dp[0],&mul(&diff(b.v,a.v),&[a.m]))}
 let areas=[s.size[1]*s.size[2],s.size[0]*s.size[2],s.size[0]*s.size[1]];let pressure=if elapsed==0.{None}else{Some(std::array::from_fn(|i|if wi[i]==0.{0.}else{wi[i]/areas[i/2]/elapsed}))};
 if pressure.is_some_and(|p|!p.iter().all(|x|x.is_finite())){return Err("Unrepresentable pressure")}
 let extra=if let Some(q)=part{let pi=qt.map(|a|a.iter().sum::<f64>());let si=st.map(|a|a.iter().sum::<f64>());let pp=if elapsed==0.{None}else{Some(pi.map(|x|if x==0.{0.}else{x/areas[0]/elapsed}))};if pp.is_some_and(|x|!x.iter().all(|x|x.is_finite())){return Err("Unrepresentable partition pressure")}Some((q,pi,pp,si,gas_energy_change,partition_energy_change))}else{None};
 Ok((Advance{state:s,elapsed,remaining:dt-elapsed,status,tie,events,flights,wall_impulse:wi,wall_pressure:pressure,energy_change:de.iter().sum(),momentum_residual:std::array::from_fn(|k|sum(&dp[k],&bt[k].iter().map(|x|-x).collect::<Vec<_>>()).iter().sum()),boundary_momentum:boundary},extra))
}
#[derive(Clone,Debug)]
pub struct Group {pub species:u8,pub count:usize,pub mass:f64,pub energy:f64,pub momentum:V,pub speeds:Vec<f64>,pub kt_inertial:f64}
pub fn observables(s:&State)->Checked<Vec<Group>>{
 validate(s)?;let mut groups=std::collections::BTreeMap::new();let mut terms:std::collections::BTreeMap<u8,[Vec<f64>;3]>=std::collections::BTreeMap::new();
 for p in &s.particles{let g=groups.entry(p.species).or_insert(Group{species:p.species,count:0,mass:0.,energy:0.,momentum:[0.;3],speeds:vec![],kt_inertial:0.});g.count+=1;g.mass+=p.m;g.energy+=p.m*dot(p.v,p.v)/2.;g.speeds.push(norm(p.v));let t=terms.entry(p.species).or_insert_with(||std::array::from_fn(|_|vec![]));for k in 0..3{t[k]=sum(&t[k],&prod(p.m,p.v[k]))}}
 Ok(groups.into_values().map(|mut g|{g.kt_inertial=2.*g.energy/(3.*g.count as f64);g.momentum=std::array::from_fn(|k|terms[&g.species][k].iter().sum());g}).collect())
}
#[cfg(test)] mod tests{
 use super::*;
 fn p(id:u64,x:V,v:V)->Sphere{Sphere{id,species:0,m:1.,r:0.5,x,v,flight_length:0.,flight_time:0.,flight_known:false}}
 fn state(particles:Vec<Sphere>)->State{State{size:[10.;3],t:0.,particles}}
 #[test]fn head_on(){let a=advance(&state(vec![p(0,[2.,5.,5.],[1.,0.,0.]),p(1,[5.,5.,5.],[0.;3])]),3.,100).unwrap();assert_eq!(a.status,Status::Complete);assert_eq!(a.state.particles[0].v,[0.;3]);assert_eq!(a.state.particles[1].v,[1.,0.,0.]);assert_eq!(a.events[0].time,2.);assert!(!a.flights[0].complete);assert_eq!(a.energy_change,0.);assert_eq!(a.momentum_residual,[0.;3]);}
 #[test]fn endpoint(){for k in 0..3{for s in [-1.,1.]{let mut v=[0.;3];v[k]=s;let a=advance(&state(vec![p(0,[5.;3],v)]),4.5,100).unwrap();assert_eq!(a.events.len(),1);assert_eq!(a.state.particles[0].v[k],-s);assert_eq!(a.wall_impulse[2*k+usize::from(s>0.)],2.);assert_eq!(a.momentum_residual,[0.;3]);}}}
 #[test]fn dormant(){let a=advance(&state(vec![p(0,[1.,5.,5.],[1.,0.,0.]),p(1,[3.,5.,5.],[0.;3]),p(2,[4.,5.,5.],[0.;3])]),2.,100).unwrap();assert_eq!(a.status,Status::Ambiguous);assert_eq!(a.elapsed,1.);assert!(a.events.is_empty());}
 #[test]fn exact_walls(){for line in include_str!("../../oracle/hard-sphere-walls.txt").lines(){let a:Vec<f64>=line.split_whitespace().map(|v|v.parse().unwrap()).collect();let mut p=p(0,[a[6],a[7],a[8]],[a[9],a[10],a[11]]);p.r=a[4];p.m=a[5];let s=State{size:[a[1],a[2],a[3]],t:0.,particles:vec![p]};let r=advance(&s,a[12],1000).unwrap();assert_eq!(r.status,Status::Complete,"{line}");let vals=r.state.particles[0].x.into_iter().chain(r.state.particles[0].v).chain(r.wall_impulse);for(g,e)in vals.zip(&a[13..]){assert!((g-e).abs()<1e-10,"{line} {g} {e}");}}}
 #[test]fn near_endpoint(){
 let mut a=p(0,[0.25,0.5,0.5],[0.5,0.,0.]);a.r=0.125;let s=State{size:[1.;3],t:0.,particles:vec![a]};for t in [1.25-E,1.25-8.*E]{assert!(advance(&s,t,100).unwrap().events.is_empty())}assert_eq!(advance(&s,1.25,100).unwrap().events.len(),1);
 let mut a=p(0,[0.5,2.,2.],[0.5,0.,0.]);let mut b=p(1,[1.25,2.,2.],[0.;3]);a.r=0.125;b.r=0.125;let s=state(vec![a,b]);for t in [1.-E,1.-8.*E]{assert!(advance(&s,t,100).unwrap().events.is_empty())}assert_eq!(advance(&s,1.,100).unwrap().events.len(),1);
 let mut a=p(0,[0.5,2.,2.],[0.0001,0.,0.]);let mut b=p(1,[0.75+1e-12,2.,2.],[0.;3]);a.r=0.125;b.r=0.125;let s=State{size:[100.;3],t:0.,particles:vec![a,b]};assert!(advance(&s,1e-9,100).unwrap().events.is_empty());
 let mut a=p(0,[5.+3./16.,5.+14./16.,5.+18./16.],[14.,-3.,0.]);let mut b=p(1,[5.;3],[0.;3]);a.r=23./32.;b.r=23./32.;assert!(advance(&state(vec![a,b]),0.01,100).unwrap().events.is_empty());}
 #[test]fn signed_ledger(){let mut a=p(0,[0.125,2.,2.],[-1e4,0.,0.]);let mut b=p(1,[0.125,3.,2.],[-1e-9,0.,0.]);let mut c=p(2,[99.875,4.,2.],[1e4,0.,0.]);a.m=1e4;b.m=1e-4;c.m=1e4;for q in [&mut a,&mut b,&mut c]{q.r=0.125}let tiny=b.m*b.v[0];for ps in [vec![a.clone(),b.clone(),c.clone()],vec![a.clone(),c.clone(),b.clone()],vec![b.clone(),a.clone(),c.clone()],vec![b.clone(),c.clone(),a.clone()],vec![c.clone(),a.clone(),b.clone()],vec![c,b,a]]{let s=State{size:[100.;3],t:0.,particles:ps};assert_eq!(observables(&s).unwrap()[0].momentum[0],tiny);let r=advance(&s,1e-5,100).unwrap();assert_eq!(r.boundary_momentum[0],-2.*tiny);assert_eq!(r.momentum_residual[0],0.);}}
 #[test]fn clock(){let mut s=state(vec![p(0,[5.;3],[0.;3])]);s.t=1e8;s.particles[0].flight_time=1e8;assert!(advance(&s,1.,100).is_err());s.t=1e7;s.particles[0].flight_time=1e7;assert!(advance(&s,1e-12,100).is_err());assert!(advance(&s,0.,100).is_ok());}
 #[test]fn rounded_resume(){let mut a=p(0,[0.875-E/2.,0.5,0.5],[E/4.,0.,0.]);a.r=0.125;let s=State{size:[1.;3],t:0.,particles:vec![a]};assert!(advance(&s,1.25,100).is_err());}
 #[test]fn pairs(){for line in include_str!("../../oracle/hard-sphere-pairs.txt").lines(){let a:Vec<f64>=line.split_whitespace().map(|v|v.parse().unwrap()).collect();let mut p=p(0,[a[3],a[4],a[5]],[a[9],a[10],a[11]]);let q=Sphere{id:1,species:0,m:a[1],r:a[2],x:[a[6],a[7],a[8]],v:[a[12],a[13],a[14]],flight_length:0.,flight_time:0.,flight_known:false};p.m=a[0];p.r=a[2];let s=State{size:[20.;3],t:0.,particles:vec![p,q]};let r=advance(&s,a[15],100).unwrap();assert_eq!(r.status,Status::Complete);assert_eq!(r.events.len(),1);assert!((r.events[0].time-a[16]).abs()<1e-12);for(x,y)in r.state.particles[0].v.into_iter().chain(r.state.particles[1].v).zip(&a[17..]){assert!((x-y).abs()<1e-12)}assert!(r.energy_change.abs()<1e-10)}}
 #[test]fn censoring(){let s=state(vec![p(0,[2.,5.,5.],[1.,0.,0.]),p(1,[5.,5.,5.],[0.;3])]);let a=advance(&s,15.,100).unwrap();let g=&flight_summary(&a.state,&a.flights).unwrap()[0];assert_eq!((g.left_censored,g.complete,g.right_censored,g.double_censored),(2,2,2,0));assert!(g.mean_free_path.unwrap()>0.)}
 #[test]fn rounded_pair_handoff(){let mut a=p(0,[0.75-E/2.,1.,1.],[E/4.,0.,0.]);let mut b=p(1,[1.;3],[0.;3]);let mut c=p(2,[0.625,0.25,1.75],[1.,0.,0.]);for q in [&mut a,&mut b,&mut c]{q.r=0.125}let s=State{size:[2.;3],t:0.,particles:vec![a.clone(),b.clone()]};assert!(advance(&s,1.25,100).is_err());let s=State{size:[2.;3],t:0.,particles:vec![a,b,c]};assert!(advance(&s,1.5,100).is_err());}
 #[test]fn supplied_maxwell_pressure(){let mut seed=20261231u32;let mut rand=||{seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;(seed as f64+0.5)/4294967296.};let n=512;let l=2.;let r=0.0001;let dt=10.;let mut squared=0.;let mut pressure=0.;let mut expected=0.;let mut envelope=0.;for i in 0..n{let v:V=std::array::from_fn(|_|(-2.*rand().ln()).sqrt()*(2.*std::f64::consts::PI*rand()).cos());let x:V=std::array::from_fn(|_|r+(l-2.*r)*rand());let mut p=p(i,x,v);p.r=r;let s=State{size:[l;3],t:0.,particles:vec![p]};let a=advance(&s,dt,1000).unwrap();assert_eq!(a.status,Status::Complete);squared+=dot(v,v);for k in 0..3{let rf=v[k]*v[k]/((l-2.*r)*l*l);let bd=2.*v[k].abs()/(l*l*dt);for w in 0..2{let p=a.wall_pressure.unwrap()[2*k+w];assert!((p-rf).abs()<=bd+1e-10);pressure+=p;expected+=rf;envelope+=bd}}}assert!((squared/(3.*n as f64)-1.).abs()<0.12);assert!((pressure-expected).abs()<=envelope+1e-9);assert!((pressure/(6.*n as f64)-1./(l*l*l)).abs()<0.025);}
 #[test]fn unsafe_relative_velocity(){for v in [f64::from_bits(1),f64::MIN_POSITIVE,1e-101]{for tang in [0.,1.]{let mut a=p(0,[0.25,0.5,0.5],[v,tang,0.]);let mut b=p(1,[0.5,0.5,0.5],[0.;3]);a.m=1e4;b.m=1e4;a.r=0.125;b.r=0.125;let s=State{size:[1.;3],t:0.,particles:vec![a,b]};assert!(advance(&s,1.,100).is_err());}}let mut a=p(0,[0.25,0.5,0.5],[1e-100,0.,0.]);let mut b=p(1,[0.5,0.5,0.5],[0.;3]);a.m=1e4;b.m=1e4;a.r=0.125;b.r=0.125;let s=State{size:[1.;3],t:0.,particles:vec![a,b]};let out=advance(&s,1.,100).unwrap();assert_eq!(out.events.len(),1);assert_eq!(out.state.particles[0].v,[0.;3]);assert_eq!(out.state.particles[1].v,[1e-100,0.,0.]);}
 #[test]fn grazing(){assert!(advance(&state(vec![p(0,[2.,4.,5.],[1.,0.,0.]),p(1,[5.;3],[0.;3])]),4.,100).is_err());}
}
#[derive(Clone,Debug,Default)]
pub struct FlightSummary{pub species:u8,pub complete:usize,pub left_censored:usize,pub right_censored:usize,pub double_censored:usize,pub complete_distance:f64,pub complete_time:f64,pub mean_free_path:Option<f64>,pub mean_free_time:Option<f64>}
pub fn flight_summary(s:&State,flights:&[Flight])->Checked<Vec<FlightSummary>>{
 validate(s)?;let mut groups=std::collections::BTreeMap::new();
 for f in flights{if !bound(f.length,0.,1e12)||!bound(f.time,0.,1e8){return Err("Invalid flight record")}let g=groups.entry(f.species).or_insert(FlightSummary{species:f.species,..Default::default()});if f.complete{g.complete+=1;g.complete_distance+=f.length;g.complete_time+=f.time}else{g.left_censored+=1}}
 for p in &s.particles{let g=groups.entry(p.species).or_insert(FlightSummary{species:p.species,..Default::default()});if p.flight_known{g.right_censored+=1}else{g.double_censored+=1}}
 Ok(groups.into_values().map(|mut g|{if g.complete>0{g.mean_free_path=Some(g.complete_distance/g.complete as f64);g.mean_free_time=Some(g.complete_time/g.complete as f64)}g}).collect())
}

#[derive(Clone,Debug)]pub struct ChamberObservables{pub side:i8,pub volume:f64,pub groups:Vec<Group>}
pub fn partition_observables(s:&PartitionState)->Checked<[ChamberObservables;2]>{validate_partition(s)?;let area=s.gas.size[1]*s.gas.size[2];let make=|side:i8|->Checked<ChamberObservables>{let gas=State{size:s.gas.size,t:s.gas.t,particles:s.gas.particles.iter().zip(&s.sides).filter(|(_,a)|**a==side).map(|(p,_)|p.clone()).collect()};Ok(ChamberObservables{side,volume:area*if side<0{s.partition.x}else{s.gas.size[0]-s.partition.x},groups:observables(&gas)?})};Ok([make(-1)?,make(1)?])}
