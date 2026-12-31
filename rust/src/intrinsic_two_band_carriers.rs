//! Synthetic intrinsic 3D parabolic electron and valence-hole bands.
use crate::massive_continuum_quantum_gas::{continuum_quantum_gas,continuum_quantum_gas_si,continuum_energy_distribution,ContinuumGas,ContinuumStatistics as S,PhysicalGasInput};
const KB:f64=1.380649e-23;const EV:f64=1.602176634e-19;const ME:f64=9.1093837139e-31;const EPS:f64=f64::EPSILON;
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn log_ratio(a:f64,b:f64)->f64{let d=(a-b)/b;if d.abs()<0.5{d.ln_1p()}else{a.ln()-b.ln()}}
fn dyadic(x:f64)->(u64,i32){let bits=x.to_bits();let m=(bits&((1u64<<52)-1))|(1u64<<52);let e=((bits>>52)&2047) as i32-1023-52;let z=m.trailing_zeros();(m>>z,e+z as i32)}
fn gcd(mut a:u64,mut b:u64)->u64{while b!=0{let r=a%b;a=b;b=r;}a}
fn equal_prefactors(a:f64,b:f64,ga:u32,gb:u32)->bool{
 let(ma,ea)=dyadic(a);let(mb,eb)=dyadic(b);let sa=ga.trailing_zeros();let sb=gb.trailing_zeros();
 if 3*ea+2*sa as i32!=3*eb+2*sb as i32{return false}
 let ga=(ga>>sa) as u64;let gb=(gb>>sb) as u64;let mut l=[ma,ma,ma,ga,ga];let mut r=[mb,mb,mb,gb,gb];
 // Cancel exact integer factors; never form a ~171-bit product.
 for a in &mut l{for b in &mut r{let g=gcd(*a,*b);*a/=g;*b/=g;}}
 l.iter().chain(&r).all(|&x|x==1)
}
#[derive(Clone,Copy,Debug)]pub struct TwoBandConfig{pub temperature:f64,pub gap_ev:f64,pub electron_mass_ratio:f64,pub hole_mass_ratio:f64,pub electron_degeneracy:u32,pub hole_degeneracy:u32}
impl Default for TwoBandConfig{fn default()->Self{Self{temperature:300.,gap_ev:1.1,electron_mass_ratio:1.,hole_mass_ratio:1.,electron_degeneracy:2,hole_degeneracy:2}}}
#[derive(Clone,Copy,Debug)]struct Prepared{cfg:TwoBandConfig,kt:f64,kt_ev:f64,gap:f64,half:f64,nc:f64,nv:f64,symmetric:bool,lm:f64,lg:f64,log_scale_ratio:f64,wavelength:f64}
fn prep(cfg:TwoBandConfig)->Checked<Prepared>{
 let TwoBandConfig{temperature,gap_ev,electron_mass_ratio:em,hole_mass_ratio:hm,electron_degeneracy:eg,hole_degeneracy:hg}=cfg;
 if !bounded(temperature,50.,1500.)||!bounded(gap_ev,0.001,4.)||!bounded(em,0.01,10.)||!bounded(hm,0.01,10.)||!(1..=64).contains(&eg)||!(1..=64).contains(&hg){return Err("Expected bounded synthetic intrinsic band parameters")}
 let kt=KB*temperature;let kt_ev=kt/EV;let gap=gap_ev/kt_ev;let half=gap/2.;
 if !bounded(gap,0.001,120.){return Err("Reduced gap outside admitted FD bracket")}
 let base=continuum_quantum_gas_si(S::Fermi,3,0.,PhysicalGasInput{mass:ME,temperature,degeneracy:1})?;
 let nc=base.density_scale*eg as f64*em.powf(1.5);let mut nv=base.density_scale*hg as f64*hm.powf(1.5);
 let symmetric=equal_prefactors(em,hm,eg,hg);let lm=1.5*log_ratio(em,hm);let lg=log_ratio(eg as f64,hg as f64);let log_scale_ratio=if symmetric{0.}else{lm+lg};if symmetric{nv=nc}
 if !nc.is_finite()||nc<=0.||!nv.is_finite()||nv<=0.{return Err("Band density-scale representation unresolved")}
 Ok(Prepared{cfg,kt,kt_ev,gap,half,nc,nv,symmetric,lm,lg,log_scale_ratio,wavelength:base.thermal_wavelength})
}
#[derive(Clone,Debug)]struct Eval{z:f64,e:ContinuumGas,h:ContinuumGas,eta_c:f64,eta_h:f64,residual:f64,rc:f64,rh:f64,ec:f64,eh:f64,err:f64}
fn evaluate(c:Prepared,z:f64)->Checked<Eval>{
 let eta_c=z-c.half;let eta_h= -z-c.half;
 let e=continuum_quantum_gas(S::Fermi,3,eta_c)?;let h=if c.symmetric&&z==0.{e.clone()}else{continuum_quantum_gas(S::Fermi,3,eta_h)?};
 let dc=e.number_density_reduced;let dh=h.number_density_reduced;let rc=e.number_response_reduced.ok_or("Missing FD response")?/dc;let rh=h.number_response_reduced.ok_or("Missing FD response")?/dh;
 let residual=c.log_scale_ratio+log_ratio(dc,dh);let er=|g:&ContinuumGas|(8.*g.quadrature_difference.unwrap()[0]+g.tail_upper.unwrap()[0])/g.number_density_reduced+64.*EPS;
 let ec=er(&e);let eh=er(&h);let err=ec+eh+128.*EPS*(1.+c.lm.abs()+c.lg.abs()+eta_c.abs()+eta_h.abs());
 if ![residual,rc,rh,err].into_iter().all(f64::is_finite)||rc<=0.||rh<=0.{return Err("Neutrality response unresolved")}
 Ok(Eval{z,e,h,eta_c,eta_h,residual,rc,rh,ec,eh,err})
}
struct Solved{a:Eval,bracket:[f64;2],iterations:usize,error:f64}
fn solve(c:Prepared)->Checked<Solved>{
 if c.symmetric{return Ok(Solved{a:evaluate(c,0.)?,bracket:[0.,0.],iterations:0,error:0.})}
 let(mut lo,mut hi)=(-(79.-c.half),79.-c.half);let(mut a,mut b)=(evaluate(c,lo)?,evaluate(c,hi)?);let mut iterations=0;
 if !(a.residual< -a.err&&b.residual>b.err){return Err("Intrinsic neutrality root not robustly bracketed")}
 for i in 0..80{iterations=i;let m=lo+(hi-lo)/2.;if m==lo||m==hi{break}let q=evaluate(c,m)?;let residual=q.residual;if residual<0.{lo=m;a=q}else{hi=m;b=q}if hi-lo<1e-13&&residual.abs()<1e-12{break}}
 let z=if a.residual.abs()<b.residual.abs(){a}else{b};let error=(z.residual.abs()+z.err)/(z.rc+z.rh)+(hi-lo);
 if !(z.residual.abs()<=2e-12&&error.is_finite()&&error<=1e-7){return Err("Intrinsic neutrality numerical residual unresolved")}
 Ok(Solved{a:z,bracket:[lo,hi],iterations,error})
}
#[derive(Clone,Copy,Debug)]pub struct MbBandReference{pub raw_midgap_offset_over_kt:f64,pub midgap_offset_over_kt:Option<f64>,pub offset_error_indicator:f64,pub carrier_density:f64,pub dilute_reference_applicable:bool,pub scope:&'static str}
#[derive(Clone,Debug)]pub struct IntrinsicTwoBandCarriers{pub config:TwoBandConfig,pub scope:&'static str,pub gap_over_kt:f64,pub kt_ev:f64,pub reference_thermal_wavelength:f64,pub conduction_band_edge_ev:f64,pub valence_band_edge_ev:f64,pub electron_density_scale:f64,pub hole_density_scale:f64,pub electron_eta:f64,pub hole_eta:f64,pub raw_midgap_offset_over_kt:f64,pub midgap_offset_over_kt:Option<f64>,pub raw_chemical_potential_ev:f64,pub chemical_potential_ev:Option<f64>,pub offset_estimate_uncertainty:f64,pub root_bracket:[f64;2],pub iterations:usize,pub exact_prefactor_symmetry:bool,pub status:&'static str,pub electron_density:f64,pub hole_density:f64,pub intrinsic_density:f64,pub intrinsic_density_error_indicator:f64,pub raw_net_carrier_density:f64,pub net_carrier_density:Option<f64>,pub raw_log_density_ratio:f64,pub relative_neutrality_residual:f64,pub neutrality_log_slope:f64,pub electron_formal_pressure:f64,pub hole_formal_pressure:f64,pub electron_gas:ContinuumGas,pub hole_gas:ContinuumGas,pub mb_reference:MbBandReference}
pub fn intrinsic_two_band_carriers(cfg:TwoBandConfig)->Checked<IntrinsicTwoBandCarriers>{
 let c=prep(cfg)?;let r=solve(c)?;let v=r.a;let z=v.z;let n=c.nc*v.e.number_density_reduced;let p=c.nv*v.h.number_density_reduced;let pc=c.nc*c.kt*v.e.pressure_reduced;let ph=c.nv*c.kt*v.h.pressure_reduced;
 if ![n,p,pc,ph].into_iter().all(|x|x.is_finite()&&x>0.){return Err("Carrier density or formal pressure unresolved")}
 let intrinsic_density=(n+p)/2.;let ie=(n*(v.ec+v.rc*r.error)+p*(v.eh+v.rh*r.error))/2.;let resolved=c.symmetric||z.abs()>10.*r.error;
 let mb_offset=if c.symmetric{0.}else{-c.log_scale_ratio/2.};let mb_density=(c.nc*c.nv).sqrt()*(-c.half).exp();let mb_indicator=64.*EPS*(1.+c.lm.abs()+c.lg.abs());
 if !(mb_density.is_finite()&&mb_density>0.&&ie.is_finite()){return Err("Carrier projection unresolved")}
 Ok(IntrinsicTwoBandCarriers{config:c.cfg,scope:"synthetic-intrinsic-two-parabolic-3d-bands",gap_over_kt:c.gap,kt_ev:c.kt_ev,reference_thermal_wavelength:c.wavelength,conduction_band_edge_ev:cfg.gap_ev/2.,valence_band_edge_ev:-cfg.gap_ev/2.,electron_density_scale:c.nc,hole_density_scale:c.nv,electron_eta:v.eta_c,hole_eta:v.eta_h,raw_midgap_offset_over_kt:z,midgap_offset_over_kt:resolved.then_some(z),raw_chemical_potential_ev:z*c.kt_ev,chemical_potential_ev:resolved.then_some(z*c.kt_ev),offset_estimate_uncertainty:r.error,root_bracket:r.bracket,iterations:r.iterations,exact_prefactor_symmetry:c.symmetric,status:if c.symmetric{"exact-symmetry"}else if resolved{"resolved-intrinsic-neutrality"}else{"density-resolved-offset-unresolved"},electron_density:n,hole_density:p,intrinsic_density,intrinsic_density_error_indicator:ie,raw_net_carrier_density:n-p,net_carrier_density:c.symmetric.then_some(0.),raw_log_density_ratio:v.residual,relative_neutrality_residual:v.residual.exp_m1(),neutrality_log_slope:v.rc+v.rh,electron_formal_pressure:pc,hole_formal_pressure:ph,mb_reference:MbBandReference{raw_midgap_offset_over_kt:mb_offset,midgap_offset_over_kt:(c.symmetric||mb_offset.abs()>10.*mb_indicator).then_some(mb_offset),offset_error_indicator:if c.symmetric{0.}else{mb_indicator},carrier_density:mb_density,dilute_reference_applicable:v.eta_c<= -5.&&v.eta_h<= -5.,scope:"nondegenerate-MB-comparator-only"},electron_gas:v.e,hole_gas:v.h})
}
#[derive(Clone,Copy,Debug)]pub struct IntrinsicBandOccupation{pub kinetic_energy_over_kt:f64,pub source_root_status:&'static str,pub offset_estimate_uncertainty:f64,pub conduction_energy_ev:f64,pub valence_energy_ev:f64,pub conduction_occupation:f64,pub hole_occupation:f64,pub valence_electron_occupation_display:f64,pub electron_dos_per_ev:f64,pub hole_dos_per_ev:f64,pub electron_distribution_per_ev:f64,pub hole_distribution_per_ev:f64,pub scope:&'static str}
pub fn intrinsic_band_occupation(cfg:TwoBandConfig,energy:f64)->Checked<IntrinsicBandOccupation>{
 if !bounded(energy,0.,200.){return Err("Expected bounded band kinetic energy")}
 let z=intrinsic_two_band_carriers(cfg)?;let c=continuum_energy_distribution(S::Fermi,3,z.electron_eta,energy)?;let h=continuum_energy_distribution(S::Fermi,3,z.hole_eta,energy)?;
 if !(c.occupation>0.&&h.occupation>0.&&[c.density_of_states_reduced,h.density_of_states_reduced,c.number_distribution_reduced,h.number_distribution_reduced].into_iter().all(f64::is_finite)){return Err("Band occupation/DOS representation unresolved")}
 Ok(IntrinsicBandOccupation{kinetic_energy_over_kt:energy,source_root_status:z.status,offset_estimate_uncertainty:z.offset_estimate_uncertainty,conduction_energy_ev:z.conduction_band_edge_ev+energy*z.kt_ev,valence_energy_ev:z.valence_band_edge_ev-energy*z.kt_ev,conduction_occupation:c.occupation,hole_occupation:h.occupation,valence_electron_occupation_display:1.-h.occupation,electron_dos_per_ev:z.electron_density_scale*c.density_of_states_reduced/z.kt_ev,hole_dos_per_ev:z.hole_density_scale*h.density_of_states_reduced/z.kt_ev,electron_distribution_per_ev:z.electron_density_scale*c.number_distribution_reduced/z.kt_ev,hole_distribution_per_ev:z.hole_density_scale*h.number_distribution_reduced/z.kt_ev,scope:"valence-hole-tail-separate-from-rounded-filled-display"})
}
