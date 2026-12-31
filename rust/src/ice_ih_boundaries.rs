//! IAPWS R14-08(2011) equations 1 and 6–7, pure water Ice Ih only.
//! International Association for the Properties of Water and Steam.
//! https://iapws.org/public/documents/MdUFK/MeltSub2011.pdf
use crate::water_saturation::water_saturation;
pub const ICE_TRIPLE_T:f64=273.16;
pub const ICE_TRIPLE_P:f64=611.657;
pub const ICE_NUMERICAL_TRIPLE_P:f64=611.654771007894;
const TT:f64=ICE_TRIPLE_T;const PT:f64=ICE_TRIPLE_P;
const MA:[f64;3]=[1195393.37,80818.3159,3338.26860];const MB:[f64;3]=[3.,25.75,103.75];
const SA:[f64;3]=[-21.2144006,27.3203819,-6.10598130];const SB:[f64;3]=[0.00333333333,1.20666667,1.70333333];
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,l:f64,h:f64)->bool{(l..=h).contains(&x)}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum IceBoundaryKind{Melting,Sublimation}
#[derive(Clone,Copy,Debug)]pub struct Boundary{pub t:f64,pub pressure:f64,pub dpdt:f64,pub relative_pressure_uncertainty:f64,pub log_pressure_ratio:f64,pub model:&'static str}
pub fn ice_ih_melting_pressure(t:f64)->Checked<Boundary>{
 if !bounded(t,251.165,TT){return Err("Outside Ice Ih melting correlation domain")}
 let log_theta=((t-TT)/TT).ln_1p();let pressure=PT*(1.-MA.into_iter().zip(MB).map(|(a,b)|a*(b*log_theta).exp_m1()).sum::<f64>());
 let dpdt= -PT/TT*MA.into_iter().zip(MB).map(|(a,b)|a*b*((b-1.)*log_theta).exp()).sum::<f64>();
 Ok(Boundary{t,pressure,dpdt,relative_pressure_uncertainty:0.02,log_pressure_ratio:(pressure/PT).ln(),model:"IAPWS-R14-08-2011-Ih-melting-correlation"})
}
pub fn ice_ih_sublimation_pressure(t:f64)->Checked<Boundary>{
 if !bounded(t,50.,TT){return Err("Outside Ice Ih sublimation correlation domain")}
 let log_theta=((t-TT)/TT).ln_1p();let theta=t/TT;
 let s=SA.into_iter().zip(SB).map(|(a,b)|a*(b*log_theta).exp_m1()).sum::<f64>();let lp=s/theta;
 let derivative=(SA.into_iter().zip(SB).map(|(a,b)|a*b*(b*log_theta).exp()).sum::<f64>()-s)/(theta*t);
 let pressure=PT*lp.exp();let dpdt=pressure*derivative;
 let q=(TT-t)/t;let q130=(130.-t)/t;let last=if t>130.{4e-4*(q-q.ln_1p())}else{1.4e-4+0.04*(q130-q130.ln_1p())};
 let u=1.1e-5_f64.hypot(0.01*q).hypot(last);
 Ok(Boundary{t,pressure,dpdt,relative_pressure_uncertainty:u,log_pressure_ratio:lp,model:"IAPWS-R14-08-2011-Ih-sublimation-correlation"})
}
#[derive(Clone,Copy,Debug)]pub struct BoundaryInverse{pub state:Boundary,pub bracket:[f64;2],pub pressure_residual:f64,pub iterations:usize,pub status:&'static str}
pub fn ice_ih_boundary_temperature(pressure:f64,kind:IceBoundaryKind)->Checked<BoundaryInverse>{
 let curve=match kind{IceBoundaryKind::Melting=>ice_ih_melting_pressure,IceBoundaryKind::Sublimation=>ice_ih_sublimation_pressure};let low=curve(if kind==IceBoundaryKind::Melting{251.165}else{50.})?;let high=curve(TT)?;
 if !bounded(pressure,low.pressure.min(high.pressure),low.pressure.max(high.pressure)){return Err("Pressure outside boundary correlation domain")}
 if pressure==low.pressure||pressure==high.pressure{let state=if pressure==low.pressure{low}else{high};return Ok(BoundaryInverse{state,bracket:[state.t,state.t],pressure_residual:0.,iterations:0,status:"resolved-correlation-endpoint"})}
 let(mut lo,mut hi,mut a,mut b)=(low.t,high.t,low,high);let mut iterations=0;let target=(pressure/PT).ln();
 while iterations<80{let mid=lo+(hi-lo)/2.;if mid==lo||mid==hi{break}let s=curve(mid)?;
 if (kind==IceBoundaryKind::Sublimation&&s.log_pressure_ratio<=target)||(kind==IceBoundaryKind::Melting&&s.log_pressure_ratio>=target){lo=mid;a=s}else{hi=mid;b=s}iterations+=1;}
 let state=if (a.log_pressure_ratio-target).abs()<(b.log_pressure_ratio-target).abs(){a}else{b};
 Ok(BoundaryInverse{state,bracket:[lo,hi],pressure_residual:state.pressure-pressure,iterations,status:"resolved-correlation-bracket"})
}
#[derive(Clone,Copy,Debug)]pub struct PhaseReference{pub t:f64,pub pressure:f64,pub phase:&'static str,pub triple_pressure:Option<f64>,pub saturation:Option<f64>,pub sublimation:Option<f64>,pub melting:Option<f64>,pub band:Option<f64>,pub sublimation_band:Option<f64>,pub melting_band:Option<f64>,pub model:&'static str}
pub fn water_ice_phase_reference(t:f64,p:f64)->Checked<PhaseReference>{
 if !t.is_finite()||!p.is_finite()||p<0.{return Err("Invalid temperature or absolute pressure")}
 let mut q=PhaseReference{t,pressure:p,phase:"unknown-outside-reference",triple_pressure:None,saturation:None,sublimation:None,melting:None,band:None,sublimation_band:None,melting_band:None,model:"reference-correlations-only"};
 if !(50.0..=635.).contains(&t)||p>1e8||p==0.{return Ok(q)}
 if t==TT{q.triple_pressure=Some(PT);q.band=Some(0.01);q.phase=if (p-PT).abs()<=0.01{"triple-reference-band"}else if p<PT{"vapour"}else{"liquid"};return Ok(q)}
 if t>TT{let s=water_saturation(t)?;let band=0.001*s.pressure;q.saturation=Some(s.pressure);q.band=Some(band);q.phase=if (p-s.pressure).abs()<=band{"liquid-vapour-reference-band"}else if p<s.pressure{"vapour"}else{"liquid"};return Ok(q)}
 let s=ice_ih_sublimation_pressure(t)?;let sb=s.pressure*s.relative_pressure_uncertainty;q.sublimation=Some(s.pressure);q.sublimation_band=Some(sb);
 let near_s=(p-s.pressure).abs()<=sb;
 let mut near_m=false;let mut above_m=false;
 if t>=251.165{let m=ice_ih_melting_pressure(t)?;let mb=m.pressure*m.relative_pressure_uncertainty;q.melting=Some(m.pressure);q.melting_band=Some(mb);near_m=(p-m.pressure).abs()<=mb;above_m=p>m.pressure;}
 q.phase=if near_s&&near_m{"ambiguous-reference-bands"}else if near_s{"ice-vapour-reference-band"}else if near_m{"ice-liquid-reference-band"}else if p<s.pressure{"vapour"}else if above_m{"liquid"}else{"ice-Ih"};Ok(q)
}
