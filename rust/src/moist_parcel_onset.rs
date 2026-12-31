//! Bounded ideal unsaturated moist mixture and liquid condensation onset.
use crate::water_saturation::{water_saturation,water_saturation_temperature,Saturation,WATER_TRIPLE_T};
const RD:f64=287.05;const RV:f64=461.51805;const CPD:f64=1005.;const CPV:f64=1850.;const EPS:f64=f64::EPSILON;
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
#[derive(Clone,Copy,Debug)]pub struct MoistParcelConfig{pub temperature:f64,pub pressure:f64,pub relative_humidity:f64}
impl Default for MoistParcelConfig{fn default()->Self{Self{temperature:300.,pressure:100000.,relative_humidity:0.5}}}
#[derive(Clone,Copy,Debug)]struct Prepared{t:f64,p:f64,rh:f64,sat:Saturation,triple:Saturation,e:f64,x:f64,mixing_ratio:f64,q:f64,r:f64,cp:f64,cv:f64,kappa:f64,log_rh:f64,min_p:f64,limit_lp:f64}
fn prepare(c:MoistParcelConfig)->Checked<Prepared>{
 let MoistParcelConfig{temperature:t,pressure:p,relative_humidity:rh}=c;
 if !bounded(t,WATER_TRIPLE_T,330.)||!bounded(p,50000.,110000.)||!bounded(rh,0.,1.)||(rh!=0.&&rh<1e-100){return Err("Expected bounded liquid-range initial moist ideal state")}
 let sat=water_saturation(t)?;let triple=water_saturation(WATER_TRIPLE_T)?;let e=rh*sat.pressure;let x=e/p;
 if x>=1.{return Err("Water partial pressure exceeds total")}
 let mixing_ratio=(RD/RV)*x/(1.-x);let q=mixing_ratio/(1.+mixing_ratio);let r=RD+q*(RV-RD);let cp=CPD+q*(CPV-CPD);let cv=cp-r;let kappa=r/cp;
 let limit_lp=((WATER_TRIPLE_T-t)/t).ln_1p()/kappa;let min_p=p*limit_lp.exp();
 let log_rh=if rh==0.{f64::NEG_INFINITY}else if rh>0.5{(rh-1.).ln_1p()}else{rh.ln()};
 Ok(Prepared{t,p,rh,sat,triple,e,x,mixing_ratio,q,r,cp,cv,kappa,log_rh,min_p,limit_lp})
}
#[derive(Clone,Copy,Debug)]struct Cooling{t:f64,p:f64,lr:f64,error:f64,sat:Saturation}
fn eval_cooling(c:Prepared,t:f64)->Checked<Cooling>{
 let lp=((t-c.t)/c.t).ln_1p()/c.kappa;let sat=water_saturation(t)?;
 let lr=c.log_rh+lp+c.sat.log_pressure_ratio-sat.log_pressure_ratio;let error=128.*EPS*(1.+lp.abs()+c.sat.log_pressure_ratio.abs()+sat.log_pressure_ratio.abs());
 let slope=t*sat.d_log_pressure-1./c.kappa;if slope<=0.8{return Err("Liquid saturation monotonicity condition unresolved")}
 Ok(Cooling{t,p:c.p*lp.exp(),lr,error,sat})
}
#[derive(Clone,Copy,Debug)]pub struct Lcl{pub temperature:f64,pub pressure:f64,pub log_relative_humidity_residual:f64,pub temperature_bracket:[f64;2],pub log_humidity_error_indicator:f64,pub temperature_error_indicator:f64,pub pressure_error_indicator:f64,pub iterations:usize}
#[derive(Clone,Copy,Debug)]pub struct MoistOnset{pub status:&'static str,pub lcl:Option<Lcl>}
fn onset(c:Prepared)->Checked<MoistOnset>{
 let none=|status|Ok(MoistOnset{status,lcl:None});
 if c.rh==0.{return none("dry-no-liquid-saturation")}
 if c.rh==1.{return Ok(MoistOnset{status:"initially-saturated",lcl:Some(Lcl{temperature:c.t,pressure:c.p,log_relative_humidity_residual:0.,temperature_bracket:[c.t,c.t],log_humidity_error_indicator:0.,temperature_error_indicator:0.,pressure_error_indicator:0.,iterations:0})})}
 let initial=eval_cooling(c,c.t)?;let last=eval_cooling(c,WATER_TRIPLE_T)?;
 if -c.log_rh<=initial.error{return none("onset-near-initial-unresolved")}
 if last.lr< -last.error{return none("no-liquid-onset-within-domain")}
 if last.lr<=last.error{return none("liquid-boundary-onset-unresolved")}
 let(mut lo,mut hi)=(WATER_TRIPLE_T,c.t);let mut iterations=0;
 for _ in 0..80{let m=lo+(hi-lo)/2.;if m==lo||m==hi{break}let s=eval_cooling(c,m)?;if s.lr>0.{lo=m}else{hi=m}iterations+=1;}
 let a=eval_cooling(c,lo)?;let b=eval_cooling(c,hi)?;let best=if b.lr.abs()<a.lr.abs(){b}else{a};
 if best.lr.abs()>best.error{return Err("Numerical liquid onset unresolved")}
 let pe=best.p*(2.*best.error/0.8/c.kappa+64.*EPS);
 Ok(MoistOnset{status:"resolved-liquid-onset",lcl:Some(Lcl{temperature:best.t,pressure:best.p,log_relative_humidity_residual:best.lr,temperature_bracket:[lo,hi],log_humidity_error_indicator:best.error,temperature_error_indicator:best.t*2.*best.error/0.8,pressure_error_indicator:pe,iterations})})
}
#[derive(Clone,Copy,Debug)]pub struct Dewpoint{pub status:&'static str,pub temperature:Option<f64>,pub pressure_residual:Option<f64>,pub temperature_bracket:Option<[f64;2]>}
fn dewpoint(c:Prepared)->Checked<Dewpoint>{
 let none=|status|Ok(Dewpoint{status,temperature:None,pressure_residual:None,temperature_bracket:None});
 if c.rh==0.{return none("dry-no-dewpoint")}
 if c.rh==1.{return Ok(Dewpoint{status:"initially-saturated",temperature:Some(c.t),pressure_residual:Some(0.),temperature_bracket:None})}
 let log_at_triple=c.log_rh+c.sat.log_pressure_ratio-c.triple.log_pressure_ratio;let err=128.*EPS*(1.+c.sat.log_pressure_ratio.abs()+c.triple.log_pressure_ratio.abs());
 if log_at_triple< -err{return none("below-liquid-domain")}
 if log_at_triple.abs()<=err||-c.log_rh<=err{return none("dewpoint-endpoint-unresolved")}
 let z=water_saturation_temperature(c.e)?;
 if !(z.state.t<c.t&&z.state.t>=WATER_TRIPLE_T){return Err("Dewpoint root unresolved")}
 Ok(Dewpoint{status:"resolved-liquid-dewpoint",temperature:Some(z.state.t),pressure_residual:Some(z.pressure_residual),temperature_bracket:Some(z.bracket)})
}
#[derive(Clone,Copy,Debug)]pub struct MoistParcelState{pub temperature:f64,pub pressure:f64,pub relative_humidity:f64,pub raw_log_relative_humidity:Option<f64>,pub partial_vapour_pressure:f64,pub dry_air_partial_pressure:f64,pub density:f64,pub dry_density_at_same_tp:f64,pub relative_density_deficit:f64,pub virtual_temperature:f64,pub virtual_temperature_excess:f64,pub temperature_change:f64,pub temperature_change_error_indicator:f64,pub energy_change_error_indicator:f64,pub temperature_change_resolved:Option<f64>,pub specific_internal_energy_change_resolved:Option<f64>,pub specific_work_out_resolved:Option<f64>,pub specific_volume:f64,pub specific_internal_energy_change:f64,pub specific_work_out:f64,pub specific_heat_in:f64}
fn state(c:Prepared,t:f64,p:f64,lp:f64,lr:f64,sat:bool,root_error:f64)->MoistParcelState{
 let e=c.x*p;let density=p/(c.r*t);let dry_density=p/(RD*t);
 let rh=if c.rh==0.{0.}else if sat{1.}else if p==c.p{c.rh}else{lr.exp()};
 let dt=c.t*(c.kappa*lp).exp_m1();let du=c.cv*dt;let te=root_error+64.*EPS*dt.abs();let ee=c.cv*te;let resolved=te==0.||dt.abs()>1000.*te;
 MoistParcelState{temperature:t,pressure:p,relative_humidity:rh,raw_log_relative_humidity:lr.is_finite().then_some(lr),partial_vapour_pressure:e,dry_air_partial_pressure:p-e,density,dry_density_at_same_tp:dry_density,relative_density_deficit:c.q*(RV-RD)/c.r,virtual_temperature:t*c.r/RD,virtual_temperature_excess:t*c.q*(RV-RD)/RD,temperature_change:dt,temperature_change_error_indicator:te,energy_change_error_indicator:ee,temperature_change_resolved:resolved.then_some(dt),specific_internal_energy_change_resolved:resolved.then_some(du),specific_work_out_resolved:resolved.then_some(-du),specific_volume:1./density,specific_internal_energy_change:du,specific_work_out: -du,specific_heat_in:0.}
}
#[derive(Clone,Copy,Debug)]pub struct MoistParcelReference{pub scope:&'static str,pub mixing_ratio:f64,pub specific_humidity:f64,pub vapour_mole_fraction:f64,pub gas_constant:f64,pub cp:f64,pub cv:f64,pub kappa:f64,pub minimum_model_pressure:f64,pub initial:MoistParcelState,pub dewpoint:Dewpoint,pub onset:MoistOnset}
pub fn moist_parcel_reference(config:MoistParcelConfig)->Checked<MoistParcelReference>{
 let c=prepare(config)?;let o=onset(c)?;let d=dewpoint(c)?;
 Ok(MoistParcelReference{scope:"ideal-unsaturated-constant-cp-liquid-onset-only",mixing_ratio:c.mixing_ratio,specific_humidity:c.q,vapour_mole_fraction:c.x,gas_constant:c.r,cp:c.cp,cv:c.cv,kappa:c.kappa,minimum_model_pressure:c.min_p,initial:state(c,c.t,c.p,0.,c.log_rh,c.rh==1.,0.),dewpoint:d,onset:o})
}
#[derive(Clone,Copy,Debug)]pub struct MoistParcelProgress{pub requested_pressure:f64,pub status:&'static str,pub state:Option<MoistParcelState>,pub onset:MoistOnset}
pub fn moist_parcel_at_pressure(config:MoistParcelConfig,target:f64)->Checked<MoistParcelProgress>{
 let c=prepare(config)?;if !bounded(target,10000.,c.p){return Err("Expected ascent pressure in bounded domain")}
 let o=onset(c)?;let ret=|status,state|Ok(MoistParcelProgress{requested_pressure:target,status,state,onset:o});
 if target==c.p||o.status=="initially-saturated"{return ret(if o.status=="initially-saturated"{"condensation-onset"}else{"initial-state"},Some(state(c,c.t,c.p,0.,c.log_rh,c.rh==1.,0.)))}
 if o.status=="onset-near-initial-unresolved"{return ret("onset-unresolved-no-advance",None)}
 if let Some(l)=o.lcl{
 if target==l.pressure||target<l.pressure-l.pressure_error_indicator{
 let lp=((l.temperature-c.t)/c.t).ln_1p()/c.kappa;return ret("condensation-onset",Some(state(c,l.temperature,l.pressure,lp,l.log_relative_humidity_residual,true,l.temperature_error_indicator)))}
 if (target-l.pressure).abs()<=l.pressure_error_indicator{return ret("requested-pressure-near-onset-unresolved",None)}
 }
 if target<=c.min_p{
 if o.status=="liquid-boundary-onset-unresolved"{return ret("liquid-boundary-onset-unresolved",None)}
 let b=eval_cooling(c,WATER_TRIPLE_T)?;return ret("liquid-domain-boundary",Some(state(c,WATER_TRIPLE_T,c.min_p,c.limit_lp,b.lr,false,0.)))
 }
 let lp=((target-c.p)/c.p).ln_1p();let t=c.t+c.t*(c.kappa*lp).exp_m1();
 if t<WATER_TRIPLE_T{return ret("liquid-boundary-unresolved",None)}
 let v=eval_cooling(c,t)?;let lr=c.log_rh+lp+c.sat.log_pressure_ratio-v.sat.log_pressure_ratio;
 if c.rh!=0.&&lr>= -v.error{return ret("requested-pressure-near-onset-unresolved",None)}
 ret("unsaturated-adiabat",Some(state(c,t,target,lp,lr,false,0.)))
}
