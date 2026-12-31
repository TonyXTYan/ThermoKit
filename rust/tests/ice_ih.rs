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
