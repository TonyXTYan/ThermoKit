use thermokit::{osmotic_membrane::Config,selective_membrane::*};
fn c()->SelectiveConfig{SelectiveConfig{solvent:Config{left_solute:0.02,right_solute:0.01,gravity:0.,..Config::default()},solute_mobility:0.001}}
fn close(x:f64,y:f64){assert!((x-y).abs()<=1e-6*x.abs().max(y.abs()).max(1e-14),"{x} != {y}")}
#[test]fn reference_fixtures(){let mut accepted=0;for l in include_str!("../../oracle/selective-membrane-fixtures.txt").lines(){
 let v:Vec<Vec<f64>>=l.split(';').map(|x|x.split(',').map(|y|y.parse().unwrap()).collect()).collect();let a=&v[0];let b=&v[1];
 let cfg=SelectiveConfig{solvent:Config{left_volume:a[0],right_volume:a[1],left_solute:a[2],right_solute:a[3],temperature:a[4],permeability:a[5],gravity:a[7],left_external_pressure:a[8],right_external_pressure:a[9],..Config::default()},solute_mobility:a[6]};
 let z=advance_selective_membrane(cfg,a[10],a[11],a[12]).unwrap();if z.status!="complete"{assert_eq!(z.elapsed,0.);assert_eq!(z.state.solvent_transfer,a[10]);assert_eq!(z.state.solute_transfer,a[11]);continue}
 accepted+=1;for(x,y)in [z.state.solvent_transfer,z.state.solute_transfer,z.solvent_energy_change.unwrap(),z.solute_energy_change.unwrap(),z.free_energy_change.unwrap()].into_iter().zip(b){close(x,*y)}
 }assert!(accepted>=175,"accepted {accepted}")}
#[test]fn continuation_and_limits(){let mut q=0.;let mut s=0.;for _ in 0..10{let z=advance_selective_membrane(c(),q,s,0.1).unwrap();assert_eq!(z.status,"complete");assert!(z.solvent_volume_change<0.&&z.solute_amount_change>0.&&z.free_energy_change.unwrap()<0.);q=z.state.solvent_transfer;s=z.state.solute_transfer;close(z.state.osmotic.left_volume+z.state.osmotic.right_volume,2.);close(z.state.osmotic.left_solute+z.state.osmotic.right_solute,0.03)}
 let z=advance_selective_membrane(SelectiveConfig{solute_mobility:0.,..c()},0.,0.,0.1).unwrap();assert_eq!(z.solute_amount_change,0.);
 let z=advance_selective_membrane(SelectiveConfig{solvent:Config{permeability:0.,..c().solvent},..c()},0.,0.,0.1).unwrap();assert_eq!(z.solvent_volume_change,0.);assert!(z.solute_amount_change>0.);
 let z=advance_selective_membrane(SelectiveConfig{solvent:Config{left_solute:0.01,..c().solvent},..c()},0.,0.,0.1).unwrap();assert_eq!(z.free_energy_change,Some(0.));
 let z=advance_selective_membrane(SelectiveConfig{solute_mobility:1e-30,..c()},0.,0.,0.1).unwrap();assert_eq!(z.status,"unresolved");assert_eq!(z.elapsed,0.);assert_eq!(z.state.solvent_transfer,0.);
 assert!(selective_membrane_state(SelectiveConfig{solvent:Config{left_solute:0.,..c().solvent},..c()},0.,0.).is_err());}
#[test]fn exact_stored_bounds(){
 let x=SelectiveConfig{solvent:Config{left_volume:1e-6,left_solute:1e-8,..c().solvent},..c()};assert!(selective_membrane_state(x,2f64.powi(-74),0.).is_err());assert!(selective_membrane_state(x,0.,0.).is_ok());
 let y=SelectiveConfig{solvent:Config{left_volume:1e6,..c().solvent},..c()};assert!(selective_membrane_state(y,-2f64.powi(-36),0.).is_err());assert!(selective_membrane_state(y,0.,0.).is_ok());
 let r=SelectiveConfig{solvent:Config{right_volume:1e-6,right_solute:1e-8,..c().solvent},..c()};assert!(selective_membrane_state(r,-2f64.powi(-74),0.).is_err());assert!(selective_membrane_state(r,0.,0.).is_ok());
 let u=SelectiveConfig{solvent:Config{right_volume:1e6,..c().solvent},..c()};assert!(selective_membrane_state(u,2f64.powi(-36),0.).is_err());
}
#[test]fn mirror_and_refinement(){
 let x=SelectiveConfig{solvent:Config{right_volume:1.7,left_solute:0.04,gravity:3.,left_external_pressure:103.,right_external_pressure:99.,..c().solvent},solute_mobility:0.01};
 let w=x.solvent;let m=SelectiveConfig{solvent:Config{left_volume:w.right_volume,right_volume:w.left_volume,left_solute:w.right_solute,right_solute:w.left_solute,left_external_pressure:w.right_external_pressure,right_external_pressure:w.left_external_pressure,..w},..x};
 let a=advance_selective_membrane(x,0.,0.,0.2).unwrap();let b=advance_selective_membrane(m,0.,0.,0.2).unwrap();assert_eq!(a.status,"complete");assert_eq!(b.status,"complete");assert_eq!(a.solvent_volume_change,-b.solvent_volume_change);assert_eq!(a.solute_amount_change,-b.solute_amount_change);assert_eq!(a.free_energy_change,b.free_energy_change);
 let mut previous=0.;for n in [5,10,20,40]{let mut q=0.;let mut s=0.;for _ in 0..n{let z=advance_selective_membrane(x,q,s,0.5/n as f64).unwrap();assert_eq!(z.status,"complete");q=z.state.solvent_transfer;s=z.state.solute_transfer}let err=(q+0.03172009140267666).hypot(s-0.007301539856048625);if previous!=0.{assert!(previous/err>1.8&&previous/err<2.1)}previous=err}
}
