//! Bounded neutral solute and solvent Lie-split educational reference.
use crate::osmotic_membrane::{Config,State,osmotic_state,advance_osmosis,OSMOTIC_R};
type Checked<T>=Result<T,&'static str>;
const E:f64=f64::EPSILON;const MIN:f64=1e-12;
fn ok(x:f64,l:f64,r:f64)->bool{x.is_finite()&&x>=l&&x<=r}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let mut e=Vec::new();for mut t in xs{let mut n=Vec::new();for x in e{let s=t+x;let b=s-t;let r=(t-(s-b))+(x-b);if r!=0.{n.push(r)}t=s}if t!=0.{n.push(t)}e=n}e.into_iter().sum()}
fn product(a:f64,b:f64)->(f64,f64){let p=a*b;let aa=134217729.*a;let bb=134217729.*b;let h=aa-(aa-a);let k=bb-(bb-b);(p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k))}
#[derive(Clone,Copy,Debug)]
pub struct SelectiveConfig{pub solvent:Config,pub solute_mobility:f64}
fn config(c:SelectiveConfig)->Checked<SelectiveConfig>{
 let w=c.solvent;if w.left_van_thoff!=1.||w.right_van_thoff!=1.||!ok(w.left_solute,MIN,1e6)||!ok(w.right_solute,MIN,1e6){return Err("One strictly positive neutral solute per compartment required")}
 if c.solute_mobility!=0.&&!ok(c.solute_mobility,1e-30,1e3){return Err("Invalid solute mobility")}osmotic_state(w,0.)?;Ok(c)
}
#[derive(Clone,Copy,Debug)]
pub struct SelectiveState{pub osmotic:State,pub solvent_transfer:f64,pub solute_transfer:f64,pub raw_solute_log_activity_difference:f64,pub solute_log_activity_difference:Option<f64>,pub solute_log_error_scale:f64,pub solute_flux:Option<f64>,pub volume_rounding:[f64;2],pub solute_rounding:[f64;2]}
fn state(c:SelectiveConfig,q:f64,s:f64)->Checked<SelectiveState>{
 if !ok(q,-1e6,1e6)||!ok(s,-1e6,1e6){return Err("Invalid transfers")}
 let w=c.solvent;let l=w.left_volume-q;let r=w.right_volume+q;let a=w.left_solute-s;let b=w.right_solute+s;
 let le=sum([w.left_volume,-q,-l]);let re=sum([w.right_volume,q,-r]);let ae=sum([w.left_solute,-s,-a]);let be=sum([w.right_solute,s,-b]);
 if ![l,r].into_iter().all(|x|ok(x,1e-6,1e6))||![a,b].into_iter().all(|x|ok(x,MIN,1e6))||sum([l,le,-a,-ae])<0.||sum([r,re,-b,-be])<0.||sum([a,ae,-MIN])<0.||sum([b,be,-MIN])<0.||sum([l,le,-1e-6])<0.||sum([r,re,-1e-6])<0.||sum([1e6,-l,-le])<0.||sum([1e6,-r,-re])<0.||sum([1e6,-a,-ae])<0.||sum([1e6,-b,-be])<0.{return Err("Outside positive dilute domain")}
 let mut osm=osmotic_state(Config{left_volume:l,right_volume:r,left_solute:a,right_solute:b,..w},0.)?;
 let hl=w.density*w.gravity/(1e6*w.left_area);let hr=w.density*w.gravity/(1e6*w.right_area);let rt=OSMOTIC_R*w.temperature;
 let inherited=2.*(hl*le.abs()+hr*re.abs()+rt*(ae.abs()/l+be.abs()/r+(a/l)*le.abs()/l+(b/r)*re.abs()/r));
 let er=osm.driving_error_scale+inherited;if er!=0.&&osm.raw_driving_pressure.abs()<=er{osm.driving_pressure=None;osm.direction="unresolved";osm.delta_solvent_chemical_potential=None;osm.volume_flux=if w.permeability==0.{Some(0.)}else{None}}osm.driving_error_scale=er;
 let(ar,are)=product(a,r);let(bl,ble)=product(b,l);let d=sum([ar,are,-bl,-ble]);
 let derr=2.*((a*re).abs()+(b*le).abs()+(r*ae).abs()+(l*be).abs())+32.*E*d.abs();
 let log=if d==0.{0.}else if d.abs()<0.5*b*l{(d/(b*l)).ln_1p()}else{(a/l).ln()-(b/r).ln()};
 let logerr=derr/(a*r).min(b*l)+32.*E*log.abs();
 let resolved=logerr==0.||log.abs()>logerr;
 Ok(SelectiveState{osmotic:osm,solvent_transfer:q,solute_transfer:s,raw_solute_log_activity_difference:log,solute_log_activity_difference:resolved.then_some(log),solute_log_error_scale:logerr,solute_flux:if c.solute_mobility==0.{Some(0.)}else{resolved.then_some(c.solute_mobility*log)},volume_rounding:[le,re],solute_rounding:[ae,be]})
}
pub fn selective_membrane_state(c:SelectiveConfig,q:f64,s:f64)->Checked<SelectiveState>{state(config(c)?,q,s)}
fn remainder(x:f64)->f64{if x.abs()>=0.01{return (1.+x)*x.ln_1p()-x}let mut p=x*x;let mut r=p/2.;for k in 3..=12{p*= -x;r+=p/((k*(k-1))as f64)}r}
fn sign(x:f64)->i32{if x>0.{1}else if x<0.{-1}else{0}}
#[derive(Clone,Copy,Debug)]
pub struct SelectiveStep{pub status:&'static str,pub reason:Option<&'static str>,pub state:SelectiveState,pub elapsed:f64,pub solvent_volume_change:f64,pub solute_amount_change:f64,pub solvent_energy_change:Option<f64>,pub solute_energy_change:Option<f64>,pub free_energy_change:Option<f64>,pub solute_residual:f64}
pub fn advance_selective_membrane(c:SelectiveConfig,q:f64,s:f64,dt:f64)->Checked<SelectiveStep>{
 let c=config(c)?;let w=c.solvent;let a=state(c,q,s)?;if dt!=0.&&!ok(dt,1e-30,1e6){return Err("Invalid step")}
 let refusal=|reason|SelectiveStep{status:"unresolved",reason:Some(reason),state:a,elapsed:0.,solvent_volume_change:0.,solute_amount_change:0.,solvent_energy_change:Some(0.),solute_energy_change:Some(0.),free_energy_change:Some(0.),solute_residual:0.};
 if dt==0.{return Ok(SelectiveStep{status:"complete",reason:None,..refusal("")})}
 let rebased=Config{left_volume:a.osmotic.left_volume,right_volume:a.osmotic.right_volume,left_solute:a.osmotic.left_solute,right_solute:a.osmotic.right_solute,..w};
 if w.permeability!=0.&&a.osmotic.driving_pressure.is_none(){return Ok(refusal("solvent-balance-rounding"))}
 let z=advance_osmosis(rebased,0.,dt)?;
 if z.elapsed!=dt{return Ok(refusal(z.status))}
 let q1=q+z.volume_change;let dq=q1-q;
 if dq!=0.&&(dq-z.volume_change).abs()>1e-10*z.volume_change.abs()||dq==0.&&z.volume_change!=0.{return Ok(refusal("solvent-transfer-rounding"))}
 let b=match state(c,q1,s){Ok(x)=>x,Err(_)=>return Ok(refusal("solvent-domain"))};
 let olderr:f64=a.volume_rounding.into_iter().chain(a.solute_rounding).map(f64::abs).sum();
 if dq!=0.{let g=dt*w.permeability;let target=g*b.osmotic.raw_driving_pressure;
 if Some(sign(dq))!=a.osmotic.driving_pressure.map(sign)||b.osmotic.driving_pressure.is_none()||b.osmotic.driving_pressure.map(sign)==Some(-sign(dq))||(dq-target).abs()+g*b.osmotic.driving_error_scale>1e-8*dq.abs().max(target.abs())||olderr>1e-9*dq.abs(){return Ok(refusal("solvent-rebase-rounding"))}}
 if dq==0.&&w.permeability!=0.&&olderr!=0.{return Ok(refusal("solvent-balance-rounding"))}
 let gain=dt*c.solute_mobility;let dir=b.solute_log_activity_difference.map(sign);
 let mut end=b;let mut ds=0.;let mut solute_energy=Some(0.);let mut residual=0.;
 if gain!=0.&&dir.is_none(){return Ok(refusal("solute-balance-rounding"))}
 if gain!=0.&&dir!=Some(0){
 let d=dir.unwrap();let l=b.osmotic.left_volume;let r=b.osmotic.right_volume;let nl=b.osmotic.left_solute;let nr=b.osmotic.right_solute;
 let cap=if d>0{(nl-MIN).min(r-nr)}else{(MIN-nr).max(nl-l)};let lim=s+cap*(1.-64.*E);
 if lim==s{return Ok(refusal("solute-domain"))}
 let edge=match state(c,q1,lim){Ok(x)=>x,Err(_)=>return Ok(refusal("solute-domain"))};
 let f=|x:SelectiveState|sum([x.solute_transfer,-s,-gain*x.raw_solute_log_activity_difference]);
 if (d as f64)*f(edge)<0.{return Ok(refusal("solute-domain"))}
 let(mut lo,mut hi)=(s.min(lim),s.max(lim));let mut done=false;
 for _ in 0..160{let m=lo+(hi-lo)/2.;let x=match state(c,q1,m){Ok(x)=>x,Err(_)=>return Ok(refusal("solute-domain"))};let v=f(x);let ds0=m-s;let scale=ds0.abs().max((gain*x.raw_solute_log_activity_difference).abs());
 if ds0!=0.&&v.abs()+gain*x.solute_log_error_scale<=1e-8*scale{end=x;ds=ds0;residual=v;done=true;break}
 if m==lo||m==hi{break}if v<0.{lo=m}else{hi=m}}
 if !done||sign(ds)!=d||end.solute_log_activity_difference.is_none()||end.solute_log_activity_difference.map(sign)==Some(-d){return Ok(refusal("solute-step-rounding"))}
 if end.osmotic.left_solute==nl||end.osmotic.right_solute==nr{return Ok(refusal("solute-amount-rounding"))}
 let terms=[-ds*b.raw_solute_log_activity_difference,nl*remainder(-ds/nl),nr*remainder(ds/nr)];let rt=OSMOTIC_R*w.temperature;let raw=rt*sum(terms);
 let err=rt*(ds.abs()*b.solute_log_error_scale+64.*E*sum(terms.map(f64::abs))+4.*(b.solute_rounding[0].abs()*(ds/nl).abs()+b.solute_rounding[1].abs()*(ds/nr).abs()));
 solute_energy=(raw.abs()>err).then_some(raw);if solute_energy.is_some_and(|x|x>0.){return Ok(refusal("solute-energy"))}
 }
 let solvent_energy=z.free_energy_change;let energy=solvent_energy.zip(solute_energy).map(|(a,b)|sum([a,b]));
 Ok(SelectiveStep{status:"complete",reason:None,state:end,elapsed:dt,solvent_volume_change:dq,solute_amount_change:ds,solvent_energy_change:solvent_energy,solute_energy_change:solute_energy,free_energy_change:energy,solute_residual:residual})
}
