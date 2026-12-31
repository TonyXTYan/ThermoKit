//! Bounded fixed particle number canonical occupation dynamic program.
type Checked<T> = Result<T,&'static str>;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum CanonicalStatistics{Bose,Fermi,Boltzmann}
#[derive(Clone,Copy,Debug)]pub struct CanonicalLevel{pub energy:f64,pub degeneracy:u32}
#[derive(Debug)]pub struct CanonicalGas{
 pub particles:usize,pub reference_energy:f64,pub relative_log_partition:Option<f64>,pub raw_relative_log_partition:f64,pub absolute_log_partition:Option<f64>,pub free_energy:Option<f64>,pub mean_energy:Option<f64>,pub energy_above_reference:Option<f64>,pub mean_energy_over_kt_above_reference:f64,pub variance_energy_over_kt2:Option<f64>,pub raw_variance_energy_over_kt2:f64,pub heat_capacity_over_kb:Option<f64>,pub entropy_over_kb:Option<f64>,pub mean_occupation:Vec<f64>,pub variance_occupation:Vec<f64>,pub covariance_occupation:Vec<Vec<Option<f64>>>,pub covariance_row_residual:Vec<Option<f64>>,pub count_residual:f64
}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c)=(0_f64,0_f64);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t;}s+c}
#[derive(Clone)]struct State{z:f64,logz:f64,log_scale:f64,m:Vec<f64>,cov:Vec<f64>,scale:Vec<f64>}
impl State{fn empty(d:usize)->Self{Self{z:0.,logz:f64::NEG_INFINITY,log_scale:0.,m:vec![0.;d],cov:vec![0.;d*d],scale:vec![0.;d*d]}}}
fn merge(a:&State,bz:f64,bl:f64,bls:f64,bm:Vec<f64>,bc:&[f64],bs:&[f64],d:usize)->State{
 if bz==0.{return a.clone()}
 if a.z==0.{return State{z:bz,logz:bl,log_scale:bls,m:bm,cov:bc.to_vec(),scale:bs.to_vec()}}
 let z=a.z+bz;let p=a.z/z;let q=bz/z;let delta:Vec<_>=bm.iter().zip(&a.m).map(|(m,v)|m-v).collect();
 let m=a.m.iter().enumerate().map(|(i,v)|if p>=q{v+q*delta[i]}else{bm[i]-p*delta[i]}).collect();
 let mut cov=vec![0.;d*d];let mut scale=vec![0.;d*d];
 for i in 0..d{for j in 0..d{let k=i*d+j;let c=p*q*delta[i]*delta[j];cov[k]=sum([p*a.cov[k],q*bc[k],c]);scale[k]=p*a.scale[k]+q*bs[k]+c.abs();}}
 let top=a.logz.max(bl);let inc=(-((a.logz-bl).abs())).exp().ln_1p();
 State{z,logz:top+inc,log_scale:p*a.log_scale+q*bls+top.abs()+inc,m,cov,scale}
}
fn coefficients(stat:CanonicalStatistics,g:u32,x:f64,n:usize)->(Vec<f64>,Vec<f64>,Vec<f64>){
 let mut a=vec![1.];let mut logs=vec![0.];let mut scales=vec![0.];let e=(-x).exp();
 for k in 1..=n{if stat==CanonicalStatistics::Fermi&&k>g as usize{a.push(0.);logs.push(f64::NEG_INFINITY);scales.push(0.);continue;}
 let kf=k as f64;let gf=g as f64;let ratio=match stat{CanonicalStatistics::Bose=>(gf+kf-1.)/kf,CanonicalStatistics::Fermi=>(gf-kf+1.)/kf,CanonicalStatistics::Boltzmann=>gf/kf};
 a.push(a[k-1]*ratio*e);logs.push(logs[k-1]+ratio.ln()-x);scales.push(scales[k-1]+ratio.ln().abs()+x);}
 (a,logs,scales)
}
fn absolute(a:f64,b:f64)->Option<f64>{let v=sum([a,b]);let scale=a.abs()+b.abs();if v.is_finite()&&(scale==0.||v.abs()>1e-10*scale||a==0.||b==0.){Some(v)}else{None}}
pub fn fixed_n_canonical_gas(stat:CanonicalStatistics,levels:&[CanonicalLevel],particles:usize,k_t:f64)->Checked<CanonicalGas>{
 if levels.is_empty()||levels.len()>12||particles>24||!k_t.is_finite()||!(1e-100..=1e100).contains(&k_t)||levels.iter().any(|l|!l.energy.is_finite()||l.energy.abs()>1e100||!(1..=64).contains(&l.degeneracy)){return Err("Invalid bounded canonical gas")}
 if stat==CanonicalStatistics::Fermi&&particles>levels.iter().map(|l|l.degeneracy as usize).sum(){return Err("Fermi fixed-N capacity exceeded")}
 let min=levels.iter().map(|l|l.energy).fold(f64::INFINITY,f64::min);let x=levels.iter().map(|l|(l.energy-min)/k_t).collect::<Vec<_>>();
 if particles>0&&x.iter().copied().fold(0.,f64::max)*particles as f64>300.{return Err("Canonical thermal spread exceeds finite weight domain")}
 if x.iter().enumerate().any(|(i,&v)|!v.is_finite()||v>300.||levels[i].energy!=min&&v<1e-50){return Err("Reduced gap outside representable domain")}
 let l=levels.len();let d=l+1;for i in 0..l{for j in 0..i{if levels[i].energy!=levels[j].energy&&(x[i]-x[j]).abs()<1e-50{return Err("Distinct reduced energies unresolved")}}}
 let n=particles;let mut dp=vec![State::empty(d);n+1];dp[0].z=1.;dp[0].logz=0.;
 for i in 0..l{let(c,logs,scales)=coefficients(stat,levels[i].degeneracy,x[i],n);let mut next=vec![State::empty(d);n+1];
 for t in 0..=n{for k in 0..=t{let prev=&dp[t-k];let z=prev.z*c[k];if z==0.{continue;}let mut m=prev.m.clone();m[i]=k as f64;m[l]+=k as f64*x[i];next[t]=merge(&next[t],z,prev.logz+logs[k],prev.log_scale+scales[k],m,&prev.cov,&prev.scale,d);}}
 dp=next;}
 let a=&dp[n];if a.z<=0.||!a.z.is_finite(){return Err("Canonical partition unresolved")}
 let raw_z=a.logz;let z=if a.log_scale==0.||raw_z.abs()>1e-10*a.log_scale{Some(raw_z)}else{None};let u=a.m[l];let raw_v=a.cov[l*d+l];
 let mut weighted_cov=vec![];let mut weighted_scale=vec![];for i in 0..l{for j in 0..l{weighted_cov.push(a.cov[i*d+j]*x[i]*x[j]);weighted_scale.push(a.scale[i*d+j]*x[i]*x[j]);}}
 let v_sum=sum(weighted_cov);let v_scale=sum(weighted_scale);let v=if v_scale==0.&&raw_v==0.||v_scale>0.&&raw_v>1e-9*v_scale&&(raw_v-v_sum).abs()<=1e-7*raw_v{Some(raw_v)}else{None};
 let abs_z=z.and_then(|z|absolute(z,-(n as f64*(min/k_t))));let free=abs_z.map(|z|-k_t*z).filter(|v|v.is_finite());
 let absolute_u=absolute(k_t*u,n as f64*min);let mean=a.m[..l].to_vec();let variance=(0..l).map(|i|a.cov[i*d+i]).collect::<Vec<_>>();
 let covariance=(0..l).map(|i|(0..l).map(|j|{let k=i*d+j;let c=a.cov[k];let sc=a.scale[k];if i==j||sc==0.||c.abs()>1e-9*sc{Some(c)}else{None}}).collect::<Vec<_>>()).collect::<Vec<_>>();
 let rows=covariance.iter().map(|r|r.iter().copied().collect::<Option<Vec<f64>>>().map(sum)).collect();
 let count_residual=sum(mean.iter().copied())-n as f64;
 if !raw_v.is_finite()||raw_v<0.||variance.iter().any(|v|!v.is_finite()||*v<0.)||count_residual.abs()>1e-10*(n.max(1) as f64){return Err("Canonical moment invariant failed")}
 let entropy=z.and_then(|z|absolute(z,u));let e=k_t*u;let above=if e.is_finite()&&(u==0.||e!=0.){Some(e)}else{None};
 Ok(CanonicalGas{particles,reference_energy:min,relative_log_partition:z,raw_relative_log_partition:raw_z,absolute_log_partition:abs_z,free_energy:free,mean_energy:absolute_u,energy_above_reference:above,mean_energy_over_kt_above_reference:u,variance_energy_over_kt2:v,raw_variance_energy_over_kt2:raw_v,heat_capacity_over_kb:v,entropy_over_kb:entropy,mean_occupation:mean,variance_occupation:variance,covariance_occupation:covariance,covariance_row_residual:rows,count_residual})
}
