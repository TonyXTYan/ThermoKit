//! Virtual translating plane: actual ballistic split and isolated normal encounter.
use crate::molecular_hard_spheres::{advance_partition,PartitionState,PartitionAdvance,Advance,Status,Checked,V,diff,sum,mul,sign};
use crate::molecular_thermal_wall::uniforms as thermal_uniforms;
fn bound(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn vel(x:f64)->bool{bound(x,-1e4,1e4)&&(x==0.||x.abs()>=1e-100)}
fn mass(x:f64)->bool{bound(x,1e-4,1e4)}
fn val(x:&[f64])->f64{x.iter().sum()}
fn neg(x:&[f64])->Vec<f64>{x.iter().map(|&v|-v).collect()}
fn delta_energy(m:f64,b:f64,a:f64)->Vec<f64>{mul(&mul(&diff(b,a),&sum(&[b],&[a])),&[m/2.])}
fn delta_momentum(m:f64,b:f64,a:f64)->Vec<f64>{mul(&diff(b,a),&[m])}
#[derive(Clone,Copy,Debug)]pub struct DragKick{pub velocity:f64,pub external_momentum:f64,pub dissipated_energy:f64,pub ideal_dissipated_energy:f64}
pub fn partition_drag_kick(velocity:f64,m:f64,exposure:f64)->Checked<DragKick>{
 if !vel(velocity)||!mass(m)||!bound(exposure,0.,80.){return Err("Invalid virtual drag kick")}
 if velocity==0.||exposure==0.{return Ok(DragKick{velocity,external_momentum:0.,dissipated_energy:0.,ideal_dissipated_energy:0.})}
 let d=velocity*(-exposure).exp_m1();let v=velocity*(-exposure).exp();let realised=val(&diff(v,velocity));
 if !vel(v)||v==0.||d==0.||realised==0.||(realised-d).abs()>1e-8*d.abs(){return Err("Unresolved drag velocity update")}
 let external_momentum=val(&delta_momentum(m,v,velocity));let dissipated_energy=-val(&delta_energy(m,v,velocity));let ideal_dissipated_energy=-(m/2.*velocity*velocity)*(-2.*exposure).exp_m1();
 if !(dissipated_energy>0.)||(dissipated_energy-ideal_dissipated_energy).abs()>2e-8*ideal_dissipated_energy{return Err("Unresolved drag energy update")}
 Ok(DragKick{velocity:v,external_momentum,dissipated_energy,ideal_dissipated_energy})
}
#[derive(Clone,Debug)]pub struct DragAdvance{pub result:PartitionAdvance,pub drag_momentum:f64,pub drag_dissipated_energy:f64,pub energy_residual:f64,pub split_panels:usize,pub drag_model:&'static str,pub time_error:f64,pub authoritative_boundary_momentum:Option<[Option<f64>;3]>}
fn kick(s:&mut PartitionState,z:f64,dp:&mut Vec<f64>,diss:&mut Vec<f64>,scale:&mut f64)->Checked<()>{let q=&mut s.partition;let k=partition_drag_kick(q.v,q.m,z)?;*dp=sum(dp,&delta_momentum(q.m,k.velocity,q.v));*scale+=k.external_momentum.abs();*diss=sum(diss,&neg(&delta_energy(q.m,k.velocity,q.v)));q.v=k.velocity;Ok(())}
pub fn advance_drag_partition(initial:&PartitionState,dt:f64,drag:f64,panels:usize,max_events:usize)->Checked<DragAdvance>{
 if !bound(dt,0.,100.)||!bound(drag,0.,1e4)||!(1..=256).contains(&panels)||!(1..=10000).contains(&max_events)||dt>0.&&initial.gas.t+dt<=initial.gas.t{return Err("Invalid split settings")}
 if drag==0.||dt==0.{let result=advance_partition(initial,dt,max_events)?;let energy_residual=result.advance.energy_change;return Ok(DragAdvance{result,drag_momentum:0.,drag_dissipated_energy:0.,energy_residual,split_panels:0,drag_model:"exact-ballistic",time_error:0.,authoritative_boundary_momentum:None})}
 let mut s=advance_partition(initial,0.,max_events)?.state();
 let(mut drag_p,mut diss)=(Vec::new(),Vec::new());let mut wall_p:[Vec<f64>;3]=std::array::from_fn(|_|vec![]);let mut walls:[Vec<f64>;6]=std::array::from_fn(|_|vec![]);let mut side:[Vec<f64>;2]=std::array::from_fn(|_|vec![]);let mut stop:[Vec<f64>;2]=std::array::from_fn(|_|vec![]);
 let(mut events,mut flights)=(Vec::new(),Vec::new());let mut boundary_scale=[0.;3];let mut elapsed=0.;
 for i in 0..panels{
  let target=if i==panels-1{dt}else{dt*(i+1)as f64/panels as f64};let h=target-elapsed;let z=drag*h/2.;
  if !(h>0.&&z>0.&&z<=80.&&s.gas.t+h>s.gas.t){return Err("Unresolved split panel")}
  kick(&mut s,z,&mut drag_p,&mut diss,&mut boundary_scale[0])?;
  if events.len()>=max_events{return Err("Split event budget exhausted")}
  let a=advance_partition(&s,h,max_events-events.len())?;
  if a.advance.status!=Status::Complete||a.advance.remaining!=0.{return Err("Incomplete ballistic panel; split refused atomically")}
  s=a.state();kick(&mut s,z,&mut drag_p,&mut diss,&mut boundary_scale[0])?;elapsed=target;
  s=advance_partition(&s,0.,1)?.state();
  events.extend(a.advance.events);flights.extend(a.advance.flights);
  for j in 0..3{wall_p[j]=sum(&wall_p[j],&[a.advance.boundary_momentum[j]])}
  for j in 0..6{walls[j]=sum(&walls[j],&[a.advance.wall_impulse[j]]);boundary_scale[j/2]+=a.advance.wall_impulse[j]}
  for j in 0..2{side[j]=sum(&side[j],&[a.partition_impulse[j]]);stop[j]=sum(&stop[j],&[a.stop_impulse[j]]);boundary_scale[0]+=a.stop_impulse[j]}
 }
 let time_error=val(&diff(s.gas.t,initial.gas.t+dt));if time_error!=0.{return Err("Unresolved split clock")}
 let mut gas_e=vec![];let mut dp:[Vec<f64>;3]=std::array::from_fn(|_|vec![]);
 for(p,q)in s.gas.particles.iter().zip(&initial.gas.particles){if p.id!=q.id{return Err("Partition identity changed")}for j in 0..3{gas_e=sum(&gas_e,&delta_energy(p.m,p.v[j],q.v[j]));dp[j]=sum(&dp[j],&delta_momentum(p.m,p.v[j],q.v[j]));}}
 let q=&s.partition;let p=&initial.partition;let part_e=delta_energy(q.m,q.v,p.v);let delta_e=sum(&gas_e,&part_e);dp[0]=sum(&dp[0],&delta_momentum(q.m,q.v,p.v));
 wall_p[0]=sum(&wall_p[0],&drag_p);
 let boundary_momentum:V=std::array::from_fn(|j|val(&wall_p[j]));let authoritative_boundary_momentum=Some(std::array::from_fn(|j|if boundary_scale[j]==0.||boundary_momentum[j].abs()>1e-10*boundary_scale[j]{Some(boundary_momentum[j])}else{None}));let momentum_residual=std::array::from_fn(|j|val(&sum(&dp[j],&neg(&wall_p[j]))));
 let wall_impulse:[f64;6]=std::array::from_fn(|j|val(&walls[j]));let partition_impulse:[f64;2]=std::array::from_fn(|j|val(&side[j]));let stop_impulse=std::array::from_fn(|j|val(&stop[j]));let [x,y,z]=s.gas.size;let areas=[y*z,y*z,x*z,x*z,x*y,x*y];
 let wall_pressure=Some(std::array::from_fn(|j|if wall_impulse[j]==0.{0.}else{wall_impulse[j]/areas[j]/dt}));let partition_pressure=Some(partition_impulse.map(|x|if x==0.{0.}else{x/areas[0]/dt}));
 let energy_change=val(&delta_e);let energy_residual=val(&sum(&delta_e,&diss));let advance=Advance{state:s.gas,elapsed:dt,remaining:0.,status:Status::Complete,tie:vec![],events,flights,wall_impulse,wall_pressure,energy_change,momentum_residual,boundary_momentum};
 let result=PartitionAdvance{advance,partition:s.partition,sides:s.sides,partition_impulse,partition_pressure,stop_impulse,gas_energy_change:val(&gas_e),partition_energy_change:val(&part_e)};
 Ok(DragAdvance{result,drag_momentum:val(&drag_p),drag_dissipated_energy:val(&diss),energy_residual,split_panels:panels,drag_model:"symmetric-ballistic-split",time_error,authoritative_boundary_momentum})
}
#[derive(Clone,Debug)]pub struct DragRefinement{pub coarse:DragAdvance,pub fine:DragAdvance,pub position_difference:f64,pub velocity_difference:f64,pub energy_difference:f64,pub event_count_difference:isize}
pub fn partition_drag_refinement(initial:&PartitionState,dt:f64,drag:f64,panels:usize,max_events:usize)->Checked<DragRefinement>{
 if !(1..=128).contains(&panels){return Err("Invalid refinement panels")}
 let coarse=advance_drag_partition(initial,dt,drag,panels,max_events)?;let fine=advance_drag_partition(initial,dt,drag,2*panels,max_events)?;
 if coarse.result.advance.status!=Status::Complete||fine.result.advance.status!=Status::Complete{return Err("Incomplete refinement")}
 Ok(DragRefinement{position_difference:fine.result.partition.x-coarse.result.partition.x,velocity_difference:fine.result.partition.v-coarse.result.partition.v,energy_difference:fine.drag_dissipated_energy-coarse.drag_dissipated_energy,event_count_difference:fine.result.advance.events.len()as isize-coarse.result.advance.events.len()as isize,coarse,fine})
}
#[derive(Clone,Copy,Debug)]pub struct ThermalPartitionSettings{pub m:f64,pub partition_mass:f64,pub velocity:V,pub partition_velocity:f64,pub side:i8,pub kt:f64,pub accommodation:f64}
#[derive(Clone,Copy,Debug)]pub struct ThermalPartitionEncounter{pub velocity:V,pub partition_velocity:f64,pub diffuse:bool,pub incoming_relative:f64,pub outgoing_relative:f64,pub actual_relative:f64,pub reduced_mass:f64,pub sigma:f64,pub gas_impulse:f64,pub partition_impulse:f64,pub momentum_residual:f64,pub stored_energy_change:f64,pub ideal_heat_raw:f64,pub model_energy_residual:f64,pub heat_in:Option<f64>,pub heat_resolved:bool,pub energy_residual:Option<f64>}
pub fn thermal_partition_encounter(s:ThermalPartitionSettings,u:[f64;2])->Checked<ThermalPartitionEncounter>{
 if !mass(s.m)||!mass(s.partition_mass)||!s.velocity.into_iter().all(vel)||!vel(s.partition_velocity)||![-1,1].contains(&s.side)||!bound(s.kt,1e-180,1e6)||!bound(s.accommodation,0.,1.)||!bound(u[0],0.,1.)||u[0]>=1.||!(u[1]>0.&&u[1]<1.){return Err("Invalid thermal partition encounter")}
 let re=diff(s.velocity[0],s.partition_velocity);let incoming_relative=val(&re);let side=s.side as f64;
 if side*sign(&re)>=0.||incoming_relative.abs()<1e-100{return Err("Expected resolved incoming relative velocity")}
 let scale=s.m.max(s.partition_mass);let a=s.m/scale;let b=s.partition_mass/scale;let mu=s.m*(b/(a+b));let sigma=s.kt.sqrt()/mu.sqrt();
 if sigma>1e3{return Err("Unsupported thermal relative speed scale")}
 let diffuse=u[0]<s.accommodation;let outgoing_relative=if diffuse{side*sigma*(-2.*u[1].ln()).sqrt()}else{-incoming_relative};
 if outgoing_relative==0.||outgoing_relative.abs()<1e-100||!outgoing_relative.is_finite(){return Err("Unsupported outgoing relative velocity")}
 let d=outgoing_relative-incoming_relative;let dv=d*b/(a+b);let dq=-d*a/(a+b);let v=s.velocity[0]+dv;let q=s.partition_velocity+dq;
 let vp=val(&diff(v,s.velocity[0]));let qp=val(&diff(q,s.partition_velocity));let actual_relative=val(&diff(v,q));
 if !vel(v)||!vel(q)||dv==0.||dq==0.||vp==0.||qp==0.||(vp-dv).abs()>1e-8*dv.abs()||(qp-dq).abs()>1e-8*dq.abs()||side*actual_relative<=0.||(actual_relative-outgoing_relative).abs()>1e-8*outgoing_relative.abs(){return Err("Unresolved thermal partition transfer")}
 let j=delta_momentum(s.m,v,s.velocity[0]);let jq=delta_momentum(s.partition_mass,q,s.partition_velocity);let momentum_residual=val(&sum(&j,&jq));let actual_e=val(&sum(&delta_energy(s.m,v,s.velocity[0]),&delta_energy(s.partition_mass,q,s.partition_velocity)));
 let ideal_heat_raw=if diffuse{val(&delta_energy(mu,outgoing_relative,incoming_relative))}else{0.};let energy_scale=mu/2.*(outgoing_relative*outgoing_relative+incoming_relative*incoming_relative);
 if (actual_e-ideal_heat_raw).abs()>1e-8*energy_scale{return Err("Unresolved encounter-scale energy conservation")}let heat_resolved=!diffuse||ideal_heat_raw.abs()>1e-10*energy_scale&&(actual_e-ideal_heat_raw).abs()<=1e-8*ideal_heat_raw.abs();let heat_in=if heat_resolved{Some(if diffuse{actual_e}else{0.})}else{None};
 Ok(ThermalPartitionEncounter{velocity:[v,s.velocity[1],s.velocity[2]],partition_velocity:q,diffuse,incoming_relative,outgoing_relative,actual_relative,reduced_mass:mu,sigma,gas_impulse:val(&j),partition_impulse:val(&jq),momentum_residual,stored_energy_change:actual_e,ideal_heat_raw,model_energy_residual:val(&diff(actual_e,ideal_heat_raw)),heat_in,heat_resolved,energy_residual:heat_in.map(|h|val(&diff(actual_e,h)))})
}
pub fn seeded_thermal_partition_encounter(s:ThermalPartitionSettings,seed:u32)->Checked<(ThermalPartitionEncounter,u32)>{let(u,next)=thermal_uniforms(seed)?;Ok((thermal_partition_encounter(s,[u[0],u[1]])?,next))}
