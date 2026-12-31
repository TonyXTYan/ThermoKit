//! Synthetic SI ideal gas Victor Meyer displacement; no physical device
//! construction or chemical handling instructions.
use crate::gas::R;
use crate::water_saturation::{water_saturation,WATER_TRIPLE_T};
type Checked<T>=Result<T,&'static str>;
fn bounds(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn two_product(a:f64,b:f64)->[f64;2]{let p=a*b;[p,a.mul_add(b,-p)]}
fn triple(a:f64,b:f64,c:f64)->[f64;4]{let[p,e]=two_product(a,b);let[x,y]=two_product(p,c);let[u,v]=two_product(e,c);[x,y,u,v]}
#[derive(Clone,Copy,Debug)]pub struct CollectionSettings{pub collection_temperature:f64,pub ambient_pressure:f64,pub wet:bool,pub head_height:f64,pub head_density:f64,pub gravity:f64}
impl Default for CollectionSettings{fn default()->Self{Self{collection_temperature:298.15,ambient_pressure:101325.,wet:true,head_height:0.,head_density:997.,gravity:9.80665}}}
#[derive(Clone,Copy,Debug)]pub struct CollectionPressure{pub settings:CollectionSettings,pub head_pressure:f64,pub gas_pressure:f64,pub water_partial_pressure:f64,pub dry_gas_pressure:f64,pub water_pressure_derivative:f64,pub wet_equilibrium_assumed:bool}
pub fn meyer_collection_pressure(s:CollectionSettings)->Checked<CollectionPressure>{
 if !bounds(s.collection_temperature,if s.wet{WATER_TRIPLE_T}else{200.},if s.wet{373.15}else{500.})||!bounds(s.ambient_pressure,1e3,2e6)||!bounds(s.head_height,-2.,2.)||!bounds(s.head_density,500.,2000.)||!bounds(s.gravity,0.1,30.){return Err("Invalid collection pressure/temperature settings")}
 let terms=triple(s.head_density,s.gravity,s.head_height);let head=sum(terms);let gas=sum(std::iter::once(s.ambient_pressure).chain(terms));let sat=if s.wet{Some(water_saturation(s.collection_temperature)?)}else{None};let water=sat.map_or(0.,|x|x.pressure);let derivative=sat.map_or(0.,|x|x.dpdt);
 let dry=sum(std::iter::once(s.ambient_pressure).chain(terms).chain(std::iter::once(-water)));let scale=s.ambient_pressure+sum(terms.map(f64::abs))+water;
 if !(gas>0.&&dry>1e-8*scale&&(!s.wet||dry>=1e-4*gas)){return Err("Collection dry pressure nonpositive or too cancellation-sensitive")}
 Ok(CollectionPressure{settings:s,head_pressure:head,gas_pressure:gas,water_partial_pressure:water,dry_gas_pressure:dry,water_pressure_derivative:derivative,wet_equilibrium_assumed:s.wet})
}
#[derive(Clone,Copy,Debug)]pub struct MeyerSettings{pub collection:CollectionSettings,pub sample_mass:f64,pub hot_temperature:f64,pub hot_pressure:Option<f64>,pub vaporized_fraction:f64,pub collection_fraction:f64}
impl Default for MeyerSettings{fn default()->Self{Self{collection:CollectionSettings::default(),sample_mass:0.0001,hot_temperature:400.,hot_pressure:None,vaporized_fraction:1.,collection_fraction:1.}}}
#[derive(Clone,Copy,Debug)]pub struct MeyerParameters{pub settings:MeyerSettings,pub pressure:CollectionPressure,pub hot_pressure:f64,pub recovered_fraction:f64}
fn setup(s:MeyerSettings)->Checked<MeyerParameters>{
 let p=meyer_collection_pressure(s.collection)?;let hot_pressure=s.hot_pressure.unwrap_or(s.collection.ambient_pressure);
 if !bounds(s.sample_mass,1e-9,1.)||!bounds(s.hot_temperature,273.16,1000.)||!bounds(hot_pressure,1e3,2e6)||!(s.vaporized_fraction==0.||bounds(s.vaporized_fraction,1e-12,1.))||!(s.collection_fraction==0.||bounds(s.collection_fraction,1e-12,1.)){return Err("Invalid virtual sample or recovery settings")}
 let recovered_fraction=s.vaporized_fraction*s.collection_fraction;Ok(MeyerParameters{settings:s,pressure:p,hot_pressure,recovered_fraction})
}
#[derive(Clone,Copy,Debug)]pub struct MeyerForward{pub parameters:MeyerParameters,pub molar_mass:f64,pub initial_amount:f64,pub vaporized_amount:f64,pub recovered_amount:f64,pub unvaporized_amount:f64,pub unrecovered_vapour:f64,pub hot_vapour_volume:f64,pub collection_volume:f64,pub wet_vapour_amount:f64,pub status:&'static str}
pub fn victor_meyer_forward(settings:MeyerSettings,molar_mass:f64)->Checked<MeyerForward>{
 let p=setup(settings)?;if !bounds(molar_mass,0.001,1.){return Err("Molar mass outside bounded synthetic domain")}
 let n=settings.sample_mass/molar_mass;let vapour=n*settings.vaporized_fraction;let recovered=vapour*settings.collection_fraction;let unvaporized=n*(1.-settings.vaporized_fraction);let unrecovered=vapour*(1.-settings.collection_fraction);
 let hot= vapour*R*settings.hot_temperature/p.hot_pressure;let v=recovered*R*settings.collection.collection_temperature/p.pressure.dry_gas_pressure;
 if !v.is_finite()||v>1e4||!hot.is_finite()||(recovered>0.&&v==0.){return Err("Virtual volume outside reference domain")}
 Ok(MeyerForward{parameters:p,molar_mass,initial_amount:n,vaporized_amount:vapour,recovered_amount:recovered,unvaporized_amount:unvaporized,unrecovered_vapour:unrecovered,hot_vapour_volume:hot,collection_volume:v,wet_vapour_amount:if settings.collection.wet{v*p.pressure.water_partial_pressure/(R*settings.collection.collection_temperature)}else{0.},status:if v==0.{"no-displacement"}else{"predicted"}})
}
/// Standard uncertainty and derivative ordering, named fields for parity.
#[derive(Clone,Copy,Debug,Default)]pub struct UncertaintyValues{pub sample_mass:f64,pub collection_volume:f64,pub collection_temperature:f64,pub ambient_pressure:f64,pub head_height:f64,pub head_density:f64,pub gravity:f64,pub vaporized_fraction:f64,pub collection_fraction:f64,pub water_pressure_model:f64}
impl UncertaintyValues{
 fn array(self)->[f64;10]{[self.sample_mass,self.collection_volume,self.collection_temperature,self.ambient_pressure,self.head_height,self.head_density,self.gravity,self.vaporized_fraction,self.collection_fraction,self.water_pressure_model]}
 fn from_array(a:[f64;10])->Self{Self{sample_mass:a[0],collection_volume:a[1],collection_temperature:a[2],ambient_pressure:a[3],head_height:a[4],head_density:a[5],gravity:a[6],vaporized_fraction:a[7],collection_fraction:a[8],water_pressure_model:a[9]}}
}
fn norm(xs:impl IntoIterator<Item=f64>)->f64{xs.into_iter().fold(0.,f64::hypot)}
#[derive(Clone,Copy,Debug)]pub struct MeyerUncertainty{pub standard_uncertainties:UncertaintyValues,pub log_derivatives:UncertaintyValues,pub relative_contributions:UncertaintyValues,pub relative_standard_uncertainty:f64,pub standard_uncertainty:f64,pub dry_pressure_uncertainty:f64,pub linearization:&'static str}
fn validate_uncertainty(p:MeyerParameters,std:UncertaintyValues)->Checked<()>{if std.array().iter().any(|&x|!bounds(x,0.,1e10))||(!p.settings.collection.wet&&std.water_pressure_model!=0.){return Err("Invalid independent uncertainty settings")}Ok(())}
fn propagation(p:MeyerParameters,v:f64,m:f64,std:UncertaintyValues)->Checked<MeyerUncertainty>{
 let s=p.settings;let c=s.collection;let d=p.pressure.dry_gas_pressure;let t=c.collection_temperature;
 let deriv=UncertaintyValues{sample_mass:1./s.sample_mass,collection_volume:-1./v,collection_temperature:1./t+p.pressure.water_pressure_derivative/d,ambient_pressure:-1./d,head_height:-c.head_density*c.gravity/d,head_density:-c.gravity*c.head_height/d,gravity:-c.head_density*c.head_height/d,vaporized_fraction:1./s.vaporized_fraction,collection_fraction:1./s.collection_fraction,water_pressure_model:if c.wet{1./d}else{0.}};
 let du=deriv.array();let u=std.array();let contributions=std::array::from_fn(|i|du[i]*u[i]);let rel=norm(contributions);let standard=m*rel;
 let dry_u=norm([std.ambient_pressure,c.head_density*c.gravity*std.head_height,c.gravity*c.head_height*std.head_density,c.head_density*c.head_height*std.gravity,p.pressure.water_pressure_derivative*std.collection_temperature,std.water_pressure_model]);
 let warning=std.sample_mass>0.1*s.sample_mass||std.collection_volume>0.1*v||std.collection_temperature>0.1*t||std.vaporized_fraction>0.1*s.vaporized_fraction||std.collection_fraction>0.1*s.collection_fraction||dry_u>0.1*d||rel>0.2||s.vaporized_fraction+std.vaporized_fraction>1.||s.collection_fraction+std.collection_fraction>1.||t-std.collection_temperature<(if c.wet{WATER_TRIPLE_T}else{200.})||t+std.collection_temperature>(if c.wet{373.15}else{500.});
 if !rel.is_finite()||!standard.is_finite()||!dry_u.is_finite(){return Err("Uncertainty outside finite range")}
 Ok(MeyerUncertainty{standard_uncertainties:std,log_derivatives:deriv,relative_contributions:UncertaintyValues::from_array(contributions),relative_standard_uncertainty:rel,standard_uncertainty:standard,dry_pressure_uncertainty:dry_u,linearization:if warning{"large-uncertainty-linearization-warning"}else{"local-first-order"}})
}
#[derive(Clone,Copy,Debug)]pub struct MeyerInverse{pub parameters:MeyerParameters,pub collection_volume:f64,pub measured_amount:f64,pub apparent_molar_mass:Option<f64>,pub molar_mass:Option<f64>,pub uncertainty:Option<MeyerUncertainty>,pub status:&'static str}
pub fn victor_meyer_infer(s:MeyerSettings,v:f64,uncertainty:UncertaintyValues)->Checked<MeyerInverse>{
 let p=setup(s)?;if !(v==0.||bounds(v,1e-100,1e4)){return Err("Invalid virtual measured collection volume")}
 if p.recovered_fraction==0.&&v!=0.{return Err("Nonzero volume incompatible with zero recovery in model")}
 validate_uncertainty(p,uncertainty)?;
 let n=p.pressure.dry_gas_pressure*v/(R*s.collection.collection_temperature);
 if v==0.||n==0.{return Ok(MeyerInverse{parameters:p,collection_volume:v,measured_amount:n,apparent_molar_mass:None,molar_mass:None,uncertainty:None,status:"no-displacement"})}
 let apparent=s.sample_mass/n;let m=apparent*p.recovered_fraction;if !(m.is_finite()&&m>0.&&apparent.is_finite()){return Err("Inferred molar mass outside finite range")}
 Ok(MeyerInverse{parameters:p,collection_volume:v,measured_amount:n,apparent_molar_mass:Some(apparent),molar_mass:Some(m),uncertainty:Some(propagation(p,v,m,uncertainty)?),status:"inferred"})
}
