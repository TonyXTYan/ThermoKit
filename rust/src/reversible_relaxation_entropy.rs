//! Exact bounded finite reversible ensemble and relative entropy.
use crate::reversible_microstate_sampling::{reversible_microstate_kernel,ReversibleConfig};
type Checked<T>=Result<T,&'static str>;
const MAX_DEN:u128=1<<100;const MAX_JOINT:u128=1<<120;
fn fsum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn ratio(a:u128,b:u128)->f64{a as f64/b as f64}
fn signed_ratio(a:u128,b:u128,d:u128)->f64{if a>=b{ratio(a-b,d)}else{-ratio(b-a,d)}}
fn gcd(mut a:u128,mut b:u128)->u128{while b!=0{let r=a%b;a=b;b=r;}a}
#[derive(Clone,Debug)]struct Exact{nums:Vec<u128>,den:u128}
fn reduced(nums:Vec<u128>,den:u128)->Checked<Exact>{
 if den==0||nums.iter().sum::<u128>()!=den{return Err("Exact probability mass invariant failed")}
 let g=nums.iter().fold(den,|g,&x|gcd(g,x));let d=den/g;
 if d>MAX_DEN{return Err("Exact reduced probability denominator exceeds 2^100")}
 Ok(Exact{nums:nums.into_iter().map(|x|x/g).collect(),den:d})
}
fn kl_term(a:u128,b:u128,den:u128)->Checked<f64>{
 if a==b{return Ok(0.)}if a==0{return Ok(ratio(b,den))}if b==0{return Err("Positive path/target mass outside reverse support")}
 let delta=signed_ratio(a,b,b);let q=ratio(b,den);
 if delta.abs()<0.01{let mut power=delta*delta;let mut v=power/2.;for k in 3..=14{power*= -delta;v+=power/(k*(k-1)) as f64;}return Ok(q*v)}
 let l=if delta> -0.5{delta.ln_1p()}else{ratio(a,b).ln()};let v=ratio(a,den)*l-signed_ratio(a,b,den);
 if !v.is_finite()||v<0.{return Err("Generalized KL term unresolved")}Ok(v)
}
#[derive(Clone,Debug)]pub struct RelaxationState{pub numerators:Vec<u128>,pub denominator:u128,pub probability:Vec<f64>,pub relative_free_energy_over_kt:f64,pub shannon_entropy_over_kb:f64,pub total_variation_to_conditional_target:f64,pub stationary_exact:bool}
fn diagnostics(p:&Exact,target:&[u128],ts:u128)->Checked<RelaxationState>{
 let common=p.den*ts;let probability=p.nums.iter().map(|&x|ratio(x,p.den)).collect();
 let mut terms=Vec::new();for(&x,&t)in p.nums.iter().zip(target){terms.push(kl_term(x*ts,t*p.den,common)?)}
 let kl=fsum(terms);
 let shannon=fsum(p.nums.iter().map(|&x|if x==0||x==p.den{0.}else{-ratio(x,p.den)*if 2*x>p.den{(-ratio(p.den-x,p.den)).ln_1p()}else{ratio(x,p.den).ln()}}));
 let tv=0.5*fsum(p.nums.iter().zip(target).map(|(&x,&t)|signed_ratio(x*ts,t*p.den,common).abs()));
 Ok(RelaxationState{numerators:p.nums.clone(),denominator:p.den,probability,relative_free_energy_over_kt:kl,shannon_entropy_over_kb:shannon,total_variation_to_conditional_target:tv,stationary_exact:p.nums.iter().zip(target).all(|(&x,&t)|x*ts==t*p.den)})
}
#[derive(Clone,Copy,Debug)]pub struct JointFlow{pub from:usize,pub to:usize,pub forward_numerator:u128,pub reverse_numerator:u128}
#[derive(Clone,Debug)]pub struct RelaxationStep{pub step:usize,pub joint_denominator:u128,pub joint_flows:Vec<JointFlow>,pub path_entropy_production_over_kb:f64,pub raw_relative_free_energy_drop_over_kt:f64,pub path_identity_residual:f64,pub raw_shannon_change_over_kb:f64}
#[derive(Clone,Debug)]pub struct ReversibleRelaxation{pub steps:usize,pub component:Vec<usize>,pub transition_denominator:u32,pub transitions:Vec<Vec<u32>>,pub conditional_target_weights:Vec<u32>,pub conditional_target_probability:Vec<f64>,pub states:Vec<RelaxationState>,pub history:Vec<RelaxationStep>,pub cumulative_path_entropy_production_over_kb:f64,pub raw_total_relative_free_energy_drop_over_kt:f64,pub total_path_identity_residual:f64,pub scope:&'static str}
pub fn reversible_relaxation_entropy(config:&ReversibleConfig,initial_weights:Option<&[u32]>,steps:usize)->Checked<ReversibleRelaxation>{
 if steps>128{return Err("Expected bounded integer steps")}
 let k=reversible_microstate_kernel(config)?;let n=k.graph.transitions.len();let d=k.graph.denominator as u128;let t=&k.graph.transitions;
 let target:Vec<_>=k.conditional_weights.iter().map(|&x|x as u128).collect();let ts=target.iter().sum::<u128>();
 let w=initial_weights.map(|x|x.to_vec()).unwrap_or_else(||(0..n).map(|i|if i==k.graph.start{1}else{0}).collect());
 if w.len()!=n||w.iter().all(|&x|x==0)||w.iter().enumerate().any(|(i,&x)|x>1_000_000||(x>0&&target[i]==0)){return Err("Initial integer weights must be supported in selected component")}
 let nums:Vec<_>=w.iter().map(|&x|x as u128).collect();let den=nums.iter().sum();let mut p=reduced(nums,den)?;
 let mut states=vec![diagnostics(&p,&target,ts)?];let mut history=Vec::new();
 for step in 0..steps{
  if p.den>MAX_JOINT/d/d{return Err("Exact joint denominator exceeds 2^120")}
  let denom=p.den*d;let joint_den=denom*d;
  let next:Vec<_>=(0..n).map(|j|(0..n).map(|i|p.nums[i]*t[i][j] as u128).sum::<u128>()).collect();
  if next.iter().sum::<u128>()!=denom{return Err("Exact transition mass invariant failed")}
  let(mut f_mass,mut r_mass)=(0u128,0u128);let mut flow=Vec::new();let mut terms=Vec::new();
  for i in 0..n{for j in 0..n{let f=p.nums[i]*t[i][j] as u128*d;let r=next[j]*t[j][i] as u128;if f==0&&r==0{continue}f_mass+=f;r_mass+=r;terms.push(kl_term(f,r,joint_den)?);flow.push(JointFlow{from:i,to:j,forward_numerator:f,reverse_numerator:r});}}
  if f_mass!=joint_den||r_mass!=joint_den{return Err("Exact forward/reverse joint normalization failed")}
  let production=fsum(terms);let before=states.last().unwrap();
  p=reduced(next,denom)?;let after=diagnostics(&p,&target,ts)?;
  let raw_drop=before.relative_free_energy_over_kt-after.relative_free_energy_over_kt;let raw_shannon=after.shannon_entropy_over_kb-before.shannon_entropy_over_kb;
  states.push(after);history.push(RelaxationStep{step:step+1,joint_denominator:joint_den,joint_flows:flow,path_entropy_production_over_kb:production,raw_relative_free_energy_drop_over_kt:raw_drop,path_identity_residual:raw_drop-production,raw_shannon_change_over_kb:raw_shannon});
 }
 let production=fsum(history.iter().map(|x|x.path_entropy_production_over_kb));let raw=states[0].relative_free_energy_over_kt-states.last().unwrap().relative_free_energy_over_kt;
 Ok(ReversibleRelaxation{steps,component:k.component,transition_denominator:k.graph.denominator,transitions:k.graph.transitions,conditional_target_weights:k.conditional_weights,conditional_target_probability:k.conditional_probability,states,history,cumulative_path_entropy_production_over_kb:production,raw_total_relative_free_energy_drop_over_kt:raw,total_path_identity_residual:raw-production,scope:"exact-finite-component-ensemble-not-kinetic-time"})
}
