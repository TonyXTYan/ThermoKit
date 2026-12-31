use thermokit::fixed_n_quantum_canonical::*;
fn level(energy:f64,degeneracy:u32)->CanonicalLevel{CanonicalLevel{energy,degeneracy}}
fn close(a:Option<f64>,b:f64,r:f64,abs:f64){if let Some(a)=a{assert!((a-b).abs()<=abs.max(r*b.abs()),"{a} != {b}")}}
#[test]
fn combinatorics(){for (stat,z,v) in [(CanonicalStatistics::Bose,6_f64,5./9.),(CanonicalStatistics::Fermi,3.,2./9.),(CanonicalStatistics::Boltzmann,4.5,4./9.)]{
 let a=fixed_n_canonical_gas(stat,&[level(0.,1),level(0.,2)],2,1.).unwrap();assert!(a.relative_log_partition.is_some());close(a.relative_log_partition,z.ln(),1e-10,0.);close(Some(a.mean_occupation[0]),2./3.,1e-10,0.);close(Some(a.variance_occupation[0]),v,1e-10,0.);close(a.covariance_occupation[0][1],-v,1e-10,0.);assert_eq!(a.heat_capacity_over_kb,Some(0.));}
 let a=fixed_n_canonical_gas(CanonicalStatistics::Fermi,&[level(0.,2),level(1.,3)],5,1.).unwrap();assert_eq!(a.mean_occupation,vec![2.,3.]);assert_eq!(a.variance_occupation,vec![0.,0.]);assert_eq!(a.heat_capacity_over_kb,Some(0.));
}
#[test]
fn limits(){let a=fixed_n_canonical_gas(CanonicalStatistics::Boltzmann,&[level(0.,1),level(0.,1)],3,1.).unwrap();close(Some(a.variance_occupation[0]),0.75,1e-10,0.);close(a.covariance_occupation[0][1],-0.75,1e-10,0.);let b=fixed_n_canonical_gas(CanonicalStatistics::Bose,&[level(0.,1),level(300.,1)],1,1.).unwrap();assert!(b.relative_log_partition.unwrap()>0.);close(b.relative_log_partition,(-300_f64).exp().ln_1p(),1e-10,0.);close(Some(b.mean_occupation[1]),(-300_f64).exp(),1e-10,0.);assert!(b.heat_capacity_over_kb.unwrap()>0.);}
#[test]
fn errors_and_shift(){let stat=CanonicalStatistics::Fermi;let l=[level(0.,1),level(1.,1)];assert!(fixed_n_canonical_gas(stat,&l,3,1.).is_err());assert!(fixed_n_canonical_gas(stat,&l,1,0.).is_err());assert!(fixed_n_canonical_gas(stat,&[level(0.,1),level(1e-60,1)],1,1.).is_err());assert!(fixed_n_canonical_gas(stat,&[level(0.,1),level(301.,1)],1,1.).is_err());let a=fixed_n_canonical_gas(stat,&l,1,1.).unwrap();let b=fixed_n_canonical_gas(stat,&[level(10.,1),level(11.,1)],1,1.).unwrap();close(a.relative_log_partition,b.relative_log_partition.unwrap(),1e-10,0.);close(b.mean_energy,a.mean_energy.unwrap()+10.,1e-10,0.);}
#[test]
fn references(){let(mut count,mut logs,mut cv)=(0,0,0);
 for line in include_str!("../../oracle/fixed-n-canonical-fixtures.txt").lines(){let p=line.split('|').collect::<Vec<_>>();let s=match p[0]{"bose"=>CanonicalStatistics::Bose,"fermi"=>CanonicalStatistics::Fermi,_=>CanonicalStatistics::Boltzmann};let parse=|v:&str|v.split(',').map(|v|v.parse::<f64>().unwrap()).collect::<Vec<_>>();let x=parse(p[1]);let y=parse(p[2]);let levels=x[2..].chunks_exact(2).map(|v|level(v[0],v[1]as u32)).collect::<Vec<_>>();let a=fixed_n_canonical_gas(s,&levels,x[0]as usize,x[1]).unwrap();
 let mut got=vec![a.relative_log_partition,a.absolute_log_partition,a.mean_energy,Some(a.mean_energy_over_kt_above_reference),a.heat_capacity_over_kb,a.entropy_over_kb];got.extend(a.mean_occupation.iter().copied().map(Some));got.extend(a.variance_occupation.iter().copied().map(Some));got.extend(a.covariance_occupation.iter().flatten().copied());
 for(i,v)in got.iter().enumerate(){close(*v,y[i],1e-7,1e-220)}close(Some(a.count_residual),0.,0.,1e-10);for v in a.covariance_row_residual{close(v,0.,0.,1e-10)}count+=1;logs+=a.relative_log_partition.is_some()as usize;cv+=a.heat_capacity_over_kb.is_some()as usize;
 }
 assert_eq!(count,198);assert!(logs>190&&cv>190);
}
#[test]
fn rare_fermi_holes(){let levels=[level(0.,1),level(50.,1),level(50.+1e-12,1)];let stat=CanonicalStatistics::Fermi;let a=fixed_n_canonical_gas(stat,&levels,2,1.).unwrap();
 assert!(a.covariance_occupation[0][1].is_some()&&a.covariance_occupation[0][2].is_some());
 close(a.covariance_occupation[0][1],-4.821874619904963e-23,1e-12,0.);close(a.covariance_occupation[0][2],-4.8218746199097946e-23,1e-12,0.);close(a.heat_capacity_over_kb,2.41093981928872e-19,1e-8,0.);
 for perm in [[1,2,0],[2,0,1],[2,1,0],[1,0,2],[0,2,1]]{let b=fixed_n_canonical_gas(stat,&perm.map(|i|levels[i]),2,1.).unwrap();for i in 0..3{for j in 0..3{close(b.covariance_occupation[i][j],a.covariance_occupation[perm[i]][perm[j]].unwrap(),1e-10,0.);}}}
}
#[test]
fn free_energy_physical_scale(){for e in [1e-300,-1e-300,1e-224,-1e-224,0.]{let a=fixed_n_canonical_gas(CanonicalStatistics::Fermi,&[level(e,1)],1,1e100).unwrap();assert_eq!(a.free_energy,Some(e));assert_eq!(a.mean_energy,Some(e));assert_eq!(a.absolute_log_partition,if e==0.{Some(0.)}else{None});assert_eq!(a.entropy_over_kb,Some(0.));}}
