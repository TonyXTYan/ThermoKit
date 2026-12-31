//! Bounded scalar periodic harmonic lattice; exact folded-index multiplicity.
use crate::canonical_thermodynamics::{einstein_canonical,debye_capacity};
const PI:f64=std::f64::consts::PI;
type Checked<T>=Result<T,&'static str>;
fn bound(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
#[derive(Clone,Debug)]pub struct AcousticGroup{pub indices:Vec<usize>,pub multiplicity:u32,pub frequency_ratio:f64,pub spacing:f64}
fn multiplicity(a:&[usize],n:usize)->u32{let f=[1,1,2,6];let(mut ways,mut repeat,mut signs)=(f[a.len()],1,1);for(i,&j)in a.iter().enumerate(){if j!=0&&2*j!=n{signs*=2}if i>0&&j==a[i-1]{repeat+=1}else if i>0{ways/=f[repeat];repeat=1}}ways/f[repeat]*signs}
fn generate(a:&mut Vec<usize>,lo:usize,n:usize,d:usize,base:f64,sin2:&[f64],groups:&mut Vec<AcousticGroup>){
 if a.len()==d{if a.iter().all(|&j|j==0){return}let f=2.*sum(a.iter().map(|&j|sin2[j])).sqrt();groups.push(AcousticGroup{indices:a.clone(),multiplicity:multiplicity(a,n),frequency_ratio:f,spacing:base*f});return}
 for j in lo..=n/2{a.push(j);generate(a,j,n,d,base,sin2,groups);a.pop();}
}
#[derive(Clone,Debug)]pub struct AcousticSpectrum{pub dimension:usize,pub sites_per_axis:usize,pub base_spacing:f64,pub sites:u32,pub modes:u32,pub excluded_zero_modes:u32,pub groups:Vec<AcousticGroup>,pub minimum_gap:f64,pub gap_multiplicity:u32,pub maximum_gap:f64,pub scope:&'static str}
pub fn periodic_acoustic_spectrum(d:usize,n:usize,base:f64)->Checked<AcousticSpectrum>{
 if !(1..=3).contains(&d)||!(2..=64).contains(&n)||!bound(base,1e-20,1e20){return Err("Invalid bounded periodic acoustic lattice")}
 let sin2:Vec<_>=(0..=n/2).map(|j|(PI*j as f64/n as f64).sin().powi(2)).collect();let mut groups=Vec::new();generate(&mut Vec::new(),0,n,d,base,&sin2,&mut groups);
 let sites=n.pow(d as u32) as u32;let modes=sites-1;
 if groups.iter().map(|g|g.multiplicity).sum::<u32>()!=modes{return Err("Internal multiplicity invariant")}
 groups.sort_by(|a,b|a.frequency_ratio.total_cmp(&b.frequency_ratio).then(a.indices.cmp(&b.indices)));
 Ok(AcousticSpectrum{dimension:d,sites_per_axis:n,base_spacing:base,sites,modes,excluded_zero_modes:1,groups,minimum_gap:2.*base*(PI/n as f64).sin(),gap_multiplicity:(if n==2{d}else{2*d}) as u32,maximum_gap:2.*base*(d as f64).sqrt()*(PI*(n/2) as f64/n as f64).sin(),scope:"finite-periodic-scalar-harmonic"})
}
#[derive(Clone,Copy,Debug)]pub struct AcousticDebye{pub cutoff_spacing:f64,pub heat_capacity:f64,pub per_mode:f64,pub quadrature_estimate:f64,pub tail_bound:f64,pub low_temperature_reference:Option<f64>,pub high_temperature_limit:u32,pub scope:&'static str}
#[derive(Clone,Debug)]pub struct AcousticThermodynamics{pub spectrum:AcousticSpectrum,pub kt:f64,pub log_z_thermal:f64,pub thermal_energy:f64,pub zero_point_energy:f64,pub thermal_free_energy:f64,pub entropy:f64,pub heat_capacity:f64,pub mean_energy:f64,pub raw_log_z:f64,pub raw_free_energy:f64,pub log_z:Option<f64>,pub free_energy:Option<f64>,pub z:Option<f64>,pub absolute_resolved:bool,pub heat_capacity_per_mode:f64,pub high_temperature_limit:u32,pub gap_over_kt:f64,pub lowest_mode_asymptotic:Option<f64>,pub debye:Option<AcousticDebye>}
pub fn periodic_acoustic_thermodynamics(d:usize,n:usize,base:f64,kt:f64)->Checked<AcousticThermodynamics>{
 if !bound(kt,1e-20,1e20)||!bound(base/kt,1e-4,100.){return Err("Invalid bounded acoustic thermal ratio")}
 let spec=periodic_acoustic_spectrum(d,n,base)?;let m=spec.modes as f64;
 let mut rows=Vec::with_capacity(spec.groups.len());for g in &spec.groups{rows.push(einstein_canonical(g.spacing,kt,g.multiplicity)?.total)}
 let log_z_thermal=sum(rows.iter().map(|r|r.log_z_thermal));let thermal_energy=sum(rows.iter().map(|r|r.thermal_energy));let zero_point_energy=sum(rows.iter().map(|r|r.zero_point_energy));let thermal_free_energy=sum(rows.iter().map(|r|r.thermal_free_energy));let entropy=sum(rows.iter().map(|r|r.entropy));let heat_capacity=sum(rows.iter().map(|r|r.heat_capacity));
 let z0=zero_point_energy/kt;let raw_log_z=log_z_thermal-z0;let raw_free_energy=zero_point_energy+thermal_free_energy;
 let resolved=raw_log_z.abs()>1e-10*(log_z_thermal+z0)&&raw_free_energy.abs()>1e-10*(zero_point_energy-thermal_free_energy);let z=raw_log_z.exp();let x=spec.minimum_gap/kt;
 let debye=if d==3{let theta=base*(6.*PI*PI*m/spec.sites as f64).cbrt();let r=debye_capacity(theta,kt,1,2048)?;let f=m/3.;Some(AcousticDebye{cutoff_spacing:theta,heat_capacity:r.heat_capacity*f,per_mode:r.heat_capacity/3.,quadrature_estimate:r.quadrature_estimate*f,tail_bound:r.tail_bound*f,low_temperature_reference:r.low_temperature_reference.map(|x|x*f),high_temperature_limit:spec.modes,scope:"continuum-sphere-slope-and-mode-count-matched"})}else{None};
 let modes=spec.modes;let gap=spec.gap_multiplicity;
 Ok(AcousticThermodynamics{spectrum:spec,kt,log_z_thermal,thermal_energy,zero_point_energy,thermal_free_energy,entropy,heat_capacity,mean_energy:zero_point_energy+thermal_energy,raw_log_z,raw_free_energy,log_z:resolved.then_some(raw_log_z),free_energy:resolved.then_some(raw_free_energy),z:(resolved&&z.is_finite()&&z>0.).then_some(z),absolute_resolved:resolved,heat_capacity_per_mode:heat_capacity/m,high_temperature_limit:modes,gap_over_kt:x,lowest_mode_asymptotic:(x>=5.).then_some(gap as f64*x*x*(-x).exp()),debye})
}
