use thermokit::microstates_paramagnet::*;
fn close(a:f64,b:f64){assert!((a-b).abs()<=1e-12*b.abs().max(1e-200),"{a} != {b}")}
#[test]
fn graph(){
 let mut g=MicroGraph{energy:vec![0.,1.,2.,3.],allowed:vec![true,true,true,false],transitions:vec![vec![0,2,0,0],vec![2,0,0,0],vec![0,0,2,0],vec![0,0,0,0]],denominator:2,start:0};
 let a=microstate_accessibility(&g,1.,Some(&[1,1,4,0])).unwrap();assert_eq!(a.reachable,vec![0,1]);assert_eq!(a.period,Some(2));assert!(!a.irreducible);assert!(a.certificate.as_ref().unwrap().detailed_balance);close(a.reachable_ensemble.gibbs.z.unwrap(),1.+(-1_f64).exp());
 let w=microstate_walk(&g,&[0,1,0]).unwrap();assert_eq!(w.history,vec![0,1,0,1]);assert_eq!(w.distribution,vec![0.,1.,0.,0.]);assert!(microstate_walk(&g,&[2]).is_err());
 g.transitions[1]=vec![0,0,2,0];let a=microstate_accessibility(&g,1.,None).unwrap();assert_eq!(a.communicating,vec![0]);assert_eq!(a.period,None);
}
#[test]
fn directed_cycle(){
 let g=MicroGraph{energy:vec![0.;3],allowed:vec![true;3],transitions:vec![vec![0,1,0],vec![0,0,1],vec![1,0,0]],denominator:1,start:0};
 let a=microstate_accessibility(&g,1.,Some(&[1,1,1])).unwrap();assert_eq!(a.period,Some(3));assert!(a.irreducible);let c=a.certificate.unwrap();assert!(c.stationary);assert!(!c.detailed_balance);
}
#[test]
fn bath(){
 let h=2_f64.ln();let mut c=BathConfig{field:-h,previous_field:h,moment:1.,kt:1.,rate:1.,time:0.,spins:1};
 let a=expected_paramagnet_step(c,0.6).unwrap();close(a.mean_spin.unwrap(),0.6);close(a.work_on,1.2*h);assert_eq!(a.heat_in,Some(0.));close(a.target_mean_spin,-0.6);
 c.previous_field=-h;c.time=100.;let b=expected_paramagnet_step(c,0.6).unwrap();close(b.mean_spin.unwrap(),-0.6);close(b.heat_in.unwrap(),-1.2*h);assert_eq!(b.work_on,0.);
 c.field=40.;c.previous_field=40.;c.time=1.;let t=expected_paramagnet_step(c,1.).unwrap();close(t.mean_spin_change.unwrap(),-2.*(-80_f64).exp()*(-(-1_f64).exp_m1()));assert!(t.heat_in.unwrap()>0.);
}
#[test]
fn sample(){
 let h=2_f64.ln();let mut c=BathConfig{field:-h,previous_field:h,moment:1.,kt:1.,rate:1.,time:0.,spins:5};let s=[1,1,1,1,-1];let a=sampled_paramagnet_step(c,&s,&[0.;5]).unwrap();assert_eq!(a.state,s);close(a.work_on,6.*h);assert_eq!(a.heat_in,0.);
 c.previous_field=-h;c.time=100.;let b=sampled_paramagnet_step(c,&s,&[0.,0.,0.9,0.,0.9]).unwrap();assert_eq!(b.state,[-1,-1,1,-1,-1]);close(b.heat_in,-6.*h);assert!(sampled_paramagnet_step(c,&s,&[1.;5]).is_err());
}
#[test]
fn independent_fixtures(){
 fn ints(s:&str)->Vec<i64>{if s.is_empty(){vec![]}else{s.split(',').map(|v|v.parse().unwrap()).collect()}}
 fn floats(s:&str)->Vec<f64>{s.split(',').map(|v|v.parse().unwrap()).collect()}
 for line in include_str!("../../oracle/microstates-paramagnet-fixtures.txt").lines(){
  let p=line.split('|').collect::<Vec<_>>();
  if p[0]=="G"{
   let n=p[1].parse::<usize>().unwrap();let g=MicroGraph{energy:(0..n).map(|i|i as f64).collect(),allowed:ints(p[2]).iter().map(|&x|x>0).collect(),denominator:p[3].parse().unwrap(),start:p[4].parse().unwrap(),transitions:ints(p[5]).chunks(n).map(|r|r.iter().map(|&x|x as u32).collect()).collect()};
   let a=microstate_accessibility(&g,1.,Some(&ints(p[6]).iter().map(|&x|x as u32).collect::<Vec<_>>())).unwrap();
   assert_eq!(a.reachable,ints(p[7]).iter().map(|&x|x as usize).collect::<Vec<_>>());assert_eq!(a.communicating,ints(p[8]).iter().map(|&x|x as usize).collect::<Vec<_>>());assert_eq!(a.period,if p[9]=="-1"{None}else{Some(p[9].parse().unwrap())});
   let c=a.certificate.unwrap();assert_eq!(c.residual,ints(p[10]));assert_eq!(c.currents.into_iter().flatten().collect::<Vec<_>>(),ints(p[11]));
   let w=microstate_walk(&g,&ints(p[12]).iter().map(|&x|x as u32).collect::<Vec<_>>()).unwrap();assert_eq!(w.history,ints(p[13]).iter().map(|&x|x as usize).collect::<Vec<_>>());for (a,b)in w.distribution.into_iter().zip(floats(p[14])){close(a,b)}
  } else {
   let x=p[1..].iter().map(|s|s.parse::<f64>().unwrap()).collect::<Vec<_>>();let c=BathConfig{field:x[0],previous_field:x[1],moment:x[2],kt:x[3],rate:x[4],time:x[5],spins:x[6]as u32};let a=expected_paramagnet_step(c,x[7]).unwrap();
   for (v,b)in [a.mean_spin,a.mean_spin_change,Some(a.flip_up),Some(a.flip_down),Some(a.work_on),a.heat_in,a.delta_energy].into_iter().zip(x[8..].iter().copied()){if let Some(v)=v{assert!((v-b).abs()<=1e-9*b.abs().max(1e-200),"{v} != {b} ({line})")}}
  }
 }
}
#[test]
fn net_energy_cancellation(){
 let mut c=BathConfig{field:1.,previous_field:1./3.,moment:1.,kt:1.,rate:1.,time:100.,spins:3};
 let s=sampled_paramagnet_step(c,&[1,1,1],&[0.,0.9,0.9]).unwrap();assert_eq!(s.state,vec![-1,1,1]);assert_eq!(s.delta_energy,-2_f64.powi(-54));
 c.previous_field=1.3307180880980858;c.time=1.;c.spins=1;let e=expected_paramagnet_step(c,0.5).unwrap();assert!(!e.energy_resolved);assert_eq!(e.delta_energy,None);
}
#[test]
fn aggregate_heat_tail(){
 let c=BathConfig{field:1.01e-100,previous_field:1.01e-100,moment:1e-30,kt:1e-30,rate:1e-95,time:1.,spins:1024};
 let a=expected_paramagnet_step(c,0.).unwrap();assert_eq!(a.heat_in,Some(-1.04e-322));assert_eq!(a.delta_energy,Some(-1.04e-322));
}
#[test]
fn mean_crossing(){
 let mut c=BathConfig{field:0.5_f64.atanh(),previous_field:0.,moment:1.,kt:1.,rate:1.,time:2_f64.ln(),spins:1};
 for k in [1.,-1.]{c.field=k*0.5_f64.atanh();let a=expected_paramagnet_step(c,-k*0.5).unwrap();assert_eq!(a.mean_spin,None);assert_eq!(a.magnetisation,None);assert_eq!(a.energy,None);assert!(a.rounded_mean_spin.is_finite())}
 c.field=0.;let z=expected_paramagnet_step(c,0.).unwrap();assert_eq!(z.mean_spin,Some(0.));assert!(z.mean_spin_resolved);
}
