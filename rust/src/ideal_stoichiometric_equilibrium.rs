//! Abstract ideal binary reaction equilibrium at common fixed T/P.
use crate::thermodynamic_potentials::{binary_mixture,Mixture};
type Checked<T>=Result<T,&'static str>;const E:f64=f64::EPSILON;const MIN_SUB:f64=f64::from_bits(1);
fn bound(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn softplus(x:f64)->f64{x.max(0.)+(-x.abs()).exp().ln_1p()}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let mut e=Vec::new();for mut t in xs{let mut n=Vec::new();for x in e{let s=t+x;let b=s-t;let r=(t-(s-b))+(x-b);if r!=0.{n.push(r)}t=s}if t!=0.{n.push(t)}e=n}e.into_iter().sum()}
fn product(a:f64,b:f64)->[f64;2]{let p=a*b;let aa=134217729.*a;let bb=134217729.*b;let h=aa-(aa-a);let k=bb-(bb-b);[p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k)]}
#[derive(Clone,Copy,Debug)]pub struct StoichiometricConfig{pub m:u32,pub n:u32,pub conserved:f64,pub kt:f64,pub mu_a0_over_kt:f64,pub mu_b0_over_kt:f64}
impl Default for StoichiometricConfig{fn default()->Self{Self{m:1,n:1,conserved:1.,kt:1.,mu_a0_over_kt:0.,mu_b0_over_kt:0.}}}
fn valid(c:StoichiometricConfig)->Checked<()>{if !(1..=4).contains(&c.m)||!(1..=4).contains(&c.n)||!bound(c.conserved,1e-9,1e9)||!bound(c.kt,1e-20,1e20)||!bound(c.mu_a0_over_kt,-20.,20.)||!bound(c.mu_b0_over_kt,-20.,20.){Err("Invalid abstract reaction model")}else{Ok(())}}
#[derive(Clone,Copy)]struct Probability{a:f64,b:f64,la:f64,lb:f64}
fn probabilities(z:f64)->Probability{if z==f64::INFINITY{return Probability{a:0.,b:1.,la:f64::NEG_INFINITY,lb:0.}}if z==f64::NEG_INFINITY{return Probability{a:1.,b:0.,la:0.,lb:f64::NEG_INFINITY}}let la= -softplus(z);let lb= -softplus(-z);Probability{a:la.exp(),b:lb.exp(),la,lb}}
#[derive(Clone,Copy)]struct Residual{raw:f64,error:f64,authoritative:Option<f64>}
fn residual(c:StoichiometricConfig,z:f64)->Residual{
 let (m,n)=(c.m as f64,c.n as f64);let linear=if z>=0.{m}else{n};let bend=(m-n)*(-z.abs()).exp().ln_1p();
 let terms=product(n,c.mu_b0_over_kt).into_iter().chain(product(-m,c.mu_a0_over_kt)).chain(product(linear,z)).chain([bend]);
 let raw=sum(terms);let error=64.*E*(bend.abs()+raw.abs())+MIN_SUB;
 let authoritative=if c.m==c.n&&raw==0.{Some(0.)}else{(raw.abs()>1000.*error).then_some(raw)};
 Residual{raw,error,authoritative}
}
#[derive(Debug)]pub struct StoichiometricState{
 pub logit_b_over_a:f64,pub x_a:f64,pub x_b:f64,pub log_a:f64,pub log_b:f64,pub total_amount:f64,pub amount_a:f64,pub amount_b:f64,pub conserved:f64,pub raw_conserved_residual:f64,
 pub conversion_a:f64,pub conversion_b:f64,pub log_conversion_a:f64,pub log_conversion_b:f64,pub raw_delta_over_kt:Option<f64>,pub delta_over_kt:Option<f64>,pub affinity_over_kt:Option<f64>,pub affinity_error_scale:Option<f64>,pub direction:&'static str,
 pub delta_derivative_logit_over_kt:Option<f64>,pub affinity_derivative_logit_over_kt:Option<f64>,pub gibbs_curvature_extent_over_kt:Option<f64>,pub gibbs_energy:Option<f64>,pub entropy_mix_over_kb:f64,pub parent_mixture:Mixture,pub parent_swapped:bool
}
fn state(c:StoichiometricConfig,z:f64)->Checked<StoichiometricState>{
 if z!=f64::INFINITY&&z!=f64::NEG_INFINITY&&!bound(z,-400.,400.){return Err("Composition logit outside bounded reference")}
 let(m,n)=(c.m as f64,c.n as f64);let i=c.conserved;let p=probabilities(z);let d=n*p.a+m*p.b;let nt=i/d;let a=nt*p.a;let b=nt*p.b;let ya=n*p.a/d;let yb=m*p.b/d;
 let swapped=p.b<p.a;let parent=if swapped{binary_mixture(p.b,c.kt,nt,c.kt*c.mu_b0_over_kt,c.kt*c.mu_a0_over_kt,0.)?}else{binary_mixture(p.a,c.kt,nt,c.kt*c.mu_a0_over_kt,c.kt*c.mu_b0_over_kt,0.)?};
 let r=z.is_finite().then(||residual(c,z));let delta=r.and_then(|v|v.authoritative);
 let direction=if z==f64::NEG_INFINITY{"forward"}else if z==f64::INFINITY{"reverse"}else{match delta{None=>"unresolved",Some(v)if v<0.=>"forward",Some(v)if v>0.=>"reverse",_=>"equilibrium"}};
 Ok(StoichiometricState{logit_b_over_a:z,x_a:p.a,x_b:p.b,log_a:p.la,log_b:p.lb,total_amount:nt,amount_a:a,amount_b:b,conserved:i,raw_conserved_residual:sum(product(n,a).into_iter().chain(product(m,b)).chain([-i])),
 conversion_a:ya,conversion_b:yb,log_conversion_a:p.la+n.ln()-d.ln(),log_conversion_b:p.lb+m.ln()-d.ln(),raw_delta_over_kt:r.map(|v|v.raw),delta_over_kt:delta,affinity_over_kt:delta.map(|v|-v),affinity_error_scale:r.map(|v|v.error),direction,
 delta_derivative_logit_over_kt:z.is_finite().then_some(d),affinity_derivative_logit_over_kt:z.is_finite().then_some(-d),gibbs_curvature_extent_over_kt:z.is_finite().then(||d*d/(nt*p.a*p.b)),gibbs_energy:parent.g,entropy_mix_over_kb:parent.entropy_mix,parent_mixture:parent,parent_swapped:swapped})
}
pub fn ideal_stoichiometric_state(c:StoichiometricConfig,z:f64)->Checked<StoichiometricState>{valid(c)?;state(c,z)}
fn expm1mx_over_x2(x:f64)->f64{let mut v=0.5;let mut s=v;for k in 3..=16{v*=x/k as f64;s+=v;}s}
fn log1pmx_over_x2(x:f64)->f64{let mut v= -1.;let mut s= -0.5;for k in 3..=24{v*= -x;s+=v/k as f64;}s}
fn scaled_kl(a:&StoichiometricState,b:&StoichiometricState,scale:f64)->f64{
 if a.logit_b_over_a==f64::NEG_INFINITY{return -scale*b.log_a}if a.logit_b_over_a==f64::INFINITY{return -scale*b.log_b}
 let delta=b.logit_b_over_a-a.logit_b_over_a;if delta==0.{return 0.}
 if delta.abs()<=0.125{let(p,d)=if a.logit_b_over_a>0.{(a.x_a,-delta)}else{(a.x_b,delta)};let e=d.exp_m1();let ratio=p*(e/d);let factor=sum([p*expm1mx_over_x2(d),ratio*ratio*log1pmx_over_x2(p*e)]);return ((scale*factor)*d)*d}
 scale*sum([a.x_a*(a.log_a-b.log_a),a.x_b*(a.log_b-b.log_b)])
}
fn conversion_difference(a:&StoichiometricState,b:&StoichiometricState,scale:f64)->f64{
 if a.logit_b_over_a==f64::NEG_INFINITY{return scale*b.conversion_b}if a.logit_b_over_a==f64::INFINITY{return -scale*b.conversion_a}
 let d=b.logit_b_over_a-a.logit_b_over_a;if d.abs()<=0.125{let e=d.exp_m1();return (scale*a.conversion_a)*a.conversion_b*e/(1.+a.conversion_b*e)}
 scale*if a.conversion_b>0.5&&b.conversion_b>0.5{a.conversion_a-b.conversion_a}else{b.conversion_b-a.conversion_b}
}
#[derive(Debug)]pub struct StoichiometricEquilibrium{pub status:&'static str,pub initial:StoichiometricState,pub equilibrium:StoichiometricState,pub iterations:u32,pub raw_root_bracket:[f64;2],pub root_error_scale:f64,pub root_residual_over_kt:f64,pub raw_free_energy_decrease:f64,pub free_energy_decrease:Option<f64>,pub delta_g:Option<f64>,pub raw_extent_change:f64,pub extent_change:Option<f64>,pub change_resolved:bool,pub direction:&'static str}
pub fn solve_ideal_stoichiometric_equilibrium(c:StoichiometricConfig,initial_z:f64)->Checked<StoichiometricEquilibrium>{
 valid(c)?;let initial=state(c,initial_z)?;let(mut lo,mut hi,mut iterations)=(-400.,400.,0);
 if c.m==c.n{lo=c.mu_a0_over_kt-c.mu_b0_over_kt;hi=lo;}else{while iterations<100{let mid=lo+(hi-lo)/2.;if mid==lo||mid==hi{break}let r=residual(c,mid);if r.raw>0.{hi=mid}else if r.raw<0.{lo=mid}else{lo=mid;hi=mid;break}iterations+=1;}}
 let z=lo+(hi-lo)/2.;let r=residual(c,z);let root_error=if c.m==c.n&&r.raw==0.{0.}else{(r.raw.abs()+r.error)/c.m.min(c.n)as f64+4.*E*z.abs()};
 if !z.is_finite()||root_error>=1e-9{return Err("Affinity root unresolved")}
 let equilibrium=state(c,z)?;let distance=(z-initial_z).abs();let same=c.m==c.n&&r.raw==0.&&initial_z==z;
 let raw_extent=conversion_difference(&initial,&equilibrium,c.conserved/(c.m*c.n)as f64);
 let change_resolved=same||distance>1e4*root_error&&raw_extent!=0.;
 let raw_gap=scaled_kl(&initial,&equilibrium,initial.total_amount*c.kt);
 let gap_resolved=change_resolved&&raw_gap>=0.&&(raw_gap!=0.||same);
 let direction=if !change_resolved{"unresolved"}else if raw_extent>0.{"forward"}else if raw_extent<0.{"reverse"}else{"equilibrium"};
 Ok(StoichiometricEquilibrium{status:"equilibrium-reference",initial,equilibrium,iterations,raw_root_bracket:[lo,hi],root_error_scale:root_error,root_residual_over_kt:r.raw,raw_free_energy_decrease:raw_gap,free_energy_decrease:gap_resolved.then_some(raw_gap),delta_g:gap_resolved.then_some(-raw_gap),raw_extent_change:raw_extent,extent_change:change_resolved.then_some(raw_extent),change_resolved,direction})
}
#[cfg(test)]mod tests{use super::*;fn near(a:f64,b:f64,t:f64){assert!((a-b).abs()<t*a.abs().max(b.abs()).max(1e-300),"{a} != {b}")}
#[test]fn exact_and_pure(){let c=StoichiometricConfig{conserved:4.,kt:2.,mu_a0_over_kt:2f64.ln(),..Default::default()};let r=solve_ideal_stoichiometric_equilibrium(c,f64::NEG_INFINITY).unwrap();near(r.equilibrium.x_b,2./3.,1e-12);near(r.free_energy_decrease.unwrap(),8.*3f64.ln(),1e-12);let q=solve_ideal_stoichiometric_equilibrium(c,f64::INFINITY).unwrap();near(q.extent_change.unwrap(),-4./3.,1e-12);let s=solve_ideal_stoichiometric_equilibrium(StoichiometricConfig::default(),0.).unwrap();assert_eq!(s.free_energy_decrease,Some(0.));}
#[test]fn unequal_and_extremes(){for m in 1..=4{for n in 1..=4{let c=StoichiometricConfig{m,n,conserved:5.,kt:2.,mu_a0_over_kt:4.,mu_b0_over_kt:-3.};let r=solve_ideal_stoichiometric_equilibrium(c,-0.3).unwrap();near(n as f64*r.equilibrium.amount_a+m as f64*r.equilibrium.amount_b,5.,1e-12);assert!(r.equilibrium.gibbs_curvature_extent_over_kt.unwrap()>0.);assert_eq!(r.equilibrium.affinity_derivative_logit_over_kt,r.equilibrium.delta_derivative_logit_over_kt.map(|v|-v));assert!(r.free_energy_decrease.unwrap()>=0.);}}let r=solve_ideal_stoichiometric_equilibrium(StoichiometricConfig{m:4,n:1,mu_a0_over_kt:-20.,mu_b0_over_kt:20.,..Default::default()},-80.).unwrap();near(r.equilibrium.log_b,-100.,1e-12);assert!(r.equilibrium.parent_swapped);}
#[test]fn small_delta_and_aggregate(){let r=solve_ideal_stoichiometric_equilibrium(StoichiometricConfig::default(),1e-12).unwrap();near(r.free_energy_decrease.unwrap(),1.25e-25,1e-10);let c=StoichiometricConfig{conserved:1e9,kt:1e20,mu_a0_over_kt:1e-170,..Default::default()};let z=solve_ideal_stoichiometric_equilibrium(c,0.).unwrap();assert_eq!(z.free_energy_decrease,Some(1.25e-312));assert!(solve_ideal_stoichiometric_equilibrium(StoichiometricConfig{m:0,..Default::default()},0.).is_err());}
}
