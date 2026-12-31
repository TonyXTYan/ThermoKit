use thermokit::reversible_microstate_sampling::{reversible_microstate_kernel,reversible_microstate_walk,ReversibleConfig};
fn ints(s:&str)->Vec<u32>{if s.is_empty(){vec![]}else{s.split(',').map(|x|x.parse().unwrap()).collect()}}
fn nums(s:&str)->Vec<f64>{s.split(',').map(|x|x.parse().unwrap()).collect()}
#[test]fn independent_fraction_fixtures(){
 for l in include_str!("../../oracle/reversible-microstate-fixtures.txt").lines(){
 let p=l.split('|').collect::<Vec<_>>();let w=ints(p[0]);let n=w.len();
 let c=ReversibleConfig{weights:w,start:p[2].parse().unwrap(),edges:p[1].as_bytes().chunks(n).map(|r|r.iter().map(|&b|b==b'1').collect()).collect()};
 let d:u32=p[3].parse().unwrap();if d==0{assert!(reversible_microstate_kernel(&c).is_err());continue}
 let z=reversible_microstate_walk(&c,&ints(p[4])).unwrap();
 assert_eq!(z.kernel.graph.denominator,d);assert_eq!(z.kernel.graph.transitions.iter().flatten().copied().collect::<Vec<_>>(),ints(p[5]));assert_eq!(z.walk.history.iter().map(|&i|i as u32).collect::<Vec<_>>(),ints(p[9]));
 assert_eq!(z.kernel.minorization.block_length,p[7].parse::<u32>().unwrap());assert_eq!(z.kernel.minorization.min_ticket,p[8].parse::<u32>().unwrap());
 for(a,b)in [(&z.kernel.conditional_probability,nums(p[6])),(&z.walk.distribution,nums(p[10]))]{for(x,y)in a.iter().zip(b){assert!((x-y).abs()<1e-13)}}
 for (a,b) in [z.raw_distribution_total_variation,z.raw_histogram_total_variation,z.total_variation_bound].iter().zip(nums(p[11])){assert!((a-b).abs()<1e-13)}
 }
}
