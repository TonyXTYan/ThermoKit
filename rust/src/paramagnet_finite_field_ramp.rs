//! Bounded expected-ensemble reduced-field ramp and conditional interpolation bounds.
use crate::canonical_thermodynamics::{equilibrium_paramagnet,Paramagnet};
use crate::microstates_paramagnet::{expected_paramagnet_step,BathConfig,ExpectedStep};
const E:f64=128.*f64::EPSILON;
#[derive(Clone,Copy,Debug)]pub struct RampInput{pub x0:f64,pub x1:f64,pub relaxation:f64,pub mean_spin:f64,pub spins:u32,pub kt:f64,pub panels:usize}
#[derive(Clone,Copy,Debug)]pub struct RampValue{pub raw:f64,pub panel_value:Option<f64>,pub value:Option<f64>,pub numerical_guard:f64,pub interpolation_bound:f64}
#[derive(Debug)]pub struct RampResult{pub x0:f64,pub x1:f64,pub relaxation:f64,pub panels_used:usize,pub spins:u32,pub kt:f64,pub initial_mean_spin:f64,pub final_mean_spin:RampValue,pub mean_spin_change:RampValue,pub path_mean_spin:RampValue,pub path_mean_offset:RampValue,pub energy_change:RampValue,pub work_on:RampValue,pub heat_in:RampValue,pub energy_residual:f64,pub equilibrium_free_energy_change:RampValue,pub initial_equilibrium:Paramagnet,pub final_equilibrium:Paramagnet,pub entropy_production_per_spin:RampValue,pub target_interpolation_bound:f64,pub constant_field_reference:Option<ExpectedStep>}
fn scalar(x:f64,lo:f64,hi:f64)->bool{x.is_finite()&&x>=lo&&x<=hi&&(x==0.||x.abs()>=1e-30)}
fn two(a:f64,b:f64)->[f64;2]{let s=a+b;let z=s-a;[s,(a-(s-z))+(b-z)]}
fn add(p:[f64;2],x:f64)->[f64;2]{let [s,e]=two(p[0],x);two(s,p[1]+e)}
fn sum(xs:&[f64])->f64{let mut p=[0.;2];for &x in xs{p=add(p,x);}p[0]+p[1]}
fn coeff(h:f64)->[f64;3]{if h==0.{return [0.;3];}let a=-(-h).exp_m1();if h<0.1{let mut tb=h/2.;let mut tc=h/6.;let mut b=tb;let mut c=tc;for k in 2..=18{tb*=-h/(k+1)as f64;tc*=-h/(k+2)as f64;b+=tb;c+=tc;}[a,b,c]}else{let b=1.-a/h;[a,b,0.5-b/h]}}
fn bounded_mean(x:f64)->Result<f64,&'static str>{if x.abs()>1.+64.*E{return Err("mean outside probability domain");}Ok(x.clamp(-1.,1.))}
fn diag(raw:f64,num:f64,bound:f64)->RampValue{let raw=if raw==0.{0.}else{raw};let panel_value=(num==0.||raw.abs()>1000.*num).then_some(raw);let value=if panel_value.is_some()&&(bound==0.||raw.abs()>bound+1000.*num){panel_value}else{None};RampValue{raw,panel_value,value,numerical_guard:num,interpolation_bound:bound}}
fn h2(p:f64)->f64{if p==0.{0.}else{-p*p.ln()-(1.-p)*(-p).ln_1p()}}
fn entropy(m:f64)->f64{h2((1.-m.abs())/2.)}
fn equilibrium_difference(x0:f64,x1:f64)->f64{let lo=x0.abs().min(x1.abs());let hi=x0.abs().max(x1.abs());let d=hi-lo;if d==0.{0.}else{(x0.abs()-x1.abs()).signum()*(lo.tanh()*d.sinh()+2.*(d/2.).sinh().powi(2)).ln_1p()}}
pub fn finite_paramagnet_field_ramp(c:RampInput)->Result<RampResult,&'static str>{
 let RampInput{x0,x1,relaxation,mean_spin:m0,spins,kt,panels}=c;
 if !scalar(x0,-8.,8.)||!scalar(x1,-8.,8.)||!scalar(relaxation,0.,1e4)||!scalar(m0,-1.,1.)||!scalar(kt,1e-30,1e30)||spins==0||spins>1024||panels==0||panels>4096{return Err("Invalid bounded field ramp");}
 let dx=x1-x0;let p=if dx==0.||relaxation==0.{1}else{panels};let h=relaxation/p as f64;let [a,b,c]=coeff(h);let [at,bt,_]=coeff(relaxation);let w0=a-b;let w1=b;let v0=b-c;let v1=c;
 let mut d=[0.;2];let mut i=[0.;2];let mut ed=0.;let mut ei=0.;let mut q0=x0.tanh();
 for j in 0..p{let q1=if j+1==p{x1}else{x0+dx*(j+1)as f64/p as f64}.tanh();let d0=sum(&[q0,-m0,-d[0],-d[1]]);let d1=sum(&[q1,-m0,-d[0],-d[1]]);let delta=sum(&[w0*d0,w1*d1]);let offset=sum(&[d[0],d[1],v0*d0,v1*d1]);let sc0=q0.abs()+m0.abs()+d[0].abs()+d[1].abs();let sc1=q1.abs()+m0.abs()+d[0].abs()+d[1].abs();ei+=((1.-b)*ed+E*(offset.abs()+v0*sc0+v1*sc1+d[0].abs()))/p as f64;ed=(1.-a)*ed+E*(w0*sc0+w1*sc1+delta.abs()+d[0].abs());i=add(i,offset/p as f64);d=add(d,delta);q0=q1;}
 let dm=sum(&d);let im=sum(&i);let m1=bounded_mean(sum(&[m0,d[0],d[1]]))?;let ma=bounded_mean(sum(&[m0,i[0],i[1]]))?;let nm=ed+E*(m0.abs()+dm.abs());let na=ei+E*(m0.abs()+im.abs());
 let interp=(dx/p as f64).powi(2)/8.;let bm=interp*at;let ba=interp*bt;let scale=kt*spins as f64;
 let ut=[dx*m0,x1*dm];let u=-sum(&ut);let work=-dx*ma;let q=sum(&[-x1*dm,dx*im]);let eu=E*(ut[0].abs()+ut[1].abs())+x1.abs()*ed;let ew=dx.abs()*na+E*work.abs();let eq=x1.abs()*ed+dx.abs()*ei+E*((x1*dm).abs()+(dx*im).abs());
 let bu=x1.abs()*bm;let bw=dx.abs()*ba;let bq=bu+bw;
 let start=equilibrium_paramagnet(x0,1.,1.,spins)?;let end=equilibrium_paramagnet(x1,1.,1.,spins)?;
 let e0=entropy(m0);let e1=entropy(m1);let prod=sum(&[e1,-e0,-q]);let entropy_bound=h2((bm/2.).min(0.5))+bq;let entropy_guard=h2((nm/2.).min(0.5))+eq+E*(e0.abs()+e1.abs()+q.abs());let rev=equilibrium_difference(x0,x1);
 let scaled=|x:f64,e:f64,bnd:f64|diag(x*scale,scale*(e+E*x.abs()),bnd*scale);let energy_change=scaled(u,eu,bu);let work_on=scaled(work,ew,bw);let heat_in=scaled(q,eq,bq);
 let entropy_result=if relaxation==0.||(x0==0.&&x1==0.&&m0==0.){diag(0.,0.,0.)}else{diag(prod,entropy_guard,entropy_bound)};if entropy_result.value.is_some_and(|x|x<0.){return Err("entropy sign unresolved");}
 let constant=if dx==0.{Some(expected_paramagnet_step(BathConfig{field:x0,previous_field:x0,moment:1.,kt:1.,rate:relaxation,time:1.,spins},m0)?)}else{None};
 Ok(RampResult{x0,x1,relaxation,panels_used:p,spins,kt,initial_mean_spin:m0,final_mean_spin:diag(m1,nm,bm),mean_spin_change:diag(dm,ed,bm),path_mean_spin:diag(ma,na,ba),path_mean_offset:diag(im,ei,ba),energy_change,work_on,heat_in,energy_residual:sum(&[energy_change.raw,-work_on.raw,-heat_in.raw]),equilibrium_free_energy_change:scaled(rev,E*rev.abs(),0.),initial_equilibrium:start,final_equilibrium:end,entropy_production_per_spin:entropy_result,target_interpolation_bound:interp,constant_field_reference:constant})
}
