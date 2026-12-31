//! Virtual closed finite-bath quasistatic virial/positive-C thermal comparison.
use crate::gravitational_thermodynamics::{SphereSettings,Sphere,virial_sphere,virial_energy_exchange};
type Checked<T>=Result<T,&'static str>;const E:f64=f64::EPSILON;
fn bound(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn nonnegative(x:f64,hi:f64)->bool{x==0.||bound(x,1e-30,hi)}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let mut e=Vec::new();for mut t in xs{let mut n=Vec::new();for x in e{let s=t+x;let b=s-t;let r=(t-(s-b))+(x-b);if r!=0.{n.push(r)}t=s}if t!=0.{n.push(t)}e=n}e.into_iter().sum()}
fn product(a:f64,b:f64)->(f64,f64){let p=a*b;let aa=134217729.*a;let bb=134217729.*b;let h=aa-(aa-a);let k=bb-(bb-b);(p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k))}
fn log1pmx(x:f64)->f64{if x.abs()>=0.01{return x.ln_1p()-x}let mut p=-x*x;let mut s=p/2.;for k in 3..=14{p*= -x;s+=p/k as f64} s}
fn phi(x:f64)->f64{if x==0.{1.}else{x.exp_m1()/x}}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum BathModel{Virial,Confined}
#[derive(Clone,Copy,Debug)]pub struct FiniteBathConfig{pub sphere:SphereSettings,pub model:BathModel,pub bath_capacity_ratio:f64,pub bath_temperature_ratio:f64,pub rate:f64,pub duration:f64}
impl Default for FiniteBathConfig{fn default()->Self{Self{sphere:SphereSettings::default(),model:BathModel::Virial,bath_capacity_ratio:1.,bath_temperature_ratio:0.9,rate:0.1,duration:1.}}}
#[derive(Clone,Copy,Debug)]pub struct ExchangeState{pub sphere:Option<Sphere>,pub star_temperature:f64,pub bath_temperature:f64,pub star_temperature_ratio:f64,pub bath_temperature_ratio:f64}
#[derive(Clone,Copy,Debug)]pub struct ExchangeDiagnostics{
 pub bath_capacity_ratio:f64,pub normalized_rate:f64,pub transport:&'static str,pub signed_extracted_fraction:f64,pub transfer_error_scale:f64,pub star_temperature_change_ratio:f64,pub bath_temperature_change_ratio:f64,pub star_temperature_change:f64,pub bath_temperature_change:f64,
 pub initial_temperature_difference_ratio:f64,pub raw_temperature_difference_ratio:f64,pub temperature_difference_ratio:Option<f64>,pub log_abs_temperature_difference:f64,
 pub star_energy_change:f64,pub bath_energy_change:f64,pub energy_residual:f64,pub raw_star_heat_rate:f64,pub star_heat_rate:Option<f64>,pub log_abs_heat_rate:f64,pub raw_entropy_production_rate:f64,pub entropy_production_rate:Option<f64>,pub log_entropy_production_rate:f64,
 pub raw_entropy_change_over_capacity:f64,pub entropy_error_scale:f64,pub entropy_change_over_capacity:Option<f64>,pub entropy_change:Option<f64>,pub star_heat_capacity:f64,pub bath_heat_capacity:f64,pub matched_heat_capacity_magnitude:f64,pub star_initial_energy:f64
}
#[derive(Clone,Copy,Debug)]pub struct FiniteBathResult{pub model:BathModel,pub status:&'static str,pub reason:Option<&'static str>,pub classification:&'static str,pub growth_rate:f64,pub initial:ExchangeState,pub final_state:Option<ExchangeState>,pub requested_duration:f64,pub elapsed:f64,pub diagnostics:Option<ExchangeDiagnostics>}
pub fn finite_bath_gravothermal_exchange(cfg:FiniteBathConfig)->Checked<FiniteBathResult>{
 let c=cfg.bath_capacity_ratio;let b=cfg.bath_temperature_ratio;let rate=cfg.rate;let duration=cfg.duration;let model=cfg.model;
 if !bound(c,0.1,10.)||!bound(b,0.1,10.)||!nonnegative(rate,2.)||!nonnegative(duration,100.){return Err("Invalid finite-bath model")}
 let sphere=virial_sphere(cfg.sphere)?;let ca=sphere.confined_gas_heat_capacity;let t0=sphere.temperature;let k0=sphere.kinetic;let s=if model==BathModel::Virial{-1.}else{1.};
 let kappa=if s== -1.{(c-1.)/c}else{-(1.+1./c)};let growth_rate=rate*kappa;let classification=if s==1.||c<1.{"stable"}else if c>1.{"unstable"}else{"marginal"};
 let delta0=1.-b;let rt=rate*duration;let x=rt*kappa;let j=delta0*rt*phi(x);let jerr=64.*E*j.abs()*(1.+x.abs());
 let initial=ExchangeState{sphere:(model==BathModel::Virial).then_some(sphere),star_temperature:t0,bath_temperature:t0*b,star_temperature_ratio:1.,bath_temperature_ratio:b};
 let refusal=|reason|FiniteBathResult{model,status:"domain-limit-or-resolution",reason:Some(reason),classification,growth_rate,initial,final_state:None,requested_duration:duration,elapsed:0.,diagnostics:None};
 if !j.is_finite()||!jerr.is_finite(){return Ok(refusal("transfer-overflow"))}
 let dts=-s*j;let dtb=j/c;let star_ratio=sum([1.,dts]);let bath_ratio=sum([b,dtb]);
 let star_low=sum([1.,dts,-0.1]);let star_high=sum([11.,-1.,-dts]);
 let(cb,cbe)=product(c,b);let(bl,ble)=product(c,0.01);let(bh,bhe)=product(c,100.);
 let bath_low=sum([cb,cbe,j,-bl,-ble]);let bath_high=sum([bh,bhe,-cb,-cbe,-j]);
 if !bound(star_ratio,0.1,11.)||!bound(bath_ratio,0.01,100.)||star_low<jerr||star_high<jerr||bath_low<jerr||bath_high<jerr{return Ok(refusal("temperature-domain"))}
 let exchange=if model==BathModel::Virial{if !bound(j,-0.9,10.){return Ok(refusal("virial-transfer-domain"))}match virial_energy_exchange(cfg.sphere,j){Ok(z)=>Some(z),Err(_)=>return Ok(refusal("virial-state-domain"))}}else{None};
 let log_abs_temperature_difference=if delta0==0.{f64::NEG_INFINITY}else{delta0.abs().ln()+x};
 let direct_delta=delta0*x.exp();let raw_delta=if delta0!=0.&&direct_delta.abs()<f64::MIN_POSITIVE{delta0.signum()*log_abs_temperature_difference.exp()}else{direct_delta};
 let difference_ratio=if delta0==0.{Some(0.)}else if raw_delta==0.{None}else{Some(raw_delta)};
 let terms=[j*delta0/b,s*log1pmx(dts),c*log1pmx(j/(c*b))];let entropy_raw=sum(terms);
 let derivative_error=(raw_delta.abs()+(1.+1./c)*jerr)/((star_ratio-jerr)*(bath_ratio-jerr/c))*jerr;
 let entropy_error=derivative_error+128.*E*sum(terms.map(f64::abs));
 let entropy=(entropy_error==0.||entropy_raw.abs()>1000.*entropy_error).then_some(entropy_raw);
 if entropy.is_some_and(|v|v<0.){return Ok(refusal("entropy-resolution"))}
 let heat=-k0*j;let bath_heat=k0*j;
 let direct_heat_rate=-k0*rate*raw_delta;let log_abs_heat_rate=if delta0==0.||rate==0.{f64::NEG_INFINITY}else{k0.ln()+rate.ln()+log_abs_temperature_difference};
 let heat_rate_raw=if delta0!=0.&&rate!=0.&&(raw_delta.abs()<f64::MIN_POSITIVE||direct_heat_rate.abs()<f64::MIN_POSITIVE){-delta0.signum()*log_abs_heat_rate.exp()}else{direct_heat_rate};
 let heat_rate=if delta0==0.||rate==0.{Some(0.)}else if heat_rate_raw==0.{None}else{Some(heat_rate_raw)};
 let log_entropy_production_rate=if delta0==0.||rate==0.{f64::NEG_INFINITY}else{ca.ln()+rate.ln()+2.*log_abs_temperature_difference-star_ratio.ln()-bath_ratio.ln()};
 let raw_entropy_production_rate=log_entropy_production_rate.exp();let entropy_production_rate=if delta0==0.||rate==0.{Some(0.)}else if raw_entropy_production_rate==0.{None}else{Some(raw_entropy_production_rate)};
 let final_sphere=exchange.map(|z|z.final_state);let final_state=ExchangeState{sphere:final_sphere,star_temperature:final_sphere.map_or(t0*star_ratio,|z|z.temperature),bath_temperature:t0*bath_ratio,star_temperature_ratio:star_ratio,bath_temperature_ratio:bath_ratio};
 let diagnostics=ExchangeDiagnostics{bath_capacity_ratio:c,normalized_rate:rate,transport:if rate==0.{"disabled"}else{"active"},signed_extracted_fraction:j,transfer_error_scale:jerr,star_temperature_change_ratio:dts,bath_temperature_change_ratio:dtb,star_temperature_change:t0*dts,bath_temperature_change:t0*dtb,
 initial_temperature_difference_ratio:delta0,raw_temperature_difference_ratio:raw_delta,temperature_difference_ratio:difference_ratio,log_abs_temperature_difference,star_energy_change:heat,bath_energy_change:bath_heat,energy_residual:0.,raw_star_heat_rate:heat_rate_raw,star_heat_rate:heat_rate,log_abs_heat_rate,raw_entropy_production_rate,entropy_production_rate,log_entropy_production_rate,
 raw_entropy_change_over_capacity:entropy_raw,entropy_error_scale:entropy_error,entropy_change_over_capacity:entropy,entropy_change:entropy.map(|z|ca*z),star_heat_capacity:s*ca,bath_heat_capacity:c*ca,matched_heat_capacity_magnitude:ca,star_initial_energy:if model==BathModel::Virial{sphere.total_energy}else{k0}};
 Ok(FiniteBathResult{model,status:"complete",reason:None,classification,growth_rate,initial,final_state:Some(final_state),requested_duration:duration,elapsed:duration,diagnostics:Some(diagnostics)})
}

#[cfg(test)]
mod tests{
use super::*;
fn near(a:f64,b:f64,t:f64){assert!((a-b).abs()<=t*a.abs().max(b.abs()).max(1e-300),"{a} != {b}")}
#[test]fn stability_and_energy(){for (c,kind) in [(0.5,"stable"),(1.,"marginal"),(2.,"unstable")]{let r=finite_bath_gravothermal_exchange(FiniteBathConfig{bath_capacity_ratio:c,rate:0.2,duration:5.,..Default::default()}).unwrap();let d=r.diagnostics.unwrap();assert_eq!(r.classification,kind);near(d.temperature_difference_ratio.unwrap(),0.1*(1.-1./c).exp(),1e-12);assert_eq!(d.star_energy_change,-d.bath_energy_change);assert!(d.entropy_change.unwrap()>0.);assert!(r.final_state.unwrap().sphere.unwrap().settings.radius<r.initial.sphere.unwrap().settings.radius);}
let r=finite_bath_gravothermal_exchange(FiniteBathConfig{model:BathModel::Confined,bath_capacity_ratio:2.,rate:0.2,duration:5.,..Default::default()}).unwrap();assert_eq!(r.classification,"stable");assert!(r.diagnostics.unwrap().star_temperature_change<0.);}
#[test]fn limits(){for (rate,duration,b) in [(0.,1.,0.9),(1.,0.,0.9),(1.,1.,1.)]{let d=finite_bath_gravothermal_exchange(FiniteBathConfig{rate,duration,bath_temperature_ratio:b,..Default::default()}).unwrap().diagnostics.unwrap();assert_eq!(d.signed_extracted_fraction,0.);assert_eq!(d.entropy_change,Some(0.));}let z=finite_bath_gravothermal_exchange(FiniteBathConfig{bath_capacity_ratio:10.,bath_temperature_ratio:0.1,rate:2.,duration:100.,..Default::default()}).unwrap();assert!(z.final_state.is_none());assert_eq!(z.elapsed,0.);}
#[test]fn near_equal_and_deep_tail(){let r=finite_bath_gravothermal_exchange(FiniteBathConfig{bath_temperature_ratio:1.-E,..Default::default()}).unwrap();near(r.diagnostics.unwrap().entropy_change_over_capacity.unwrap(),0.1*E*E,1e-12);let d=finite_bath_gravothermal_exchange(FiniteBathConfig{bath_capacity_ratio:0.2,bath_temperature_ratio:0.9,rate:2.,duration:100.,..Default::default()}).unwrap().diagnostics.unwrap();assert!(d.temperature_difference_ratio.is_none());assert!(d.star_heat_rate.unwrap()<0.);assert!(d.entropy_production_rate.is_none());}
}
