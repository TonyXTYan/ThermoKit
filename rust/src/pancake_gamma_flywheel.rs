//! Virtual normalized Gamma rotor/bulk gas using the fixed parent geometry.
use crate::pancake_gamma::{pancake_gamma_geometry,Geometry};
const C:f64=2.5;const TURN:f64=std::f64::consts::TAU;
type Checked<T>=Result<T,&'static str>;
fn bound(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn add_exp(e:&[f64],mut t:f64)->Vec<f64>{let mut n=Vec::new();for &x in e{let s=t+x;let b=s-t;let r=(t-(s-b))+(x-b);if r!=0.{n.push(r)}t=s}if t!=0.{n.push(t)}n}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let mut e=Vec::new();for x in xs{e=add_exp(&e,x)}e.into_iter().sum()}
fn prod(a:f64,b:f64)->[f64;2]{let p=a*b;let aa=134217729.*a;let bb=134217729.*b;let h=aa-(aa-a);let k=bb-(bb-b);[p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k)]}
#[derive(Default)]struct Acc{e:Vec<f64>,abs:f64}
impl Acc{fn push(&mut self,v:f64,a:f64){self.e=add_exp(&self.e,v);self.abs+=a}fn value(&self)->f64{self.e.iter().sum()}fn resolved(&self)->Option<f64>{let x=self.value();(self.abs==0.||x.abs()>1e-10*self.abs).then_some(x)}}
#[derive(Clone,Copy,Debug)]pub struct FlywheelInitial{pub phase_turns:f64,pub spin:f64,pub temperature:f64}
impl Default for FlywheelInitial{fn default()->Self{Self{phase_turns:0.,spin:1.,temperature:1.}}}
#[derive(Clone,Copy,Debug)]pub struct FlywheelConfig{pub initial:FlywheelInitial,pub lead:f64,pub hot_temperature:f64,pub cold_temperature:f64,pub hot_conductance:f64,pub cold_conductance:f64,pub inertia:f64,pub external_pressure:f64,pub friction:f64,pub load:f64,pub duration:f64,pub steps:usize}
impl Default for FlywheelConfig{fn default()->Self{Self{initial:FlywheelInitial::default(),lead:90.,hot_temperature:1.1,cold_temperature:1.,hot_conductance:0.5,cold_conductance:0.5,inertia:0.05,external_pressure:1.,friction:0.01,load:0.01,duration:4.,steps:128}}}
#[derive(Clone,Copy)]struct Config{c:FlywheelConfig,base:f64,initial:[f64;3]}
fn config(c:FlywheelConfig)->Checked<Config>{
 let s=c.initial;if !bound(s.phase_turns,-1.,1.)||!bound(s.spin,-3.,3.)||s.spin!=0.&&s.spin.abs()<1e-100||!bound(s.temperature,0.5,1.5)||!bound(c.lead,-180.,180.)||!bound(c.hot_temperature,0.75,1.5)||!bound(c.cold_temperature,0.75,c.hot_temperature)||!bound(c.inertia,0.01,1.)||!bound(c.external_pressure,0.5,1.5)||![c.hot_conductance,c.cold_conductance].iter().all(|&x|x==0.||bound(x,1e-12,4.))||![c.friction,c.load].iter().all(|&x|x==0.||bound(x,1e-12,0.1))||!(c.duration==0.||bound(c.duration,1e-6,12.))||!(1..=256).contains(&c.steps){return Err("Invalid normalized virtual flywheel model")}
 let base=pancake_gamma_geometry(Geometry::default(),c.lead,0.)?.total_volume;Ok(Config{c,base,initial:[s.phase_turns,s.spin,s.temperature]})
}
#[derive(Clone,Copy)]struct Frame{angle_degrees:f64,volume:f64,volume_derivative:f64,hot_fraction:f64,cold_fraction:f64}
fn geom(c:Config,q:f64)->Checked<Frame>{
 let raw=q%1.;let f=if raw==0.{0.}else if raw<0.{1.+raw}else{raw};let angle=360.*f;
 let near=raw.abs().min((raw.abs()-0.5).abs()).min(1.-raw.abs());
 if !(near==0.||near>=4096.*f64::EPSILON*1_f64.max(q.abs())){return Err("Nonzero phase below bounded resolution domain")}
 if !(raw==0.||f>0.&&f<1.)||!(angle!=0.&&angle!=180.&&angle!=360.||raw==0.||raw.abs()==0.5){return Err("Phase wrapping unresolved at stored precision")}
 let g=pancake_gamma_geometry(Geometry::default(),c.c.lead,angle)?;
 Ok(Frame{angle_degrees:angle,volume:g.total_volume/c.base,volume_derivative:if raw==0.||raw.abs()==0.5{0.}else{TURN*g.d_total_volume/c.base},hot_fraction:g.hot_contact_fraction,cold_fraction:g.cold_contact_fraction})
}
fn valid(x:[f64;3])->bool{bound(x[0],-64.,64.)&&bound(x[1],-4.,4.)&&(x[1]==0.||x[1].abs()>=1e-100)&&bound(x[2],0.5,1.5)}
#[derive(Clone,Copy)]struct Derivative{dx:[f64;3],rates:[f64;6],g:Frame,pressure:f64,torque:f64}
fn derivative(cfg:Config,x:[f64;3],guard:bool)->Checked<Option<Derivative>>{
 if !valid(x){return Ok(None)}let c=cfg.c;let[q,w,t]=x;let g=geom(cfg,q)?;let v=g.volume;let p=t/v;let dv=g.volume_derivative;
 let h=c.hot_conductance*g.hot_fraction;let k=c.cold_conductance*g.cold_fraction;
 let qh=h*(c.hot_temperature-t);let qc=k*(c.cold_temperature-t);let work=p*dv*w;let d=c.friction*w*w;let l=c.load*w*w;
 let torque=if dv==0.{0.}else{sum([t].into_iter().chain(prod(-c.external_pressure,v)))/v*dv};
 let accel=sum([torque].into_iter().chain(prod(-c.friction,w)).chain(prod(-c.load,w)))/c.inertia;
 let td=sum([qh,qc,-work])/C;
 let entropy=h*(c.hot_temperature-t).powi(2)/(t*c.hot_temperature)+k*(c.cold_temperature-t).powi(2)/(t*c.cold_temperature)+d/c.cold_temperature;
 let stationary=w==0.&&accel==0.&&td==0.;
 if guard&&!stationary&&(q== -64.&&w<=0.||q==64.&&w>=0.||w== -4.&&accel<=0.||w==4.&&accel>=0.||t==0.5&&td<=0.||t==1.5&&td>=0.){return Ok(None)}
 Ok(Some(Derivative{dx:[w,accel,td],rates:[qh,qc,work,d,l,entropy],g,pressure:p,torque}))
}
fn increment(x:[f64;3],d:[f64;3])->Option<[f64;3]>{let z=std::array::from_fn(|i|x[i]+d[i]);if !valid(z)||(0..3).any(|i|d[i]!=0.&&(z[i]==x[i]||((z[i]-x[i])-d[i]).abs()>0.001*d[i].abs())){None}else{Some(z)}}
struct Panel{state:[f64;3],rates:[f64;6],absolute:[f64;6]}
fn advance(c:Config,x:[f64;3],h:f64)->Checked<Option<Panel>>{
 let Some(a)=derivative(c,x,true)? else{return Ok(None)};
 let Some(z)=increment(x,a.dx.map(|v|v*h/2.))else{return Ok(None)};let Some(b)=derivative(c,z,true)?else{return Ok(None)};
 let Some(z2)=increment(x,b.dx.map(|v|v*h/2.))else{return Ok(None)};let Some(d)=derivative(c,z2,true)?else{return Ok(None)};
 let Some(z3)=increment(x,d.dx.map(|v|v*h))else{return Ok(None)};let Some(e)=derivative(c,z3,true)?else{return Ok(None)};
 let combine=|a:f64,b:f64,d:f64,e:f64|sum([a,2.*b,2.*d,e])*(h/6.);
 let Some(state)=increment(x,std::array::from_fn(|i|combine(a.dx[i],b.dx[i],d.dx[i],e.dx[i])))else{return Ok(None)};
 let rates=std::array::from_fn(|i|combine(a.rates[i],b.rates[i],d.rates[i],e.rates[i]));
 let absolute=std::array::from_fn(|i|(a.rates[i].abs()+2.*b.rates[i].abs()+2.*d.rates[i].abs()+e.rates[i].abs())*h/6.);
 if rates[3..].iter().any(|&v|v<0.)||!rates.iter().all(|v|v.is_finite()){return Ok(None)}
 Ok(Some(Panel{state,rates,absolute}))
}
#[derive(Clone,Copy,Debug)]pub struct FlywheelPoint{pub time:f64,pub phase_turns:f64,pub spin:f64,pub temperature:f64,pub angle_degrees:f64,pub volume:f64,pub volume_derivative:f64,pub hot_contact_fraction:f64,pub cold_contact_fraction:f64,pub pressure:f64,pub gas_torque:f64,pub gas_energy:f64,pub rotor_energy:f64,pub load_potential:f64,pub raw_heat_hot:f64,pub raw_heat_cold:f64,pub raw_gas_work:f64,pub friction_heat:f64,pub load_work:f64,pub entropy_production:f64}
fn point(c:Config,x:[f64;3],time:f64,a:&[Acc;6])->Checked<FlywheelPoint>{let z=derivative(c,x,false)?.ok_or("Invalid stored state")?;let [q,w,t]=x;let g=z.g;Ok(FlywheelPoint{time,phase_turns:q,spin:w,temperature:t,angle_degrees:g.angle_degrees,volume:g.volume,volume_derivative:g.volume_derivative,hot_contact_fraction:g.hot_fraction,cold_contact_fraction:g.cold_fraction,pressure:z.pressure,gas_torque:z.torque,gas_energy:C*t,rotor_energy:0.5*c.c.inertia*w*w,load_potential:c.c.external_pressure*(g.volume-1.),raw_heat_hot:a[0].value(),raw_heat_cold:a[1].value(),raw_gas_work:a[2].value(),friction_heat:a[3].value(),load_work:a[4].value(),entropy_production:a[5].value()})}
#[derive(Clone,Copy,Debug)]pub struct FlywheelLedger{pub delta_gas_energy:f64,pub delta_rotor_energy:f64,pub delta_load_potential:f64,pub delta_mechanical_energy:f64,pub delta_total_energy:f64,pub raw_heat_hot:f64,pub raw_heat_cold:f64,pub raw_gas_work:f64,pub heat_hot:Option<f64>,pub heat_cold:Option<f64>,pub gas_work:Option<f64>,pub friction_heat:f64,pub load_work:f64,pub entropy_production:f64,pub raw_gas_residual:f64,pub raw_mechanical_residual:f64,pub raw_total_residual:f64,pub energy_scale:f64,pub normalized_residual:f64}
fn ledger(c:Config,x:[f64;3],a:&[Acc;6])->Checked<FlywheelLedger>{
 let z0=c.initial;let g0=geom(c,z0[0])?;let g=geom(c,x[0])?;let u=C*(x[2]-z0[2]);let k=0.5*c.c.inertia*(x[1]-z0[1])*(x[1]+z0[1]);let v=c.c.external_pressure*(g.volume-g0.volume);
 let [qh,qc,w,d,l,s]=std::array::from_fn(|i|a[i].value());let mech=sum([k,v]);let total=sum([u,mech]);
 let rg=sum([u,-qh,-qc,w]);let rm=sum([mech,-w,d,l]);let rt=sum([total,-qh,-qc,d,l]);
 let energy_scale=[1.,u.abs(),k.abs(),v.abs(),qh.abs(),qc.abs(),w.abs(),d.abs(),l.abs()].into_iter().fold(0.,f64::max);
 Ok(FlywheelLedger{delta_gas_energy:u,delta_rotor_energy:k,delta_load_potential:v,delta_mechanical_energy:mech,delta_total_energy:total,raw_heat_hot:qh,raw_heat_cold:qc,raw_gas_work:w,heat_hot:a[0].resolved(),heat_cold:a[1].resolved(),gas_work:a[2].resolved(),friction_heat:d,load_work:l,entropy_production:s,raw_gas_residual:rg,raw_mechanical_residual:rm,raw_total_residual:rt,energy_scale,normalized_residual:rg.abs().max(rm.abs()).max(rt.abs())/energy_scale})
}
struct Run{points:Vec<FlywheelPoint>,ledger:FlywheelLedger}
fn run(c:Config,count:usize)->Checked<Option<Run>>{
 let mut x=c.initial;let mut a: [Acc;6]=std::array::from_fn(|_|Acc::default());let mut points=vec![point(c,x,0.,&a)?];
 if c.c.duration!=0.{let h=c.c.duration/count as f64;for i in 0..count{let Some(z)=advance(c,x,h)?else{return Ok(None)};x=z.state;for j in 0..6{a[j].push(z.rates[j],z.absolute[j]);}points.push(point(c,x,if i+1==count{c.c.duration}else{(i+1)as f64*h},&a)?);}}
 Ok(Some(Run{points,ledger:ledger(c,x,&a)?}))
}
#[derive(Debug)]pub struct FlywheelResult{pub status:&'static str,pub reason:Option<&'static str>,pub initial:Option<FlywheelPoint>,pub final_state:Option<FlywheelPoint>,pub elapsed:f64,pub requested_duration:f64,pub steps:usize,pub fine_steps:usize,pub points:Vec<FlywheelPoint>,pub ledger:Option<FlywheelLedger>,pub coarse_final:Option<FlywheelPoint>,pub coarse_ledger:Option<FlywheelLedger>,pub refinement_indicator:Option<f64>,pub assumption:&'static str}
pub fn simulate_pancake_gamma_flywheel(cfg:FlywheelConfig)->Checked<FlywheelResult>{
 let c=config(cfg)?;let a0=std::array::from_fn(|_|Acc::default());let initial=point(c,c.initial,0.,&a0).ok();
 let refuse=|reason,refinement_indicator|FlywheelResult{status:"domain-or-resolution",reason:Some(reason),initial,final_state:None,elapsed:0.,requested_duration:cfg.duration,steps:cfg.steps,fine_steps:0,points:vec![],ledger:None,coarse_final:None,coarse_ledger:None,refinement_indicator,assumption:"virtual-normalized-uniform-bulk-not-sustained-cycle"};
 if initial.is_none(){return Ok(refuse("phase-resolution",None))}
 let a=match run(c,cfg.steps){Ok(Some(v))=>v,Ok(None)=>return Ok(refuse("panel-domain-or-unrepresentable-increment",None)),Err(_)=>return Ok(refuse("phase-or-shared-geometry-resolution",None))};
 let mut b=match run(c,2*cfg.steps){Ok(Some(v))=>v,Ok(None)=>return Ok(refuse("panel-domain-or-unrepresentable-increment",None)),Err(_)=>return Ok(refuse("phase-or-shared-geometry-resolution",None))};
 let values=|p:FlywheelPoint|[p.phase_turns,p.spin,p.temperature,p.raw_heat_hot,p.raw_heat_cold,p.raw_gas_work,p.friction_heat,p.load_work,p.entropy_production];
 let mut indicator=0_f64;for(i,p)in a.points.iter().enumerate(){for(x,y)in values(*p).into_iter().zip(values(b.points[2*i])){indicator=indicator.max((x-y).abs()/1_f64.max(x.abs()).max(y.abs()));}}
 if indicator>0.002||b.ledger.normalized_residual>0.002{return Ok(refuse("refinement-or-energy-residual",Some(indicator)))}
 let sign=|v:Option<f64>,x:f64,y:f64|if v.is_some()&&x!=0.&&x.abs()<=10.*(x-y).abs(){None}else{v};
 b.ledger.heat_hot=sign(b.ledger.heat_hot,b.ledger.raw_heat_hot,a.ledger.raw_heat_hot);
 b.ledger.heat_cold=sign(b.ledger.heat_cold,b.ledger.raw_heat_cold,a.ledger.raw_heat_cold);
 b.ledger.gas_work=sign(b.ledger.gas_work,b.ledger.raw_gas_work,a.ledger.raw_gas_work);
 Ok(FlywheelResult{status:"complete",reason:None,initial,final_state:b.points.last().copied(),elapsed:cfg.duration,requested_duration:cfg.duration,steps:cfg.steps,fine_steps:if cfg.duration==0.{0}else{2*cfg.steps},points:b.points,ledger:Some(b.ledger),coarse_final:a.points.last().copied(),coarse_ledger:Some(a.ledger),refinement_indicator:Some(indicator),assumption:"virtual-normalized-uniform-bulk-not-sustained-cycle"})
}
#[cfg(test)]mod tests{use super::*;
#[test]fn stall_and_zero(){for phase_turns in [0.,0.5,-0.5,1.]{let r=simulate_pancake_gamma_flywheel(FlywheelConfig{initial:FlywheelInitial{phase_turns,spin:0.,temperature:1.},duration:1.,steps:32,..Default::default()}).unwrap();assert_eq!(r.status,"complete");let f=r.final_state.unwrap();assert_eq!(f.phase_turns,phase_turns);assert_eq!(f.spin,0.);assert_eq!(f.gas_torque,0.);let p=r.initial.unwrap();let h=0.5*p.hot_contact_fraction;let k=0.5*p.cold_contact_fraction;let eq=(h*1.1+k)/(h+k);assert!((f.temperature-(eq+(1.-eq)*(-(h+k)/2.5).exp())).abs()<1e-9);}let z=simulate_pancake_gamma_flywheel(FlywheelConfig{duration:0.,..Default::default()}).unwrap();assert_eq!(z.fine_steps,0);}
#[test]fn insulated_and_passive_load(){let c=FlywheelConfig{initial:FlywheelInitial{phase_turns:0.2,spin:0.5,temperature:1.},duration:2.,hot_conductance:0.,cold_conductance:0.,friction:0.,load:0.,..Default::default()};let r=simulate_pancake_gamma_flywheel(c).unwrap();let a=r.initial.unwrap();let b=r.final_state.unwrap();assert!((b.temperature*(b.volume/a.volume).powf(0.4)-a.temperature).abs()<1e-10);let l=r.ledger.unwrap();assert_eq!(l.entropy_production,0.);assert!(l.raw_total_residual.abs()<1e-10);let q=simulate_pancake_gamma_flywheel(FlywheelConfig::default()).unwrap();let l=q.ledger.unwrap();assert!(l.load_work>0.&&l.friction_heat>0.&&l.entropy_production>0.&&l.heat_hot.unwrap()>0.&&l.heat_cold.unwrap()<0.);}
#[test]fn refusal(){let z=simulate_pancake_gamma_flywheel(FlywheelConfig{initial:FlywheelInitial{phase_turns:-1e-20,spin:0.,temperature:1.},..Default::default()}).unwrap();assert_eq!(z.status,"domain-or-resolution");assert!(z.final_state.is_none());assert_eq!(z.elapsed,0.);assert!(simulate_pancake_gamma_flywheel(FlywheelConfig{inertia:0.,..Default::default()}).is_err());}
}
