//! Virtual normalized finite PEC thermal eigenmodes, with vacuum energy omitted.
type Checked<T>=Result<T,&'static str>;
fn dimensions(l:[f64;3],kt:f64)->Checked<()>{if !l.into_iter().all(|x|x.is_finite()&&(0.25..=4.).contains(&x))||!kt.is_finite()||!(0.02..=8.).contains(&kt){return Err("Outside normalized cavity domain")}Ok(())}
fn multiplicity(n:[u32;3])->u32{match n.into_iter().filter(|&x|x>0).count(){3=>2,2=>1,_=>0}}
#[derive(Clone,Copy,Debug)]pub struct ModeCount{pub cap:u32,pub index_triples:u32,pub polarized_modes:u32}
pub fn finite_photon_mode_count(cap:u32)->Checked<ModeCount>{if cap>64{return Err("Invalid mode cutoff")}Ok(ModeCount{cap,index_triples:cap.pow(3)+3*cap.pow(2),polarized_modes:2*cap.pow(3)+3*cap.pow(2)})}
fn logsum(x:&[f64])->f64{let m=x.iter().copied().fold(f64::NEG_INFINITY,f64::max);m+x.iter().map(|v|(v-m).exp()).sum::<f64>().ln()}
#[derive(Clone,Copy,Debug)]pub struct ThermalMode{
 pub indices:[u32;3],pub polarizations:u32,pub energy_reduced:f64,pub x:f64,pub log_occupation:f64,pub occupation:f64,pub log_number:f64,pub number:f64,pub log_partition_contribution:f64,pub log_z:f64,pub log_thermal_energy_over_kt:f64,pub thermal_energy_over_kt:f64,pub entropy_over_kb:f64,pub log_heat_capacity:f64,pub heat_capacity_over_kb:f64,pub log_number_variance:f64,pub number_variance:f64,pub direction_fractions:[f64;3],pub stress_work_over_kt:[f64;3]
}
fn eval_mode(n:[u32;3],l:[f64;3],kt:f64)->Option<ThermalMode>{
 let g=multiplicity(n);if g==0{return None}
 let y=std::array::from_fn::<f64,3,_>(|i|n[i]as f64/l[i]);let energy=y[0].hypot(y[1]).hypot(y[2]);let x=energy/kt;let den=-(-x).exp_m1();let ld=den.ln();let lg=(g as f64).ln();
 let log_occupation=-x-ld;let log_number=lg+log_occupation;let log_partition_contribution=lg+if x>37.{-x}else{(-(-(-x).exp()).ln_1p()).ln()};
 let log_thermal_energy_over_kt=log_number+x.ln();let log_heat_capacity=lg+2.*x.ln()-x-2.*ld;let log_number_variance=lg-x-2.*ld;
 let number=log_number.exp();let log_z=log_partition_contribution.exp();let thermal_energy_over_kt=log_thermal_energy_over_kt.exp();let heat_capacity_over_kb=log_heat_capacity.exp();let number_variance=log_number_variance.exp();
 let direction_fractions=y.map(|v|(v/energy).powi(2));let stress_work_over_kt=direction_fractions.map(|f|if f==0.{0.}else{(log_thermal_energy_over_kt+f.ln()).exp()});
 Some(ThermalMode{indices:n,polarizations:g,energy_reduced:energy,x,log_occupation,occupation:log_occupation.exp(),log_number,number,log_partition_contribution,log_z,log_thermal_energy_over_kt,thermal_energy_over_kt,entropy_over_kb:log_z+thermal_energy_over_kt,log_heat_capacity,heat_capacity_over_kb,log_number_variance,number_variance,direction_fractions,stress_work_over_kt})
}
pub fn finite_photon_mode(n:[u32;3],l:[f64;3],kt:f64)->Checked<Option<ThermalMode>>{dimensions(l,kt)?;if n.into_iter().any(|x|x>64){return Err("Invalid mode indices")}Ok(eval_mode(n,l,kt))}
#[derive(Clone,Debug)]pub struct PhotonSpectrum{pub lengths:[f64;3],pub kt:f64,pub count:ModeCount,pub modes:Vec<ThermalMode>}
pub fn finite_photon_spectrum(l:[f64;3],kt:f64,cap:u32)->Checked<PhotonSpectrum>{dimensions(l,kt)?;if cap>20{return Err("Invalid listed spectrum cutoff")}let count=finite_photon_mode_count(cap)?;let mut modes=Vec::new();for i in 0..=cap{for j in 0..=cap{for k in 0..=cap{if let Some(m)=eval_mode([i,j,k],l,kt){modes.push(m)}}}}Ok(PhotonSpectrum{lengths:l,kt,count,modes})}
#[derive(Clone,Copy,Debug)]pub struct TailValues{pub number:f64,pub log_z:f64,pub thermal_energy_over_kt:f64,pub entropy_over_kb:f64,pub heat_capacity_over_kb:f64,pub number_variance:f64,pub stress_work_over_kt:f64}
impl TailValues{fn map(self,f:impl Fn(f64)->f64)->Self{Self{number:f(self.number),log_z:f(self.log_z),thermal_energy_over_kt:f(self.thermal_energy_over_kt),entropy_over_kb:f(self.entropy_over_kb),heat_capacity_over_kb:f(self.heat_capacity_over_kb),number_variance:f(self.number_variance),stress_work_over_kt:f(self.stress_work_over_kt)}}}
#[derive(Clone,Copy,Debug)]pub struct PhotonTail{pub minimum_omitted_x:f64,pub log_upper:TailValues,pub upper:TailValues}
fn tail(l:[f64;3],kt:f64,cap:u32)->PhotonTail{
 let z=l.map(|v|1./(3f64.sqrt()*v*kt));let den=z.map(|x|-(-x).exp_m1());let q=z.map(|x|(-x).exp());
 let base_log=-den.into_iter().map(f64::ln).sum::<f64>();let mean=(0..3).map(|i|z[i]*q[i]/den[i]).sum::<f64>();let variance=(0..3).map(|i|z[i]*z[i]*q[i]/den[i].powi(2)).sum::<f64>();
 let m=(cap+1)as f64;let min_x=m/(l.into_iter().fold(0.,f64::max)*kt);let logden=(-(-min_x).exp_m1()).ln();let lp=z.map(|x|std::f64::consts::LN_2+base_log-m*x);
 let nlog=logsum(&lp)-logden;let ulog=logsum(&std::array::from_fn::<f64,3,_>(|i|lp[i]+0.5*3f64.ln()+(mean+m*z[i]).ln()))-logden;
 let clog=logsum(&std::array::from_fn::<f64,3,_>(|i|lp[i]+3f64.ln()+((mean+m*z[i]).powi(2)+variance).ln()))-2.*logden;
 let nvlog=logsum(&lp)-2.*logden;let slog=logsum(&[nlog,ulog]);let logs=TailValues{number:nlog,log_z:nlog,thermal_energy_over_kt:ulog,entropy_over_kb:slog,heat_capacity_over_kb:clog,number_variance:nvlog,stress_work_over_kt:ulog};
 PhotonTail{minimum_omitted_x:min_x,log_upper:logs,upper:logs.map(f64::exp)}
}
#[derive(Clone,Copy,Debug)]pub struct ContinuumComparator{pub log_z:f64,pub number:f64,pub thermal_energy_over_kt:f64,pub entropy_over_kb:f64,pub heat_capacity_over_kb:f64,pub pressure:f64}
#[derive(Clone,Copy,Debug)]pub struct PhotonThermodynamics{
 pub lengths:[f64;3],pub kt:f64,pub volume:f64,pub count:ModeCount,pub number:f64,pub log_z:f64,pub thermal_energy_over_kt:f64,pub thermal_energy:f64,pub free_energy:f64,pub entropy_over_kb:f64,pub heat_capacity_over_kb:f64,pub number_variance:f64,pub thermal_energy_variance:f64,pub stress_work_over_kt:[f64;3],pub pressure:[f64;3],pub isotropic_pressure_comparator:f64,pub trace_residual:f64,pub tail:PhotonTail,pub continuum:ContinuumComparator
}
pub fn finite_photon_thermodynamics(l:[f64;3],kt:f64,cap:u32)->Checked<PhotonThermodynamics>{
 dimensions(l,kt)?;let count=finite_photon_mode_count(cap)?;let(mut s,mut c)=([0_f64;8],[0_f64;8]);let(mut n,mut g)=(0,0);
 for i in 0..=cap{for j in 0..=cap{for k in 0..=cap{if let Some(v)=eval_mode([i,j,k],l,kt){n+=1;g+=v.polarizations;let xs=[v.number,v.log_z,v.thermal_energy_over_kt,v.heat_capacity_over_kb,v.number_variance,v.stress_work_over_kt[0],v.stress_work_over_kt[1],v.stress_work_over_kt[2]];
 for(i,x)in xs.into_iter().enumerate(){let t=s[i]+x;c[i]+=if s[i].abs()>=x.abs(){(s[i]-t)+x}else{(x-t)+s[i]};s[i]=t}
 }}}}
 if n!=count.index_triples||g!=count.polarized_modes{return Err("Mode count mismatch")}
 let [number,log_z,thermal_energy_over_kt,heat_capacity_over_kb,number_variance,sx,sy,sz]=std::array::from_fn(|i|s[i]+c[i]);let stress_work_over_kt=[sx,sy,sz];let volume=l[0]*l[1]*l[2];let thermal_energy=kt*thermal_energy_over_kt;let pressure=stress_work_over_kt.map(|v|v*kt/volume);let scaled_volume=volume*kt.powi(3);let cl=std::f64::consts::PI.powi(5)/45.*scaled_volume;let continuum=ContinuumComparator{log_z:cl,number:2.*std::f64::consts::PI*1.2020569031595943*scaled_volume,thermal_energy_over_kt:3.*cl,entropy_over_kb:4.*cl,heat_capacity_over_kb:12.*cl,pressure:kt*cl/volume};
 Ok(PhotonThermodynamics{lengths:l,kt,volume,count,number,log_z,thermal_energy_over_kt,thermal_energy,free_energy:-kt*log_z,entropy_over_kb:log_z+thermal_energy_over_kt,heat_capacity_over_kb,number_variance,thermal_energy_variance:kt*kt*heat_capacity_over_kb,stress_work_over_kt,pressure,isotropic_pressure_comparator:thermal_energy/(3.*volume),trace_residual:sx+sy+sz-thermal_energy_over_kt,tail:tail(l,kt,cap),continuum})
}
