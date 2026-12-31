use thermokit::finite_bath_gravothermal_exchange::{finite_bath_gravothermal_exchange,BathModel,FiniteBathConfig};
fn near(a:f64,b:f64,t:f64){assert!((a-b).abs()<=t*a.abs().max(b.abs()).max(1e-300),"{a} != {b}")}
#[test]
fn independent_180_digit_reference(){
 for l in include_str!("../../oracle/finite-bath-gravothermal-fixtures.txt").lines(){
 let p:Vec<f64>=l.split(',').map(|x|x.parse().unwrap()).collect();
 let z=finite_bath_gravothermal_exchange(FiniteBathConfig{model:if p[0]<0.{BathModel::Virial}else{BathModel::Confined},bath_capacity_ratio:p[1],bath_temperature_ratio:p[2],rate:p[3],duration:p[4],..Default::default()}).unwrap();
 assert_eq!(z.status,"complete","{l}");let d=z.diagnostics.unwrap();let end=z.final_state.unwrap();
 for (a,b) in [(d.signed_extracted_fraction,p[5]),(end.star_temperature_ratio,p[6]),(end.bath_temperature_ratio,p[7]),(z.growth_rate,p[9])]{near(a,b,1e-11)}
 if let Some(e)=d.entropy_change_over_capacity{near(e,p[8],1e-9)}
 if p[10].abs()>1e-300{near(d.temperature_difference_ratio.unwrap(),p[10],1e-10)}
 if p[11].is_finite(){near(d.log_abs_temperature_difference,p[11],1e-10)}else{assert_eq!(d.log_abs_temperature_difference,f64::NEG_INFINITY)}
 }
}
