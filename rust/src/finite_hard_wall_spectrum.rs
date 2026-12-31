//! Bounded dimensionless rectangular hard-wall box, exact integer shell enumeration.
use std::collections::BTreeMap;
type Checked<T>=Result<T,&'static str>;
#[derive(Clone,Debug)]pub struct BoxGeometry{pub weights:Vec<u32>,pub caps:Vec<u32>,pub spin:u32,pub dimension:usize,pub ground_index:u32,pub first_omitted_index:u32,pub complete_through:u32}
fn check(weights:&[u32],caps:&[u32],spin:u32)->Checked<BoxGeometry>{
 if weights.is_empty()||weights.len()>3||caps.len()!=weights.len()||!(1..=64).contains(&spin)||weights.iter().any(|v|!(1..=1024).contains(v))||caps.iter().any(|v|!(1..=64).contains(v)){return Err("Invalid hard-wall box geometry")}
 let ground_index=weights.iter().sum::<u32>();let first_omitted_index=ground_index+weights.iter().zip(caps).map(|(w,m)|w*((m+1).pow(2)-1)).min().unwrap();
 Ok(BoxGeometry{weights:weights.to_vec(),caps:caps.to_vec(),spin,dimension:weights.len(),ground_index,first_omitted_index,complete_through:first_omitted_index-1})
}
pub fn hard_wall_weyl_count(weights:&[u32],spin:u32,index:f64)->Checked<f64>{
 if weights.is_empty()||weights.len()>3||!(1..=64).contains(&spin)||weights.iter().any(|v|!(1..=1024).contains(v))||!index.is_finite()||!(0. ..=1e12).contains(&index){return Err("Invalid Weyl comparator")}
 let d=weights.len();let p=weights.iter().fold(1.,|a,&b|a*b as f64);let orthant=[0.,1.,std::f64::consts::PI/4.,std::f64::consts::PI/6.][d];
 let raw=spin as f64*orthant*index.powf(d as f64/2.)/p.sqrt();
 Ok(if index>0.&&raw<f64::MIN_POSITIVE{((spin as f64*orthant).ln()+(d as f64/2.)*index.ln()-0.5*p.ln()).exp()}else{raw})
}
#[derive(Clone,Debug,PartialEq)]pub struct Shell{pub index:u32,pub degeneracy:u32,pub cumulative_count:u32,pub complete:bool}
#[derive(Clone,Debug,PartialEq)]pub struct DosBin{pub start:u32,pub end_exclusive:u32,pub count:u32,pub density:f64,pub complete:bool}
#[derive(Debug)]pub struct BoxSpectrum{pub geometry:BoxGeometry,pub bin_width:u32,pub shells:Vec<Shell>,pub histogram:Vec<DosBin>,pub total_enumerated:u32,pub complete_count:u32,pub weyl_leading_at_complete_through:f64}
pub fn hard_wall_box_spectrum(weights:&[u32],caps:&[u32],spin:u32,bin_width:u32)->Checked<BoxSpectrum>{
 let c=check(weights,caps,spin)?;if !(1..=10_000_000).contains(&bin_width){return Err("Invalid integer DOS bin width")}
 fn visit(i:usize,e:u32,c:&BoxGeometry,counts:&mut BTreeMap<u32,u32>){if i==c.dimension{*counts.entry(e).or_default()+=c.spin;return;}for n in 1..=c.caps[i]{visit(i+1,e+c.weights[i]*n*n,c,counts);}}
 let mut counts=BTreeMap::new();visit(0,0,&c,&mut counts);
 let mut cumulative=0;let mut bins=BTreeMap::new();let mut shells=vec![];let mut complete_count=0;
 for(index,degeneracy)in counts{cumulative+=degeneracy;let start=index/bin_width*bin_width;*bins.entry(start).or_insert(0)+=degeneracy;let complete=index<=c.complete_through;if complete{complete_count+=degeneracy}shells.push(Shell{index,degeneracy,cumulative_count:cumulative,complete});}
 let histogram=bins.into_iter().map(|(start,count)|DosBin{start,end_exclusive:start+bin_width,count,density:count as f64/bin_width as f64,complete:start+bin_width-1<=c.complete_through}).collect();
 let weyl=hard_wall_weyl_count(weights,spin,c.complete_through as f64)?;
 Ok(BoxSpectrum{geometry:c,bin_width,shells,histogram,total_enumerated:cumulative,complete_count,weyl_leading_at_complete_through:weyl})
}
#[derive(Debug)]pub struct CountAt{pub index:u64,pub count:u32,pub complete:bool,pub complete_through:u32,pub weyl_leading:f64}
pub fn hard_wall_count_at(weights:&[u32],caps:&[u32],spin:u32,index:u64)->Checked<CountAt>{
 if index>1_000_000_000_000{return Err("Invalid count index")}
 let s=hard_wall_box_spectrum(weights,caps,spin,1)?;let c=s.geometry;let count=s.shells.iter().take_while(|e|e.index as u64<=index).last().map(|e|e.cumulative_count).unwrap_or(0);
 Ok(CountAt{index,count,complete:index<=c.complete_through as u64,complete_through:c.complete_through,weyl_leading:hard_wall_weyl_count(weights,spin,index as f64)?})
}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c)=(0_f64,0_f64);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t;}s+c}
fn log_add(a:f64,b:f64)->f64{if a==f64::NEG_INFINITY{b}else if b==f64::NEG_INFINITY{a}else{a.max(b)+(-(a-b).abs()).exp().ln_1p()}}
fn log_sum(xs:impl IntoIterator<Item=f64>)->f64{xs.into_iter().fold(f64::NEG_INFINITY,log_add)}
fn log1p_exp(x:f64)->f64{if x>0.{x+(-x).exp().ln_1p()}else{x.exp().ln_1p()}}
#[derive(Clone,Debug)]pub struct AxisPartition{pub weight:u32,pub cap:u32,pub log_excited_weight:f64,pub log_shifted_partition:f64,pub log_mean_index_above_ground:f64,pub log_variance_energy_index:f64,pub mean_index_above_ground:f64,pub variance_energy_index:f64,pub log_tail_lower:f64,pub log_tail_upper:f64,pub log_tail_ratio_lower:f64,pub log_tail_ratio_upper:f64}
fn axis(w:u32,m:u32,tau:f64)->AxisPartition{
 let a=w as f64/tau;let q=(1..=m).map(|i|(w*(i*i-1))as f64).collect::<Vec<_>>();let logs=q.iter().map(|v|-v/tau).collect::<Vec<_>>();let log_excited=log_sum(logs.iter().copied().skip(1));let log_s=log1p_exp(log_excited);
 let mean_log=log_sum(q.iter().enumerate().skip(1).map(|(i,v)|logs[i]+v.ln()))-log_s;
 let mut variance_logs=vec![];for i in 0..q.len(){for j in i+1..q.len(){variance_logs.push(logs[i]+logs[j]+2.*(q[j]-q[i]).ln());}}
 let variance_log=log_sum(variance_logs)-2.*log_s;let first=w*((m+1).pow(2)-1);let lower=-(first as f64)/tau;let upper=lower-(-(-a*(2*m+3) as f64).exp_m1()).ln();
 AxisPartition{weight:w,cap:m,log_excited_weight:log_excited,log_shifted_partition:log_s,log_mean_index_above_ground:mean_log,log_variance_energy_index:variance_log,mean_index_above_ground:mean_log.exp(),variance_energy_index:variance_log.exp(),log_tail_lower:lower,log_tail_upper:upper,log_tail_ratio_lower:lower-log_s,log_tail_ratio_upper:upper-log_s}
}
fn product_log(axes:&[AxisPartition],key:u8)->f64{
 log_sum((1..(1<<axes.len())).map(|mask|axes.iter().enumerate().filter(|(j,_)|mask&(1<<j)!=0).map(|(_,a)|match key{0=>a.log_tail_ratio_lower,1=>a.log_tail_ratio_upper,_=>a.log_excited_weight}).sum::<f64>()))
}
#[derive(Debug)]pub struct BoxPartition{pub geometry:BoxGeometry,pub tau:f64,pub axes:Vec<AxisPartition>,pub log_excited_spatial_weight:f64,pub log_spatial_partition:f64,pub log_shifted_partition:f64,pub log_unshifted_partition:Option<f64>,pub raw_log_unshifted_partition:f64,pub log_omitted_ratio_lower:f64,pub log_omitted_ratio_upper:f64,pub log_full_shifted_lower:f64,pub log_full_shifted_upper:f64,pub log_omitted_fraction_lower:f64,pub log_omitted_fraction_upper:f64,pub omitted_fraction_lower:f64,pub omitted_fraction_upper:f64,pub mean_index_above_ground:f64,pub log_mean_index_above_ground:f64,pub variance_energy_index:f64,pub log_variance_energy_index:f64,pub heat_capacity_over_kb:f64,pub log_heat_capacity_over_kb:f64,pub continuum_log_partition:f64,pub continuum_lower_log:f64}
pub fn hard_wall_single_particle_partition(weights:&[u32],caps:&[u32],spin:u32,tau:f64)->Checked<BoxPartition>{
 let c=check(weights,caps,spin)?;if !tau.is_finite()||!(1e-6..=1e12).contains(&tau){return Err("Invalid reduced temperature tau")}
 let axes=weights.iter().zip(caps).map(|(&w,&m)|axis(w,m,tau)).collect::<Vec<_>>();let log_excited=product_log(&axes,2);let log_spatial=log1p_exp(log_excited);let shifted=(spin as f64).ln()+log_spatial;let shift=c.ground_index as f64/tau;let raw_unshifted=shifted-shift;let unshifted=if shifted==0.||raw_unshifted.abs()>1e-8*(shifted+shift){Some(raw_unshifted)}else{None};
 let lo=product_log(&axes,0);let hi=product_log(&axes,1);let full_lo=shifted+log1p_exp(lo);let full_hi=shifted+log1p_exp(hi);
 let frac_lo=-log1p_exp(-lo);let frac_hi=-log1p_exp(-hi);
 let mean=log_sum(axes.iter().map(|a|a.log_mean_index_above_ground));let var=log_sum(axes.iter().map(|a|a.log_variance_energy_index));let cv=var-2.*tau.ln();
 let integrals=weights.iter().map(|w|std::f64::consts::PI.sqrt()*0.5*(tau/(*w as f64)).sqrt()).collect::<Vec<_>>();let continuum=(spin as f64).ln()+sum(integrals.iter().map(|v|v.ln()));let continuum_lo=if integrals.iter().any(|&v|v<=1.+1e-8){f64::NEG_INFINITY}else{(spin as f64).ln()+sum(integrals.iter().map(|v|(v-1.).ln()))};
 Ok(BoxPartition{geometry:c,tau,axes,log_excited_spatial_weight:log_excited,log_spatial_partition:log_spatial,log_shifted_partition:shifted,log_unshifted_partition:unshifted,raw_log_unshifted_partition:raw_unshifted,log_omitted_ratio_lower:lo,log_omitted_ratio_upper:hi,log_full_shifted_lower:full_lo,log_full_shifted_upper:full_hi,log_omitted_fraction_lower:frac_lo,log_omitted_fraction_upper:frac_hi,omitted_fraction_lower:frac_lo.exp(),omitted_fraction_upper:frac_hi.exp(),mean_index_above_ground:mean.exp(),log_mean_index_above_ground:mean,variance_energy_index:var.exp(),log_variance_energy_index:var,heat_capacity_over_kb:cv.exp(),log_heat_capacity_over_kb:cv,continuum_log_partition:continuum,continuum_lower_log:continuum_lo})
}
