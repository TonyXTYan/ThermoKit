//! Normalized virtual two-zone common-pressure thermal store; prescribed crank.
use crate::pancake_gamma::{Geometry,pancake_gamma_geometry};
type Checked<T>=Result<T,&'static str>;
const CV:f64=1.5;const CP:f64=2.5;const TURN:f64=2.*std::f64::consts::PI;
fn bound(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn nonnegative(x:f64,b:f64)->bool{x==0.||bound(x,1e-12,b)}
fn grow(a:&[f64],b:f64)->Vec<f64>{let mut q=b;let mut o=vec![];for &x in a{let s=q+x;let bv=s-q;let y=(q-(s-bv))+(x-bv);if y!=0.{o.push(y)}q=s}if q!=0.{o.push(q)}o}
fn expansion(xs:impl IntoIterator<Item=f64>)->Vec<f64>{xs.into_iter().fold(vec![],|a,b|grow(&a,b))}
fn val(a:&[f64])->f64{a.iter().sum()}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{val(&expansion(xs))}
fn prod(a:f64,b:f64)->[f64;2]{let p=a*b;[p,a.mul_add(b,-p)]}
fn mul(a:&[f64],b:&[f64])->Vec<f64>{expansion(a.iter().flat_map(|&x|b.iter().flat_map(move |&y|prod(x,y))))}
fn log1pmx(x:f64)->f64{if x.abs()<0.02{let mut p=-x*x/2.;let mut s=p;for k in 3..=18{p*=-x*(k-1)as f64/k as f64;s+=p}s}else{x.ln_1p()-x}}
#[derive(Clone,Copy,Debug)]pub struct ZoneConfig{pub initial:[f64;3],pub phase_turns:f64,pub lead:f64,pub turns_per_time:f64,pub hot_bath:f64,pub cold_bath:f64,pub hot_conductance:f64,pub cold_conductance:f64,pub regenerator_capacity:f64,pub effectiveness:f64,pub duration:f64,pub steps:usize}
impl Default for ZoneConfig{fn default()->Self{Self{initial:[1.;3],phase_turns:0.,lead:90.,turns_per_time:0.2,hot_bath:1.1,cold_bath:1.,hot_conductance:0.5,cold_conductance:0.5,regenerator_capacity:1.,effectiveness:0.7,duration:2.,steps:128}}}
#[derive(Clone,Copy)]struct Setup{c:ZoneConfig,base:f64}
fn setup(c:ZoneConfig)->Checked<Setup>{
 if !(bound(c.phase_turns,-1.,1.)&&bound(c.lead,-180.,180.)&&bound(c.turns_per_time,-2.,2.)&&(c.turns_per_time==0.||c.turns_per_time.abs()>=1e-8)&&bound(c.hot_bath,0.75,1.5)&&bound(c.cold_bath,0.75,c.hot_bath)&&nonnegative(c.hot_conductance,4.)&&nonnegative(c.cold_conductance,4.)&&bound(c.regenerator_capacity,0.1,10.)&&(c.effectiveness==0.||bound(c.effectiveness,1e-12,1.))&&c.initial.into_iter().all(|x|bound(x,0.5,1.5))&&(c.duration==0.||bound(c.duration,1e-6,4.))&&(16..=512).contains(&c.steps)&&c.duration/c.steps as f64<=0.02){return Err("Invalid bounded normalized two-zone model")}
 Ok(Setup{c,base:pancake_gamma_geometry(Geometry::default(),c.lead,0.)?.total_volume})
}
#[derive(Clone,Copy,Debug)]pub struct ZoneGeometry{pub phase_turns:f64,pub phase_residual:f64,pub angle_degrees:f64,pub volume_hot:f64,pub volume_cold:f64,pub volume:f64,pub volume_rate_hot:f64,pub volume_rate_cold:f64,pub volume_rate:f64,pub authoritative_volume_rate_hot:Option<f64>,pub authoritative_volume_rate_cold:Option<f64>,pub authoritative_volume_rate:Option<f64>,pub geometry_resolved:bool,pub volume_residual:f64}
fn geom(s:Setup,t:f64)->Checked<ZoneGeometry>{
 let c=s.c;let phase_expansion=expansion([c.phase_turns].into_iter().chain(prod(c.turns_per_time,t)));let q=val(&phase_expansion);let phase_residual=sum(phase_expansion.into_iter().chain([-q]));let raw=q%1.;let f=if raw<0.{1.+raw}else{raw};let angle=360.*f;
 if !bound(q,-9.,9.)||!(raw==0.||f>0.&&f<1.)||!((angle!=0.&&angle!=180.&&angle!=360.)||raw==0.||raw.abs()==0.5){return Err("Unresolved phase wrapping")}
 let frame=pancake_gamma_geometry(Geometry::default(),c.lead,angle)?;let pow_dead=(raw==0.||raw.abs()==0.5)&&phase_residual==0.;
 let wrap_residual=if raw<0.{sum([1.,raw,-f])}else{0.};let disp_offset=sum(prod(f,360.).into_iter().chain(prod(phase_residual,360.)).chain(prod(wrap_residual,360.)).chain([c.lead,-180.*((angle+c.lead)/180.).round()]));let disp_dead=disp_offset==0.;
 let near_power=raw.abs().min((raw.abs()-0.5).abs()).min(1.-raw.abs());let margin=4096.*f64::EPSILON*q.abs().max(1.);
 let geometry_resolved=c.turns_per_time==0.||(pow_dead||near_power>=margin)&&(disp_dead||disp_offset.abs()/360.>=margin);
 let vh=frame.hot_volume/s.base;let vc=frame.cold_volume/s.base;let v=vh+vc;let dvh=if disp_dead||c.turns_per_time==0.{0.}else{TURN*c.turns_per_time*frame.d_hot_volume/s.base};let dv=if pow_dead||c.turns_per_time==0.{0.}else{TURN*c.turns_per_time*frame.d_total_volume/s.base};
 Ok(ZoneGeometry{phase_turns:q,phase_residual,angle_degrees:angle,volume_hot:vh,volume_cold:vc,volume:v,volume_rate_hot:dvh,volume_rate_cold:dv-dvh,volume_rate:dv,authoritative_volume_rate_hot:geometry_resolved.then_some(dvh),authoritative_volume_rate_cold:geometry_resolved.then_some(dv-dvh),authoritative_volume_rate:geometry_resolved.then_some(dv),geometry_resolved,volume_residual:v-frame.total_volume/s.base})
}
fn valid(x:[f64;3])->bool{x.into_iter().all(|v|bound(v,0.25,4.))}
fn entropy_flow(source:f64,destination:f64,store:f64,eta:f64)->Checked<[f64;2]>{
 let delta=(store-source)/source;let x=eta*delta;let regen=log1pmx(x)+x*delta/(1.+delta);
 let exit_diff=sum([source,-destination].into_iter().chain(prod(eta,store-source)));let mix=-log1pmx(exit_diff/destination);
 if regen<0.||mix<0.||!(regen+mix).is_finite(){return Err("Unresolved conditional flow entropy")}Ok([regen,mix])
}
#[derive(Clone,Copy,Debug)]pub struct ZoneRates{
 pub geometry:ZoneGeometry,pub hot_temperature:f64,pub cold_temperature:f64,pub regenerator_temperature:f64,pub pressure:f64,pub hot_moles:f64,pub cold_moles:f64,pub mole_residual:f64,pub gas_energy:f64,pub regenerator_energy:f64,
 pub hot_heat_rate:f64,pub cold_heat_rate:f64,pub work_rate:f64,pub authoritative_work_rate:Option<f64>,pub raw_hot_mole_rate:f64,pub hot_mole_rate:Option<f64>,pub flow_direction:&'static str,pub raw_flow_direction:&'static str,pub flow_resolved:bool,pub source_temperature:f64,pub exit_temperature:f64,pub regenerator_heat_rate:f64,pub pressure_rate:f64,pub hot_temperature_rate:f64,pub cold_temperature_rate:f64,pub regenerator_temperature_rate:f64,pub bath_entropy_rate:f64,pub regenerator_entropy_rate:f64,pub mixing_entropy_rate:f64,pub hot_rate_residual:f64,pub cold_rate_residual:f64,pub dx:[f64;3],pub r:[f64;9],
}
fn rates(s:Setup,x:[f64;3],t:f64,guard:bool)->Checked<ZoneRates>{
 if !valid(x){return Err("Temperature outside two-zone domain")}
 let c=s.c;let [th,tc,tr]=x;let g=geom(s,t)?;let(vh,vc,v,dvh,dvc,dv)=(g.volume_hot,g.volume_cold,g.volume,g.volume_rate_hot,g.volume_rate_cold,g.volume_rate);
 let ah=vh/th;let ac=vc/tc;let den=ah+ac;let p=1./den;let nh=ah/den;let nc=ac/den;
 if !bound(p,0.08,6.)||!bound(nh,0.005,0.995)||!bound(nc,0.005,0.995){return Err("Common-pressure allocation outside admitted domain")}
 let qh=c.hot_conductance*(c.hot_bath-th);let qc=c.cold_conductance*(c.cold_bath-tc);
 let ah=expansion([qh].into_iter().chain(prod(-CP*p,dvh)));let bc=expansion([qc].into_iter().chain(prod(-CP*p,dvc)));
 let numerator=sum(mul(&[vh],&bc).into_iter().chain(mul(&[-vc],&ah)));
 let num_scale=vh*(qc.abs()+(CP*p*dvc).abs())+vc*(qh.abs()+(CP*p*dvh).abs());
 let flow_resolved=g.geometry_resolved&&(num_scale==0.||numerator.abs()>1e-10*num_scale);
 let forward=numerator>=0.;let(source,destination)=if forward{(tc,th)}else{(th,tc)};
 let delta_exit=c.effectiveness*(tr-source);let exit=source+delta_exit;let hs=CP*source;let he=CP*exit;
 let(hh,hc)=if forward{(he,hs)}else{(hs,he)};let flow=numerator/(vh*hc+vc*hh);
 let reg_heat=if delta_exit==0.||flow==0.{0.}else{-CP*delta_exit*flow.abs()};let work=p*dv;let dp=sum([qh,qc,-CP*work,-reg_heat])/(CV*v);
 let dh=th*sum([dp/p,dvh/vh,-flow/nh]);let dc=tc*sum([dp/p,dvc/vc,flow/nc]);let dr=reg_heat/c.regenerator_capacity;
 let sbath=c.hot_conductance*(c.hot_bath-th).powi(2)/(th*c.hot_bath)+c.cold_conductance*(c.cold_bath-tc).powi(2)/(tc*c.cold_bath);
 let [regen,mix]=entropy_flow(source,destination,tr,c.effectiveness)?;let sreg=CP*flow.abs()*regen;let smix=CP*flow.abs()*mix;
 let dx=[dh,dc,dr];let r=[qh,qc,work,flow,reg_heat,sbath,sreg,smix,flow.abs()];
 if !dx.iter().chain(&r).all(|v|v.is_finite()){return Err("Unrepresentable two-zone rate")}
 if guard&&x.into_iter().zip(dx).any(|(v,d)|v==0.25&&d<0.||v==4.&&d>0.){return Err("Outward temperature-domain derivative")}
 let hot_residual=sum([CV*vh*dp,CP*p*dvh,-qh,-hh*flow]);let cold_residual=sum([CV*vc*dp,CP*p*dvc,-qc,hc*flow]);
 let raw_flow_direction=if flow>0.{"cold-to-hot"}else if flow<0.{"hot-to-cold"}else{"none"};
 Ok(ZoneRates{geometry:g,hot_temperature:th,cold_temperature:tc,regenerator_temperature:tr,pressure:p,hot_moles:nh,cold_moles:nc,mole_residual:sum([nh,nc,-1.]),gas_energy:CV*p*v,regenerator_energy:c.regenerator_capacity*tr,hot_heat_rate:qh,cold_heat_rate:qc,work_rate:work,authoritative_work_rate:g.geometry_resolved.then_some(work),raw_hot_mole_rate:flow,hot_mole_rate:flow_resolved.then_some(flow),flow_direction:if flow_resolved{raw_flow_direction}else{"unresolved"},raw_flow_direction,flow_resolved,source_temperature:source,exit_temperature:exit,regenerator_heat_rate:reg_heat,pressure_rate:dp,hot_temperature_rate:dh,cold_temperature_rate:dc,regenerator_temperature_rate:dr,bath_entropy_rate:sbath,regenerator_entropy_rate:sreg,mixing_entropy_rate:smix,hot_rate_residual:hot_residual,cold_rate_residual:cold_residual,dx,r})
}
pub fn pancake_gamma_two_zone_rates(c:ZoneConfig)->Checked<ZoneRates>{rates(setup(c)?,c.initial,0.,true)}
fn increment(x:[f64;3],d:[f64;3])->Checked<[f64;3]>{let z=std::array::from_fn(|i|x[i]+d[i]);if !valid(z)||(0..3).any(|i|d[i]!=0.&&(z[i]==x[i]||((z[i]-x[i])-d[i]).abs()>0.001*d[i].abs())){return Err("Unrepresentable two-zone temperature increment")}Ok(z)}
struct Advance{state:[f64;3],integrals:[f64;9],abs:[f64;9],unresolved:bool}
fn advance(s:Setup,x:[f64;3],t:f64,h:f64)->Checked<Advance>{
 let a=rates(s,x,t,true)?;let b=rates(s,increment(x,a.dx.map(|v|v*h/2.))?,t+h/2.,true)?;let d=rates(s,increment(x,b.dx.map(|v|v*h/2.))?,t+h/2.,true)?;let e=rates(s,increment(x,d.dx.map(|v|v*h))?,t+h,true)?;
 let combine=|a:f64,b:f64,d:f64,e:f64|sum([a,2.*b,2.*d,e])*h/6.;
 Ok(Advance{state:increment(x,std::array::from_fn(|i|combine(a.dx[i],b.dx[i],d.dx[i],e.dx[i])))?,integrals:std::array::from_fn(|i|combine(a.r[i],b.r[i],d.r[i],e.r[i])),abs:std::array::from_fn(|i|(a.r[i].abs()+2.*b.r[i].abs()+2.*d.r[i].abs()+e.r[i].abs())*h/6.),unresolved:[a,b,d,e].into_iter().any(|z|!z.flow_resolved)})
}
#[derive(Clone,Copy,Debug)]pub struct ZonePoint{pub time:f64,pub rates:ZoneRates}
#[derive(Clone,Debug)]pub struct ZoneLedger{
 pub delta_hot_moles:f64,pub delta_gas_energy:f64,pub delta_regenerator_energy:f64,pub delta_total_energy:f64,pub delta_gas_entropy:f64,pub delta_regenerator_entropy:f64,pub raw_heat_hot:f64,pub raw_heat_cold:f64,pub raw_work:f64,pub raw_hot_mole_transfer:f64,pub raw_regenerator_heat:f64,pub bath_entropy_production:f64,pub regenerator_entropy_production:f64,pub mixing_entropy_production:f64,pub entropy_production:f64,pub absolute_mole_transfer:f64,pub mass_residual:f64,pub regenerator_residual:f64,pub gas_energy_residual:f64,pub energy_residual:f64,pub entropy_residual:f64,pub normalized_residual:f64,pub unresolved_flow_panels:usize,pub heat_hot:Option<f64>,pub heat_cold:Option<f64>,pub work:Option<f64>,pub hot_mole_transfer:Option<f64>,pub regenerator_heat:Option<f64>,
}
struct Run{end:ZoneRates,x:[f64;3],frames:Vec<ZonePoint>,i:[f64;9],scale:[f64;9],ledger:ZoneLedger}
fn run(s:Setup,n:usize,points:bool)->Checked<Run>{
 let c=s.c;let mut x=c.initial;let mut a:[Vec<f64>;9]=std::array::from_fn(|_|vec![]);let mut scale=[0.;9];let mut unresolved=0;let h=c.duration/n as f64;let initial=rates(s,x,0.,true)?;let mut frames=if points{vec![ZonePoint{time:0.,rates:initial}]}else{vec![]};
 if c.duration>0.{for i in 0..n{let t=i as f64*h;if c.turns_per_time!=0.&&geom(s,t)?.phase_turns==geom(s,(i+1)as f64*h)?.phase_turns{return Err("Unrepresentable prescribed phase increment")}let z=advance(s,x,t,h)?;x=z.state;if z.unresolved{unresolved+=1}for j in 0..9{a[j]=grow(&a[j],z.integrals[j]);scale[j]+=z.abs[j]}if points{let t=if i==n-1{c.duration}else{(i+1)as f64*h};frames.push(ZonePoint{time:t,rates:rates(s,x,t,false)?})}}}
 let end=rates(s,x,c.duration,false)?;let i=a.map(|v|val(&v));let[qh,qc,w,flow,qr,sb,sr,sm,abs_flow]=i;
 let du=CV*sum(prod(end.pressure,end.geometry.volume).into_iter().chain(prod(-initial.pressure,initial.geometry.volume)));let dreg=c.regenerator_capacity*(x[2]-c.initial[2]);let de=sum([du,dreg]);let dn=end.hot_moles-initial.hot_moles;
 let dsgas=CP*sum([initial.hot_moles*((x[0]-c.initial[0])/c.initial[0]).ln_1p(),initial.cold_moles*((x[1]-c.initial[1])/c.initial[1]).ln_1p(),dn*(x[0]/x[1]).ln()])-((end.pressure-initial.pressure)/initial.pressure).ln_1p();
 let dsreg=c.regenerator_capacity*((x[2]-c.initial[2])/c.initial[2]).ln_1p();let entropy=sum([sb,sr,sm]);
 let residuals=[sum([dn,-flow]),sum([dreg,-qr]),sum([du,-qh,-qc,w,qr]),sum([de,-qh,-qc,w]),sum([dsgas,dsreg,-qh/c.hot_bath,-qc/c.cold_bath,-entropy])];let normalized_residual=residuals.into_iter().map(f64::abs).fold(0.,f64::max)/scale.into_iter().fold(1.,f64::max);
 let ledger=ZoneLedger{delta_hot_moles:dn,delta_gas_energy:du,delta_regenerator_energy:dreg,delta_total_energy:de,delta_gas_entropy:dsgas,delta_regenerator_entropy:dsreg,raw_heat_hot:qh,raw_heat_cold:qc,raw_work:w,raw_hot_mole_transfer:flow,raw_regenerator_heat:qr,bath_entropy_production:sb,regenerator_entropy_production:sr,mixing_entropy_production:sm,entropy_production:entropy,absolute_mole_transfer:abs_flow,mass_residual:residuals[0],regenerator_residual:residuals[1],gas_energy_residual:residuals[2],energy_residual:residuals[3],entropy_residual:residuals[4],normalized_residual,unresolved_flow_panels:unresolved,heat_hot:None,heat_cold:None,work:None,hot_mole_transfer:None,regenerator_heat:None};
 Ok(Run{end,x,frames,i,scale,ledger})
}
#[derive(Clone,Debug)]pub struct ZoneTrace{pub final_state:ZoneRates,pub frames:Vec<ZonePoint>,pub ledger:ZoneLedger,pub panels:usize,pub refinement_difference:[f64;12],pub scaled_refinement:f64,pub status:&'static str}
pub fn pancake_gamma_two_zone_trace(c:ZoneConfig)->Checked<ZoneTrace>{
 let s=setup(c)?;let a=run(s,c.steps,false)?;let mut b=run(s,2*c.steps,true)?;
 let refinement_difference:[f64;12]=std::array::from_fn(|i|if i<3{(b.x[i]-a.x[i]).abs()}else{(b.i[i-3]-a.i[i-3]).abs()});
 let scaled_refinement=(0..12).map(|i|refinement_difference[i]/if i<3{b.x[i].abs().max(1.)}else{b.scale[i-3].max(1.)}).fold(0.,f64::max);let converged=scaled_refinement<=2e-5&&b.ledger.normalized_residual<=2e-5;
 let authoritative=|i:usize|if b.scale[i]==0.{Some(0.)}else if converged&&b.i[i].abs()>1e-10*b.scale[i]&&refinement_difference[i+3]<=1e-4*b.i[i].abs(){Some(b.i[i])}else{None};
 b.ledger.heat_hot=authoritative(0);b.ledger.heat_cold=authoritative(1);b.ledger.work=authoritative(2);b.ledger.hot_mole_transfer=authoritative(3);b.ledger.regenerator_heat=authoritative(4);
 Ok(ZoneTrace{final_state:b.end,frames:b.frames,ledger:b.ledger,panels:if c.duration==0.{0}else{2*c.steps},refinement_difference,scaled_refinement,status:if converged{"resolved-practical-refinement"}else{"refine-or-unresolved"}})
}
#[cfg(test)]mod tests{use super::*;
 fn near(a:f64,b:f64,t:f64){assert!((a-b).abs()<=t*a.abs().max(b.abs()).max(1.),"{a} {b}")}
 #[test]fn stationary(){let c=ZoneConfig{turns_per_time:0.,hot_bath:1.,cold_bath:1.,..Default::default()};let q=pancake_gamma_two_zone_rates(c).unwrap();assert_eq!(q.dx,[0.;3]);assert_eq!(q.regenerator_heat_rate,0.);let z=pancake_gamma_two_zone_trace(c).unwrap();assert_eq!(z.ledger.work,Some(0.));assert_eq!(z.ledger.entropy_production,0.);}
 #[test]fn flow(){for turns_per_time in[-0.2,0.2]{let q=pancake_gamma_two_zone_rates(ZoneConfig{turns_per_time,phase_turns:0.13,initial:[1.15,0.9,1.],..Default::default()}).unwrap();near(q.hot_moles+q.cold_moles,1.,1e-12);near(q.hot_rate_residual,0.,1e-12);near(q.cold_rate_residual,0.,1e-12);assert!(q.bath_entropy_rate>=0.&&q.regenerator_entropy_rate>=0.&&q.mixing_entropy_rate>=0.);}
 let c=ZoneConfig{effectiveness:0.,phase_turns:0.13,initial:[1.15,0.9,1.],..Default::default()};let q=pancake_gamma_two_zone_rates(c).unwrap();assert_eq!(q.exit_temperature,q.source_temperature);assert_eq!(q.regenerator_heat_rate,0.);let q=pancake_gamma_two_zone_rates(ZoneConfig{effectiveness:1.,..c}).unwrap();near(q.exit_temperature,1.,1e-12);}
 #[test]fn finite(){let c=ZoneConfig{phase_turns:0.13,initial:[1.1,0.95,1.02],duration:1.,steps:128,..Default::default()};let z=pancake_gamma_two_zone_trace(c).unwrap();assert_eq!(z.status,"resolved-practical-refinement");near(z.ledger.mass_residual,0.,1e-7);near(z.ledger.energy_residual,0.,1e-7);near(z.ledger.entropy_residual,0.,1e-7);assert!(z.ledger.entropy_production>=0.);let a=pancake_gamma_two_zone_trace(ZoneConfig{steps:64,..c}).unwrap();assert!(z.scaled_refinement<a.scaled_refinement);}
}
#[cfg(test)]mod cardinal{use super::*;
 #[test]fn exact_phase_residual(){let a=pancake_gamma_two_zone_trace(ZoneConfig{phase_turns:0.4,turns_per_time:0.2,duration:0.5,steps:32,..Default::default()}).unwrap().final_state;assert_eq!(a.geometry.phase_turns,0.5);assert_eq!(a.geometry.phase_residual,2_f64.powi(-55));assert!(!a.geometry.geometry_resolved);assert!(a.authoritative_work_rate.is_none());assert!(a.hot_mole_rate.is_none());let b=pancake_gamma_two_zone_trace(ZoneConfig{phase_turns:0.375,turns_per_time:0.25,duration:0.5,steps:32,..Default::default()}).unwrap().final_state;assert_eq!(b.geometry.phase_residual,0.);assert_eq!(b.geometry.authoritative_volume_rate,Some(0.));assert!(b.geometry.geometry_resolved);}
}
#[cfg(test)]mod independent{
 use super::*;
 fn parse(s:&str)->Vec<f64>{s.split(',').map(|x|x.parse().unwrap()).collect()}
 fn cfg(d:&[f64])->ZoneConfig{ZoneConfig{phase_turns:d[0],lead:d[1],turns_per_time:d[2],hot_bath:d[3],cold_bath:d[4],hot_conductance:d[5],cold_conductance:d[6],regenerator_capacity:d[7],effectiveness:d[8],initial:[d[9],d[10],d[11]],..Default::default()}}
 #[test]fn high_precision_rates(){for line in include_str!("../../oracle/pancake-gamma-two-zone-rates.txt").lines(){let f:Vec<_>=line.split('|').collect();let q=pancake_gamma_two_zone_rates(cfg(&parse(f[0]))).unwrap();let g=q.geometry;let a=[g.volume_hot,g.volume_cold,g.volume_rate_hot,g.volume_rate_cold,q.pressure,q.hot_moles,q.cold_moles,q.hot_heat_rate,q.cold_heat_rate,q.work_rate,q.raw_hot_mole_rate,q.regenerator_heat_rate,q.pressure_rate,q.hot_temperature_rate,q.cold_temperature_rate,q.regenerator_temperature_rate,q.bath_entropy_rate,q.regenerator_entropy_rate,q.mixing_entropy_rate,q.raw_hot_mole_rate.abs()];
 for(i,(x,y))in a.into_iter().zip(parse(f[1])).enumerate(){assert!((x-y).abs()<=2e-9*x.abs().max(y.abs()).max(1e-10),"{i}: {x} != {y}")}}}
 #[test]fn independent_traces(){for line in include_str!("../../oracle/pancake-gamma-two-zone-traces.txt").lines(){let f:Vec<_>=line.split('|').collect();let d=parse(f[0]);let z=pancake_gamma_two_zone_trace(ZoneConfig{duration:d[12],steps:128,..cfg(&d)}).unwrap();let q=z.final_state;let l=z.ledger;let a=[q.hot_temperature,q.cold_temperature,q.regenerator_temperature,l.raw_heat_hot,l.raw_heat_cold,l.raw_work,l.raw_hot_mole_transfer,l.raw_regenerator_heat,l.bath_entropy_production,l.regenerator_entropy_production,l.mixing_entropy_production,l.absolute_mole_transfer];
 for(i,(x,y))in a.into_iter().zip(parse(f[1])).enumerate(){assert!((x-y).abs()<=2e-6*y.abs().max(1.),"{i}: {x} != {y}")}assert!(l.normalized_residual<2e-7)}}
}
#[cfg(test)]mod final_time{use super::*;
 #[test]fn exact_requested_frame(){let z=pancake_gamma_two_zone_trace(ZoneConfig{duration:0.735,steps:128,phase_turns:0.137,..Default::default()}).unwrap();let last=z.frames.last().unwrap();assert_eq!(last.time,0.735);assert_eq!(last.rates.geometry.phase_turns,z.final_state.geometry.phase_turns);assert_eq!(last.rates.pressure,z.final_state.pressure);let z=pancake_gamma_two_zone_trace(ZoneConfig{duration:0.,phase_turns:0.137,..Default::default()}).unwrap();assert_eq!(z.panels,0);assert_eq!(z.frames.len(),1);assert_eq!(z.ledger.work,Some(0.));assert_eq!(z.ledger.energy_residual,0.);}
}
