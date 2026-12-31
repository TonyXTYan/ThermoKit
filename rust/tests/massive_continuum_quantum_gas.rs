use thermokit::massive_continuum_quantum_gas::*;
fn close(a:f64,b:f64,r:f64,abs:f64){assert!((a-b).abs()<=abs.max(r*b.abs()),"{a} != {b}")}
#[test]
fn classical_normalization_and_response(){
 for d in 1..=3{let a=continuum_quantum_gas(ContinuumStatistics::Boltzmann,d,-20.).unwrap();close(a.number_density_reduced,(-20_f64).exp(),1e-10,0.);close(a.pressure_reduced,a.number_density_reduced,1e-10,0.);close(a.energy_density_reduced,d as f64/2.*a.pressure_reduced,1e-10,0.);assert!(a.dilute_classical);
 for stat in [ContinuumStatistics::Bose,ContinuumStatistics::Fermi]{let b=continuum_quantum_gas(stat,d,-20.).unwrap();close(b.number_density_reduced,a.number_density_reduced,2e-9,0.);close(b.pressure_reduced,a.pressure_reduced,2e-9,0.);
 let h=1e-4;let lo=continuum_quantum_gas(stat,d,-1.-h).unwrap();let hi=continuum_quantum_gas(stat,d,-1.+h).unwrap();let v=continuum_quantum_gas(stat,d,-1.).unwrap();close((hi.number_density_reduced-lo.number_density_reduced)/(2.*h),v.number_response_reduced.unwrap(),1e-7,0.);close(v.entropy_identity_residual,0.,0.,1e-12);}
 let a=continuum_quantum_gas(ContinuumStatistics::Boltzmann,d,80.).unwrap();assert!(a.entropy_density_reduced<0.&&!a.dilute_classical);}
}
#[test]
fn saturation(){let a=continuum_bose_critical_reference();close(a.number_density_reduced,2.612375348685488,1e-10,0.);close(a.pressure_reduced,1.3414872572509172,1e-10,0.);assert_eq!(a.number_response_reduced,None);
 let b=solve_continuum_density(ContinuumStatistics::Bose,3,4.).unwrap();assert_eq!(b.status,"condensed-thermodynamic-limit");assert_eq!(b.eta,Some(0.));let g=b.gas.unwrap();close(g.condensed_density_reduced,4.-a.number_density_reduced,1e-10,0.);close(g.condensed_fraction,1.-a.number_density_reduced/4.,1e-10,0.);assert_eq!(g.pressure_reduced,a.pressure_reduced);assert_eq!(g.number_response_reduced,None);
 assert_eq!(solve_continuum_density(ContinuumStatistics::Bose,3,a.number_density_reduced).unwrap().status,"critical-reference");
 for n in [a.number_density_reduced-1e-12,a.number_density_reduced+1e-12]{assert_eq!(solve_continuum_density(ContinuumStatistics::Bose,3,n).unwrap().status,"unresolved");}
 for d in [1,2]{let s=solve_continuum_density(ContinuumStatistics::Bose,d,4.).unwrap();assert_eq!(s.status,"resolved-normal");assert!(s.eta.unwrap()<0.);if d==2{close(s.eta.unwrap(),(-(-4_f64).exp()).ln_1p(),1e-10,0.);}assert_eq!(s.gas.unwrap().condensed_density_reduced,0.);}
 assert_eq!(solve_continuum_density(ContinuumStatistics::Bose,2,80.).unwrap().status,"unresolved");
 for d in 1..=3{assert!(continuum_quantum_gas(ContinuumStatistics::Bose,d,0.).is_err());}
}
#[test]
fn physical_projection(){let mass=6.646476e-27;let temperature=1e-6;let kt=1.380649e-23*temperature;let lambda=6.62607015e-34/(2.*std::f64::consts::PI*mass*kt).sqrt();let p=PhysicalGasInput{mass,temperature,degeneracy:2};let stat=ContinuumStatistics::Fermi;
 for d in 1..=3{let x=continuum_quantum_gas_si(stat,d,1.,p).unwrap();let f=2./lambda.powi(d as i32);close(x.thermal_wavelength,lambda,1e-10,0.);close(x.number_density,f*x.gas.number_density_reduced,1e-10,0.);close(x.pressure,f*kt*x.gas.pressure_reduced,1e-10,0.);assert_eq!(x.pressure_unit,["","J/m^1","J/m^2","Pa"][d as usize]);
 let y=solve_continuum_density_si(stat,d,x.number_density,p).unwrap();assert_eq!(y.reduced.status,"resolved-normal");close(y.reduced.eta.unwrap(),1.,1e-10,0.);
 let a=continuum_energy_distribution(stat,d,1.,3.).unwrap();let b=continuum_energy_distribution_si(stat,d,1.,3.*kt,p).unwrap();close(b.density_of_states,f/kt*a.density_of_states_reduced,1e-10,0.);close(b.number_distribution,f/kt*a.number_distribution_reduced,1e-10,0.);}
 assert!(continuum_energy_distribution(ContinuumStatistics::Bose,1,-1.,0.).unwrap().singular_endpoint);assert_eq!(continuum_energy_distribution(ContinuumStatistics::Bose,3,-1.,0.).unwrap().density_of_states_reduced,0.);
 assert!(continuum_quantum_gas_si(stat,3,10.,PhysicalGasInput{mass:1e-35,temperature:1e9,degeneracy:1}).is_err());assert!(continuum_quantum_gas(stat,4,1.).is_err());assert!(continuum_quantum_gas(ContinuumStatistics::Bose,2,-1e-20).is_err());
}
#[test]
fn polylog_references(){let mut n=0;for line in include_str!("../../oracle/massive-continuum-fixtures.txt").lines(){
 let p=line.split('|').collect::<Vec<_>>();let stat=match p[1]{"bose"=>ContinuumStatistics::Bose,"fermi"=>ContinuumStatistics::Fermi,_=>ContinuumStatistics::Boltzmann};let d=p[2].parse::<u32>().unwrap();let parse=|v:&str|v.split(',').map(|v|v.parse::<f64>().unwrap()).collect::<Vec<_>>();let x=parse(p[3]);let y=parse(p[4]);
 match p[0]{"G"=>{let a=continuum_quantum_gas(stat,d,x[0]).unwrap();let v=[a.number_density_reduced,a.pressure_reduced,a.energy_density_reduced,a.entropy_density_reduced,a.number_response_reduced.unwrap()];for i in 0..v.len(){close(v[i],y[i],1e-9,1e-100);}},
 "R"=>{let a=solve_continuum_density(stat,d,x[0]).unwrap();assert_eq!(a.status,"resolved-normal");close(a.eta.unwrap(),y[0],1e-9,8.*a.eta_estimate_uncertainty.unwrap());close(a.gas.unwrap().number_density_reduced,x[0],3e-14,0.);},
 _=>{let a=continuum_quantum_gas(stat,d,x[0]).unwrap();for i in 0..4{assert!(a.tail_upper.unwrap()[i]>=y[i]*(1.-1e-12));}}}
 n+=1;}assert_eq!(n,390);}

#[test]
fn dilute_bose_and_si_guard(){for(d,eta)in[(2,-77.4013707600534),(2,-74.50846178457141),(1,-77.93074762448668)]{let a=continuum_quantum_gas(ContinuumStatistics::Bose,d,eta).unwrap();let b=solve_continuum_density(ContinuumStatistics::Bose,d,a.number_density_reduced).unwrap();assert_eq!(b.status,"resolved-normal");close(b.eta.unwrap(),eta,1e-14,0.);close(b.gas.unwrap().number_density_reduced,a.number_density_reduced,3e-14,0.);}
 let p=PhysicalGasInput{mass:9.11e-31,temperature:300.,degeneracy:2};let a=continuum_quantum_gas_si(ContinuumStatistics::Fermi,2,0.,p).unwrap();let b=solve_continuum_density_si(ContinuumStatistics::Fermi,2,a.number_density,p).unwrap();assert_eq!(a.chemical_potential,Some(0.));assert_eq!(b.reduced.authoritative_eta,None);assert_eq!(b.authoritative_chemical_potential,None);assert!(b.chemical_potential_estimate_uncertainty.unwrap()>0.);let g=b.gas.unwrap();assert_eq!(g.chemical_potential,None);assert!(g.raw_chemical_potential.is_finite());}
