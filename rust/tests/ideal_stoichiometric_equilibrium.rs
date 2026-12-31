use thermokit::ideal_stoichiometric_equilibrium::{solve_ideal_stoichiometric_equilibrium,StoichiometricConfig};
fn near(a:f64,b:f64,t:f64){assert!((a-b).abs()<=t*a.abs().max(b.abs()).max(1e-300),"{a} != {b}")}
#[test]fn independent_high_precision(){
 for l in include_str!("../../oracle/ideal-stoichiometric-fixtures.txt").lines(){
 let p=l.split(',').map(|x|x.parse::<f64>().unwrap()).collect::<Vec<_>>();
 let r=solve_ideal_stoichiometric_equilibrium(StoichiometricConfig{m:p[0]as u32,n:p[1]as u32,conserved:p[2],kt:p[3],mu_a0_over_kt:p[4],mu_b0_over_kt:p[5]},p[6]).unwrap();
 assert!((r.equilibrium.logit_b_over_a-p[7]).abs()<=1e-12*p[7].abs().max(1.),"{l}");
 for (a,b) in [(r.equilibrium.x_a,p[8]),(r.equilibrium.x_b,p[9]),(r.equilibrium.amount_a,p[10]),(r.equilibrium.amount_b,p[11])]{near(a,b,1e-11)}
 for (a,b) in [(r.extent_change,p[12]),(r.free_energy_decrease,p[13])]{if let Some(v)=a{assert!((v-b).abs()<=(1e-6*v.abs().max(b.abs())).max(f64::from_bits(2)),"{l}")}}
 if let Some(v)=r.initial.delta_over_kt{near(v,p[14],1e-6)}
 if p[6].is_finite(){near(r.initial.delta_derivative_logit_over_kt.unwrap(),p[15],1e-12);near(r.initial.affinity_derivative_logit_over_kt.unwrap(),-p[15],1e-12);near(r.initial.gibbs_curvature_extent_over_kt.unwrap(),p[16],1e-11);}
 }
}
