//! Normalized synthetic paid angular cycle, not a physical apparatus model.
use crate::virtual_drinking_bird::{BirdConfig,BirdState,Phase,Ledger,virtual_bird_initial,virtual_bird_step,virtual_bird_reversible_drive};
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn resolved_state(x:f64)->bool{x==0.||x.abs()>=1e-80}
fn resolved_increment(x:f64)->bool{x==0.||x.abs()>=1e-100}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c)=(0_f64,0_f64);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn two_sum(a:f64,b:f64)->[f64;2]{let s=a+b;let z=s-a;[s,(a-(s-z))+(b-z)]}
fn two_product(a:f64,b:f64)->[f64;2]{let p=a*b;[p,a.mul_add(b,-p)]}
fn coeff(g:f64,s:f64,f:f64)->f64{let[p,e]=two_product(s,f);sum([g,-p,-e])}
fn shifted_sin(a:f64,b:f64)->f64{let[h,l]=two_sum(a,b);h.sin()*l.cos()+h.cos()*l.sin()}
fn sinc(x:f64)->f64{if x.abs()<0.001{let q=x*x;1.-q/6.+q*q/120.}else{x.sin()/x}}
fn potential(g:f64,s:f64,f:f64,a:f64)->f64{2.*g*(a/2.).sin().powi(2)+2.*s*f*(a/2.).cos().powi(2)}
fn torque(a:f64,theta:f64)->f64{if a==0.||theta==0.{0.}else{-a*theta.sin()}}
fn gradient(a:f64,theta:f64,d:f64)->f64{a*shifted_sin(theta,d/2.)*sinc(d/2.)}
#[derive(Clone,Copy,Debug)]pub struct AngularConfig{pub thermal:BirdConfig,pub gravity:f64,pub shift:f64,pub inertia:f64,pub mechanical_damping:f64,pub load_damping:f64,pub tip_angle:f64,pub reset_angle:f64}
impl Default for AngularConfig{fn default()->Self{Self{thermal:BirdConfig::default(),gravity:0.025,shift:0.08,inertia:0.1,mechanical_damping:0.025,load_damping:0.01,tip_angle:1.1,reset_angle:0.2}}}
fn domain(c:AngularConfig,a:f64,w:f64,f:f64,dt:f64)->Checked<()>{
 if !(bounded(c.gravity,0.001,10.)&&bounded(c.shift,0.001,20.)&&bounded(c.inertia,0.05,10.)&&bounded(c.mechanical_damping,0.,10.)&&bounded(c.load_damping,0.,10.)&&bounded(a,-std::f64::consts::PI,std::f64::consts::PI)&&bounded(w,-20.,20.)&&bounded(f,0.,1.)&&bounded(dt,0.,0.02)&&(dt==0.||dt>=1e-8)&&[a,w,f,c.mechanical_damping,c.load_damping].into_iter().all(resolved_state)){return Err("Invalid normalized angular domain or under-resolved nonzero state")}Ok(())
}
#[derive(Clone,Copy,Debug)]pub struct AngularMechanics{pub angle:f64,pub angular_velocity:f64,pub displacement:f64,pub torque:f64,pub potential:f64,pub kinetic:f64,pub energy:f64,pub delta_kinetic:f64,pub delta_potential:f64,pub damping_out:f64,pub work_out:f64,pub energy_residual:f64,pub kinematic_residual:f64,pub iterations:usize}
pub fn virtual_bird_angular_mechanics(c:AngularConfig,a:f64,w:f64,f:f64,dt:f64)->Checked<AngularMechanics>{
 domain(c,a,w,f,dt)?;let(g,s,i)=(c.gravity,c.shift,c.inertia);let damp=c.mechanical_damping;let load=c.load_damping;
 let amp=coeff(g,s,f);let damping=damp+load;let energy0=potential(g,s,f,a)+0.5*i*w*w;
 if dt==0.{return Ok(AngularMechanics{angle:a,angular_velocity:w,displacement:0.,torque:torque(amp,a),potential:potential(g,s,f,a),kinetic:0.5*i*w*w,energy:energy0,delta_kinetic:0.,delta_potential:0.,damping_out:0.,work_out:0.,energy_residual:0.,kinematic_residual:0.,iterations:0})}
 let den=1.+damping*dt/(2.*i);let factor=dt*dt/(2.*i);if factor*amp.abs()/2./den>=0.25{return Err("Angular step outside contraction domain")}
 let map=|d|(dt*w-factor*gradient(amp,a,d))/den;let mut d=dt*w/den;let mut iterations=0;
 while iterations<48{let next=map(d);if next==d{break}d=next;iterations+=1}
 let target=map(d);if(d-target).abs()>128.*f64::EPSILON*(d.abs()+target.abs()+(dt*w).abs()+(factor*gradient(amp,a,d)).abs()){return Err("Angular implicit step unresolved")}
 let end=a+d;let stored=end-a;if !bounded(end,-std::f64::consts::PI,std::f64::consts::PI)||!resolved_state(end)||!resolved_increment(d)||(d!=0.&&(stored-d).abs()>1e-7*d.abs()){return Err("Angular displacement unresolved or outside domain")}
 let mid=stored/dt;let grad=gradient(amp,a,stored);let kick=-dt*(grad+damping*mid)/i;let omega=w+kick;let actual_kick=omega-w;
 if !bounded(omega,-20.,20.)||!resolved_state(omega)||!resolved_increment(kick)||(kick!=0.&&(actual_kick-kick).abs()>1e-7*kick.abs()){return Err("Angular impulse unresolved or outside domain")}
 let kinematic_residual=stored-dt*(w+omega)/2.;if kinematic_residual.abs()>1e-7*(stored.abs()+(dt*(w+omega)/2.).abs()){return Err("Angular midpoint residual unresolved")}
 let delta_kinetic=0.5*i*actual_kick*(omega+w);let delta_potential=2.*amp*shifted_sin(a,stored/2.)*(stored/2.).sin();let damping_out=damp*dt*mid*mid;let work_out=load*dt*mid*mid;
 let energy_residual=sum([delta_kinetic,delta_potential,damping_out,work_out]);if energy_residual.abs()>2e-7*(delta_kinetic.abs()+delta_potential.abs()+damping_out+work_out){return Err("Angular energy ledger unresolved")}
 Ok(AngularMechanics{angle:end,angular_velocity:omega,displacement:stored,torque:torque(amp,end),potential:potential(g,s,f,end),kinetic:0.5*i*omega*omega,energy:potential(g,s,f,end)+0.5*i*omega*omega,delta_kinetic,delta_potential,damping_out,work_out,energy_residual,kinematic_residual,iterations})
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum AngularPhase{Upright,Returning}
#[derive(Clone,Copy,Debug,PartialEq)]pub struct AngularState{pub head:f64,pub body:f64,pub wet:f64,pub time:f64,pub angle:f64,pub angular_velocity:f64,pub fluid_fraction:f64,pub phase:AngularPhase}
fn settings(c:AngularConfig)->Checked<()>{virtual_bird_initial(c.thermal,c.thermal.ambient,c.thermal.ambient,10.)?;domain(c,0.,0.,0.,0.)?;if !bounded(c.tip_angle,0.6,1.6)||!bounded(c.reset_angle,0.05,0.4){return Err("Invalid angular event thresholds")}Ok(())}
fn state_check(c:AngularConfig,s:AngularState)->Checked<()>{if !(bounded(s.head,0.25,4.)&&bounded(s.body,0.25,4.)&&bounded(s.wet,0.,100.)&&bounded(s.time,0.,1e6)&&((s.phase==AngularPhase::Upright&&s.angle.abs()<c.tip_angle)||(s.phase==AngularPhase::Returning&&s.fluid_fraction==0.&&s.angle.abs()>c.reset_angle))){return Err("Invalid angular bird state")}domain(c,s.angle,s.angular_velocity,s.fluid_fraction,0.)}
pub fn virtual_bird_angular_initial(c:AngularConfig,head:f64,body:f64,wet:f64,angle:f64,angular_velocity:f64,fluid_fraction:f64,phase:AngularPhase)->Checked<AngularState>{settings(c)?;let s=AngularState{head,body,wet,time:0.,angle,angular_velocity,fluid_fraction,phase};state_check(c,s)?;Ok(s)}
#[derive(Clone,Copy,Debug)]struct Drive{work:f64,paid:f64,entropy_transfer:f64,entropy_residual:f64,status:&'static str,time:f64}
fn no_drive(status:&'static str)->Drive{Drive{work:0.,paid:0.,entropy_transfer:0.,entropy_residual:0.,status,time:0.}}
fn pay_drive(c:AngularConfig,s:&mut AngularState,dt:f64)->Checked<Drive>{
 let price=2.*c.shift*(s.angle/2.).cos().powi(2);let capacity=price*(1.-s.fluid_fraction);
 if s.phase!=AngularPhase::Upright||capacity==0.||dt==0.{return Ok(no_drive(if s.phase==AngularPhase::Returning{"returning"}else{"no-capacity-or-time"}))}
 let mut time=dt;let t=c.thermal;let mut r=virtual_bird_reversible_drive(s.head,s.body,t.head_capacity,t.body_capacity,t.drive_rate,t.pressure_sensitivity,time)?;
 for _ in 0..15{if r.work_stored<=capacity{break}time*=0.9*capacity/r.work_stored;r=virtual_bird_reversible_drive(s.head,s.body,t.head_capacity,t.body_capacity,t.drive_rate,t.pressure_sensitivity,time)?;}
 if r.work_stored<=0.||r.work_stored>capacity{return Ok(no_drive(if r.work_stored<=0.{r.status}else{"capacity-unresolved"}))}
 let f=s.fluid_fraction+r.work_stored/price;let paid=price*(f-s.fluid_fraction);if !(f<=1.&&paid>0.&&(paid-r.work_stored).abs()<=1e-7*r.work_stored){return Ok(no_drive("under-resolved-redistribution"))}
 s.head=r.head;s.body=r.body;s.fluid_fraction=f;Ok(Drive{work:r.work_stored,paid,entropy_transfer:r.entropy_transfer,entropy_residual:r.entropy_residual,status:"resolved-paid-drive",time})
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum AngularEventKind{Tip,Reset}
#[derive(Clone,Copy,Debug)]pub struct AngularEvent{pub kind:AngularEventKind,pub time:f64,pub bracket:[f64;2],pub released:f64,pub angle:f64,pub angular_velocity:f64}
#[derive(Clone,Copy,Debug,Default)]pub struct AngularLedger{pub base:Ledger,pub redistribution_energy_change:f64,pub angular_damping_out:f64,pub tip_dissipation_out:f64}
#[derive(Clone,Debug)]pub struct AngularStep{pub state:AngularState,pub events:Vec<AngularEvent>,pub mechanically_stationary:bool,pub drive_status:&'static str,pub drive_time:f64,pub mechanics:AngularMechanics,pub torque:f64,pub potential:f64,pub kinetic:f64,pub ledger:AngularLedger}
pub fn virtual_bird_angular_step(c:AngularConfig,start:AngularState,dt:f64)->Checked<AngularStep>{
 settings(c)?;state_check(c,start)?;if !bounded(dt,0.,0.02)||(dt!=0.&&dt<1e-8){return Err("Invalid angular cycle step")}
 let mut tc=c.thermal;tc.drive_rate=0.;let thermal=virtual_bird_step(tc,BirdState{head:start.head,body:start.body,wet:start.wet,time:start.time,lift:0.,phase:Phase::Upright,dwell_remaining:0.},dt)?;
 let mut s=AngularState{head:thermal.state.head,body:thermal.state.body,wet:thermal.state.wet,time:thermal.state.time,..start};let drive=pay_drive(c,&mut s,dt)?;
 let mechanics=virtual_bird_angular_mechanics(c,s.angle,s.angular_velocity,s.fluid_fraction,dt)?;s.angle=mechanics.angle;s.angular_velocity=mechanics.angular_velocity;let mut release=0.;let mut events=vec![];
 if dt>0.&&s.phase==AngularPhase::Upright&&s.angle.abs()>=c.tip_angle{release=2.*c.shift*s.fluid_fraction*(s.angle/2.).cos().powi(2);s.fluid_fraction=0.;s.phase=AngularPhase::Returning;events.push(AngularEvent{kind:AngularEventKind::Tip,time:s.time,bracket:[start.time,s.time],released:release,angle:s.angle,angular_velocity:s.angular_velocity});}
 else if dt>0.&&s.phase==AngularPhase::Returning&&(s.angle.abs()<=c.reset_angle||start.angle*s.angle<=0.){if s.angle.abs()>=c.tip_angle{return Err("Reset crossing overshoot; refine step")}s.phase=AngularPhase::Upright;events.push(AngularEvent{kind:AngularEventKind::Reset,time:s.time,bracket:[start.time,s.time],released:0.,angle:s.angle,angular_velocity:s.angular_velocity});}
 state_check(c,s)?;
 let mut l=thermal.ledger;let t=c.thermal;let delta_thermal=t.head_capacity*(s.head-start.head)+t.body_capacity*(s.body-start.body);
 let delta_mechanical=sum([drive.paid,mechanics.delta_kinetic,mechanics.delta_potential,-release]);let delta_energy=sum([delta_thermal,delta_mechanical]);
 let damping_out=mechanics.damping_out+release;let work_out=mechanics.work_out;let expected=sum([l.ambient_heat_head,l.ambient_heat_body,-l.evaporation_out,-damping_out,-work_out]);let energy_residual=delta_energy-expected;
 let scale=1_f64.max(t.head_capacity*start.head).max(t.body_capacity*start.body).max(potential(c.gravity,c.shift,start.fluid_fraction,start.angle)).max(0.5*c.inertia*start.angular_velocity.powi(2)).max(expected.abs());
 if energy_residual.abs()>1e-10*scale+mechanics.energy_residual.abs()+(drive.work-drive.paid).abs(){return Err("Angular cycle energy ledger unresolved")}
 l.stored_drive_work=drive.work;l.entropy_transfer=drive.entropy_transfer;l.entropy_residual=drive.entropy_residual;l.damping_out=damping_out;l.work_out=work_out;l.damping_entropy_production=damping_out/t.ambient;l.partial_entropy_production=l.sensible_entropy_production+l.damping_entropy_production;l.delta_thermal=delta_thermal;l.delta_mechanical=delta_mechanical;l.delta_energy=delta_energy;l.energy_residual=energy_residual;
 Ok(AngularStep{state:s,events,mechanically_stationary:s.angular_velocity==0.&&mechanics.displacement==0.,drive_status:drive.status,drive_time:drive.time,mechanics,torque:torque(coeff(c.gravity,c.shift,s.fluid_fraction),s.angle),potential:potential(c.gravity,c.shift,s.fluid_fraction,s.angle),kinetic:mechanics.kinetic,ledger:AngularLedger{base:l,redistribution_energy_change:drive.paid,angular_damping_out:mechanics.damping_out,tip_dissipation_out:release}})
}
#[derive(Clone,Copy,Debug)]pub struct TipInterval{pub elapsed:f64,pub bracket:[f64;2]}
#[derive(Clone,Debug)]pub struct AngularTrace{pub summed_step_energy_residual:f64,pub raw_endpoint_energy_change:f64,pub raw_endpoint_energy_residual:f64,pub frames:Vec<AngularState>,pub events:Vec<AngularEvent>,pub totals:AngularLedger,pub tip_intervals:Vec<TipInterval>,pub final_state:AngularState,pub status:&'static str}
pub fn virtual_bird_angular_trace(c:AngularConfig,initial:AngularState,step:f64,steps:usize)->Checked<AngularTrace>{
 settings(c)?;state_check(c,initial)?;if !bounded(step,1e-8,0.02)||steps>4096{return Err("Invalid angular trace budget")}
 let mut s=initial;let(mut frames,mut events,mut ledgers)=(vec![s],vec![],vec![]);for _ in 0..steps{let z=virtual_bird_angular_step(c,s,step)?;s=z.state;frames.push(s);events.extend(z.events);ledgers.push(z.ledger)}
 let mut base=Ledger::default();
 macro_rules! add {($($field:ident),*)=>{$(base.$field=sum(ledgers.iter().map(|l|l.base.$field));)*}}
 add!(ambient_heat_head,ambient_heat_body,ambient_head_scale,ambient_body_scale,evaporation_out,evaporated,stored_drive_work,entropy_transfer,entropy_residual,damping_out,work_out,sensible_entropy_production,damping_entropy_production,partial_entropy_production,delta_thermal,delta_mechanical,delta_energy,energy_residual);
 base.ambient_head_unresolved=ledgers.iter().any(|l|l.base.ambient_head_unresolved)||base.ambient_head_scale>0.&&base.ambient_heat_head.abs()<=1e-9*base.ambient_head_scale;base.ambient_body_unresolved=ledgers.iter().any(|l|l.base.ambient_body_unresolved)||base.ambient_body_scale>0.&&base.ambient_heat_body.abs()<=1e-9*base.ambient_body_scale;
 base.authoritative_ambient_heat_head=(!base.ambient_head_unresolved).then_some(base.ambient_heat_head);base.authoritative_ambient_heat_body=(!base.ambient_body_unresolved).then_some(base.ambient_heat_body);base.inventory_under_resolved=ledgers.iter().any(|l|l.base.inventory_under_resolved);base.inventory_residual=initial.wet-s.wet-base.evaporated;
 let summed_step_energy_residual=base.energy_residual;let external=sum([base.ambient_heat_head,base.ambient_heat_body,-base.evaporation_out,-base.damping_out,-base.work_out]);base.energy_residual=base.delta_energy-external;
 let raw_endpoint_energy_change=sum([c.thermal.head_capacity*(s.head-initial.head),c.thermal.body_capacity*(s.body-initial.body),0.5*c.inertia*(s.angular_velocity-initial.angular_velocity)*(s.angular_velocity+initial.angular_velocity),potential(c.gravity,c.shift,s.fluid_fraction,s.angle),-potential(c.gravity,c.shift,initial.fluid_fraction,initial.angle)]);let raw_endpoint_energy_residual=raw_endpoint_energy_change-external;
 let totals=AngularLedger{base,redistribution_energy_change:sum(ledgers.iter().map(|l|l.redistribution_energy_change)),angular_damping_out:sum(ledgers.iter().map(|l|l.angular_damping_out)),tip_dissipation_out:sum(ledgers.iter().map(|l|l.tip_dissipation_out))};
 let tips:Vec<_>=events.iter().filter(|e|e.kind==AngularEventKind::Tip).collect();let tip_intervals=tips.windows(2).map(|w|TipInterval{elapsed:w[1].time-w[0].time,bracket:[(w[1].bracket[0]-w[0].bracket[1]).max(0.),w[1].bracket[1]-w[0].bracket[0]]}).collect();let status=if tips.len()>1{"observed-repeated-tips"}else if tips.len()==1{"one-tip"}else{"no-observed-tip"};
 Ok(AngularTrace{summed_step_energy_residual,raw_endpoint_energy_change,raw_endpoint_energy_residual,frames,events,totals,tip_intervals,final_state:s,status})
}
#[cfg(test)]mod tests{
 use super::*;
 fn near(a:f64,b:f64){assert!((a-b).abs()<=1e-11*a.abs().max(b.abs()).max(1.),"{a} != {b}")}
 #[test]fn mechanics(){let c=AngularConfig{mechanical_damping:0.,load_damping:0.,..Default::default()};let z=virtual_bird_angular_mechanics(c,0.5,0.4,0.2,0.02).unwrap();near(z.delta_kinetic+z.delta_potential,0.);let z=virtual_bird_angular_mechanics(c,0.,0.,1.,0.02).unwrap();assert_eq!(z.angle,0.);assert_eq!(z.angular_velocity,0.);}
 #[test]fn events(){let c=AngularConfig{thermal:BirdConfig{relative_humidity:1.,drive_rate:0.,..Default::default()},..Default::default()};let s=virtual_bird_angular_initial(c,1.,1.,0.,1.09,1.,0.7,AngularPhase::Upright).unwrap();let a=virtual_bird_angular_step(c,s,0.02).unwrap();assert_eq!(a.events[0].kind,AngularEventKind::Tip);assert_eq!(a.state.fluid_fraction,0.);assert!(a.ledger.tip_dissipation_out>0.);near(a.ledger.base.energy_residual,0.);
 let s=virtual_bird_angular_initial(c,1.,1.,0.,0.21,-1.,0.,AngularPhase::Returning).unwrap();let b=virtual_bird_angular_step(c,s,0.02).unwrap();assert_eq!(b.events[0].kind,AngularEventKind::Reset);assert_eq!(b.events[0].released,0.);assert_eq!(b.state.angular_velocity,b.mechanics.angular_velocity);near(b.ledger.base.energy_residual,0.);}
 #[test]fn repeated_and_refinement(){let c=AngularConfig::default();let s=virtual_bird_angular_initial(c,1.,1.,10.,0.05,0.,0.,AngularPhase::Upright).unwrap();let z=virtual_bird_angular_trace(c,s,0.02,4096).unwrap();assert!(z.tip_intervals.len()>=2);assert_eq!(z.final_state.wet,0.);near(z.totals.base.energy_residual,0.);near(z.totals.base.inventory_residual,0.);
 let t:Vec<_>=[(0.02,1000),(0.01,2000),(0.005,4000)].into_iter().map(|(dt,n)|virtual_bird_angular_trace(c,s,dt,n).unwrap().events[0].time).collect();assert!((t[1]-t[2]).abs()<(t[0]-t[1]).abs());}
}
#[cfg(test)]mod tiny{
 use super::*;
 #[test]fn nonzero_guard_and_inventory(){let c=AngularConfig::default();for(a,w)in[(f64::from_bits(1),0.),(0.,f64::from_bits(1)),(1e-300,0.),(0.,1e-300)]{assert!(virtual_bird_angular_mechanics(c,a,w,0.,0.02).is_err());}
 let z=virtual_bird_angular_mechanics(c,0.,0.,0.,0.02).unwrap();assert_eq!(z.energy,0.);let a=virtual_bird_angular_mechanics(c,2e-80,2e-80,0.,0.02).unwrap();assert!(a.energy>0.&&a.kinetic>0.);
 let c=AngularConfig{thermal:BirdConfig{evaporation_rate:1e-20,..Default::default()},..c};let s=virtual_bird_angular_initial(c,1.,1.,1.,0.05,0.,0.,AngularPhase::Upright).unwrap();let z=virtual_bird_angular_trace(c,s,0.02,1).unwrap();assert!(z.totals.base.inventory_under_resolved);assert_eq!(z.final_state.wet,1.);}
}
#[cfg(test)]mod independent{
 use super::*;
 fn parse(s:&str)->Vec<f64>{s.split(',').map(|x|x.parse().unwrap()).collect()}
 #[test]fn reference(){let mut accepted=0;for line in include_str!("../../oracle/virtual-bird-angular-mechanics.txt").lines(){let f:Vec<_>=line.split('|').collect();let d=parse(f[0]);let v=parse(f[1]);let c=AngularConfig{gravity:d[0],shift:d[1],inertia:d[2],mechanical_damping:d[3],load_damping:d[4],..Default::default()};
 let z=match virtual_bird_angular_mechanics(c,d[5],d[6],d[7],d[8]){Ok(z)=>z,Err(e)=>{assert!(e.contains("unresolved")||e.contains("domain"));continue}};accepted+=1;
 let got=[z.angle,z.angular_velocity,z.displacement,z.torque,z.potential,z.kinetic,z.delta_kinetic,z.delta_potential,z.damping_out,z.work_out];for(i,(x,y))in got.into_iter().zip(v).enumerate(){assert!((x-y).abs()<=5e-7*x.abs().max(y.abs()).max(1e-300),"{i}: {x} != {y}")}}
 assert!(accepted>=85);
 for line in include_str!("../../oracle/virtual-bird-angular-hybrid.txt").lines(){let f:Vec<_>=line.split('|').collect();let d=parse(f[0]);let v=parse(f[1]);let c=AngularConfig{thermal:BirdConfig{relative_humidity:d[7],..Default::default()},..Default::default()};
 let s=virtual_bird_angular_initial(c,d[0],d[1],d[2],d[3],d[4],d[5],if d[8]==0.{AngularPhase::Upright}else{AngularPhase::Returning}).unwrap();let z=virtual_bird_angular_step(c,s,d[6]).unwrap();let s=z.state;let l=z.ledger;let event=z.events.first().map_or(0.,|e|if e.kind==AngularEventKind::Tip{1.}else{2.});
 let got=[s.head,s.body,s.wet,s.angle,s.angular_velocity,s.fluid_fraction,if s.phase==AngularPhase::Returning{1.}else{0.},event,l.base.ambient_heat_head,l.base.ambient_heat_body,l.base.evaporation_out,l.base.stored_drive_work,l.redistribution_energy_change,l.angular_damping_out,l.base.work_out,l.tip_dissipation_out];for(i,(x,y))in got.into_iter().zip(v).enumerate(){assert!((x-y).abs()<=2e-7*x.abs().max(y.abs()).max(1e-8),"{i}: {x} != {y}")}}}
}
#[cfg(test)]mod ode{
 use super::*;
 #[test]fn continuous_convergence(){for line in include_str!("../../oracle/virtual-bird-angular-ode.txt").lines(){let fields:Vec<_>=line.split('|').collect();let parse=|s:&str|s.split(',').map(|x|x.parse::<f64>().unwrap()).collect::<Vec<_>>();let d=parse(fields[0]);let v=parse(fields[1]);let c=AngularConfig{gravity:d[0],shift:d[1],inertia:d[2],mechanical_damping:d[3],load_damping:d[4],..Default::default()};
 let run=|dt:f64|{let(mut a,mut w,mut loss,mut work)=(d[5],d[6],0.,0.);for _ in 0..(d[8]/dt).round()as usize{let z=virtual_bird_angular_mechanics(c,a,w,d[7],dt).unwrap();a=z.angle;w=z.angular_velocity;loss+=z.damping_out;work+=z.work_out}((a-v[0]).powi(2)+(w-v[1]).powi(2)+(loss-v[2]).powi(2)+(work-v[3]).powi(2)).sqrt()};
 let lo=run(0.02);let hi=run(0.01);assert!(hi<0.3*lo&&hi<1e-5,"{lo}, {hi}");}}
}
