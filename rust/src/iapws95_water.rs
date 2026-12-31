//! Complete IAPWS R6-95(2018), bounded subcritical SI reference, no ice.
use crate::ice_ih_boundaries::{ice_ih_melting_pressure,ice_ih_sublimation_pressure};
use crate::iapws95_coefficients::{I,P,G,N};
use crate::water_saturation::{water_saturation,Saturation,WATER_TRIPLE_T,WATER_CRITICAL_T,WATER_CRITICAL_DENSITY,WATER_CRITICAL_P};
pub const WATER_IAPWS95_R:f64=461.51805;
const R:f64=WATER_IAPWS95_R;const TC:f64=WATER_CRITICAL_T;const RC:f64=WATER_CRITICAL_DENSITY;const MAX_T:f64=635.;
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,l:f64,h:f64)->bool{(l..=h).contains(&x)}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn vterm(v:f64,d:f64,t:f64,dd:f64,tt:f64,dt:f64)->[f64;6]{[v,v*d,v*t,v*(d*d+dd),v*(t*t+tt),v*(d*t+dt)]}
fn sign(x:f64)->f64{if x==0.{0.}else{x.signum()}}
fn helmholtz(delta:f64,tau:f64)->([f64;6],[f64;6],f64,f64){
 let mut ideal=[delta.ln()+I[0][0]+I[1][0]*tau+I[2][0]*tau.ln(),1./delta,I[1][0]+I[2][0]/tau,-1./(delta*delta),-I[2][0]/(tau*tau),0.];
 for [n,g] in I.into_iter().skip(3){let e=(-g*tau).exp();let den= -(-g*tau).exp_m1();ideal[0]+=n*den.ln();ideal[2]+=n*g*e/den;ideal[4]-=n*g*g*e/(den*den);}
 let mut terms=Vec::with_capacity(56);
 for [n,d,t,c] in P{let x=if c==0.{0.}else{delta.powf(c)};let v=n*delta.powf(d)*tau.powf(t)*(-x).exp();terms.push(vterm(v,(d-c*x)/delta,t/tau,(-d-c*(c-1.)*x)/(delta*delta),-t/(tau*tau),0.));}
 for [n,d,t,a,b,g,e] in G{let x=delta-e;let y=tau-g;let v=n*delta.powf(d)*tau.powf(t)*(-a*x*x-b*y*y).exp();terms.push(vterm(v,d/delta-2.*a*x,t/tau-2.*b*y,-d/(delta*delta)-2.*a,-t/(tau*tau)-2.*b,0.));}
 for [n,a,b,big_b,c,d,big_a,beta] in N{
  let r=delta-1.;let s=r.abs();let u=tau-1.;let k=1./beta;let j=2.*a;
  let theta= -u+big_a*s.powf(k);let td=big_a*k*sign(r)*s.powf(k-1.);let tdd=big_a*k*(k-1.)*s.powf(k-2.);
  let cap=theta*theta+big_b*s.powf(j);let cd=2.*theta*td+big_b*j*sign(r)*s.powf(j-1.);let cdd=2.*(td*td+theta*tdd)+big_b*j*(j-1.)*s.powf(j-2.);let ct= -2.*theta;
  let v=n*delta*cap.powf(b)*(-c*r*r-d*u*u).exp();let ld=cd/cap;let lt=ct/cap;
  terms.push(vterm(v,1./delta+b*ld-2.*c*r,b*lt-2.*d*u,-1./(delta*delta)+b*(cdd/cap-ld*ld)-2.*c,b*(2./cap-lt*lt)-2.*d,b*(-2.*td/cap-ld*lt)));
 }
 let residual=std::array::from_fn(|i|sum(terms.iter().map(|v|v[i])));
 let z=sum(std::iter::once(1.).chain(terms.iter().map(|v|delta*v[1])));
 let stiffness=sum(std::iter::once(1.).chain(terms.iter().map(|v|2.*delta*v[1]+delta*delta*v[3])));
 (ideal,residual,z,stiffness)
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum WaterBranch{Liquid,Vapour}
#[derive(Clone,Copy,Debug)]pub struct AbsoluteReference{pub helmholtz_energy:Option<f64>,pub gibbs:Option<f64>,pub internal_energy:Option<f64>,pub entropy:Option<f64>,pub enthalpy:Option<f64>}
#[derive(Clone,Copy,Debug)]pub struct WaterState{
 pub t:f64,pub rho:f64,pub delta:f64,pub tau:f64,pub ideal:[f64;6],pub residual:[f64;6],pub z:f64,pub stiffness:f64,pub pressure:f64,pub helmholtz_energy:f64,pub gibbs:f64,pub internal_energy:f64,pub entropy:f64,pub enthalpy:f64,pub cv:f64,pub cp:Option<f64>,pub dpdrho:f64,pub dpdt:f64,pub absolute_reference:AbsoluteReference,pub local_mechanical_stable:bool,pub local_thermal_stable:bool,pub model:&'static str
}
fn calc(t:f64,rho:f64)->Checked<WaterState>{
 let delta=rho/RC;let tau=TC/t;let(ideal,residual,z,stiffness)=helmholtz(delta,tau);let rt=R*t;
 let phi=sum([ideal[0],residual[0]]);let pt=sum([ideal[2],residual[2]]);let ptt=sum([ideal[4],residual[4]]);
 let pressure=rho*rt*z;let helmholtz_energy=rt*phi;let gibbs=rt*(phi+z);let internal_energy=rt*tau*pt;let entropy=R*(tau*pt-phi);let enthalpy=rt*(tau*pt+z);let cv= -R*tau*tau*ptt;let dpdrho=rt*stiffness;
 let phi_scale=ideal[0].abs()+residual[0].abs();let u_scale=tau*(ideal[2].abs()+residual[2].abs());let reliable=|v:f64,scale:f64,floor:f64|(v.abs()>floor.max(1e-10*scale)).then_some(v);
 let absolute_reference=AbsoluteReference{helmholtz_energy:reliable(helmholtz_energy,rt*phi_scale,1e-5),gibbs:reliable(gibbs,rt*(phi_scale+z.abs()),1e-5),internal_energy:reliable(internal_energy,rt*u_scale,1e-5),entropy:reliable(entropy,R*(u_scale+phi_scale),1e-7),enthalpy:reliable(enthalpy,rt*(u_scale+z.abs()),1e-5)};
 let thermal=z-delta*tau*residual[5];let dpdt=rho*R*thermal;let cp=(stiffness>0.).then(||cv+R*thermal*thermal/stiffness);
 if ![pressure,helmholtz_energy,gibbs,internal_energy,entropy,enthalpy,cv,dpdrho,dpdt,cp.unwrap_or(0.)].into_iter().all(f64::is_finite){return Err("Unrepresentable IAPWS state")}
 Ok(WaterState{t,rho,delta,tau,ideal,residual,z,stiffness,pressure,helmholtz_energy,gibbs,internal_energy,entropy,enthalpy,cv,cp,dpdrho,dpdt,absolute_reference,local_mechanical_stable:dpdrho>0.,local_thermal_stable:cv>0.,model:"IAPWS-95-R6-95-2018"})
}
struct Limits{sat:Saturation,liquid:[f64;2],vapour:[f64;2]}
impl Limits{fn branch(&self,b:WaterBranch)->[f64;2]{match b{WaterBranch::Liquid=>self.liquid,WaterBranch::Vapour=>self.vapour}}}
fn limits(t:f64)->Checked<Limits>{if !bounded(t,WATER_TRIPLE_T,MAX_T){return Err("Outside bounded subcritical IAPWS-95 temperature domain")}let sat=water_saturation(t)?;Ok(Limits{sat,liquid:[sat.liquid_density*0.997,1200.],vapour:[1e-5,sat.vapour_density*1.025]})}
fn stable(s:WaterState)->bool{s.local_mechanical_stable&&s.local_thermal_stable}
fn inside(r:f64,b:[f64;2])->bool{bounded(r,b[0],b[1])}
pub fn iapws95_water_state(t:f64,rho:f64,phase:WaterBranch)->Checked<WaterState>{
 let b=limits(t)?;if !inside(rho,b.branch(phase)){return Err("Density outside bounded homogeneous branch")}let s=calc(t,rho)?;
 if s.pressure.abs()<1.||s.pressure>1e9||!stable(s){return Err("Unstable/out-of-range homogeneous branch")}Ok(s)
}
fn pressure_tolerance(p:f64)->f64{3e-5_f64.max(p.abs()*2e-11)}
#[derive(Clone,Copy,Debug)]pub struct DensityRoot{pub state:WaterState,pub branch:WaterBranch,pub bracket:[f64;2],pub pressure_residual:f64,pub iterations:usize,pub status:&'static str}
pub fn iapws95_density_at_pressure(t:f64,p:f64,phase:WaterBranch)->Checked<DensityRoot>{
 let b=limits(t)?;if !bounded(p,500.,1e8){return Err("Pressure outside bounded density-root domain")}
 density_in_bracket(t,p,phase,b.branch(phase),false)
}
fn density_in_bracket(t:f64,p:f64,phase:WaterBranch,bracket:[f64;2],allow_polish:bool)->Checked<DensityRoot>{
 let [mut lo,mut hi]=bracket;let(mut a,mut c)=(calc(t,lo)?,calc(t,hi)?);
 if a.pressure>p||c.pressure<p{return Err("Pressure not bracketed on selected branch")}
 for i in 0..=16{if !stable(calc(t,lo+(hi-lo)*i as f64/16.)?){return Err("Unsupported non-monotone selected branch")}}
 let mut iterations=0;
 while iterations<80{let mid=lo+(hi-lo)/2.;if mid==lo||mid==hi{break}let s=calc(t,mid)?;if !stable(s){return Err("Unsupported non-monotone selected branch")}
  if s.pressure<=p{lo=mid;a=s}else{hi=mid;c=s}iterations+=1;}
 let mut best=if (a.pressure-p).abs()<(c.pressure-p).abs(){a}else{c};let mut polished=false;
 if allow_polish&&(best.pressure-p).abs()>pressure_tolerance(p){
  let bits=best.rho.to_bits();let mut improved:Option<WaterState>=None;
  for k in -64_i64..=64{let rho=f64::from_bits((bits as i64+k)as u64);if !inside(rho,bracket){continue}let q=calc(t,rho)?;
   let oriented=(rho<=lo&&q.pressure<=p)||(rho>=hi&&q.pressure>=p)||(rho>=lo&&rho<=hi);
   if oriented&&stable(q)&&(q.pressure-p).abs()<=pressure_tolerance(p)&&improved.map_or(true,|old|(q.pressure-p).abs()<(old.pressure-p).abs()){improved=Some(q)}
  }if let Some(q)=improved{best=q;lo=lo.min(best.rho);hi=hi.max(best.rho);polished=true;}
 }
 if (best.pressure-p).abs()>pressure_tolerance(p){return Err("Density root residual unresolved")}
 Ok(DensityRoot{state:best,branch:phase,bracket:[lo,hi],pressure_residual:best.pressure-p,iterations,status:if polished{"resolved-polished-bracket"}else{"resolved-bracket"}})
}
/// New boundary-only fluid density extension; the inherited public fluid
/// APIs preserve their previous temperature range. Corridors are ±2% of the
/// IAPWS Ice Ih pressure correlation, not generic metastable extension.
pub fn iapws95_ice_boundary_density(t:f64,p:f64,phase:WaterBranch)->Checked<DensityRoot>{
 let liquid=phase==WaterBranch::Liquid;if !bounded(t,if liquid{266.}else{230.},WATER_TRIPLE_T){return Err("Outside bounded ice-equilibrium fluid temperature corridor")}
 let reference=if liquid{ice_ih_melting_pressure(t)?}else{ice_ih_sublimation_pressure(t)?};
 if !bounded(p,0.98*reference.pressure,1.02*reference.pressure)||p>1e8{return Err("Outside bounded ice-equilibrium fluid pressure corridor")}
 let estimate=p/(R*t);let bracket=if liquid{[990.,1100.]}else{[0.97*estimate,1.03*estimate]};
 density_in_bracket(t,p,phase,bracket,true)
}
#[derive(Clone,Copy,Debug)]pub struct Coexistence{pub t:f64,pub pressure:f64,pub liquid:WaterState,pub vapour:WaterState,pub latent_enthalpy:f64,pub latent_entropy:f64,pub delta_specific_volume:f64,pub dpdt:f64,pub pressure_residual:f64,pub gibbs_residual:f64,pub pressure_numerical_tolerance:f64,pub pressure_comparison_tolerance:f64,pub polished:bool,pub iterations:usize,pub ancillary_pressure:f64,pub model:&'static str,pub status:&'static str}
pub fn iapws95_coexistence(t:f64)->Checked<Coexistence>{coexistence_in_limits(t,limits(t)?)}
fn coexistence_in_limits(t:f64,b:Limits)->Checked<Coexistence>{
 let rt=R*t;let(mut v,mut l)=(calc(t,b.sat.vapour_density)?,calc(t,b.sat.liquid_density)?);
 let valid=|l:WaterState,v:WaterState|stable(l)&&stable(v)&&l.rho>v.rho&&v.pressure>0.&&inside(l.rho,b.liquid)&&inside(v.rho,b.vapour);
 let merit=|l:WaterState,v:WaterState|((l.pressure-v.pressure).abs()/rt/RC).max((l.gibbs-v.gibbs).abs()/rt);
 if !valid(l,v){return Err("Invalid ancillary initial branches")}let mut iterations=0;let gt=3e-7_f64.max(rt*2e-12);
 while iterations<30{let fp=(l.pressure-v.pressure)/(rt*RC);let fg=(l.gibbs-v.gibbs)/rt;
  if (l.pressure-v.pressure).abs()<=pressure_tolerance(v.pressure)*0.25&&(l.gibbs-v.gibbs).abs()<=gt{break}
  let dl=(-fp+v.delta*fg)/((l.delta-v.delta)*l.stiffness);let dv=(-fp+l.delta*fg)/((l.delta-v.delta)*v.stiffness);
  let initial=merit(l,v);let mut accepted=false;
  for k in 0..16{let scale=2_f64.powi(-k);let lrho=l.rho*(scale*dl).exp();let vrho=v.rho*(scale*dv).exp();if !inside(lrho,b.liquid)||!inside(vrho,b.vapour){continue}
   let ln=calc(t,lrho)?;let vn=calc(t,vrho)?;if valid(ln,vn)&&merit(ln,vn)<initial{l=ln;v=vn;accepted=true;break}
  }if !accepted{break}iterations+=1;
 }
 let mut polished=false;let pt=pressure_tolerance(v.pressure)*0.5;
 if (l.pressure-v.pressure).abs()>pt||(l.gibbs-v.gibbs).abs()>gt{
  let bits=l.rho.to_bits();let mut best:Option<WaterState>=None;
  for k in -64_i64..=64{
   let rho=f64::from_bits((bits as i64+k)as u64);if !inside(rho,b.liquid){continue}
   let q=calc(t,rho)?;if valid(q,v)&&(q.pressure-v.pressure).abs()<=pt&&(q.gibbs-v.gibbs).abs()<=gt&&best.map_or(true,|old|(q.pressure-v.pressure).abs()<(old.pressure-v.pressure).abs()){best=Some(q)}
  }if let Some(q)=best{l=q;polished=true;}
 }
 let pressure_residual=l.pressure-v.pressure;let gibbs_residual=l.gibbs-v.gibbs;
 if !valid(l,v)||pressure_residual.abs()>pressure_tolerance(v.pressure)*0.5||gibbs_residual.abs()>gt{return Err("Coexistence residual unresolved")}
 let latent_enthalpy=v.enthalpy-l.enthalpy;let latent_entropy=v.entropy-l.entropy;let delta_specific_volume=1./v.rho-1./l.rho;
 if !(latent_enthalpy>0.&&latent_entropy>0.&&delta_specific_volume>0.){return Err("Invalid coexistence phase differences")}
 Ok(Coexistence{t,pressure:v.pressure,liquid:l,vapour:v,latent_enthalpy,latent_entropy,delta_specific_volume,dpdt:latent_entropy/delta_specific_volume,pressure_residual,gibbs_residual,pressure_numerical_tolerance:pressure_tolerance(v.pressure)*0.5,pressure_comparison_tolerance:1e-4_f64.max(v.pressure.abs()*2e-11),polished,iterations,ancillary_pressure:b.sat.pressure,model:"IAPWS-95-R6-95-2018-coexistence",status:"resolved-equal-pressure-gibbs"})
}

/// Sourced IAPWS R6-95(2018) constants, not an evaluated critical EOS state.
#[derive(Clone,Copy,Debug)]pub struct CriticalReference{pub t:f64,pub pressure:f64,pub density:f64,pub source:&'static str,pub status:&'static str}
pub const IAPWS95_CRITICAL_REFERENCE:CriticalReference=CriticalReference{t:WATER_CRITICAL_T,pressure:WATER_CRITICAL_P,density:WATER_CRITICAL_DENSITY,source:"IAPWS R6-95(2018) critical constants",status:"reference-only-not-solved"};
fn upper_limits(t:f64)->Checked<Limits>{
 if !bounded(t,635.,646.9){return Err("Outside bounded upper-subcritical coexistence domain")}
 let sat=water_saturation(t)?;let gap=sat.liquid_density-sat.vapour_density;
 if !(gap>0.&&sat.vapour_density<RC&&sat.liquid_density>RC){return Err("Invalid separated ancillary seeds")}
 let liquid=[(RC+0.05*gap).max(sat.liquid_density-0.15*gap),sat.liquid_density+0.25*gap];
 let vapour=[sat.vapour_density-0.25*gap,(RC-0.05*gap).min(sat.vapour_density+0.15*gap)];
 if !(vapour[0]>0.&&vapour[1]<liquid[0]){return Err("Invalid separated branch corridor")}
 Ok(Limits{sat,liquid,vapour})
}
#[derive(Clone,Copy,Debug)]pub struct UpperSubcriticalCoexistence{
 pub coexistence:Coexistence,pub scope:&'static str,pub density_gap:f64,pub ancillary_density_gap:f64,pub gibbs_comparison_tolerance:f64,pub liquid_log_density_error_indicator:f64,pub vapour_log_density_error_indicator:f64,pub latent_consistency_residual:f64,pub liquid_density_band:[f64;2],pub vapour_density_band:[f64;2]
}
pub fn iapws95_upper_subcritical_coexistence(t:f64)->Checked<UpperSubcriticalCoexistence>{
 let b=upper_limits(t)?;let seed_gap=b.sat.liquid_density-b.sat.vapour_density;let liquid_density_band=b.liquid;let vapour_density_band=b.vapour;
 let z=coexistence_in_limits(t,b)?;let(l,v)=(z.liquid,z.vapour);let rt=R*t;let gap=l.rho-v.rho;let delta_gap=gap/RC;
 let gibbs_comparison_tolerance=1e-6_f64.max(rt*2e-11);
 let p_scale=z.pressure_comparison_tolerance/(rt*RC);let g_scale=gibbs_comparison_tolerance/rt;
 let liquid_log_density_error_indicator=(p_scale+v.delta*g_scale)/(delta_gap*l.stiffness);
 let vapour_log_density_error_indicator=(p_scale+l.delta*g_scale)/(delta_gap*v.stiffness);
 if !(gap>0.5*seed_gap&&l.rho>RC&&v.rho<RC&&l.stiffness>0.&&v.stiffness>0.&&liquid_log_density_error_indicator.is_finite()&&vapour_log_density_error_indicator.is_finite()&&liquid_log_density_error_indicator.max(vapour_log_density_error_indicator)<=1e-5){return Err("Upper-subcritical phase branches unresolved/ill-conditioned")}
 let latent_consistency_residual=z.latent_enthalpy-t*z.latent_entropy;
 if latent_consistency_residual.abs()>1e-4_f64.max(1e-9*z.latent_enthalpy){return Err("Upper-subcritical latent thermodynamic identity unresolved")}
 Ok(UpperSubcriticalCoexistence{coexistence:z,scope:"upper-subcritical-separated",density_gap:gap,ancillary_density_gap:seed_gap,gibbs_comparison_tolerance,liquid_log_density_error_indicator,vapour_log_density_error_indicator,latent_consistency_residual,liquid_density_band,vapour_density_band})
}
