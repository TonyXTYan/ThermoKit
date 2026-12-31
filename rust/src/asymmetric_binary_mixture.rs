//! Bounded reduced asymmetric binary nonideal mixture reference.
use crate::thermodynamic_potentials::{binary_mixture,regular_solution_coexistence,Mixture};
const E:f64=64.*f64::EPSILON;const EDGE:f64=1./1099511627776.;const ROOT_TOL:f64=1e-10;
#[derive(Clone,Copy,Debug)]pub struct SignedValue{pub raw:f64,pub value:Option<f64>,pub error_estimate:f64}
#[derive(Clone,Debug)]pub struct Component{pub present:bool,pub log_activity:Option<SignedValue>,pub activity:f64,pub chemical_potential:Option<SignedValue>}
#[derive(Clone,Debug)]pub struct AsymmetricMixture{pub x:f64,pub chi:f64,pub asymmetry:f64,pub base_regular_solution:Mixture,pub reduced_mixing_free_energy:SignedValue,pub asymmetric_excess:f64,pub component_a:Component,pub component_b:Component,pub slope:Option<SignedValue>,pub curvature:Option<SignedValue>,pub local_stability:&'static str}
#[derive(Clone,Debug)]pub struct AsymmetricCoexistence{pub chi:f64,pub asymmetry:f64,pub status:&'static str,pub curvature_minimum_x:f64,pub minimum_curvature:f64,pub critical_guard:f64,pub spinodal:Option<[f64;2]>,pub binodal:Option<[f64;2]>,pub common_slope:Option<f64>,pub chemical_potential_residual:Option<[f64;2]>,pub common_tangent_residual:Option<f64>,pub method:Option<&'static str>,pub boundary_tolerance:Option<f64>}
#[derive(Clone,Debug)]pub struct AsymmetricEquilibrium{pub state:AsymmetricMixture,pub coexistence:AsymmetricCoexistence,pub phase:&'static str,pub right_fraction:Option<f64>,pub left_fraction:Option<f64>,pub fraction_conditioning_estimate:Option<f64>,pub fraction_status:Option<&'static str>,pub lever_residual:Option<f64>,pub convex_envelope:Option<SignedValue>,pub free_energy_gain:Option<SignedValue>}
fn param(c:f64,a:f64)->bool{(-4.0..=8.).contains(&c)&&(-2.0..=2.).contains(&a)&&(c==0.||c.abs()>=1e-100)&&(a==0.||a.abs()>=1e-100)}
fn composition(x:f64)->bool{(0.0..=1.).contains(&x)&&(x==0.||x>=1e-100)}
fn sum(xs:&[f64])->f64{let mut s:f64=0.;let mut c=0.;for &x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t;}s+c}
fn diag(xs:&[f64],extra:f64)->SignedValue{let raw=sum(xs);let raw=if raw==0.{0.}else{raw};let error_estimate=E*xs.iter().map(|x|x.abs()).sum::<f64>()+extra;SignedValue{raw,value:(error_estimate==0.||raw.abs()>1000.*error_estimate).then_some(raw),error_estimate}}
fn terms(x:f64,c:f64,a:f64)->([f64;2],f64,f64,Option<[f64;3]>,Option<[f64;3]>){let b=1.-x;let la=(x!=0.).then(||x.ln());let lb=(x!=1.).then(||(-x).ln_1p());let h=x*b*(2.*x-1.);let ideal=[la.map_or(0.,|l|x*l),lb.map_or(0.,|l|b*l)];let regular=c*x*b;let asym=a*h;let ma=la.map(|l|[l,c*b*b,a*b*b*(4.*x-1.)]);let mb=lb.map(|l|[l,c*x*x,a*x*x*(4.*x-3.)]);(ideal,regular,asym,ma,mb)}
fn g(x:f64,c:f64,a:f64)->f64{let (i,r,h,_,_)=terms(x,c,a);sum(&[i[0],i[1],r,h])}
fn slope(x:f64,c:f64,a:f64)->f64{sum(&[x.ln(),-(-x).ln_1p(),c*(1.-2.*x),a*(6.*x*(1.-x)-1.)])}
fn curvature(x:f64,c:f64,a:f64)->f64{sum(&[1./x,1./(1.-x),-2.*c,6.*a*(1.-2.*x)])}
fn third(x:f64,a:f64)->f64{sum(&[-1./(x*x),1./((1.-x)*(1.-x)),-12.*a])}
fn ma(x:f64,c:f64,a:f64)->f64{sum(&terms(x,c,a).3.unwrap())}
fn mb(x:f64,c:f64,a:f64)->f64{sum(&terms(x,c,a).4.unwrap())}
fn component(t:Option<[f64;3]>)->Component{if let Some(q)=t{let v=diag(&q,0.);Component{present:true,log_activity:Some(v),activity:v.raw.exp(),chemical_potential:Some(v)}}else{Component{present:false,log_activity:None,activity:0.,chemical_potential:None}}}
pub fn asymmetric_binary_mixture(x:f64,chi:f64,a:f64)->Result<AsymmetricMixture,&'static str>{
 if !param(chi,a)||!composition(x){return Err("bounded mixture parameters");}
 let (_,_,asym,ta,tb)=terms(x,chi,a);let base=binary_mixture(x,1.,1.,0.,0.,chi)?;let gm=diag(&[base.ideal_mix_free_energy_per_particle,base.excess_free_energy_per_particle,asym],0.);
 let c=(x>0.&&x<1.).then(||diag(&[1./x,1./(1.-x),-2.*chi,6.*a*(1.-2.*x)],0.));
 let sl=(x>0.&&x<1.).then(||diag(&[x.ln(),-(-x).ln_1p(),chi*(1.-2.*x),a*(6.*x*(1.-x)-1.)],0.));
 let stability=match c{None=>"boundary",Some(v)=>match v.value{None=>"marginal-unresolved",Some(x)if x>0.=>"locally-stable",_=>"unstable"}};
 Ok(AsymmetricMixture{x,chi,asymmetry:a,base_regular_solution:base,reduced_mixing_free_energy:gm,asymmetric_excess:asym,component_a:component(ta),component_b:component(tb),slope:sl,curvature:c,local_stability:stability})
}
fn root(mut lo:f64,mut hi:f64,f:impl Fn(f64)->f64,increasing:bool)->Option<f64>{
 let l=f(lo);let r=f(hi);if l==0.{return Some(lo)}if r==0.{return Some(hi)}
 if !l.is_finite()||!r.is_finite()||(if increasing{l>0.||r<0.}else{l<0.||r>0.}){return None}
 for _ in 0..80{let m=lo+(hi-lo)/2.;if m==lo||m==hi{break}let v=f(m);if !v.is_finite(){return None}if v==0.{return Some(m)}if (v>0.)==increasing{hi=m}else{lo=m}}
 Some(lo+(hi-lo)/2.)
}
pub fn asymmetric_mixture_coexistence(chi:f64,a:f64)->Result<AsymmetricCoexistence,&'static str>{
 if !param(chi,a){return Err("bounded reduced parameters")}
 let min_x=root(EDGE,1.-EDGE,|x|third(x,a),true).ok_or("curvature minimum unresolved")?;let min_curv=curvature(min_x,chi,a);let critical_guard=1e-7*(1.+chi.abs()+a.abs());
 let blank=|status,spinodal|AsymmetricCoexistence{chi,asymmetry:a,status,curvature_minimum_x:min_x,minimum_curvature:min_curv,critical_guard,spinodal,binodal:None,common_slope:None,chemical_potential_residual:None,common_tangent_residual:None,method:None,boundary_tolerance:None};
 if min_curv.abs()<=critical_guard{return Ok(blank("critical-unresolved",None))}if min_curv>0.{return Ok(blank("single-phase",None))}
 let (spinodal,binodal,method)=if a==0.{let p=regular_solution_coexistence(1.,chi)?;if p.status!="coexistence"{return Ok(blank("binodal-unresolved",None))}let l=p.spinodal_minority.unwrap();let r=p.binodal_minority.unwrap();([l,1.-l],[r,1.-r],"reviewed-symmetric")}
 else{let Some(l)=root(EDGE,min_x,|x|curvature(x,chi,a),false)else{return Ok(blank("spinodal-unresolved",None))};let Some(r)=root(min_x,1.-EDGE,|x|curvature(x,chi,a),true)else{return Ok(blank("spinodal-unresolved",None))};let sp=[l,r];let sl=slope(r,chi,a);let sh=slope(l,chi,a);if sl>=sh{return Ok(blank("binodal-unresolved",Some(sp)))}
  let phases=|s:f64|Some([root(EDGE,l,|x|slope(x,chi,a)-s,true)?,root(r,1.-EDGE,|x|slope(x,chi,a)-s,true)?]);let balance=|s:f64|phases(s).map_or(f64::NAN,|x|mb(x[1],chi,a)-mb(x[0],chi,a));let b0=balance(sl);let b1=balance(sh);if !(b0>1e-12&&b1< -1e-12){return Ok(blank("binodal-unresolved",Some(sp)))}let Some(rt)=root(sl,sh,balance,false)else{return Ok(blank("binodal-unresolved",Some(sp)))};let Some(bin)=phases(rt)else{return Ok(blank("binodal-unresolved",Some(sp)))};(sp,bin,"asymmetric-common-tangent")};
 let [xl,xr]=binodal;let [sl,sr]=spinodal;if !(EDGE<xl&&xl<sl&&sl<min_x&&min_x<sr&&sr<xr&&xr<1.-EDGE&&curvature(xl,chi,a)>0.&&curvature(xr,chi,a)>0.){return Ok(blank("binodal-unresolved",Some(spinodal)))}
 let pl=slope(xl,chi,a);let pr=slope(xr,chi,a);let common=(pl+pr)/2.;let ra=ma(xr,chi,a)-ma(xl,chi,a);let rb=mb(xr,chi,a)-mb(xl,chi,a);let sec=(g(xr,chi,a)-g(xl,chi,a))/(xr-xl);let residual=(pr-pl).abs().max((sec-common).abs()).max(ra.abs()).max(rb.abs());
 if !residual.is_finite()||residual>ROOT_TOL{return Ok(blank("binodal-unresolved",Some(spinodal)))}
 let bt=1e-10_f64.max(4.*ROOT_TOL/curvature(xl,chi,a).min(curvature(xr,chi,a)));
 Ok(AsymmetricCoexistence{chi,asymmetry:a,status:"coexistence",curvature_minimum_x:min_x,minimum_curvature:min_curv,critical_guard,spinodal:Some(spinodal),binodal:Some(binodal),common_slope:Some(common),chemical_potential_residual:Some([ra,rb]),common_tangent_residual:Some(residual),method:Some(method),boundary_tolerance:Some(bt)})
}
pub fn asymmetric_mixture_equilibrium(x:f64,chi:f64,a:f64)->Result<AsymmetricEquilibrium,&'static str>{
 let state=asymmetric_binary_mixture(x,chi,a)?;let co=asymmetric_mixture_coexistence(chi,a)?;
 let blank=|phase,env|AsymmetricEquilibrium{state:state.clone(),coexistence:co.clone(),phase,right_fraction:None,left_fraction:None,fraction_conditioning_estimate:None,fraction_status:None,lever_residual:None,convex_envelope:env,free_energy_gain:None};
 if co.status=="single-phase"{return Ok(blank("homogeneous",Some(state.reduced_mixing_free_energy)))}if co.status!="coexistence"{return Ok(blank("unresolved",None))}
 let [l,r]=co.binodal.unwrap();let t=co.boundary_tolerance.unwrap();if (x-l).abs()<=t||(x-r).abs()<=t{return Ok(blank("binodal-boundary-unresolved",None))}
 if x<l||x>r{return Ok(blank("homogeneous",Some(state.reduced_mixing_free_energy)))}
 let gap=r-l;if gap<=2.*t{return Ok(blank("unresolved",None))}let f=(x-l)/gap;let gl=g(l,chi,a);let gr=g(r,chi,a);let fe=t/(gap-2.*t);let line_guard=ROOT_TOL+t*slope(l,chi,a).abs().max(slope(r,chi,a).abs())+fe*(gr-gl).abs();let env=diag(&[(1.-f)*gl,f*gr],line_guard);let gain=diag(&[state.reduced_mixing_free_energy.raw,-env.raw],line_guard+ROOT_TOL);
 if gain.value.is_some_and(|x|x<0.){return Ok(blank("unresolved",None))}
 Ok(AsymmetricEquilibrium{state,coexistence:co,phase:"two-phase",right_fraction:Some(f),left_fraction:Some(1.-f),fraction_conditioning_estimate:Some(fe),fraction_status:Some(if fe>1e-6{"conditioning-limited"}else{"approximate"}),lever_residual:Some((1.-f)*l+f*r-x),convex_envelope:Some(env),free_energy_gain:Some(gain)})
}
