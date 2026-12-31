//! Homogeneous diagonal small-strain thermoelastic reference.
use crate::thermal_expansion::{Law,thermal_log_strain};
const E:f64=128.*f64::EPSILON;
#[derive(Clone,Copy,Debug)]pub struct SignedValue{pub raw:f64,pub value:Option<f64>,pub error_estimate:f64}
#[derive(Clone,Copy,Debug)]pub struct MixedThermoelasticInput{pub young:f64,pub poisson:f64,pub laws:[Law;3],pub imposed:[Option<f64>;3]}
#[derive(Clone,Debug)]pub struct MixedThermoelasticResult{pub thermal_log_strain:[f64;3],pub thermal_strain:[f64;3],pub locked:[bool;3],pub free_axes:usize,pub young:f64,pub poisson:f64,pub shear_modulus:f64,pub bulk_modulus:f64,pub elimination_denominator:f64,pub mechanical_strain:[SignedValue;3],pub total_strain:[SignedValue;3],pub trace_mechanical:SignedValue,pub trace_total:SignedValue,pub normal_stress:[SignedValue;3],pub mean_normal_stress:SignedValue,pub distortional_energy_density:SignedValue,pub volumetric_energy_density:SignedValue,pub energy_density:SignedValue}
fn scalar(x:f64,lo:f64,hi:f64)->bool{x.is_finite()&&x>=lo&&x<=hi&&(x==0.||x.abs()>=1e-100)}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let mut e=Vec::new();for t in xs{let mut q=t;let mut next=Vec::new();for x in e{let s=q+x;let b=s-q;let r=(q-(s-b))+(x-b);if r!=0.{next.push(r)}q=s}if q!=0.{next.push(q)}e=next;}e.into_iter().sum()}
fn diag(raw:f64,error_estimate:f64)->SignedValue{let raw=if raw==0.{0.}else{raw};SignedValue{raw,error_estimate,value:(error_estimate==0.||raw.abs()>10000.*error_estimate).then_some(raw)}}
fn term(x:f64)->SignedValue{diag(x,E*x.abs())}
fn combine(xs:&[SignedValue])->SignedValue{diag(sum(xs.iter().map(|x|x.raw)),xs.iter().map(|x|x.error_estimate+E*x.raw.abs()).sum())}
fn times(x:SignedValue,k:f64)->SignedValue{diag(x.raw*k,k.abs()*(x.error_estimate+E*x.raw.abs()))}
fn rem(x:f64)->f64{if x.abs()<0.02{let mut t=x*x/2.;let mut s=t;for k in 3..=14{t*=x/k as f64;s+=t;}s}else{x.exp_m1()-x}}
fn square(x:SignedValue)->SignedValue{diag(x.raw*x.raw,2.*x.raw.abs()*x.error_estimate+x.error_estimate*x.error_estimate+E*x.raw*x.raw)}
fn same(a:Law,b:Law)->bool{a.from==b.from&&a.to==b.to&&a.reference==b.reference&&a.alpha0==b.alpha0&&a.slope==b.slope}
pub fn mixed_thermoelastic_constraints(c:MixedThermoelasticInput)->Result<MixedThermoelasticResult,&'static str>{
 let MixedThermoelasticInput{young,poisson,laws,imposed}=c;
 if !scalar(young,1e3,1e13)||!scalar(poisson,-0.8,0.49)||!imposed.iter().all(|x|x.map_or(true,|v|scalar(v,-0.01,0.01)))||!laws.iter().all(|x|x.from==laws[0].from&&x.to==laws[0].to){return Err("Invalid mixed elastic domain");}
 let logs=[thermal_log_strain(laws[0])?.log_strain,thermal_log_strain(laws[1])?.log_strain,thermal_log_strain(laws[2])?.log_strain];let free=logs.map(f64::exp_m1);let rems=logs.map(rem);if free.iter().any(|x|x.abs()>0.01){return Err("Outside small thermal strain");}
 let locked=imposed.map(|x|x.is_some());let f=locked.iter().filter(|&&x|!x).count();let den=1.+(f as f64-2.)*poisson;let g=young/(2.*(1.+poisson));let k=young/(3.*(1.-2.*poisson));
 let terms:Vec<f64>=(0..3).flat_map(|i|imposed[i].map(|v|[v,-logs[i],-rems[i]]).into_iter().flatten()).collect();let s=diag(sum(terms.iter().copied()),E*terms.iter().map(|x|x.abs()).sum::<f64>());let coupling=poisson/den;
 let mechanical=std::array::from_fn(|i|match imposed[i]{None=>times(s,-coupling),Some(v)=>diag(sum([v,-logs[i],-rems[i]]),E*(v.abs()+logs[i].abs()+rems[i].abs()))});
 let trace=times(s,(1.-2.*poisson)/den);let total:[SignedValue;3]=std::array::from_fn(|i|match imposed[i]{None=>combine(&[term(logs[i]),term(rems[i]),mechanical[i]]),Some(v)=>diag(v,0.)});
 if total.iter().any(|x|!x.raw.is_finite()||x.raw.abs()>0.01)||mechanical.iter().any(|x|x.raw.abs()>0.02){return Err("Outside small strain after elimination");}
 let shift=times(s,coupling);let stress=std::array::from_fn(|i|if locked[i]{times(combine(&[mechanical[i],shift]),2.*g)}else{diag(0.,0.)});
 let pair=|i:usize,j:usize|{if (!locked[i]&&!locked[j])||(locked[i]&&locked[j]&&imposed[i]==imposed[j]&&same(laws[i],laws[j])){diag(0.,0.)}else{combine(&[mechanical[i],times(mechanical[j],-1.)])}};
 let distortional=times(combine(&[square(pair(0,1)),square(pair(0,2)),square(pair(1,2))]),g/3.);let volumetric=times(square(trace),k/2.);let energy=combine(&[distortional,volumetric]);
 Ok(MixedThermoelasticResult{thermal_log_strain:logs,thermal_strain:free,locked,free_axes:f,young,poisson,shear_modulus:g,bulk_modulus:k,elimination_denominator:den,mechanical_strain:mechanical,total_strain:total,trace_mechanical:trace,trace_total:combine(&total),normal_stress:stress,mean_normal_stress:times(trace,k),distortional_energy_density:distortional,volumetric_energy_density:volumetric,energy_density:energy})
}
