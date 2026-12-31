//! Virtual dimensionless force-driven ideal piston, not an apparatus model.
use crate::finite_rate_piston::{finite_rate_piston_step,Initial,Settings};
use crate::gas::R;
type Checked<T>=Result<T,&'static str>;
const REF_T:f64=256.;const ENERGY:f64=R*REF_T;const C:f64=1.5;
fn bound(x:f64,l:f64,h:f64)->bool{x.is_finite()&&x>=l&&x<=h}
fn add_exp(e:&[f64],mut t:f64)->Vec<f64>{let mut n=Vec::new();for &x in e{let s=t+x;let b=s-t;let r=(t-(s-b))+(x-b);if r!=0.{n.push(r)}t=s}if t!=0.{n.push(t)}n}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let mut e=Vec::new();for t in xs{e=add_exp(&e,t)}e.into_iter().sum()}
fn prod(a:f64,b:f64)->[f64;2]{let p=a*b;let aa=134217729.*a;let bb=134217729.*b;let h=aa-(aa-a);let k=bb-(bb-b);[p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k)]}
fn two_sum(a:f64,b:f64)->[f64;2]{let s=a+b;let z=s-a;[s,(a-(s-z))+(b-z)]}
fn scale(xs:impl IntoIterator<Item=f64>,x:f64)->Vec<f64>{xs.into_iter().flat_map(|v|prod(v,x)).collect()}
#[derive(Default)]struct Acc{e:Vec<f64>,abs:f64,unknown:bool}
impl Acc{fn push(&mut self,x:Option<f64>){if let Some(v)=x{self.e=add_exp(&self.e,v);self.abs+=v.abs()}else{self.unknown=true}}fn value(&self)->f64{self.e.iter().sum()}fn resolved(&self)->Option<f64>{let v=self.value();(!self.unknown&&(self.abs==0.||v.abs()>1e-10*self.abs)).then_some(v)}}
#[derive(Clone,Copy,Debug)]pub struct PistonState{pub volume:f64,pub velocity:f64,pub temperature:f64}
impl Default for PistonState{fn default()->Self{Self{volume:1.,velocity:0.,temperature:1.}}}
#[derive(Clone,Copy,Debug)]pub struct ForcePistonConfig{pub initial:PistonState,pub inertia:f64,pub external_pressure:f64,pub spring:f64,pub damping:f64,pub heat_conductance:f64,pub ambient_temperature:f64,pub duration:f64,pub steps:usize}
impl Default for ForcePistonConfig{fn default()->Self{Self{initial:PistonState::default(),inertia:1.,external_pressure:1.,spring:1.,damping:0.2,heat_conductance:0.5,ambient_temperature:1.,duration:1.,steps:64}}}
fn valid(s:PistonState)->bool{bound(s.volume,0.25,4.)&&bound(s.temperature,0.25,4.)&&bound(s.velocity,-4.,4.)&&(s.velocity==0.||s.velocity.abs()>=1e-100)}
fn config(c:ForcePistonConfig)->Checked<()>{
 if !valid(c.initial)||!bound(c.inertia,0.25,4.)||!bound(c.external_pressure,0.1,4.)||![c.spring,c.damping,c.heat_conductance].iter().all(|&x|bound(x,0.,4.)&&(x==0.||x>=1e-12))||!bound(c.ambient_temperature,0.25,4.)||!(c.duration==0.||bound(c.duration,1e-6,10.))||!(1..=256).contains(&c.steps){Err("Invalid virtual piston model")}else{Ok(())}
}
fn force(c:ForcePistonConfig,s:PistonState)->f64{let v=s.volume;sum([s.temperature].into_iter().chain(prod(-c.external_pressure,v)).chain(scale(scale(two_sum(v,-1.),-c.spring),v)))/v}
fn boundary_feasible(c:ForcePistonConfig,s:PistonState)->bool{
 let f=force(c,s);let(w,v,t)=(s.velocity,s.volume,s.temperature);
 if w==0.&&f==0.&&(c.heat_conductance==0.||t==c.ambient_temperature){return true}
 if v==0.25&&w<=0.||v==4.&&w>=0.{return false}
 let thermal_drive=sum(scale(scale(two_sum(c.ambient_temperature,-t),c.heat_conductance),v).into_iter().chain(prod(-t,w)));
 if t==0.25&&thermal_drive<=0.||t==4.&&thermal_drive>=0.{return false}
 let accel=sum([f].into_iter().chain(prod(-c.damping,w)));
 if w== -4.&&accel<=0.||w==4.&&accel>=0.{return false}
 true
}
fn resolve_increment(old:f64,next:f64,d:f64)->bool{if d==0.{next==old}else{next!=old&&((next-old)-d).abs()<=0.001*d.abs()}}
#[derive(Clone,Copy,Debug)]pub struct PistonPoint{pub time:f64,pub state:PistonState,pub pressure:f64,pub force:f64,pub gas_energy:f64,pub kinetic_energy:f64,pub load_potential:f64,pub heat_into_gas:f64,pub work_by_gas:f64,pub damping_energy_to_bath:f64,pub entropy_production:Option<f64>}
fn point(c:ForcePistonConfig,s:PistonState,time:f64,q:f64,w:f64,d:f64,entropy:Option<f64>)->PistonPoint{PistonPoint{time,state:s,pressure:s.temperature/s.volume,force:force(c,s),gas_energy:C*s.temperature,kinetic_energy:0.5*c.inertia*s.velocity*s.velocity,load_potential:c.external_pressure*(s.volume-1.)+0.5*c.spring*(s.volume-1.).powi(2),heat_into_gas:q,work_by_gas:w,damping_energy_to_bath:d,entropy_production:entropy}}
fn applied_heat(c:ForcePistonConfig,s:&mut PistonState,h:f64,q:&mut Acc,entropy:&mut Acc)->Checked<bool>{
 if c.heat_conductance==0.||s.temperature==c.ambient_temperature{return Ok(true)}
 let z=finite_rate_piston_step(Settings{initial:Initial{n:1.,t:REF_T*s.temperature,v:s.volume,dim:3},end_volume:s.volume,duration:h,conductance:R*c.heat_conductance,ambient_temperature:REF_T*c.ambient_temperature,geometry:None})?.end;
 let(Some(heat),Some(change))=(z.q,z.temperature_change)else{return Ok(false)};
 let next=z.state.t/REF_T;let d=change/REF_T;
 if !resolve_increment(s.temperature,next,d)||!bound(next,0.25,4.){return Ok(false)}
 s.temperature=next;q.push(Some(heat/ENERGY));entropy.push(z.ds_total.map(|x|x/R));Ok(true)
}
fn damp(c:ForcePistonConfig,s:&mut PistonState,h:f64,d:&mut Acc,entropy:&mut Acc)->bool{
 if c.damping==0.||s.velocity==0.{return true}
 let x= -c.damping*h/c.inertia;let w=s.velocity;let delta=w*x.exp_m1();let next=w*x.exp();
 if delta==0.||!resolve_increment(w,next,delta)||!bound(next,-4.,4.){return false}
 let lost= -0.5*c.inertia*w*w*(2.*x).exp_m1();if !(lost>=0.&&lost.is_finite()){return false}
 s.velocity=next;d.push(Some(lost));entropy.push(Some(lost/c.ambient_temperature));true
}
fn kick(c:ForcePistonConfig,s:&mut PistonState,h:f64)->bool{let f=force(c,*s);let d=h*f/c.inertia;let next=s.velocity+d;
 if f!=0.&&d==0.||!resolve_increment(s.velocity,next,d)||!bound(next,-4.,4.){return false}s.velocity=next;true}
fn drift(c:ForcePistonConfig,s:&mut PistonState,h:f64,w:&mut Acc)->Checked<bool>{
 let old=s.volume;let dx=prod(h,s.velocity);let d=sum(dx);let next=sum([old].into_iter().chain(dx));
 if s.velocity!=0.&&d==0.||sum([old].into_iter().chain(dx).chain([-0.25]))<0.||sum([old].into_iter().chain(dx).chain([-4.]))>0.||!resolve_increment(old,next,d)||!bound(next,0.25,4.){return Ok(false)}
 if next==old{return Ok(true)}
 let z=finite_rate_piston_step(Settings{initial:Initial{n:1.,t:REF_T*s.temperature,v:old,dim:3},end_volume:next,duration:h,conductance:0.,ambient_temperature:REF_T*c.ambient_temperature,geometry:None})?.end;
 let(Some(change),Some(_))=(z.temperature_change,z.du)else{return Ok(false)};
 let t=z.state.t/REF_T;let dt=change/REF_T;if !resolve_increment(s.temperature,t,dt)||!bound(t,0.25,4.){return Ok(false)}
 s.volume=next;s.temperature=t;w.push(Some(z.w/ENERGY));Ok(true)
}
#[derive(Clone,Copy,Debug)]pub struct PistonLedger{
 pub delta_gas_energy:f64,pub delta_kinetic_energy:f64,pub delta_load_potential:f64,pub delta_mechanical_energy:f64,pub delta_total_energy:f64,pub raw_heat_into_gas:f64,pub raw_work_by_gas:f64,pub heat_into_gas:Option<f64>,pub work_by_gas:Option<f64>,pub damping_energy_to_bath:f64,pub raw_gas_residual:f64,pub raw_mechanical_residual:f64,pub raw_total_residual:f64,pub energy_scale:f64,pub normalized_total_residual:f64
}
fn ledger(c:ForcePistonConfig,s:PistonState,q:&Acc,w:&Acc,d:&Acc)->PistonLedger{
 let a=c.initial;let dv=two_sum(s.volume,-a.volume);let dt=two_sum(s.temperature,-a.temperature);let dw=two_sum(s.velocity,-a.velocity);
 let du=sum(scale(dt,C));let dk=sum(scale(dw.into_iter().flat_map(|x|scale(two_sum(s.velocity,a.velocity),x)),0.5*c.inertia));
 let dp=sum(scale(dv,c.external_pressure).into_iter().chain(scale(dv.into_iter().flat_map(|x|scale([sum([s.volume,a.volume,-2.])],x)),0.5*c.spring)));
 let(qv,wv,dv)=(q.value(),w.value(),d.value());let dm=sum([dk,dp]);let total=sum([du,dm]);let rg=sum([du,-qv,wv]);let rm=sum([dm,-wv,dv]);let rt=sum([total,-qv,dv]);
 let energy_scale=[1.,du.abs(),dk.abs(),dp.abs(),qv.abs(),wv.abs(),dv.abs()].into_iter().fold(0.,f64::max);
 PistonLedger{delta_gas_energy:du,delta_kinetic_energy:dk,delta_load_potential:dp,delta_mechanical_energy:dm,delta_total_energy:total,raw_heat_into_gas:qv,raw_work_by_gas:wv,heat_into_gas:q.resolved(),work_by_gas:w.resolved(),damping_energy_to_bath:dv,raw_gas_residual:rg,raw_mechanical_residual:rm,raw_total_residual:rt,energy_scale,normalized_total_residual:rt.abs()/energy_scale}
}
struct Run{state:PistonState,ledger:PistonLedger,entropy_production:Option<f64>,points:Vec<PistonPoint>}
fn run(c:ForcePistonConfig,count:usize)->Checked<Run>{
 let mut s=c.initial;let(mut q,mut w,mut d,mut entropy)=(Acc::default(),Acc::default(),Acc::default(),Acc::default());let mut points=vec![point(c,s,0.,0.,0.,0.,Some(0.))];
 if c.duration!=0.{let h=c.duration/count as f64;for i in 0..count{
 if !boundary_feasible(c,s)||!applied_heat(c,&mut s,h/2.,&mut q,&mut entropy)?||!damp(c,&mut s,h/2.,&mut d,&mut entropy)||!kick(c,&mut s,h/2.)||!drift(c,&mut s,h,&mut w)?||!kick(c,&mut s,h/2.)||!damp(c,&mut s,h/2.,&mut d,&mut entropy)||!applied_heat(c,&mut s,h/2.,&mut q,&mut entropy)?||!valid(s){return Err("substep-domain-or-unrepresentable-increment")}
 points.push(point(c,s,if i+1==count{c.duration}else{(i+1)as f64*h},q.value(),w.value(),d.value(),(!entropy.unknown).then(||entropy.value())));
 }}
 Ok(Run{state:s,ledger:ledger(c,s,&q,&w,&d),entropy_production:(!entropy.unknown).then(||entropy.value()),points})
}
#[derive(Debug)]pub struct ForcePistonResult{pub status:&'static str,pub reason:Option<&'static str>,pub initial:PistonPoint,pub final_state:Option<PistonPoint>,pub elapsed:f64,pub requested_duration:f64,pub steps:usize,pub fine_steps:usize,pub points:Vec<PistonPoint>,pub ledger:Option<PistonLedger>,pub entropy_production:Option<f64>,pub refinement_indicator:Option<f64>,pub coarse_final:Option<PistonState>,pub coarse_ledger:Option<PistonLedger>,pub assumption:&'static str}
pub fn simulate_force_driven_ideal_piston(c:ForcePistonConfig)->Checked<ForcePistonResult>{
 config(c)?;let initial=point(c,c.initial,0.,0.,0.,0.,Some(0.));
 let refuse=|reason,refinement_indicator|ForcePistonResult{status:"domain-or-resolution",reason:Some(reason),initial,final_state:None,elapsed:0.,requested_duration:c.duration,steps:c.steps,fine_steps:0,points:vec![],ledger:None,entropy_production:None,refinement_indicator,coarse_final:None,coarse_ledger:None,assumption:"virtual-lumped-ideal-gas-not-rapid-flow"};
 let a=match run(c,c.steps){Ok(v)=>v,Err(e)=>return Ok(refuse(e,None))};let b=match run(c,2*c.steps){Ok(v)=>v,Err(e)=>return Ok(refuse(e,None))};
 let diff=|a:f64,b:f64|(a-b).abs()/1_f64.max(a.abs()).max(b.abs());let mut indicator=0_f64;
 for (i,p) in a.points.iter().enumerate(){let q=b.points[2*i];for(x,y)in[(p.state.volume,q.state.volume),(p.state.temperature,q.state.temperature),(p.state.velocity,q.state.velocity),(p.heat_into_gas,q.heat_into_gas),(p.work_by_gas,q.work_by_gas),(p.damping_energy_to_bath,q.damping_energy_to_bath)]{indicator=indicator.max(diff(x,y));}}
 if indicator>0.005||b.ledger.normalized_total_residual.max(b.ledger.raw_gas_residual.abs()/b.ledger.energy_scale).max(b.ledger.raw_mechanical_residual.abs()/b.ledger.energy_scale)>0.005{return Ok(refuse("refinement-or-energy-residual",Some(indicator)))}
 Ok(ForcePistonResult{status:"complete",reason:None,initial,final_state:b.points.last().copied(),elapsed:c.duration,requested_duration:c.duration,steps:c.steps,fine_steps:if c.duration==0.{0}else{2*c.steps},points:b.points,ledger:Some(b.ledger),entropy_production:b.entropy_production,refinement_indicator:Some(indicator),coarse_final:Some(a.state),coarse_ledger:Some(a.ledger),assumption:"virtual-lumped-ideal-gas-not-rapid-flow"})
}
#[cfg(test)]mod tests{use super::*;
#[test]fn equilibrium_and_invalid(){let z=simulate_force_driven_ideal_piston(ForcePistonConfig::default()).unwrap();assert_eq!(z.status,"complete");assert_eq!(z.final_state.unwrap().state.volume,1.);assert_eq!(z.ledger.unwrap().raw_total_residual,0.);let q=simulate_force_driven_ideal_piston(ForcePistonConfig{duration:0.,..Default::default()}).unwrap();assert_eq!(q.fine_steps,0);assert_eq!(q.points.len(),1);assert!(simulate_force_driven_ideal_piston(ForcePistonConfig{inertia:0.,..Default::default()}).is_err());}
#[test]fn insulated_convergence_and_heat(){let c=ForcePistonConfig{initial:PistonState{volume:0.8,temperature:1.2,velocity:0.2},heat_conductance:0.,damping:0.,..Default::default()};let a=simulate_force_driven_ideal_piston(ForcePistonConfig{steps:16,..c}).unwrap();let b=simulate_force_driven_ideal_piston(ForcePistonConfig{steps:32,..c}).unwrap();let z=simulate_force_driven_ideal_piston(c).unwrap();let t=z.final_state.unwrap().state;assert!((t.temperature-1.2*(0.8/t.volume).powf(2./3.)).abs()<1e-12);assert_eq!(z.entropy_production,Some(0.));assert!(z.ledger.unwrap().raw_total_residual.abs()<1e-5);assert!(b.refinement_indicator.unwrap()<a.refinement_indicator.unwrap()/3.&&z.refinement_indicator.unwrap()<b.refinement_indicator.unwrap()/3.);
let q=simulate_force_driven_ideal_piston(ForcePistonConfig{initial:PistonState{temperature:1.2,..Default::default()},..Default::default()}).unwrap();assert!(q.ledger.unwrap().heat_into_gas.unwrap()<0.&&q.entropy_production.unwrap()>0.);}
#[test]fn atomic_refusal(){let c=ForcePistonConfig{initial:PistonState{volume:4.,velocity:0.1,temperature:1.},duration:0.1,..Default::default()};let z=simulate_force_driven_ideal_piston(c).unwrap();assert_eq!(z.status,"domain-or-resolution");assert!(z.final_state.is_none());assert_eq!(z.elapsed,0.);let q=simulate_force_driven_ideal_piston(ForcePistonConfig{initial:PistonState{velocity:1e-100,..Default::default()},..Default::default()}).unwrap();assert!(q.final_state.is_none());let b=simulate_force_driven_ideal_piston(ForcePistonConfig{initial:PistonState{volume:4.,velocity:0.001,temperature:0.25},inertia:0.25,external_pressure:4.,spring:4.,heat_conductance:0.,damping:0.,duration:0.001,steps:1,..Default::default()}).unwrap();assert!(b.final_state.is_none());}
}
