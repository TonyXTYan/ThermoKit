//! Local fixed-density thermodynamic response using actual continuum parent.
use crate::massive_continuum_quantum_gas::{ContinuumStatistics as Stat,ContinuumGas,DensitySolution,PhysicalGasInput,ContinuumGasSI,DensitySolutionSI,continuum_quantum_gas,solve_continuum_density,continuum_quantum_gas_si,solve_continuum_density_si};
type Checked<T>=Result<T,&'static str>;
const E:f64=f64::EPSILON;const KB:f64=1.380649e-23;
fn positive(x:f64)->bool{x.is_finite()&&x>0.}
fn signed(raw:f64,err:f64)->Option<f64>{(raw.abs()>1000.*err||err==0.).then_some(raw)}
fn error(g:&ContinuumGas,i:usize,x:f64)->f64{8.*g.quadrature_difference.unwrap()[i]+g.tail_upper.unwrap()[i]+64.*E*x.abs()}
#[derive(Clone,Debug)]
pub struct FixedDensityResponse{
 pub statistics:Stat,pub dimension:u32,pub eta:f64,pub regime:&'static str,pub density_reduced:f64,pub pressure_per_particle_over_kt:f64,pub entropy_per_particle_over_kb:f64,pub number_response_reduced:Option<f64>,pub eta_estimate_uncertainty:f64,
 pub raw_helmholtz_per_particle_over_kt:f64,pub helmholtz_per_particle_over_kt:Option<f64>,pub helmholtz_error_scale:f64,pub raw_mu_temperature_derivative_over_kb:f64,pub mu_temperature_derivative_over_kb:Option<f64>,pub mu_temperature_derivative_error_scale:f64,pub eta_log_temperature_derivative:f64,pub pressure_temperature_derivative_over_density_kb:f64,pub pressure_temperature_derivative_error_scale:f64,
 pub heat_capacity_volume_per_particle_over_kb:f64,pub heat_capacity_pressure_per_particle_over_kb:Option<f64>,pub heat_capacity_ratio:Option<f64>,pub isothermal_bulk_modulus_over_density_kt:f64,pub adiabatic_bulk_modulus_over_density_kt:f64,pub isothermal_compressibility_times_density_kt:Option<f64>,pub adiabatic_compressibility_times_density_kt:f64,pub thermal_expansion_times_t:Option<f64>,pub isothermal_status:&'static str,pub constant_pressure_status:&'static str,pub pressure_ratio_error_scale:f64,pub bulk_ratio_error_scale:f64,pub free_energy_identity_residual:f64
}
fn response(g:&ContinuumGas,d:f64,eta_error:f64)->Checked<FixedDensityResponse>{
 let stat=g.statistics;let dim=g.dimension;let eta=g.eta;let s=dim as f64/2.;let p=g.pressure_reduced;let a=g.number_density_reduced;let rr=g.number_response_reduced;
 if !positive(d)||!positive(p)||!eta_error.is_finite()||eta_error<0.{return Err("Unresolved fixed-density input")}
 let mb=stat==Stat::Boltzmann;let condensed=rr.is_none();
 if mb&&eta+eta_error> -5.{return Err("Outside dilute classical response domain")}
 if rr.is_some_and(|x|!positive(x)){return Err("Invalid normal number response")}
 if !condensed&&stat==Stat::Bose&&eta_error>= -eta/2.{return Err("Bose root too near singular response")}
 let entropy=g.entropy_density_reduced/d;let v=if mb{1.}else{p/d};let r=if mb{1.}else{rr.map_or(0.,|x|d/x)};let(mut ve,mut re)=(0.,0.);
 if !condensed&&!mb{
 let response=rr.unwrap();let ae=error(g,0,a)+(a-d).abs();let pe=error(g,1,p);let er=error(g,2,response);
 let factor=if stat==Stat::Bose{1.+2./(-eta-eta_error).exp_m1()}else{1.};let growth=factor*eta_error;
 if growth>0.001{return Err("Root-conditioned response unresolved")}
 let relr=er/response+growth.exp_m1()+64.*E;let relp=pe/p+eta_error*(a+ae)/p*growth.exp()+64.*E;
 if relr>=0.001||relp>=0.001{return Err("Response uncertainty exceeds bounded domain")}
 re=r*relr/(1.-relr);ve=v*relp;
 }else if condensed{ve=64.*E*v}
 let dp_raw=(s+1.)*v-s*r;let dp_error=(s+1.)*ve+s*re+64.*E*((s+1.)*v+s*r);
 let dp=if mb{1.}else{signed(dp_raw,dp_error).filter(|x|*x>0.).ok_or("Positive fixed-density pressure derivative unresolved")?};
 let cv=s*dp;let bulk_s=(1.+1./s)*v;let cp=if condensed{None}else{Some(cv+dp*dp/r)};
 let f_raw=eta-v;let mt_raw=eta-s*r;let fe=eta_error+ve+64.*E*(eta.abs()+v);let me=eta_error+s*re+64.*E*(eta.abs()+s*r);
 let f=signed(f_raw,fe);let mt=if condensed{Some(0.)}else{signed(mt_raw,me)};
 Ok(FixedDensityResponse{statistics:stat,dimension:dim,eta,regime:g.regime,density_reduced:d,pressure_per_particle_over_kt:v,entropy_per_particle_over_kb:entropy,number_response_reduced:rr,eta_estimate_uncertainty:eta_error,
 raw_helmholtz_per_particle_over_kt:f_raw,helmholtz_per_particle_over_kt:f,helmholtz_error_scale:fe,raw_mu_temperature_derivative_over_kb:mt_raw,mu_temperature_derivative_over_kb:mt,mu_temperature_derivative_error_scale:me,eta_log_temperature_derivative:-s*r,pressure_temperature_derivative_over_density_kb:dp,pressure_temperature_derivative_error_scale:dp_error,
 heat_capacity_volume_per_particle_over_kb:cv,heat_capacity_pressure_per_particle_over_kb:cp,heat_capacity_ratio:cp.map(|x|x/cv),isothermal_bulk_modulus_over_density_kt:r,adiabatic_bulk_modulus_over_density_kt:bulk_s,isothermal_compressibility_times_density_kt:if condensed{None}else{Some(1./r)},adiabatic_compressibility_times_density_kt:1./bulk_s,thermal_expansion_times_t:if condensed{None}else{Some(dp/r)},isothermal_status:if condensed{"singular-ideal-bose"}else{"finite-normal"},constant_pressure_status:if condensed{"undefined-ideal-bose"}else{"finite-normal"},pressure_ratio_error_scale:ve,bulk_ratio_error_scale:re,free_energy_identity_residual:entropy-((s+1.)*v-eta)})
}
#[derive(Debug)]pub struct DirectResponse{pub gas:ContinuumGas,pub response:FixedDensityResponse}
pub fn continuum_fixed_density_response(stat:Stat,dim:u32,eta:f64)->Checked<DirectResponse>{let gas=continuum_quantum_gas(stat,dim,eta)?;let r=response(&gas,gas.number_density_reduced,0.)?;Ok(DirectResponse{gas,response:r})}
#[derive(Debug)]pub struct SolvedResponse{pub solution:DensitySolution,pub response:Option<FixedDensityResponse>,pub status:&'static str,pub reason:Option<&'static str>}
fn solved_response(z:&DensitySolution)->(Option<FixedDensityResponse>,&'static str,Option<&'static str>){
 if let Some(g)=&z.gas{match response(g,z.target_density_reduced,z.eta_estimate_uncertainty.unwrap_or(0.)){Ok(r)=>(Some(r),z.status,None),Err(e)=>(None,"unresolved",Some(e))}}
 else{(None,"unresolved",z.reason)}
}
pub fn solve_continuum_fixed_density_response(stat:Stat,dim:u32,density:f64)->Checked<SolvedResponse>{let solution=solve_continuum_density(stat,dim,density)?;let(r,status,reason)=solved_response(&solution);Ok(SolvedResponse{solution,response:r,status,reason})}
#[derive(Debug)]pub struct FixedDensityResponseSI{
 pub reduced:FixedDensityResponse,pub number_density:f64,pub temperature:f64,pub helmholtz_energy_per_particle:Option<f64>,pub helmholtz_energy_density:Option<f64>,pub mu_temperature_derivative:Option<f64>,pub heat_capacity_volume_density:f64,pub heat_capacity_pressure_density:Option<f64>,pub pressure_temperature_derivative:f64,pub isothermal_bulk_modulus:f64,pub adiabatic_bulk_modulus:f64,pub isothermal_compressibility:Option<f64>,pub adiabatic_compressibility:f64,pub thermal_expansion:Option<f64>,pub pressure_unit:&'static str,pub compressibility_unit:&'static str,pub heat_capacity_density_unit:&'static str
}
fn project(r:FixedDensityResponse,gas:&ContinuumGasSI,n:f64)->FixedDensityResponseSI{
 let t=gas.physical.temperature;let kt=KB*t;let nkt=n*kt;let nkb=n*KB;let dim=r.dimension as usize;
 FixedDensityResponseSI{number_density:n,temperature:t,helmholtz_energy_per_particle:r.helmholtz_per_particle_over_kt.map(|x|x*kt),helmholtz_energy_density:r.helmholtz_per_particle_over_kt.map(|x|x*nkt),mu_temperature_derivative:r.mu_temperature_derivative_over_kb.map(|x|x*KB),heat_capacity_volume_density:r.heat_capacity_volume_per_particle_over_kb*nkb,heat_capacity_pressure_density:r.heat_capacity_pressure_per_particle_over_kb.map(|x|x*nkb),pressure_temperature_derivative:r.pressure_temperature_derivative_over_density_kb*nkb,isothermal_bulk_modulus:r.isothermal_bulk_modulus_over_density_kt*nkt,adiabatic_bulk_modulus:r.adiabatic_bulk_modulus_over_density_kt*nkt,isothermal_compressibility:r.isothermal_compressibility_times_density_kt.map(|x|x/nkt),adiabatic_compressibility:r.adiabatic_compressibility_times_density_kt/nkt,thermal_expansion:r.thermal_expansion_times_t.map(|x|x/t),pressure_unit:gas.pressure_unit,compressibility_unit:["","m^1/J","m^2/J","m^3/J"][dim],heat_capacity_density_unit:["","J/(K m^1)","J/(K m^2)","J/(K m^3)"][dim],reduced:r}
}
#[derive(Debug)]pub struct DirectResponseSI{pub gas:ContinuumGasSI,pub response:FixedDensityResponseSI}
pub fn continuum_fixed_density_response_si(stat:Stat,dim:u32,eta:f64,p:PhysicalGasInput)->Checked<DirectResponseSI>{let gas=continuum_quantum_gas_si(stat,dim,eta,p)?;let r=response(&gas.gas,gas.gas.number_density_reduced,0.)?;let r=project(r,&gas,gas.number_density);Ok(DirectResponseSI{gas,response:r})}
#[derive(Debug)]pub struct SolvedResponseSI{pub solution:DensitySolutionSI,pub response:Option<FixedDensityResponseSI>,pub status:&'static str,pub reason:Option<&'static str>}
pub fn solve_continuum_fixed_density_response_si(stat:Stat,dim:u32,n:f64,p:PhysicalGasInput)->Checked<SolvedResponseSI>{let solution=solve_continuum_density_si(stat,dim,n,p)?;let(r,status,reason)=solved_response(&solution.reduced);let r=r.map(|x|project(x,solution.gas.as_ref().unwrap(),n));Ok(SolvedResponseSI{solution,response:r,status,reason})}
