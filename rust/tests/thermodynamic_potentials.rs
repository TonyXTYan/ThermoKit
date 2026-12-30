use thermokit::thermodynamic_potentials::*;
fn parse(s:&str)->Vec<Option<f64>>{s.split(',').map(|x|if x=="-"{None}else{Some(x.parse().unwrap())}).collect()}
fn near(a:Option<f64>,b:Option<f64>,name:&str){match(a,b){(Some(a),Some(b))=>assert!(a.is_finite()&&(a-b).abs()<=f64::from_bits(8).max(b.abs()*3e-10).max(if b.abs()<1e-90{0.}else{1e-13}),"{name}: {a} vs {b}"),_=>assert_eq!(a,b,"{name}")}}
fn same(a:impl IntoIterator<Item=Option<f64>>,b:&[Option<f64>],name:&str){let a=a.into_iter().collect::<Vec<_>>();assert_eq!(a.len(),b.len());for(i,(a,b))in a.into_iter().zip(b).enumerate(){near(a,*b,&format!("{name}[{i}]"))}}
#[test]fn independent_cases(){
 let lines=include_str!("../../oracle/thermodynamic-potentials-fixtures.txt").lines().collect::<Vec<_>>();assert_eq!(lines.len(),44);
 for line in lines{let f=line.split('|').collect::<Vec<_>>();let(name,v)=(f[1],parse(f[2]).into_iter().map(Option::unwrap).collect::<Vec<_>>());
 match f[0]{
 "I"=>{let(kt,vol,n)=(v[0],v[1],v[2]);let r=Reference{cv:v[3],kt0:v[4],specific_volume0:v[5],entropy0:v[6]};let a=ideal_thermodynamic_state(Basis::TVN{kt,v:vol},n,r).unwrap();same([a.s,Some(a.p),a.mu],&parse(f[3]),name);
 for (j,k) in [Some(a.u),Some(a.h),a.f,a.g].into_iter().enumerate(){let p=&a.natural[j];same(std::iter::once(k).chain(p.gradient).chain(p.hessian.into_iter().flatten()),&parse(f[j+4]),name)}
 if name!="high-scale"&&name!="low-scale"{for basis in [Basis::SVN{s:a.s.unwrap(),v:vol},Basis::TPN{kt,p:a.p},Basis::SPN{s:a.s.unwrap(),p:a.p}]{let b=ideal_thermodynamic_state(basis,n,r).unwrap();near(Some(b.kt),Some(kt),name);near(Some(b.v),Some(vol),name)}}
 },
 "M"=>{let r=binary_mixture(v[0],v[1],v[2],v[3],v[4],v[5]).unwrap();let mut b=parse(f[3]);if name=="critical"{*b.last_mut().unwrap()=None}let cp=|a:&Component|[a.log_activity,a.activity,a.delta_mu,a.mu];same(cp(&r.a).into_iter().chain(cp(&r.b)).chain([Some(r.entropy_mix_per_particle),Some(r.entropy_mix),Some(r.ideal_mix_free_energy_per_particle),Some(r.excess_free_energy_per_particle),r.mixture_free_energy_per_particle,Some(r.ideal_mix_free_energy),Some(r.excess_free_energy),r.mixture_free_energy,r.g,r.curvature]),&b,name)},
 "B"=>{let r=regular_solution_coexistence(1.,v[0]).unwrap();assert_eq!(r.status,f[3],"{name}");same([r.spinodal_minority,r.binodal_minority,r.logit],&parse(f[4]),name);if r.status=="coexistence"{assert!(r.binodal_minority.unwrap()<r.spinodal_minority.unwrap());assert!(r.dimensionless_common_tangent_residual.unwrap().abs()<=128.*f64::EPSILON*r.chi)}},
 "G"=>{let r=independent_site_grand(v[0],v[1],v[2],v[3] as u32).unwrap();same([r.x,r.occupancy,r.log_occupancy,r.mean_number,r.number_variance,r.log_xi,r.grand_potential,r.relative_grand_potential,r.ground,r.number_response].map(Some),&parse(f[3]),name)},
 "Z"=>{let r=classical_mixture_partition(v[0] as u32,v[1] as u32,v[2],v[3],v[4]).unwrap();same([r.log_z,r.free_energy,Some(r.log_fact_a),Some(r.log_fact_b),Some(r.log_mix_multiplicity),r.mu_add_a,r.mu_add_b,r.mu_remove_a,r.mu_remove_b],&parse(f[3]),name)},
 _=>panic!("{name}: {}",f[0])
 }}
}
#[test]fn paths_and_differentials(){
 let a=ideal_thermodynamic_state(Basis::TVN{kt:2.,v:3.},4.,Reference::default()).unwrap();let nearv=|a,b|near(Some(a),Some(b),"path");nearv(a.h,a.u+a.p*a.v);nearv(a.f.unwrap(),a.u-a.kt*a.s.unwrap());nearv(a.g.unwrap(),a.n*a.mu.unwrap());
 for kind in [PathKind::Isochoric,PathKind::Isothermal,PathKind::Isobaric,PathKind::Adiabatic]{let r=reversible_ideal_path(&a,kind,5.).unwrap();nearv(r.du,r.end.u-a.u);nearv(r.ds,r.end.s.unwrap()-a.s.unwrap());assert!(r.first_law_residual.abs()<=4.*f64::EPSILON*r.q.abs().max(r.w.abs()).max(r.du.abs()))}
 let r=reversible_ideal_routes(&a,4.,6.).unwrap();nearv(r.du,r.end.u-a.u);assert_ne!(r.volume_first.w,r.pressure_first.w);nearv(r.volume_first.q-r.volume_first.w,r.du);nearv(r.pressure_first.q-r.pressure_first.w,r.du);
 let b=ideal_thermodynamic_state(Basis::TVN{kt:1.,v:1.},1.,Reference::default()).unwrap();let z=reversible_ideal_routes(&b,2.,3.).unwrap();nearv(z.volume_first.corner.p,1.);nearv(z.volume_first.corner.v,3.);nearv(z.volume_first.w,2.);nearv(z.pressure_first.corner.p,2.);nearv(z.pressure_first.corner.v,1.);nearv(z.pressure_first.w,4.);
 let c=ideal_thermodynamic_state(Basis::TVN{kt:3.,v:3.},2.,Reference::default()).unwrap();assert_eq!(potential_differential(&c,0,[4503599627370497.,6755399441055745.,0.]).unwrap().total,Some(1.));assert_eq!(potential_differential(&c,0,[-4503599627370497.,-6755399441055745.,0.]).unwrap().total,Some(-1.));
 let d=potential_differential(&a,0,[0.1,0.2,0.3]).unwrap();nearv(d.total.unwrap(),a.kt*0.1-a.p*0.2+a.mu.unwrap()*0.3);for p in &a.natural{for i in 0..3{for j in 0..3{assert_eq!(p.hessian[i][j],p.hessian[j][i])}}}
}
#[test]fn domains_and_limits(){assert!(ideal_thermodynamic_state(Basis::TVN{kt:1.,v:1.},0.,Reference::default()).is_err());assert!(binary_mixture(f64::NAN,1.,1.,0.,0.,0.).is_err());assert!(chemical_exchange(1.,2.,Some(1.),Some(1.)).is_err());assert!(independent_site_grand(0.,0.,0.,1).is_err());let a=ideal_thermodynamic_state(Basis::TVN{kt:std::f64::consts::E,v:1.},1.,Reference{cv:1.,..Reference::default()}).unwrap();assert_eq!(a.f,None);let g=independent_site_grand(750.,0.,1.,1_000_000_000).unwrap();assert_eq!(g.occupancy,0.);assert!(g.log_xi>0.&&g.mean_number>0.&&g.number_variance>0.&&g.number_response>0.);let m=binary_mixture(f64::from_bits(1),1e40,1e40,0.,0.,0.).unwrap();assert!(m.entropy_mix>0.&&m.ideal_mix_free_energy<0.);assert_eq!(m.curvature,None);assert_eq!(m.stability,"locally-stable");}
