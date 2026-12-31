//! Finite, exact integer transition certificates and independent two-state bath.
use crate::canonical_thermodynamics::{canonical_gibbs,equilibrium_paramagnet,Gibbs,Level,Paramagnet,Checked};
#[derive(Clone,Debug)]
pub struct MicroGraph {pub energy:Vec<f64>,pub allowed:Vec<bool>,pub transitions:Vec<Vec<u32>>,pub denominator:u32,pub start:usize}
fn valid(g:&MicroGraph)->Checked<usize>{
 let n=g.energy.len();
 if n==0||n>64||g.energy.iter().any(|v|!(-1e80..=1e80).contains(v))||g.allowed.len()!=n||g.start>=n||!g.allowed[g.start]||g.denominator==0||g.denominator>1_000_000||g.transitions.len()!=n{return Err("Invalid finite graph")}
 for(i,r)in g.transitions.iter().enumerate(){if r.len()!=n||r.iter().enumerate().any(|(j,&v)|v>g.denominator||v>0&&(!g.allowed[i]||!g.allowed[j]))||r.iter().map(|&v|v as u64).sum::<u64>()!=if g.allowed[i]{g.denominator as u64}else{0}{return Err("Invalid transition row")}}
 Ok(n)
}
fn reach(g:&MicroGraph,reverse:bool)->(Vec<usize>,Vec<i32>){
 let n=g.energy.len();let mut depth=vec![-1;n];depth[g.start]=0;let mut q=vec![g.start];let mut k=0;
 while k<q.len(){let i=q[k];for j in 0..n{if (if reverse{g.transitions[j][i]}else{g.transitions[i][j]})>0&&depth[j]<0{depth[j]=depth[i]+1;q.push(j)}}k+=1;}q.sort_unstable();(q,depth)
}
fn gcd(mut a:i32,mut b:i32)->i32{while b!=0{let t=a%b;a=b;b=t;}a.abs()}
#[derive(Debug)]
pub struct Certificate{pub stationary:bool,pub detailed_balance:bool,pub residual:Vec<i64>,pub currents:Vec<Vec<i64>>,pub probability:Vec<f64>,pub total_weight:u64}
fn certificate(g:&MicroGraph,w:&[u32])->Checked<Certificate>{
 let n=g.energy.len();if w.len()!=n||w.iter().enumerate().any(|(i,&x)|x>1_000_000||x>0&&!g.allowed[i]){return Err("Invalid integer stationary weights")}
 let total=w.iter().map(|&x|x as u64).sum::<u64>();if total==0{return Err("Invalid integer stationary weights")}
 let f=|i:usize,j:usize|w[i] as i64*g.transitions[i][j] as i64;
 let residual=(0..n).map(|j|(0..n).map(|i|f(i,j)).sum::<i64>()-w[j] as i64*g.denominator as i64).collect::<Vec<_>>();
 let currents=(0..n).map(|i|(0..n).map(|j|f(i,j)-f(j,i)).collect::<Vec<_>>()).collect::<Vec<_>>();
 Ok(Certificate{stationary:residual.iter().all(|&v|v==0),detailed_balance:currents.iter().flatten().all(|&v|v==0),residual,currents,probability:w.iter().map(|&v|v as f64/total as f64).collect(),total_weight:total})
}
#[derive(Debug)]
pub struct Ensemble{pub indices:Vec<usize>,pub gibbs:Gibbs}
#[derive(Debug)]
pub struct Accessibility{pub total_count:usize,pub allowed_count:usize,pub reachable_count:usize,pub reachable:Vec<usize>,pub communicating:Vec<usize>,pub component_closed:bool,pub period:Option<i32>,pub irreducible:bool,pub certificate:Option<Certificate>,pub allowed_ensemble:Ensemble,pub reachable_ensemble:Ensemble}
pub fn microstate_accessibility(g:&MicroGraph,kt:f64,weights:Option<&[u32]>)->Checked<Accessibility>{
 let n=valid(g)?;if !(1e-80..=1e80).contains(&kt){return Err("Invalid thermal energy")}
 let(a,depth)=reach(g,false);let(_,back)=reach(g,true);let component=a.iter().copied().filter(|&i|back[i]>=0).collect::<Vec<_>>();let closed=component.len()==a.len();
 let period=if closed{let mut p=0;for &i in &component{for &j in &component{if g.transitions[i][j]>0{p=gcd(p,depth[i]+1-depth[j])}}}Some(p)}else{None};
 let allowed=(0..n).filter(|&i|g.allowed[i]).collect::<Vec<_>>();
 let ensemble=|indices:Vec<usize>|->Checked<Ensemble>{let gibbs=canonical_gibbs(&indices.iter().map(|&i|Level{energy:g.energy[i],degeneracy:1}).collect::<Vec<_>>(),kt)?;Ok(Ensemble{indices,gibbs})};
 Ok(Accessibility{total_count:n,allowed_count:allowed.len(),reachable_count:a.len(),reachable:a.clone(),communicating:component.clone(),component_closed:closed,period,irreducible:closed&&component.len()==allowed.len(),certificate:weights.map(|w|certificate(g,w)).transpose()?,allowed_ensemble:ensemble(allowed)?,reachable_ensemble:ensemble(a)?})
}
#[derive(Debug)]
pub struct Walk{pub history:Vec<usize>,pub counts:Vec<u32>,pub histogram:Vec<f64>,pub histogram_entropy:f64,pub distribution:Vec<f64>,pub distribution_mass:f64}
pub fn microstate_walk(g:&MicroGraph,tickets:&[u32])->Checked<Walk>{
 let n=valid(g)?;if tickets.len()>4096||tickets.iter().any(|&v|v>=g.denominator){return Err("Invalid tickets")}
 let mut current=g.start;let mut prob=vec![0.;n];prob[current]=1.;let mut history=vec![current];let mut counts=vec![0;n];counts[current]=1;
 for &ticket in tickets{
  prob=(0..n).map(|j|(0..n).map(|i|prob[i]*g.transitions[i][j]as f64).sum::<f64>()/g.denominator as f64).collect();
  let mut t=ticket;for j in 0..n{let v=g.transitions[current][j];if t<v{current=j;break}t-=v;}history.push(current);counts[current]+=1;
 }
 let histogram=counts.iter().map(|&c|c as f64/(tickets.len()+1)as f64).collect::<Vec<_>>();let histogram_entropy= -histogram.iter().filter(|&&p|p>0.).map(|p|p*p.ln()).sum::<f64>();let distribution_mass=prob.iter().sum();
 Ok(Walk{history,counts,histogram,histogram_entropy,distribution:prob,distribution_mass})
}
#[derive(Clone,Copy,Debug)]
pub struct BathConfig{pub field:f64,pub previous_field:f64,pub moment:f64,pub kt:f64,pub rate:f64,pub time:f64,pub spins:u32}
struct Bath{h:f64,x:f64,z:f64,a:f64,up:f64,down:f64,equilibrium:Paramagnet}
fn bath(c:BathConfig)->Checked<Bath>{
 if !(-1e30..=1e30).contains(&c.field)||!(-1e30..=1e30).contains(&c.previous_field)||(c.previous_field!=0.&&c.previous_field.abs()<1e-120)||!(1e-30..=1e30).contains(&c.moment)||!(1e-60..=1e60).contains(&c.kt)||!(0.0..=1e12).contains(&c.rate)||!(0.0..=1e12).contains(&c.time)||c.spins==0||c.spins>1024{return Err("Invalid spin-bath settings")}
 let h=c.moment*c.field;let x=h/c.kt;let z=c.rate*c.time;
 if x.abs()>40.||(c.field!=0.&&x.abs()<1e-100)||(c.rate!=0.&&c.time!=0.&&z<1e-100){return Err("Spin-bath scale outside resolved range")}
 let equilibrium=equilibrium_paramagnet(c.field,c.moment,c.kt,c.spins)?;let a= -(-z).exp_m1();
 let up=equilibrium.prob_up*a;let down=equilibrium.prob_down*a;
 Ok(Bath{h,x,z,a,up,down,equilibrium})
}
#[derive(Debug)]
pub struct ExpectedStep{pub mean_spin:Option<f64>,pub rounded_mean_spin:f64,pub mean_spin_resolved:bool,pub mean_spin_change:Option<f64>,pub target_mean_spin:f64,pub magnetisation:Option<f64>,pub energy:Option<f64>,pub flip_up:f64,pub flip_down:f64,pub equilibrium:Paramagnet,pub work_on:f64,pub heat_in:Option<f64>,pub delta_energy:Option<f64>,pub heat_resolved:bool,pub energy_resolved:bool}
pub fn expected_paramagnet_step(c:BathConfig,m:f64)->Checked<ExpectedStep>{
 let b=bath(c)?;if !(-1.0..=1.).contains(&m){return Err("Invalid mean spin")}
 let target=b.x.tanh();let p=&b.equilibrium;let terms=if m.abs()>0.9{[(1.-m)*p.prob_up,-(1.+m)*p.prob_down]}else{[target,-m]};
 let d=terms[0]+terms[1];let resolved=b.a==0.||b.x==0.||d.abs()>1e-10*(terms[0].abs()+terms[1].abs());let delta=b.a*d;
 let parts=[m*(-b.z).exp(),target*b.a];let raw_mean=parts[0]+parts[1];let rounded_mean_spin=raw_mean.clamp(-1.,1.);let mean_spin_resolved=parts[0]==0.||parts[1]==0.||parts[0].signum()==parts[1].signum()||raw_mean.abs()>1e-10*(parts[0].abs()+parts[1].abs());let mean_spin=mean_spin_resolved.then_some(rounded_mean_spin);
 let scaled_mean=|scale:f64|{if scale==0.{return 0.}let first=scale*m*(-b.z).exp();let tail=if first.abs()<1e-280&&m!=0.{scale.signum()*m.signum()*(scale.abs().ln()+m.abs().ln()-b.z).exp()}else{first};tail+scale*target*b.a};let work_on= -c.moment*(c.field-c.previous_field)*(m*c.spins as f64);let heat_resolved=resolved||b.h==0.;
 let heat_in=heat_resolved.then(||(-b.h*c.spins as f64*b.a)*d);let delta_energy=heat_in.and_then(|q|{let net=work_on+q;(work_on==0.||q==0.||net.abs()>1e-10*(work_on.abs()+q.abs())).then_some(net)});let energy_resolved=delta_energy.is_some();
 Ok(ExpectedStep{mean_spin,rounded_mean_spin,mean_spin_resolved,mean_spin_change:resolved.then_some(delta),target_mean_spin:target,magnetisation:mean_spin_resolved.then(||scaled_mean(c.moment*c.spins as f64)),energy:mean_spin_resolved.then(||scaled_mean(-b.h*c.spins as f64)),flip_up:b.up,flip_down:b.down,equilibrium:b.equilibrium,work_on,heat_in,delta_energy,heat_resolved,energy_resolved})
}
#[derive(Debug)]
pub struct SampledStep{pub state:Vec<i8>,pub up:u32,pub flips:usize,pub magnetisation:f64,pub energy:f64,pub work_on:f64,pub heat_in:f64,pub delta_energy:f64,pub flip_up:f64,pub flip_down:f64,pub equilibrium:Paramagnet}
fn two_product(a:f64,b:f64)->(f64,f64){let p=a*b;let sa=134217729.*a;let sb=134217729.*b;let ah=sa-(sa-a);let bh=sb-(sb-b);let al=a-ah;let bl=b-bh;(p,((ah*bh-p)+ah*bl+al*bh)+al*bl)}
fn two_sum(a:f64,b:f64)->(f64,f64){let t=a+b;let z=t-a;(t,(a-(t-z))+(b-z))}
fn exact_difference(a:f64,b:f64,c:f64,d:f64)->f64{let(p,pl)=two_product(a,b);let(q,ql)=two_product(c,d);let(r,rl)=two_sum(p,-q);let(s,sl)=two_sum(pl,-ql);let(t,tl)=two_sum(r,s);t+(rl+sl+tl)}
pub fn sampled_paramagnet_step(c:BathConfig,state:&[i8],uniforms:&[f64])->Checked<SampledStep>{
 let b=bath(c)?;let n=c.spins as usize;if state.len()!=n||uniforms.len()!=n||state.iter().any(|&s|s!=1&&s!=-1)||uniforms.iter().any(|v|!(0.0..1.).contains(v)){return Err("Invalid spins or supplied uniforms")}
 let next=state.iter().zip(uniforms).map(|(&s,&u)|if u<if s==1{b.down}else{b.up}{-s}else{s}).collect::<Vec<_>>();
 let before=state.iter().map(|&s|s as i32).sum::<i32>();let after=next.iter().map(|&s|s as i32).sum::<i32>();let flips=next.iter().zip(state).filter(|(a,b)|a!=b).count();
 let work_on= -c.moment*(c.field-c.previous_field)*before as f64;let heat_in= -b.h*(after-before)as f64;
 Ok(SampledStep{state:next,up:((n as i32+after)/2)as u32,flips,magnetisation:c.moment*after as f64,energy:-b.h*after as f64,work_on,heat_in,delta_energy:c.moment*exact_difference(c.previous_field,before as f64,c.field,after as f64),flip_up:b.up,flip_down:b.down,equilibrium:b.equilibrium})
}
