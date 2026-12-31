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
#[test]
fn stiff_and_cancel(){
 for t in [0.25,0.5,2.]{let a=virtual_bird_thermal_node(t,1.,0.1,10.,0.,1.).unwrap();let e=0.1*(1_f64/t).ln()-0.1*(1.-t);assert!((a.sensible_entropy_production-e).abs()<=1e-8*e.abs());}
 let a=virtual_bird_thermal_node(0.9,1.,1.,1.,0.1,1.).unwrap();assert!((a.temperature_change+1.75448699687596e-17).abs()<1e-29);
 let b=virtual_bird_thermal_node(0.6359337415592987,1.1964915324933827,8.45754946009256,2.4076283178028838e-11,1.3496148112179292e-11,5.706101079578526e-7).unwrap();assert!((b.temperature_change+1.58430e-37).abs()<5e-6*1.58430e-37);
 let q=virtual_bird_thermal_node(1.1,1.,1.,1.,0.17182818284590465,1.).unwrap();assert_eq!(q.authoritative_ambient_heat,None);assert!(!q.ambient_heat_resolved);
}
#[test]
fn high_precision_fixtures(){
 let rel=|a:f64,b:f64,r:f64,floor:f64|assert!((a-b).abs()<=floor.max(r*b.abs()),"{a} != {b}");
 for line in include_str!("../../oracle/virtual-bird-fixtures.txt").lines(){
  let p=line.split('|').collect::<Vec<_>>();let parse=|s:&str|s.split(',').map(|v|v.parse::<f64>().unwrap()).collect::<Vec<_>>();let x=parse(p[1]);let y=parse(p[2]);
  if p[0]=="T"{let a=virtual_bird_thermal_node(x[0],x[1],x[2],x[3],x[4],x[5]).unwrap();rel(a.temperature,y[0],1e-12,0.);rel(a.temperature_change,y[1],1e-9,1e-90);if a.ambient_heat_resolved{rel(a.ambient_heat,y[2],1e-7,1e-90)}rel(a.evaporation_out,y[3],1e-12,0.);rel(a.sensible_entropy_production,y[4],1e-8,1e-90);}
  else if p[0]=="H"{let c=BirdConfig{ambient:x[0],relative_humidity:x[1],head_capacity:x[2],body_capacity:x[3],head_conductance:x[4],body_conductance:x[5],evaporation_rate:x[6],latent_cost:x[7],drive_rate:x[8],pressure_sensitivity:x[9],tip_energy:x[10],dwell:x[11],damping:x[12]};
   let a=virtual_bird_trace(c,virtual_bird_initial(c,x[13],x[14],x[15]).unwrap(),x[16],x[17] as usize).unwrap();let f=a.final_state;let l=a.totals;
   for (i,v) in [f.head,f.body,f.wet,f.lift,f.time,f.dwell_remaining,l.ambient_heat_head,l.ambient_heat_body,l.evaporation_out,l.evaporated,l.work_out,l.damping_out].iter().enumerate(){rel(*v,y[i],if i==6||i==7{5e-4}else{2e-5},1e-9);}
   let tips=a.events.iter().filter(|e|e.kind==EventKind::Tip).collect::<Vec<_>>();assert_eq!(tips.len(),y[12] as usize);assert_eq!(a.events.iter().filter(|e|e.kind==EventKind::Reset).count(),y[13] as usize);
   for(i,v)in y[14..].iter().enumerate(){rel(tips[i].time,*v,0.,1e-8);}
  }
  else{let a=virtual_bird_reversible_drive(x[0],x[1],x[2],x[3],x[4],x[5],x[6]).unwrap();rel(a.analytic_work,y[2],1e-9,1e-90);if a.status=="resolved-drive"{rel(a.head,y[0],1e-12,0.);rel(a.body,y[1],1e-12,0.);rel(a.work_stored,y[2],1.1e-7,1e-90);rel(a.entropy_transfer,y[3],1e-10,1e-90)}else{assert_eq!(a.work_stored,0.)}}
 }
}

#[test]
fn wet_dry_bath_cancellation(){let c=BirdConfig{ambient:1.,head_capacity:1.,body_capacity:1.,head_conductance:1.,body_conductance:0.,evaporation_rate:1.,relative_humidity:0.,latent_cost:1.,drive_rate:0.,..BirdConfig::default()};let s=virtual_bird_initial(c,1.06,1.,0.1).unwrap();let dt=0.12157402024413859;let a=virtual_bird_step(c,s,dt).unwrap();let b=virtual_bird_trace(c,s,dt,1).unwrap();assert!(a.ledger.ambient_head_unresolved&&b.totals.ambient_head_unresolved);assert_eq!(a.ledger.authoritative_ambient_heat_head,None);assert_eq!(b.totals.authoritative_ambient_heat_head,None);assert_eq!(b.totals.partial_entropy_production,b.totals.sensible_entropy_production+b.totals.damping_entropy_production);}
