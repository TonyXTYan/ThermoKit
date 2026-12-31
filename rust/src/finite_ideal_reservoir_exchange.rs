//! Synthetic fixed-T finite ideal allocation with independent reversible transfers.
use crate::thermodynamic_potentials::{classical_mixture_partition,chemical_exchange,ClassicalPartition};
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn rate_ok(x:f64)->bool{x==0.||bounded(x,1e-12,1000.)}
fn log_add(a:f64,b:f64)->f64{a.max(b)+(-(a-b).abs()).exp().ln_1p()}
fn two_product(a:f64,b:f64)->[f64;2]{let p=a*b;let sa=134217729.*a;let sb=134217729.*b;let ah=sa-(sa-a);let bh=sb-(sb-b);[p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh)]}
fn expansion(xs:impl IntoIterator<Item=f64>)->f64{let mut e=Vec::<f64>::new();for x in xs{let(mut q,mut next)=(x,Vec::new());for v in e{let s=q+v;let b=s-q;let r=(q-(s-b))+(v-b);if r!=0.{next.push(r)}q=s}if q!=0.{next.push(q)}e=next}e.into_iter().sum()}
#[derive(Clone,Copy,Debug)]pub struct SpeciesInput{pub count:u32,pub initial_left_probability:f64,pub bias_over_kt:f64,pub rate:f64}
#[derive(Clone,Debug)]pub struct Allocation{pub pmf:Vec<f64>,pub log_pmf:Vec<Option<f64>>,pub mean_left:f64,pub mean_right:f64,pub variance_left:f64,pub normalization_residual:f64}
fn distribution(n:u32,p:f64,r:f64)->Allocation{let(mut pmf,mut log_pmf,mut lc)=(Vec::new(),Vec::new(),0.);for i in 0..=n{let l=if (i>0&&p==0.)||(i<n&&r==0.){f64::NEG_INFINITY}else{lc+if i==0{0.}else{i as f64*p.ln()}+if i==n{0.}else{(n-i)as f64*r.ln()}};pmf.push(l.exp());log_pmf.push((l!=f64::NEG_INFINITY).then_some(l));if i<n{lc+=((n-i)as f64/(i+1)as f64).ln()}}let normalization_residual=expansion(pmf.iter().copied())-1.;Allocation{pmf,log_pmf,mean_left:n as f64*p,mean_right:n as f64*r,variance_left:n as f64*p*r,normalization_residual}}
fn kl_term(p:f64,q:f64,d:f64)->f64{let s=d/q;if s.abs()<0.125{let mut term=s*s*0.5;let mut a=term;for j in 3..=24{term*=-s*(j-2)as f64/j as f64;a+=term}q*a}else if p==0.{q}else{p*(p/q).ln()-d}}
#[derive(Clone,Debug)]pub struct SpeciesState{
 pub count:u32,pub bias_over_kt:f64,pub rate:f64,pub log_single_combined:f64,pub equilibrium_left_probability:f64,pub equilibrium_right_probability:f64,
 pub left_probability:f64,pub right_probability:f64,pub raw_initial_left_offset:f64,pub raw_final_left_offset:f64,pub offset_resolved:bool,pub mean_transfer_left:Option<f64>,pub instantaneous_flux_left:Option<f64>,
 pub equilibrium:Allocation,pub initial:Allocation,pub final_allocation:Allocation,pub left_density:f64,pub right_density:f64,pub equilibrium_left_density:f64,pub equilibrium_right_density:f64,
 pub reduced_chemical_potential_left:Option<f64>,pub reduced_chemical_potential_right:Option<f64>,pub delta_mu:Option<f64>,pub direction:&'static str,pub affinity_status:&'static str,
 pub initial_free_energy_gap:Option<f64>,pub final_free_energy_gap:Option<f64>,pub raw_free_energy_decrease:Option<f64>,pub free_energy_decrease:Option<f64>,pub entropy_production_over_kb:Option<f64>,
 pub rate_left_to_right:f64,pub rate_right_to_left:f64,pub balance_residual:f64,
}
fn species_state(spec:SpeciesInput,l:f64,rvol:f64,kt:f64,t:f64)->Checked<SpeciesState>{
 let SpeciesInput{count:n,initial_left_probability:p0,bias_over_kt:bias,rate}=spec;
 if n>128||!bounded(bias,-16.,16.)||!rate_ok(rate)||!(p0==0.||p0==1.||bounded(p0,1e-12,1.-1e-12))||rate*t>80.{return Err("Invalid finite reservoir species domain")}
 let z=rate*t;let a=-(-z).exp_m1();let decay=(-z).exp();let r0=1.-p0;
 let log_l=l.ln();let log_r=rvol.ln()-bias;let lam=if(l-rvol).abs()<0.5*rvol{((l-rvol)/rvol).ln_1p()}else{(l/rvol).ln()}+bias;
 let e=(-lam.abs()).exp();let den=1.+e;
 let(q,qr)=if bias==0.{(l/(l+rvol),rvol/(l+rvol))}else if lam>=0.{(1./den,e/den)}else{(e/den,1./den)};
 let d0=if bias==0.{expansion(two_product(p0,l).into_iter().chain(two_product(p0,rvol)).chain([-l]))/(l+rvol)}else if lam>=0.{qr-r0}else{p0-q};
 let margin=(1e-9+4096.*f64::EPSILON*(1.+lam.abs()))*p0.max(q).min(r0.max(qr));let resolved=bias==0.||d0.abs()>margin;let dt=d0*decay;
 let unchanged=z==0.||(resolved&&d0==0.);let p=if unchanged{p0}else{p0*decay+q*a};let r=if unchanged{r0}else{r0*decay+qr*a};let nf=n as f64;
 let gap=|p,r,d|nf*kt*(kl_term(p,q,d)+kl_term(r,qr,-d));
 let g0=if n==0{Some(0.)}else{resolved.then(||gap(p0,r0,d0))};let g1=if n==0{Some(0.)}else{resolved.then(||gap(p,r,dt))};
 let raw_loss=g0.zip(g1).map(|(x,y)|x-y);
 let mut loss=if n==0||z==0.||(resolved&&d0==0.){Some(0.)}else{None};
 let(mut direction,mut delta_mu,mut affinity_status)=("unresolved",None,"unresolved");
 if n==0{direction="absent";affinity_status="absent"}else if resolved{if p==0.||r==0.{direction=if p==0.{"right-to-left"}else{"left-to-right"};affinity_status="one-sided-infinite"}else{
 let mismatch=if(dt/q).abs()<0.5&&(dt/qr).abs()<0.5{(dt/q).ln_1p()-(-dt/qr).ln_1p()}else{(p/q).ln()-(r/qr).ln()};
 if loss.is_none()&&z>0.{let step=d0*a;let v=nf*kt*(kl_term(p0,p,step)+kl_term(r0,r,-step)+step*mismatch);if !v.is_finite()||v<0.{return Err("Unresolved free-energy dissipation")}loss=Some(v)}
 delta_mu=Some(kt*mismatch);direction=chemical_exchange(kt,kt,delta_mu,Some(0.))?.direction;affinity_status="resolved";}}
 let log_single_combined=if bias==0.&&l+rvol>0.5&&l+rvol<1.5{expansion([l,rvol,-1.]).ln_1p()}else if bias==0.{(l+rvol).ln()}else{log_add(log_l,log_r)};
 Ok(SpeciesState{count:n,bias_over_kt:bias,rate,log_single_combined,equilibrium_left_probability:q,equilibrium_right_probability:qr,left_probability:p,right_probability:r,raw_initial_left_offset:d0,raw_final_left_offset:dt,offset_resolved:resolved,
 mean_transfer_left:if n==0||unchanged{Some(0.)}else{resolved.then(||-nf*d0*a)},instantaneous_flux_left:if n==0||rate==0.||(resolved&&d0==0.){Some(0.)}else{resolved.then(||-nf*rate*dt)},
 equilibrium:distribution(n,q,qr),initial:distribution(n,p0,r0),final_allocation:distribution(n,p,r),left_density:nf*p/l,right_density:nf*r/rvol,equilibrium_left_density:nf*q/l,equilibrium_right_density:nf*qr/rvol,
 reduced_chemical_potential_left:(n!=0&&p!=0.).then(||(nf*p).ln()-log_l),reduced_chemical_potential_right:(n!=0&&r!=0.).then(||(nf*r).ln()-log_r),
 delta_mu,direction,affinity_status,initial_free_energy_gap:g0,final_free_energy_gap:g1,raw_free_energy_decrease:raw_loss,free_energy_decrease:loss,entropy_production_over_kb:loss.map(|x|x/kt),
 rate_left_to_right:rate*qr,rate_right_to_left:rate*q,balance_residual:q*(rate*qr)-qr*(rate*q)})
}
#[derive(Clone,Debug)]pub struct ReservoirExchange{pub left_volume:f64,pub right_volume:f64,pub kt:f64,pub duration:f64,pub species:[SpeciesState;2],pub equilibrium_partition:ClassicalPartition,pub partition_resolved:bool,pub equilibrium_log_z:Option<f64>,pub equilibrium_free_energy:Option<f64>,pub total_free_energy_decrease:Option<f64>,pub total_entropy_production_over_kb:Option<f64>}
pub fn finite_ideal_reservoir_exchange(l:f64,r:f64,kt:f64,t:f64,species:[SpeciesInput;2])->Checked<ReservoirExchange>{
 if !bounded(l,0.001,1000.)||!bounded(r,0.001,1000.)||!bounded(kt,1e-6,1e6)||!rate_ok(t){return Err("Invalid common-temperature reservoir")}
 let a=species_state(species[0],l,r,kt,t)?;let b=species_state(species[1],l,r,kt,t)?;
 let equilibrium_partition=classical_mixture_partition(a.count,b.count,a.log_single_combined,b.log_single_combined,kt)?;
 let total_free_energy_decrease=a.free_energy_decrease.zip(b.free_energy_decrease).map(|(x,y)|x+y);let total_entropy_production_over_kb=a.entropy_production_over_kb.zip(b.entropy_production_over_kb).map(|(x,y)|x+y);
 let direct=[&a,&b].iter().all(|s|s.count==0||(s.count==1&&s.bias_over_kt==0.));
 let scale=[&a,&b].iter().map(|s|s.count as f64*(1.+l.ln().abs()+r.ln().abs()+s.bias_over_kt.abs())).sum::<f64>()+equilibrium_partition.log_fact_a+equilibrium_partition.log_fact_b;
 let equilibrium_log_z=equilibrium_partition.log_z.filter(|x|direct||x.abs()>512.*f64::EPSILON*scale);let partition_resolved=equilibrium_log_z.is_some();let equilibrium_free_energy=equilibrium_log_z.map(|x|if x==0.{0.}else{-kt*x});
 Ok(ReservoirExchange{left_volume:l,right_volume:r,kt,duration:t,species:[a,b],equilibrium_partition,partition_resolved,equilibrium_log_z,equilibrium_free_energy,total_free_energy_decrease,total_entropy_production_over_kb})
}
#[cfg(test)]mod tests{
 use super::*;
 fn s(n:u32,p:f64,b:f64,r:f64)->SpeciesInput{SpeciesInput{count:n,initial_left_probability:p,bias_over_kt:b,rate:r}}
 fn near(a:f64,b:f64){assert!((a-b).abs()<=1e-12*a.abs().max(b.abs()).max(1e-300),"{a} {b}")}
 #[test]fn conserved(){let z=finite_ideal_reservoir_exchange(1.,3.,2.,1.,[s(12,0.75,0.,1.),s(5,0.2,3_f64.ln(),2.)]).unwrap();let[a,b]=z.species;near(a.equilibrium_left_probability,0.25);near(b.equilibrium_left_probability,0.5);near(b.equilibrium_left_density,3.*b.equilibrium_right_density);assert_eq!(a.direction,"left-to-right");assert_eq!(b.direction,"right-to-left");near(a.final_allocation.mean_left+a.final_allocation.mean_right,12.);assert!(z.total_free_energy_decrease.unwrap()>0.);}
 #[test]fn guards(){let z=finite_ideal_reservoir_exchange(1.,3.,2.,1.,[s(12,0.25,0.,1.),s(0,0.2,0.,1.)]).unwrap();assert_eq!(z.total_free_energy_decrease,Some(0.));assert_eq!(z.species[0].delta_mu,Some(0.));let z=finite_ideal_reservoir_exchange(1.,3.,2.,1.,[s(12,0.25+f64::EPSILON/4.,0.,1.),s(5,0.5,3_f64.ln(),2.)]).unwrap();assert!(z.species[0].delta_mu.unwrap()>0.);assert!(!z.species[1].offset_resolved);assert!(z.species[1].delta_mu.is_none());}
}
#[cfg(test)]mod independent{
 use super::*;
 fn parse(s:&str)->Vec<f64>{s.split(',').map(|x|x.parse().unwrap()).collect()}
 fn near(a:f64,b:f64,t:f64){assert!((a-b).abs()<=t*a.abs().max(b.abs()).max(1e-300),"{a} != {b}")}
 #[test]fn high_precision(){for row in include_str!("../../oracle/finite-ideal-reservoir-fixtures.txt").lines(){let f:Vec<_>=row.split('|').collect();let c=parse(f[0]);let n=f[1].parse::<u32>().unwrap();let v=parse(f[2]);let a=&finite_ideal_reservoir_exchange(c[0],c[1],c[2],c[3],[SpeciesInput{count:n,initial_left_probability:c[4],bias_over_kt:c[5],rate:c[6]},SpeciesInput{count:0,initial_left_probability:0.,bias_over_kt:0.,rate:0.}]).unwrap().species[0];
 let got=[Some(a.equilibrium_left_probability),Some(a.equilibrium_right_probability),Some(a.left_probability),Some(a.right_probability),a.offset_resolved.then_some(a.raw_initial_left_offset),a.offset_resolved.then_some(a.raw_final_left_offset),a.mean_transfer_left,a.instantaneous_flux_left,a.delta_mu,a.initial_free_energy_gap,a.final_free_energy_gap,a.free_energy_decrease,Some(a.log_single_combined),Some(a.final_allocation.variance_left)];
 for(i,(x,y))in got.into_iter().zip(v).enumerate(){if let Some(x)=x{if i==12{assert!((x-y).abs()<=2e-12*y.abs().max(1.))}else{near(x,y,2e-7)}}}for(x,y)in a.final_allocation.pmf.iter().zip(parse(f[3])){near(*x,y,2e-10)}for(x,y)in a.equilibrium.pmf.iter().zip(parse(f[4])){near(*x,y,2e-10)}}}
 #[test]fn stationary_and_corrected(){let absent=SpeciesInput{count:0,initial_left_probability:0.,bias_over_kt:0.,rate:0.};let a=&finite_ideal_reservoir_exchange(3.,29.,1.,0.5797688663005829,[SpeciesInput{count:128,initial_left_probability:0.09375,bias_over_kt:0.,rate:1.},absent]).unwrap().species[0];assert_eq!(a.left_probability,0.09375);assert_eq!(a.right_probability,0.90625);assert_eq!(a.initial.pmf,a.final_allocation.pmf);assert_eq!(a.mean_transfer_left,Some(0.));assert_eq!(a.instantaneous_flux_left,Some(0.));
 let a=&finite_ideal_reservoir_exchange(3.,1.,1.,1.,[SpeciesInput{count:1,initial_left_probability:0.44982254494180235,bias_over_kt:-1.3,rate:1.},absent]).unwrap().species[0];assert!(!a.offset_resolved);assert!(a.free_energy_decrease.is_none());
 let a=&finite_ideal_reservoir_exchange(126.27785355377627,0.004224088624450059,0.00273110702383277,1.0062170606070664e-10,[SpeciesInput{count:50,initial_left_probability:0.999999999999,bias_over_kt:0.,rate:7.02104802792937e-5},absent]).unwrap().species[0];near(a.free_energy_decrease.unwrap(),5.590904647e-19,2e-9);}
}
#[cfg(test)]mod partition_tests{use super::*;
 #[test]fn absolute_partition(){let a=SpeciesInput{count:1,initial_left_probability:0.5,bias_over_kt:0.,rate:1.};let b=SpeciesInput{count:0,initial_left_probability:0.,bias_over_kt:2.,rate:0.};
 for l in [0.25,0.25+f64::EPSILON/4.,0.25-f64::EPSILON/8.]{let z=finite_ideal_reservoir_exchange(l,0.75,1.,1.,[a,b]).unwrap();assert!(z.partition_resolved);assert_eq!(z.equilibrium_log_z,Some((l-0.25).ln_1p()));}
 let z=finite_ideal_reservoir_exchange(0.25,1.,1.,1.,[SpeciesInput{bias_over_kt:(4_f64/3.).ln(),..a},b]).unwrap();assert!(!z.partition_resolved);assert!(z.equilibrium_free_energy.is_none());
 let z=finite_ideal_reservoir_exchange(0.5,2_f64.sqrt()-0.5,1.,1.,[SpeciesInput{count:2,..a},b]).unwrap();assert!(!z.partition_resolved);
 let z=finite_ideal_reservoir_exchange(0.25,1.,1.,1.,[SpeciesInput{count:0,..a},b]).unwrap();assert_eq!(z.equilibrium_free_energy,Some(0.));}
}
