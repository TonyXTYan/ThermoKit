use thermokit::virtual_drinking_bird::*;
fn close(a:f64,b:f64){assert!((a-b).abs()<=1e-13_f64.max(1e-10*b.abs()),"{a} != {b}")}
#[test]
fn thermal(){
 let a=virtual_bird_thermal_node(1.7,1.,2.,0.8,0.3,0.4).unwrap();let z: f64=0.8*0.4/2.;let eq=1.-0.3/0.8;let t=eq+(1.7-eq)*(-z).exp();close(a.temperature,t);close(a.ambient_heat,2.*(t-1.7)+0.12);close(a.evaporation_out,0.12);assert!(a.sensible_entropy_production>0.);
 let b=virtual_bird_thermal_node(1.,1.,1.,0.,0.2,0.5).unwrap();close(b.temperature,0.9);assert_eq!(b.ambient_heat,0.);assert_eq!(b.sensible_entropy_production,0.);
 let z=virtual_bird_thermal_node(1.,1.,1.,5.,0.,1.).unwrap();assert_eq!(z.temperature,1.);assert_eq!(z.ambient_heat,0.);assert_eq!(z.sensible_entropy_production,0.);
}
#[test]
fn reversible(){
 let a=virtual_bird_reversible_drive(0.8,1.2,1.5,2.,3.,2.,0.3).unwrap();let e=1.5*2./3.5*(1.2_f64/0.8).ln()*(-(-3_f64*0.3*0.8).exp_m1());close(a.entropy_transfer,e);close(a.head,0.8*(e/1.5).exp());close(a.body,1.2*(-e/2.).exp());close(a.work_stored,1.5*(0.8-a.head)+2.*(1.2-a.body));close(a.entropy_residual,0.);
 assert_eq!(virtual_bird_reversible_drive(1.,1.,1.,1.,1.,1.,0.1).unwrap().work_stored,0.);assert_eq!(virtual_bird_pressure_reference(1.,1.,2.).unwrap().pressure_difference,0.);
 let tiny=virtual_bird_reversible_drive(1.,1.+2_f64.powi(-40),1.5,2.,3.,2.,0.3).unwrap();assert_eq!(tiny.work_stored,0.);assert_eq!(tiny.status,"under-resolved-drive");
}
#[test]
fn inventory(){
 let c=BirdConfig{evaporation_rate:0.5,latent_cost:1.,relative_humidity:0.,drive_rate:0.,..BirdConfig::default()};let s=virtual_bird_initial(c,1.,1.,0.02).unwrap();let a=virtual_bird_step(c,s,0.1).unwrap();assert_eq!(a.state.wet,0.);close(a.ledger.evaporated,0.02);close(a.ledger.evaporation_out,0.02);let wet=virtual_bird_thermal_node(1.,1.,1.,0.8,0.5,0.04).unwrap();let dry=virtual_bird_thermal_node(wet.temperature,1.,1.,0.8,0.,0.06).unwrap();close(a.state.head,dry.temperature);close(a.ledger.energy_residual,0.);
 for c in [BirdConfig{relative_humidity:1.,..BirdConfig::default()},BirdConfig{evaporation_rate:0.,..BirdConfig::default()}]{let z=virtual_bird_trace(c,virtual_bird_initial(c,1.,1.,10.).unwrap(),0.1,100).unwrap();assert!(z.events.is_empty());assert_eq!(z.totals.evaporation_out,0.);}
 let c=BirdConfig{evaporation_rate:1e-20,..BirdConfig::default()};let z=virtual_bird_step(c,virtual_bird_initial(c,1.,1.,10.).unwrap(),0.1).unwrap();assert_eq!(z.ledger.evaporation_out,0.);assert_eq!(z.state.wet,10.);assert!(z.ledger.inventory_under_resolved);
}
#[test]
fn hybrid_and_refine(){
 let c=BirdConfig::default();let s=virtual_bird_initial(c,1.,1.,0.5).unwrap();let a=virtual_bird_trace(c,s,0.05,800).unwrap();let b=virtual_bird_trace(c,s,0.05,800).unwrap();assert_eq!(a.frames,b.frames);assert_eq!(a.events,b.events);assert_eq!(a.final_state.wet,0.);assert!(a.events.len()>2);
 let mut prior=s.wet;for f in &a.frames{assert!(f.wet>=0.&&f.wet<=prior);prior=f.wet;}
 for e in &a.events{assert!(e.bracket[0]<=e.time&&e.time<=e.bracket[1]);if e.kind==EventKind::Tip{close(e.released,e.work_out+e.damping_out);assert!(e.released>=c.tip_energy)}else{assert_eq!(e.released,0.)}}
 assert!(a.events.windows(2).all(|v|v[0].kind!=v[1].kind));close(a.totals.inventory_residual,0.);close(a.totals.energy_residual,0.);
 let mut times=vec![];for h in [0.1,0.05,0.025,0.0125]{let a=virtual_bird_trace(c,virtual_bird_initial(c,1.,1.,1.).unwrap(),h,(4./h)as usize).unwrap();times.push(a.events.iter().find(|e|e.kind==EventKind::Tip).unwrap().time);}assert!((times[3]-times[2]).abs()<0.06);
 assert!(virtual_bird_step(c,s,0.21).is_err());
}
