//! Virtual bounded seeded 3D gas preparation, not a many-body equilibrium sampler.
use crate::molecular_hard_spheres::{Sphere,State,Partition,PartitionState,EffusionState,validate,validate_partition,validate_effusion,sum,prod,mul,diff,sign,V};
use crate::molecular_thermal_wall::uniforms;
type Checked<T>=Result<T,&'static str>;
#[derive(Clone,Debug,PartialEq)]pub enum PreparationMode{Closed,Partition(Partition),Effusion([f64;4])}
#[derive(Clone,Debug,PartialEq)]pub enum PreparedState{Closed(State),Partition(PartitionState),Effusion(EffusionState)}
impl PreparedState{pub fn gas(&self)->&State{match self{Self::Closed(s)=>s,Self::Partition(s)=>&s.gas,Self::Effusion(s)=>&s.gas}}}
#[derive(Clone,Copy,Debug)]pub struct PreparationGroup{pub count:usize,pub species:u8,pub m:f64,pub r:f64,pub kt:f64,pub side:i8}
#[derive(Clone,Debug,PartialEq)]pub struct Moments{pub mass:f64,pub momentum:V,pub center_velocity:V,pub energy:f64}
#[derive(Clone,Debug,PartialEq)]pub struct PreparedGas{
 pub state:PreparedState,pub initial_seed:u32,pub next_seed:u32,pub draw_blocks:usize,pub placement_attempts:usize,pub attempts_per_particle:usize,pub placement_margin:f64,pub remove_com:bool,pub removed_center_velocity:V,pub before:Moments,pub after:Moments,pub drift_energy:f64,pub raw_com_energy_residual:f64,
}
struct WorkSphere{p:Sphere,side:i8,lo:V,hi:V,sigma:f64}
fn bound(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn make_state(size:V,particles:Vec<Sphere>,mode:&PreparationMode,sides:Vec<i8>)->Checked<PreparedState>{
 let gas=State{size,t:0.,particles};
 match mode{PreparationMode::Closed=>{validate(&gas)?;Ok(PreparedState::Closed(gas))},
 PreparationMode::Partition(q)=>{let state=PartitionState{gas,partition:q.clone(),sides};validate_partition(&state)?;Ok(PreparedState::Partition(state))},
 PreparationMode::Effusion(a)=>{let state=EffusionState{gas,aperture:*a};validate_effusion(&state)?;Ok(PreparedState::Effusion(state))}}
}
fn close(a:&Sphere,b:&Sphere,margin:f64)->bool{let mut z=vec![];for k in 0..3{let d=diff(a.x[k],b.x[k]);z=sum(&z,&mul(&d,&d))}let r=sum(&[a.r],&[b.r,margin]);sign(&sum(&z,&mul(&r,&r).into_iter().map(|x|-x).collect::<Vec<_>>()))<=0.}
fn moments(ps:&[WorkSphere])->Moments{
 let mut mass_=vec![];let mut mom:[Vec<f64>;3]=std::array::from_fn(|_|vec![]);let mut energy_=vec![];
 for p in ps.iter().map(|w|&w.p){mass_=sum(&mass_,&[p.m]);for k in 0..3{mom[k]=sum(&mom[k],&prod(p.m,p.v[k]));energy_=sum(&energy_,&mul(&prod(p.v[k],p.v[k]),&[p.m*0.5]))}}
 let mass=mass_.iter().sum::<f64>();let momentum=mom.map(|x|x.iter().sum());let center_velocity=if mass==0.{[0.;3]}else if ps.len()==1{ps[0].p.v}else{momentum.map(|x|x/mass)};
 Moments{mass,momentum,center_velocity,energy:energy_.iter().sum()}
}
fn maxwell(u:[f64;4],sigma:f64)->V{if sigma==0.{return [0.;3]}let a=sigma*(-2.*u[0].ln()).sqrt();let b=sigma*(-2.*u[2].ln()).sqrt();let t=2.*std::f64::consts::PI*u[1];let w=2.*std::f64::consts::PI*u[3];[a*t.cos(),a*t.sin(),b*w.cos()]}
pub fn prepare_hard_sphere_gas_3d(size:V,groups:&[PreparationGroup],seed:u32,attempts_per_particle:usize,remove_com:bool,mode:PreparationMode)->Checked<PreparedGas>{
 if !size.into_iter().all(|x|bound(x,0.01,100.))||groups.is_empty()||groups.len()>256||seed==0||!(1..=256).contains(&attempts_per_particle){return Err("Invalid bounded 3D preparation")}
 make_state(size,vec![],&mode,vec![])?;
 let margin=512.*f64::EPSILON*size.into_iter().fold(0.,f64::max);let mut ps=Vec::<WorkSphere>::new();let mut types=[None;256];let mut volumes=[0.;3];
 for g in groups{if g.count>128||!bound(g.m,1e-4,1e4)||!bound(g.r,1e-5,50.)||!(g.kt==0.||bound(g.kt,1e-12,1e6))||!(if matches!(mode,PreparationMode::Partition(_)){[-1,1].contains(&g.side)}else{g.side==0}){return Err("Invalid species preparation")}
 if g.count==0{continue}
 if let Some((m,r))=types[g.species as usize]{if m!=g.m||r!=g.r{return Err("Species mass/radius mismatch")}}types[g.species as usize]=Some((g.m,g.r));
 if ps.len()+g.count>128{return Err("Too many spheres")}
 let side=g.side;let mut lo=[0.;3];let mut hi=size;
 if let PreparationMode::Partition(q)=&mode{if side==1{lo[0]=q.x}if side==-1{hi[0]=q.x}}
 let width:V=std::array::from_fn(|i|hi[i]-lo[i]);if width.iter().any(|&d|d<=2.*(g.r+margin)){return Err("No resolved accessible center interval")}
 let sigma=g.kt.sqrt()/g.m.sqrt();if sigma>1000.{return Err("Unsupported Maxwell speed scale")}
 let solid=g.count as f64*(4.*std::f64::consts::PI/3.)*g.r.powi(3);volumes[(side+1)as usize]+=solid;if volumes[(side+1)as usize]>width.iter().product::<f64>()*(1.+512.*f64::EPSILON){return Err("Sphere volume exceeds chamber capacity")}
 for _ in 0..g.count{ps.push(WorkSphere{p:Sphere{id:ps.len()as u64,species:g.species,m:g.m,r:g.r,x:[0.;3],v:[0.;3],flight_length:0.,flight_time:0.,flight_known:false},side,lo,hi,sigma})}
 }
 let (mut rng,mut draw_blocks,mut placement_attempts)=(seed,0,0);
 let mut draw=||->Checked<[f64;4]>{let(u,s)=uniforms(rng)?;rng=s;draw_blocks+=1;Ok(u)};
 let mut order:Vec<_>=(0..ps.len()).collect();order.sort_by(|&i,&j|ps[j].p.r.total_cmp(&ps[i].p.r).then(i.cmp(&j)));
 let mut placed=Vec::<usize>::new();
 for i in order{let mut found=false;for _ in 0..attempts_per_particle{let u=draw()?;placement_attempts+=1;let p=&mut ps[i];p.p.x=std::array::from_fn(|k|{let low=p.lo[k]+p.p.r+margin;let high=p.hi[k]-p.p.r-margin;low+(high-low)*u[k]});
 if placed.iter().all(|&j|ps[i].side!=ps[j].side||!close(&ps[i].p,&ps[j].p,margin)){placed.push(i);found=true;break}}
 if !found{return Err("Bounded placement attempts exhausted; no partial state")}}
 for p in &mut ps{p.p.v=maxwell(draw()?,p.sigma)}
 let before=moments(&ps);let removed=if remove_com{before.center_velocity}else{[0.;3]};
 if remove_com{for p in &mut ps{p.p.v=std::array::from_fn(|i|p.p.v[i]-removed[i])}}
 let after=moments(&ps);let sides=ps.iter().map(|p|p.side).collect();let state=make_state(size,ps.into_iter().map(|p|p.p).collect(),&mode,sides)?;
 let drift_energy=0.5*before.mass*removed.iter().map(|x|x*x).sum::<f64>();let raw_com_energy_residual=before.energy-after.energy-drift_energy;
 Ok(PreparedGas{state,initial_seed:seed,next_seed:rng,draw_blocks,placement_attempts,attempts_per_particle,placement_margin:margin,remove_com,removed_center_velocity:removed,before,after,drift_energy,raw_com_energy_residual})
}
#[cfg(test)]mod tests{
 use super::*;use crate::molecular_hard_spheres::{advance,advance_partition,advance_effusion,Status};
 fn groups()->[PreparationGroup;2]{[PreparationGroup{count:12,species:0,m:1.,r:0.1,kt:1.,side:0},PreparationGroup{count:6,species:1,m:4.,r:0.2,kt:2.,side:0}]}
 #[test]fn seeded_modes(){let box_=[8.,9.,10.];let a=prepare_hard_sphere_gas_3d(box_,&groups(),74523,128,false,PreparationMode::Closed).unwrap();assert_eq!(a,prepare_hard_sphere_gas_3d(box_,&groups(),74523,128,false,PreparationMode::Closed).unwrap());assert_eq!(a.draw_blocks,a.placement_attempts+18);assert_eq!(advance(a.state.gas(),0.001,10000).unwrap().status,Status::Complete);
 let mut g=groups();g[0].side=-1;g[1].side=1;let s=prepare_hard_sphere_gas_3d(box_,&g,74523,128,false,PreparationMode::Partition(Partition{x:4.,min:2.,max:6.,m:10.,v:0.})).unwrap();if let PreparedState::Partition(p)=s.state{assert_eq!(advance_partition(&p,0.001,10000).unwrap().advance.status,Status::Complete)}else{panic!()}
 let s=prepare_hard_sphere_gas_3d(box_,&groups(),74523,128,false,PreparationMode::Effusion([2.,4.,2.,4.])).unwrap();if let PreparedState::Effusion(p)=s.state{assert_eq!(advance_effusion(&p,0.001,10000).unwrap().advance.status,Status::Complete)}else{panic!()}}
 #[test]fn center_and_refusal(){let c=prepare_hard_sphere_gas_3d([8.,9.,10.],&groups(),74523,128,true,PreparationMode::Closed).unwrap();assert!(c.after.momentum.iter().all(|v|v.abs()<1e-12));assert!(c.raw_com_energy_residual.abs()<1e-12);
 let one=PreparationGroup{count:1,..groups()[0]};let a=prepare_hard_sphere_gas_3d([8.,9.,10.],&[one],74523,128,true,PreparationMode::Closed).unwrap();assert_eq!(a.state.gas().particles[0].v,[0.;3]);
 let crowded=PreparationGroup{count:128,r:0.4,..one};assert!(prepare_hard_sphere_gas_3d([1.;3],&[crowded],1,1,false,PreparationMode::Closed).is_err());}
}
#[cfg(test)]mod independent{
 use super::*;
 fn parse(s:&str)->Vec<f64>{if s.is_empty(){vec![]}else{s.split(',').map(|x|x.parse().unwrap()).collect()}}
 #[test]fn exact_placement_maxwell(){for row in include_str!("../../oracle/molecular-3d-preparation-fixtures.txt").lines(){let f:Vec<_>=row.split('|').collect();let b=parse(f[0]);let size=[b[0],b[1],b[2]];let c=parse(f[1]);let groups:Vec<_>=f[2].split(';').map(|g|{let a=parse(g);PreparationGroup{count:a[0]as usize,m:a[1],r:a[2],kt:a[3],species:a[4]as u8,side:a[5]as i8}}).collect();
 let mode=match c[2]as usize{1=>PreparationMode::Partition(Partition{x:size[0]*0.5,min:size[0]*0.25,max:size[0]*0.75,m:10.,v:0.}),2=>PreparationMode::Effusion([size[1]*0.25,size[1]*0.75,size[2]*0.25,size[2]*0.75]),_=>PreparationMode::Closed};
 let got=prepare_hard_sphere_gas_3d(size,&groups,c[0]as u32,c[1]as usize,c[3]!=0.,mode);
 if f[3]=="R"{assert!(got.is_err());continue}let a=got.unwrap();let out=parse(f[3]);assert_eq!(a.next_seed,out[0]as u32);assert_eq!(a.placement_attempts,out[1]as usize);assert_eq!(a.draw_blocks,out[2]as usize);
 assert_eq!(a.state.gas().particles.iter().flat_map(|p|p.x).collect::<Vec<_>>(),parse(f[4]));
 let scale=groups.iter().map(|g|(g.kt/g.m).sqrt()).fold(1e-8,f64::max);
 for(x,y)in a.state.gas().particles.iter().flat_map(|p|p.v).zip(parse(f[5])){assert!((x-y).abs()<=2e-12*scale);}
 let z=[a.before.center_velocity[0],a.before.center_velocity[1],a.before.center_velocity[2],a.after.center_velocity[0],a.after.center_velocity[1],a.after.center_velocity[2],a.before.energy,a.after.energy,a.drift_energy];for(i,(x,y))in z.into_iter().zip(parse(f[6])).enumerate(){assert!((x-y).abs()<=2e-12*(if i<6{scale}else{y.abs()}).max(1e-8));}
 }}
 #[test]fn seeded_moments(){let mut seed=1234567u32;let(mut mean,mut cov)=([0.;3],[[0.;3];3]);for _ in 0..1024{seed=seed.wrapping_mul(1664525).wrapping_add(1013904223);if seed==0{seed=1}let g=PreparationGroup{count:1,species:0,m:1.,r:0.05,kt:1.,side:0};let a=prepare_hard_sphere_gas_3d([2.;3],&[g],seed,128,false,PreparationMode::Closed).unwrap();let b=prepare_hard_sphere_gas_3d([2.;3],&[PreparationGroup{m:4.,..g}],seed,128,false,PreparationMode::Closed).unwrap();let va=a.state.gas().particles[0].v;let vb=b.state.gas().particles[0].v;for j in 0..3{assert!((vb[j]-va[j]/2.).abs()<1e-12);mean[j]+=va[j]/1024.;for k in 0..3{cov[j][k]+=va[j]*va[k]/1024.;}}}for i in 0..3{assert!(mean[i].abs()<0.1);for j in 0..3{assert!((cov[i][j]-if i==j{1.}else{0.}).abs()<0.14)}}}
}
#[cfg(test)]mod inactive{
 use super::*;
 #[test]fn zero_count_does_not_constrain_active_species(){let inactive=PreparationGroup{count:0,species:0,m:4.,r:50.,kt:0.,side:0};let active=PreparationGroup{count:1,species:0,m:1.,r:0.01,kt:0.,side:0};let a=prepare_hard_sphere_gas_3d([0.1;3],&[inactive,active],1,128,false,PreparationMode::Closed).unwrap();let b=prepare_hard_sphere_gas_3d([0.1;3],&[active],1,128,false,PreparationMode::Closed).unwrap();assert_eq!(a,b);assert_eq!(a.draw_blocks,2);assert_eq!(a.state.gas().particles[0].v,[0.;3]);let empty=prepare_hard_sphere_gas_3d([0.1;3],&[inactive],1,128,true,PreparationMode::Closed).unwrap();assert_eq!(empty.next_seed,1);assert_eq!(empty.draw_blocks,0);assert_eq!(empty.after.mass,0.);}
}
