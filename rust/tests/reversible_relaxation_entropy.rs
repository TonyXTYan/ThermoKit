use thermokit::{reversible_microstate_sampling::ReversibleConfig,reversible_relaxation_entropy::reversible_relaxation_entropy as relax};
fn near(a:f64,b:f64,r:f64,abs:f64){assert!((a-b).abs()<=abs.max(r*b.abs()),"{a} vs {b}")}
fn graph(w:&[u32],edges:&[(usize,usize)])->ReversibleConfig{ReversibleConfig{weights:w.to_vec(),edges:(0..w.len()).map(|i|(0..w.len()).map(|j|edges.contains(&(i,j))||edges.contains(&(j,i))).collect()).collect(),start:0}}
#[test]fn independent(){
 for line in include_str!("../../oracle/reversible-relaxation-entropy-fixtures.txt").lines(){
 let x:Vec<_>=line.split('|').collect();let w:Vec<u32>=x[0].split(',').map(|s|s.parse().unwrap()).collect();let n=w.len();let digits:Vec<_>=x[1].bytes().collect();let c=ReversibleConfig{weights:w,edges:(0..n).map(|i|(0..n).map(|j|digits[i*n+j]==b'1').collect()).collect(),start:x[2].parse().unwrap()};let init:Vec<u32>=x[3].split(',').map(|s|s.parse().unwrap()).collect();let steps=x[4].parse().unwrap();let d:u128=x[5].parse().unwrap();
 if d==0{assert!(relax(&c,Some(&init),steps).is_err());continue}
 let z=relax(&c,Some(&init),steps).unwrap();assert_eq!(z.transition_denominator as u128,d);
 let t:Vec<u128>=x[6].split(',').map(|s|s.parse().unwrap()).collect();
 let records:Vec<_>=x[7].split(';').map(|s|{let v:Vec<_>=s.split(':').collect();(v[0].parse::<u128>().unwrap(),v[1].split(',').map(|s|s.parse::<u128>().unwrap()).collect::<Vec<_>>(),v[2].split(',').map(|s|s.parse::<f64>().unwrap()).collect::<Vec<_>>())}).collect();
 assert_eq!(z.states.len(),records.len());
 for(s,(den,p,v))in z.states.iter().zip(&records){assert_eq!(s.denominator,*den);assert_eq!(s.numerators,*p);near(s.relative_free_energy_over_kt,v[0],1e-10,0.);near(s.shannon_entropy_over_kb,v[1],1e-10,0.);near(s.total_variation_to_conditional_target,v[2],1e-10,0.)}
 if x[8].is_empty(){continue}
 for (i,item) in x[8].split(';').enumerate(){let v:Vec<_>=item.split(':').collect();let h=&z.history[i];let den=v[0].parse::<u128>().unwrap();let vals:Vec<f64>=v[1].split(',').map(|s|s.parse().unwrap()).collect();assert_eq!(h.joint_denominator,den);assert_eq!(den,records[i].0*d*d);near(h.path_entropy_production_over_kb,vals[0],1e-10,0.);near(h.raw_relative_free_energy_drop_over_kt,vals[1],1e-9,1e-14);near(h.raw_shannon_change_over_kb,vals[2],1e-9,1e-14);near(h.path_identity_residual,0.,0.,1e-13);
 let p=&records[i].1;let next:Vec<u128>=(0..n).map(|j|(0..n).map(|i|p[i]*t[i*n+j]).sum()).collect();let mut k=0;for a in 0..n{for b in 0..n{let f=p[a]*t[a*n+b]*d;let r=next[b]*t[b*n+a];if f==0&&r==0{continue}let g=h.joint_flows[k];assert_eq!((g.from,g.to,g.forward_numerator,g.reverse_numerator),(a,b,f,r));k+=1;}}assert_eq!(k,h.joint_flows.len());}
 }
}
#[test]fn guards(){let c=graph(&[1,2],&[(0,1)]);let z=relax(&c,Some(&[0,1]),50).unwrap();assert!(z.states.last().unwrap().relative_free_energy_over_kt>0.);assert!(z.history.last().unwrap().path_entropy_production_over_kb>0.);assert!(relax(&c,Some(&[0,1]),51).is_err());let x=relax(&c,Some(&[1,2]),128).unwrap();assert_eq!(x.cumulative_path_entropy_production_over_kb,0.);assert!(x.states.iter().all(|s|s.stationary_exact));assert!(relax(&graph(&[1,2,3],&[(0,1)]),Some(&[1,0,1]),1).is_err());assert!(relax(&c,None,129).is_err());assert!(relax(&c,Some(&[1,1]),1).unwrap().history[0].raw_shannon_change_over_kb<0.);}
