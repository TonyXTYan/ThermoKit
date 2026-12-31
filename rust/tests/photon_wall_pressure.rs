use thermokit::photon_wall_pressure::*;
fn p(position:[f64;3],direction:[f64;3],energy:f64)->Photon{Photon{position,direction,energy}}
fn close(a:f64,b:f64,r:f64,abs:f64){assert!((a-b).abs()<=abs.max(r*b.abs()),"{a} != {b}")}
#[test]
fn endpoints_and_corner(){let l=[1.;3];let ph=p([0.25,0.5,0.5],[1.,0.,0.],2.);let a=virtual_photon_fold(l,ph,0.75).unwrap();assert_eq!(a.counts,[0,1,0,0,0,0]);assert_eq!(a.photon.position,[1.,0.5,0.5]);assert_eq!(a.photon.direction,[-1.,0.,0.]);assert_eq!(a.exact_boundary,[true,false,false]);let b=virtual_photon_fold(l,a.photon,1.).unwrap();let c=virtual_photon_fold(l,ph,1.75).unwrap();assert_eq!(b.photon,c.photon);for i in 0..6{assert_eq!(c.counts[i],a.counts[i]+b.counts[i]);}assert_eq!(c.momentum_residual,[0.;3]);
 let v=std::f64::consts::FRAC_1_SQRT_2;let d=virtual_photon_fold(l,p([1.-v,1.-v,0.5],[v,v,0.],1.),1.).unwrap();assert_eq!(d.counts,[0,1,0,1,0,0]);assert_eq!(d.photon.position,[1.,1.,0.5]);assert!(virtual_photon_fold(l,p([1.,0.5,0.5],[1.,0.,0.],1.),1.).is_err());assert!(virtual_photon_fold(l,p([0.5;3],[1.,0.,0.],1.),0.49999999999999994).is_err());let z=virtual_photon_pressure(l,&[ph],0.).unwrap();assert_eq!(z.pressure,None);assert_eq!(z.finite_window_envelope,None);assert_eq!(z.energy_change,0.);
}
#[test]
fn signed_exact_aggregate(){let a=virtual_photon_pressure([1.;3],&[p([0.75,0.5,0.5],[1.,0.,0.],1e6),p([0.25,0.5,0.5],[-1.,0.,0.],1e6),p([0.75,0.5,0.5],[1.,0.,0.],1e-20)],0.5).unwrap();close(a.net_wall_momentum[0],2e-20,1e-14,0.);close(a.photon_momentum_change[0],-2e-20,1e-14,0.);assert_eq!(a.momentum_residual,[0.;3]);
 let b=virtual_photon_pressure([0.001;3],&[p([0.0005;3],[1.,0.,0.],f64::from_bits(1))],0.001).unwrap();assert!(b.isotropic_conditional_se>0.&&b.expected_pressure[0]>0.);
}
#[test]
fn supplied_draws(){let mut seed=620042_u32;let mut u=||{seed=seed.wrapping_mul(1664525).wrapping_add(1013904223);(seed as f64+0.5)/(2_f64.powi(32))};
 let photons=(0..1024).map(|_|p([u(),u(),u()],virtual_isotropic_direction(u(),u()).unwrap(),1.)).collect::<Vec<_>>();let a=virtual_photon_pressure([1.;3],&photons,100.).unwrap();
 for i in 0..3{assert!((a.expected_pressure[i]-a.isotropic_pressure_reference).abs()<=5.*a.isotropic_conditional_se);for j in 0..2{assert!((a.pressure.unwrap()[2*i+j]-a.expected_pressure[i]).abs()<=a.finite_window_envelope.unwrap()[i]+1e-8);}}
 let(mut s,mut mean)=(0.,0.);for _ in 0..1024{let a=virtual_planck_photon_number_sample([u(),u(),u(),u()],128).unwrap();s+=a.energy_over_kt;mean=a.conditional_mean_energy_over_kt;assert!(a.omitted_probability_upper>=a.omitted_probability_lower);}assert!((s/1024.-mean).abs()<0.2);assert_eq!(virtual_isotropic_direction(0.5,0.25).unwrap(),[0.,1.,0.]);assert!(virtual_planck_photon_number_sample([1.,0.1,0.2,0.3],128).is_err());
}
#[test]
fn independent_references(){let mut n=0;let abs=2.*f64::from_bits(1);for line in include_str!("../../oracle/photon-wall-fixtures.txt").lines(){let r=line.split('|').collect::<Vec<_>>();let parse=|x:&str|x.split(',').map(|v|v.parse::<f64>().unwrap()).collect::<Vec<_>>();let x=parse(r[1]);let y=parse(r[2]);let v3=|x:&[f64]|[x[0],x[1],x[2]];
 match r[0]{
 "F"|"R"=>{let a=virtual_photon_fold(v3(&x[0..3]),p(v3(&x[3..6]),v3(&x[6..9]),x[9]),x[10]);if r[0]=="R"{assert!(a.is_err());}else{let a=a.unwrap();let mut got=a.counts.map(|n|n as f64).to_vec();got.extend(a.photon.position);got.extend(a.photon.direction);got.extend(a.wall_impulses);got.extend(a.net_wall_momentum);got.extend(a.photon_momentum_change);got.extend(a.exact_boundary.map(|v|v as u32 as f64));assert_eq!(got,y);assert_eq!(a.momentum_residual,[0.;3]);}},
 "P"=>{let photons=(0..x[4]as usize).map(|i|{let j=5+7*i;p(v3(&x[j..j+3]),v3(&x[j+3..j+6]),x[j+6])}).collect::<Vec<_>>();let a=virtual_photon_pressure(v3(&x[0..3]),&photons,x[3]).unwrap();let mut got=a.counts.map(|n|n as f64).to_vec();got.extend(a.wall_impulses);got.extend(a.photon_momentum_change);got.push(a.total_energy);got.extend(a.pressure.unwrap());got.extend(a.expected_pressure);got.extend(a.finite_window_envelope.unwrap());got.extend([a.isotropic_pressure_reference,a.isotropic_conditional_se]);for(i,v)in got.iter().enumerate(){close(*v,y[i],1e-10,abs)}assert_eq!(a.momentum_residual,[0.;3]);},
 "S"=>{let a=virtual_planck_photon_number_sample([x[1],x[2],x[3],x[4]],x[0]as usize).unwrap();let v=[a.mixture_index as f64,a.energy_over_kt,a.conditional_mean_energy_over_kt,a.full_mean_energy_over_kt,a.omitted_probability_lower,a.omitted_probability_upper];assert_eq!(v[0],y[0]);for i in 1..v.len(){close(v[i],y[i],1e-10,abs)}},
 _=>{let a=virtual_isotropic_direction(x[0],x[1]).unwrap();for i in 0..3{close(a[i],y[i],1e-10,1e-100)}}}
 n+=1;}assert_eq!(n,444);}
