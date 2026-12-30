use thermokit::canonical_thermodynamics::*;
fn vals(s:&str)->Vec<f64>{s.split(',').map(|v|v.parse().unwrap()).collect()}
fn near(a:f64,b:f64,name:&str){assert!(a.is_finite()&&(a-b).abs()<= (8.*f64::from_bits(1)).max(b.abs()*3e-10),"{name}: {a} vs {b}")}
fn compare(a:&[f64],b:&[f64],name:&str){assert_eq!(a.len(),b.len(),"{name}");for(i,(&x,&y))in a.iter().zip(b).enumerate(){near(x,y,&format!("{name}[{i}]"))}}
#[test]fn high_precision_fixtures(){
 let lines=include_str!("../../oracle/canonical-thermodynamics-fixtures.txt");assert_eq!(lines.lines().count(),65);
 for line in lines.lines(){let f:Vec<_>=line.split('|').collect();let v=vals(f[2]);let name=f[1];
  match f[0]{
   "C"=>{let es=vals(f[3]);let gs:Vec<u64>=f[4].split(',').map(|s|s.parse().unwrap()).collect();let levels=es.iter().zip(gs).map(|(&energy,degeneracy)|Level{energy,degeneracy}).collect::<Vec<_>>();let r=canonical_gibbs(&levels,v[0]).unwrap();
    compare(&[r.log_z.unwrap(),r.shifted_log_z,r.free_energy.unwrap(),r.free_energy_relative,r.mean_energy.unwrap(),r.mean_above_ground,r.variance,r.entropy,r.level_entropy,r.heat_capacity],&vals(f[5]),name);compare(&r.prob,&vals(f[6]),name);compare(&r.log_prob,&vals(f[7]),name);near(r.prob.iter().sum(),1.,name);}
   "E"=>{let r=einstein_canonical(v[0],v[1],3).unwrap();let p=&r.per_mode;compare(&[p.log_z.unwrap(),p.log_z_thermal,r.occupation,r.log_occupation,p.thermal_energy,p.zero_point_energy,p.mean_energy,p.thermal_free_energy,p.free_energy.unwrap(),p.entropy,p.heat_capacity],&vals(f[3]),name);near(r.total.heat_capacity,3.*p.heat_capacity,name);}
   "D"=>{let r=debye_capacity(v[0],v[1],4,2048).unwrap();near(r.per_atom,f[3].parse().unwrap(),name);near(r.heat_capacity,r.per_atom*4.,name);}
   "P"=>{let r=equilibrium_paramagnet(v[0],v[1],v[2],5).unwrap();let p=&r.per_spin;compare(&[p.log_z,r.prob_up,r.prob_down,r.log_prob_up,r.log_prob_down,p.magnetisation,p.mean_energy,p.entropy,p.heat_capacity,p.susceptibility,p.free_energy],&vals(f[3]),name);near(r.total.susceptibility,5.*p.susceptibility,name);}
   "K"=>{let r=canonical_variational_gap(&[Level{energy:0.,degeneracy:1},Level{energy:0.,degeneracy:1}],v[0],&v[1..]).unwrap();compare(&[r.divergence,r.gap],&vals(f[3]),name);assert!(r.divergence>0.);}
   "A"=>{let expected=vals(f[3]);assert_ne!(expected[0],0.);if name.contains("canonical"){let r=canonical_gibbs(&[Level{energy:v[0],degeneracy:2}],v[1]).unwrap();assert!(!r.absolute_resolved);assert!(r.log_z.is_none()&&r.free_energy.is_none());near(r.shifted_log_z,expected[2],name);near(r.free_energy_relative,expected[3],name);}else{let r=einstein_canonical(v[0],v[1],1).unwrap().per_mode;assert!(!r.absolute_resolved);assert!(r.log_z.is_none()&&r.free_energy.is_none());near(r.log_z_thermal,expected[2],name);near(r.thermal_free_energy,expected[3],name);}}
   "T"=>{let mut levels=vec![Level{energy:0.,degeneracy:1}];levels.extend(vec![Level{energy:1.,degeneracy:1};1023]);let a=canonical_gibbs(&levels,v[0]).unwrap();let b=canonical_gibbs(&[Level{energy:0.,degeneracy:1},Level{energy:1.,degeneracy:1023}],v[0]).unwrap();assert!(a.mean_above_ground>0.&&a.variance>0.&&a.heat_capacity>0.);compare(&[a.mean_above_ground,a.variance,a.entropy,a.heat_capacity],&vals(f[3])[..4],name);compare(&[a.mean_above_ground,a.variance,a.entropy,a.heat_capacity],&[b.mean_above_ground,b.variance,b.entropy,b.heat_capacity],name);}
   "N"=>{let expected=vals(f[3]);let actual=if name.contains("Debye"){vec![debye_capacity(v[0],v[1],v[2]as u32,2048).unwrap().heat_capacity]}else if name.contains("Einstein"){let r=einstein_canonical(v[0],v[1],v[2]as u32).unwrap().total;vec![r.thermal_energy,r.thermal_free_energy,r.entropy,r.heat_capacity]}else{let r=equilibrium_paramagnet(v[0],1.,v[1],v[2]as u32).unwrap().total;vec![r.entropy,r.heat_capacity,r.susceptibility]};for (&a,&b)in actual.iter().zip(&expected){if b!=0.{assert_ne!(a,0.,"{name} recovered tail")}near(a,b,name);}}
   _=>panic!("Unexpected fixture"),

  }
 }
}
#[test]fn legacy_and_invariants(){
 for t in [0.01,0.1,1.,10.,100.,1000.,1e6]{for g in [1,3,9]{
  let levels=(0..6).map(|i|Level{energy:i as f64,degeneracy:if i==1{g}else{1}}).collect::<Vec<_>>();let r=canonical_gibbs(&levels,t).unwrap();let old=thermokit::statistics::canonical(t,1.,g as f64).unwrap();
  near(r.z.unwrap(),old[0],"legacy Z");near(r.mean_energy.unwrap(),old[1],"legacy U");near(r.heat_capacity,old[2],"legacy Cv");
 }}
 let levels=[Level{energy:-3.,degeneracy:2},Level{energy:0.,degeneracy:3},Level{energy:2.,degeneracy:1}];let t=0.8;let a=canonical_gibbs(&levels,t).unwrap();let b=canonical_gibbs(&levels.map(|l|Level{energy:l.energy+16.,..l}),t).unwrap();compare(&a.prob,&b.prob,"shift");near(b.free_energy.unwrap()-a.free_energy.unwrap(),16.,"shift F");near(a.entropy,b.entropy,"S");near(a.heat_capacity,b.heat_capacity,"Cv");
 let r=synthetic_softmax(&[10002.,10002.,10000.],0.5).unwrap();let s=synthetic_softmax(&[2.,2.,0.],0.5).unwrap();compare(&r.prob,&s.prob,"logit shift");near(r.formal_free_energy.unwrap()-s.formal_free_energy.unwrap(),-10000.,"F");near(r.prob[0],r.prob[1],"ties");
 let r=synthetic_softmax(&[1e120,1e120,-1e120],1e-120).unwrap();compare(&r.prob,&[0.5,0.5,0.],"extreme");near(r.entropy,std::f64::consts::LN_2,"entropy");
 let eq=canonical_variational_gap(&levels,t,&a.prob).unwrap();assert!(eq.gap<1e-14);let other=canonical_variational_gap(&levels,t,&[0.,0.,1.]).unwrap();near(other.trial_free_energy.unwrap(),2.,"trial");
 let q=sample_canonical(&a.prob,100000,123456789).unwrap();assert_eq!(q,sample_canonical(&a.prob,100000,123456789).unwrap());for(&n,&p)in q.0.iter().zip(&a.prob){assert!((n as f64-100000.*p).abs()<5.*(100000.*p*(1.-p)).sqrt()+2.)}assert_eq!(q.0.iter().sum::<u32>(),100000);assert_eq!(sample_canonical(&[0.,1.,0.],100,1).unwrap().0,vec![0,100,0]);
}
#[test]fn derivatives_and_extremes(){
 let levels=[Level{energy:-2.,degeneracy:2},Level{energy:1.,degeneracy:3},Level{energy:4.,degeneracy:1}];let t=2.;let dt=1e-5;let a=canonical_gibbs(&levels,t).unwrap();let lo=canonical_gibbs(&levels,t-dt).unwrap();let hi=canonical_gibbs(&levels,t+dt).unwrap();assert!(((hi.mean_energy.unwrap()-lo.mean_energy.unwrap())/(2.*dt)-a.heat_capacity).abs()<1e-9);assert!((-(hi.free_energy.unwrap()-lo.free_energy.unwrap())/(2.*dt)-a.entropy).abs()<1e-9);
 let e=einstein_canonical(1.,t,3).unwrap();let em=einstein_canonical(1.,t-dt,3).unwrap();let ep=einstein_canonical(1.,t+dt,3).unwrap();assert!(((ep.total.mean_energy-em.total.mean_energy)/(2.*dt)-e.total.heat_capacity).abs()<1e-9);near(einstein_canonical(1.,1e8,3).unwrap().total.heat_capacity,3.,"high T");
 let pop=oscillator_population(1.,t,10).unwrap();near(pop.prob.iter().sum::<f64>()+pop.tail,1.,"population");
 for x in [1.,5.,20.,100.]{let r=debye_capacity(x,1.,1,8192).unwrap();let a=debye_capacity(x,1.,1,32).unwrap();let b=debye_capacity(x,1.,1,256).unwrap();assert!((b.per_atom-r.per_atom).abs()<=(a.per_atom-r.per_atom).abs()+1e-14);}
 let s=equilibrium_paramagnet(0.4,2.,t,3).unwrap();let m=equilibrium_paramagnet(-0.4,2.,t,3).unwrap();near(s.total.magnetisation,-m.total.magnetisation,"odd M");near(s.total.entropy,m.total.entropy,"even S");near(s.total.heat_capacity,m.total.heat_capacity,"even Cv");let sm=equilibrium_paramagnet(0.4-dt,2.,t,3).unwrap();let sp=equilibrium_paramagnet(0.4+dt,2.,t,3).unwrap();assert!(((sp.total.magnetisation-sm.total.magnetisation)/(2.*dt)-s.total.susceptibility).abs()<1e-8);
 for b in [0.,-1.,f64::INFINITY,f64::NAN,1e-121]{assert!(canonical_gibbs(&levels,b).is_err());}
 assert!(canonical_gibbs(&[],1.).is_err());assert!(canonical_gibbs(&[Level{energy:0.,degeneracy:0}],1.).is_err());assert!(canonical_gibbs(&[Level{energy:f64::NAN,degeneracy:1}],1.).is_err());assert!(synthetic_softmax(&[0.,f64::INFINITY],1.).is_err());assert!(sample_canonical(&[0.4,0.4],1,1).is_err());assert!(sample_canonical(&[1.],1,0).is_err());assert!(einstein_canonical(0.,1.,1).is_err());assert!(oscillator_population(1.,1.,1024).is_err());assert!(debye_capacity(1.,1.,1,33).is_err());assert!(equilibrium_paramagnet(1.,0.,1.,1).is_err());
 let r=canonical_gibbs(&[Level{energy:0.,degeneracy:1},Level{energy:800e100,degeneracy:1}],1e100).unwrap();assert_eq!(r.prob[1],0.);assert!(r.free_energy_relative<0.&&r.mean_above_ground>0.&&r.variance>0.);
}
