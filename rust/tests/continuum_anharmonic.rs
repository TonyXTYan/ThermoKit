use thermokit::continuum_anharmonic::continuum_anharmonic_coordinate as f;
#[test]fn high_precision(){
 for line in include_str!("../../oracle/continuum-anharmonic-fixtures.txt").lines(){let a:Vec<f64>=line.split(',').map(|x|x.parse().unwrap()).collect();let z=f(a[0],a[1],a[2],a[3],2048).unwrap();let out=[z.scale,z.normalized_partition,z.log_coordinate_integral,z.mean,z.variance,z.coordinate_energy_over_kt,z.coordinate_heat_capacity_over_kb,z.raw_mean_derivative];for (x,y) in out.iter().zip(&a[4..]){assert!((x-y).abs()<=1e-8*y.abs().max(1e-300),"{x} vs {y}");}}
}
#[test]fn signs(){let a=f(100.,-20.,10.,300.,2048).unwrap();let b=f(100.,20.,10.,300.,2048).unwrap();assert_eq!(a.mean,-b.mean);assert_eq!(a.mean_derivative,b.mean_derivative.map(|x|-x));assert!(f(100.,1000.,10.,300.,2048).is_err());let z=f(100.,0.,10.,300.,2048).unwrap();assert_eq!(z.mean_derivative,Some(0.));}
