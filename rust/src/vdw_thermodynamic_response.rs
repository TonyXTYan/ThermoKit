//! Homogeneous phenomenological reduced van der Waals local thermodynamics.
use crate::statistics::isotherm;
const Z:f64=8./3.;const E:f64=128.*f64::EPSILON;
#[derive(Clone,Copy,Debug)]pub struct SignedValue{pub raw:f64,pub value:Option<f64>,pub error_estimate:f64}
#[derive(Clone,Debug)]pub struct Potential{pub value:SignedValue,pub variables:[&'static str;3],pub gradient:[SignedValue;3],pub hessian:Option<[[SignedValue;3];3]>}
#[derive(Clone,Debug)]pub struct Response{pub cv:f64,pub cp:f64,pub cp_minus_cv:f64,pub isothermal_compressibility:f64,pub thermal_expansivity:f64,pub adiabatic_compressibility:f64,pub dv_dt_at_pressure:f64,pub dv_dp_at_temperature:f64,pub response_condition:f64,pub relative_guard:f64,pub cp_identity_residual:f64}
#[derive(Clone,Debug)]pub struct InverseConditioning{pub temperature_error_estimate:f64,pub volume_per_particle_error_estimate:f64,pub pressure_v_error_estimate:f64,pub pressure_error_estimate:f64}
#[derive(Clone,Debug)]pub struct VdwState{pub t:f64,pub v:f64,pub particles:f64,pub cv:f64,pub volume:f64,pub entropy_over_kb:SignedValue,pub entropy_per_particle:SignedValue,pub pressure:SignedValue,pub native_phase_pressure:f64,pub pressure_t:f64,pub pressure_v:SignedValue,pub entropy_v:f64,pub local_stability:&'static str,pub response_resolved:bool,pub response:Option<Response>,pub u:Potential,pub h:Potential,pub f:Potential,pub g:Potential,pub chemical_potential:SignedValue,pub maxwell_residual:f64,pub log_temperature_from_svn:Option<SignedValue>,pub input_entropy_over_kb:Option<f64>,pub input_volume:Option<f64>,pub reconstructed_entropy_residual:Option<f64>,pub reconstructed_volume_residual:Option<f64>,pub inverse_coordinate_conditioning:Option<InverseConditioning>}
#[derive(Clone,Debug)]pub struct CoexistenceRaw{pub left_pressure_residual:f64,pub right_pressure_residual:f64,pub area_residual:f64,pub chemical_potential_residual:f64,pub latent_identity_residual:f64}
#[derive(Clone,Debug)]pub struct CoexistenceDiagnostics{pub t:f64,pub liquid:f64,pub vapour:f64,pub p:f64,pub status:&'static str,pub raw:Option<CoexistenceRaw>,pub entropy_jump_per_particle:Option<f64>,pub latent_heat_per_particle:Option<f64>,pub enthalpy_jump_per_particle:Option<f64>,pub clapeyron_slope:Option<f64>,pub critical_limit_slope:Option<f64>,pub endpoint_conditioning_estimate:Option<f64>}
fn bounded(x:f64,lo:f64,hi:f64)->bool{(lo..=hi).contains(&x)}
fn sum(xs:&[f64])->f64{let mut s:f64=0.;let mut c=0.;for &x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t;}s+c}
fn diag(raw:f64,error_estimate:f64)->SignedValue{let raw=if raw==0.{0.}else{raw};SignedValue{raw,error_estimate,value:(error_estimate==0.||raw.abs()>1000.*error_estimate).then_some(raw)}}
fn term(x:f64)->SignedValue{diag(x,E*x.abs())}
fn combine(xs:&[SignedValue])->SignedValue{diag(sum(&xs.iter().map(|x|x.raw).collect::<Vec<_>>()),xs.iter().map(|x|x.error_estimate+E*x.raw.abs()).sum())}
fn times(x:SignedValue,k:f64)->SignedValue{diag(x.raw*k,k.abs()*(x.error_estimate+E*x.raw.abs()))}
fn terms(xs:&[f64])->SignedValue{combine(&xs.iter().map(|&x|term(x)).collect::<Vec<_>>())}
fn sym(a:SignedValue,b:SignedValue,c:SignedValue,d:SignedValue,e:SignedValue,f:SignedValue)->[[SignedValue;3];3]{[[a,b,c],[b,d,e],[c,e,f]]}
fn vol_log(v:f64)->f64{(1.5*(v-1.)).ln_1p()}
fn deriv(t:f64,v:f64)->(SignedValue,f64,SignedValue,f64,f64){let d=3.*v-1.;let pt=8./d;let sv=3./d;let vc=v*v*v;let scale=6./vc+24.*t/(d*d);let pv=times(terms(&[(v-1.).powi(2)*(4.*v-1.),4.*(t-1.)*vc]),-6./(vc*d*d));let p=terms(&[8.*t/d,-3./(v*v)]);(p,pt,pv,sv,scale)}
pub fn reduced_vdw_thermodynamics(t:f64,v:f64,n:f64,cv:f64)->Result<VdwState,&'static str>{
 if !bounded(t,0.8,5.)||!bounded(v,0.34,20.)||!bounded(n,1e-3,1e6)||!bounded(cv,0.5,10.){return Err("Bounded reduced homogeneous vdW state")}
 let(p,pt,pv,sv,scale)=deriv(t,v);let s=terms(&[cv*t.ln(),vol_log(v)]);let u=terms(&[Z*cv*t,-3./v]);let f=combine(&[u,times(s,-Z*t)]);let h=combine(&[u,times(p,v)]);let mu=combine(&[f,times(p,v)]);let volume=n*v;let es=times(s,n);
 let tn=times(combine(&[term(v*sv),times(s,-1.)]),t/(n*cv));let ts=t/(n*cv);let tv=-t*sv/(n*cv);let mut_=combine(&[times(s,-Z),term(v*pt)]);
 let unn=combine(&[diag(tn.raw*mut_.raw,tn.raw.abs()*mut_.error_estimate+mut_.raw.abs()*tn.error_estimate+tn.error_estimate*mut_.error_estimate+E*(tn.raw*mut_.raw).abs()),times(pv,-v*v/n)]);
 let up=Potential{value:times(u,n),variables:["S/kB","V/vc","N"],gradient:[term(Z*t),times(p,-1.),mu],hessian:Some(sym(term(Z*ts),term(Z*tv),times(tn,Z),combine(&[times(pv,-1./n),term(-pt*tv)]),combine(&[times(tn,-pt),times(pv,v/n)]),unn))};
 let fp=Potential{value:times(f,n),variables:["T/Tc","V/vc","N"],gradient:[times(es,-Z),times(p,-1.),mu],hessian:Some(sym(term(-Z*n*cv/t),term(-pt),mut_,times(pv,-1./n),times(pv,v/n),times(pv,-v*v/n)))};
 let mut hp=Potential{value:times(h,n),variables:["S/kB","P/pc","N"],gradient:[term(Z*t),term(volume),mu],hessian:None};
 let mut gp=Potential{value:times(mu,n),variables:["T/Tc","P/pc","N"],gradient:[times(es,-Z),term(volume),mu],hessian:None};
 let stability=match pv.value{None=>"marginal-unresolved",Some(x)if x==0.=>"singular",Some(x)if x<0.=>"locally-stable",_=>"unstable"};let resolved=stability=="locally-stable"&&-pv.raw>1e-6*scale;
 let response=if resolved{let cp=cv-t*sv*pt/pv.raw;let vt=-pt/pv.raw;let vp=1./pv.raw;let entropy_err=s.error_estimate;let delta=cp-cv;let rg=(E*scale+pv.error_estimate)/pv.raw.abs();let rt=|x:f64|diag(x,(rg+E)*x.abs());let rs=|x:SignedValue,k:f64|{let v=times(x,k);diag(v.raw,v.error_estimate+rg*v.raw.abs())};
 gp.hessian=Some(sym(rt(-Z*n*cp/t),rt(n*vt),times(s,-Z),rt(n*vp),term(v),diag(0.,0.)));
 hp.hessian=Some(sym(rt(Z*t/(n*cp)),rt(-t*pt/(cp*pv.raw)),rs(s,-Z*t/(n*cp)),rt(n*cv/(cp*pv.raw)),combine(&[term(v),rs(s,t*pt/(cp*pv.raw))]),diag(Z*t*s.raw*s.raw/(n*cp),Z*t*(2.*s.raw.abs()*entropy_err+entropy_err*entropy_err+(rg+E)*s.raw*s.raw)/(n*cp))));
 Some(Response{cv,cp,cp_minus_cv:-t*sv*pt/pv.raw,isothermal_compressibility:-1./(v*pv.raw),thermal_expansivity:vt/v,adiabatic_compressibility:-cv/(v*pv.raw*cp),dv_dt_at_pressure:vt,dv_dp_at_temperature:vp,response_condition:scale/pv.raw.abs(),relative_guard:rg,cp_identity_residual:delta+t*sv*pt/pv.raw})}else{None};
 let native=isotherm(t,v,v)?[0];
 Ok(VdwState{t,v,particles:n,cv,volume,entropy_over_kb:es,entropy_per_particle:s,pressure:p,native_phase_pressure:native,pressure_t:pt,pressure_v:pv,entropy_v:sv,local_stability:stability,response_resolved:resolved,response,u:up,h:hp,f:fp,g:gp,chemical_potential:mu,maxwell_residual:pt-Z*sv,log_temperature_from_svn:None,input_entropy_over_kb:None,input_volume:None,reconstructed_entropy_residual:None,reconstructed_volume_residual:None,inverse_coordinate_conditioning:None})
}
pub fn reduced_vdw_from_svn(s:f64,volume:f64,n:f64,cv:f64)->Result<VdwState,&'static str>{
 if !bounded(s,-1e8,1e8)||!bounded(volume,0.00034,2e7)||!bounded(n,1e-3,1e6)||!bounded(cv,0.5,10.){return Err("Bounded SVN coordinates")}
 let v=volume/n;if !bounded(v,0.34,20.){return Err("Bounded volume per particle")}
 let lt=times(terms(&[s/n,-vol_log(v)]),1./cv);let t=lt.raw.exp();let mut st=reduced_vdw_thermodynamics(t,v,n,cv)?;
 let exact_critical=s==0.&&volume==n;let ve=if exact_critical{0.}else{E*v.abs()};let te=if exact_critical{0.}else{t*(lt.error_estimate+E+st.entropy_v*ve/cv)};let lo=v-ve;let den=3.*lo-1.;
 if !exact_critical&&!(lo>=0.34&&v+ve<=20.&&t-te>=0.8&&t+te<=5.){return Err("Inverse coordinates near bounded domain unresolved")}
 let pv_error=st.pressure_v.error_estimate+24.*te/(den*den)+(216.*(t+te)/den.powi(3)+18./lo.powi(4))*ve;
 let p_error=st.pressure.error_estimate+8.*te/den+(24.*(t+te)/(den*den)+6./lo.powi(3))*ve;
 if !exact_critical&&!(st.pressure_v.value.is_some()&&st.pressure_v.raw.abs()>10.*pv_error&&st.pressure.raw.abs()>10.*p_error){return Err("Inverse coordinate stability or pressure sign unresolved")}
 if st.response_resolved&&pv_error/st.pressure_v.raw.abs()>1e-6{st.response_resolved=false;st.response=None;st.h.hessian=None;st.g.hessian=None;}
 st.log_temperature_from_svn=Some(lt);st.input_entropy_over_kb=Some(s);st.input_volume=Some(volume);st.reconstructed_entropy_residual=Some(st.entropy_over_kb.raw-s);st.reconstructed_volume_residual=Some(st.volume-volume);st.inverse_coordinate_conditioning=Some(InverseConditioning{temperature_error_estimate:te,volume_per_particle_error_estimate:ve,pressure_v_error_estimate:pv_error,pressure_error_estimate:p_error});Ok(st)
}
pub fn reduced_vdw_coexistence_diagnostics(t:f64,l:f64,r:f64,p:f64,cv:f64)->Result<CoexistenceDiagnostics,&'static str>{
 if !bounded(t,0.8,1.)||!bounded(l,0.34,20.)||!bounded(r,0.34,20.)||!bounded(p,0.,20.)||!bounded(cv,0.5,10.)||r<l{return Err("Bounded supplied coexistence endpoints")}
 let gap=r-l;let blank=|status,raw,critical|CoexistenceDiagnostics{t,liquid:l,vapour:r,p,status,raw,entropy_jump_per_particle:None,latent_heat_per_particle:None,enthalpy_jump_per_particle:None,clapeyron_slope:None,critical_limit_slope:critical,endpoint_conditioning_estimate:None};
 if t==1.&&l==1.&&r==1.&&p==1.{return Ok(blank("critical-limit",None,Some(4.)))}
 if t==1.||!(l<1.&&r>1.)||gap<=1e-6_f64*1.0_f64.max(l).max(r){return Ok(blank("coalescing-or-invalid",None,None))}
 let left=deriv(t,l);let right=deriv(t,r);let [pl,pr,area]=isotherm(t,l,r)?;let log=(3.*gap/(3.*l-1.)).ln_1p();let attraction=3.*gap/(l*r);let gibbs=sum(&[-Z*t*log,attraction,p*gap]);let ar=area-p*gap;let raw=CoexistenceRaw{left_pressure_residual:pl-p,right_pressure_residual:pr-p,area_residual:ar,chemical_potential_residual:gibbs,latent_identity_residual:sum(&[attraction,p*gap,-Z*t*log])};let tol=1e-9*1.0_f64.max(p.abs()).max(pl.abs()).max(pr.abs());
 if left.2.value.map_or(true,|x|x>=0.)||right.2.value.map_or(true,|x|x>=0.)||(pl-p).abs()>tol||(pr-p).abs()>tol||ar.abs()>tol*gap||gibbs.abs()>tol*gap{return Ok(blank("unresolved-or-inconsistent",Some(raw),None))}
 let estimate=((pl-p).abs().max((pr-p).abs()).max(ar.abs()/gap).max(gibbs.abs()/gap)+E*(p.abs()+8.*t/(3.*l-1.)+3./l.powi(2)+8.*t/(3.*r-1.)+3./r.powi(2)))/(-left.2.raw).min(-right.2.raw);if estimate>0.01*gap{let mut z=blank("coalescing-conditioned",Some(raw),None);z.endpoint_conditioning_estimate=Some(estimate);return Ok(z)}
 Ok(CoexistenceDiagnostics{t,liquid:l,vapour:r,p,status:"verified-numerical",raw:Some(raw),entropy_jump_per_particle:Some(log),latent_heat_per_particle:Some(Z*t*log),enthalpy_jump_per_particle:Some(attraction+p*gap),clapeyron_slope:Some(Z*log/gap),critical_limit_slope:None,endpoint_conditioning_estimate:Some(estimate)})
}
