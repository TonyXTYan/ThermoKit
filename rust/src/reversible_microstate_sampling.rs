//! Bounded dimensionless lazy Metropolis and conditional mixing reference.
use crate::microstates_paramagnet::{microstate_accessibility,microstate_walk,Accessibility,Certificate,MicroGraph,Walk};
type Checked<T>=Result<T,&'static str>;
#[derive(Clone,Debug)]pub struct ReversibleConfig{pub weights:Vec<u32>,pub edges:Vec<Vec<bool>>,pub start:usize}
#[derive(Debug)]pub struct Minorization{pub hub:usize,pub distances:Vec<i32>,pub block_length:u32,pub min_ticket:u32,pub denominator:u32,pub log_minorization:f64,pub minorization:f64}
#[derive(Debug)]pub struct ReversibleKernel{pub graph:MicroGraph,pub accessibility:Accessibility,pub conditional_certificate:Certificate,pub conditional_weights:Vec<u32>,pub conditional_probability:Vec<f64>,pub component:Vec<usize>,pub proposal_denominator:u32,pub acceptance_denominator:u32,pub minorization:Minorization}
#[derive(Debug)]pub struct ReversibleWalk{pub kernel:ReversibleKernel,pub walk:Walk,pub steps:usize,pub completed_blocks:u32,pub log_total_variation_bound:f64,pub total_variation_bound:f64,pub raw_distribution_total_variation:f64,pub raw_histogram_total_variation:f64}
fn gcd(mut a:u32,mut b:u32)->u32{while b!=0{let r=a%b;a=b;b=r;}a}
fn depths(p:&[Vec<u32>],start:usize)->Vec<i32>{let mut d=vec![-1;p.len()];let mut q=vec![start];d[start]=0;let mut k=0;while k<q.len(){let i=q[k];for j in 0..d.len(){if p[i][j]>0&&d[j]<0{d[j]=d[i]+1;q.push(j)}}k+=1;}d}
pub fn reversible_microstate_kernel(c:&ReversibleConfig)->Checked<ReversibleKernel>{
 let n=c.weights.len();if n==0||n>16||c.weights.iter().any(|w|*w>1_000_000)||c.start>=n||c.weights[c.start]==0||c.edges.len()!=n||c.edges.iter().any(|r|r.len()!=n){return Err("Invalid bounded target graph")}
 let allowed=c.weights.iter().map(|w|*w>0).collect::<Vec<_>>();let active=allowed.iter().filter(|&&a|a).count() as u32;
 for i in 0..n{for j in 0..n{if c.edges[i][j]!=c.edges[j][i]||c.edges[i][j]&&(i==j||!allowed[i]||!allowed[j]){return Err("Edges must be undirected, loop-free and within allowed support")}}}
 let proposal_denominator=2*(active-1).max(1);let max_l=1_000_000/proposal_denominator;let mut l=1u32;
 for i in 0..n{for j in i+1..n{if c.edges[i][j]{let hi=c.weights[i].max(c.weights[j]);let lo=c.weights[i].min(c.weights[j]);let d=hi/gcd(hi,lo);let v=(l/gcd(l,d))as u64*d as u64;if v>max_l as u64{return Err("Exact common ticket denominator exceeds 1000000")}l=v as u32;}}}
 let denominator=proposal_denominator*l;let mut transitions=vec![vec![0;n];n];
 for i in 0..n{for j in 0..n{if c.edges[i][j]{let(wi,wj)=(c.weights[i],c.weights[j]);transitions[i][j]=if wj>=wi{l}else{let g=gcd(wi,wj);(l/(wi/g))*(wj/g)};}}if allowed[i]{transitions[i][i]=denominator-transitions[i].iter().sum::<u32>();}}
 let graph=MicroGraph{energy:c.weights.iter().map(|&w|if w==0{0.}else{-(w as f64).ln()}).collect(),allowed,transitions,denominator,start:c.start};
 let accessibility=microstate_accessibility(&graph,1.,Some(&c.weights))?;
 let component=accessibility.reachable.clone();let conditional_weights=c.weights.iter().enumerate().map(|(i,&w)|if component.contains(&i){w}else{0}).collect::<Vec<_>>();
 // Use parent exact checker for the conditional target as well, including
 // disconnected allowed states; global stationary weights remain separate.
 let conditional_certificate=microstate_accessibility(&graph,1.,Some(&conditional_weights))?.certificate.unwrap();
 let g=accessibility.certificate.as_ref().unwrap();if !g.stationary||!g.detailed_balance||!conditional_certificate.stationary||!conditional_certificate.detailed_balance||!accessibility.component_closed||accessibility.period!=Some(1){return Err("Internal exact detailed balance certificate failed")}
 let distances=depths(&graph.transitions,c.start);let block_length=*distances.iter().max().unwrap()as u32;
 let min_ticket=component.iter().flat_map(|&i|graph.transitions[i].iter().copied().filter(|t|*t>0)).min().unwrap();
 let log_minorization=if block_length==0{0.}else{block_length as f64*(min_ticket as f64/denominator as f64).ln()};
 let minorization=Minorization{hub:c.start,distances,block_length,min_ticket,denominator,log_minorization,minorization:log_minorization.exp()};
 let conditional_probability=conditional_certificate.probability.clone();
 Ok(ReversibleKernel{graph,accessibility,conditional_certificate,conditional_weights,conditional_probability,component,proposal_denominator,acceptance_denominator:l,minorization})
}
pub fn reversible_microstate_walk(c:&ReversibleConfig,tickets:&[u32])->Checked<ReversibleWalk>{
 let kernel=reversible_microstate_kernel(c)?;let walk=microstate_walk(&kernel.graph,tickets)?;
 let m=&kernel.minorization;let steps=tickets.len();let completed_blocks=if m.block_length==0{0}else{steps as u32/m.block_length};
 let log_total_variation_bound=if m.block_length==0{f64::NEG_INFINITY}else{completed_blocks as f64*(-m.minorization).ln_1p()};
 let tv=|v:&[f64]|0.5*v.iter().zip(&kernel.conditional_probability).map(|(x,p)|(x-p).abs()).sum::<f64>();
 let raw_distribution_total_variation=tv(&walk.distribution);let raw_histogram_total_variation=tv(&walk.histogram);
 Ok(ReversibleWalk{kernel,walk,steps,completed_blocks,log_total_variation_bound,total_variation_bound:log_total_variation_bound.exp(),raw_distribution_total_variation,raw_histogram_total_variation})
}
#[cfg(test)]mod tests{
 use super::*;
 fn graph(w:&[u32],e:&[(usize,usize)],start:usize)->ReversibleConfig{ReversibleConfig{weights:w.to_vec(),edges:(0..w.len()).map(|i|(0..w.len()).map(|j|e.contains(&(i,j))||e.contains(&(j,i))).collect()).collect(),start}}
 #[test]fn exact_tickets_and_conditional(){let z=reversible_microstate_walk(&graph(&[2,3,5,7,0],&[(0,1),(1,2)],0),&[75,75,0,89]).unwrap();assert_eq!(z.kernel.graph.denominator,90);assert_eq!(z.kernel.graph.transitions,vec![vec![75,15,0,0,0],vec![10,65,15,0,0],vec![0,9,81,0,0],vec![0,0,0,90,0],vec![0;5]]);assert_eq!(z.kernel.conditional_weights,vec![2,3,5,0,0]);assert_eq!(z.walk.history,vec![0,1,2,1,2]);assert!((z.total_variation_bound-0.9801).abs()<1e-14);assert!(z.raw_distribution_total_variation<=z.total_variation_bound);}
 #[test]fn singleton_and_deep_bound(){let s=reversible_microstate_walk(&graph(&[2,8,0],&[],0),&[0,1,0]).unwrap();assert_eq!(s.total_variation_bound,0.);assert_eq!(s.raw_distribution_total_variation,0.);let w=(0..16).map(|i|if i%2==0{1}else{30000}).collect::<Vec<_>>();let e=(0..15).map(|i|(i,i+1)).collect::<Vec<_>>();let z=reversible_microstate_walk(&graph(&w,&e,0),&[0;60]).unwrap();assert_eq!(z.kernel.graph.denominator,900000);assert_eq!(z.kernel.minorization.min_ticket,1);assert_eq!(z.total_variation_bound,1.);assert!(z.log_total_variation_bound<0.);}
 #[test]fn invalid_graph_and_cap(){assert!(reversible_microstate_kernel(&graph(&[1,999983],&[(0,1)],0)).is_err());assert!(reversible_microstate_kernel(&graph(&[1,0],&[(0,1)],0)).is_err());assert!(reversible_microstate_walk(&graph(&[1,1],&[(0,1)],0),&[2]).is_err());}
}
