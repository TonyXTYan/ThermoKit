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
 let a=expected_paramagnet_step(c,0.6).unwrap();close(a.mean_spin,0.6);close(a.work_on,1.2*h);assert_eq!(a.heat_in,Some(0.));close(a.target_mean_spin,-0.6);
 c.previous_field=-h;c.time=100.;let b=expected_paramagnet_step(c,0.6).unwrap();close(b.mean_spin,-0.6);close(b.heat_in.unwrap(),-1.2*h);assert_eq!(b.work_on,0.);
 c.field=40.;c.previous_field=40.;c.time=1.;let t=expected_paramagnet_step(c,1.).unwrap();close(t.mean_spin_change.unwrap(),-2.*(-80_f64).exp()*(-(-1_f64).exp_m1()));assert!(t.heat_in.unwrap()>0.);
}
#[test]
fn sample(){
 let h=2_f64.ln();let mut c=BathConfig{field:-h,previous_field:h,moment:1.,kt:1.,rate:1.,time:0.,spins:5};let s=[1,1,1,1,-1];let a=sampled_paramagnet_step(c,&s,&[0.;5]).unwrap();assert_eq!(a.state,s);close(a.work_on,6.*h);assert_eq!(a.heat_in,0.);
 c.previous_field=-h;c.time=100.;let b=sampled_paramagnet_step(c,&s,&[0.,0.,0.9,0.,0.9]).unwrap();assert_eq!(b.state,[-1,-1,1,-1,-1]);close(b.heat_in,-6.*h);assert!(sampled_paramagnet_step(c,&s,&[1.;5]).is_err());
}
