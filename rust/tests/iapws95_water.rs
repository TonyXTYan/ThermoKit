use thermokit::iapws95_water::*;
fn close(a:f64,b:f64,t:f64,abs:f64){assert!((a-b).abs()<=abs.max(t*b.abs()),"{a} != {b}")}
#[test]
fn iapws_table6(){
 let r=iapws95_water_state(500.,838.025,WaterBranch::Liquid).unwrap();
 for(a,b)in r.ideal.into_iter().zip([2.04797733,0.384236747,9.04611106,-0.147637878,-1.93249185,0.]){close(a,b,1e-8,0.)}
 for(a,b)in r.residual.into_iter().zip([-3.42693206,-0.364366650,-5.81403435,0.856063701,-2.23440737,-1.12176915]){close(a,b,1e-8,0.)}
}
#[test]
fn iapws_table7(){
 for(t,rho,b,p,cv,s)in[(300.,996.556,WaterBranch::Liquid,99241.8352,4130.18112,393.062643),(300.,1005.308,WaterBranch::Liquid,20002251.5,4067.98347,387.405401),(300.,1188.202,WaterBranch::Liquid,700004704.,3461.35580,132.609616),(500.,0.435,WaterBranch::Vapour,99967.9423,1508.17541,7944.88271),(500.,4.532,WaterBranch::Vapour,999938.125,1669.91025,6825.02725),(500.,838.025,WaterBranch::Liquid,10000385.8,3221.06219,2566.90919),(500.,1084.564,WaterBranch::Liquid,700000405.,3074.37693,2032.37509)]{
  let a=iapws95_water_state(t,rho,b).unwrap();close(a.pressure,p,2e-8,0.);close(a.cv,cv,2e-8,0.);close(a.entropy,s,2e-8,0.);close(a.gibbs,a.helmholtz_energy+a.pressure/rho,1e-10,0.);close(a.enthalpy,a.internal_energy+a.pressure/rho,1e-10,0.);close(a.internal_energy,a.helmholtz_energy+t*a.entropy,1e-10,0.);assert!(a.cp.unwrap()>=a.cv&&a.dpdrho>0.);
 }
}
#[test]
fn iapws_table8(){
 for(t,p,l,v,hl,hv,sl,sv)in[(275.,698.451167,999.887406,0.00550664919,7759.72202,2504289.95,28.3094670,9106.60121),(450.,932203.564,890.341250,4.81200360,749161.585,2774410.78,2108.65845,6609.21221),(625.,16908269.3,567.090385,118.290280,1686269.76,2550716.25,3801.94683,5185.06121)]{
  let r=iapws95_coexistence(t).unwrap();for(a,b)in[(r.pressure,p),(r.liquid.rho,l),(r.vapour.rho,v),(r.liquid.enthalpy,hl),(r.vapour.enthalpy,hv),(r.liquid.entropy,sl),(r.vapour.entropy,sv)]{close(a,b,2e-8,0.)}
  close(r.latent_enthalpy,t*r.latent_entropy,1e-9,0.);close(r.dpdt,r.latent_enthalpy/(t*r.delta_specific_volume),1e-9,0.);close(r.liquid.pressure,r.pressure,2e-11,3e-5);close(r.liquid.gibbs,r.vapour.gibbs,0.,1e-6);
 }
 let triple=iapws95_coexistence(273.16).unwrap();close(triple.pressure,611.654771,2e-8,0.);assert!(triple.pressure_residual.abs()<=1.5e-5);
}
#[test]
fn trace(){
 for i in 0..=100{let t=273.16+(635.-273.16)*i as f64/100.;let r=iapws95_coexistence(t).unwrap();
  for (ph,s) in [(WaterBranch::Liquid,r.liquid),(WaterBranch::Vapour,r.vapour)]{let d=iapws95_density_at_pressure(t,r.pressure,ph).unwrap();assert!(d.bracket[0]<=d.state.rho&&d.state.rho<=d.bracket[1]);close(d.state.rho,s.rho,1e-9,0.);close(d.state.pressure,r.pressure,2e-11,3e-5)}
  if i>0&&i<100{let dt=0.0005;close((iapws95_coexistence(t+dt).unwrap().pressure-iapws95_coexistence(t-dt).unwrap().pressure)/(2.*dt),r.dpdt,3e-6,0.);}
 }
 assert!(iapws95_coexistence(647.096).is_err());assert!(iapws95_water_state(500.,322.,WaterBranch::Vapour).is_err());assert!(iapws95_density_at_pressure(300.,1e8,WaterBranch::Vapour).is_err());assert!(iapws95_density_at_pressure(300.,f64::NAN,WaterBranch::Liquid).is_err());
}
#[test]
fn high_precision_fixtures(){
 for line in include_str!("../../oracle/iapws95-water-fixtures.txt").lines(){
  let p=line.split('|').collect::<Vec<_>>();let parse=|v:&str|v.split(',').map(|v|v.parse::<f64>().unwrap()).collect::<Vec<_>>();let ins=parse(p[1]);let expected=parse(p[2]);let t=ins[0];
  let values=if p[0]=="C"{let a=iapws95_coexistence(t).unwrap();vec![a.pressure,a.liquid.rho,a.vapour.rho,a.liquid.enthalpy,a.vapour.enthalpy,a.liquid.entropy,a.vapour.entropy,a.latent_enthalpy,a.latent_entropy,a.delta_specific_volume,a.dpdt]}else{
   let a=iapws95_water_state(t,ins[1],if ins[2]==1.{WaterBranch::Liquid}else{WaterBranch::Vapour}).unwrap();
   let mut v=vec![a.pressure,a.helmholtz_energy,a.gibbs,a.internal_energy,a.entropy,a.enthalpy,a.cv,a.cp.unwrap(),a.dpdrho,a.dpdt];v.extend(a.ideal);v.extend(a.residual);v};
  for(j,(v,e))in values.into_iter().zip(expected).enumerate(){close(v,e,1e-8,if p[0]=="C"&&(j==3||j==5){5e-6}else{1e-9})}
 }
}
#[test]
fn triple_reference_origin(){
 let a=iapws95_coexistence(273.16).unwrap();assert_eq!(a.liquid.absolute_reference.internal_energy,None);assert_eq!(a.liquid.absolute_reference.entropy,None);assert!(a.liquid.absolute_reference.gibbs.is_some());assert!(a.pressure_residual.abs()<=a.pressure_numerical_tolerance);assert_eq!(a.pressure_comparison_tolerance,1e-4);
 let b=iapws95_coexistence(273.1600000001).unwrap();assert!(b.pressure_residual.abs()<=b.pressure_numerical_tolerance);
}
#[test]
fn dense_near_triple(){
 let mut count=0;
 for i in 0..=2000{for t in [273.16+0.1*i as f64/2000.,273.16+(635.-273.16)*i as f64/2000.]{
  let a=iapws95_coexistence(t).unwrap();assert!(a.pressure_residual.abs()<=a.pressure_numerical_tolerance);assert!(a.gibbs_residual.abs()<=(3e-7_f64).max(WATER_IAPWS95_R*t*2e-12));if a.polished{count+=1;println!("POLISHED,{:.17e},{:.17e},{:.17e},{:.17e}",t,a.liquid.rho,a.vapour.rho,a.pressure_comparison_tolerance);}
 }}
 println!("{count} polished roots");
}
