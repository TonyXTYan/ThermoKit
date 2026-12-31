//! IAPWS SR1-86(1992) equations (1)–(3), ordinary-water saturation only.
//! https://iapws.org/technical-guidance/release/Supp-sat
pub const WATER_TRIPLE_T:f64=273.16;
pub const WATER_CRITICAL_T:f64=647.096;
pub const WATER_CRITICAL_P:f64=22064000.;
pub const WATER_CRITICAL_DENSITY:f64=322.;
const A:[f64;6]=[-7.85951783,1.84408259,-11.7866497,22.6807411,-15.9618719,1.80122502];
const AP:[f64;6]=[1.,1.5,3.,3.5,4.,7.5];
const B:[f64;6]=[1.99274064,1.09965342,-0.510839303,-1.75493479,-45.5170352,-6.74694450e5];
const BP:[f64;6]=[1./3.,2./3.,5./3.,16./3.,43./3.,110./3.];
const C:[f64;6]=[-2.03150240,-2.68302940,-5.38626492,-17.2991605,-44.7586581,-63.9201063];
const CP:[f64;6]=[1./3.,2./3.,4./3.,3.,37./6.,71./6.];
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn powers(cs:[f64;6],ps:[f64;6],t:f64)->f64{sum(cs.into_iter().zip(ps).map(|(c,p)|c*t.powf(p)))}
type Checked<T>=Result<T,&'static str>;
#[derive(Clone,Copy,Debug)]pub struct Saturation{pub t:f64,pub tau:f64,pub pressure:f64,pub log_pressure_ratio:f64,pub pressure_deficit:f64,pub dpdt:f64,pub d_log_pressure:f64,pub liquid_density:f64,pub vapour_density:f64,pub liquid_specific_volume:f64,pub vapour_specific_volume:f64,pub delta_specific_volume:f64,pub latent_entropy:f64,pub latent_enthalpy:f64,pub at_critical:bool,pub model:&'static str}
pub fn water_saturation(t:f64)->Checked<Saturation>{
 if !t.is_finite()||!(WATER_TRIPLE_T..=WATER_CRITICAL_T).contains(&t){return Err("Temperature outside IAPWS ancillary saturation domain")}
 let tc=WATER_CRITICAL_T;let pc=WATER_CRITICAL_P;let rhoc=WATER_CRITICAL_DENSITY;
 let tau=(tc-t)/tc;let f=powers(A,AP,tau);let df=powers(std::array::from_fn(|i|A[i]*AP[i]),AP.map(|p|p-1.),tau);
 let lp=tc/t*f;let pressure=pc*lp.exp();let deficit=-pc*lp.exp_m1();let dlp=-tc*f/(t*t)-df/t;let dpdt=pressure*dlp;
 let ll=powers(B,BP,tau).ln_1p();let lv=powers(C,CP,tau);let ld=rhoc*ll.exp();let vd=rhoc*lv.exp();
 let dv=(-ll).exp()*(ll-lv).exp_m1()/rhoc;let latent_entropy=dpdt*dv;let latent_enthalpy=t*latent_entropy;
 if !(pressure>0.&&dpdt>0.&&ld>=vd&&vd>0.&&dv>=0.&&latent_enthalpy.is_finite()){return Err("Invalid ancillary output")}
 Ok(Saturation{t,tau,pressure,log_pressure_ratio:lp,pressure_deficit:deficit,dpdt,d_log_pressure:dlp,liquid_density:ld,vapour_density:vd,liquid_specific_volume:1./ld,vapour_specific_volume:1./vd,delta_specific_volume:dv,latent_entropy,latent_enthalpy,at_critical:t==tc,model:"IAPWS-SR1-86-1992-ancillary"})
}
#[derive(Clone,Copy,Debug)]pub struct SaturationInverse{pub state:Saturation,pub bracket:[f64;2],pub pressure_residual:f64,pub iterations:usize,pub status:&'static str}
pub fn water_saturation_temperature(pressure:f64)->Checked<SaturationInverse>{
 let low=water_saturation(WATER_TRIPLE_T)?;let high=water_saturation(WATER_CRITICAL_T)?;
 if !pressure.is_finite()||!(low.pressure..=high.pressure).contains(&pressure){return Err("Pressure outside ancillary saturation domain")}
 if pressure==low.pressure||pressure==high.pressure{let s=if pressure==low.pressure{low}else{high};return Ok(SaturationInverse{state:s,bracket:[s.t,s.t],pressure_residual:s.pressure-pressure,iterations:0,status:"resolved-endpoint"})}
 let(mut lo,mut hi)=(low.t,high.t);let mut state=low;let mut iterations=0;
 while iterations<80{let m=lo+(hi-lo)/2.;state=water_saturation(m)?;if state.pressure==pressure||m==lo||m==hi{break}if state.pressure<pressure{lo=m}else{hi=m}iterations+=1;}
 for candidate in [water_saturation(lo)?,water_saturation(hi)?]{if (candidate.pressure-pressure).abs()<(state.pressure-pressure).abs(){state=candidate;}}
 Ok(SaturationInverse{state,bracket:[lo,hi],pressure_residual:state.pressure-pressure,iterations,status:"resolved-numerical"})
}
