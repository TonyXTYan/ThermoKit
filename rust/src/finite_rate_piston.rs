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
const GAUSS16:[(f64,f64);16]=[(0.0052995325041750307,0.013576229705877088),(0.0277124884633837,0.031126761969323728),(0.067184398806084122,0.047579255841246303),(0.1222977958224985,0.062314485627767036),(0.19106187779867811,0.074797994408288354),(0.27099161117138632,0.084578259697501323),(0.35919822461037054,0.09130170752246182),(0.45249374508118129,0.09472530522753432),(0.54750625491881877,0.09472530522753432),(0.64080177538962946,0.09130170752246182),(0.72900838882861363,0.084578259697501323),(0.80893812220132189,0.074797994408288354),(0.87770220417750155,0.062314485627767036),(0.93281560119391593,0.047579255841246303),(0.9722875115366163,0.031126761969323728),(0.99470046749582497,0.013576229705877088)];
const GAUSS32:[(f64,f64);32]=[(0.0013680690752592151,0.0035093050047352529),(0.0071942442273658092,0.0081371973654528716),(0.017618872206246805,0.012696032654631012),(0.032546962031130167,0.017136931456510882),(0.051839422116973954,0.021417949011113418),(0.075316193133715015,0.025499029631188046),(0.10275810201602881,0.029342046739267783),(0.13390894062985514,0.032911111388180841),(0.16847786653489238,0.036172897054424169),(0.20614212137961885,0.039096947893535114),(0.24655004553388532,0.041655962113473353),(0.28932436193468236,0.043826046502201892),(0.33406569885893617,0.04558693934788189),(0.38035631887393145,0.046922199540402255),(0.42776401920860174,0.047819360039637354),(0.47584616715613082,0.04827004425736383),(0.52415383284386918,0.04827004425736383),(0.57223598079139826,0.047819360039637354),(0.61964368112606849,0.046922199540402255),(0.66593430114106389,0.04558693934788189),(0.71067563806531764,0.043826046502201892),(0.75344995446611462,0.041655962113473353),(0.79385787862038115,0.039096947893535114),(0.83152213346510762,0.036172897054424169),(0.86609105937014486,0.032911111388180841),(0.89724189798397114,0.029342046739267783),(0.92468380686628504,0.025499029631188046),(0.94816057788302599,0.021417949011113418),(0.96745303796886983,0.017136931456510882),(0.98238112779375319,0.012696032654631012),(0.99280575577263419,0.0081371973654528716),(0.99863193092474078,0.0035093050047352529)];
fn positive_entropy(a:f64,b:f64,z:f64,t0:f64,ta:f64,capacity:f64)->Option<f64>{
 if z.abs()>50.{return None}
 let rule=|nodes:&[(f64,f64)]|{let(mut v,mut error)=(0.,0.);for &(u,w)in nodes{let(p1,_)=phi(z*u);let e=(-z*u).exp();let t=t0*e+b*u*ta*p1;let[p,pe]=product(ta-t0,e);let[q,qe]=product(a*u*ta,p1);let terms=[p,pe,q,qe];let gap=sum(terms);let err=64.*EPS*sum(terms.map(f64::abs));v+=w*gap*gap/(t*ta);error+=w*(2.*gap.abs()*err+err*err)/(t*ta)}(v,error)};
 let(fine,err)=rule(&GAUSS32);let(coarse,_)=rule(&GAUSS16);if !fine.is_finite()||fine<=0.||(coarse-fine).abs()>1e-9*fine||err>1e-9*fine{return None}Some(capacity*b*fine)
}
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
pub struct Point{pub time:f64,pub state:State,pub log_volume_change:f64,pub thermal_number:f64,pub compression_number:f64,pub relaxation_exponent:f64,pub temperature_change:Option<f64>,pub mean_temperature:f64,pub q:Option<f64>,pub w:f64,pub du:Option<f64>,pub first_law_residual:Option<f64>,pub ds_gas:Option<f64>,pub ds_bath:Option<f64>,pub ds_total:Option<f64>,pub entropy_method:&'static str,pub heat_rate:Option<f64>,pub work_rate:f64,pub volume_rate:f64,pub effective_polytropic_exponent:Option<f64>}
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
 let ds_gas=if b==0.{Some(0.)}else if a!=0.&&b<0.1{let(pb,_)=phi(b);resolved([ta/t0*a.exp()*p1,-pb]).map(|s|p.capacity*(b*s).ln_1p())}else{resolved([lt,a]).filter(|s|lt_error==0.||s.abs()>lt_error).map(|s|p.capacity*s)};
 let ds_bath=q.map(|q|-q/ta);
 let(ds_total,entropy_method)=if b==0.{(Some(0.),"adiabatic-exact")}else if a==0.&&dt.is_some(){let d=dt.unwrap();let x=d/t0;let s=log1pmx(x)+d*(ta-t0)/(t0*ta);if s>=0.{(Some(p.capacity*s),"isochoric-analytic")}else{(None,"unresolved")}}else if let Some(s)=positive_entropy(a,b,z,t0,ta,p.capacity){(Some(s),"positive-gauss16-32")}else if let Some((a,b))=ds_gas.zip(ds_bath){let s=sum([a,b]);if s>1e-8*(a.abs()+b.abs()){(Some(s),"resolved-ledger")}else{(None,"unresolved")}}else{(None,"unresolved")};
 let e=(-z).exp();let k=p.s.conductance;let delta=ta-t0;let transient=if k==0.||delta==0.{0.}else if e>=1e-280{k*delta*e}else{delta.signum()*sum([k.ln(),delta.abs().ln(),-z]).exp()};let heat_rate=if k==0.{Some(0.)}else{resolved([transient,k*a*ta*p1])};
 let work_rate=p.start.n*R*p.rate*t;let exponent=if l!=0.&&l.abs()>=1e-10{dt.map(|_|if b==0.{1.+1./p.c}else{1.-lt/l})}else{None};
 Ok(Point{time,state,log_volume_change:l,thermal_number:b,compression_number:a,relaxation_exponent:z,temperature_change:dt,mean_temperature:mean,q,w,du,first_law_residual,ds_gas,ds_bath,ds_total,entropy_method,heat_rate,work_rate,volume_rate:p.rate*v,effective_polytropic_exponent:exponent})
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
