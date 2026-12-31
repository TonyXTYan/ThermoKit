//! Finite weighted harmonic excitation shells and positive-temperature comparison.
use crate::canonical_thermodynamics::einstein_canonical;
type Checked<T>=Result<T,&'static str>;
const MAXQ:usize=192;const MAXMODES:usize=24;const MAXW:u32=64;
fn inputs(w:&[u32],q:usize)->Checked<()>{if w.is_empty()||w.len()>MAXMODES||w.iter().any(|&x|x==0||x>MAXW)||q>MAXQ{return Err("Invalid commensurate harmonic modes or shell")}Ok(())}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn logsum(xs:&[f64])->f64{let m=xs.iter().copied().fold(f64::NEG_INFINITY,f64::max);if m==f64::NEG_INFINITY{m}else{m+sum(xs.iter().map(|x|(x-m).exp())).ln()}}
fn counts(w:&[u32],q:usize)->Checked<Vec<u128>>{let mut a=vec![0u128;q+1];a[0]=1;for &v in w{let x=v as usize;for i in x..=q{a[i]=a[i].checked_add(a[i-x]).ok_or("Shell count overflow")?}}Ok(a)}
fn log_ratio(a:u128,b:u128)->Option<f64>{if a==0||b==0{return None}let d=((a as i128)-(b as i128))as f64/(b as f64);Some(if d> -0.5{d.ln_1p()}else{((a as f64)/(b as f64)).ln()})}
fn probability(c:&[u128],total:u128)->Vec<f64>{c.iter().map(|&x|x as f64/total as f64).collect()}
fn moment(c:&[u128],power:u32)->Checked<u128>{let mut a=0u128;for(i,&n)in c.iter().enumerate(){let k=(i as u128).pow(power);a=a.checked_add(k.checked_mul(n).ok_or("Moment overflow")?).ok_or("Moment overflow")?;}Ok(a)}
fn choose(n:u128,k:u128)->Checked<u128>{let k=k.min(n-k);let mut out=1u128;for i in 1..=k{out=out.checked_mul(n+1-i).ok_or("Binomial overflow")?/i;}Ok(out)}
#[derive(Clone,Debug)]
pub struct ModeMarginal{pub weight:u32,pub counts:Vec<u128>,pub probability:Vec<f64>,pub occupation_numerator:u128,pub occupation_second_numerator:u128,pub mean_occupation:f64,pub variance_occupation:f64,pub mean_excitation:f64}
#[derive(Clone,Debug)]
pub struct SplitMarginal{pub split_index:usize,pub counts:Vec<u128>,pub probability:Vec<f64>,pub excitation_numerator:u128,pub mean_excitation:f64}
#[derive(Clone,Debug)]
pub struct HarmonicShell{pub weights:Vec<u32>,pub excitation:usize,pub shell_count:u128,pub reachable:bool,pub entropy:Option<f64>,pub neighbors:[Option<u128>;2],pub beta_backward:Option<f64>,pub beta_forward:Option<f64>,pub marginals:Option<Vec<ModeMarginal>>,pub subsystem:Option<SplitMarginal>,pub equal_weight_reference:Option<u128>}
pub fn harmonic_shell_counts(w:&[u32],q:usize)->Checked<Vec<u128>>{inputs(w,q)?;counts(w,q)}
pub fn harmonic_shell(w:&[u32],q:usize,split:Option<usize>)->Checked<HarmonicShell>{
 inputs(w,q)?;if split.is_some_and(|i|i>w.len()){return Err("Invalid subsystem split")}
 let all=counts(w,(q+1).min(MAXQ))?;let omega=all[q];let neighbors=[if q>0{Some(all[q-1])}else{None},if q<MAXQ{Some(all[q+1])}else{None}];
 let mut z=HarmonicShell{weights:w.to_vec(),excitation:q,shell_count:omega,reachable:omega!=0,entropy:None,neighbors,beta_backward:None,beta_forward:None,marginals:None,subsystem:None,equal_weight_reference:None};
 if omega==0{return Ok(z)}z.entropy=Some((omega as f64).ln());z.beta_backward=neighbors[0].and_then(|a|log_ratio(omega,a));z.beta_forward=neighbors[1].and_then(|b|log_ratio(b,omega));
 let mut ms=Vec::new();for(j,&v)in w.iter().enumerate(){let others:Vec<u32>=w.iter().enumerate().filter_map(|(i,&x)|(i!=j).then_some(x)).collect();let a=counts(&others,q)?;let c:Vec<u128>=(0..=q/v as usize).map(|n|a[q-v as usize*n]).collect();let first=moment(&c,1)?;let second=moment(&c,2)?;let mean=first as f64/omega as f64;let prob=probability(&c,omega);let variance=sum(prob.iter().enumerate().map(|(n,p)|p*(n as f64-mean).powi(2)));ms.push(ModeMarginal{weight:v,counts:c,probability:prob,occupation_numerator:first,occupation_second_numerator:second,mean_occupation:mean,variance_occupation:variance,mean_excitation:v as f64*mean});}z.marginals=Some(ms);
 if let Some(i)=split{let a=counts(&w[..i],q)?;let b=counts(&w[i..],q)?;let c:Vec<u128>=(0..=q).map(|e|a[e].checked_mul(b[q-e]).ok_or("Split count overflow")).collect::<Checked<_>>()?;let numerator=moment(&c,1)?;let prob=probability(&c,omega);z.subsystem=Some(SplitMarginal{split_index:i,counts:c,probability:prob,excitation_numerator:numerator,mean_excitation:numerator as f64/omega as f64})}
 if w.iter().all(|&x|x==w[0]){z.equal_weight_reference=Some(choose((q/w[0] as usize+w.len()-1)as u128,(w.len()-1)as u128)?)}Ok(z)
}
#[derive(Clone,Debug)]
pub struct HarmonicGroup{pub weight:u32,pub modes:u32,pub mean_occupation:f64}
#[derive(Clone,Debug)]
pub struct HarmonicCanonicalSpectrum{pub weights:Vec<u32>,pub max_excitation:usize,pub kt:f64,pub groups:Vec<HarmonicGroup>,pub shell_counts:Vec<u128>,pub log_probability:Vec<f64>,pub probability:Vec<f64>,pub log_z_thermal:f64,pub zero_point_energy:f64,pub thermal_energy:f64,pub mean_energy:f64,pub thermal_free_energy:f64,pub entropy:f64,pub heat_capacity:f64,pub variance_excitation:f64,pub absolute_resolved:bool,pub raw_log_z:f64,pub raw_free_energy:f64,pub log_z:Option<f64>,pub free_energy:Option<f64>,pub raw_log_captured:f64,pub log_captured:f64,pub captured_probability:f64,pub omitted_probability:Option<f64>,pub log_omitted_upper:f64,pub omitted_upper:f64,pub normalization_error_scale:f64,pub high_temperature_heat_capacity:usize}
pub fn harmonic_canonical_spectrum(w:&[u32],q:usize,kt:f64)->Checked<HarmonicCanonicalSpectrum>{
 inputs(w,q)?;if !kt.is_finite()||kt<0.25||kt>1e6{return Err("Positive reduced thermal energy outside supported range")}
 let mut g=w.to_vec();g.sort_unstable();g.dedup();let mut groups=Vec::new();let mut th=Vec::new();for v in g{let n=w.iter().filter(|&&x|x==v).count()as u32;let z=einstein_canonical(v as f64,kt,n)?;groups.push(HarmonicGroup{weight:v,modes:n,mean_occupation:z.occupation});th.push(z.total)}
 let log_z_thermal=sum(th.iter().map(|x|x.log_z_thermal));let zero_point_energy=w.iter().sum::<u32>()as f64/2.;let thermal_energy=sum(th.iter().map(|x|x.thermal_energy));let entropy=sum(th.iter().map(|x|x.entropy));let heat_capacity=sum(th.iter().map(|x|x.heat_capacity));
 let zp=zero_point_energy/kt;let raw_log_z=log_z_thermal-zp;let raw_free_energy=zero_point_energy-kt*log_z_thermal;let absolute_resolved=raw_log_z.abs()>1e-10*(log_z_thermal+zp)&&raw_free_energy.abs()>1e-10*(zero_point_energy+kt*log_z_thermal);
 let c=counts(w,q)?;let log_probability:Vec<f64>=c.iter().enumerate().map(|(e,&n)|if n==0{f64::NEG_INFINITY}else{(n as f64).ln()-e as f64/kt-log_z_thermal}).collect();let raw_log_captured=logsum(&log_probability);let error=64.*f64::EPSILON*(1.+log_z_thermal.abs()+q as f64/kt+((q+1)as f64).ln());if raw_log_captured>error{return Err("Unresolved canonical shell normalization")}
 let log_captured=raw_log_captured.min(0.);let captured_probability=log_captured.exp();let omitted_probability=(raw_log_captured< -1000.*error).then(||-raw_log_captured.exp_m1());
 let bounds:Vec<f64>=w.iter().map(|&v|-(v as f64)*((q/(w.len()*v as usize)+1)as f64)/kt).collect();let log_omitted_upper=logsum(&bounds).min(0.);let probability=log_probability.iter().map(|x|x.exp()).collect();
 Ok(HarmonicCanonicalSpectrum{weights:w.to_vec(),max_excitation:q,kt,groups,shell_counts:c,log_probability,probability,log_z_thermal,zero_point_energy,thermal_energy,mean_energy:zero_point_energy+thermal_energy,thermal_free_energy:-kt*log_z_thermal,entropy,heat_capacity,variance_excitation:heat_capacity*kt*kt,absolute_resolved,raw_log_z,raw_free_energy,log_z:absolute_resolved.then_some(raw_log_z),free_energy:absolute_resolved.then_some(raw_free_energy),raw_log_captured,log_captured,captured_probability,omitted_probability,log_omitted_upper,omitted_upper:log_omitted_upper.exp(),normalization_error_scale:error,high_temperature_heat_capacity:w.len()})
}
