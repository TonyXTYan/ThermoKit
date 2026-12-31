//! Finite normalized PEC thermal occupations, independent per polarization.
use crate::finite_thermal_photon_modes::{finite_photon_spectrum,finite_photon_thermodynamics,PhotonSpectrum,ThermalMode};
type Checked<T>=Result<T,&'static str>;
type Matrix=[[f64;5];5];
type LogMatrix=[[Option<f64>;5];5];
fn log_add(a:f64,b:f64)->f64{if a==f64::NEG_INFINITY{return b}if b==f64::NEG_INFINITY{return a}a.max(b)+(-(a-b).abs()).exp().ln_1p()}
fn nullable(x:f64)->Option<f64>{if x==f64::NEG_INFINITY{None}else{Some(x)}}
fn features(m:&ThermalMode)->[f64;5]{[1.,m.x,m.x*m.direction_fractions[0],m.x*m.direction_fractions[1],m.x*m.direction_fractions[2]]}
#[derive(Clone,Debug)]pub struct PhotonJoint{
 pub mean:[f64;5],pub log_mean:[Option<f64>;5],pub covariance:Matrix,pub log_covariance:LogMatrix,pub correlation:LogMatrix,
 pub pressure_mean:[f64;3],pub pressure_covariance:[[f64;3];3],pub log_pressure_covariance:[[Option<f64>;3];3],
 pub number_pressure_covariance:[f64;3],pub log_number_pressure_covariance:[Option<f64>;3],
 pub log_omitted_covariance_upper:Matrix,pub omitted_covariance_upper:Matrix,pub energy_trace_residual:f64,pub variance_trace_residual:f64,pub parent_variance_residual:f64,pub volume:f64,
}
fn joint(s:&PhotonSpectrum)->Checked<PhotonJoint>{
 let base=finite_photon_thermodynamics(s.lengths,s.kt,s.count.cap)?;let ls=(s.kt/base.volume).ln();
 let mut lm=[f64::NEG_INFINITY;5];let mut lc=[[f64::NEG_INFINITY;5];5];
 for m in &s.modes{let a=features(m).map(f64::ln);for i in 0..5{lm[i]=log_add(lm[i],m.log_number+a[i]);for j in i..5{lc[i][j]=log_add(lc[i][j],m.log_number_variance+a[i]+a[j]);}}}
 for i in 0..5{for j in 0..i{lc[i][j]=lc[j][i]}}
 let mean=lm.map(f64::exp);let covariance=lc.map(|r|r.map(f64::exp));
 let correlation=std::array::from_fn(|i|std::array::from_fn(|j|if lc[i][i]==f64::NEG_INFINITY||lc[j][j]==f64::NEG_INFINITY{None}else if i==j{Some(1.)}else{Some((lc[i][j]-(lc[i][i]+lc[j][j])*0.5).min(0.).exp())}));
 let upper:[f64;5]=std::array::from_fn(|i|if i==0{base.tail.log_upper.number_variance}else{base.tail.log_upper.heat_capacity_over_kb});
 let log_omitted_covariance_upper=std::array::from_fn(|i|std::array::from_fn(|j|(upper[i]+upper[j])*0.5));
 let variance_trace_residual=covariance[1][1]-covariance[2..].iter().flat_map(|r|r[2..].iter()).sum::<f64>();
 Ok(PhotonJoint{mean,log_mean:lm.map(nullable),covariance,log_covariance:lc.map(|r|r.map(nullable)),correlation,
 pressure_mean:std::array::from_fn(|i|(lm[i+2]+ls).exp()),
 pressure_covariance:std::array::from_fn(|i|std::array::from_fn(|j|(lc[i+2][j+2]+2.*ls).exp())),
 log_pressure_covariance:std::array::from_fn(|i|std::array::from_fn(|j|nullable(lc[i+2][j+2]+2.*ls))),
 number_pressure_covariance:std::array::from_fn(|i|(lc[0][i+2]+ls).exp()),
 log_number_pressure_covariance:std::array::from_fn(|i|nullable(lc[0][i+2]+ls)),
 log_omitted_covariance_upper,omitted_covariance_upper:log_omitted_covariance_upper.map(|r|r.map(f64::exp)),
 energy_trace_residual:mean[1]-mean[2..].iter().sum::<f64>(),variance_trace_residual,parent_variance_residual:covariance[1][1]-base.heat_capacity_over_kb,volume:base.volume})
}
pub fn finite_photon_joint_fluctuations(l:[f64;3],kt:f64,cap:u32)->Checked<PhotonJoint>{joint(&finite_photon_spectrum(l,kt,cap)?)}
fn occupation(u:f64,x:f64)->Checked<u32>{let q=-(-u).ln_1p()/x;let n=q.round();if n!=0.&&(q-n).abs()<=128.*f64::EPSILON*q.max(1.){return Err("Unresolved geometric occupation threshold")}Ok(q.floor()as u32)}
#[derive(Clone,Debug)]pub struct PhotonSamples{pub expected:PhotonJoint,pub samples:Vec<[f64;5]>,pub sample_mean:[f64;5],pub sample_variance:Option<[f64;5]>,pub sample_covariance:Option<Matrix>,pub conditional_mean_standard_error:[f64;5],pub realized_pressure:Vec<[f64;3]>}
pub fn finite_photon_thermal_samples(l:[f64;3],kt:f64,cap:u32,rows:&[Vec<f64>])->Checked<PhotonSamples>{
 let s=finite_photon_spectrum(l,kt,cap)?;let g=s.count.polarized_modes as usize;
 if rows.is_empty()||rows.len()>4096||rows.len()*g>1000000||rows.iter().any(|r|r.len()!=g||r.iter().any(|u|!u.is_finite()||*u<0.||*u>=1.)){return Err("Invalid bounded dense sample batch")}
 let expected=joint(&s)?;let mut samples=Vec::new();let(mut mean,mut m2)=([0.;5],[[0.;5];5]);
 for r in rows{let(mut a,mut c)=([0_f64;5],[0_f64;5]);let mut k=0;for m in &s.modes{let mut n=0;for _ in 0..m.polarizations{n+=occupation(r[k],m.x)?;k+=1}for(i,f)in features(m).into_iter().enumerate(){let x=n as f64*f;let t=a[i]+x;c[i]+=if a[i].abs()>=x.abs(){(a[i]-t)+x}else{(x-t)+a[i]};a[i]=t}}
 let sample=std::array::from_fn(|i|a[i]+c[i]);samples.push(sample);let d:[f64;5]=std::array::from_fn(|i|sample[i]-mean[i]);let factor=(samples.len()-1)as f64/samples.len()as f64;for i in 0..5{mean[i]+=d[i]/samples.len()as f64;for j in i..5{m2[i][j]+=factor*d[i]*d[j];}}}
 for i in 0..5{for j in 0..i{m2[i][j]=m2[j][i]}}
 let sample_covariance=if rows.len()>1{Some(m2.map(|r|r.map(|x|x/(rows.len()-1)as f64)))}else{None};
 let conditional_mean_standard_error=std::array::from_fn(|i|expected.log_covariance[i][i].map_or(0.,|x|((x-(rows.len()as f64).ln())*0.5).exp()));
 let realized_pressure=samples.iter().map(|r|std::array::from_fn(|i|r[i+2]*kt/expected.volume)).collect();
 Ok(PhotonSamples{expected,samples,sample_mean:mean,sample_variance:sample_covariance.map(|m|std::array::from_fn(|i|m[i][i])),sample_covariance,conditional_mean_standard_error,realized_pressure})
}
#[cfg(test)]mod tests{use super::*;
 fn near(a:f64,b:f64){assert!((a-b).abs()<2e-12*a.abs().max(b.abs()).max(1e-300),"{a} {b}")}
 #[test]fn gram_trace(){let l=[0.7,1.3,2.];let a=finite_photon_joint_fluctuations(l,1.1,3).unwrap();let p=finite_photon_thermodynamics(l,1.1,3).unwrap();near(a.mean[0],p.number);near(a.covariance[1][1],p.heat_capacity_over_kb);near(a.covariance[1][1],a.covariance[2..].iter().flat_map(|r|r[2..].iter()).sum());assert!(a.correlation.iter().flatten().all(|x|x.unwrap()<=1.));assert!(finite_photon_joint_fluctuations(l,1.1,0).unwrap().correlation.iter().flatten().all(|x|x.is_none()));}
 #[test]fn sample_threshold(){let l=[1.;3];let s=finite_photon_spectrum(l,2.,1).unwrap();let g=s.count.polarized_modes as usize;let z=finite_photon_thermal_samples(l,2.,1,&[vec![0.;g],vec![0.9;g]]).unwrap();assert_eq!(z.samples[0][0],0.);near(z.samples[1][1],z.samples[1][2..].iter().sum());near(z.sample_mean[0],z.samples[1][0]/2.);let mut r=vec![0.;g];r[0]=-(-s.modes[0].x).exp_m1();assert!(finite_photon_thermal_samples(l,2.,1,&[r]).is_err());}
}
#[cfg(test)]mod independent{
 use super::*;
 fn parse(s:&str)->Vec<f64>{if s.is_empty(){vec![]}else{s.split(',').map(|x|x.parse::<f64>().unwrap()).collect()}}
 fn near(a:f64,b:f64){assert!((a-b).abs()<=2e-11*a.abs().max(b.abs()).max(1e-300),"{a} != {b}")}
 #[test]fn high_precision(){for row in include_str!("../../oracle/finite-photon-joint-fixtures.txt").lines(){let f:Vec<_>=row.split('|').collect();let l:[f64;3]=[parse(f[0])[0],parse(f[0])[1],parse(f[0])[2]];let t=f[1].parse().unwrap();let k=f[2].parse().unwrap();let g=finite_photon_spectrum(l,t,k).unwrap().count.polarized_modes;let mut state=f[6].parse::<u32>().unwrap();let rows:Vec<_>=(0..3).map(|_|(0..g).map(|_|{state=state.wrapping_mul(1664525).wrapping_add(1013904223);(state as f64+0.5)/4294967296.}).collect()).collect();let z=finite_photon_thermal_samples(l,t,k,&rows).unwrap();
 for(a,b)in z.expected.mean.iter().zip(parse(f[3])){near(*a,b)}for(a,b)in z.expected.covariance.iter().flatten().zip(parse(f[4])){near(*a,b)}
 for(a,b)in z.expected.log_covariance.iter().flatten().zip(parse(f[5])){if b==f64::NEG_INFINITY{assert!(a.is_none())}else{near(a.unwrap(),b)}}
 for(a,b)in z.samples.iter().flatten().zip(parse(f[7])){near(*a,b)}}}
 #[test]fn convergence(){let l=[0.7,1.3,2.];let g=finite_photon_spectrum(l,2.,1).unwrap().count.polarized_modes;let mut state=42_u32;let rows:Vec<_>=(0..4096).map(|_|(0..g).map(|_|{state=state.wrapping_mul(1664525).wrapping_add(1013904223);(state as f64+0.5)/4294967296.}).collect()).collect();let z=finite_photon_thermal_samples(l,2.,1,&rows).unwrap();for i in 0..5{assert!((z.sample_mean[i]-z.expected.mean[i]).abs()<5.*z.conditional_mean_standard_error[i]);assert!((z.sample_variance.unwrap()[i]/z.expected.covariance[i][i]-1.).abs()<0.15);for j in 0..5{assert_eq!(z.sample_covariance.unwrap()[i][j],z.sample_covariance.unwrap()[j][i]);assert!((z.sample_covariance.unwrap()[i][j]-z.expected.covariance[i][j]).abs()<0.15*(z.expected.covariance[i][i]*z.expected.covariance[j][j]).sqrt())}}}
}
