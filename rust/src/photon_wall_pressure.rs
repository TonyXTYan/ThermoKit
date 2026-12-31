//! Normalized ideal specular photon ray bookkeeping. Exact dyadic folding,
//! checked integer hits and exact positive/signed impulse accumulation.
use std::cmp::Ordering;
type Checked<T>=Result<T,&'static str>;
const LIMBS:usize=36;
const ZETA3:f64=1.2020569031595942854;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]struct Wide([u64;LIMBS]);
impl Wide{
 fn zero()->Self{Self([0;LIMBS])}
 fn is_zero(&self)->bool{self.0.iter().all(|&x|x==0)}
 fn cmp(&self,b:&Self)->Ordering{for i in (0..LIMBS).rev(){let c=self.0[i].cmp(&b.0[i]);if c!=Ordering::Equal{return c}}Ordering::Equal}
 fn from_u128_shift(m:u128,shift:usize)->Checked<Self>{
  let mut a=Self::zero();if m==0{return Ok(a)}let offset=shift/64;let bit=shift%64;
  for (j,w) in [m as u64,(m>>64)as u64].iter().enumerate(){if *w==0{continue}let i=offset+j;if i>=LIMBS{return Err("Exact dyadic range exceeded")}a.0[i]|=*w<<bit;if bit>0{let high=*w>>(64-bit);if high!=0{if i+1>=LIMBS{return Err("Exact dyadic range exceeded")}a.0[i+1]|=high;}}}
  Ok(a)
 }
 fn add(self,b:Self)->Checked<Self>{let mut a=Self::zero();let mut carry=0_u128;for i in 0..LIMBS{let v=self.0[i]as u128+b.0[i]as u128+carry;a.0[i]=v as u64;carry=v>>64;}if carry!=0{Err("Exact dyadic range exceeded")}else{Ok(a)}}
 fn sub(self,b:Self)->Checked<Self>{if self.cmp(&b)==Ordering::Less{return Err("Invalid exact dyadic subtraction")}let mut a=Self::zero();let mut carry=false;for i in 0..LIMBS{let(v,c)=self.0[i].overflowing_sub(b.0[i]);let(v,d)=v.overflowing_sub(carry as u64);a.0[i]=v;carry=c||d;}Ok(a)}
 fn mul_small(self,n:u64)->Checked<Self>{let mut a=Self::zero();let mut carry=0_u128;for i in 0..LIMBS{let v=self.0[i]as u128*n as u128+carry;a.0[i]=v as u64;carry=v>>64;}if carry!=0{Err("Exact dyadic range exceeded")}else{Ok(a)}}
 fn bit_len(&self)->usize{for i in (0..LIMBS).rev(){if self.0[i]!=0{return i*64+(64-self.0[i].leading_zeros()as usize)}}0}
 fn shift_low(&self,cut:usize)->u64{let i=cut/64;let b=cut%64;if i>=LIMBS{return 0}let mut v=self.0[i]>>b;if b>0&&i+1<LIMBS{v|=self.0[i+1]<<(64-b);}v}
 fn bit(&self,k:usize)->bool{k/64<LIMBS&&((self.0[k/64]>>(k%64))&1)!=0}
 fn any_lower(&self,k:usize)->bool{let i=k/64;for j in 0..i.min(LIMBS){if self.0[j]!=0{return true}}i<LIMBS&&k%64!=0&&(self.0[i]&((1_u64<<(k%64))-1))!=0}
 fn rounded(self,e:i32)->f64{let b=self.bit_len();if b==0{return 0.}let cut=(b.saturating_sub(53)).max((-1074-e).max(0)as usize);let mut hi=self.shift_low(cut);if cut>0&&self.bit(cut-1)&&(self.any_lower(cut-1)||hi&1!=0){hi+=1;}let exp=e+cut as i32;let power=if exp< -1022{f64::from_bits(1_u64<<(exp+1074))}else{f64::from_bits(((exp+1023)as u64)<<52)};hi as f64*power}
 fn log(self,e:i32)->f64{let b=self.bit_len();if b==0{return f64::NEG_INFINITY}let cut=b.saturating_sub(53);(self.shift_low(cut)as f64).ln()+(e+cut as i32)as f64*std::f64::consts::LN_2}
}
#[derive(Clone,Copy,Debug)]struct Dyadic{m:u128,e:i32}
fn dyadic(x:f64)->Dyadic{if x==0.{return Dyadic{m:0,e:0}}let b=x.to_bits();let e=((b>>52)&2047)as i32;let mut m=(b&((1_u64<<52)-1))as u128;if e!=0{m|=1_u128<<52;}Dyadic{m,e:if e==0{-1074}else{e-1023-52}}}
fn product(x:f64,y:f64,extra:i32)->Dyadic{let a=dyadic(x);let b=dyadic(y);Dyadic{m:a.m*b.m,e:a.e+b.e+extra}}
fn scaled(a:Dyadic,e:i32)->Checked<Wide>{if a.m==0{Ok(Wide::zero())}else{Wide::from_u128_shift(a.m,(a.e-e)as usize)}}
fn exact_sum(terms:&[(Dyadic,u64)])->Checked<(Wide,i32)>{let e=terms.iter().filter(|(a,n)|a.m!=0&&*n!=0).map(|(a,_)|a.e).min().unwrap_or(0);let mut total=Wide::zero();for &(a,n)in terms{if a.m!=0&&n!=0{total=total.add(scaled(a,e)?.mul_small(n)?)?;}}Ok((total,e))}
fn align(a:(Wide,i32),e:i32)->Checked<Wide>{let sh=(a.1-e)as usize;let mut o=Wide::zero();for(i,&w)in a.0.0.iter().enumerate(){if w!=0{o=o.add(Wide::from_u128_shift(w as u128,sh+i*64)?)?;}}Ok(o)}
fn signed_difference(a:(Wide,i32),b:(Wide,i32))->Checked<f64>{let e=a.1.min(b.1);let x=align(a,e)?;let y=align(b,e)?;if x.cmp(&y)==Ordering::Less{Ok(-y.sub(x)?.rounded(e))}else{Ok(x.sub(y)?.rounded(e))}
}
fn momentum_balance(wp:(Wide,i32),wm:(Wide,i32),cp:(Wide,i32),cm:(Wide,i32))->Checked<()>{let e=wp.1.min(wm.1).min(cp.1).min(cm.1);if align(wp,e)?.add(align(cp,e)?)?!=align(wm,e)?.add(align(cm,e)?)?{return Err("Exact momentum balance failed")}Ok(())}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c)=(0_f64,0_f64);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t;}s+c}
fn logadd(a:f64,b:f64)->f64{if a==f64::NEG_INFINITY{b}else if b==f64::NEG_INFINITY{a}else{a.max(b)+(-(a-b).abs()).exp().ln_1p()}}
fn logsum(xs:impl IntoIterator<Item=f64>)->f64{xs.into_iter().fold(f64::NEG_INFINITY,logadd)}
fn bounded(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
#[derive(Clone,Copy,Debug,PartialEq)]pub struct Photon{pub position:[f64;3],pub direction:[f64;3],pub energy:f64}
#[derive(Clone,Copy)]struct Axis{position:f64,velocity:f64,minus:u64,plus:u64,exact_boundary:bool}
fn axis(l:f64,x:f64,v:f64,dt:f64)->Checked<Axis>{
 if v>0.&&x==l||v<0.&&x==0.{return Err("Outward initial boundary; use inward post-reflection state")}
 if v==0.||dt==0.{return Ok(Axis{position:x,velocity:v,minus:0,plus:0,exact_boundary:x==0.||x==l})}
 let dl=dyadic(l);let dx=dyadic(x);let dp=product(v.abs(),dt,0);let e=dl.e.min(if dx.m==0{dl.e}else{dx.e}).min(if dp.m==0{dl.e}else{dp.e});
 let li=scaled(dl,e)?;let xi=scaled(dx,e)?;let di=scaled(dp,e)?;let z=if v>0.{xi}else{li.sub(xi)?};let total=z.add(di)?;
 let approx=((if v>0.{x}else{l-x})+v.abs()*dt)/l;
 let mut n=approx.floor()as u64;
 // Approximate quotient only seeds exact integer comparisons (bounded cap).
 for _ in 0..4{if li.mul_small(n)?.cmp(&total)==Ordering::Greater{if n==0{return Err("Unresolved hit quotient")}n-=1;}else if li.mul_small(n+1)?.cmp(&total)!=Ordering::Greater{n+=1;}else{break;}}
 if n>100000001||li.mul_small(n)?.cmp(&total)==Ordering::Greater||li.mul_small(n+1)?.cmp(&total)!=Ordering::Greater{return Err("Unresolved hit count")}
 let r=total.sub(li.mul_small(n)?)?;let far=(n+1)/2;let near=n/2;let oriented=if n%2==1{li.sub(r)?}else{r};let px=if v>0.{oriented}else{li.sub(oriented)?};let p=px.rounded(e);
 if !px.is_zero()&&px!=li&&(p==0.||p==l){return Err("Interior endpoint rounds to wall; unresolved resume state")}
 Ok(Axis{position:p,velocity:if n%2==1{-v}else{v},minus:if v>0.{near}else{far},plus:if v>0.{far}else{near},exact_boundary:px.is_zero()||px==li})
}
fn geometry(l:[f64;3])->Checked<()>{if l.iter().any(|&v|!bounded(v,1e-3,1e3)){Err("Invalid geometry")}else{Ok(())}}
fn photon_state(p:Photon,l:[f64;3])->Checked<f64>{if !bounded(p.energy,f64::from_bits(1),1e6)||p.position.iter().enumerate().any(|(i,&x)|!bounded(x,0.,l[i]))||p.direction.iter().any(|&x|!bounded(x,-1.,1.)){return Err("Invalid normalized photon")}
 let r=sum(p.direction.iter().map(|v|v*v))-1.;if r.abs()>1e-12{return Err("Expected unit direction within guard")}Ok(r)}
fn window_time(dt:f64)->Checked<()>{if !bounded(dt,0.,1e5)||dt!=0.&&dt<1e-8{Err("Invalid finite virtual time window")}else{Ok(())}}
fn axes(l:[f64;3],p:Photon,t:f64)->Checked<[Axis;3]>{Ok([axis(l[0],p.position[0],p.direction[0],t)?,axis(l[1],p.position[1],p.direction[1],t)?,axis(l[2],p.position[2],p.direction[2],t)?])}
#[derive(Debug)]pub struct PhotonFold{pub photon:Photon,pub counts:[u64;6],pub wall_impulses:[f64;6],pub net_wall_momentum:[f64;3],pub photon_momentum_change:[f64;3],pub momentum_residual:[f64;3],pub energy_change:f64,pub norm_residual:f64,pub exact_boundary:[bool;3]}
pub fn virtual_photon_fold(lengths:[f64;3],p:Photon,time:f64)->Checked<PhotonFold>{
 geometry(lengths)?;window_time(time)?;let norm_residual=photon_state(p,lengths)?;let a=axes(lengths,p,time)?;let mut counts=[0;6];let mut impulses=[0.;6];let mut net=[0.;3];let mut change=[0.;3];
 for i in 0..3{counts[2*i]=a[i].minus;counts[2*i+1]=a[i].plus;let t=product(p.energy,p.direction[i].abs(),1);let m=exact_sum(&[(t,counts[2*i])])?;let q=exact_sum(&[(t,counts[2*i+1])])?;impulses[2*i]=m.0.rounded(m.1);impulses[2*i+1]=q.0.rounded(q.1);net[i]=signed_difference(q,m)?;let flip=a[i].velocity!=p.direction[i];let cp=if flip&&p.direction[i]<0.{exact_sum(&[(t,1)])?}else{(Wide::zero(),0)};let cm=if flip&&p.direction[i]>0.{exact_sum(&[(t,1)])?}else{(Wide::zero(),0)};momentum_balance(q,m,cp,cm)?;change[i]=signed_difference(cp,cm)?;}
 Ok(PhotonFold{photon:Photon{position:a.map(|v|v.position),direction:a.map(|v|v.velocity),energy:p.energy},counts,wall_impulses:impulses,net_wall_momentum:net,photon_momentum_change:change,momentum_residual:[0.;3],energy_change:0.,norm_residual,exact_boundary:a.map(|v|v.exact_boundary)})
}
fn exact_pressure(a:(Wide,i32),den:f64)->(f64,f64){let v=a.0.rounded(a.1);let log=a.0.log(a.1)-den.ln();(if v>=f64::MIN_POSITIVE{v/den}else{log.exp()},log)}
#[derive(Debug)]pub struct PhotonPressure{pub lengths:[f64;3],pub time:f64,pub photons:Vec<Photon>,pub total_energy:f64,pub energy_change:f64,pub volume:f64,pub wall_areas:[f64;3],pub counts:[u64;6],pub wall_impulses:[f64;6],pub net_wall_momentum:[f64;3],pub photon_momentum_change:[f64;3],pub momentum_residual:[f64;3],pub pressure:Option<[f64;6]>,pub log_pressure:Option<[f64;6]>,pub expected_pressure:[f64;3],pub log_expected_pressure:[f64;3],pub finite_window_envelope:Option<[f64;3]>,pub log_finite_window_envelope:Option<[f64;3]>,pub isotropic_pressure_reference:f64,pub isotropic_conditional_se:f64,pub log_isotropic_conditional_se:f64}
pub fn virtual_photon_pressure(l:[f64;3],photons:&[Photon],time:f64)->Checked<PhotonPressure>{
 geometry(l)?;window_time(time)?;if photons.is_empty()||photons.len()>4096{return Err("Invalid finite photon ensemble")}
 let volume=l[0]*l[1]*l[2];let areas=[l[1]*l[2],l[2]*l[0],l[0]*l[1]];let mut terms:[Vec<(Dyadic,u64)>;6]=std::array::from_fn(|_|vec![]);let mut change_terms:[Vec<(Dyadic,u64)>;6]=std::array::from_fn(|_|vec![]);let mut counts=[0;6];let mut frames=vec![];let mut energies=vec![];let mut exp_logs:[Vec<f64>;3]=std::array::from_fn(|_|vec![]);let mut env_logs:[Vec<f64>;3]=std::array::from_fn(|_|vec![]);
 for &p in photons{photon_state(p,l)?;let a=axes(l,p,time)?;energies.push(p.energy);frames.push(Photon{position:a.map(|v|v.position),direction:a.map(|v|v.velocity),energy:p.energy});for i in 0..3{let z=p.direction[i].abs();let t=product(p.energy,z,1);counts[2*i]+=a[i].minus;counts[2*i+1]+=a[i].plus;terms[2*i].push((t,a[i].minus));terms[2*i+1].push((t,a[i].plus));if a[i].velocity!=p.direction[i]{change_terms[2*i+(p.direction[i]<0.)as usize].push((t,1));}if z>0.{exp_logs[i].push(p.energy.ln()+2.*z.ln());env_logs[i].push((2.*p.energy).ln()+z.ln());}}}
 let mut totals=[(Wide::zero(),0);6];for i in 0..6{totals[i]=exact_sum(&terms[i])?;}
 let wall_impulses=totals.map(|(m,e)|m.rounded(e));let mut net=[0.;3];let mut change=[0.;3];for i in 0..3{net[i]=signed_difference(totals[2*i+1],totals[2*i])?;let cp=exact_sum(&change_terms[2*i+1])?;let cm=exact_sum(&change_terms[2*i])?;momentum_balance(totals[2*i+1],totals[2*i],cp,cm)?;change[i]=signed_difference(cp,cm)?;}
 let total_energy=sum(energies.iter().copied());let log_expected_pressure=std::array::from_fn(|i|logsum(exp_logs[i].iter().copied())-volume.ln());let expected_pressure=log_expected_pressure.map(f64::exp);
 let (pressure,log_pressure,log_finite_window_envelope)=if time==0.{(None,None,None)}else{let v:[(f64,f64);6]=std::array::from_fn(|i|exact_pressure(totals[i],areas[i/2]*time));(Some(v.map(|x|x.0)),Some(v.map(|x|x.1)),Some(std::array::from_fn(|i|logsum(env_logs[i].iter().copied())-(areas[i]*time).ln())))};let finite_window_envelope=log_finite_window_envelope.map(|v|v.map(f64::exp));
 let isotropic_pressure_reference=total_energy/(3.*volume);let log_isotropic_conditional_se=0.5*((4_f64/45.).ln()+logsum(energies.iter().map(|v|2.*v.ln())))-volume.ln();let isotropic_conditional_se=log_isotropic_conditional_se.exp();
 Ok(PhotonPressure{lengths:l,time,photons:frames,total_energy,energy_change:0.,volume,wall_areas:areas,counts,wall_impulses,net_wall_momentum:net,photon_momentum_change:change,momentum_residual:[0.;3],pressure,log_pressure,expected_pressure,log_expected_pressure,finite_window_envelope,log_finite_window_envelope,isotropic_pressure_reference,isotropic_conditional_se,log_isotropic_conditional_se})
}
pub fn virtual_isotropic_direction(u:f64,v:f64)->Checked<[f64;3]>{
 if !bounded(u,0.,1.)||u==1.||!bounded(v,0.,1.)||v==1.{return Err("Expected supplied uniforms in [0,1)")}
 let z=2.*u-1.;let r=(4.*u*(1.-u)).sqrt();let near=(4.*v).round();let q=near as usize%4;let angle=(4.*v-near)*std::f64::consts::PI/2.;let(c,s)=(angle.cos(),angle.sin());let(x,y)=[(c,s),(-s,c),(-c,-s),(s,-c)][q];Ok([r*x,r*y,z].map(|v|if v==0.{0.}else{v}))
}
#[derive(Debug)]pub struct PlanckSample{pub energy_over_kt:f64,pub mixture_index:usize,pub k_max:usize,pub conditional_mean_energy_over_kt:f64,pub full_mean_energy_over_kt:f64,pub omitted_probability_lower:f64,pub omitted_probability_upper:f64}
pub fn virtual_planck_photon_number_sample(u:[f64;4],k_max:usize)->Checked<PlanckSample>{
 if !(1..=4096).contains(&k_max)||u.iter().enumerate().any(|(i,&v)|!bounded(v,0.,1.)||v==1.||i>0&&v==0.){return Err("Invalid Planck sample input")}
 let weights=(1..=k_max).map(|i|1./(i as f64).powi(3)).collect::<Vec<_>>();let z=sum(weights.iter().copied());let target=u[0]*z;let(mut c,mut comp)=(0_f64,0_f64);let mut k=k_max;
 for(j,&w)in weights.iter().enumerate(){let t=c+w;comp+=if c.abs()>=w{(c-t)+w}else{(w-t)+c};c=t;let prefix=c+comp;if j<k_max-1&&(target-prefix).abs()<=8.*f64::EPSILON*z{return Err("Mixture threshold unresolved")}if target<prefix{k=j+1;break;}}
 let x=-sum(u[1..].iter().map(|v|v.ln()))/k as f64;let m=k_max as f64;
 Ok(PlanckSample{energy_over_kt:x,mixture_index:k,k_max,conditional_mean_energy_over_kt:3.*sum(weights.iter().enumerate().map(|(i,w)|w/(i+1)as f64))/z,full_mean_energy_over_kt:3.*std::f64::consts::PI.powi(4)/90./ZETA3,omitted_probability_lower:1./(2.*(m+1.).powi(2)*ZETA3),omitted_probability_upper:1./(2.*m*m*ZETA3)})
}
