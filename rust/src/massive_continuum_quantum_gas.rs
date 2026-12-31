//! Bounded ideal nonrelativistic homogeneous massive continuum d=1,2,3.
type Checked<T>=Result<T,&'static str>;
const GX:[f64;4]=[0.1834346424956498,0.525532409916329,0.7966664774136267,0.9602898564975363];
const GW:[f64;4]=[0.362683783378362,0.3137066458778873,0.2223810344533745,0.1012285362903763];
const MIN_GAP:f64=1e-16;const DC:f64=2.6123753486854883433;const PC:f64=1.3414872572509171798;
const KB:f64=1.380649e-23;const H:f64=6.62607015e-34;const C:f64=299792458.;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum ContinuumStatistics{Bose,Fermi,Boltzmann}
#[derive(Clone,Debug)]pub struct ContinuumGas{pub statistics:ContinuumStatistics,pub dimension:u32,pub eta:f64,pub regime:&'static str,pub number_density_reduced:f64,pub thermal_density_reduced:f64,pub condensed_density_reduced:f64,pub condensed_fraction:f64,pub critical_density_reduced:Option<f64>,pub pressure_reduced:f64,pub energy_density_reduced:f64,pub entropy_density_reduced:f64,pub number_response_reduced:Option<f64>,pub entropy_identity_residual:f64,pub quadrature_difference:Option<[f64;4]>,pub tail_upper:Option<[f64;4]>,pub panels:usize,pub cutoff:Option<f64>,pub dilute_classical:bool}
fn gamma(d:u32)->f64{[0.,std::f64::consts::PI.sqrt(),1.,std::f64::consts::PI.sqrt()/2.][d as usize]}
fn bounded(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn valid(d:u32)->bool{(1..=3).contains(&d)}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c)=(0_f64,0_f64);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t;}s+c}
fn occupations(stat:ContinuumStatistics,y:f64)->[f64;3]{
 match stat{
 ContinuumStatistics::Fermi=>{let t=(-y.abs()).exp();let p=if y>=0.{t/(1.+t)}else{1./(1.+t)};[p,t/(1.+t).powi(2),t.ln_1p()+y.abs()*t/(1.+t)]},
 ContinuumStatistics::Bose=>{let t=(-y).exp();let den=-(-y).exp_m1();let p=t/den;[p,p/den,(if y<0.5{-den.ln()}else{-(-t).ln_1p()})+y*p]},
 ContinuumStatistics::Boltzmann=>{let p=(-y).exp();[p,p,(1.+y)*p]}
 }
}
fn grid(stat:ContinuumStatistics,eta:f64,cutoff:f64)->Vec<f64>{
 let top=cutoff.sqrt();let mut b=vec![0.,top];let mut u=0.5;while u<top{b.push(u);u+=0.5;}
 if stat==ContinuumStatistics::Bose&&-eta<1.{u=(-eta).sqrt();while u<1.{b.push(u);u*=2.;}b.push(1.);}
 if stat==ContinuumStatistics::Fermi&&eta>0.{for dx in [-16.,-8.,-4.,-2.,-1.,0.,1.,2.,4.,8.,16.]{let x=eta+dx;if x>0.&&x<cutoff{b.push(x.sqrt());}}}
 b.sort_by(|a,b|a.total_cmp(b));b.dedup();b
}
fn integrate(stat:ContinuumStatistics,d:u32,eta:f64,g:&[f64],n:usize)->[f64;4]{
 let norm=2./gamma(d);let s=d as f64/2.;let mut acc:[Vec<f64>;4]=std::array::from_fn(|_|vec![]);
 for i in 0..g.len()-1{let h=(g[i+1]-g[i])/(2*n)as f64;for k in 0..n{for j in 0..GX.len(){for sign in [-1.,1.]{let t=g[i]+((2*k+1)as f64+sign*GX[j])*h;let x=t*t;let [p,r,e]=occupations(stat,x-eta);let w=GW[j]*h*norm*t.powi(d as i32-1);acc[0].push(w*p);acc[1].push(w*p*x/s);acc[2].push(w*r);acc[3].push(w*e);}}}}
 acc.map(sum)
}
fn poly_tail(k:u32,x:f64)->f64{let mut q=1.;for j in 1..=k{q=x.powi(j as i32)+j as f64*q;}q}
fn tail(stat:ContinuumStatistics,d:u32,eta:f64,x:f64)->[f64;4]{
 let s=d as f64/2.;let base=(eta-x).exp()/gamma(d);let den=if stat==ContinuumStatistics::Bose{- (eta-x).exp_m1()}else{1.};let k=(s-1.).ceil()as u32;let p=poly_tail(k,x);let q=poly_tail(s.ceil()as u32,x);
 [base*p/den,base*q/(s*den),base*p/(den*den),base*((1.+eta.abs())*p+poly_tail(k+1,x))/den]
}
fn result(statistics:ContinuumStatistics,dimension:u32,eta:f64,values:[f64;4],errs:[f64;4],tails:[f64;4],panels:usize,cutoff:Option<f64>)->ContinuumGas{
 let [number,pressure,response,entropy]=values;let s=dimension as f64/2.;
 ContinuumGas{statistics,dimension,eta,regime:"normal",number_density_reduced:number,thermal_density_reduced:number,condensed_density_reduced:0.,condensed_fraction:0.,critical_density_reduced:if statistics==ContinuumStatistics::Bose&&dimension==3{Some(DC)}else{None},pressure_reduced:pressure,energy_density_reduced:s*pressure,entropy_density_reduced:entropy,number_response_reduced:Some(response),entropy_identity_residual:entropy-((s+1.)*pressure-eta*number),quadrature_difference:Some(errs),tail_upper:Some(tails),panels,cutoff,dilute_classical:statistics==ContinuumStatistics::Boltzmann&&eta<=-5.}
}
pub fn continuum_quantum_gas(stat:ContinuumStatistics,d:u32,eta:f64)->Checked<ContinuumGas>{
 if !valid(d)||!bounded(eta,-80.,80.)||stat==ContinuumStatistics::Bose&&eta> -MIN_GAP{return Err("Invalid bounded normal continuum gas")}
 if stat==ContinuumStatistics::Boltzmann{let z=eta.exp();let s=d as f64/2.;return Ok(result(stat,d,eta,[z,z,z,(s+1.-eta)*z],[0.;4],[0.;4],0,None))}
 let x=64_f64.max(eta+64.);let g=grid(stat,eta,x);let tails=tail(stat,d,eta,x);let mut a=integrate(stat,d,eta,&g,1);
 for n in [2,4,8]{let b=integrate(stat,d,eta,&g,n);let errs=std::array::from_fn(|i|(b[i]-a[i]).abs());if b.iter().enumerate().all(|(i,&v)|v>0.&&v.is_finite()&&errs[i]<=2e-11*v&&tails[i]<=2e-11*v){return Ok(result(stat,d,eta,b,errs,tails,n*(g.len()-1),Some(x)))}a=b;}
 Err("Continuum quadrature unresolved in admitted interval")
}
pub fn continuum_bose_critical_reference()->ContinuumGas{ContinuumGas{statistics:ContinuumStatistics::Bose,dimension:3,eta:0.,regime:"critical-reference",number_density_reduced:DC,thermal_density_reduced:DC,condensed_density_reduced:0.,condensed_fraction:0.,critical_density_reduced:Some(DC),pressure_reduced:PC,energy_density_reduced:1.5*PC,entropy_density_reduced:2.5*PC,number_response_reduced:None,entropy_identity_residual:0.,quadrature_difference:None,tail_upper:None,panels:0,cutoff:None,dilute_classical:false}}
#[derive(Debug)]pub struct DensitySolution{pub statistics:ContinuumStatistics,pub dimension:u32,pub target_density_reduced:f64,pub status:&'static str,pub reason:Option<&'static str>,pub eta:Option<f64>,pub authoritative_eta:Option<f64>,pub eta_estimate_uncertainty:Option<f64>,pub gas:Option<ContinuumGas>,pub bracket:Option<[f64;2]>,pub density_residual:Option<f64>}
fn unresolved(statistics:ContinuumStatistics,dimension:u32,target:f64,why:&'static str)->DensitySolution{DensitySolution{statistics,dimension,target_density_reduced:target,status:"unresolved",reason:Some(why),eta:None,authoritative_eta:None,eta_estimate_uncertainty:None,gas:None,bracket:None,density_residual:None}}
fn solved(statistics:ContinuumStatistics,dimension:u32,target:f64,status:&'static str,gas:ContinuumGas,bracket:[f64;2])->DensitySolution{
 let residual=gas.number_density_reduced-target;
 let uncertainty=gas.number_response_reduced.map(|r|(residual.abs()+8.*gas.quadrature_difference.unwrap()[0]+gas.tail_upper.unwrap()[0]+64.*f64::EPSILON*gas.number_density_reduced)/r+(bracket[1]-bracket[0]).abs());
 let authoritative_eta=if statistics==ContinuumStatistics::Boltzmann||uncertainty.map(|e|gas.eta.abs()>e).unwrap_or(true){Some(gas.eta)}else{None};
 DensitySolution{statistics,dimension,target_density_reduced:target,status,reason:None,eta:Some(gas.eta),authoritative_eta,eta_estimate_uncertainty:uncertainty,density_residual:Some(residual),gas:Some(gas),bracket:Some(bracket)}
}
pub fn solve_continuum_density(stat:ContinuumStatistics,d:u32,target:f64)->Checked<DensitySolution>{
 if !valid(d)||!bounded(target,1e-36,1e36){return Err("Invalid continuum density target")}
 if stat==ContinuumStatistics::Boltzmann{let eta=target.ln();if !bounded(eta,-80.,80.){return Ok(unresolved(stat,d,target,"outside-normal-eta-range"))}let gas=continuum_quantum_gas(stat,d,eta)?;return Ok(solved(stat,d,target,"resolved-normal",gas,[eta,eta]))}
 if stat==ContinuumStatistics::Bose&&d==3{
  if target==DC{return Ok(solved(stat,d,target,"critical-reference",continuum_bose_critical_reference(),[0.,0.]))}
  if target>DC{if target-DC<=1e-9*DC{return Ok(unresolved(stat,d,target,"critical-density-cancellation"))}let mut gas=continuum_bose_critical_reference();gas.regime="condensed-thermodynamic-limit";gas.number_density_reduced=target;gas.condensed_density_reduced=target-DC;gas.condensed_fraction=(target-DC)/target;return Ok(solved(stat,d,target,"condensed-thermodynamic-limit",gas,[0.,0.]))}
 }
 let(mut left,mut right)=if stat==ContinuumStatistics::Bose{(-79.,-MIN_GAP.ln())}else{(-80.,80.)};
 let eval=|v:f64|continuum_quantum_gas(stat,d,if stat==ContinuumStatistics::Bose{(if v<=0.{v-1.}else{-(-v).exp()}).max(-80.).min(-MIN_GAP)}else{v});
 let(mut a,mut b)=(continuum_quantum_gas(stat,d,-80.)?,continuum_quantum_gas(stat,d,if stat==ContinuumStatistics::Bose{-MIN_GAP}else{80.})?);if target<a.number_density_reduced||target>b.number_density_reduced{return Ok(unresolved(stat,d,target,"outside-normal-density-range"))}
 if target==a.number_density_reduced{return Ok(solved(stat,d,target,"resolved-normal",a.clone(),[a.eta,a.eta]))}if target==b.number_density_reduced{return Ok(solved(stat,d,target,"resolved-normal",b.clone(),[b.eta,b.eta]))}
 for _ in 0..96{let mid=left+(right-left)/2.;let gas=eval(mid)?;let q=gas.number_density_reduced;let eta=gas.eta;
 if q<target{left=mid;a=gas.clone();}else{right=mid;b=gas.clone();}
 if (q-target).abs()<=2e-14*target&&right-left<=1e-10*1_f64.max(mid.abs()){return Ok(solved(stat,d,target,"resolved-normal",gas,[a.eta,b.eta]))}
 if left==right||!eta.is_finite(){break;}
 }
 Ok(unresolved(stat,d,target,"density-root-unresolved"))
}
#[derive(Debug)]pub struct EnergyDistribution{pub energy_reduced:f64,pub density_of_states_reduced:f64,pub occupation:f64,pub number_distribution_reduced:f64,pub density_response_reduced:f64,pub singular_endpoint:bool}
pub fn continuum_energy_distribution(stat:ContinuumStatistics,d:u32,eta:f64,x:f64)->Checked<EnergyDistribution>{
 if !valid(d)||!bounded(eta,-80.,80.)||stat==ContinuumStatistics::Bose&&eta> -MIN_GAP||!bounded(x,0.,200.){return Err("Invalid continuum occupation sample")}
 let [p,r,_]=occupations(stat,x-eta);let dos=if x==0.&&d==1{f64::INFINITY}else{x.powf(d as f64/2.-1.)/gamma(d)};Ok(EnergyDistribution{energy_reduced:x,density_of_states_reduced:dos,occupation:p,number_distribution_reduced:dos*p,density_response_reduced:dos*r,singular_endpoint:!dos.is_finite()})
}
#[derive(Clone,Copy,Debug)]pub struct PhysicalGasInput{pub mass:f64,pub temperature:f64,pub degeneracy:u32}
fn physical_scale(d:u32,p:PhysicalGasInput)->Checked<(f64,f64,f64)>{
 if !valid(d)||!bounded(p.mass,1e-35,1e-20)||!bounded(p.temperature,1e-9,1e9)||!(1..=1024).contains(&p.degeneracy){return Err("Invalid SI continuum input")}
 let kt=KB*p.temperature;if 64.*kt/(p.mass*C*C)>0.01{return Err("Outside bounded nonrelativistic scale")}let wavelength=H/(2.*std::f64::consts::PI*p.mass*kt).sqrt();Ok((kt,wavelength,p.degeneracy as f64/wavelength.powi(d as i32)))
}
#[derive(Debug)]pub struct ContinuumGasSI{pub gas:ContinuumGas,pub physical:PhysicalGasInput,pub thermal_wavelength:f64,pub density_scale:f64,pub chemical_potential:Option<f64>,pub raw_chemical_potential:f64,pub number_density:f64,pub thermal_density:f64,pub condensed_density:f64,pub pressure:f64,pub energy_density:f64,pub entropy_density:f64,pub number_response:Option<f64>,pub density_unit:&'static str,pub pressure_unit:&'static str}
fn project(gas:ContinuumGas,p:PhysicalGasInput)->Checked<ContinuumGasSI>{
 let d=gas.dimension;let eta=gas.eta;let(kt,w,f)=physical_scale(d,p)?;if (eta.max(0.)+64.)*kt/(p.mass*C*C)>0.01{return Err("Outside bounded nonrelativistic scale")}
 Ok(ContinuumGasSI{thermal_wavelength:w,density_scale:f,chemical_potential:Some(eta*kt),raw_chemical_potential:eta*kt,number_density:f*gas.number_density_reduced,thermal_density:f*gas.thermal_density_reduced,condensed_density:f*gas.condensed_density_reduced,pressure:f*kt*gas.pressure_reduced,energy_density:f*kt*gas.energy_density_reduced,entropy_density:f*KB*gas.entropy_density_reduced,number_response:gas.number_response_reduced.map(|v|f*v/kt),density_unit:["","m^(-1)","m^(-2)","m^(-3)"][d as usize],pressure_unit:["","J/m^1","J/m^2","Pa"][d as usize],gas,physical:p})
}
pub fn continuum_quantum_gas_si(stat:ContinuumStatistics,d:u32,eta:f64,p:PhysicalGasInput)->Checked<ContinuumGasSI>{project(continuum_quantum_gas(stat,d,eta)?,p)}
#[derive(Debug)]pub struct DensitySolutionSI{pub reduced:DensitySolution,pub number_density_requested:f64,pub authoritative_chemical_potential:Option<f64>,pub chemical_potential_estimate_uncertainty:Option<f64>,pub gas:Option<ContinuumGasSI>}
pub fn solve_continuum_density_si(stat:ContinuumStatistics,d:u32,number_density:f64,p:PhysicalGasInput)->Checked<DensitySolutionSI>{
 if !bounded(number_density,1e-100,1e100){return Err("Invalid SI number density")}
 let(kt,_,f)=physical_scale(d,p)?;let reduced=solve_continuum_density(stat,d,number_density/f)?;let mut gas=reduced.gas.clone().map(|g|project(g,p)).transpose()?;if let Some(ref mut g)=gas{if reduced.authoritative_eta.is_none(){g.chemical_potential=None;}}let authoritative_chemical_potential=reduced.authoritative_eta.map(|v|v*kt);let chemical_potential_estimate_uncertainty=reduced.eta_estimate_uncertainty.map(|v|v*kt);Ok(DensitySolutionSI{reduced,number_density_requested:number_density,authoritative_chemical_potential,chemical_potential_estimate_uncertainty,gas})
}

#[derive(Debug)]pub struct EnergyDistributionSI{pub reduced:EnergyDistribution,pub energy:f64,pub thermal_wavelength:f64,pub density_of_states:f64,pub number_distribution:f64,pub distribution_unit:&'static str}
pub fn continuum_energy_distribution_si(stat:ContinuumStatistics,d:u32,eta:f64,energy:f64,p:PhysicalGasInput)->Checked<EnergyDistributionSI>{
 let(kt,w,f)=physical_scale(d,p)?;if !bounded(energy,0.,200.*kt)||(eta.max(0.)+64_f64.max(energy/kt))*kt/(p.mass*C*C)>0.01{return Err("Outside bounded SI energy domain")}
 let reduced=continuum_energy_distribution(stat,d,eta,energy/kt)?;Ok(EnergyDistributionSI{energy,thermal_wavelength:w,density_of_states:f/kt*reduced.density_of_states_reduced,number_distribution:f/kt*reduced.number_distribution_reduced,distribution_unit:["","m^(-1) J^(-1)","m^(-2) J^(-1)","m^(-3) J^(-1)"][d as usize],reduced})
}
