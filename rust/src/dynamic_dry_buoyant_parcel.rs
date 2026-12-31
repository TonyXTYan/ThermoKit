//! Virtual pressure-equilibrated dry parcel with finite heat and drag.
//! Per-unit-mass SI state, not a weather or hardware prediction.
use crate::{gas::R,gravitational_thermodynamics::{AtmosphereSettings,Parcel,dry_adiabatic_parcel,dry_atmosphere_state}};
type Checked<T>=Result<T,&'static str>;
type Y=[f64;6];
const E:f64=f64::EPSILON;const ABS:[f64;6]=[1e-8,1e-9,1e-12,1e-5,1e-5,1e-5];
fn bound(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn nonnegative(x:f64,max:f64)->bool{x==0.||bound(x,1e-12,max)}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c)=(0_f64,0_f64);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn exact_sum(xs:impl IntoIterator<Item=f64>)->f64{let mut e=Vec::new();for mut t in xs{let mut n=Vec::new();for x in e{let s=t+x;let b=s-t;let r=(t-(s-b))+(x-b);if r!=0.{n.push(r)}t=s}if t!=0.{n.push(t)}e=n}sum(e)}
fn signed(raw:f64,error:f64)->Option<f64>{(error==0.||raw.abs()>1000.*error).then_some(raw)}
#[derive(Clone,Debug)]pub struct DynamicParcelConfig{pub atmosphere:AtmosphereSettings,pub initial_height:f64,pub initial_temperature:Option<f64>,pub initial_velocity:f64,pub heat_relaxation_rate:f64,pub drag_rate:f64,pub duration:f64,pub max_step:f64,pub relative_tolerance:f64,pub max_steps:usize}
impl Default for DynamicParcelConfig{fn default()->Self{Self{atmosphere:AtmosphereSettings::default(),initial_height:100.,initial_temperature:None,initial_velocity:0.,heat_relaxation_rate:0.,drag_rate:0.,duration:10.,max_step:0.25,relative_tolerance:1e-8,max_steps:4096}}}
struct Params{c:DynamicParcelConfig,top:f64,t0:f64,cp:f64}
fn parameters(c:DynamicParcelConfig)->Checked<Params>{
 if c.atmosphere.layers.is_empty()||c.atmosphere.layers.len()>64||c.atmosphere.layers.iter().any(|l|!bound(l.thickness,1.,1e5)){return Err("Outside bounded dynamic atmosphere layers")}
 let top=sum(c.atmosphere.layers.iter().map(|l|l.thickness));if top>1e5||exact_sum(std::iter::once(1e5).chain(c.atmosphere.layers.iter().map(|l|-l.thickness)))<0.||!bound(c.initial_height,0.,top)||exact_sum(c.atmosphere.layers.iter().map(|l|l.thickness).chain(std::iter::once(-c.initial_height)))<0.{return Err("Outside dynamic height domain")}
 let ambient=dry_atmosphere_state(&c.atmosphere,c.initial_height)?;let t0=c.initial_temperature.unwrap_or(ambient.temperature);
 if !bound(t0,100.,2000.)||!bound(c.initial_velocity,-200.,200.)||c.initial_velocity!=0.&&c.initial_velocity.abs()<1e-10||!nonnegative(c.heat_relaxation_rate,2.)||!nonnegative(c.drag_rate,2.)||c.duration!=0.&&!bound(c.duration,1e-6,120.)||!bound(c.max_step,0.001,2.)||!bound(c.relative_tolerance,1e-9,1e-4)||c.max_steps==0||c.max_steps>8192{return Err("Invalid dynamic parcel settings")}
 let cp=c.atmosphere.gamma/(c.atmosphere.gamma-1.)*R/c.atmosphere.molar_mass;
 Ok(Params{c,top,t0,cp})
}
#[derive(Clone,Copy)]struct Stage{rhs:Y,h:f64,v:f64,y:Y,ta:f64,tp:f64,rho:f64,a:Parcel,contrast:f64,log_error:f64,raw_buoyancy:f64,heat_rate:f64,drag_power:f64,log_tp_change:f64}
fn state(p:&Params,y:Y)->Checked<Stage>{
 let c=&p.c;let [z,w,chi,_,d,gross]=y;let h=c.initial_height+z;let v=c.initial_velocity+w;
 if !y.into_iter().all(f64::is_finite)||!bound(h,0.,p.top)||exact_sum([c.initial_height,z])<0.||exact_sum(c.atmosphere.layers.iter().map(|l|l.thickness).chain([-c.initial_height,-z]))<0.||!bound(v,-500.,500.)||exact_sum([500.,-c.initial_velocity,-w])<0.||exact_sum([500.,c.initial_velocity,w])<0.||!bound(chi,-20.,20.)||d<0.||gross<0.{return Err("Outside dynamic parcel state domain")}
 let a=dry_adiabatic_parcel(&c.atmosphere,c.initial_height,h,Some(p.t0))?;let ta=a.end_ambient.temperature;
 let log_tp_change=sum([a.log_parcel_temperature_change,chi]);let tp=p.t0*log_tp_change.exp();let contrast=sum([a.raw_log_temperature_ratio,chi]);
 if !bound(tp,1e-3,1e4)||!bound(contrast.abs(),0.,12.)||!a.end_ambient.pressure.is_some_and(|x|bound(x,1e-100,1e100))||!a.end_ambient.density.is_some_and(|x|bound(x,1e-100,1e100)){return Err("Outside representable pressure-equilibrated state")}
 let h_error=sum([c.initial_height,z,-h]).abs();let log_error=a.temperature_contrast_error_scale+64.*E*(a.raw_log_temperature_ratio.abs()+chi.abs())+h_error*(a.dry_lapse_rate.abs()+0.1)/100.;
 let rho=(a.end_ambient.log_pressure+(c.atmosphere.molar_mass/(R*tp)).ln()).exp();if !bound(rho,1e-100,1e100){return Err("Outside representable parcel density")}
 let raw_buoyancy=c.atmosphere.gravity*contrast.exp_m1();let heat_rate= -p.cp*c.heat_relaxation_rate*ta*contrast.exp_m1();let drag_power=c.drag_rate*v*v;
 let rhs=[v,raw_buoyancy-c.drag_rate*v,c.heat_relaxation_rate*(-contrast).exp_m1(),heat_rate,drag_power,heat_rate.abs()];
 if !rhs.into_iter().all(f64::is_finite){return Err("Unrepresentable parcel rate")}
 Ok(Stage{rhs,h,v,y,ta,tp,rho,a,contrast,log_error,raw_buoyancy,heat_rate,drag_power,log_tp_change})
}
fn rk(p:&Params,y:Y,dt:f64)->Checked<Y>{
 let a=state(p,y)?.rhs;let shift=|k:Y,d:f64|std::array::from_fn(|i|y[i]+d*k[i]);
 let b=state(p,shift(a,dt/2.))?.rhs;let c=state(p,shift(b,dt/2.))?.rhs;let d=state(p,shift(c,dt))?.rhs;
 let delta=std::array::from_fn::<f64,6,_>(|i|dt/6.*sum([a[i],2.*b[i],2.*c[i],d[i]]));let out=std::array::from_fn(|i|y[i]+delta[i]);
 if (0..6).any(|i|delta[i]!=0.&&out[i]==y[i]){return Err("Unrepresentable anchored increment")}state(p,out)?;Ok(out)
}
#[derive(Clone,Copy,Debug)]pub struct ParcelSnapshot{
 pub time:f64,pub height:f64,pub raw_displacement:f64,pub displacement:Option<f64>,pub velocity:f64,pub raw_velocity_increment:f64,pub velocity_increment:Option<f64>,pub displacement_error_scale:f64,pub velocity_increment_error_scale:f64,
 pub log_thermal_gain:f64,pub ambient_temperature:f64,pub parcel_temperature:f64,pub ambient_density:f64,pub parcel_density:f64,pub pressure:f64,pub log_pressure:f64,
 pub raw_log_temperature_ratio:f64,pub log_temperature_ratio:Option<f64>,pub temperature_contrast_error_scale:f64,pub raw_buoyant_acceleration:f64,pub buoyant_acceleration:Option<f64>,pub raw_heat_rate_per_mass:f64,pub heat_rate_per_mass:Option<f64>,pub drag_power_per_mass:f64,
 pub enthalpy_change:f64,pub potential_change:f64,pub kinetic_change:f64,pub raw_energy_change:f64,pub energy_change:Option<f64>,pub raw_heat_in:f64,pub heat_in:Option<f64>,pub drag_loss:f64,pub gross_heat_exchange:f64,pub raw_balance_residual:f64,pub energy_error_scale:f64,pub ledger_scale:f64,pub local_defect_indicator:Y
}
fn snapshot(p:&Params,y:Y,t:f64,local:Y,contrast_rounding:f64,motion:[f64;2])->Checked<ParcelSnapshot>{
 let s=state(p,y)?;let c=&p.c;let [z,w,chi,q,d,gross]=s.y;let contrast_error=s.log_error+local[2]+contrast_rounding;let buoyancy=if contrast_error==0.||s.contrast.abs()>1000.*contrast_error{Some(s.raw_buoyancy)}else{None};
 let heat_authority=if c.heat_relaxation_rate==0.{Some(0.)}else{buoyancy.map(|_|s.heat_rate)};
 let enthalpy_change=p.cp*p.t0*s.log_tp_change.exp_m1();let potential_change=c.atmosphere.gravity*z;let kinetic_change=w*(c.initial_velocity+w/2.);
 let raw_energy_change=sum([enthalpy_change,potential_change,kinetic_change]);let raw_balance_residual=sum([enthalpy_change,potential_change,kinetic_change,-q,d]);
 let ledger_scale=sum([enthalpy_change.abs(),potential_change.abs(),kinetic_change.abs(),q.abs(),d.abs()]);
 let thermal_log_error=256.*E*(s.log_tp_change.abs()+chi.abs()+z.abs()/100.)*(c.atmosphere.layers.len()+1)as f64;
 let energy_error=p.cp*s.tp*(local[2]+contrast_rounding+s.log_error+thermal_log_error)+c.atmosphere.gravity*(local[0]+motion[0])+s.v.abs()*(local[1]+motion[1])+64.*E*ledger_scale;
 let heat_error=local[3]+p.cp*s.tp*contrast_rounding+64.*E*gross;let displacement_error=local[0]+motion[0];let velocity_increment_error=local[1]+motion[1];
 Ok(ParcelSnapshot{time:t,height:s.h,raw_displacement:z,displacement:signed(z,displacement_error),velocity:s.v,raw_velocity_increment:w,velocity_increment:signed(w,velocity_increment_error),displacement_error_scale:displacement_error,velocity_increment_error_scale:velocity_increment_error,log_thermal_gain:chi,ambient_temperature:s.ta,parcel_temperature:s.tp,ambient_density:s.a.end_ambient.density.unwrap(),parcel_density:s.rho,pressure:s.a.end_ambient.pressure.unwrap(),log_pressure:s.a.end_ambient.log_pressure,
 raw_log_temperature_ratio:s.contrast,log_temperature_ratio:buoyancy.map(|_|s.contrast),temperature_contrast_error_scale:contrast_error,raw_buoyant_acceleration:s.raw_buoyancy,buoyant_acceleration:buoyancy,raw_heat_rate_per_mass:s.heat_rate,heat_rate_per_mass:heat_authority,drag_power_per_mass:s.drag_power,
 enthalpy_change,potential_change,kinetic_change,raw_energy_change,energy_change:signed(raw_energy_change,energy_error),raw_heat_in:q,heat_in:signed(q,heat_error),drag_loss:d,gross_heat_exchange:gross,raw_balance_residual,energy_error_scale:energy_error,ledger_scale,local_defect_indicator:local})
}
#[derive(Clone,Debug)]pub struct DynamicParcelTrajectory{pub status:&'static str,pub requested_duration:f64,pub elapsed:f64,pub accepted_steps:usize,pub rejected_steps:usize,pub max_accepted_error_ratio:f64,pub heat_capacity_pressure_per_mass:f64,pub final_state:ParcelSnapshot,pub path:Vec<ParcelSnapshot>}
pub fn simulate_dry_buoyant_parcel(cfg:DynamicParcelConfig)->Checked<DynamicParcelTrajectory>{
 let p=parameters(cfg)?;let c=&p.c;let mut y=[0.;6];let mut local=[0.;6];let mut t=0.;let mut step=c.max_step.min(c.duration);let(mut accepted,mut rejected,mut attempts)=(0,0,0);let(mut max_ratio,mut contrast_rounding)=(0_f64,0_f64);let mut motion=[0.;2];
 let mut path=vec![snapshot(&p,y,t,local,contrast_rounding,motion)?];
 while t<c.duration&&accepted<c.max_steps&&attempts<32*c.max_steps{
  attempts+=1;let dt=step.min(c.duration-t);if dt<1e-9||t+dt==t{break}
  let run=||->Checked<(Y,Y)>{let coarse=rk(&p,y,dt)?;let mid=rk(&p,y,dt/2.)?;let fine=rk(&p,mid,dt/2.)?;Ok((coarse,fine))};
  let(coarse,fine)=match run(){Ok(x)=>x,Err(_)=>{rejected+=1;step=dt/2.;continue}};
  let defect=std::array::from_fn::<f64,6,_>(|i|(fine[i]-coarse[i]).abs()/15.);
  let ratio=(0..6).map(|i|defect[i]/(ABS[i]+c.relative_tolerance*y[i].abs().max(fine[i].abs()))).fold(0.,f64::max);
  if !ratio.is_finite()||ratio>1.{rejected+=1;step=dt*0.2_f64.max(0.8*ratio.powf(-0.2));continue}
  let prev=state(&p,y)?;let next=state(&p,fine)?;
  if fine[4]<y[4]||fine[5]<y[5]||c.drag_rate==0.&&fine[4]!=0.||c.heat_relaxation_rate==0.&&(fine[2]!=0.||fine[3]!=0.||fine[5]!=0.){rejected+=1;step=dt/2.;continue}
  for i in 0..6{local[i]+=defect[i]}
  let stage_error=prev.log_error.max(next.log_error);let factor=prev.contrast.abs().max(next.contrast.abs()).exp();contrast_rounding+=dt*c.heat_relaxation_rate*factor*stage_error;
  let force_error=c.atmosphere.gravity*factor*(stage_error+contrast_rounding+local[2]);motion[0]+=dt*motion[1]+0.5*dt*dt*force_error;motion[1]+=dt*force_error;
  t=if dt==c.duration-t{c.duration}else{t+dt};y=fine;accepted+=1;max_ratio=max_ratio.max(ratio);path.push(snapshot(&p,y,t,local,contrast_rounding,motion)?);step=c.max_step.min(dt*if ratio==0.{2.}else{2_f64.min(0.5_f64.max(0.9*ratio.powf(-0.2)))})
 }
 Ok(DynamicParcelTrajectory{status:if t==c.duration{"complete"}else{"stopped-domain-or-resolution"},requested_duration:c.duration,elapsed:t,accepted_steps:accepted,rejected_steps:rejected,max_accepted_error_ratio:max_ratio,heat_capacity_pressure_per_mass:p.cp,final_state:*path.last().unwrap(),path})
}
