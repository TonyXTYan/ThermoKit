//! Bounded fixed particle number canonical occupation dynamic program.
type Checked<T> = Result<T,&'static str>;
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum CanonicalStatistics{Bose,Fermi,Boltzmann}
#[derive(Clone,Copy,Debug)]pub struct CanonicalLevel{pub energy:f64,pub degeneracy:u32}
#[derive(Debug)]pub struct CanonicalGas{
 pub particles:usize,pub reference_energy:f64,pub relative_log_partition:Option<f64>,pub raw_relative_log_partition:f64,pub absolute_log_partition:Option<f64>,pub free_energy:Option<f64>,pub mean_energy:Option<f64>,pub energy_above_reference:Option<f64>,pub mean_energy_over_kt_above_reference:f64,pub variance_energy_over_kt2:Option<f64>,pub raw_variance_energy_over_kt2:f64,pub heat_capacity_over_kb:Option<f64>,pub entropy_over_kb:Option<f64>,pub mean_occupation:Vec<f64>,pub variance_occupation:Vec<f64>,pub covariance_occupation:Vec<Vec<Option<f64>>>,pub covariance_row_residual:Vec<Option<f64>>,pub count_residual:f64
}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c)=(0_f64,0_f64);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t;}s+c}
#[derive(Clone)]struct State{z:f64,logz:f64,log_scale:f64,entropy:f64,entropy_scale:f64,m:Vec<f64>,cov:Vec<f64>,scale:Vec<f64>}
impl State{fn empty(d:usize)->Self{Self{z:0.,logz:f64::NEG_INFINITY,log_scale:0.,entropy:0.,entropy_scale:0.,m:vec![0.;d],cov:vec![0.;d*d],scale:vec![0.;d*d]}}}
fn merge(a:&State,bz:f64,bl:f64,bls:f64,be:f64,bes:f64,bm:Vec<f64>,bc:&[f64],bs:&[f64],d:usize)->State{
 if bz==0.{return a.clone()}
 if a.z==0.{return State{z:bz,logz:bl,log_scale:bls,entropy:be,entropy_scale:bes,m:bm,cov:bc.to_vec(),scale:bs.to_vec()}}
 let z=a.z+bz;let p=a.z/z;let q=bz/z;let delta:Vec<_>=bm.iter().zip(&a.m).map(|(m,v)|m-v).collect();
 let m=a.m.iter().enumerate().map(|(i,v)|if p>=q{v+q*delta[i]}else{bm[i]-p*delta[i]}).collect();
 let mut cov=vec![0.;d*d];let mut scale=vec![0.;d*d];
 for i in 0..d{for j in 0..d{let k=i*d+j;let c=p*q*delta[i]*delta[j];cov[k]=sum([p*a.cov[k],q*bc[k],c]);scale[k]=p*a.scale[k]+q*bs[k]+c.abs();}}
 let top=a.logz.max(bl);let inc=(-((a.logz-bl).abs())).exp().ln_1p();
 let mix=if p>=q{-p*(-q).ln_1p()-q*q.ln()}else{-q*(-p).ln_1p()-p*p.ln()}; State{z,logz:top+inc,log_scale:p*a.log_scale+q*bls+top.abs()+inc,entropy:sum([p*a.entropy,q*be,mix]),entropy_scale:p*a.entropy_scale+q*bes+mix,m,cov,scale}
}
fn coefficients(stat:CanonicalStatistics,g:u32,x:f64,n:usize)->(Vec<f64>,Vec<f64>,Vec<f64>,Vec<f64>){
 let mut a=vec![1.];let mut logs=vec![0.];let mut scales=vec![0.];let mut ml=vec![0.];let mut choose=1_u128;let mut mb=1.;
 for k in 1..=n{if stat==CanonicalStatistics::Fermi&&k>g as usize{a.push(0.);logs.push(f64::NEG_INFINITY);scales.push(0.);ml.push(0.);continue;}
 let mult=if stat==CanonicalStatistics::Boltzmann {mb*=g as f64/k as f64;mb}else{let factor=if stat==CanonicalStatistics::Bose{g as usize+k-1}else{g as usize-k+1};choose=choose*factor as u128/k as u128;choose as f64};
 let log=mult.ln();let gap=k as f64*x;a.push(mult*(-gap).exp());logs.push(log-gap);scales.push(log.abs()+gap);ml.push(log);}
 (a,logs,scales,ml)
}
fn absolute(a:f64,b:f64)->Option<f64>{let v=sum([a,b]);let scale=a.abs()+b.abs();if v.is_finite()&&(scale==0.||v.abs()>1e-10*scale||a==0.||b==0.){Some(v)}else{None}}
struct PairMoments{mean:Vec<f64>,variance:Vec<f64>,cov:Vec<Vec<Option<f64>>>,scale:Vec<Vec<f64>>}
fn pair_moments(cs:&[(Vec<f64>,Vec<f64>,Vec<f64>,Vec<f64>)],n:usize,roots:&[f64],z:f64)->PairMoments{
 let l=cs.len();let mut mean=vec![0.;l];let mut variance=vec![0.;l];let mut cov=vec![vec![None;l];l];let mut scale=vec![vec![0.;l];l];
 for i in 0..l{for j in i..l{
  let mut d=vec![0.;n+1];d[0]=1.;for k in 0..l{if k==i||k==j{continue;}let mut next=vec![0.;n+1];for t in 0..=n{next[t]=sum((0..=t).map(|m|d[t-m]*cs[k].0[m]));}d=next;}
  let(mut a,mut b,mut ab,mut ws)=(vec![],vec![],vec![],vec![]);
  for k in 0..=n{for m in 0..=if i==j{0}else{n-k}{let w=cs[i].0[k]*(if i==j{1.}else{cs[j].0[m]})*d[n-k-m]/z;if w==0.{continue;}
   let x=k as f64-roots[i];let y=if i==j{x}else{m as f64-roots[j]};ws.push(w);a.push(w*x);b.push(w*y);ab.push(w*x*y);}}
  let wa=sum(ws);let ma=sum(a.iter().copied())/wa;let mb=sum(b.iter().copied())/wa;let cross=sum(ab.iter().copied())/wa;let c=sum([cross,-ma*mb]);
  let sc=sum(ab.iter().map(|v|v.abs()))/wa+sum(a.iter().map(|v|v.abs()))*sum(b.iter().map(|v|v.abs()))/(wa*wa);
  if i==j{mean[i]=roots[i]+ma;variance[i]=c;cov[i][i]=Some(c);scale[i][i]=sc;}else{let v=if sc==0.||c.abs()>1e-9*sc{Some(c)}else{None};cov[i][j]=v;cov[j][i]=v;scale[i][j]=sc;scale[j][i]=sc;}
 }}
 PairMoments{mean,variance,cov,scale}
}
pub fn fixed_n_canonical_gas(stat:CanonicalStatistics,levels:&[CanonicalLevel],particles:usize,k_t:f64)->Checked<CanonicalGas>{
 if levels.is_empty()||levels.len()>12||particles>24||!k_t.is_finite()||!(1e-100..=1e100).contains(&k_t)||levels.iter().any(|l|!l.energy.is_finite()||l.energy.abs()>1e100||!(1..=64).contains(&l.degeneracy)){return Err("Invalid bounded canonical gas")}
 if stat==CanonicalStatistics::Fermi&&particles>levels.iter().map(|l|l.degeneracy as usize).sum(){return Err("Fermi fixed-N capacity exceeded")}
 let min=levels.iter().map(|l|l.energy).fold(f64::INFINITY,f64::min);let x=levels.iter().map(|l|(l.energy-min)/k_t).collect::<Vec<_>>();
 if particles>0&&x.iter().copied().fold(0.,f64::max)*particles as f64>300.{return Err("Canonical thermal spread exceeds finite weight domain")}
 if x.iter().enumerate().any(|(i,&v)|!v.is_finite()||v>300.||levels[i].energy!=min&&v<1e-50){return Err("Reduced gap outside representable domain")}
 let l=levels.len();let d=l+1;for i in 0..l{for j in 0..i{if levels[i].energy!=levels[j].energy&&(x[i]-x[j]).abs()<1e-50{return Err("Distinct reduced energies unresolved")}}}
 let n=particles;let all_coefficients=levels.iter().enumerate().map(|(i,l)|coefficients(stat,l.degeneracy,x[i],n)).collect::<Vec<_>>();let mut dp=vec![State::empty(d);n+1];dp[0].z=1.;dp[0].logz=0.;
 for i in 0..l{let(c,logs,scales,ml)=&all_coefficients[i];let mut next=vec![State::empty(d);n+1];
 for t in 0..=n{for k in 0..=t{let prev=&dp[t-k];let z=prev.z*c[k];if z==0.{continue;}let mut m=prev.m.clone();m[i]=k as f64;m[l]+=k as f64*x[i];next[t]=merge(&next[t],z,prev.logz+logs[k],prev.log_scale+scales[k],prev.entropy+ml[k],prev.entropy_scale+ml[k].abs(),m,&prev.cov,&prev.scale,d);}}
 dp=next;}
 let a=&dp[n];if a.z<=0.||!a.z.is_finite(){return Err("Canonical partition unresolved")}
 let raw_z=a.logz;let z=if a.log_scale==0.||raw_z.abs()>1e-10*a.log_scale{Some(raw_z)}else{None};let u=a.m[l];let raw_v=a.cov[l*d+l];
 let roots=a.m[..l].iter().map(|v|v.round()).collect::<Vec<_>>();
 let pair=pair_moments(&all_coefficients,n,&roots,a.z);
 let mean=pair.mean;let variance=pair.variance;let covariance=pair.cov;
 let(mut v,mut best)=(None,-1.);
 for reference in levels{let dx=levels.iter().map(|level|(level.energy-reference.energy)/k_t).collect::<Vec<_>>();let(mut weighted_cov,mut weighted_scale)=(vec![],vec![]);let mut unresolved=false;
 for i in 0..l{for j in 0..l{let cv=covariance[i][j];let factor=dx[i]*dx[j];if cv.is_none()&&factor!=0.{unresolved=true;}weighted_cov.push(cv.unwrap_or(0.)*factor);weighted_scale.push(pair.scale[i][j]*factor.abs());}}
 let vs=sum(weighted_cov);let sc=sum(weighted_scale);let condition=if sc==0.{if vs==0.{1.}else{-1.}}else{vs/sc};
 if !unresolved&&condition>1e-9&&condition>best{v=Some(vs);best=condition;}}
 let physical_shift=n as f64*min;let shift=physical_shift/k_t;let abs_z=if physical_shift==0.||shift.abs()>=f64::MIN_POSITIVE{z.and_then(|z|absolute(z,-shift))}else{None};let free=z.and_then(|z|absolute(physical_shift,-k_t*z));
 let absolute_u=absolute(k_t*u,physical_shift);
 let rows=covariance.iter().map(|r|r.iter().copied().collect::<Option<Vec<f64>>>().map(sum)).collect();
 let count_residual=sum(mean.iter().copied())-n as f64;
 if !raw_v.is_finite()||raw_v<0.||variance.iter().any(|v|!v.is_finite()||*v<0.)||count_residual.abs()>1e-10*(n.max(1) as f64){return Err("Canonical moment invariant failed")}
 let entropy=if a.entropy_scale==0.||a.entropy.abs()>1e-9*a.entropy_scale{Some(a.entropy)}else{None};let e=k_t*u;let above=if e.is_finite()&&(u==0.||e!=0.){Some(e)}else{None};
 Ok(CanonicalGas{particles,reference_energy:min,relative_log_partition:z,raw_relative_log_partition:raw_z,absolute_log_partition:abs_z,free_energy:free,mean_energy:absolute_u,energy_above_reference:above,mean_energy_over_kt_above_reference:u,variance_energy_over_kt2:v,raw_variance_energy_over_kt2:raw_v,heat_capacity_over_kb:v,entropy_over_kb:entropy,mean_occupation:mean,variance_occupation:variance,covariance_occupation:covariance,covariance_row_residual:rows,count_residual})
}
