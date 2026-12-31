//! Synthetic dimensionless token support, not real model internals.
use crate::canonical_thermodynamics::{synthetic_softmax,sample_canonical};
pub type Checked<T>=Result<T,&'static str>;
#[derive(Clone,Debug)]
pub struct Mass{pub retained_mass:f64,pub excluded_mass:f64,pub log_retained_mass:f64,pub log_excluded_mass:Option<f64>,pub divergence:f64,pub log_divergence:Option<f64>}
#[derive(Clone,Debug)]
pub struct Support{pub temperature:f64,pub top_k:usize,pub nucleus:f64,pub ranked:Vec<usize>,pub ids:Vec<usize>,pub prob:Vec<f64>,pub log_prob:Vec<Option<f64>>,pub entropy:f64,pub effective_vocabulary:f64,pub shifted_log_sum_exp:f64,pub formal_free_energy_relative:f64,pub log_sum_exp:Option<f64>,pub formal_free_energy:Option<f64>,pub full_entropy:f64,pub full_shifted_log_sum_exp:f64,pub within_top_k:Mass,pub mass:Mass}
fn sum(a:impl Iterator<Item=f64>)->f64{let(mut s,mut c)=(0f64,0f64);for x in a{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn lse(a:&[f64])->f64{if a.is_empty(){return f64::NEG_INFINITY}let m=a.iter().copied().fold(f64::NEG_INFINITY,f64::max);if m==f64::NEG_INFINITY{return m}let first=a.iter().position(|&x|x==m).unwrap();m+sum(a.iter().enumerate().filter(|(i,_)|*i!=first).map(|(_,x)|(x-m).exp())).ln_1p()}
fn sign(x:f64)->i8{if x<0.{-1}else if x>0.{1}else{0}}
fn rational_cmp(k:usize,n:usize,p:f64)->i8{let x=p*n as f64;let lo=p.mul_add(n as f64,-x);if k as f64!=x{sign(k as f64-x)}else{-sign(lo)}}
fn log_add(a:f64,b:f64)->f64{if a==f64::NEG_INFINITY{b}else if b==f64::NEG_INFINITY{a}else{a.max(b)+(-(a-b).abs()).exp().ln_1p()}}
struct Table{n:usize,prefix:Vec<f64>,suffix:Vec<f64>}
fn prefix_table(logs:&[f64])->Table{let n=logs.len();let mut prefix=vec![f64::NEG_INFINITY;n+1];let mut suffix=prefix.clone();for i in 0..n{prefix[i+1]=log_add(prefix[i],logs[i])}for i in (0..n).rev(){suffix[i]=log_add(suffix[i+1],logs[i])}Table{n,prefix,suffix}}
fn compare(table:&Table,k:usize,p:f64,uniform:bool)->Checked<i8>{
 if k==table.n{return Ok(if p==1.{0}else{1})}if p==1.{return Ok(-1)}if p==0.{return Ok(1)}if uniform{return Ok(rational_cmp(k,table.n,p))}
 let low=p<0.5;let lp=if low{table.prefix[k]}else{table.suffix[k]};let target=if low{p.ln()}else{(-p).ln_1p()};let d=if low{lp-target}else{target-lp};let band=256.*f64::EPSILON*1f64.max(lp.abs()).max(target.abs()).max(table.n as f64);
 if d.abs()<=band{return Err("Unresolved cumulative threshold")}Ok(sign(d))
}
fn select(table:&Table,p:f64,uniform:bool,strict:bool)->Checked<usize>{let(mut lo,mut hi)=(1,table.n);while lo<hi{let k=(lo+hi)/2;let c=compare(table,k,p,uniform)?;if if strict{c>0}else{c>=0}{hi=k}else{lo=k+1}}Ok(lo)}
fn partition(logs:&[f64],selected:usize)->Mass{
 let kept=lse(&logs[..selected]);let omitted=lse(&logs[selected..]);
 if omitted==f64::NEG_INFINITY{return Mass{retained_mass:1.,excluded_mass:0.,log_retained_mass:0.,log_excluded_mass:None,divergence:0.,log_divergence:None}}
 let z=lse(&[kept,omitted]);let lr0=kept-z;let le0=omitted-z;
 let(lr,le)=if lr0< -std::f64::consts::LN_2{(lr0,(-lr0.exp()).ln_1p())}else{((-le0.exp()).ln_1p(),le0)};
 let divergence=-lr;let log_divergence=if le< -36.{le}else{divergence.ln()};
 Mass{retained_mass:lr.exp(),excluded_mass:le.exp(),log_retained_mass:lr,log_excluded_mass:Some(le),divergence,log_divergence:Some(log_divergence)}
}
fn uniform(scores:&[f64])->bool{scores.iter().all(|&x|x==scores[0])}
pub fn synthetic_token_support(logits:&[f64],temperature:f64,top_k:Option<usize>,nucleus:f64)->Checked<Support>{
 let full=synthetic_softmax(logits,temperature)?;let n=logits.len();let k=top_k.unwrap_or(n);
 if k==0||k>n||!nucleus.is_finite()||nucleus<=0.||nucleus>1.{return Err("Invalid top-k or nucleus threshold")}
 let mut ranked:Vec<usize>=(0..n).collect();ranked.sort_by(|&a,&b|if logits[a]==logits[b]{a.cmp(&b)}else{logits[b].partial_cmp(&logits[a]).unwrap()});
 let scores:Vec<f64>=ranked[..k].iter().map(|&i|logits[i]).collect();let base=synthetic_softmax(&scores,temperature)?;
 let count=if nucleus==1.{k}else{select(&prefix_table(&base.log_prob),nucleus,uniform(&scores),false)?};
 let ids=ranked[..count].to_vec();let retained:Vec<f64>=ids.iter().map(|&i|logits[i]).collect();let c=synthetic_softmax(&retained,temperature)?;
 let mass=partition(&ranked.iter().map(|&i|full.log_prob[i]).collect::<Vec<_>>(),count);let within_top_k=partition(&base.log_prob,count);
 let mut prob=vec![0.;n];let mut log_prob=vec![None;n];for(i,&id)in ids.iter().enumerate(){prob[id]=c.prob[i];log_prob[id]=Some(c.log_prob[i])}
 Ok(Support{temperature,top_k:k,nucleus,ranked,ids,prob,log_prob,entropy:c.entropy,effective_vocabulary:c.entropy.exp(),shifted_log_sum_exp:c.shifted_log_sum_exp,formal_free_energy_relative:c.formal_free_energy_relative,log_sum_exp:c.log_sum_exp,formal_free_energy:c.formal_free_energy,full_entropy:full.entropy,full_shifted_log_sum_exp:full.shifted_log_sum_exp,within_top_k,mass})
}
pub fn sample_synthetic_tokens(logits:&[f64],temperature:f64,top_k:Option<usize>,nucleus:f64,draws:u32,seed:u32)->Checked<(Vec<u32>,u32)>{
 let s=synthetic_token_support(logits,temperature,top_k,nucleus)?;let (c,next)=sample_canonical(&s.ids.iter().map(|&i|s.prob[i]).collect::<Vec<_>>(),draws,seed)?;let mut out=vec![0;s.prob.len()];for(i,&id)in s.ids.iter().enumerate(){out[id]=c[i]}Ok((out,next))
}
pub fn quantile_synthetic_tokens(logits:&[f64],temperature:f64,top_k:Option<usize>,nucleus:f64,uniforms:&[f64])->Checked<Vec<usize>>{
 let s=synthetic_token_support(logits,temperature,top_k,nucleus)?;
 if uniforms.len()>1_000_000||!uniforms.iter().all(|&u|u.is_finite()&&u>=0.&&u<1.){return Err("Invalid supplied uniforms")}
 let scores:Vec<f64>=s.ids.iter().map(|&i|logits[i]).collect();let logs:Vec<f64>=s.ids.iter().map(|&i|s.log_prob[i].unwrap()).collect();let is_uniform=uniform(&scores);let table=prefix_table(&logs);uniforms.iter().map(|&u|select(&table,u,is_uniform,true).map(|k|s.ids[k-1])).collect()
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn rank(){let s=synthetic_token_support(&[1.,3.,3.,2.],1.,Some(3),0.6).unwrap();assert_eq!(s.ranked,vec![1,2,3,0]);assert_eq!(s.ids,vec![1,2]);assert_eq!(s.prob,vec![0.,0.5,0.5,0.]);assert_eq!(s.log_prob[0],None);assert_eq!(s.entropy,std::f64::consts::LN_2);assert_eq!(s.effective_vocabulary,2.);assert_eq!(synthetic_token_support(&[0.;3],1.,None,1./3.).unwrap().ids,vec![0]);assert_eq!(synthetic_token_support(&[0.;3],1.,None,1./3.+f64::EPSILON/4.).unwrap().ids,vec![0,1]);}
 #[test]fn tails(){let s=synthetic_token_support(&[0.,-750.],1.,Some(1),1.).unwrap();assert_eq!(s.mass.excluded_mass,0.);assert_eq!(s.mass.log_excluded_mass,Some(-750.));assert_eq!(s.mass.log_divergence,Some(-750.));let s=synthetic_token_support(&[0.,-750.],1.,None,1.).unwrap();assert_eq!(s.ids,vec![0,1]);assert_eq!(s.mass.log_excluded_mass,None);assert_eq!(s.log_prob[1],Some(-750.));}
 #[test]fn sample(){let q=quantile_synthetic_tokens(&[0.;4],1.,Some(3),1.,&[0.,1./3.,1./3.+f64::EPSILON/4.,2./3.,2./3.+f64::EPSILON/2.,0.99]).unwrap();assert_eq!(q,vec![0,0,1,1,2,2]);let (c,s)=sample_synthetic_tokens(&[0.;4],1.,Some(3),1.,10000,42).unwrap();let (mut cc,ss)=sample_canonical(&[1./3.;3],10000,42).unwrap();cc.push(0);assert_eq!(c,cc);assert_eq!(s,ss);}
 #[test]fn high_precision(){for line in include_str!("../../oracle/synthetic-token-fixtures.txt").lines(){let a:Vec<f64>=line.split_whitespace().map(|v|v.parse().unwrap()).collect();let n=a[0] as usize;let k=a[2] as usize;let c=a[4] as usize;let s=synthetic_token_support(&a[5..5+n],a[1],Some(k),a[3]).unwrap();let ids:Vec<usize>=a[5+n..5+n+c].iter().map(|x|*x as usize).collect();assert_eq!(s.ids,ids,"{line}");let refv=&a[5+n+c..];let eq=|a:f64,b:f64|(a.is_nan()&&b.is_nan())||(a-b).abs()<=3e-13*b.abs().max(1.);for (x,y) in [s.entropy,s.mass.log_retained_mass,s.mass.log_excluded_mass.unwrap_or(f64::NAN),s.mass.log_divergence.unwrap_or(f64::NAN)].into_iter().zip(refv){assert!(eq(x,*y),"{line} got {x} expected {y}")}for(&i,&q)in ids.iter().zip(&refv[4..]){assert!(eq(s.prob[i],q),"{line}");}}}
 #[test]fn stored_cdf(){let logits=[0.06073458871868542,0.];assert_eq!(sample_synthetic_tokens(&logits,1.,None,1.,1,1126366929).unwrap().0,vec![0,1]);assert!(quantile_synthetic_tokens(&logits,1.,None,1.,&[0.5151789815863594]).is_err());}
 #[test]fn uncertain(){let logits=[0.,-1.,-2.];let p=synthetic_softmax(&logits,1.).unwrap().prob[0];assert!(synthetic_token_support(&logits,1.,None,p).is_err());assert!(quantile_synthetic_tokens(&logits,1.,None,1.,&[p]).is_err());assert!(synthetic_token_support(&[0.],1.,Some(0),1.).is_err());assert!(quantile_synthetic_tokens(&logits,1.,None,1.,&[1.]).is_err());}
}
