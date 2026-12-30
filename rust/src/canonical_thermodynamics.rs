//! Bounded equilibrium reference, consistent energy units, entropy/Cv in k_B.
pub type Checked<T> = Result<T, &'static str>;
const MIN:f64=1e-120;const MAX:f64=1e120;const MAX_LEVELS:usize=1024;const MAX_MODES:u32=1_000_000_000;
fn bounded(x:f64,lo:f64,hi:f64)->bool{x.is_finite()&&x>=lo&&x<=hi}
fn thermal(x:f64)->bool{bounded(x,MIN,MAX)}
fn count(n:u32)->bool{n>0&&n<=MAX_MODES}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c)=(0_f64,0_f64);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t;}s+c}
fn partition(logs:&[f64])->(f64,f64,f64,f64){
 let m=logs.iter().copied().fold(f64::NEG_INFINITY,f64::max);let j=logs.iter().position(|&x|x==m).unwrap();let others=logs.iter().enumerate().filter(|(i,_)|*i!=j).map(|(_,v)|v-m).collect::<Vec<_>>();
 let lt=if others.is_empty(){f64::NEG_INFINITY}else{let b=others.iter().copied().fold(f64::NEG_INFINITY,f64::max);b+sum(others.iter().map(|x|(x-b).exp())).ln()};
 let correction=lt.exp().ln_1p();let l=m+correction;(l,m,correction,if m==0.&&lt< -37.{lt}else{l.ln()})
}
fn weighted(lp:f64,p:f64,d:f64,power:i32)->f64{let a=d.abs();if a==0.{return 0.}let v=p*a.powi(power);if p>=1e-280&&v.is_finite()&&v!=0.{v}else{(lp+power as f64*a.ln()).exp()}}
fn visible(log:f64)->Option<f64>{let z=log.exp();(z.is_finite()&&z>0.).then_some(z)}
fn finite(x:&[f64])->Checked<()>{if x.iter().all(|v|v.is_finite()){Ok(())}else{Err("Unrepresentable result")}}
#[derive(Clone,Copy,Debug)]
pub struct Level{pub energy:f64,pub degeneracy:u64}
#[derive(Clone,Debug)]
pub struct LevelPopulation{pub energy:f64,pub degeneracy:u64,pub log_boltzmann_factor:f64,pub boltzmann_factor:f64,pub prob:f64,pub log_prob:f64}
#[derive(Clone,Debug)]
pub struct Gibbs{pub kt:f64,pub ground:f64,pub log_z:f64,pub z:Option<f64>,pub shifted_log_z:f64,pub free_energy:f64,pub free_energy_relative:f64,pub mean_energy:f64,pub mean_above_ground:f64,pub variance:f64,pub entropy:f64,pub level_entropy:f64,pub heat_capacity:f64,pub levels:Vec<LevelPopulation>,pub prob:Vec<f64>,pub log_prob:Vec<f64>}
pub fn canonical_gibbs(levels:&[Level],kt:f64)->Checked<Gibbs>{
 if levels.is_empty()||levels.len()>MAX_LEVELS||!thermal(kt)||levels.iter().any(|l|!bounded(l.energy,-MAX,MAX)||l.degeneracy==0||l.degeneracy>9_007_199_254_740_991){return Err("Invalid levels or thermal energy")}
 let ground=levels.iter().map(|l|l.energy).fold(f64::INFINITY,f64::min);let d=levels.iter().map(|l|l.energy-ground).collect::<Vec<_>>();let x=d.iter().map(|v|v/kt).collect::<Vec<_>>();
 let logs=levels.iter().zip(x.iter()).map(|(l,v)|(l.degeneracy as f64).ln()-v).collect::<Vec<_>>();let (shifted_log_z,top,correction,log_log)=partition(&logs);let log_prob=logs.iter().map(|v|(v-top)-correction).collect::<Vec<_>>();let prob=log_prob.iter().map(|v|v.exp()).collect::<Vec<_>>();
 let mean_x=sum(x.iter().enumerate().map(|(i,&v)|weighted(log_prob[i],prob[i],v,1)));let mean_above_ground=sum(d.iter().enumerate().map(|(i,&v)|weighted(log_prob[i],prob[i],v,1)));
 let variance=sum(d.iter().enumerate().map(|(i,&v)|weighted(log_prob[i],prob[i],v-mean_above_ground,2)));let heat_capacity=sum(x.iter().enumerate().map(|(i,&v)|weighted(log_prob[i],prob[i],v-mean_x,2)));
 let log_z=shifted_log_z-ground/kt;let free_energy_relative= -(kt.ln()+log_log).exp();let free_energy=ground+free_energy_relative;let mean_energy=if x.iter().copied().fold(0.,f64::max)<=0.5{(sum(levels.iter().map(|l|l.degeneracy as f64*l.energy))+sum(levels.iter().zip(x.iter()).map(|(l,x)|l.degeneracy as f64*l.energy*(-x).exp_m1())))/(sum(levels.iter().map(|l|l.degeneracy as f64))+sum(levels.iter().zip(x.iter()).map(|(l,x)|l.degeneracy as f64*(-x).exp_m1())))}else{ground+mean_above_ground};let entropy=shifted_log_z+mean_x;let level_entropy=sum(log_prob.iter().enumerate().map(|(i,&lp)|weighted(lp,prob[i],lp,1)));
 finite(&[log_z,free_energy_relative,free_energy,mean_energy,mean_above_ground,variance,entropy,level_entropy,heat_capacity])?;
 let populations=levels.iter().enumerate().map(|(i,l)|LevelPopulation{energy:l.energy,degeneracy:l.degeneracy,log_boltzmann_factor:-x[i],boltzmann_factor:(-x[i]).exp(),prob:prob[i],log_prob:log_prob[i]}).collect();
 Ok(Gibbs{kt,ground,log_z,z:visible(log_z),shifted_log_z,free_energy,free_energy_relative,mean_energy,mean_above_ground,variance,entropy,level_entropy,heat_capacity,levels:populations,prob,log_prob})
}
#[derive(Clone,Debug)]
pub struct Softmax{pub temperature:f64,pub log_sum_exp:f64,pub shifted_log_sum_exp:f64,pub formal_free_energy:f64,pub formal_free_energy_relative:f64,pub entropy:f64,pub prob:Vec<f64>,pub log_prob:Vec<f64>}
pub fn synthetic_softmax(logits:&[f64],temperature:f64)->Checked<Softmax>{
 if logits.is_empty()||logits.len()>MAX_LEVELS||logits.iter().any(|&v|!bounded(v,-MAX,MAX))||!thermal(temperature){return Err("Invalid scores or temperature")}
 let levels=logits.iter().map(|v|Level{energy:-v,degeneracy:1}).collect::<Vec<_>>();let r=canonical_gibbs(&levels,temperature)?;
 Ok(Softmax{temperature,log_sum_exp:r.log_z,shifted_log_sum_exp:r.shifted_log_z,formal_free_energy:r.free_energy,formal_free_energy_relative:r.free_energy_relative,entropy:r.entropy,prob:r.prob,log_prob:r.log_prob})
}
fn checked_distribution(p:&[f64])->Checked<Vec<f64>>{
 if p.is_empty()||p.len()>MAX_LEVELS||p.iter().any(|&v|!bounded(v,0.,1.)){return Err("Invalid probability distribution")}
 let z=sum(p.iter().copied());if z<=0.||(z-1.).abs()>64.*f64::EPSILON*p.len()as f64{return Err("Probabilities must sum to one")}
 Ok(p.iter().map(|v|v/z).collect())
}
#[derive(Clone,Debug)]
pub struct VariationalGap{pub divergence:f64,pub gap:f64,pub trial_free_energy:f64}
pub fn canonical_variational_gap(levels:&[Level],kt:f64,trial:&[f64])->Checked<VariationalGap>{
 let r=canonical_gibbs(levels,kt)?;let q=checked_distribution(trial)?;if q.len()!=r.prob.len(){return Err("Mismatched trial length")}
 let terms=q.iter().zip(r.log_prob.iter()).map(|(&p,&lp)|if p==0.{0.}else{p*(p.ln()-lp)}).collect::<Vec<_>>();let raw=sum(terms.iter().copied());
 if raw< -64.*f64::EPSILON*sum(terms.iter().map(|x|x.abs())).max(1.){return Err("Unresolved relative entropy")}
 let divergence=raw.max(0.);let gap=kt*divergence;let trial_free_energy=r.free_energy+gap;finite(&[divergence,gap,trial_free_energy])?;Ok(VariationalGap{divergence,gap,trial_free_energy})
}
pub fn sample_canonical(prob:&[f64],draws:u32,mut seed:u32)->Checked<(Vec<u32>,u32)>{
 let p=checked_distribution(prob)?;if draws>1_000_000||seed==0{return Err("Invalid sampling count or seed")}
 let mut counts=vec![0;p.len()];let mut cdf=vec![];let mut total=0.;let mut last=0;for (i,&v)in p.iter().enumerate(){total+=v;cdf.push(total);if v>0.{last=i}}
 for _ in 0..draws{seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;let u=(seed as f64+0.5)/4294967296.*total;let j=cdf.partition_point(|v|*v<=u);counts[if j<cdf.len(){j}else{last}]+=1;}
 Ok((counts,seed))
}
fn mode_capacity(x:f64)->f64{if x==0.{1.}else if x<50.{let a=x/(-(-x).exp_m1());a*a*(-x).exp()}else{(2.*x.ln()-x).exp()}}
fn oscillator_log_den(x:f64)->f64{if x<std::f64::consts::LN_2{(-(-x).exp_m1()).ln()}else{(-(-x).exp()).ln_1p()}}
#[derive(Clone,Debug)]
pub struct ThermoValues{pub log_z:f64,pub log_z_thermal:f64,pub z:Option<f64>,pub thermal_energy:f64,pub zero_point_energy:f64,pub mean_energy:f64,pub thermal_free_energy:f64,pub free_energy:f64,pub entropy:f64,pub heat_capacity:f64}
impl ThermoValues{fn scale(&self,n:f64)->Self{let log_z=n*self.log_z;Self{log_z,log_z_thermal:n*self.log_z_thermal,z:visible(log_z),thermal_energy:n*self.thermal_energy,zero_point_energy:n*self.zero_point_energy,mean_energy:n*self.mean_energy,thermal_free_energy:n*self.thermal_free_energy,free_energy:n*self.free_energy,entropy:n*self.entropy,heat_capacity:n*self.heat_capacity}}}
#[derive(Clone,Debug)]
pub struct Einstein{pub spacing:f64,pub kt:f64,pub modes:u32,pub x:f64,pub occupation:f64,pub log_occupation:f64,pub per_mode:ThermoValues,pub total:ThermoValues}
pub fn einstein_canonical(spacing:f64,kt:f64,modes:u32)->Checked<Einstein>{
 if !thermal(spacing)||!thermal(kt)||!count(modes){return Err("Invalid oscillator settings")}
 let x=spacing/kt;let ld=oscillator_log_den(x);let log_occupation=-x-ld;let occupation=log_occupation.exp();let log_z_thermal=-ld;let log_z=log_z_thermal-x/2.;
 let thermal_energy=(spacing.ln()+log_occupation).exp();let zero_point_energy=spacing/2.;let thermal_free_energy= -(kt.ln()+if x>37.{-x}else{log_z_thermal.ln()}).exp();let entropy=log_z_thermal+(x.ln()+log_occupation).exp();let heat_capacity=mode_capacity(x);
 let per_mode=ThermoValues{log_z,log_z_thermal,z:visible(log_z),thermal_energy,zero_point_energy,mean_energy:zero_point_energy+thermal_energy,thermal_free_energy,free_energy:zero_point_energy+thermal_free_energy,entropy,heat_capacity};let total=per_mode.scale(modes as f64);
 finite(&[occupation,log_occupation,total.log_z,total.log_z_thermal,total.thermal_energy,total.zero_point_energy,total.mean_energy,total.thermal_free_energy,total.free_energy,total.entropy,total.heat_capacity])?;Ok(Einstein{spacing,kt,modes,x,occupation,log_occupation,per_mode,total})
}
#[derive(Clone,Debug)]
pub struct OscillatorPopulation{pub prob:Vec<f64>,pub log_prob:Vec<f64>,pub tail:f64,pub log_tail:f64}
pub fn oscillator_population(spacing:f64,kt:f64,max_occupation:usize)->Checked<OscillatorPopulation>{
 if !thermal(spacing)||!thermal(kt)||max_occupation>=MAX_LEVELS{return Err("Invalid oscillator population request")}
 let x=spacing/kt;let ld=oscillator_log_den(x);let log_prob=(0..=max_occupation).map(|n|ld-n as f64*x).collect::<Vec<_>>();let prob=log_prob.iter().map(|lp|lp.exp()).collect();let log_tail= -((max_occupation+1)as f64)*x;
 Ok(OscillatorPopulation{prob,log_prob,tail:log_tail.exp(),log_tail})
}
fn simpson(f:impl Fn(f64)->f64,l:f64,n:usize)->f64{let values=std::iter::once(f(0.)).chain(std::iter::once(f(l))).chain((1..n).map(|i|(if i%2==1{4.}else{2.})*f(l*i as f64/n as f64)));l/n as f64/3.*sum(values)}
#[derive(Clone,Debug)]
pub struct Debye{pub theta:f64,pub kt:f64,pub atoms:u32,pub x:f64,pub panels:usize,pub per_atom:f64,pub heat_capacity:f64,pub quadrature_estimate:f64,pub tail_bound:f64,pub low_temperature_reference:Option<f64>,pub high_temperature_limit:f64}
pub fn debye_capacity(theta:f64,kt:f64,atoms:u32,panels:usize)->Checked<Debye>{
 if !thermal(theta)||!thermal(kt)||!count(atoms)||!(32..=65536).contains(&panels)||panels%4!=0{return Err("Invalid Debye settings")}
 let x=theta/kt;let (coarse,fine,log_scale,tail)=if x<=1.{let f=|u:f64|u*u*mode_capacity(x*u);(simpson(f,1.,panels/2),simpson(f,1.,panels),9_f64.ln(),0.)}
 else{let l=x.min(64.);let f=|z:f64|z*z*mode_capacity(z);let log_scale=9_f64.ln()-3.*x.ln();let t=if x>64.{(log_scale-64.+(64_f64.powi(4)+4.*64_f64.powi(3)+12.*64_f64.powi(2)+24.*64.+24.).ln()-2.*(-(-64_f64).exp()).ln_1p()).exp()}else{0.};(simpson(f,l,panels/2),simpson(f,l,panels),log_scale,t)};
 let scaled=|v:f64|if v==0.{0.}else{(log_scale+v.ln()).exp()};let per_atom=scaled(fine);let heat_capacity=atoms as f64*per_atom;let quadrature_estimate=atoms as f64*scaled((fine-coarse).abs()/15.);let tail_bound=atoms as f64*tail;let low_temperature_reference=(x>=1.).then(||((12.*std::f64::consts::PI.powi(4)/5.).ln()-3.*x.ln()).exp());
 finite(&[per_atom,heat_capacity,quadrature_estimate,tail_bound])?;Ok(Debye{theta,kt,atoms,x,panels,per_atom,heat_capacity,quadrature_estimate,tail_bound,low_temperature_reference,high_temperature_limit:3.*atoms as f64})
}
#[derive(Clone,Debug)]
pub struct SpinValues{pub log_z:f64,pub z:Option<f64>,pub magnetisation:f64,pub mean_energy:f64,pub entropy:f64,pub heat_capacity:f64,pub susceptibility:f64,pub free_energy:f64}
impl SpinValues{fn scale(&self,n:f64)->Self{let log_z=n*self.log_z;Self{log_z,z:visible(log_z),magnetisation:n*self.magnetisation,mean_energy:n*self.mean_energy,entropy:n*self.entropy,heat_capacity:n*self.heat_capacity,susceptibility:n*self.susceptibility,free_energy:n*self.free_energy}}}
#[derive(Clone,Debug)]
pub struct Paramagnet{pub field:f64,pub moment:f64,pub kt:f64,pub spins:u32,pub x:f64,pub prob_up:f64,pub prob_down:f64,pub log_prob_up:f64,pub log_prob_down:f64,pub per_spin:SpinValues,pub total:SpinValues}
pub fn equilibrium_paramagnet(field:f64,moment:f64,kt:f64,spins:u32)->Checked<Paramagnet>{
 if !bounded(field,-1e60,1e60)||(field!=0.&&field.abs()<MIN)||!bounded(moment,1e-60,1e60)||!thermal(kt)||!count(spins){return Err("Invalid paramagnet settings")}
 let h=moment*field;let x=h/kt;let a=x.abs();let lq=-2.*a;let q=lq.exp();let ld=q.ln_1p();let log_z=a+ld;
 let magnetisation=moment*x.tanh();let mean_energy= -h*x.tanh();let entropy=ld+if a==0.{0.}else{((2.*a).ln()+lq-ld).exp()};
 let heat_capacity=if a==0.{0.}else{(4_f64.ln()+2.*a.ln()+lq-2.*ld).exp()};let susceptibility=(2.*moment.ln()-kt.ln()+4_f64.ln()+lq-2.*ld).exp();let free_energy= -h.abs()-(kt.ln()+if a>18.5{lq}else{ld.ln()}).exp();
 let (prob_up,prob_down,log_prob_up,log_prob_down)=if x>=0.{(1./(1.+q),q/(1.+q),-ld,lq-ld)}else{(q/(1.+q),1./(1.+q),lq-ld,-ld)};
 let per_spin=SpinValues{log_z,z:visible(log_z),magnetisation,mean_energy,entropy,heat_capacity,susceptibility,free_energy};let total=per_spin.scale(spins as f64);finite(&[total.log_z,total.magnetisation,total.mean_energy,total.entropy,total.heat_capacity,total.susceptibility,total.free_energy])?;
 Ok(Paramagnet{field,moment,kt,spins,x,prob_up,prob_down,log_prob_up,log_prob_down,per_spin,total})
}
