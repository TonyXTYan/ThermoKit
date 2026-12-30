//! Prescribed exponential size, lumped ideal monatomic gas, Newton conductance
//! to fixed ambient. Same units and signs as crate::gas (Q in, W by gas).
use crate::gas::{self,Dimension,Equation,R};
const EPS:f64=f64::EPSILON;
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn product(a:f64,b:f64)->[f64;2]{let p=a*b;let sa=134217729.*a;let sb=134217729.*b;let ah=sa-(sa-a);let bh=sb-(sb-b);[p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh)]}
fn log_ratio(a:f64,b:f64)->f64{let x=(b-a)/a;if x.abs()<0.5{x.ln_1p()}else{(b/a).ln()}}
fn resolved<const N:usize>(xs:[f64;N])->Option<f64>{let v=sum(xs);let scale=sum(xs.map(f64::abs));(scale==0.||v.abs()>64.*EPS*scale).then_some(v)}
fn product_sum(a:f64,b:f64,c:f64,d:f64)->Option<f64>{let[p,e]=product(a,b);let[q,f]=product(c,d);resolved([p,e,q,f])}
fn phi(z:f64)->(f64,f64){if z.abs()<0.01{let(mut p1,mut p2,mut t1,mut t2)=(1.,0.5,1.,0.5);for k in 1..=10{t1*=-z/(k+1) as f64;t2*=-z/(k+2) as f64;p1+=t1;p2+=t2}(p1,p2)}else{let p1=-(-z).exp_m1()/z;(p1,(1.-p1)/z)}}
fn log1pmx(x:f64)->f64{if x.abs()<0.01{let mut t=-x*x/2.;let mut s=t;for k in 3..=12{t*=-x*(k-1) as f64/k as f64;s+=t}s}else{x.ln_1p()-x}}
#[derive(Clone,Copy,Debug)]
pub struct Initial{pub n:f64,pub t:f64,pub v:f64,pub dim:u8}
#[derive(Clone,Copy,Debug)]
pub struct Geometry{pub area:f64,pub molar_mass:f64}
#[derive(Clone,Copy,Debug)]
pub struct Settings{pub initial:Initial,pub end_volume:f64,pub duration:f64,pub conductance:f64,pub ambient_temperature:f64,pub geometry:Option<Geometry>}
#[derive(Clone,Copy,Debug)]
pub struct State{pub n:f64,pub t:f64,pub v:f64,pub dim:u8,pub p:f64,pub u:f64}
fn gas_state(n:f64,t:f64,v:f64,dim:u8)->Checked<State>{let d=if dim==2{Dimension::Plane}else{Dimension::Space};let out=gas::state(n,t,v,d,Equation::Ideal)?;Ok(State{n,t,v,dim,p:out[0],u:out[1]})}
#[derive(Clone,Copy)]
struct Params{s:Settings,start:State,c:f64,capacity:f64,l:f64,a:f64,b:f64,rate:f64}
fn configure(s:Settings)->Checked<Params>{let Initial{n,t,v,dim}=s.initial;
 if !bounded(n,1e-6,1e3)||!bounded(t,1.,1e4)||!bounded(v,1e-6,1e6)||![2,3].contains(&dim)||!bounded(s.end_volume,1e-6,1e6)||!bounded(s.duration,1e-12,1e9)||!bounded(s.ambient_temperature,1.,1e4)||!(s.conductance==0.||bounded(s.conductance,1e-20,1e9)){return Err("Outside finite-rate ideal piston domain")}
 if let Some(g)=s.geometry{if dim!=3||!bounded(g.area,1e-8,1e4)||!bounded(g.molar_mass,1e-4,1.){return Err("Acoustic estimate requires 3D area and molar mass")}}
 let start=gas_state(n,t,v,dim)?;let c=dim as f64/2.;let capacity=c*n*R;let l=log_ratio(v,s.end_volume);let a=l/c;let b=s.conductance*s.duration/capacity;
 Ok(Params{s,start,c,capacity,l,a,b,rate:l/s.duration})
}
#[derive(Clone,Copy,Debug)]
pub struct Point{pub time:f64,pub state:State,pub log_volume_change:f64,pub thermal_number:f64,pub compression_number:f64,pub relaxation_exponent:f64,pub temperature_change:Option<f64>,pub mean_temperature:f64,pub q:Option<f64>,pub w:f64,pub du:Option<f64>,pub first_law_residual:Option<f64>,pub ds_gas:Option<f64>,pub ds_bath:Option<f64>,pub ds_total:Option<f64>,pub heat_rate:Option<f64>,pub work_rate:f64,pub volume_rate:f64,pub effective_polytropic_exponent:Option<f64>}
fn at(p:&Params,f:f64)->Checked<Point>{let time=p.s.duration*f;let l=p.l*f;let a=p.a*f;let b=p.b*f;let z=sum([a,b]);let(p1,p2)=phi(z);let ta=p.s.ambient_temperature;let t0=p.start.t;
 let drive=product_sum(b,ta-t0,-a,t0);let dt=drive.map(|d|d*p1);
 let t=match dt{Some(d)if d.abs()<0.5*t0=>t0+d,_=>t0*(-z).exp()+b*ta*p1};
 if !bounded(t,1.,1e4){return Err("Temperature leaves ideal piston reference domain")}
 let v=if f==1.{p.s.end_volume}else if f==0.{p.start.v}else{p.start.v*l.exp()};let state=gas_state(p.start.n,t,v,p.start.dim)?;let mean=sum([t0*p1,b*ta*p2]);
 let du=dt.map(|d|p.capacity*d);let w=if b==0.&&du.is_some(){-du.unwrap()}else{p.capacity*a*mean};
 let qb=product_sum(ta-t0,p1,a*ta,p2);let q=if b==0.{Some(0.)}else if a==0.{du}else{qb.map(|x|p.capacity*b*x)};
 let first_law_residual=du.zip(q).map(|(d,q)|sum([d,-q,w]));
 let lt=dt.map_or_else(||log_ratio(t0,t),|d|if d/t0> -0.5{(d/t0).ln_1p()}else{log_ratio(t0,t)});
 let lt_error=if dt.is_none(){128.*EPS*((b*(ta-t0)).abs()+(a*t0).abs())*p1/t0.min(t)}else{0.};
 let ds_gas=if b==0.{Some(0.)}else{resolved([lt,a]).filter(|s|lt_error==0.||s.abs()>lt_error).map(|s|p.capacity*s)};
 let ds_bath=q.map(|q|-q/ta);
 let ds_total=if b==0.{Some(0.)}else if a==0.&&dt.is_some(){let d=dt.unwrap();let x=d/t0;let s=log1pmx(x)+d*(ta-t0)/(t0*ta);(s>=0.).then_some(p.capacity*s)}else{ds_gas.zip(ds_bath).and_then(|(a,b)|resolved([a,b])).filter(|&x|x>=0.)};
 let hg=product_sum(ta-t0,(-z).exp(),a*ta,p1);let heat_rate=if p.s.conductance==0.{Some(0.)}else{hg.map(|x|p.s.conductance*x)};
 let work_rate=p.start.n*R*p.rate*t;let exponent=if l!=0.&&l.abs()>=1e-10{dt.map(|_|if b==0.{1.+1./p.c}else{1.-lt/l})}else{None};
 Ok(Point{time,state,log_volume_change:l,thermal_number:b,compression_number:a,relaxation_exponent:z,temperature_change:dt,mean_temperature:mean,q,w,du,first_law_residual,ds_gas,ds_bath,ds_total,heat_rate,work_rate,volume_rate:p.rate*v,effective_polytropic_exponent:exponent})
}
#[derive(Clone,Copy,Debug)]
pub struct Acoustic{pub maximum_length:f64,pub minimum_sound_speed:f64,pub max_speed:f64,pub mach_upper:f64,pub crossing_time:f64}
#[derive(Clone,Copy,Debug)]
pub struct Diagnostics{pub heat_capacity:f64,pub thermal_time:Option<f64>,pub volume_time:Option<f64>,pub thermal_to_drive_ratio:Option<f64>,pub log_volume_rate:f64,pub acoustic:Option<Acoustic>,pub regime:&'static str,pub assumption:&'static str}
fn diagnostics(p:&Params,end:&Point)->Diagnostics{
 let thermal_time=(p.s.conductance!=0.).then(||p.capacity/p.s.conductance);let volume_time=(p.l!=0.).then(||p.s.duration/p.l.abs());let thermal_to_drive_ratio=(p.l!=0.).then(||p.b/p.l.abs());
 let acoustic=p.s.geometry.map(|g|{let length=p.start.v.max(p.s.end_volume)/(1000.*g.area);let sound=((1.+1./p.c)*R*p.start.t.min(end.state.t)/g.molar_mass).sqrt();let speed=p.rate.abs()*length;Acoustic{maximum_length:length,minimum_sound_speed:sound,max_speed:speed,mach_upper:speed/sound,crossing_time:length/sound}});
 let regime=match acoustic{None=>"unassessed",Some(a)if a.mach_upper>=0.1=>"rapid-compression-warning",Some(_)=>"acoustic-estimate-only"};
 Diagnostics{heat_capacity:p.capacity,thermal_time,volume_time,thermal_to_drive_ratio,log_volume_rate:p.rate,acoustic,regime,assumption:"prescribed-lumped-ideal"}
}
#[derive(Clone,Copy,Debug)]
pub struct Step{pub start:State,pub end:Point,pub diagnostics:Diagnostics}
pub fn finite_rate_piston_step(s:Settings)->Checked<Step>{let p=configure(s)?;let end=at(&p,1.)?;Ok(Step{start:p.start,end,diagnostics:diagnostics(&p,&end)})}
#[derive(Clone,Debug)]
pub struct Trace{pub start:State,pub points:Vec<Point>,pub end:Point,pub diagnostics:Diagnostics}
pub fn finite_rate_piston_trace(s:Settings,samples:usize)->Checked<Trace>{if !(2..=1024).contains(&samples){return Err("Invalid trace sample count")}let p=configure(s)?;let end=at(&p,1.)?;let mut points=Vec::with_capacity(samples);for i in 0..samples{points.push(if i==samples-1{end}else{at(&p,i as f64/(samples-1) as f64)?})}Ok(Trace{start:p.start,points,end,diagnostics:diagnostics(&p,&end)})}
