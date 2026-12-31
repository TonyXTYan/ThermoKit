use thermokit::ice_ih::*;
use thermokit::ice_ih_boundaries::*;
use thermokit::iapws95_water::*;
fn close(a:f64,b:f64,t:f64,abs:f64){assert!((a-b).abs()<=abs.max(t*b.abs()),"{a} != {b}")}
#[test]
fn ice_table6(){
 let refs=[
 [273.16,611.657,0.611784135,0.00109085812737,1220.69433940,-1.28495941571e-13,1.74387964700e-7,-7.67602985875,-333444.253966,-0.055446875,-333444.921197,-1220.69433940,2096.78431622,916.709492200,0.000159863102566,1357147.64659,1.17793449348e-10,1.14161597779e-10],
 [273.152519,101325.,101.34274069,0.00109084388214,1220.76932550,-1.28485364928e-13,1.74362219972e-7,-7.67598233365,-333354.873637,-9.18701567,-333465.403393,-1220.76932550,2096.71391024,916.721463419,0.000159841589458,1357058.99321,1.17785291765e-10,1.14154442556e-10],
 [100.,1e8,-222296.513088,0.00106193389260,2611.95122589,-9.41807981761e-14,2.74505162488e-8,-8.66333195517,-483491.635676,-328489.902347,-589685.024936,-2611.95122589,866.333195517,941.678203297,0.0000258495528207,291466.166994,8.86880048115e-11,8.86060982687e-11]];
 for r in refs{let s=ice_ih_state(r[0],r[1]).unwrap();let a=[s.gibbs,s.gp,s.gt,s.gpp,s.gtp,s.gtt,s.enthalpy,s.helmholtz_energy,s.internal_energy,s.entropy,s.cp,s.density,s.expansion,s.pressure_coefficient,s.kappa_t,s.kappa_s];for(i,v)in a.into_iter().enumerate(){close(v,r[i+2],1e-8,0.)}assert!(s.kappa_t>=s.kappa_s);}
}
#[test]
fn correlations(){
 close(ice_ih_melting_pressure(260.).unwrap().pressure,138268000.,1e-6,0.);close(ice_ih_sublimation_pressure(230.).unwrap().pressure,8.94735,4e-7,0.);
 assert_eq!(ice_ih_melting_pressure(273.16).unwrap().pressure,ICE_TRIPLE_P);assert_eq!(ice_ih_sublimation_pressure(273.16).unwrap().pressure,ICE_TRIPLE_P);
 for i in 0..=100{for k in [IceBoundaryKind::Melting,IceBoundaryKind::Sublimation]{let range=if k==IceBoundaryKind::Melting{251.165}else{50.};let t=range+(273.16-range)*i as f64/100.;let f=if k==IceBoundaryKind::Melting{ice_ih_melting_pressure}else{ice_ih_sublimation_pressure};let a=f(t).unwrap();let r=ice_ih_boundary_temperature(a.pressure,k).unwrap();close(r.state.t,t,0.,2e-12);assert!(r.bracket[0]<=r.state.t&&r.state.t<=r.bracket[1]);if i>0&&i<100{close((f(t+1e-4).unwrap().pressure-f(t-1e-4).unwrap().pressure)/2e-4,a.dpdt,2e-7,0.)}}}
}
#[test]
fn classifier_and_guards(){
 for(t,p,phase)in[(273.16,611.657,"triple-reference-band"),(260.,1e5,"ice-Ih"),(230.,1.,"vapour"),(270.,5e7,"liquid"),(300.,1e5,"liquid"),(300.,100.,"vapour"),(250.,0.,"unknown-outside-reference"),(250.,2e8,"unknown-outside-reference")]{assert_eq!(water_ice_phase_reference(t,p).unwrap().phase,phase)}
 assert!(iapws95_water_state(270.,1000.,WaterBranch::Liquid).is_err());assert!(iapws95_density_at_pressure(270.,1e5,WaterBranch::Liquid).is_err());assert!(iapws95_ice_boundary_density(265.,1e8,WaterBranch::Liquid).is_err());assert!(iapws95_ice_boundary_density(250.,2.,WaterBranch::Vapour).is_err());assert!(ice_ih_state(99.,1e5).is_err());
}
#[test]
fn gibbs_equality(){
 for(kind,temps)in[(IceBoundaryKind::Melting,vec![266.,270.,273.,273.152519,273.159999,273.16]),(IceBoundaryKind::Sublimation,vec![230.,250.,260.,273.15,273.16])]{for t in temps{
  let a=ice_ih_gibbs_coexistence(t,kind).unwrap();assert!(a.bracket[0]<=a.pressure&&a.pressure<=a.bracket[1]);assert!(a.delta_g.abs()<=1e-5);assert!(a.fluid_pressure_residual.abs()<=3e-5_f64.max(2e-11*a.pressure));close(a.latent_enthalpy,t*a.latent_entropy,1e-9,0.);close(a.dpdt,a.latent_enthalpy/(t*a.delta_v),1e-9,0.);assert!(if kind==IceBoundaryKind::Melting{a.dpdt<0.}else{a.dpdt>0.});close(a.pressure,a.reference_pressure,0.002,0.);assert_ne!(a.pressure,a.reference_pressure);
 }}
 let a=ice_ih_triple_comparison().unwrap();close(a.pressure,ICE_NUMERICAL_TRIPLE_P,1e-8,0.);assert!(a.liquid_minus_ice.abs()<1e-6&&a.vapour_minus_ice.abs()<1e-6&&a.liquid_minus_vapour.abs()<1e-6);
 close(ice_ih_gibbs_coexistence(273.152519,IceBoundaryKind::Melting).unwrap().pressure,101325.,6e-5,0.);
}
#[test]
fn high_precision_fixtures(){
 for line in include_str!("../../oracle/ice-ih-fixtures.txt").lines(){
  let p=line.split('|').collect::<Vec<_>>();let parse=|s:&str|s.split(',').map(|v|v.parse::<f64>().unwrap()).collect::<Vec<_>>();let x=parse(p[1]);let e=parse(p[2]);let t=x[0];
  if p[0]=="I"{let a=ice_ih_state(t,x[1]).unwrap();let v=[a.gibbs,a.gp,a.gt,a.gpp,a.gtp,a.gtt,a.enthalpy,a.helmholtz_energy,a.internal_energy,a.entropy,a.cp,a.density,a.expansion,a.pressure_coefficient,a.kappa_t,a.kappa_s];for(j,(a,b))in v.into_iter().zip(e).enumerate(){close(a,b,1e-9,if j==0||j==7{5e-8}else{0.})}}
  else if p[0]=="B"{let a=if x[1]==1.{ice_ih_melting_pressure(t)}else{ice_ih_sublimation_pressure(t)}.unwrap();for(a,b)in[a.pressure,a.dpdt,a.relative_pressure_uncertainty,a.log_pressure_ratio].into_iter().zip(e){close(a,b,1e-10,0.)}}
  else{let melt=x[1]==1.;let a=ice_ih_gibbs_coexistence(t,if melt{IceBoundaryKind::Melting}else{IceBoundaryKind::Sublimation}).unwrap();close(a.pressure,e[0],2e-10,if melt{0.003}else{1e-8});close(a.fluid.rho,e[1],1e-9,0.);close(a.ice.gibbs,e[2],2e-9,1e-5);close(a.fluid.gibbs,e[3],2e-9,1e-5);for(a,b)in[a.latent_enthalpy,a.latent_entropy,a.delta_v,a.dpdt].into_iter().zip(e[4..].iter().copied()){close(a,b,1e-8,0.)}}
 }
}
#[test]
fn dense_trace(){
 let mut points=vec![];let mut polished=0;
 for i in 0..=200{points.push((IceBoundaryKind::Melting,266.+(273.16-266.)*i as f64/200.));points.push((IceBoundaryKind::Sublimation,230.+(273.16-230.)*i as f64/200.));}
 for i in 1..=400{points.push((IceBoundaryKind::Melting,273.06+0.1*i as f64/400.));}
 for(k,t)in points{let a=ice_ih_gibbs_coexistence(t,k).unwrap();assert!(a.delta_g.abs()<=1e-5&&a.fluid_pressure_residual.abs()<=a.fluid_pressure_numerical_tolerance);assert!(a.fluid_density_bracket[0]<=a.fluid.rho&&a.fluid.rho<=a.fluid_density_bracket[1]);polished+=a.density_polish_count;if a.density_polish_count>0{println!("POLISHED,{:.17e},{:.17e},{:.17e},{:.17e}",t,a.pressure,a.fluid.rho,a.fluid_pressure_comparison_tolerance);}}
 println!("{polished} intermediate density polishes");
 for t in [273.06,273.0635,273.064,273.0735,273.0745,273.075]{assert!(ice_ih_gibbs_coexistence(t,IceBoundaryKind::Melting).unwrap().delta_g.abs()<=1e-5);}
}
#[test]
fn actual_temperature_inverse(){
 let a=ice_ih_gibbs_boundary_temperature(101325.,IceBoundaryKind::Melting).unwrap();close(a.t,273.1525192654,0.,2e-9);close(a.reference_temperature.unwrap(),273.15251907977,0.,2e-10);assert_ne!(a.t,a.reference_temperature.unwrap());assert_eq!(a.pressure,101325.);assert!(a.delta_g.abs()<=1e-5&&a.fluid_pressure_residual.abs()<=a.fluid_pressure_numerical_tolerance);println!("1-atm inverse T={:.17e} referenceT={:.17e} deltaG={:.17e} fluidDeltaP={:.17e}",a.t,a.reference_temperature.unwrap(),a.delta_g,a.fluid_pressure_residual);
 for(p,k)in[(1e7,IceBoundaryKind::Melting),(100.,IceBoundaryKind::Sublimation),(10.,IceBoundaryKind::Sublimation),(ICE_NUMERICAL_TRIPLE_P,IceBoundaryKind::Melting),(ICE_NUMERICAL_TRIPLE_P,IceBoundaryKind::Sublimation)]{
  let z=ice_ih_gibbs_boundary_temperature(p,k).unwrap();assert!(z.delta_g.abs()<=1e-5&&z.fluid_pressure_residual.abs()<=z.fluid_pressure_numerical_tolerance);assert!(z.temperature_bracket[0]<=z.t&&z.t<=z.temperature_bracket[1]);close(ice_ih_gibbs_coexistence(z.t,k).unwrap().pressure,p,2e-10,if k==IceBoundaryKind::Melting{0.004}else{1e-7});
 }
 assert!(ice_ih_gibbs_boundary_temperature(1.,IceBoundaryKind::Melting).is_err());assert!(ice_ih_gibbs_boundary_temperature(1e-10,IceBoundaryKind::Sublimation).is_err());
}
