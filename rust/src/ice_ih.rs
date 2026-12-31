//! Complete Ice Ih Gibbs R10-06(2009), Tables 1–4, IAPWS-95 reference.
//! International Association for the Properties of Water and Steam.
//! https://iapws.org/public/documents/S1atB/Ice-Rev2009.pdf
use crate::ice_ih_boundaries::{ICE_TRIPLE_T,ICE_TRIPLE_P,IceBoundaryKind,ice_ih_melting_pressure,ice_ih_sublimation_pressure,water_ice_phase_reference};
use crate::iapws95_water::{iapws95_ice_boundary_density,iapws95_coexistence,WaterBranch,WaterState};
const TT:f64=ICE_TRIPLE_T;const PT:f64=ICE_TRIPLE_P;const P0:f64=101325.;
const G0:[f64;5]=[-632020.233335886,0.655022213658955,-1.89369929326131e-8,3.39746123271053e-15,-5.56464869058991e-22];const S0:f64= -3327.33756492168;
type C=[f64;2];const T1:C=[0.0368017112855051,0.0510878114959572];const T2:C=[0.337315741065416,0.335449415919309];
const R1:C=[44.7050716285388,65.6876847463481];const R20:C=[-72.5974574329220,-78.1008427112870];const R21:C=[-5.57107698030123e-5,4.64578634580806e-5];const R22:C=[2.34801409215913e-11,-2.85651142904972e-11];
fn add(a:C,b:C)->C{[a[0]+b[0],a[1]+b[1]]}fn sub(a:C,b:C)->C{[a[0]-b[0],a[1]-b[1]]}fn scale(a:C,s:f64)->C{[a[0]*s,a[1]*s]}
fn mul(a:C,b:C)->C{[a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]]}fn real_mul(a:C,b:C)->f64{a[0]*b[0]-a[1]*b[1]}
fn log(a:C)->C{[a[0].hypot(a[1]).ln(),a[1].atan2(a[0])]}fn inv(a:C)->C{let d=a[0]*a[0]+a[1]*a[1];[a[0]/d,-a[1]/d]}
fn thermal(t:C,tau:f64)->[C;3]{
 let m=[t[0]-tau,t[1]];let p=[t[0]+tau,t[1]];let lm=log(m);let lp=log(p);let lt=log(t);let it=inv(t);
 let f=sub(sub(add(mul(m,lm),mul(p,lp)),scale(mul(t,lt),2.)),scale(it,tau*tau));
 let ft=sub(sub(lp,lm),scale(it,2.*tau));let ftt=sub(add(inv(m),inv(p)),scale(it,2.));[f,ft,ftt]
}
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,l:f64,h:f64)->bool{(l..=h).contains(&x)}
#[derive(Clone,Copy,Debug)]pub struct IceState{
 pub t:f64,pub p:f64,pub gibbs:f64,pub gt:f64,pub gp:f64,pub gtt:f64,pub gtp:f64,pub gpp:f64,pub specific_volume:f64,pub density:f64,pub entropy:f64,pub enthalpy:f64,pub internal_energy:f64,pub helmholtz_energy:f64,pub cp:f64,pub expansion:f64,pub pressure_coefficient:f64,pub kappa_t:f64,pub kappa_s:f64,pub authoritative_gibbs:Option<f64>,pub authoritative_helmholtz_energy:Option<f64>,pub phase_reference:&'static str,pub reference_state:&'static str,pub model:&'static str
}
pub fn ice_ih_state(t:f64,p:f64)->Checked<IceState>{
 if !bounded(t,100.,TT)||!bounded(p,0.,1e8){return Err("Outside bounded Ice Ih EOS domain")}
 let tau=t/TT;let x=(p-P0)/PT;let [f1,d1,dd1]=thermal(T1,tau);let[f2,d2,dd2]=thermal(T2,tau);
 let pg=(((G0[4]*x+G0[3])*x+G0[2])*x+G0[1])*x+G0[0];let gp0=(((4.*G0[4]*x+3.*G0[3])*x+2.*G0[2])*x+G0[1])/PT;let gpp0=((12.*G0[4]*x+6.*G0[3])*x+2.*G0[2])/(PT*PT);
 let r2=add(R20,scale(add(R21,scale(R22,x)),x));let r2p=scale(add(R21,scale(R22,2.*x)),1./PT);let r2pp=scale(R22,2./(PT*PT));
 let gibbs=pg-S0*t+TT*(real_mul(R1,f1)+real_mul(r2,f2));let gt= -S0+real_mul(R1,d1)+real_mul(r2,d2);let gp=gp0+TT*real_mul(r2p,f2);let gtt=(real_mul(R1,dd1)+real_mul(r2,dd2))/TT;let gtp=real_mul(r2p,d2);let gpp=gpp0+TT*real_mul(r2pp,f2);
 let specific_volume=gp;let density=1./gp;let entropy= -gt;let enthalpy=gibbs-t*gt;let internal_energy=enthalpy-p*gp;let helmholtz_energy=gibbs-p*gp;let cp= -t*gtt;let expansion=gtp/gp;let pressure_coefficient= -gtp/gpp;let kappa_t= -gpp/gp;let kappa_s=(gtp*gtp-gtt*gpp)/(gp*gtt);
 if ![gibbs,gt,gp,gtt,gtp,gpp,density,entropy,enthalpy,internal_energy,helmholtz_energy,cp,expansion,pressure_coefficient,kappa_t,kappa_s].into_iter().all(f64::is_finite)||gp<=0.||cp<=0.||gpp>=0.||kappa_s<=0.{return Err("Invalid Ice Ih state")}
 Ok(IceState{t,p,gibbs,gt,gp,gtt,gtp,gpp,specific_volume,density,entropy,enthalpy,internal_energy,helmholtz_energy,cp,expansion,pressure_coefficient,kappa_t,kappa_s,authoritative_gibbs:(gibbs.abs()>1e-5).then_some(gibbs),authoritative_helmholtz_energy:(helmholtz_energy.abs()>1e-5).then_some(helmholtz_energy),phase_reference:water_ice_phase_reference(t,p)?.phase,reference_state:"IAPWS-95",model:"IAPWS-R10-06-2009-Ice-Ih"})
}
#[derive(Clone,Copy,Debug)]struct EqPoint{p:f64,ice:IceState,fluid:WaterState,delta_g:f64,delta_v:f64,fluid_pressure_residual:f64,fluid_density_bracket:[f64;2],fluid_density_status:&'static str}
#[derive(Clone,Copy,Debug)]pub struct IceCoexistence{pub t:f64,pub kind:IceBoundaryKind,pub pressure:f64,pub ice:IceState,pub fluid:WaterState,pub delta_g:f64,pub delta_v:f64,pub fluid_pressure_residual:f64,pub fluid_pressure_numerical_tolerance:f64,pub fluid_pressure_comparison_tolerance:f64,pub fluid_density_bracket:[f64;2],pub fluid_density_status:&'static str,pub density_polish_count:usize,pub latent_enthalpy:f64,pub latent_entropy:f64,pub dpdt:f64,pub reference_pressure:f64,pub reference_dpdt:f64,pub bracket:[f64;2],pub iterations:usize,pub status:&'static str,pub model:&'static str}
pub fn ice_ih_gibbs_coexistence(t:f64,kind:IceBoundaryKind)->Checked<IceCoexistence>{
 let phase=if kind==IceBoundaryKind::Melting{WaterBranch::Liquid}else{WaterBranch::Vapour};
 if !bounded(t,if kind==IceBoundaryKind::Melting{266.}else{230.},TT){return Err("Outside actual Ice Ih Gibbs coexistence corridor")}
 let reference=match kind{IceBoundaryKind::Melting=>ice_ih_melting_pressure(t)?,IceBoundaryKind::Sublimation=>ice_ih_sublimation_pressure(t)?};
 let mut density_polish_count=0;let mut evaluate=|p:f64|->Checked<EqPoint>{let root=iapws95_ice_boundary_density(t,p,phase)?;let ice=ice_ih_state(t,p)?;let fluid=root.state;let delta_g=fluid.gibbs-ice.gibbs;let delta_v=1./fluid.rho-ice.specific_volume;
 if !(if kind==IceBoundaryKind::Melting{delta_v<0.}else{delta_v>0.})||!delta_g.is_finite(){return Err("Unexpected Gibbs derivative sign on boundary corridor")}
 if root.status=="resolved-polished-bracket"{density_polish_count+=1;}
 Ok(EqPoint{p,ice,fluid,delta_g,delta_v,fluid_pressure_residual:root.pressure_residual,fluid_density_bracket:root.bracket,fluid_density_status:root.status})};
 let mut lo=0.98*reference.pressure;let mut hi=(1.02*reference.pressure).min(1e8);let(mut a,mut b)=(evaluate(lo)?,evaluate(hi)?);let orient=if kind==IceBoundaryKind::Melting{-1.}else{1.};
 if orient*a.delta_g>0.||orient*b.delta_g<0.{return Err("Gibbs equality not bracketed in boundary corridor")}
 let mut iterations=0;
 while iterations<80{let mid=lo+(hi-lo)/2.;if mid==lo||mid==hi{break}let r=evaluate(mid)?;
 if orient*r.delta_g<=0.{lo=mid;a=r}else{hi=mid;b=r}iterations+=1;
 if r.delta_g.abs()<=1e-7&&hi-lo<=(if kind==IceBoundaryKind::Melting{0.005_f64}else{1e-9_f64}).max(mid*1e-12){break}
 }
 let best=if a.delta_g.abs()<b.delta_g.abs(){a}else{b};if best.delta_g.abs()>1e-5{return Err("Ice-fluid Gibbs equality unresolved")}
 let latent_enthalpy=best.fluid.enthalpy-best.ice.enthalpy;let latent_entropy=best.fluid.entropy-best.ice.entropy;if latent_enthalpy<=0.||latent_entropy<=0.{return Err("Unexpected phase energy/entropy ordering")}
 Ok(IceCoexistence{t,kind,pressure:best.p,ice:best.ice,fluid:best.fluid,delta_g:best.delta_g,delta_v:best.delta_v,fluid_pressure_residual:best.fluid_pressure_residual,fluid_pressure_numerical_tolerance:3e-5_f64.max(2e-11*best.p),fluid_pressure_comparison_tolerance:1e-4_f64.max(2e-11*best.p),fluid_density_bracket:best.fluid_density_bracket,fluid_density_status:best.fluid_density_status,density_polish_count,latent_enthalpy,latent_entropy,dpdt:latent_entropy/best.delta_v,reference_pressure:reference.pressure,reference_dpdt:reference.dpdt,bracket:[lo,hi],iterations,status:"resolved-numerical-Gibbs-equality",model:"IAPWS-R10-06-2009+R6-95-2018"})
}
#[derive(Clone,Copy,Debug)]pub struct TripleComparison{pub t:f64,pub pressure:f64,pub reference_pressure:f64,pub ice:IceState,pub liquid:WaterState,pub vapour:WaterState,pub liquid_minus_ice:f64,pub vapour_minus_ice:f64,pub liquid_minus_vapour:f64,pub model:&'static str}
pub fn ice_ih_triple_comparison()->Checked<TripleComparison>{
 let c=iapws95_coexistence(TT)?;let ice=ice_ih_state(TT,c.pressure)?;
 Ok(TripleComparison{t:TT,pressure:c.pressure,reference_pressure:PT,ice,liquid:c.liquid,vapour:c.vapour,liquid_minus_ice:c.liquid.gibbs-ice.gibbs,vapour_minus_ice:c.vapour.gibbs-ice.gibbs,liquid_minus_vapour:c.gibbs_residual,model:"IAPWS-equations-triple-comparison"})
}
