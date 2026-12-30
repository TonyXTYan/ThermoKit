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
fn log_sum(logs:&[f64])->f64{let m=logs.iter().copied().fold(f64::NEG_INFINITY,f64::max);if m==f64::NEG_INFINITY{m}else{m+sum(logs.iter().map(|x|(x-m).exp())).ln()}}
fn weighted_sum(lp:&[f64],p:&[f64],ds:&[f64],power:i32)->f64{
 let logs=ds.iter().enumerate().map(|(i,d)|if *d==0.{f64::NEG_INFINITY}else{lp[i]+power as f64*d.abs().ln()}).collect::<Vec<_>>();
 let direct=ds.iter().enumerate().map(|(i,d)|p[i]*d.abs().powi(power)).collect::<Vec<_>>();
 if direct.iter().enumerate().all(|(i,&v)|v.is_finite()&&(logs[i]==f64::NEG_INFINITY||(p[i]>=1e-280&&v>=1e-280))){sum(direct)}else{log_sum(&logs).exp()}
}
fn scaled(value:f64,log_value:f64,n:f64)->f64{if value.abs()>=1e-280{value*n}else{(log_value+n.ln()).exp()}}
fn unresolved(a:f64,b:f64)->bool{a>0.&&b>0.&&(a-b).abs()<=64.*f64::EPSILON*(a+b)}
fn absolute_pair(la:f64,lb:f64,ea:f64,eb:f64)->(bool,Option<f64>,Option<f64>){let ok=!unresolved(la,lb)&&!unresolved(ea,eb);(ok,ok.then(||la-lb),ok.then(||ea-eb))}
fn two_sum(a:f64,b:f64)->(f64,f64){let s=a+b;let z=s-a;(s,(a-(s-z))+(b-z))}
fn two_product(a:f64,b:f64)->(f64,f64){let p=a*b;let sa=134217729.*a;let sb=134217729.*b;let ah=sa-(sa-a);let bh=sb-(sb-b);let al=a-ah;let bl=b-bh;(p,((ah*bh-p)+ah*bl+al*bh)+al*bl)}
fn dot_expansion(a:&[f64],b:&[f64])->(f64,f64){
 let mut parts=vec![];for (&a,&b)in a.iter().zip(b){let (hi,lo)=two_product(a,b);for v in [hi,lo]{let mut q=v;let mut ns=vec![];for p in parts{let(s,e)=two_sum(q,p);if e!=0.{ns.push(e)}q=s;}if q!=0.{ns.push(q)}parts=ns;}}
 (sum(parts.iter().copied()),sum(parts.iter().map(|v|v.abs())))
}
fn visible(log:f64)->Option<f64>{let z=log.exp();(z.is_finite()&&z>0.).then_some(z)}
fn finite(x:&[f64])->Checked<()>{if x.iter().all(|v|v.is_finite()){Ok(())}else{Err("Unrepresentable result")}}
#[derive(Clone,Copy,Debug)]
pub struct Level{pub energy:f64,pub degeneracy:u64}
#[derive(Clone,Debug)]
pub struct LevelPopulation{pub energy:f64,pub degeneracy:u64,pub log_boltzmann_factor:f64,pub boltzmann_factor:f64,pub prob:f64,pub log_prob:f64}
#[derive(Clone,Debug)]
pub struct Gibbs{pub kt:f64,pub ground:f64,pub log_z:Option<f64>,pub z:Option<f64>,pub shifted_log_z:f64,pub free_energy:Option<f64>,pub absolute_resolved:bool,pub free_energy_relative:f64,pub mean_energy:Option<f64>,pub mean_resolved:bool,pub mean_above_ground:f64,pub variance:f64,pub entropy:f64,pub level_entropy:f64,pub heat_capacity:f64,pub levels:Vec<LevelPopulation>,pub prob:Vec<f64>,pub log_prob:Vec<f64>}
pub fn canonical_gibbs(levels:&[Level],kt:f64)->Checked<Gibbs>{
 if levels.is_empty()||levels.len()>MAX_LEVELS||!thermal(kt)||levels.iter().any(|l|!bounded(l.energy,-MAX,MAX)||l.degeneracy==0||l.degeneracy>9_007_199_254_740_991){return Err("Invalid levels or thermal energy")}
 let ground=levels.iter().map(|l|l.energy).fold(f64::INFINITY,f64::min);let d=levels.iter().map(|l|l.energy-ground).collect::<Vec<_>>();let x=d.iter().map(|v|v/kt).collect::<Vec<_>>();
 let logs=levels.iter().zip(x.iter()).map(|(l,v)|(l.degeneracy as f64).ln()-v).collect::<Vec<_>>();let (shifted_log_z,top,correction,log_log)=partition(&logs);let log_prob=logs.iter().map(|v|(v-top)-correction).collect::<Vec<_>>();let prob=log_prob.iter().map(|v|v.exp()).collect::<Vec<_>>();
 let mean_x=weighted_sum(&log_prob,&prob,&x,1);let mean_above_ground=weighted_sum(&log_prob,&prob,&d,1);
 let variance=weighted_sum(&log_prob,&prob,&d.iter().map(|v|v-mean_above_ground).collect::<Vec<_>>(),2);let heat_capacity=weighted_sum(&log_prob,&prob,&x.iter().map(|v|v-mean_x).collect::<Vec<_>>(),2);
 let free_energy_relative= -scaled(shifted_log_z,log_log,kt);let (absolute_resolved,log_z,free_energy)=absolute_pair(shifted_log_z,ground/kt,ground,-free_energy_relative);
 let (mean,mean_scale)=if x.iter().copied().fold(0.,f64::max)<=0.5{
  let gs=levels.iter().map(|l|l.degeneracy as f64).collect::<Vec<_>>();let es=levels.iter().map(|l|l.energy).collect::<Vec<_>>();let (base,base_scale)=dot_expansion(&gs,&es);
  let corr=levels.iter().zip(x.iter()).map(|(l,x)|l.degeneracy as f64*l.energy*(-x).exp_m1()).collect::<Vec<_>>();let den=sum(gs.iter().copied())+sum(gs.iter().zip(x.iter()).map(|(g,x)|g*(-x).exp_m1()));
  ((base+sum(corr.iter().copied()))/den,(base_scale+sum(corr.iter().map(|x|x.abs())))/den)
 }else{let positive=weighted_sum(&log_prob,&prob,&levels.iter().map(|l|l.energy.max(0.)).collect::<Vec<_>>(),1);let negative=weighted_sum(&log_prob,&prob,&levels.iter().map(|l|(-l.energy).max(0.)).collect::<Vec<_>>(),1);(positive-negative,positive+negative)};
 let mean_resolved=mean_scale==0.||mean.abs()>128.*f64::EPSILON*mean_scale;let mean_energy=mean_resolved.then_some(mean);
 let entropy=shifted_log_z+mean_x;let level_entropy=weighted_sum(&log_prob,&prob,&log_prob,1);finite(&[free_energy_relative,mean_above_ground,variance,entropy,level_entropy,heat_capacity])?;
 let populations=levels.iter().enumerate().map(|(i,l)|LevelPopulation{energy:l.energy,degeneracy:l.degeneracy,log_boltzmann_factor:-x[i],boltzmann_factor:(-x[i]).exp(),prob:prob[i],log_prob:log_prob[i]}).collect();
 Ok(Gibbs{kt,ground,log_z,z:log_z.and_then(visible),shifted_log_z,free_energy,absolute_resolved,free_energy_relative,mean_energy,mean_resolved,mean_above_ground,variance,entropy,level_entropy,heat_capacity,levels:populations,prob,log_prob})
}
#[derive(Clone,Debug)]
pub struct Softmax{pub temperature:f64,pub log_sum_exp:Option<f64>,pub shifted_log_sum_exp:f64,pub formal_free_energy:Option<f64>,pub absolute_resolved:bool,pub formal_free_energy_relative:f64,pub entropy:f64,pub prob:Vec<f64>,pub log_prob:Vec<f64>}
pub fn synthetic_softmax(logits:&[f64],temperature:f64)->Checked<Softmax>{
 if logits.is_empty()||logits.len()>MAX_LEVELS||logits.iter().any(|&v|!bounded(v,-MAX,MAX))||!thermal(temperature){return Err("Invalid scores or temperature")}
 let levels=logits.iter().map(|v|Level{energy:-v,degeneracy:1}).collect::<Vec<_>>();let r=canonical_gibbs(&levels,temperature)?;
 Ok(Softmax{temperature,log_sum_exp:r.log_z,shifted_log_sum_exp:r.shifted_log_z,formal_free_energy:r.free_energy,absolute_resolved:r.absolute_resolved,formal_free_energy_relative:r.free_energy_relative,entropy:r.entropy,prob:r.prob,log_prob:r.log_prob})
}
fn checked_distribution(p:&[f64])->Checked<Vec<f64>>{
 if p.is_empty()||p.len()>MAX_LEVELS||p.iter().any(|&v|!bounded(v,0.,1.)){return Err("Invalid probability distribution")}
 let z=sum(p.iter().copied());if z<=0.||(z-1.).abs()>64.*f64::EPSILON*p.len()as f64{return Err("Probabilities must sum to one")}
 Ok(p.iter().map(|v|v/z).collect())
}
#[derive(Clone,Debug)]
pub struct VariationalGap{pub divergence:Option<f64>,pub gap:Option<f64>,pub divergence_resolved:bool,pub trial_free_energy:Option<f64>,pub trial_resolved:bool}
fn kl_term_log(delta:f64,lp:f64)->f64{
 if delta==0.{return f64::NEG_INFINITY}if delta<=-1.{return lp}
 if delta.abs()<0.01{let f=0.5+delta*(-1./6.+delta*(1./12.+delta*(-1./20.+delta*(1./30.+delta*(-1./42.+delta/56.)))));return lp+2.*delta.abs().ln()+f.ln()}
 lp+((1.+delta)*delta.ln_1p()-delta).ln()
}
fn near_uniform_kl(levels:&[Level],kt:f64,trial:&[f64],q:&[f64])->Option<(f64,bool)>{
 let g0=levels[0].degeneracy as f64;let e0=levels[0].energy;let(mut d,mut errs)=(vec![],vec![]);
 for l in levels{let g=l.degeneracy as f64;let dg=(g-g0)/g0;let a=(e0-l.energy)/kt;if dg.abs()>0.01||a.abs()>0.01{return None}
  let ex=(g/g0)*a.exp_m1();d.push(dg+ex);errs.push(64.*f64::EPSILON*(dg.abs()+ex.abs()));}
 let ds=sum(d.iter().copied());let err_sum=sum(errs.iter().copied());let total=sum(trial.iter().copied());let n=levels.len()as f64;let(mut logs,mut errors)=(vec![],vec![]);
 for i in 0..levels.len(){let diffs=trial.iter().map(|v|trial[i]-v).collect::<Vec<_>>();let base=sum(diffs.iter().copied())/total;let correction=q[i]*ds;
  let delta=if q[i]==0.{-1.}else{sum([base,correction,-d[i]])/(1.+d[i])};let lp=d[i].ln_1p()-(n+ds).ln();logs.push(kl_term_log(delta,lp));
  let err=if q[i]==0.{0.}else{(64.*f64::EPSILON*(sum(diffs.iter().map(|v|v.abs()))/total+base.abs()+correction.abs()+d[i].abs())+q[i]*err_sum+errs[i])/(1.+d[i])};
  errors.push(if err==0.{f64::NEG_INFINITY}else{lp+2.*err.ln()});
 }
 let log_d=log_sum(&logs);let log_error=log_sum(&errors);Some((log_d,log_error==f64::NEG_INFINITY||log_d>log_error+1024_f64.ln()))
}
pub fn canonical_variational_gap(levels:&[Level],kt:f64,trial:&[f64])->Checked<VariationalGap>{
 let r=canonical_gibbs(levels,kt)?;let q=checked_distribution(trial)?;if q.len()!=r.prob.len(){return Err("Mismatched trial length")}
 let (log_d,resolved)=if let Some(v)=near_uniform_kl(levels,kt,trial,&q){v}else{
  let p=checked_distribution(&r.prob)?;let logs=q.iter().enumerate().map(|(i,&v)|{
   let pi=p[i];let lp=r.log_prob[i];if v==0.{return if pi>=1e-280{pi.ln()}else{lp}}
   if pi>=1e-280{
    let d=(v-pi)/pi;if d==0.{return f64::NEG_INFINITY}
    if d< -0.5{let ratio=v/pi;return pi.ln()+(1.+ratio*(ratio.ln()-1.)).ln()}
    return kl_term_log(d,pi.ln())
   }
   let a=v.ln()-lp;if a==0.{return f64::NEG_INFINITY}
   if a.abs()<0.01{let f=0.5+a*(-1./6.+a*(1./24.+a*(-1./120.+a*(1./720.-a/5040.))));return v.ln()+2.*a.abs().ln()+f.ln()}
   if a< -0.5{return lp+(a.exp()*(a-1.)).ln_1p()}
   v.ln()+(a+(-a).exp_m1()).ln()
  }).collect::<Vec<_>>();let l=log_sum(&logs);(l,l>1e-24_f64.ln())
 };
 if !resolved{return Ok(VariationalGap{divergence:None,gap:None,divergence_resolved:false,trial_free_energy:None,trial_resolved:false})}
 let divergence=log_d.exp();let gap=scaled(divergence,log_d,kt);let trial_free_energy=r.free_energy.filter(|f|!unresolved(gap,-f)).map(|f|f+gap);let trial_resolved=trial_free_energy.is_some();finite(&[divergence,gap])?;Ok(VariationalGap{divergence:Some(divergence),gap:Some(gap),divergence_resolved:true,trial_free_energy,trial_resolved})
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
pub struct ThermoValues{pub log_z:Option<f64>,pub log_z_thermal:f64,pub z:Option<f64>,pub absolute_resolved:bool,pub thermal_energy:f64,pub zero_point_energy:f64,pub mean_energy:f64,pub thermal_free_energy:f64,pub free_energy:Option<f64>,pub entropy:f64,pub heat_capacity:f64}
#[derive(Clone,Debug)]
pub struct Einstein{pub spacing:f64,pub kt:f64,pub modes:u32,pub x:f64,pub occupation:f64,pub log_occupation:f64,pub per_mode:ThermoValues,pub total:ThermoValues}
pub fn einstein_canonical(spacing:f64,kt:f64,modes:u32)->Checked<Einstein>{
 if !thermal(spacing)||!thermal(kt)||!count(modes){return Err("Invalid oscillator settings")}
 let x=spacing/kt;let ld=oscillator_log_den(x);let log_occupation=-x-ld;let occupation=log_occupation.exp();let log_z_thermal=-ld;let log_log_z=if x>37.{-x}else{log_z_thermal.ln()};
 let u_log=spacing.ln()+log_occupation;let thermal_energy=u_log.exp();let zero_point_energy=spacing/2.;let f_log=kt.ln()+log_log_z;let thermal_free_energy= -scaled(log_z_thermal,log_log_z,kt);
 let s_log=log_sum(&[log_log_z,x.ln()+log_occupation]);let entropy=s_log.exp();let c_log=2.*x.ln()-x-2.*ld;let heat_capacity=mode_capacity(x);
 let (absolute_resolved,log_z,free_energy)=absolute_pair(log_z_thermal,x/2.,zero_point_energy,-thermal_free_energy);
 let per_mode=ThermoValues{log_z,log_z_thermal,z:log_z.and_then(visible),absolute_resolved,thermal_energy,zero_point_energy,mean_energy:zero_point_energy+thermal_energy,thermal_free_energy,free_energy,entropy,heat_capacity};
 let n=modes as f64;let tl=scaled(log_z_thermal,log_log_z,n);let tu=scaled(thermal_energy,u_log,n);let tf= -scaled(-thermal_free_energy,f_log,n);let tz=n*zero_point_energy;
 let (absolute_resolved,log_z,free_energy)=absolute_pair(tl,n*x/2.,tz,-tf);
 let total=ThermoValues{log_z,log_z_thermal:tl,z:log_z.and_then(visible),absolute_resolved,thermal_energy:tu,zero_point_energy:tz,mean_energy:tz+tu,thermal_free_energy:tf,free_energy,entropy:scaled(entropy,s_log,n),heat_capacity:scaled(heat_capacity,c_log,n)};
 finite(&[occupation,log_occupation,total.log_z_thermal,total.thermal_energy,total.zero_point_energy,total.mean_energy,total.thermal_free_energy,total.entropy,total.heat_capacity])?;Ok(Einstein{spacing,kt,modes,x,occupation,log_occupation,per_mode,total})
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
 let x=theta/kt;let (coarse,fine,log_scale,tail_log)=if x<=1.{let f=|u:f64|u*u*mode_capacity(x*u);(simpson(f,1.,panels/2),simpson(f,1.,panels),9_f64.ln(),f64::NEG_INFINITY)}
 else{let l=x.min(64.);let f=|z:f64|z*z*mode_capacity(z);let log_scale=9_f64.ln()-3.*x.ln();let t=if x>64.{log_scale-64.+(64_f64.powi(4)+4.*64_f64.powi(3)+12.*64_f64.powi(2)+24.*64.+24.).ln()-2.*(-(-64_f64).exp()).ln_1p()}else{f64::NEG_INFINITY};(simpson(f,l,panels/2),simpson(f,l,panels),log_scale,t)};
 let fine_log=log_scale+fine.ln();let err_log=log_scale+((fine-coarse).abs()/15.).ln();let per_atom=fine_log.exp();let heat_capacity=scaled(per_atom,fine_log,atoms as f64);let quadrature_estimate=scaled(err_log.exp(),err_log,atoms as f64);let tail_bound=scaled(tail_log.exp(),tail_log,atoms as f64);let low_temperature_reference=(x>=1.).then(||((12.*std::f64::consts::PI.powi(4)/5.).ln()-3.*x.ln()).exp());
 finite(&[per_atom,heat_capacity,quadrature_estimate,tail_bound])?;Ok(Debye{theta,kt,atoms,x,panels,per_atom,heat_capacity,quadrature_estimate,tail_bound,low_temperature_reference,high_temperature_limit:3.*atoms as f64})
}
#[derive(Clone,Debug)]
pub struct SpinValues{pub log_z:f64,pub z:Option<f64>,pub magnetisation:f64,pub mean_energy:f64,pub entropy:f64,pub heat_capacity:f64,pub susceptibility:f64,pub free_energy:f64}
#[derive(Clone,Debug)]
pub struct Paramagnet{pub field:f64,pub moment:f64,pub kt:f64,pub spins:u32,pub x:f64,pub prob_up:f64,pub prob_down:f64,pub log_prob_up:f64,pub log_prob_down:f64,pub per_spin:SpinValues,pub total:SpinValues}
pub fn equilibrium_paramagnet(field:f64,moment:f64,kt:f64,spins:u32)->Checked<Paramagnet>{
 if !bounded(field,-1e60,1e60)||(field!=0.&&field.abs()<MIN)||!bounded(moment,1e-60,1e60)||!thermal(kt)||!count(spins){return Err("Invalid paramagnet settings")}
 let h=moment*field;let x=h/kt;let a=x.abs();let lq=-2.*a;let q=lq.exp();let ld=q.ln_1p();let log_z=a+ld;
 let magnetisation=moment*x.tanh();let mean_energy= -h*x.tanh();let s_log=log_sum(&[if a>18.5{lq}else{ld.ln()},if a==0.{f64::NEG_INFINITY}else{(2.*a).ln()+lq-ld}]);let entropy=s_log.exp();
 let c_log=if a==0.{f64::NEG_INFINITY}else{4_f64.ln()+2.*a.ln()+lq-2.*ld};let heat_capacity=c_log.exp();let chi_log=2.*moment.ln()-kt.ln()+4_f64.ln()+lq-2.*ld;let susceptibility=chi_log.exp();let free_energy= -h.abs()-(kt.ln()+if a>18.5{lq}else{ld.ln()}).exp();
 let (prob_up,prob_down,log_prob_up,log_prob_down)=if x>=0.{(1./(1.+q),q/(1.+q),-ld,lq-ld)}else{(q/(1.+q),1./(1.+q),lq-ld,-ld)};
 let per_spin=SpinValues{log_z,z:visible(log_z),magnetisation,mean_energy,entropy,heat_capacity,susceptibility,free_energy};let n=spins as f64;let total=SpinValues{log_z:n*log_z,z:visible(n*log_z),magnetisation:if x==0.{0.}else{x.signum()*scaled(magnetisation.abs(),moment.ln()+x.tanh().abs().ln(),n)},mean_energy:-scaled(mean_energy.abs(),h.abs().ln()+x.tanh().abs().ln(),n),entropy:scaled(entropy,s_log,n),heat_capacity:scaled(heat_capacity,c_log,n),susceptibility:scaled(susceptibility,chi_log,n),free_energy:n*free_energy};finite(&[total.log_z,total.magnetisation,total.mean_energy,total.entropy,total.heat_capacity,total.susceptibility,total.free_energy])?;
 Ok(Paramagnet{field,moment,kt,spins,x,prob_up,prob_down,log_prob_up,log_prob_down,per_spin,total})
}
