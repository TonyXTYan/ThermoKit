//! Synthetic Newtonian virial sphere and dry hydrostatics. SI units.
use crate::gas::R;
pub const GRAVITATIONAL_CONSTANT:f64=6.67430e-11;
const C_LIGHT:f64=299792458.;
const EPS:f64=f64::EPSILON;
type Checked<T> = Result<T,&'static str>;
fn bound(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let q=s+x;c+=if s.abs()>=x.abs(){(s-q)+x}else{(x-q)+s};s=q}s+c}
fn log_ratio(a:f64,b:f64)->f64{let d=(b-a)/a;if d.abs()<0.5{d.ln_1p()}else{(b/a).ln()}}
fn exp_positive(x:f64)->Option<f64>{let v=x.exp();(v>0.&&v.is_finite()).then_some(v)}
#[derive(Clone,Copy,Debug)]pub struct SphereSettings{pub mass:f64,pub radius:f64,pub molar_mass:f64,pub gravity_constant:f64}
impl Default for SphereSettings{fn default()->Self{Self{mass:1e30,radius:7e8,molar_mass:0.001,gravity_constant:GRAVITATIONAL_CONSTANT}}}
#[derive(Clone,Copy,Debug)]pub struct Sphere{pub settings:SphereSettings,pub amount:f64,pub compactness:f64,pub density:f64,pub kinetic:f64,pub potential:f64,pub total_energy:f64,pub temperature:f64,pub heat_capacity:f64,pub confined_gas_heat_capacity:f64,pub virial_residual:f64}
pub fn virial_sphere(s:SphereSettings)->Checked<Sphere>{
 if !bound(s.mass,1e10,1e32)||!bound(s.radius,1e2,1e14)||!bound(s.molar_mass,1e-4,0.2)||!bound(s.gravity_constant,1e-12,1e-9){return Err("Invalid virial sphere domain")}
 let compactness=s.gravity_constant*s.mass/(s.radius*C_LIGHT.powi(2));
 if compactness>0.001{return Err("Outside Newtonian nonrelativistic reference domain")}
 let amount=s.mass/s.molar_mass;let heat_capacity=1.5*amount*R;let kinetic=0.3*s.gravity_constant*s.mass/s.radius*s.mass;let temperature=kinetic/heat_capacity;
 if !bound(temperature,1e-8,1e8){return Err("Outside classical reference temperature domain")}
 Ok(Sphere{settings:s,amount,compactness,density:s.mass/(4.*std::f64::consts::PI*s.radius.powi(3)/3.),kinetic,potential:-2.*kinetic,total_energy:-kinetic,temperature,heat_capacity:-heat_capacity,confined_gas_heat_capacity:heat_capacity,virial_residual:0.})
}
#[derive(Clone,Copy,Debug)]pub struct EnergyExchange{pub initial:Sphere,pub final_state:Sphere,pub fraction:f64,pub delta_energy:f64,pub delta_temperature:f64,pub delta_radius:f64,pub delta_kinetic:f64,pub delta_potential:f64}
pub fn virial_energy_exchange(s:SphereSettings,fraction:f64)->Checked<EnergyExchange>{
 if !bound(fraction,-0.9,10.){return Err("Energy exchange fraction outside bounded reference domain")}
 let initial=virial_sphere(s)?;let factor=1.+fraction;let final_state=virial_sphere(SphereSettings{radius:s.radius/factor,..s})?;let delta_energy=-initial.kinetic*fraction;
 Ok(EnergyExchange{initial,final_state,fraction,delta_energy,delta_temperature:initial.temperature*fraction,delta_radius:-s.radius*(fraction/factor),delta_kinetic:-delta_energy,delta_potential:2.*delta_energy})
}
pub fn canonical_variance_heat_capacity(variance:f64,temperature:f64)->Checked<f64>{
 if !bound(variance,0.,1e100)||!bound(temperature,1e-8,1e8){return Err("Invalid canonical variance or temperature")}
 let capacity=variance/(1.380649e-23*temperature.powi(2));if !capacity.is_finite(){return Err("Unrepresentable heat capacity")}Ok(capacity)
}
#[derive(Clone,Copy,Debug)]pub struct Layer{pub thickness:f64,pub lapse_rate:f64}
#[derive(Clone,Debug)]pub struct AtmosphereSettings{pub surface_temperature:f64,pub surface_pressure:f64,pub molar_mass:f64,pub gravity:f64,pub gamma:f64,pub layers:Vec<Layer>}
impl Default for AtmosphereSettings{fn default()->Self{Self{surface_temperature:288.15,surface_pressure:101325.,molar_mass:0.0289647,gravity:9.80665,gamma:1.4,layers:vec![Layer{thickness:20000.,lapse_rate:0.0065}]}}}
#[derive(Clone,Copy)]struct Segment{bottom:f64,top:f64,t:f64,tend:f64,lapse_rate:f64,bottom_error:f64,top_error:f64,temp_error:f64}
struct Atmosphere<'a>{s:&'a AtmosphereSettings,gravity_over_rt:f64,dry_lapse_rate:f64,profile:Vec<Segment>,top:f64}
fn atmosphere(s:&AtmosphereSettings)->Checked<Atmosphere<'_>>{
 if !bound(s.surface_temperature,100.,2000.)||!bound(s.surface_pressure,1.,1e9)||!bound(s.molar_mass,0.001,0.2)||!bound(s.gravity,0.001,100.)||!bound(s.gamma,1.01,2.)||s.layers.is_empty()||s.layers.len()>64{return Err("Invalid atmosphere parameters")}
 let(mut top,mut t,mut top_error,mut temp_error):(f64,f64,f64,f64)=(0.,s.surface_temperature,0.,0.);let mut profile=Vec::with_capacity(s.layers.len());
 for l in &s.layers{
  if !bound(l.thickness,0.001,1e6)||!bound(l.lapse_rate,-0.1,0.1){return Err("Invalid atmosphere layer")}
  let end=top+l.thickness;let tend=t-l.lapse_rate*l.thickness;
  if end>1e6||end<=top||!bound(tend,100.,2000.){return Err("Atmosphere exceeds bounded height or temperature domain")}
  let roundoff=if top.abs()>=l.thickness.abs(){(top-end)+l.thickness}else{(l.thickness-end)+top};
  let end_error=top_error+roundoff.abs();let end_temp_error=temp_error+16.*EPS*(t.abs()+(l.lapse_rate*l.thickness).abs());
  profile.push(Segment{bottom:top,top:end,t,tend,lapse_rate:l.lapse_rate,bottom_error:top_error,top_error:end_error,temp_error});top=end;t=tend;top_error=end_error;temp_error=end_temp_error;
 }
 let gravity_over_rt=s.gravity*s.molar_mass/R;let dry_lapse_rate=((s.gamma-1.)/s.gamma)*gravity_over_rt;
 Ok(Atmosphere{s,gravity_over_rt,dry_lapse_rate,profile,top})
}
fn temperature_at(p:&Atmosphere,h:f64)->Checked<f64>{
 if !bound(h,0.,p.top){return Err("Height outside atmosphere")}let l=p.profile.iter().find(|x|h<=x.top).ok_or("Height outside atmosphere")?;Ok(if h==l.top{l.tend}else{l.t-l.lapse_rate*(h-l.bottom)})
}
fn log1p_over_x(x:f64)->f64{if x==0.{1.}else{x.ln_1p()/x}}
#[derive(Clone,Copy)]struct Integral{weight:f64,neutral_departure:f64,uncertainty:f64}
fn integrate(p:&Atmosphere,from:f64,to:f64)->Checked<Integral>{
 if !bound(from,0.,p.top)||!bound(to,0.,p.top){return Err("Height outside atmosphere")}
 let lo=from.min(to);let hi=from.max(to);let sign=if to>=from{1.}else{-1.};let(mut weights,mut ratios,mut unc)=(Vec::new(),Vec::new(),Vec::new());
 for l in &p.profile{
  let a=lo.max(l.bottom);let b=hi.min(l.top);let diff=l.lapse_rate-p.dry_lapse_rate;let coefficient_scale=l.lapse_rate.abs()+p.dry_lapse_rate;
  if b<=a{if hi>=l.bottom-l.bottom_error&&lo<=l.top+l.top_error{unc.push((l.bottom_error+l.top_error)*coefficient_scale/100.)}continue}
  let length=b-a;let t=l.t-l.lapse_rate*(a-l.bottom);let x=-l.lapse_rate*length/t;let w=(length/t)*log1p_over_x(x);
  weights.push(w);ratios.push(w*diff);
  let length_error=(if (lo-l.bottom).abs()<=l.bottom_error||a==l.bottom{l.bottom_error}else{0.})+(if (hi-l.top).abs()<=l.top_error||b==l.top{l.top_error}else{0.});
  let t_error=l.temp_error+l.lapse_rate.abs()*l.bottom_error+16.*EPS*(t.abs()+(l.lapse_rate*length).abs());let w_error=length_error/100.+w*t_error/100.+32.*EPS*w;
  unc.push(32.*EPS*w*coefficient_scale+w_error*coefficient_scale);
 }
 Ok(Integral{weight:sign*sum(weights),neutral_departure:sign*sum(ratios),uncertainty:sum(unc)})
}
#[derive(Clone,Copy,Debug)]pub struct Ambient{pub height:f64,pub temperature:f64,pub pressure:Option<f64>,pub log_pressure:f64,pub log_pressure_ratio:f64,pub pressure_relative_change:f64,pub density:Option<f64>,pub log_density:f64,pub scale_height:f64,pub dry_lapse_rate:f64,pub pressure_gradient:Option<f64>}
fn ambient(p:&Atmosphere,height:f64)->Checked<Ambient>{
 let temperature=temperature_at(p,height)?;let w=integrate(p,0.,height)?.weight;let log_pressure_ratio=-p.gravity_over_rt*w;let log_pressure=p.s.surface_pressure.ln()+log_pressure_ratio;
 let pressure=if log_pressure_ratio>=-700.{Some(p.s.surface_pressure*log_pressure_ratio.exp())}else{exp_positive(log_pressure)};
 let log_density=log_pressure+(p.s.molar_mass/(R*temperature)).ln();let density=exp_positive(log_density);
 Ok(Ambient{height,temperature,pressure,log_pressure,log_pressure_ratio,pressure_relative_change:log_pressure_ratio.exp_m1(),density,log_density,scale_height:temperature/p.gravity_over_rt,dry_lapse_rate:p.dry_lapse_rate,pressure_gradient:density.map(|d|-p.s.gravity*d)})
}
pub fn dry_atmosphere_state(s:&AtmosphereSettings,height:f64)->Checked<Ambient>{ambient(&atmosphere(s)?,height)}
pub fn dry_atmosphere_profile(s:&AtmosphereSettings,heights:&[f64])->Checked<Vec<Ambient>>{
 if heights.len()>4096{return Err("Invalid sample heights")}let p=atmosphere(s)?;heights.iter().map(|&h|ambient(&p,h)).collect()
}
#[derive(Clone,Copy,Debug)]pub struct Parcel{pub from:f64,pub to:f64,pub initial_temperature:f64,pub initial_ambient:Ambient,pub end_ambient:Ambient,pub parcel_temperature:f64,pub parcel_density:Option<f64>,pub log_pressure_change:f64,pub log_parcel_temperature_change:f64,pub log_temperature_ratio:Option<f64>,pub raw_log_temperature_ratio:f64,pub temperature_contrast_error_scale:f64,pub buoyancy_resolution:&'static str,pub buoyant_acceleration:Option<f64>,pub buoyancy_direction:&'static str,pub dry_lapse_rate:f64}
pub fn dry_adiabatic_parcel(s:&AtmosphereSettings,from:f64,to:f64,initial_temperature:Option<f64>)->Checked<Parcel>{
 let p=atmosphere(s)?;let initial_ambient=ambient(&p,from)?;let end_ambient=ambient(&p,to)?;let t0=initial_temperature.unwrap_or(initial_ambient.temperature);
 if !bound(t0,100.,2000.){return Err("Invalid initial parcel temperature")}
 let i=integrate(&p,from,to)?;let log_pressure_change=-p.gravity_over_rt*i.weight;let log_parcel_temperature_change=((s.gamma-1.)/s.gamma)*log_pressure_change;
 let parcel_temperature=t0*log_parcel_temperature_change.exp();if !bound(parcel_temperature,1e-6,1e6){return Err("Parcel outside representable dry model temperature")}
 let d0=log_ratio(initial_ambient.temperature,t0);let d=sum([d0,i.neutral_departure]);let initial_profile_error=if initial_temperature.is_some()&&from!=0.&&t0!=initial_ambient.temperature{64.*EPS*(p.profile.len()+1) as f64}else{0.};let error=i.uncertainty+32.*EPS*d0.abs()+initial_profile_error;let exact_neutral=from==to&&t0==initial_ambient.temperature;
 let resolved=exact_neutral||d.abs()*1e-3>error||error==0.;let parcel_density=exp_positive(end_ambient.log_pressure+(s.molar_mass/(R*parcel_temperature)).ln());
 let acc=resolved.then_some(s.gravity*d.exp_m1());
 Ok(Parcel{from,to,initial_temperature:t0,initial_ambient,end_ambient,parcel_temperature,parcel_density,log_pressure_change,log_parcel_temperature_change,log_temperature_ratio:resolved.then_some(d),raw_log_temperature_ratio:d,temperature_contrast_error_scale:error,buoyancy_resolution:if resolved{"resolved"}else{"near-neutral-unresolved"},buoyant_acceleration:acc,buoyancy_direction:match acc{None=>"unresolved",Some(a) if a>0.=>"up",Some(a) if a<0.=>"down",_=>"neutral"},dry_lapse_rate:p.dry_lapse_rate})
}
#[derive(Clone,Copy,Debug)]pub struct HeightSettings{pub temperature:f64,pub molar_mass:f64,pub gravity:f64,pub height_limit:f64}
impl Default for HeightSettings{fn default()->Self{Self{temperature:288.15,molar_mass:0.0289647,gravity:9.80665,height_limit:10000.}}}
#[derive(Clone,Copy,Debug)]pub struct HeightDistribution{pub height:f64,pub height_limit:f64,pub scale_height:f64,pub log_boltzmann_factor:f64,pub boltzmann_factor:Option<f64>,pub normalizer:f64,pub log_density:f64,pub density:Option<f64>,pub cdf:f64,pub mean_height:f64,pub variance_height:f64}
pub fn isothermal_height_distribution(s:HeightSettings,height:f64)->Checked<HeightDistribution>{
 if !bound(s.temperature,100.,2000.)||!bound(s.molar_mass,0.001,0.2)||!bound(s.gravity,0.001,100.)||!bound(s.height_limit,0.001,1e6)||!bound(height,0.,s.height_limit){return Err("Invalid confined height distribution")}
 let h=R*s.temperature/(s.molar_mass*s.gravity);let x=s.height_limit/h;let den=-(-x).exp_m1();let normalizer=h*den;let log_factor=-height/h;
 let(mean_fraction,variance_fraction)=if x<0.01{let q=x*x;(0.5-x*(1./12.-q*(1./720.-q/30240.)),1./12.-q*(1./240.-q*(1./6048.-q/172800.)))}else{let e=(-x).exp();(1./x-e/den,1./(x*x)-e/(den*den))};
 let log_density=log_factor-normalizer.ln();let y=-log_factor;let cdf=if height==s.height_limit{1.}else if y<0.01{(height/normalizer)*(if y==0.{1.}else{-(-y).exp_m1()/y})}else{-log_factor.exp_m1()/den};
 Ok(HeightDistribution{height,height_limit:s.height_limit,scale_height:h,log_boltzmann_factor:log_factor,boltzmann_factor:exp_positive(log_factor),normalizer,log_density,density:exp_positive(log_density),cdf,mean_height:s.height_limit*mean_fraction,variance_height:s.height_limit.powi(2)*variance_fraction})
}
