//! Virtual displacement-equivalent compartments (not apparatus dynamics).
use crate::victor_meyer::{MeyerSettings,UncertaintyValues,victor_meyer_forward,victor_meyer_infer};
type Checked<T>=Result<T,&'static str>;
const FLOOR:f64=1e-100;
fn bounds(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn exposure(rate:f64,time:f64)->Checked<f64>{if !bounds(rate,0.,1e6){return Err("Invalid synthetic rate")}let x=rate*time;if !(rate==0.||time==0.||x>=FLOOR)||x>80.{return Err("Exposure outside reference range")}Ok(x)}
fn sum_at_most(a:f64,b:f64,cap:f64)->bool{let s=a+b;let z=s-a;let e=(a-(s-z))+(b-z);s<cap||(s==cap&&e<=0.)}
fn phi(x:f64)->f64{if x==0.{1.}else{-(-x).exp_m1()/x}}
#[derive(Clone,Copy,Debug)]pub struct MeyerCompartmentFractions{pub condensed:f64,pub vapour:f64,pub collected:f64,pub lost:f64,pub converted:f64,pub absorbed:f64,pub poisson_tail_estimate:f64,pub terms:usize}
pub fn meyer_compartment_fractions(x:f64,c:f64,l:f64)->Checked<MeyerCompartmentFractions>{
 if ![x,c,l].iter().all(|&v|v==0.||bounds(v,FLOOR,80.))||!sum_at_most(c,l,80.){return Err("Invalid exposure")}
 let y=c+l;let converted=-(-x).exp_m1();let condensed=(-x).exp();
 if x==0.||y==0.{return Ok(MeyerCompartmentFractions{condensed,vapour:converted,collected:0.,lost:0.,converted,absorbed:0.,poisson_tail_estimate:0.,terms:0})}
 let lam=x.max(y);let a=x/lam;let b=y/lam;let(mut cc,mut v,mut aa,mut w,mut sum,mut correction)=(1.,0.,0.,(-lam).exp(),0.,0.);
 for n in 1..=512{aa+=b*v;v=(1.-b)*v+a*cc;cc*=1.-a;w*=lam/n as f64;let z=w*aa-correction;let t=sum+z;correction=(t-sum)-z;sum=t;}
 let vapour=x*(-x.min(y)).exp()*phi((x-y).abs());if sum>converted+1e-12*converted{return Err("Absorption sum unresolved")}let absorbed=sum.min(converted);let collected=absorbed*(c/y);let lost=absorbed*(l/y);
 if !(absorbed>0.)||(c>0.&&collected==0.)||(l>0.&&lost==0.){return Err("Absorption below numerical resolution")}
 let tail=w*lam/513./(1.-lam/514.);
 if ![condensed,vapour,collected,lost].iter().all(|&v|bounds(v,0.,1.+1e-12))||(condensed+vapour+collected+lost-1.).abs()>=1e-12{return Err("Compartment ledger unresolved")}
 Ok(MeyerCompartmentFractions{condensed,vapour,collected,lost,converted,absorbed,poisson_tail_estimate:tail,terms:512})
}
#[derive(Clone,Copy,Debug)]pub struct MeyerTransientSettings{pub meyer:MeyerSettings,pub molar_mass:f64,pub duration:f64,pub vaporization_rate:f64,pub collection_rate:f64,pub loss_rate:f64,pub thermal_rate:f64,pub initial_hot_temperature:f64,pub target_hot_temperature:f64,pub carrier_blank_amount:f64}
impl Default for MeyerTransientSettings{fn default()->Self{Self{meyer:MeyerSettings::default(),molar_mass:0.046,duration:1.,vaporization_rate:1.,collection_rate:1.,loss_rate:0.,thermal_rate:1.,initial_hot_temperature:298.15,target_hot_temperature:400.,carrier_blank_amount:0.}}}
#[derive(Clone,Copy,Debug)]pub struct MeyerTransient{pub duration:f64,pub fractions:MeyerCompartmentFractions,pub initial_amount:f64,pub condensed_amount:f64,pub vapour_amount:f64,pub collected_amount:f64,pub lost_amount:f64,pub amount_residual:f64,pub hot_temperature:f64,pub delta_hot:f64,pub hot_temperature_rise_status:&'static str,pub collection_temperature:f64,pub dry_gas_pressure:f64,pub gas_pressure:f64,pub water_partial_pressure:f64,pub virtual_vapour_volume:f64,pub carrier_displaced_amount:f64,pub sample_volume:f64,pub blank_volume:f64,pub observed_volume:f64,pub raw_blank_corrected_volume:f64,pub blank_corrected_volume:Option<f64>,pub measurement_resolved:bool,pub collection_fraction:f64,pub apparent_molar_mass:Option<f64>,pub molar_mass:Option<f64>,pub status:&'static str}
pub fn victor_meyer_transient(s:MeyerTransientSettings)->Checked<MeyerTransient>{
 if !bounds(s.duration,0.,1e6)||!bounds(s.initial_hot_temperature,273.16,1000.)||!bounds(s.target_hot_temperature,s.initial_hot_temperature,1000.)||!(s.carrier_blank_amount==0.||bounds(s.carrier_blank_amount,FLOOR,1e3)){return Err("Invalid synthetic transient settings")}
 let f=meyer_compartment_fractions(exposure(s.vaporization_rate,s.duration)?,exposure(s.collection_rate,s.duration)?,exposure(s.loss_rate,s.duration)?)?;let z=exposure(s.thermal_rate,s.duration)?;
 let delta_hot=(s.target_hot_temperature-s.initial_hot_temperature)*(-(-z).exp_m1());let hot_temperature=s.initial_hot_temperature+delta_hot;
 let mut settings=s.meyer;settings.hot_temperature=hot_temperature;settings.vaporized_fraction=1.;settings.collection_fraction=1.;
 let base=victor_meyer_forward(settings,s.molar_mass)?;let n=base.initial_amount;let unit_volume=base.collection_volume/n;
 let condensed_amount=n*f.condensed;let vapour_amount=n*f.vapour;let collected_amount=n*f.collected;let lost_amount=n*f.lost;
 let carrier_displaced_amount=s.carrier_blank_amount*(delta_hot/hot_temperature);
 let sample_volume=base.collection_volume*f.collected;let blank_volume=unit_volume*carrier_displaced_amount;let observed_volume=sample_volume+blank_volume;
 if !bounds(observed_volume,0.,1e4)||![condensed_amount,vapour_amount,collected_amount,lost_amount,carrier_displaced_amount].iter().all(|v|v.is_finite()){return Err("Virtual amount/volume outside reference domain")}
 let raw_blank_corrected_volume=observed_volume-blank_volume;
 let measurement_resolved=if sample_volume==0.{blank_volume==0.||raw_blank_corrected_volume==0.}else{raw_blank_corrected_volume>1e-10*(observed_volume+blank_volume)};
 let blank_corrected_volume=measurement_resolved.then_some(raw_blank_corrected_volume);
 let collection_fraction=if f.converted==0.{0.}else{f.collected/f.converted};
 let inference=if blank_corrected_volume.is_some_and(|v|v>=FLOOR)&&f.converted>=1e-12&&collection_fraction>=1e-12{settings.vaporized_fraction=f.converted.min(1.);settings.collection_fraction=collection_fraction.min(1.);Some(victor_meyer_infer(settings,raw_blank_corrected_volume,UncertaintyValues::default())?)}else{None};
 let status=if sample_volume==0.{"no-sample-displacement"}else if !measurement_resolved{"blank-unresolved"}else if inference.is_some(){"inferred"}else{"below-inference-domain"};
 let p=base.parameters.pressure;
 Ok(MeyerTransient{duration:s.duration,fractions:f,initial_amount:n,condensed_amount,vapour_amount,collected_amount,lost_amount,amount_residual:condensed_amount+vapour_amount+collected_amount+lost_amount-n,hot_temperature,delta_hot,hot_temperature_rise_status:if delta_hot==0.{"exact-zero"}else if hot_temperature==s.initial_hot_temperature{"analytic-only"}else{"stored-visible"},collection_temperature:settings.collection.collection_temperature,dry_gas_pressure:p.dry_gas_pressure,gas_pressure:p.gas_pressure,water_partial_pressure:p.water_partial_pressure,virtual_vapour_volume:base.hot_vapour_volume*f.vapour,carrier_displaced_amount,sample_volume,blank_volume,observed_volume,raw_blank_corrected_volume,blank_corrected_volume,measurement_resolved,collection_fraction,apparent_molar_mass:inference.and_then(|i|i.apparent_molar_mass),molar_mass:inference.and_then(|i|i.molar_mass),status})
}
pub fn victor_meyer_transient_trace(s:MeyerTransientSettings,panels:usize)->Checked<Vec<MeyerTransient>>{
 if !(1..=256).contains(&panels){return Err("Invalid trace panel count")}
 let last=victor_meyer_transient(s)?;if s.duration==0.{return Ok(vec![last])}
 let mut out=Vec::with_capacity(panels+1);for i in 0..panels{out.push(victor_meyer_transient(MeyerTransientSettings{duration:s.duration*i as f64/panels as f64,..s})?)}out.push(last);Ok(out)
}
