//! Reference ideal gas (S in k_B, kT in energy units) and binary regular solution.
pub type Checked<T>=Result<T,&'static str>;
const MIN:f64=1e-40;const MAX:f64=1e40;const EPS:f64=f64::EPSILON;
fn bounded(v:f64,l:f64,h:f64)->bool{v.is_finite()&&v>=l&&v<=h}
fn positive(v:f64)->bool{bounded(v,MIN,MAX)}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c)=(0_f64,0_f64);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t;}s+c}
fn prod(xs:&[f64])->f64{if xs.contains(&0.){return 0.}let mut p=1.;let mut stable=true;for &x in xs{p*=x;if !p.is_finite()||p.abs()<1e-280{stable=false}}if stable{p}else{xs.iter().fold(1.,|s,x|s*x.signum())*sum(xs.iter().map(|x|x.abs().ln())).exp()}}
fn product_error(a:f64,b:f64)->(f64,f64){let p=a*b;let sa=134217729.*a;let sb=134217729.*b;let ah=sa-(sa-a);let bh=sb-(sb-b);(p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh))}
fn quotient_minus(n:f64,d:f64,a:f64)->f64{let(p,e)=product_error(d,a);sum([n,-p,-e])/d}
fn log_ratio(a:f64,b:f64)->f64{let d=(b-a)/a;if d.abs()<0.5{d.ln_1p()}else{(b/a).ln()}}
fn log_product_ratio(num:f64,a:f64,b:f64)->f64{let(p,e)=product_error(a,b);let d=(num-p-e)/p;if d.abs()<0.5{d.ln_1p()}else{(num/p).ln()-(e/p).ln_1p()}}
fn difference(a:f64,b:f64)->Option<f64>{let v=a+b;let scale=a.abs()+b.abs();if ((a<0.&&b>0.)||(a>0.&&b<0.))&&v.abs()<=64.*EPS*scale{None}else{v.is_finite().then_some(v)}}
fn factor(v:Option<f64>,xs:&[f64])->Option<f64>{v.and_then(|v|{let mut a=vec![v];a.extend_from_slice(xs);let p=prod(&a);p.is_finite().then_some(p)})}
fn sym(a:Option<f64>,b:Option<f64>,c:Option<f64>,d:Option<f64>,e:Option<f64>,f:Option<f64>)->[[Option<f64>;3];3]{[[a,b,c],[b,d,e],[c,e,f]]}
#[derive(Clone,Copy,Debug,PartialEq)]
pub struct Reference{pub cv:f64,pub kt0:f64,pub specific_volume0:f64,pub entropy0:f64}
impl Default for Reference{fn default()->Self{Self{cv:1.5,kt0:1.,specific_volume0:1.,entropy0:0.}}}
impl Reference{fn valid(self)->bool{bounded(self.cv,0.001,1000.)&&positive(self.kt0)&&positive(self.specific_volume0)&&bounded(self.entropy0,-1e6,1e6)}}
#[derive(Clone,Copy,Debug)]
pub enum Basis{TVN{kt:f64,v:f64},SVN{s:f64,v:f64},SPN{s:f64,p:f64},TPN{kt:f64,p:f64}}
#[derive(Clone,Debug)]
pub struct Natural{pub variables:[Option<f64>;3],pub gradient:[Option<f64>;3],pub hessian:[[Option<f64>;3];3]}
#[derive(Clone,Debug)]
pub struct IdealState{pub reference:Reference,pub kt:f64,pub v:f64,pub n:f64,pub p:f64,pub s:Option<f64>,pub specific_entropy:Option<f64>,pub u:f64,pub h:f64,pub f:Option<f64>,pub g:Option<f64>,pub mu:Option<f64>,pub entropy_resolved:bool,pub natural:[Natural;4]}
fn from_log(t0:f64,d:f64)->Checked<f64>{let t=t0*d.exp();if positive(t){Ok(t)}else{Err("Temperature outside reference domain")}}
pub fn ideal_thermodynamic_state(basis:Basis,n:f64,r:Reference)->Checked<IdealState>{
 if !positive(n)||!r.valid(){return Err("Invalid amount or ideal-gas reference")}
 let(c,t0,v0,s0)=(r.cv,r.kt0,r.specific_volume0,r.entropy0);
 let (kt,v,given_s,given_p)=match basis{
  Basis::TVN{kt,v}=>{if !positive(kt)||!positive(v){return Err("Invalid temperature or volume")}(kt,v,None,None)}
  Basis::SVN{s,v}=>{if !bounded(s,-1e50,1e50)||!positive(v){return Err("Invalid entropy or volume")}(from_log(t0,sum([quotient_minus(s,n,s0),-log_product_ratio(v,n,v0)])/c)?,v,Some(s),None)}
  Basis::TPN{kt,p}=>{if !positive(kt)||!bounded(p,1e-120,1e120){return Err("Invalid temperature or pressure")}let v=n*kt/p;if !positive(v){return Err("Volume outside reference domain")}(kt,v,None,Some(p))}
  Basis::SPN{s,p}=>{if !bounded(s,-1e50,1e50)||!bounded(p,1e-120,1e120){return Err("Invalid entropy or pressure")}let kt=from_log(t0,sum([quotient_minus(s,n,s0),-log_product_ratio(t0,p,v0)])/(c+1.))?;let v=n*kt/p;if !positive(v){return Err("Volume outside reference domain")}(kt,v,Some(s),Some(p))}
 };
 let p=given_p.unwrap_or(n*kt/v);
 let (terms,s_err)=if let Some(s)=given_s{let z=s/n;let (p,e)=product_error(z,n);(vec![z],(s-p-e).abs()/n)}else{let lt=log_ratio(t0,kt);let lv=log_product_ratio(v,n,v0);(vec![s0,c*lt,lv],64.*EPS*((c*lt).abs()+lv.abs()))};
 let s=sum(terms.iter().copied());let s_resolved=s_err==0.||s.abs()>s_err;
 let coef=|a:&[f64]|{let z=sum(a.iter().copied().chain(terms.iter().map(|x|-x)));(s_err==0.||z.abs()>s_err).then_some(z)};
 let z=coef(&[0.]);let one=coef(&[1.]);let cf=coef(&[c]);let cg=coef(&[c,1.]);
 let entropy=given_s.or_else(||s_resolved.then(||prod(&[n,s])));let mu=factor(cg,&[kt]);let f=factor(cf,&[n,kt]);let g=factor(cg,&[n,kt]);let u=prod(&[c,n,kt]);let h=prod(&[c+1.,n,kt]);
 let natural=[
 Natural{variables:[entropy,Some(v),Some(n)],gradient:[Some(kt),Some(-p),mu],hessian:sym(Some(kt/(c*n)),Some(-kt/(c*v)),factor(one,&[kt/(c*n)]),Some(p/v*(1.+1./c)),factor(cg,&[-kt/(c*v)]),Some(prod(&[c+(1.-s).powi(2),kt/(c*n)])))},
 Natural{variables:[entropy,Some(p),Some(n)],gradient:[Some(kt),Some(v),mu],hessian:sym(Some(kt/((c+1.)*n)),Some(kt/((c+1.)*p)),factor(z,&[kt/((c+1.)*n)]),Some(-v/p*c/(c+1.)),factor(cg,&[kt/((c+1.)*p)]),factor(z.map(|x|x*x),&[kt/((c+1.)*n)]))},
 Natural{variables:[Some(kt),Some(v),Some(n)],gradient:[entropy.map(|s|-s),Some(-p),mu],hessian:sym(Some(-c*n/kt),Some(-n/v),one,Some(p/v),Some(-kt/v),Some(kt/n))},
 Natural{variables:[Some(kt),Some(p),Some(n)],gradient:[entropy.map(|s|-s),Some(v),mu],hessian:sym(Some(-(c+1.)*n/kt),Some(n/p),z,Some(-v/p),Some(kt/p),Some(0.))}
 ];
 if ![u,h,p].iter().all(|x|x.is_finite())||natural.iter().flat_map(|a|a.gradient.iter().chain(a.hessian.iter().flatten())).flatten().any(|v|!v.is_finite()){return Err("Unrepresentable result")}
 Ok(IdealState{reference:r,kt,v,n,p,s:entropy,specific_entropy:(s_resolved||given_s.is_some()).then_some(s),u,h,f,g,mu,entropy_resolved:s_resolved||given_s.is_some(),natural})
}
#[derive(Clone,Debug)]
pub struct Differential{pub terms:[Option<f64>;3],pub total:Option<f64>}
pub fn potential_differential(state:&IdealState,kind:usize,delta:[f64;3])->Checked<Differential>{
 if kind>=4||delta.iter().any(|&v|!bounded(v,-1e120,1e120)){return Err("Invalid potential differential")}
 let terms=std::array::from_fn(|i|if delta[i]==0.{Some(0.)}else{factor(state.natural[kind].gradient[i],&[delta[i]])});
 let total=if terms.iter().any(Option::is_none){None}else{Some(sum((0..3).flat_map(|i|{if delta[i]==0.{[0.,0.]}else{let(p,e)=product_error(state.natural[kind].gradient[i].unwrap(),delta[i]);[p,e]}})))};Ok(Differential{terms,total})
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]
pub enum PathKind{Isochoric,Isothermal,Isobaric,Adiabatic}
#[derive(Clone,Debug)]
pub struct Path{pub kind:PathKind,pub start:IdealState,pub end:IdealState,pub du:f64,pub ds:f64,pub q:f64,pub w:f64,pub first_law_residual:f64}
pub fn reversible_ideal_path(initial:&IdealState,kind:PathKind,target:f64)->Checked<Path>{
 let a=ideal_thermodynamic_state(Basis::TVN{kt:initial.kt,v:initial.v},initial.n,initial.reference)?;
 if !positive(target){return Err("Invalid reversible leg")}
 let (mut t,mut v,mut dt,ds,w)=(a.kt,a.v,0.,0.,0.);let c=a.reference.cv;let n=a.n;
 let (ds,w)=if kind==PathKind::Isochoric{t=target;dt=t-a.kt;(prod(&[n,c,log_ratio(a.kt,t)]),0.)}else{v=target;let l=log_ratio(a.v,v);match kind{
  PathKind::Isothermal=>(prod(&[n,l]),prod(&[n,a.kt,l])),
  PathKind::Isobaric=>{dt=prod(&[a.kt,(v-a.v)/a.v]);t=a.kt*(v/a.v);(prod(&[n,c+1.,l]),prod(&[a.p,v-a.v]))},
  PathKind::Adiabatic=>{dt=prod(&[a.kt,(-l/c).exp_m1()]);t=a.kt*(-l/c).exp();(0.,-prod(&[c,n,dt]))},
  _=>(ds,w)
 }};
 if !positive(t){return Err("Path endpoint outside temperature domain")}
 let du=prod(&[c,n,dt]);let q=if kind==PathKind::Adiabatic{0.}else{du+w};let end=ideal_thermodynamic_state(Basis::TVN{kt:t,v},n,a.reference)?;
 Ok(Path{kind,start:a,end,du,ds,q,w,first_law_residual:du-q+w})
}
#[derive(Clone,Debug)]
pub struct Route{pub corner:IdealState,pub w:f64,pub q:f64}
#[derive(Clone,Debug)]
pub struct Routes{pub start:IdealState,pub end:IdealState,pub volume_first:Route,pub pressure_first:Route,pub du:f64,pub ds:Option<f64>}
pub fn reversible_ideal_routes(initial:&IdealState,end_pressure:f64,end_volume:f64)->Checked<Routes>{
 let a=ideal_thermodynamic_state(Basis::TVN{kt:initial.kt,v:initial.v},initial.n,initial.reference)?;
 if !bounded(end_pressure,1e-120,1e120)||!positive(end_volume){return Err("Invalid route endpoint")}
 let n=a.n;let r=a.reference;
 let end=ideal_thermodynamic_state(Basis::TVN{kt:end_pressure*end_volume/n,v:end_volume},n,r)?;
 let corner1=ideal_thermodynamic_state(Basis::TVN{kt:end_pressure*a.v/n,v:a.v},n,r)?;
 let corner2=ideal_thermodynamic_state(Basis::TVN{kt:a.p*end_volume/n,v:end_volume},n,r)?;
 let(ep,ee)=product_error(end_pressure,end_volume);let(sp,se)=product_error(n,a.kt);let pd=sum([ep,ee,-sp,-se]);let du=prod(&[r.cv,pd]);let ratio=pd/(sp+se);let lt=if ratio.abs()<0.5{ratio.ln_1p()}else{sum([(ep/sp).ln(),(ee/ep).ln_1p(),-(se/sp).ln_1p()])};let ds=factor(difference(r.cv*lt,log_ratio(a.v,end.v)),&[n]);let w1=prod(&[end_pressure,end_volume-a.v]);let w2=prod(&[a.p,end_volume-a.v]);
 Ok(Routes{start:a,end,volume_first:Route{corner:corner2,w:w2,q:du+w2},pressure_first:Route{corner:corner1,w:w1,q:du+w1},du,ds})
}
fn log_sum(logs:&[f64])->f64{let m=logs.iter().copied().fold(f64::NEG_INFINITY,f64::max);if m==f64::NEG_INFINITY{m}else{m+sum(logs.iter().map(|v|(v-m).exp())).ln()}}
fn exp_visible(l:Option<f64>)->Option<f64>{l.and_then(|l|{let a=l.exp();(a.is_finite()&&a>0.).then_some(a)})}
#[derive(Clone,Debug)]
pub struct Component{pub log_activity:Option<f64>,pub activity:Option<f64>,pub delta_mu:Option<f64>,pub mu:Option<f64>,pub present:bool}
#[derive(Clone,Debug)]
pub struct Mixture{pub x:f64,pub kt:f64,pub n:f64,pub interaction:f64,pub chi:f64,pub a:Component,pub b:Component,pub entropy_mix_per_particle:f64,pub entropy_mix:f64,pub ideal_mix_free_energy_per_particle:f64,pub excess_free_energy_per_particle:f64,pub mixture_free_energy_per_particle:Option<f64>,pub ideal_mix_free_energy:f64,pub excess_free_energy:f64,pub mixture_free_energy:Option<f64>,pub g:Option<f64>,pub curvature:Option<f64>,pub stability:&'static str}
pub fn binary_mixture(x:f64,kt:f64,n:f64,mu_a0:f64,mu_b0:f64,interaction:f64)->Checked<Mixture>{
 if !bounded(x,0.,1.)||!positive(kt)||!positive(n)||![mu_a0,mu_b0,interaction].iter().all(|&v|bounded(v,-MAX,MAX)){return Err("Invalid mixture inputs")}
 let (a,b)=(x,1.-x);let la=(a!=0.).then(||a.ln());let lb=(a!=1.).then(||(-a).ln_1p());let chi=interaction/kt;
 let logterm=|l:Option<f64>|l.filter(|&x|x!=0.).map_or(f64::NEG_INFINITY,|x|x+(-x).ln());let le=log_sum(&[logterm(la),logterm(lb)]);
 let entropy_mix_per_particle=le.exp();let entropy_mix=(le+n.ln()).exp();
 let ideal_per= -(le+kt.ln()).exp();let ideal_total= -(le+kt.ln()+n.ln()).exp();let excess_per=prod(&[interaction,a,b]);let excess_total=prod(&[interaction,a,b,n]);let mix_per=difference(ideal_per,excess_per);let mix_total=difference(ideal_total,excess_total);
 let component=|l:Option<f64>,other:f64,mu0:f64|if let Some(l)=l{let log_activity=difference(l,prod(&[chi,other,other]));let delta_mu=difference(prod(&[kt,l]),prod(&[interaction,other,other]));Component{log_activity,activity:exp_visible(log_activity),delta_mu,mu:delta_mu.and_then(|d|difference(mu0,d)),present:true}}else{Component{log_activity:None,activity:Some(0.),delta_mu:None,mu:None,present:false}};
 let ca=component(la,b,mu_a0);let cb=component(lb,a,mu_b0);
 let (curvature,stability)=if let (Some(la),Some(lb))=(la,lb){let ideal=(kt.ln()-la-lb).exp();if !ideal.is_finite(){(None,"locally-stable")}else{let v=difference(ideal,-2.*interaction);(v,match v{None=>"marginal-unresolved",Some(x)if x>0.=>"locally-stable",Some(x)if x<0.=>"unstable",_=>"marginal"})}}else{(None,"boundary")};
 let g_terms=[prod(&[n,a,mu_a0]),prod(&[n,b,mu_b0]),ideal_total,excess_total];let gv=sum(g_terms);let gs=sum(g_terms.map(f64::abs));let g=(gs==0.||gv.abs()>64.*EPS*gs).then_some(gv);
 Ok(Mixture{x,kt,n,interaction,chi,a:ca,b:cb,entropy_mix_per_particle,entropy_mix,ideal_mix_free_energy_per_particle:ideal_per,excess_free_energy_per_particle:excess_per,mixture_free_energy_per_particle:mix_per,ideal_mix_free_energy:ideal_total,excess_free_energy:excess_total,mixture_free_energy:mix_total,g,curvature,stability})
}
#[derive(Clone,Debug)]
pub struct Coexistence{pub chi:f64,pub status:&'static str,pub spinodal_minority:Option<f64>,pub binodal_minority:Option<f64>,pub log_binodal_minority:Option<f64>,pub logit:Option<f64>,pub bracket:Option<[f64;2]>,pub root_equation_residual:Option<f64>,pub dimensionless_common_tangent_residual:Option<f64>}
pub fn regular_solution_coexistence(kt:f64,interaction:f64)->Checked<Coexistence>{
 if !positive(kt)||!bounded(interaction,-MAX,MAX){return Err("Invalid regular solution parameters")}
 let chi=interaction/kt;let d=(interaction-2.*kt)/kt;let blank=|status,spinodal|Coexistence{chi,status,spinodal_minority:spinodal,binodal_minority:None,log_binodal_minority:None,logit:None,bracket:None,root_equation_residual:None,dimensionless_common_tangent_residual:None};
 if d.abs()<=64.*EPS*chi.abs().max(2.){return Ok(blank("critical-unresolved",None))}
 if chi<2.{return Ok(blank("single-phase",None))}
 let spinodal=1./chi/(1.+(d/chi).sqrt());if chi>700.{return Ok(blank("binodal-unresolved",Some(spinodal)))}
 let f=|y:f64|if y<0.01{y*y*(1./6.+y*y*(-1./360.+y*y*(1./15120.-y*y/604800.)))-d}else{y/(y/2.).tanh()-chi};
 let(mut lo,mut hi)=(0.,chi);for _ in 0..100{let m=lo+(hi-lo)/2.;if m==lo||m==hi{break}if f(m)>0.{hi=m}else{lo=m}}
 let y=lo+(hi-lo)/2.;let q=(-y).exp();let x=q/(1.+q);let r=f(y);
 if !(x>0.&&x<spinodal&&r.abs()<=128.*EPS*chi){return Ok(blank("binodal-unresolved",Some(spinodal)))}
 Ok(Coexistence{chi,status:"coexistence",spinodal_minority:Some(spinodal),binodal_minority:Some(x),log_binodal_minority:Some(-y-q.ln_1p()),logit:Some(y),bracket:Some([lo,hi]),root_equation_residual:Some(r),dimensionless_common_tangent_residual:Some(y-chi*(y/2.).tanh())})
}
#[derive(Clone,Debug)]
pub struct Exchange{pub delta_mu:Option<f64>,pub direction:&'static str}
pub fn chemical_exchange(kt_left:f64,kt_right:f64,mu_left:Option<f64>,mu_right:Option<f64>)->Checked<Exchange>{
 if !positive(kt_left)||kt_left!=kt_right||[mu_left,mu_right].iter().flatten().any(|&v|!bounded(v,-1e120,1e120)){return Err("Expected common positive temperature and chemical potentials")}
 let (d,direction)=match(mu_left,mu_right){(Some(a),Some(b))=>{let d=a-b;(Some(d),if d>0.{"left-to-right"}else if d<0.{"right-to-left"}else{"equal-stored"})},_=>(None,"unresolved")};Ok(Exchange{delta_mu:d,direction})
}
#[derive(Clone,Debug)]
pub struct Grand{pub sites:u32,pub x:f64,pub occupancy:f64,pub log_occupancy:f64,pub mean_number:f64,pub number_variance:f64,pub log_xi:f64,pub xi:Option<f64>,pub grand_potential:f64,pub relative_grand_potential:f64,pub ground:f64,pub number_response:f64}
pub fn independent_site_grand(energy:f64,mu:f64,kt:f64,sites:u32)->Checked<Grand>{
 if !bounded(energy,-MAX,MAX)||!bounded(mu,-MAX,MAX)||!positive(kt)||sites==0||sites>1_000_000_000{return Err("Invalid independent sites")}
 let x=(energy-mu)/kt;let q=(-x.abs()).exp();let ld=q.ln_1p();let(lp,lh)=if x>=0.{(-x-ld,-ld)}else{(-ld,x-ld)};let log_thermal=if x>37.{-x}else if x< -37.{x}else{ld.ln()};
 let occupancy=(if x<0.{1.}else{q})/(1.+q);let variance=q/(1.+q).powi(2);let n=sites as f64;
 let mean_number=if occupancy>=1e-280{n*occupancy}else{(n.ln()+lp).exp()};let number_variance=if variance>=1e-280{n*variance}else{(n.ln()+lp+lh).exp()};
 let shifted= -(kt.ln()+n.ln()+log_thermal).exp();let ground=prod(&[n,(energy-mu).min(0.)]);let log_xi=n*(-x).max(0.)+if ld>=1e-280{n*ld}else{(n.ln()+log_thermal).exp()};
 Ok(Grand{sites,x,occupancy,log_occupancy:lp,mean_number,number_variance,log_xi,xi:exp_visible(Some(log_xi)),grand_potential:ground+shifted,relative_grand_potential:shifted,ground,number_response:(n.ln()+lp+lh-kt.ln()).exp()})
}
#[derive(Clone,Debug)]
pub struct ClassicalPartition{pub count_a:u32,pub count_b:u32,pub kt:f64,pub log_z:Option<f64>,pub z:Option<f64>,pub free_energy:Option<f64>,pub absolute_resolved:bool,pub log_fact_a:f64,pub log_fact_b:f64,pub log_mix_multiplicity:f64,pub mu_add_a:Option<f64>,pub mu_add_b:Option<f64>,pub mu_remove_a:Option<f64>,pub mu_remove_b:Option<f64>}
pub fn classical_mixture_partition(count_a:u32,count_b:u32,log_single_a:f64,log_single_b:f64,kt:f64)->Checked<ClassicalPartition>{
 if count_a>10000||count_b>10000||!bounded(log_single_a,-MAX,MAX)||!bounded(log_single_b,-MAX,MAX)||!positive(kt){return Err("Invalid classical partition inputs")}
 let factorial=|n:u32|sum((1..=n).map(|i|(i as f64).ln()));let log_fact_a=factorial(count_a);let log_fact_b=factorial(count_b);
 let terms=[prod(&[count_a as f64,log_single_a]),prod(&[count_b as f64,log_single_b]),-log_fact_a,-log_fact_b];let lz=sum(terms);let scale=sum(terms.map(|v|v.abs()));let resolved=scale==0.||lz.abs()>64.*EPS*scale;
 let add=|n:u32,l:f64|factor(difference(((n+1)as f64).ln(),-l),&[kt]);let remove=|n:u32,l:f64|if n==0{None}else{factor(difference((n as f64).ln(),-l),&[kt])};
 let small=count_a.min(count_b);let large=count_a.max(count_b);let log_mix_multiplicity=sum((1..=small).map(|i|(large as f64/i as f64).ln_1p()));
 Ok(ClassicalPartition{count_a,count_b,kt,log_z:resolved.then_some(lz),z:if resolved{exp_visible(Some(lz))}else{None},free_energy:resolved.then(||-prod(&[kt,lz])),absolute_resolved:resolved,log_fact_a,log_fact_b,log_mix_multiplicity,mu_add_a:add(count_a,log_single_a),mu_add_b:add(count_b,log_single_b),mu_remove_a:remove(count_a,log_single_a),mu_remove_b:remove(count_b,log_single_b)})
}
