//! Virtual stationary thermal wall scattering; consistent caller units.
use crate::molecular_hard_spheres::{sum,mul,diff,V,Checked};
#[derive(Clone,Copy,Debug,PartialEq)]
pub struct WallBath{pub kt:f64,pub accommodation:f64}
#[derive(Clone,Debug)]
pub struct WallScatter{pub outgoing:V,pub diffuse:bool,pub heat_in:f64,pub momentum:V,pub normal_impulse:f64}
#[derive(Clone,Debug)]
pub struct WallReference{pub sigma:f64,pub mean_normal_speed:f64,pub normal_second_moment:f64,pub tangential_second_moment:f64,pub mean_outgoing_energy:f64}
fn vel(x:f64)->bool{x.is_finite()&&x.abs()<=1e4&&(x==0.||x.abs()>=1e-100)}
fn open(u:f64)->bool{u.is_finite()&&u>0.&&u<1.}
fn half(u:f64)->bool{u.is_finite()&&u>=0.&&u<1.}
pub fn validate_bath(m:f64,bath:WallBath)->Checked<f64>{if !m.is_finite()||m<1e-4||m>1e4||!bath.kt.is_finite()||bath.kt<1e-180||bath.kt>1e6||!bath.accommodation.is_finite()||bath.accommodation<0.||bath.accommodation>1.{return Err("Invalid thermal bath")}let sigma=bath.kt.sqrt()/m.sqrt();if sigma>1e3{return Err("Unsupported thermal speed scale")}Ok(sigma)}
fn quadrant(u:f64)->(f64,f64){let q=(4.*u+0.5).floor();let a=2.*std::f64::consts::PI*(u-q/4.);let(c,s)=(a.cos(),a.sin());match q as usize%4{0=>(c,s),1=>(-s,c),2=>(-c,-s),_=>(s,-c)}}
pub fn outgoing_velocity(m:f64,kt:f64,wall:usize,u:[f64;3])->Checked<V>{
 let sigma=validate_bath(m,WallBath{kt,accommodation:1.})?;if wall>=6||!open(u[0])||!open(u[1])||!half(u[2]){return Err("Invalid wall or supplied variates")}
 let k=wall/2;let side=if wall%2==0{1.}else{-1.};let t:Vec<_>=(0..3).filter(|&i|i!=k).collect();let mut v=[0.;3];v[k]=side*sigma*(-2.*u[0].ln()).sqrt();let a=sigma*(-2.*u[1].ln()).sqrt();let(c,s)=quadrant(u[2]);v[t[0]]=a*c;v[t[1]]=a*s;
 if !v.iter().copied().all(vel)||side*v[k]<=0.||c!=0.&&v[t[0]]==0.||s!=0.&&v[t[1]]==0.{return Err("Unrepresentable outgoing thermal velocity")}Ok(v)
}
pub fn ledger(m:f64,incoming:V,outgoing:V,wall:usize)->Checked<(f64,V,f64)> {
 if !m.is_finite()||m<1e-4||m>1e4||wall>=6||!incoming.into_iter().all(vel)||!outgoing.into_iter().all(vel){return Err("Invalid wall ledger state")}let k=wall/2;let side=if wall%2==0{1.}else{-1.};if side*incoming[k]>=0.||side*outgoing[k]<=0.{return Err("Expected incoming/outgoing half-spaces")}
 let mut heat=vec![];let momentum=std::array::from_fn(|i|{let d=diff(outgoing[i],incoming[i]);heat=sum(&heat,&mul(&mul(&d,&sum(&[outgoing[i]],&[incoming[i]])),&[m/2.]));mul(&d,&[m]).iter().sum()});Ok((heat.iter().sum(),momentum,side*momentum[k]))
}
pub fn scatter(m:f64,bath:WallBath,wall:usize,incoming:V,u:[f64;4])->Checked<WallScatter>{
 validate_bath(m,bath)?;if wall>=6||!incoming.into_iter().all(vel)||!half(u[0])||!open(u[1])||!open(u[2])||!half(u[3]){return Err("Invalid incoming state or variates")}
 let k=wall/2;let side=if wall%2==0{1.}else{-1.};if side*incoming[k]>=0.{return Err("Incoming velocity must approach wall")}
 let diffuse=u[0]<bath.accommodation;let outgoing=if diffuse{outgoing_velocity(m,bath.kt,wall,[u[1],u[2],u[3]])?}else{let mut v=incoming;v[k]=-v[k];v};let(heat_in,momentum,normal_impulse)=ledger(m,incoming,outgoing,wall)?;Ok(WallScatter{outgoing,diffuse,heat_in,momentum,normal_impulse})
}
pub fn uniforms(mut seed:u32)->Checked<([f64;4],u32)>{if seed==0{return Err("Invalid thermal RNG seed")}let u=std::array::from_fn(|_|{seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;(seed as f64+0.5)/4294967296.});Ok((u,seed))}
pub fn reference(m:f64,kt:f64)->Checked<WallReference>{let sigma=validate_bath(m,WallBath{kt,accommodation:1.})?;let r=crate::molecular::ideal_effusion_reference(1.,kt,m,3)?;Ok(WallReference{sigma,mean_normal_speed:sigma*(std::f64::consts::PI/2.).sqrt(),normal_second_moment:2.*sigma*sigma,tangential_second_moment:sigma*sigma,mean_outgoing_energy:r.mean_escaped_energy.unwrap()})}
#[cfg(test)]mod tests{
 use super::*;
 fn close(a:f64,b:f64){assert!((a-b).abs()<=1e-12*b.abs().max(1.),"{a} {b}")}
 #[test]fn orientations(){for wall in 0..6{let k=wall/2;let side=if wall%2==0{1.}else{-1.};let mut v=[0.25,0.5,0.75];v[k]=-side;let s=scatter(2.,WallBath{kt:2.,accommodation:0.},wall,v,[0.,0.5,0.5,0.25]).unwrap();assert!(!s.diffuse);assert_eq!(s.heat_in,0.);assert_eq!(s.outgoing[k],side);assert_eq!(s.normal_impulse,4.);for i in 0..3{if i!=k{assert_eq!(s.outgoing[i],v[i])}}let a=outgoing_velocity(1.,1.,wall,[0.5,0.5,0.25]).unwrap();let t:Vec<_>=(0..3).filter(|&i|i!=k).collect();close(a[k],side*(2.*std::f64::consts::LN_2).sqrt());assert_eq!(a[t[0]].abs(),0.);close(a[t[1]],(2.*std::f64::consts::LN_2).sqrt());}}
 #[test]fn tiny_heat(){let(h,j,n)=ledger(1.,[-1.,1e4,0.],[1.,1e4,1e-10],0).unwrap();assert!((h-5e-21).abs()<1e-30);assert_eq!(j,[2.,0.,1e-10]);assert_eq!(n,2.)}
 #[test]fn seeds(){assert_eq!(uniforms(42).unwrap().1,3648046016);assert!(uniforms(0).is_err());assert!(outgoing_velocity(1.,1.,0,[0.,0.5,0.5]).is_err());for angle in [1e-300,f64::from_bits(1)]{assert!(outgoing_velocity(1.,1e-180,0,[0.5,0.5,angle]).is_err())}assert_eq!(outgoing_velocity(1.,1e-180,0,[0.5,0.5,0.]).unwrap()[2],0.);assert!(scatter(1.,WallBath{kt:1.,accommodation:1.},0,[1.,0.,0.],[0.,0.5,0.5,0.]).is_err());}
 #[test]fn independent(){for line in include_str!("../../oracle/molecular-thermal-wall-fixtures.txt").lines(){let a:Vec<f64>=line.split_whitespace().map(|x|x.parse().unwrap()).collect();let z=scatter(a[0],WallBath{kt:a[1],accommodation:a[3]},a[2]as usize,[a[4],a[5],a[6]],[a[7],a[8],a[9],a[10]]).unwrap();assert_eq!(usize::from(z.diffuse),a[11]as usize);for i in 0..3{let y=a[12+i];let x=z.outgoing[i];assert!(if y==0.{x==0.}else{(x-y).abs()<=2e-13*y.abs()},"{line}");}for(x,y)in [z.heat_in,z.momentum[0],z.momentum[1],z.momentum[2],z.normal_impulse].into_iter().zip(&a[15..]){assert!((x-y).abs()<=2e-13*y.abs().max(1.),"{line}");}}}
 #[test]fn equilibrium_ensemble(){let n=100000;let(m,kt)=(2.,3.);let r=reference(m,kt).unwrap();let mut seed=8123;let(mut mean,mut n2,mut t2,mut e,mut q,mut q2,mut ac)=(0.,0.,0.,0.,0.,0.,0usize);for _ in 0..n{let(u,s)=uniforms(seed).unwrap();seed=s;let v=outgoing_velocity(m,kt,1,[u[1],u[2],u[3]]).unwrap();let(u,s)=uniforms(seed).unwrap();seed=s;let z=scatter(m,WallBath{kt,accommodation:0.75},0,v,u).unwrap();ac+=usize::from(z.diffuse);let w=z.outgoing;mean+=w[0];n2+=w[0]*w[0];t2+=(w[1]*w[1]+w[2]*w[2])/2.;e+=m*w.iter().map(|x|x*x).sum::<f64>()/2.;q+=z.heat_in;q2+=z.heat_in*z.heat_in}let nf=n as f64;let qmean=q/nf;let se=((q2-q*q/nf)/(nf-1.)/nf).sqrt();assert!(qmean.abs()<=5.*se);assert!((mean/nf-r.mean_normal_speed).abs()<0.025);assert!((n2/nf-r.normal_second_moment).abs()<0.05);assert!((t2/nf-r.tangential_second_moment).abs()<0.04);assert!((e/nf-r.mean_outgoing_energy).abs()<0.1);assert!((ac as f64/nf-0.75).abs()<0.007);println!("thermal supplied ensemble N={n} Q={qmean} SE={se} Emean={} vnormal={} accommodation={}",e/nf,mean/nf,ac as f64/nf);}
}
