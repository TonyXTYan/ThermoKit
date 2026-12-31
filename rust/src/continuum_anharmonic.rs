//! Bounded continuum classical configurational coordinate; no material CTE.
use crate::thermal_expansion::{anharmonic_bond_reference,Bond};
const Y:f64=48.;const DELTA:f64=0.05;const EPS:f64=f64::EPSILON;
fn valid(x:f64,lo:f64,hi:f64)->bool{x.is_finite()&&x>=lo&&x<=hi}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn moments(a:f64,b:f64,c:f64,n:usize)->[f64;7]{
 let h=Y/n as f64;let mut rows=Vec::with_capacity(n+1);
 for j in 0..=n{let y=j as f64*h;let e=a*y*y+c*y.powi(4);let o=b*y.powi(3);let w=(-(e-o.abs())).exp();let gap=2.*o.abs();let other=w*(-gap).exp();let f=h/3.*if j==0||j==n{1.}else if j%2==1{4.}else{2.};
 let(l,r)=if b>=0.{(f*w,f*other)}else{(f*other,f*w)};let dif=if b==0.{0.}else{b.signum()*f*w*(-gap).exp_m1()};rows.push((y,e,o,l,r,dif,l+r));}
 let z=sum(rows.iter().map(|q|q.6));let m=sum(rows.iter().map(|q|q.0*q.5))/z;let u=sum(rows.iter().map(|q|q.1*q.6+q.2*q.5))/z;
 let v=sum(rows.iter().map(|q|q.3*(-q.0-m).powi(2)+q.4*(q.0-m).powi(2)))/z;let cv=sum(rows.iter().map(|q|q.3*(q.1-q.2-u).powi(2)+q.4*(q.1+q.2-u).powi(2)))/z;
 let ct:Vec<_>=rows.iter().map(|q|q.0*((q.1-u)*q.5+q.2*q.6)).collect();let cov=sum(ct.iter().copied())/z;let cs=sum(ct.iter().map(|x|x.abs()))/z;[z,m,u,v,cv,cov,cs]
}
#[derive(Debug)]pub struct ContinuumAnharmonic{pub scale:f64,pub normalized_coefficients:[f64;3],pub panels:usize,pub cutoff:f64,pub normalized_partition:f64,pub log_coordinate_integral:f64,pub mean:f64,pub variance:f64,pub coordinate_energy_over_kt:f64,pub coordinate_heat_capacity_over_kb:f64,pub mean_derivative:Option<f64>,pub raw_mean_derivative:f64,pub derivative_error_indicator:f64,pub refinement_differences:[f64;6],pub unnormalized_dimensionless_tail_upper:[f64;5],pub finite_grid:Bond}
pub fn continuum_anharmonic_coordinate(quadratic:f64,cubic:f64,quartic:f64,temperature:f64,panels:usize)->Result<ContinuumAnharmonic,&'static str>{
 if !(valid(quadratic,0.001,1e6)&&valid(quartic,0.001,1e6)&&(cubic==0.||valid(cubic.abs(),1e-30,1e6))&&valid(temperature,1.,1e4)&&(512..=8192).contains(&panels)&&panels%4==0&&9.*cubic*cubic<32.*quadratic*quartic*(1.-64.*EPS)){return Err("Expected bounded confining single-well potential")}
 let l=(temperature/quadratic).sqrt().min((temperature/quartic).powf(0.25));let a=quadratic*l.powi(2)/temperature;let b=cubic*l.powi(3)/temperature;let c=quartic*l.powi(4)/temperature;
 let coarse=moments(a,b,c,panels/2);let fine=moments(a,b,c,panels);let [z,m,u,v,cv,cov,cs]=fine;let dif:[f64;6]=std::array::from_fn(|i|(fine[i]-coarse[i]).abs());
 if !(0..5).all(|i|dif[i]<=1e-8*fine[i].abs()){return Err("Continuum quadrature refinement unresolved")}
 let ce=dif[5]+128.*EPS*cs;let resolved=b==0.||cov.abs()>1000.*ce;let e=(-DELTA*Y*Y).exp();let mut i=[0.;9];i[0]=e/(2.*DELTA*Y);i[1]=e/(2.*DELTA);for k in 2..=8{i[k]=Y.powi(k as i32-1)*e/(2.*DELTA)+(k-1) as f64/(2.*DELTA)*i[k-2]}
 let tail=[2.*i[0],2.*b.abs()*i[4],2.*i[2],2.*(a*i[2]+b.abs()*i[3]+c*i[4]),6.*(a*a*i[4]+b*b*i[6]+c*c*i[8])];
 let grid=anharmonic_bond_reference(quadratic,cubic,quartic,temperature,(8.*l).clamp(0.1,10.),1024)?;
 Ok(ContinuumAnharmonic{scale:l,normalized_coefficients:[a,b,c],panels,cutoff:Y,normalized_partition:z,log_coordinate_integral:l.ln()+z.ln(),mean:l*m,variance:l*l*v,coordinate_energy_over_kt:u,coordinate_heat_capacity_over_kb:cv,mean_derivative:resolved.then_some(l*cov/temperature),raw_mean_derivative:l*cov/temperature,derivative_error_indicator:l*ce/temperature,refinement_differences:dif,unnormalized_dimensionless_tail_upper:tail,finite_grid:grid})
}
