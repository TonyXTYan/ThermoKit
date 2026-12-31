//! Normalised pedagogical evaporative hybrid; no physical apparatus parameters.
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,a:f64,b:f64)->bool{(a..=b).contains(&x)}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
const GX:[f64;4]=[0.1834346424956498,0.5255324099163290,0.7966664774136267,0.9602898564975363];
const GW:[f64;4]=[0.3626837833783620,0.3137066458778873,0.2223810344533745,0.1012285362903763];
fn two_sum(a:f64,b:f64)->(f64,f64){let s=a+b;let z=s-a;(s,(a-(s-z))+(b-z))}
fn two_product(a:f64,b:f64)->(f64,f64){let p=a*b;let sa=134217729.*a;let sb=134217729.*b;let ah=sa-(sa-a);let bh=sb-(sb-b);let al=a-ah;let bl=b-bh;(p,((ah*bh-p)+ah*bl+al*bh)+al*bl)}
fn heat_rate(ambient:f64,temperature:f64,k:f64,sink:f64)->f64{let(gap,lo)=two_sum(ambient,-temperature);let(p,r)=two_product(k,gap);let(d,dl)=two_sum(p,-sink);sum([d,dl,r,k*lo])}
fn phi(z:f64)->f64{if z==0.{1.}else{-(-z).exp_m1()/z}}
fn one_minus_phi(z:f64)->f64{if z.abs()<0.01{z*(0.5+z*(-1./6.+z*(1./24.+z*(-1./120.+z/720.))))}else{1.-phi(z)}}
fn exp_remainder(x:f64)->f64{if x.abs()<0.01{x*x*(0.5+x*(1./6.+x*(1./24.+x*(1./120.+x*(1./720.+x/5040.)))))}else{x.exp_m1()-x}}
#[derive(Clone,Copy,Debug)]pub struct ThermalNode{pub temperature:f64,pub temperature_change:f64,pub ambient_heat:f64,pub ambient_heat_resolved:bool,pub authoritative_ambient_heat:Option<f64>,pub evaporation_out:f64,pub stored_delta:f64,pub energy_residual:f64,pub sensible_entropy_production:f64}
pub fn virtual_bird_thermal_node(temperature:f64,ambient:f64,capacity:f64,conductance:f64,sink:f64,time:f64)->Checked<ThermalNode>{
 if !bounded(temperature,0.25,4.)||!bounded(ambient,0.5,2.)||!bounded(capacity,0.1,10.)||!bounded(conductance,0.,10.)||!bounded(sink,0.,10.+1e-7)||!bounded(time,0.,1.){return Err("Invalid normalised thermal node")}
 let z=conductance*time/capacity;let a= -(-z).exp_m1();let qe=sink*time;let delta=(heat_rate(ambient,temperature,conductance,sink)/capacity)*time*phi(z);let end=temperature+delta;
 if !bounded(end,0.25,4.){return Err("Thermal node leaves admitted positive-temperature range")}
 let qa_parts=[capacity*(ambient-temperature)*a,qe*one_minus_phi(z)];let qa=sum(qa_parts);let ambient_heat_resolved=qa_parts[0]==0.||qa_parts[1]==0.||qa_parts[0].signum()==qa_parts[1].signum()||qa.abs()>1e-9*(qa_parts[0].abs()+qa_parts[1].abs());let mut entropy=0.;
 if conductance!=0.&&time!=0.{let n=16_usize.max((z*4.).ceil()as usize);let half=time/(2.*n as f64);for i in 0..n{for j in 0..GX.len(){for sign in [-1.,1.]{let t=(2.*i as f64+1.+sign*GX[j])*half;let u=conductance*t/capacity;let gap=(ambient-temperature)*(-u).exp()+sink*t/capacity*phi(u);let temp=ambient-gap;
  if !bounded(temp,0.25-4.*f64::EPSILON,4.+4.*f64::EPSILON){return Err("Thermal path leaves range")}
  entropy+=GW[j]*conductance*gap*gap/(ambient*temp);
 }}}entropy*=half;}
 let stored=capacity*(end-temperature);let residual=stored-(qa-qe);
 if !entropy.is_finite()||entropy<0.||residual.abs()>64.*f64::EPSILON*1_f64.max(capacity*temperature).max(qa.abs()).max(qe){return Err("Thermal ledger unresolved")}
 Ok(ThermalNode{temperature:end,temperature_change:delta,ambient_heat:qa,ambient_heat_resolved,authoritative_ambient_heat:ambient_heat_resolved.then_some(qa),evaporation_out:qe,stored_delta:stored,energy_residual:residual,sensible_entropy_production:entropy})
}
#[derive(Clone,Copy,Debug)]pub struct ReversibleDrive{pub head:f64,pub body:f64,pub work_stored:f64,pub analytic_work:f64,pub entropy_transfer:f64,pub entropy_residual:f64,pub log_pressure_ratio:f64,pub status:&'static str}
pub fn virtual_bird_reversible_drive(head:f64,body:f64,ch:f64,cb:f64,rate:f64,sensitivity:f64,time:f64)->Checked<ReversibleDrive>{
 if !bounded(head,0.25,4.)||!bounded(body,0.25,4.)||!bounded(ch,0.1,10.)||!bounded(cb,0.1,10.)||!bounded(rate,0.,10.)||!bounded(sensitivity,0.,4.)||!bounded(time,0.,1.){return Err("Invalid normalised reversible drive")}
 let gap=body-head;let lp=sensitivity*gap;let empty=|status,analytic_work|ReversibleDrive{head,body,work_stored:0.,analytic_work,entropy_transfer:0.,entropy_residual:0.,log_pressure_ratio:lp,status};
 if gap<=0.||rate==0.||sensitivity==0.||time==0.{return Ok(empty("no-forward-drive",0.))}
 let seq=ch*cb/(ch+cb)*(gap/head).ln_1p();let transfer=seq*(-(-rate*time*lp).exp_m1());let x=transfer/cb;let y=transfer/ch;
 let h=head+head*y.exp_m1();let b=body+body*(-x).exp_m1();let analytic=transfer*gap-cb*body*exp_remainder(-x)-ch*head*exp_remainder(y);
 let stored= -(ch*(h-head)+cb*(b-body));
 if !(analytic>0.&&stored>0.&&(stored-analytic).abs()<=1e-7*analytic&&bounded(h,0.25,4.)&&bounded(b,0.25,4.)){return Ok(empty("under-resolved-drive",analytic))}
 let residual=ch*((h-head)/head).ln_1p()+cb*((b-body)/body).ln_1p();if residual.abs()>1e-12*(ch+cb){return Err("Reversible entropy ledger unresolved")}
 Ok(ReversibleDrive{head:h,body:b,work_stored:stored,analytic_work:analytic,entropy_transfer:transfer,entropy_residual:residual,log_pressure_ratio:lp,status:"resolved-drive"})
}
#[derive(Clone,Copy,Debug)]pub struct PressureReference{pub head_pressure:f64,pub body_pressure:f64,pub log_pressure_ratio:f64,pub pressure_ratio:f64,pub pressure_difference:f64,pub model:&'static str}
pub fn virtual_bird_pressure_reference(head:f64,body:f64,sensitivity:f64)->Checked<PressureReference>{
 if !bounded(head,0.25,4.)||!bounded(body,0.25,4.)||!bounded(sensitivity,0.,4.){return Err("Invalid pressure reference")}
 let lp=sensitivity*(body-head);let hp=(sensitivity*(head-1.)).exp();let bp=(sensitivity*(body-1.)).exp();
 Ok(PressureReference{head_pressure:hp,body_pressure:bp,log_pressure_ratio:lp,pressure_ratio:lp.exp(),pressure_difference:hp*lp.exp_m1(),model:"synthetic-normalised-pressure"})
}
#[derive(Clone,Copy,Debug)]pub struct BirdConfig{pub ambient:f64,pub relative_humidity:f64,pub head_capacity:f64,pub body_capacity:f64,pub head_conductance:f64,pub body_conductance:f64,pub evaporation_rate:f64,pub latent_cost:f64,pub drive_rate:f64,pub pressure_sensitivity:f64,pub tip_energy:f64,pub dwell:f64,pub damping:f64}
impl Default for BirdConfig{fn default()->Self{Self{ambient:1.,relative_humidity:0.25,head_capacity:1.,body_capacity:2.,head_conductance:0.8,body_conductance:1.,evaporation_rate:0.18,latent_cost:2.,drive_rate:3.,pressure_sensitivity:2.,tip_energy:0.015,dwell:0.1,damping:0.5}}}
fn settings(c:BirdConfig)->Checked<()>{if !(bounded(c.ambient,0.5,2.)&&bounded(c.relative_humidity,0.,1.)&&bounded(c.head_capacity,0.1,10.)&&bounded(c.body_capacity,0.1,10.)&&bounded(c.head_conductance,0.,10.)&&bounded(c.body_conductance,0.,10.)&&bounded(c.evaporation_rate,0.,1.)&&bounded(c.latent_cost,0.1,10.)&&bounded(c.drive_rate,0.,10.)&&bounded(c.pressure_sensitivity,0.,4.)&&bounded(c.tip_energy,1e-7,10.)&&bounded(c.dwell,0.001,1.)&&bounded(c.damping,0.,1.)){Err("Invalid virtual bird settings")}else{Ok(())}}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum Phase{Upright,Tipped}
#[derive(Clone,Copy,Debug,PartialEq)]pub struct BirdState{pub head:f64,pub body:f64,pub wet:f64,pub lift:f64,pub time:f64,pub phase:Phase,pub dwell_remaining:f64}
fn validate(c:BirdConfig,s:BirdState)->Checked<()>{
 if !(bounded(s.head,0.25,4.)&&bounded(s.body,0.25,4.)&&bounded(s.wet,0.,100.)&&bounded(s.lift,0.,c.tip_energy)&&bounded(s.time,0.,1e6)&&((s.phase==Phase::Upright&&s.dwell_remaining==0.&&s.lift<c.tip_energy)||(s.phase==Phase::Tipped&&s.lift==0.&&s.dwell_remaining>0.&&s.dwell_remaining<=c.dwell))){Err("Invalid virtual bird state")}else{Ok(())}
}
pub fn virtual_bird_initial(c:BirdConfig,head:f64,body:f64,wet:f64)->Checked<BirdState>{
 settings(c)?;let s=BirdState{head,body,wet,lift:0.,time:0.,phase:Phase::Upright,dwell_remaining:0.};validate(c,s)?;Ok(s)
}
#[derive(Default,Clone,Copy,Debug)]pub struct Ledger{pub ambient_heat_head:f64,pub ambient_heat_body:f64,pub ambient_head_scale:f64,pub ambient_body_scale:f64,pub authoritative_ambient_heat_head:Option<f64>,pub authoritative_ambient_heat_body:Option<f64>,pub ambient_head_unresolved:bool,pub ambient_body_unresolved:bool,pub evaporation_out:f64,pub evaporated:f64,pub work_out:f64,pub damping_out:f64,pub sensible_entropy_production:f64,pub damping_entropy_production:f64,pub entropy_transfer:f64,pub entropy_residual:f64,pub stored_drive_work:f64,pub inventory_under_resolved:bool,pub delta_thermal:f64,pub delta_mechanical:f64,pub delta_energy:f64,pub energy_residual:f64,pub inventory_residual:f64,pub partial_entropy_production:f64}
fn head_thermal(c:BirdConfig,s:&mut BirdState,dt:f64,sink:f64,l:&mut Ledger)->Checked<()>{
 let a=virtual_bird_thermal_node(s.head,c.ambient,c.head_capacity,c.head_conductance,sink,dt)?;
 s.head=a.temperature;l.ambient_heat_head+=a.ambient_heat;l.ambient_head_scale+=a.ambient_heat.abs();l.ambient_head_unresolved|=!a.ambient_heat_resolved;l.evaporation_out+=a.evaporation_out;l.sensible_entropy_production+=a.sensible_entropy_production;Ok(())
}
fn thermal_segment(c:BirdConfig,s:&mut BirdState,dt:f64,l:&mut Ledger)->Checked<()>{
 let rate=c.evaporation_rate*(1.-c.relative_humidity);
 if rate!=0.&&s.wet>0.&&dt>0.{
  let wet_time=dt.min(s.wet/rate);let requested=s.wet.min(rate*wet_time);let remaining=(s.wet-requested).max(0.);let used=s.wet-remaining;
  if used>0.&&(used-requested).abs()<=1e-8*requested{
   head_thermal(c,s,wet_time,c.latent_cost*used/wet_time,l)?;s.wet=remaining;l.evaporated+=used;
   if dt>wet_time{head_thermal(c,s,dt-wet_time,0.,l)?;}
  }else{l.inventory_under_resolved=true;head_thermal(c,s,dt,0.,l)?;}
 }else{head_thermal(c,s,dt,0.,l)?;}
 let b=virtual_bird_thermal_node(s.body,c.ambient,c.body_capacity,c.body_conductance,0.,dt)?;s.body=b.temperature;l.ambient_heat_body+=b.ambient_heat;l.ambient_body_scale+=b.ambient_heat.abs();l.ambient_body_unresolved|=!b.ambient_heat_resolved;l.sensible_entropy_production+=b.sensible_entropy_production;Ok(())
}
#[derive(Clone,Copy,Debug,PartialEq,Eq)]pub enum EventKind{Tip,Reset}
#[derive(Clone,Copy,Debug,PartialEq)]pub struct Event{pub kind:EventKind,pub time:f64,pub bracket:[f64;2],pub released:f64,pub work_out:f64,pub damping_out:f64,pub threshold_overshoot:Option<f64>}
#[derive(Debug)]pub struct BirdStep{pub state:BirdState,pub events:Vec<Event>,pub drive_status:&'static str,pub pressure_reference:PressureReference,pub liquid_upper_fraction:f64,pub wet_exhausted:bool,pub no_evaporative_drive:bool,pub ledger:Ledger}
pub fn virtual_bird_step(c:BirdConfig,start:BirdState,dt:f64)->Checked<BirdStep>{
 settings(c)?;validate(c,start)?;if !bounded(dt,0.,0.2)||(dt>0.&&dt<1e-8)||start.time+dt>1e6||(dt!=0.&&start.time+dt<=start.time){return Err("Invalid virtual step")}
 let mut s=start;let mut events=vec![];let mut l=Ledger::default();let mut remain=dt;let mut elapsed=0.;let mut drive_status="no-step";
 if s.phase==Phase::Tipped&&remain>0.{let t=remain.min(s.dwell_remaining);thermal_segment(c,&mut s,t,&mut l)?;elapsed=t;remain-=t;s.dwell_remaining-=t;drive_status="tipped-dwell";
  if s.dwell_remaining==0.{s.phase=Phase::Upright;events.push(Event{kind:EventKind::Reset,time:start.time+elapsed,bracket:[start.time+elapsed,start.time+elapsed],released:0.,work_out:0.,damping_out:0.,threshold_overshoot:None});}}
 if remain>0.{thermal_segment(c,&mut s,remain,&mut l)?;let r=virtual_bird_reversible_drive(s.head,s.body,c.head_capacity,c.body_capacity,c.drive_rate,c.pressure_sensitivity,remain)?;drive_status=r.status;
  if r.work_stored>0.{let lift=s.lift+r.work_stored;let stored=lift-s.lift;
   if stored>0.&&(stored-r.work_stored).abs()<=1e-7*r.work_stored{
    s.head=r.head;s.body=r.body;s.lift=lift;l.stored_drive_work=stored;l.entropy_transfer=r.entropy_transfer;l.entropy_residual=r.entropy_residual;
    if lift>=c.tip_energy{let w=lift*(1.-c.damping);let d=lift-w;l.work_out+=w;l.damping_out+=d;l.damping_entropy_production+=d/c.ambient;
     events.push(Event{kind:EventKind::Tip,time:start.time+dt,bracket:[start.time+elapsed,start.time+dt],released:lift,work_out:w,damping_out:d,threshold_overshoot:Some(lift-c.tip_energy)});
     s.lift=0.;s.phase=Phase::Tipped;s.dwell_remaining=c.dwell;drive_status="tip-threshold";}
   }else{drive_status="under-resolved-potential";}
  }
 }
 s.time=start.time+dt;validate(c,s)?;
 l.ambient_head_unresolved|=l.ambient_head_scale>0.&&l.ambient_heat_head.abs()<=1e-9*l.ambient_head_scale;l.ambient_body_unresolved|=l.ambient_body_scale>0.&&l.ambient_heat_body.abs()<=1e-9*l.ambient_body_scale;l.authoritative_ambient_heat_head=if l.ambient_head_unresolved{None}else{Some(l.ambient_heat_head)};l.authoritative_ambient_heat_body=if l.ambient_body_unresolved{None}else{Some(l.ambient_heat_body)};
 l.delta_thermal=c.head_capacity*(s.head-start.head)+c.body_capacity*(s.body-start.body);l.delta_mechanical=s.lift-start.lift;l.delta_energy=l.delta_thermal+l.delta_mechanical;
 let predicted=l.ambient_heat_head+l.ambient_heat_body-l.evaporation_out-l.work_out-l.damping_out;
 l.energy_residual=l.delta_energy-predicted;let scale=1_f64.max(c.head_capacity*start.head).max(c.body_capacity*start.body).max(start.lift).max(predicted.abs());
 if l.energy_residual.abs()>1e-10*scale||s.wet>start.wet{return Err("Virtual engine energy or mass ledger unresolved")}
 l.inventory_residual=start.wet-s.wet-l.evaporated;l.partial_entropy_production=l.sensible_entropy_production+l.damping_entropy_production;
 Ok(BirdStep{state:s,events,drive_status,pressure_reference:virtual_bird_pressure_reference(s.head,s.body,c.pressure_sensitivity)?,liquid_upper_fraction:s.lift/c.tip_energy,wet_exhausted:s.wet==0.,no_evaporative_drive:s.wet==0.||c.relative_humidity==1.||c.evaporation_rate==0.,ledger:l})
}
#[derive(Debug)]pub struct BirdTrace{pub frames:Vec<BirdState>,pub events:Vec<Event>,pub totals:Ledger,pub final_state:BirdState,pub status:&'static str}
pub fn virtual_bird_trace(c:BirdConfig,initial:BirdState,step:f64,steps:usize)->Checked<BirdTrace>{
 settings(c)?;validate(c,initial)?;if !bounded(step,1e-8,0.2)||steps>4096{return Err("Invalid virtual trace budget")}
 let mut s=initial;let mut frames=vec![s];let mut events=vec![];let mut ledger=vec![];
 for _ in 0..steps{let r=virtual_bird_step(c,s,step)?;s=r.state;frames.push(s);events.extend(r.events);ledger.push(r.ledger);}
 let mut totals=Ledger::default();
 macro_rules! total{($($f:ident),*)=>{$(totals.$f=sum(ledger.iter().map(|l|l.$f));)*}}
 total!(ambient_heat_head,ambient_heat_body,ambient_head_scale,ambient_body_scale,evaporation_out,evaporated,work_out,damping_out,sensible_entropy_production,damping_entropy_production,stored_drive_work,entropy_transfer,entropy_residual,delta_thermal,delta_mechanical,delta_energy);
 totals.ambient_head_unresolved=ledger.iter().any(|l|l.ambient_head_unresolved)||(totals.ambient_head_scale>0.&&totals.ambient_heat_head.abs()<=1e-9*totals.ambient_head_scale);totals.ambient_body_unresolved=ledger.iter().any(|l|l.ambient_body_unresolved)||(totals.ambient_body_scale>0.&&totals.ambient_heat_body.abs()<=1e-9*totals.ambient_body_scale);totals.authoritative_ambient_heat_head=if totals.ambient_head_unresolved{None}else{Some(totals.ambient_heat_head)};totals.authoritative_ambient_heat_body=if totals.ambient_body_unresolved{None}else{Some(totals.ambient_heat_body)};totals.inventory_under_resolved=ledger.iter().any(|l|l.inventory_under_resolved);totals.partial_entropy_production=totals.sensible_entropy_production+totals.damping_entropy_production;totals.inventory_residual=initial.wet-s.wet-totals.evaporated;totals.energy_residual=totals.delta_energy-(totals.ambient_heat_head+totals.ambient_heat_body-totals.evaporation_out-totals.work_out-totals.damping_out);
 Ok(BirdTrace{frames,events,totals,final_state:s,status:if s.wet==0.{"wet-exhausted"}else{"finite-trace"}})
}
