//! Finite grand-canonical reference and SI continuum photon-cavity equilibrium.
use std::f64::consts::PI;
const EPS:f64=f64::EPSILON;
const K_B:f64=1.380649e-23;const H_PLANCK:f64=6.62607015e-34;const C_LIGHT:f64=299792458.;const ZETA3:f64=1.2020569031595942854;
type Checked<T>=Result<T,&'static str>;
fn bounds(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn logsum(xs:impl IntoIterator<Item=f64>)->f64{let v=xs.into_iter().collect::<Vec<_>>();let m=v.iter().copied().fold(f64::NEG_INFINITY,f64::max);if m==f64::NEG_INFINITY{m}else{m+sum(v.into_iter().map(|x|(x-m).exp())).ln()}}
fn logadd(a:f64,b:f64)->f64{let m=a.max(b);if m==f64::NEG_INFINITY{m}else{m+(a.min(b)-m).exp().ln_1p()}}
fn two_diff(a:f64,b:f64)->[f64;2]{let x=a-b;let z=x-a;[x,(a-(x-z))-(b+z)]}
fn two_product(a:f64,b:f64)->[f64;2]{let p=a*b;[p,a.mul_add(b,-p)]}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum Statistics{Bose,Fermi,Classical}
#[derive(Clone,Copy,Debug)]pub struct Level{pub energy:f64,pub degeneracy:u32}
#[derive(Clone,Debug)]pub struct GasSettings{pub statistics:Statistics,pub levels:Vec<Level>,pub kt:f64}
#[derive(Clone,Copy,Debug)]struct ParsedLevel{energy:f64,degeneracy:u32,difference:[f64;2],gap:f64,log_absolute_gap:f64}
struct Params<'a>{s:&'a GasSettings,list:Vec<ParsedLevel>,minimum:f64,capacity:u32}
fn parse(s:&GasSettings)->Checked<Params<'_>>{
 if s.levels.is_empty()||s.levels.len()>256||!bounds(s.kt,1e-100,1e100){return Err("Invalid finite gas settings")}
 if s.levels.iter().any(|l|!bounds(l.energy,-1e100,1e100)||l.degeneracy<1||l.degeneracy>1_000_000){return Err("Invalid energy or degeneracy")}
 let minimum=s.levels.iter().map(|l|l.energy).fold(f64::INFINITY,f64::min);let capacity=s.levels.iter().map(|l|l.degeneracy).sum();
 let mut list=Vec::with_capacity(s.levels.len());for l in &s.levels{let difference=two_diff(l.energy,minimum);let gap=sum(difference.map(|x|x/s.kt));if !bounds(gap,0.,1e6){return Err("Reduced energy span exceeds bounded reference domain")}
  let log_absolute_gap=if l.energy==minimum{f64::NEG_INFINITY}else{sum(difference).ln()};list.push(ParsedLevel{energy:l.energy,degeneracy:l.degeneracy,difference,gap,log_absolute_gap});}
 Ok(Params{s,list,minimum,capacity})
}
#[derive(Clone,Copy)]struct Orbital{mean:f64,variance:f64,log_xi:f64,mean_log:f64,variance_log:f64,log_xi_log:f64,hole_log:Option<f64>,entropy_log:f64,entropy_sign:f64}
fn orbital(stat:Statistics,x:f64,entropy_factor:f64)->Checked<Orbital>{
 match stat{
 Statistics::Bose=>{
  if x<=0.{return Err("Bose chemical potential must be strictly below ground")}
  let den=-(-x).exp_m1();let mean_log=-x-den.ln();let variance_log=mean_log-den.ln();
  let mean=if x<680.{crate::statistics::occupations(x)?[0]}else{(-x).exp()/den};let log_xi=if x<std::f64::consts::LN_2{-den.ln()}else{-(-(-x).exp()).ln_1p()};let log_xi_log=if x>40.{-x}else{log_xi.ln()};
  Ok(Orbital{mean,variance:mean*(1.+mean),log_xi,mean_log,variance_log,log_xi_log,hole_log:None,entropy_log:logadd(x.ln()+mean_log,log_xi_log),entropy_sign:1.})
 },
 Statistics::Fermi=>{
  let a=x.abs();let q=(-a).exp();let d=q.ln_1p();let mean_log=-x.max(0.)-d;let hole_log=-(-x).max(0.)-d;let variance_log=mean_log+hole_log;
  // Native positive-reduced-energy occupation routine, direct hole side.
  let mean=if x>0.&&x<680.{crate::statistics::occupations(x)?[2]}else if x>=0.{q/(1.+q)}else{1./(1.+q)};
  let variance=q/(1.+q).powi(2);let log_xi=(-x).max(0.)+d;let soft_log=if a>40.{-a}else{d.ln()};let log_xi_log=if x<0.{logadd((-x).ln(),soft_log)}else{soft_log};
  Ok(Orbital{mean,variance,log_xi,mean_log,variance_log,log_xi_log,hole_log:Some(hole_log),entropy_log:logadd(soft_log,if a==0.{f64::NEG_INFINITY}else{a.ln()-a-d}),entropy_sign:1.})
 },
 Statistics::Classical=>{let mean_log=-x;if mean_log>100.{return Err("Classical occupation exceeds bounded reference domain")}let term=entropy_factor;let sign=if term==0.{0.}else{term.signum()};let mean=mean_log.exp();
  Ok(Orbital{mean,variance:mean,log_xi:mean,mean_log,variance_log:mean_log,log_xi_log:mean_log,hole_log:None,entropy_log:if sign==0.{f64::NEG_INFINITY}else{mean_log+term.abs().ln()},entropy_sign:sign})}
 }
}
#[derive(Clone,Copy)]struct Mode{l:ParsedLevel,x:f64,o:Orbital,g:f64,log_count:f64,log_variance:f64}
struct Moments{modes:Vec<Mode>,log_number:f64,log_variance:f64,log_holes:Option<f64>}
fn moments(p:&Params,coordinate:f64)->Checked<Moments>{
 let bose=p.s.statistics==Statistics::Bose;if !bounds(coordinate,if bose{-40.}else{-1e6},if bose{1e6f64.ln()}else{1e6}){return Err("Reduced chemical coordinate outside bounded domain")}
 let mut modes=Vec::new();for l in &p.list{
  let x=if bose{l.gap+coordinate.exp()}else{let m=two_product(coordinate,p.s.kt);sum([l.difference[0],l.difference[1],-m[0],-m[1]])/p.s.kt};
  let m=two_product(coordinate,p.s.kt);let entropy_factor=if p.s.statistics==Statistics::Classical{sum([p.s.kt,l.difference[0],l.difference[1],-m[0],-m[1]])/p.s.kt}else{1.+x};let o=orbital(p.s.statistics,x,entropy_factor)?;let g=(l.degeneracy as f64).ln();modes.push(Mode{l:*l,x,o,g,log_count:g+o.mean_log,log_variance:g+o.variance_log});
 }
 let log_number=logsum(modes.iter().map(|m|m.log_count));let log_variance=logsum(modes.iter().map(|m|m.log_variance));let log_holes=(p.s.statistics==Statistics::Fermi).then(||logsum(modes.iter().map(|m|m.g+m.o.hole_log.unwrap())));
 Ok(Moments{modes,log_number,log_variance,log_holes})
}
fn signed_sum(terms:Vec<(f64,f64)>)->(Option<f64>,Option<f64>){
 let scale_log=logsum(terms.iter().map(|t|t.1));if scale_log==f64::NEG_INFINITY{return (Some(0.),Some(f64::NEG_INFINITY))}
 let rel=sum(terms.iter().map(|(s,l)|s*(l-scale_log).exp()));let error=64.*EPS*(1.+scale_log.abs()+terms.iter().filter(|(_,l)|l.is_finite()).map(|(_,l)|l.abs()).fold(0.,f64::max));if rel.abs()*1e-3<=error{return (None,None)}
 let log_abs=scale_log+rel.abs().ln();(Some(rel.signum()*log_abs.exp()),Some(log_abs))
}
#[derive(Clone,Copy,Debug)]pub struct LevelResult{pub energy:f64,pub degeneracy:u32,pub reduced_energy:f64,pub mean_per_orbital:f64,pub variance_per_orbital:f64,pub log_mean_per_orbital:f64,pub log_variance_per_orbital:f64,pub mean_count:f64,pub log_mean_count:f64,pub log_xi_per_orbital:f64,pub log_hole_per_orbital:Option<f64>}
#[derive(Clone,Debug)]pub struct GasResult{pub statistics:Statistics,pub kt:f64,pub ground_energy:f64,pub reduced_mu:f64,pub log_reduced_gap:Option<f64>,pub mu:Option<f64>,pub mu_resolution:&'static str,pub ensemble:&'static str,pub capacity:Option<u32>,pub mean_number:f64,pub log_mean_number:f64,pub hole_count:Option<f64>,pub log_hole_count:Option<f64>,pub number_variance:f64,pub log_number_variance:f64,pub number_response:f64,pub mean_energy_above_ground:f64,pub log_mean_energy_above_ground:f64,pub mean_energy:Option<f64>,pub log_abs_mean_energy:Option<f64>,pub energy_resolution:&'static str,pub energy_variance:f64,pub relative_energy_variance:f64,pub log_relative_energy_variance:f64,pub relative_number_energy_covariance:f64,pub log_relative_number_energy_covariance:f64,pub fixed_mean_heat_capacity_over_kb:f64,pub log_fixed_mean_heat_capacity_over_kb:f64,pub entropy_over_kb:Option<f64>,pub log_abs_entropy_over_kb:Option<f64>,pub entropy_resolution:&'static str,pub log_xi:f64,pub log_log_xi:f64,pub grand_potential:f64,pub ground_fraction:f64,pub dilute_classical_approximation:bool,pub levels:Vec<LevelResult>}
fn result(p:&Params,coordinate:f64,m:Moments)->GasResult{
 let kt=p.s.kt;let modes=&m.modes;let log_number=m.log_number;let log_variance=m.log_variance;
 let energy_log=logsum(modes.iter().filter(|x|x.l.energy!=p.minimum).map(|x|x.log_count+x.l.log_absolute_gap));
 let (absolute,log_abs_energy)=signed_sum(modes.iter().map(|x|(x.l.energy.signum(),if x.l.energy==0.{f64::NEG_INFINITY}else{x.log_count+x.l.energy.abs().ln()})).collect());
 let (entropy,log_abs_entropy)=signed_sum(modes.iter().map(|x|(x.o.entropy_sign,x.g+x.o.entropy_log)).collect());
 let log_xi_log=logsum(modes.iter().map(|x|x.g+x.o.log_xi_log));
 let mut terms=Vec::new();for i in 0..modes.len(){for j in 0..i{let d=sum(two_diff(modes[i].l.energy,modes[j].l.energy));if d!=0.{terms.push(modes[i].log_variance+modes[j].log_variance-log_variance+2.*(d.abs().ln()-kt.ln()))}}}
 let heat_log=logsum(terms);
 let absolute_variance_log=logsum(modes.iter().filter(|x|x.l.energy!=0.).map(|x|x.log_variance+2.*x.l.energy.abs().ln()));
 let relative_cov_log=logsum(modes.iter().filter(|x|x.l.energy!=p.minimum).map(|x|x.log_variance+x.l.log_absolute_gap));
 let relative_var_log=logsum(modes.iter().filter(|x|x.l.energy!=p.minimum).map(|x|x.log_variance+2.*x.l.log_absolute_gap));
 let ground_log=logsum(modes.iter().filter(|x|x.l.energy==p.minimum).map(|x|x.log_count));let reduced_mu=if p.s.statistics==Statistics::Bose{-coordinate.exp()}else{coordinate};let mu_product=two_product(reduced_mu,kt);let absolute_mu=sum([p.minimum,mu_product[0],mu_product[1]]);let mu=if p.s.statistics==Statistics::Bose&&absolute_mu.abs()<=64.*EPS*p.minimum.abs().max(mu_product[0].abs()){None}else{Some(absolute_mu)};
 let levels=modes.iter().map(|x|LevelResult{energy:x.l.energy,degeneracy:x.l.degeneracy,reduced_energy:x.x,mean_per_orbital:x.o.mean,variance_per_orbital:x.o.variance,log_mean_per_orbital:x.o.mean_log,log_variance_per_orbital:x.o.variance_log,mean_count:if p.s.statistics==Statistics::Fermi{x.log_count.exp().min(x.l.degeneracy as f64)}else{x.log_count.exp()},log_mean_count:x.log_count,log_xi_per_orbital:x.o.log_xi,log_hole_per_orbital:x.o.hole_log}).collect();
 GasResult{statistics:p.s.statistics,kt,ground_energy:p.minimum,reduced_mu,log_reduced_gap:(p.s.statistics==Statistics::Bose).then_some(coordinate),mu,mu_resolution:if mu.is_none(){"unresolved-cancellation"}else{"resolved"},ensemble:"grand-canonical",capacity:(p.s.statistics==Statistics::Fermi).then_some(p.capacity),mean_number:if p.s.statistics==Statistics::Fermi{log_number.exp().min(p.capacity as f64)}else{log_number.exp()},log_mean_number:log_number,hole_count:m.log_holes.map(|x|x.exp().min(p.capacity as f64)),log_hole_count:m.log_holes,number_variance:log_variance.exp(),log_number_variance:log_variance,number_response:(log_variance-kt.ln()).exp(),mean_energy_above_ground:energy_log.exp(),log_mean_energy_above_ground:energy_log,mean_energy:absolute,log_abs_mean_energy:log_abs_energy,energy_resolution:if absolute.is_none(){"unresolved-cancellation"}else{"resolved"},energy_variance:absolute_variance_log.exp(),relative_energy_variance:relative_var_log.exp(),log_relative_energy_variance:relative_var_log,relative_number_energy_covariance:relative_cov_log.exp(),log_relative_number_energy_covariance:relative_cov_log,fixed_mean_heat_capacity_over_kb:heat_log.exp(),log_fixed_mean_heat_capacity_over_kb:heat_log,entropy_over_kb:entropy,log_abs_entropy_over_kb:log_abs_entropy,entropy_resolution:if entropy.is_none(){"unresolved-cancellation"}else{"resolved"},log_xi:log_xi_log.exp(),log_log_xi:log_xi_log,grand_potential:-(log_xi_log+kt.ln()).exp(),ground_fraction:(ground_log-log_number).exp().min(1.),dilute_classical_approximation:modes.iter().all(|x|x.o.mean_log<=0.01f64.ln()),levels}
}
pub fn finite_grand_gas(settings:&GasSettings,coordinate:f64)->Checked<GasResult>{
 let p=parse(settings)?;let m=moments(&p,coordinate)?;Ok(result(&p,coordinate,m))
}
#[derive(Clone,Debug)]pub struct SolveResult{pub status:&'static str,pub state:Option<GasResult>,pub coordinate:Option<f64>,pub bracket:[f64;2],pub log_residual:Option<f64>,pub coordinate_uncertainty:Option<f64>,pub iterations:usize,pub solves_holes:bool,pub target:f64}
pub fn solve_finite_grand_mean(settings:&GasSettings,target:f64)->Checked<SolveResult>{
 let p=parse(settings)?;if !bounds(target,1e-200,1e12)||(settings.statistics==Statistics::Fermi&&target>=p.capacity as f64){return Err("Target outside finite grand mean domain")}
 let holes=settings.statistics==Statistics::Fermi&&target>p.capacity as f64/2.;let lt=(if holes{p.capacity as f64-target}else{target}).ln();let bose=settings.statistics==Statistics::Bose;
 if settings.statistics==Statistics::Classical{let weights=p.list.iter().map(|l|if l.energy==p.minimum{l.degeneracy as f64}else{((l.degeneracy as f64).ln()-l.gap).exp()}).collect::<Vec<_>>();let z=sum(weights.iter().copied());let delta=sum(std::iter::once(target).chain(weights.iter().map(|w|-w)))/z;let c=if delta.abs()<0.5{delta.ln_1p()}else{lt-z.ln()};let m=moments(&p,c)?;let residual=m.log_number-lt;let uncertain=64.*EPS*sum(weights.iter().zip(&p.list).filter(|(_,l)|l.energy!=p.minimum).map(|(&w,_)|w))/z;let resolved=uncertain==0.||c.abs()*1e-3>uncertain;return Ok(SolveResult{status:if resolved{"resolved"}else{"unresolved-precision"},state:resolved.then(||result(&p,c,m)),coordinate:Some(c),bracket:[c,c],log_residual:Some(residual),coordinate_uncertainty:Some(uncertain),iterations:0,solves_holes:false,target})}
 let(mut lo,mut hi)=if bose{(-40.,1e6f64.ln())}else{(-1e6,1e6)};
 let metric=|m:&Moments|if holes{m.log_holes.unwrap()}else{m.log_number};let residual=|m:&Moments|(if bose||holes{-1.}else{1.})*(metric(m)-lt);
 if residual(&moments(&p,lo)?)>0.||residual(&moments(&p,hi)?)<0.{return Ok(SolveResult{status:"unresolved-outside-bracket",state:None,coordinate:None,bracket:[lo,hi],log_residual:None,coordinate_uncertainty:None,iterations:0,solves_holes:holes,target})}
 let mut mid=lo;let mut m=moments(&p,mid)?;let mut iterations=0;
 while iterations<160{mid=lo+(hi-lo)/2.;m=moments(&p,mid)?;let r=residual(&m);if mid==lo||mid==hi||r==0.{break}if r<0.{lo=mid}else{hi=mid}iterations+=1;}
 let lr=metric(&m)-lt;let relative_slope=(m.log_variance-metric(&m)+if bose{mid}else{0.}).exp();let uncertainty=64.*EPS*lt.abs().max(1.)/relative_slope;let resolved=uncertainty.is_finite()&&uncertainty<=1e-7&&lr.abs()<=1e-9;
 Ok(SolveResult{status:if resolved{"resolved"}else{"unresolved-plateau-or-precision"},state:resolved.then(||result(&p,mid,m)),coordinate:Some(mid),bracket:[lo,hi],log_residual:Some(lr),coordinate_uncertainty:uncertainty.is_finite().then_some(uncertainty),iterations,solves_holes:holes,target})
}

#[derive(Clone,Copy,Debug)]pub struct PhotonCavity{pub t:f64,pub v:f64,pub chemical_potential:f64,pub energy_density:f64,pub pressure:f64,pub u:f64,pub number_density:f64,pub n:f64,pub entropy:f64,pub f:f64,pub log_xi:f64,pub heat_capacity:f64,pub exitance:f64,pub blackbody_exitance:f64,pub energy_variance:f64,pub number_variance:f64}
pub fn photon_cavity_equilibrium(t:f64,v:f64)->Checked<PhotonCavity>{
 if !bounds(t,1e-3,1e8)||!bounds(v,1e-18,1e18){return Err("Invalid photon cavity domain")}
 let a_rad=8.*PI.powi(5)*K_B.powi(4)/(15.*H_PLANCK.powi(3)*C_LIGHT.powi(3));let n_coeff=16.*PI*ZETA3*(K_B/(H_PLANCK*C_LIGHT)).powi(3);
 let ed=a_rad*t.powi(4);let u=ed*v;let nd=n_coeff*t.powi(3);let n=nd*v;let heat_capacity=4.*u/t;
 Ok(PhotonCavity{t,v,chemical_potential:0.,energy_density:ed,pressure:ed/3.,u,number_density:nd,n,entropy:4.*u/(3.*t),f:-u/3.,log_xi:u/(3.*K_B*t),heat_capacity,exitance:C_LIGHT*ed/4.,blackbody_exitance:crate::statistics::radiation(t,1.)?[2],energy_variance:K_B*t*t*heat_capacity,number_variance:PI*PI/(6.*ZETA3)*n})
}
#[derive(Clone,Copy,Debug)]pub struct PhotonSpectrum{pub t:f64,pub frequency:f64,pub x:f64,pub mean:f64,pub mean_energy:f64,pub density:f64,pub radiance:f64}
pub fn photon_cavity_spectrum(t:f64,frequency:f64)->Checked<PhotonSpectrum>{
 if !(t.is_finite()&&t>0.&&frequency.is_finite()&&frequency>0.){return Err("Expected positive temperature and frequency")}
 let x=(H_PLANCK/K_B)*(frequency/t);let mean=if x<680.{crate::statistics::occupations(x)?[0]}else{(-x).exp()/(-(-x).exp_m1())};let lm=-x-(-(-x).exp_m1()).ln();let le=H_PLANCK.ln()+frequency.ln()+lm;let ld=(8.*PI/C_LIGHT.powi(3)).ln()+2.*frequency.ln()+le;let energy=le.exp();let density=ld.exp();let radiance=(ld+(C_LIGHT/(4.*PI)).ln()).exp();if ![x,mean,energy,density,radiance].iter().all(|x|x.is_finite()){return Err("Result outside finite floating-point range")}
 Ok(PhotonSpectrum{t,frequency,x,mean,mean_energy:energy,density,radiance})
}
#[derive(Clone,Copy,Debug)]pub struct PhotonAdiabatic{pub initial:PhotonCavity,pub final_state:PhotonCavity,pub work:f64,pub heat:f64,pub delta_u:f64,pub delta_entropy:f64,pub delta_mean_number:f64,pub log_temperature_ratio:f64}
pub fn photon_adiabatic_expansion(t:f64,v:f64,final_volume:f64)->Checked<PhotonAdiabatic>{
 let initial=photon_cavity_equilibrium(t,v)?;if !bounds(final_volume,1e-18,1e18){return Err("Invalid final cavity volume")}
 let ratio=(final_volume-v)/v;let lr=if ratio.abs()<0.5{ratio.ln_1p()}else{(final_volume/v).ln()};let final_state=photon_cavity_equilibrium(t*(-lr/3.).exp(),final_volume)?;let work=-initial.u*(-lr/3.).exp_m1();
 Ok(PhotonAdiabatic{initial,final_state,work,heat:0.,delta_u:-work,delta_entropy:0.,delta_mean_number:0.,log_temperature_ratio:-lr/3.})
}
#[derive(Clone,Copy,Debug)]pub struct Direction{pub direction:[f64;3],pub weight:f64}
#[derive(Clone,Copy,Debug)]pub struct DirectionMoments{pub count:usize,pub xx:f64,pub yy:f64,pub zz:f64,pub xy:Option<f64>,pub xz:Option<f64>,pub yz:Option<f64>,pub cross_resolution:&'static str,pub outgoing_flux_fraction:f64}
#[derive(Default)]struct Expansion{partials:Vec<f64>}
impl Expansion{
 fn add(&mut self,mut x:f64){let mut j=0;for i in 0..self.partials.len(){let mut y=self.partials[i];if x.abs()<y.abs(){std::mem::swap(&mut x,&mut y)}let hi=x+y;let lo=y-(hi-x);if lo!=0.{self.partials[j]=lo;j+=1;}x=hi;}self.partials.truncate(j);if x!=0.{self.partials.push(x)}}
 fn value(&self)->f64{sum(self.partials.iter().copied())}
}
fn triple(w:f64,x:f64,y:f64)->[f64;4]{let[p,e]=two_product(w,x);let[a,b]=two_product(p,y);let[c,d]=two_product(e,y);[a,b,c,d]}
pub fn photon_direction_moments(samples:&[Direction])->Checked<DirectionMoments>{
 if samples.is_empty()||samples.len()>65536{return Err("Invalid direction sample list")}
 let mut maximum:f64=0.;for s in samples{if !s.direction.iter().all(|&x|bounds(x,-1.,1.))||!bounds(s.weight,1e-100,1e100){return Err("Invalid directional sample")}let [x,y,z]=s.direction;if (x*x+y*y+z*z-1.).abs()>1e-10{return Err("Expected unit direction")}maximum=maximum.max(s.weight);}
 let scale=2f64.powf(maximum.log2().floor());let mut acc:[Expansion;8]=std::array::from_fn(|_|Expansion::default());let mut underflow=[false;3];let mut positive_underflow=[false;4];
 for s in samples{let[x,y,z]=s.direction;let w=s.weight/scale;acc[0].add(w);
  for(i,(a,b))in [(x,x),(y,y),(z,z),(x,y),(x,z),(y,z)].into_iter().enumerate(){for term in triple(w,a,b){acc[i+1].add(term)}if a!=0.&&b!=0.&&((w*a).abs()<f64::MIN_POSITIVE||(w*a*b).abs()<f64::MIN_POSITIVE){if i>=3{underflow[i-3]=true}else{positive_underflow[i]=true}}}
  for term in two_product(w,z.max(0.)){acc[7].add(term)}if z>0.&&w*z<f64::MIN_POSITIVE{positive_underflow[3]=true}
 }
 let total=acc[0].value();let mut vals:[f64;7]=std::array::from_fn(|i|acc[i+1].value()/total);
 for i in 0..4{let idx=if i==3{6}else{i};if positive_underflow[i]&&vals[idx].abs()<=8.*samples.len() as f64*f64::from_bits(1)/total{
  vals[idx]=(logsum(samples.iter().map(|s|{let x=if i==3{s.direction[2].max(0.)}else{s.direction[i].abs()};if x==0.{f64::NEG_INFINITY}else{(s.weight/scale).ln()+if i==3{x.ln()}else{2.*x.ln()}}}))-total.ln()).exp();}}
 let signed:[Option<f64>;3]=std::array::from_fn(|i|{let v=vals[3+i];(!(underflow[i]&&v.abs()<=8.*samples.len() as f64*f64::from_bits(1)/total)).then_some(v)});
 Ok(DirectionMoments{count:samples.len(),xx:vals[0],yy:vals[1],zz:vals[2],xy:signed[0],xz:signed[1],yz:signed[2],cross_resolution:if signed.iter().any(Option::is_none){"underflow-unresolved"}else{"resolved"},outgoing_flux_fraction:vals[6]})
}
pub fn photon_isotropic_moments(polar:usize,azimuth:usize)->Checked<DirectionMoments>{
 if !(4..=256).contains(&polar)||polar%2!=0||!(4..=256).contains(&azimuth)||azimuth%2!=0{return Err("Invalid even angular resolution")}
 let mut samples=Vec::with_capacity(polar*azimuth);for i in 0..polar{let z=-1.+(2*i+1)as f64/polar as f64;let r=(1.-z*z).sqrt();for j in 0..azimuth{let a=2.*PI*j as f64/azimuth as f64;samples.push(Direction{direction:[r*a.cos(),r*a.sin(),z],weight:1.})}}
 photon_direction_moments(&samples)
}
