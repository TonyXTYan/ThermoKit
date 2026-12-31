//! Two-phase mass fractions using actual bounded parent IAPWS coexistence.
use crate::{iapws95_water::{iapws95_coexistence,iapws95_upper_subcritical_coexistence,WaterState,WATER_IAPWS95_R},ice_ih::{ice_ih_gibbs_coexistence,IceState},ice_ih_boundaries::IceBoundaryKind};
type Checked<T>=Result<T,&'static str>;const EPS:f64=f64::EPSILON;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum QualityKind{Vaporization,Melting,Sublimation}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum QualityCoordinate{Fraction,SpecificVolume,SpecificEnthalpy}
#[derive(Clone,Copy,Debug)]pub struct QualityEndpoint{pub v:f64,pub u:f64,pub h:f64,pub s:f64,pub g:f64,pub ve:f64,pub ue:f64,pub he:f64,pub se:f64,pub source_enthalpy:f64,pub source_gibbs:f64}
fn fluid(s:WaterState,p:f64,e:f64,pe:f64)->QualityEndpoint{
 let v=1./s.rho;let u=s.internal_energy;let h=u+p*v;let entropy=s.entropy;
 let ve=v*e+64.*EPS*v;let ue=((s.pressure-s.t*s.dpdt)*v).abs()*e+1e-5_f64.max(1e-10*u.abs());
 let he=ue+p*ve+v*pe+64.*EPS*h.abs();let se=(s.dpdt*v).abs()*e+1e-7_f64.max(1e-10*entropy.abs());
 QualityEndpoint{v,u,h,s:entropy,g:h-s.t*entropy,ve,ue,he,se,source_enthalpy:s.enthalpy,source_gibbs:s.gibbs}
}
fn ice(i:IceState,p:f64,pe:f64)->QualityEndpoint{
 let v=i.specific_volume;let u=i.internal_energy;let h=u+p*v;let s=i.entropy;let ve=i.gpp.abs()*pe+64.*EPS*v;
 let ue=(i.t*i.gtp+p*i.gpp).abs()*pe+1e-5_f64.max(1e-10*u.abs());
 QualityEndpoint{v,u,h,s,g:h-i.t*s,ve,ue,he:ue+p*ve+v*pe+64.*EPS*h.abs(),se:i.gtp.abs()*pe+1e-7_f64.max(1e-10*s.abs()),source_enthalpy:i.enthalpy,source_gibbs:i.gibbs}
}
#[derive(Clone,Copy,Debug)]pub struct QualityPair{pub temperature:f64,pub kind:QualityKind,pub pressure:f64,pub phases:[&'static str;2],pub endpoints:[QualityEndpoint;2],pub dpdt:f64,pub pressure_residual:f64,pub gibbs_residual:f64,pub pressure_indicator:f64,pub scope:&'static str}
pub fn water_coexistence_endpoints(t:f64,kind:QualityKind)->Checked<QualityPair>{
 let (a,b,p,dpdt,pressure_residual,gibbs_residual,pressure_indicator,phases)=if kind==QualityKind::Vaporization{
 let (z,errors)=if t<=635.{(iapws95_coexistence(t)?,None)}else{let u=iapws95_upper_subcritical_coexistence(t)?;(u.coexistence,Some([u.liquid_log_density_error_indicator,u.vapour_log_density_error_indicator]))};
 let(l,v)=(z.liquid,z.vapour);let p=z.pressure;let pe=z.pressure_comparison_tolerance;let rt=WATER_IAPWS95_R*t;let gt=1e-6_f64.max(rt*2e-11);let gap=l.delta-v.delta;
 let[lp,vp]=errors.unwrap_or([(pe/(rt*322.)+v.delta*gt/rt)/(gap*l.stiffness),(pe/(rt*322.)+l.delta*gt/rt)/(gap*v.stiffness)]);
 if !lp.is_finite()||!vp.is_finite()||lp.max(vp)>1e-5{return Err("Phase endpoint conditioning unresolved")}
 (fluid(l,p,lp,pe),fluid(v,p,vp,pe),p,z.dpdt,z.pressure_residual,z.gibbs_residual,pe,["liquid","vapour"])
 }else{
 let k=if kind==QualityKind::Melting{IceBoundaryKind::Melting}else{IceBoundaryKind::Sublimation};let z=ice_ih_gibbs_coexistence(t,k)?;let f=z.fluid;let p=z.pressure;
 let pe=(z.bracket[1]-z.bracket[0]).max(1e-5/z.delta_v.abs()).max(z.fluid_pressure_comparison_tolerance);
 let le=(pe+z.fluid_pressure_comparison_tolerance)/(f.rho*f.dpdrho)+64.*EPS;
 if !le.is_finite()||le>1e-4{return Err("Phase endpoint conditioning unresolved")}
 (ice(z.ice,p,pe),fluid(f,p,le,pe),p,z.dpdt,z.fluid_pressure_residual,z.delta_g,pe,["ice-Ih",if kind==QualityKind::Melting{"liquid"}else{"vapour"}])
 };
 if !(a.v>0.&&b.v>0.&&a.h<b.h&&a.s<b.s&&a.v!=b.v){return Err("Invalid distinct phase endpoints")}
 Ok(QualityPair{temperature:t,kind,pressure:p,phases,endpoints:[a,b],dpdt,pressure_residual,gibbs_residual,pressure_indicator,scope:"two-phase-equilibrium-pair-only"})
}
fn lerp(a:f64,b:f64,x:f64)->f64{if x==0.{a}else if x==1.{b}else if x<=0.5{a+x*(b-a)}else{b+(1.-x)*(a-b)}}
#[derive(Clone,Copy,Debug)]pub struct WaterQuality{pub pair:QualityPair,pub coordinate:QualityCoordinate,pub value:f64,pub mass:f64,pub fraction:f64,pub fraction_error_indicator:f64,pub status:&'static str,pub quality:[f64;2],pub phase_masses:[f64;2],pub phase_volumes:[f64;2],pub second_phase_volume_fraction:f64,pub specific_volume:f64,pub density:f64,pub specific_internal_energy:f64,pub specific_enthalpy:f64,pub specific_entropy:f64,pub specific_gibbs_raw:f64,pub reference_resolved:[Option<f64>;4],pub total_volume:f64,pub total_internal_energy:f64,pub total_enthalpy:f64,pub total_entropy:f64,pub enthalpy_ledger_residual:f64,pub volume_ledger_residual:f64,pub latent_identity_residual:f64}
pub fn water_coexistence_quality(t:f64,kind:QualityKind,coordinate:QualityCoordinate,value:f64,mass:f64)->Checked<WaterQuality>{
 if !mass.is_finite()||!(1e-12..=1e12).contains(&mass)||!value.is_finite(){return Err("Expected bounded mass and finite coordinate")}
 let pair=water_coexistence_endpoints(t,kind)?;let[a,b]=pair.endpoints;let p=pair.pressure;
 let(x,error,status)=if coordinate==QualityCoordinate::Fraction{
 if !(0. ..=1.).contains(&value)||(value!=0.&&value<1e-100){return Err("Expected bounded mass fraction")}(value,0.,"specified-mass-fraction")
 }else{
 let (ak,bk,ae,be)=if coordinate==QualityCoordinate::SpecificVolume{(a.v,b.v,a.ve,b.ve)}else{(a.h,b.h,a.he,b.he)};let gap=bk-ak;let e=ae.max(be)+64.*EPS*ak.abs().max(bk.abs());
 if gap.abs()<=100.*e{return Err("Lever-rule endpoints unresolved")}
 let error=e/(gap.abs()-2.*e);
 if value<ak.min(bk)||value>ak.max(bk){return Err("Coordinate outside computed two-phase segment")}
 if value==ak||value==bk{(if value==ak{0.}else{1.},error,"exact-stored-model-endpoint")}else{let x=(value-ak)/gap;if !(x>2.*error&&1.-x>2.*error){return Err("Inverse quality unresolved near phase endpoint")}(x,error,"interior-conditioned-inverse")}
 };
 let v=lerp(a.v,b.v,x);let u=lerp(a.u,b.u,x);let h=lerp(a.h,b.h,x);let s=lerp(a.s,b.s,x);let g=h-t*s;
 let ue=lerp(a.ue,b.ue,x)+error*(b.u-a.u).abs();let he=lerp(a.he,b.he,x)+error*(b.h-a.h);let se=lerp(a.se,b.se,x)+error*(b.s-a.s);let ge=he+t*se+64.*EPS*(h.abs()+(t*s).abs());
 let reliable=|r:f64,e:f64|(r.abs()>100.*e).then_some(r);
 let phase_masses=[mass*(1.-x),mass*x];let phase_volumes=[phase_masses[0]*a.v,phase_masses[1]*b.v];
 Ok(WaterQuality{pair,coordinate,value,mass,fraction:x,fraction_error_indicator:error,status,quality:[1.-x,x],phase_masses,phase_volumes,second_phase_volume_fraction:x*b.v/v,specific_volume:v,density:1./v,specific_internal_energy:u,specific_enthalpy:h,specific_entropy:s,specific_gibbs_raw:g,reference_resolved:[reliable(u,ue),reliable(h,he),reliable(s,se),reliable(g,ge)],total_volume:mass*v,total_internal_energy:mass*u,total_enthalpy:mass*h,total_entropy:mass*s,enthalpy_ledger_residual:h-u-p*v,volume_ledger_residual:phase_volumes[0]+phase_volumes[1]-mass*v,latent_identity_residual:(b.h-a.h)-t*(b.s-a.s)})
}
