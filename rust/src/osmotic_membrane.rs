//! Dilute, incompressible solvent with an ideal solute-impermeable membrane.
//! L, mol, K, kPa, s, m²; q positive left to right. kPa L = J.
pub const OSMOTIC_R:f64=8.31446261815324;
const EPS:f64=f64::EPSILON;const MINV:f64=1e-6;const MAXV:f64=1e6;const CMAX:f64=1.;
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn nonnegative(x:f64,hi:f64)->bool{x==0.||bounded(x,1e-30,hi)}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn product(a:f64,b:f64)->(f64,f64){let p=a*b;let sa=134217729.*a;let sb=134217729.*b;let ah=sa-(sa-a);let bh=sb-(sb-b);(p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh))}
fn product_difference(a:f64,b:f64,c:f64,d:f64)->f64{let(p,e)=product(a,b);let(r,f)=product(c,d);sum([p,e,-r,-f])}
fn exact_expansion(xs:impl IntoIterator<Item=f64>)->f64{let mut e=Vec::new();for t in xs{let mut q=t;let mut next=Vec::new();for x in e{let s=q+x;let b=s-q;let r=(q-(s-b))+(x-b);if r!=0.{next.push(r)}q=s}if q!=0.{next.push(q)}e=next}sum(e)}
pub fn dilute_osmotic_pressure(concentration:f64,temperature:f64,van_thoff:f64)->Checked<f64>{if !bounded(temperature,250.,400.)||!nonnegative(concentration,CMAX)||!bounded(van_thoff,1.,10.)||{let(p,e)=product(concentration,van_thoff);exact_expansion([CMAX,-p,-e])<0.}{return Err("Outside ideal dilute osmotic domain")}Ok(OSMOTIC_R*temperature*concentration*van_thoff)}
#[derive(Clone,Copy,Debug)]
pub struct Config{pub left_volume:f64,pub right_volume:f64,pub left_solute:f64,pub right_solute:f64,pub left_van_thoff:f64,pub right_van_thoff:f64,pub temperature:f64,pub left_area:f64,pub right_area:f64,pub density:f64,pub gravity:f64,pub left_external_pressure:f64,pub right_external_pressure:f64,pub permeability:f64,pub solvent_molar_volume:f64}
impl Default for Config{fn default()->Self{Self{left_volume:1.,right_volume:1.,left_solute:0.,right_solute:0.,left_van_thoff:1.,right_van_thoff:1.,temperature:298.15,left_area:0.01,right_area:0.01,density:1000.,gravity:9.80665,left_external_pressure:101.325,right_external_pressure:101.325,permeability:0.001,solvent_molar_volume:0.01801528}}}
#[derive(Clone,Copy)]
struct Params{cfg:Config,a:f64,ae:f64,b:f64,be:f64,rt:f64,hl:f64,hr:f64,ext:f64,lo:f64,hi:f64,floor_l:f64,floor_r:f64}
fn parameters(c:Config)->Checked<Params>{
 if ![c.left_volume,c.right_volume].iter().all(|&x|bounded(x,MINV,MAXV))||![c.left_solute,c.right_solute].iter().all(|&x|nonnegative(x,MAXV))||![c.left_van_thoff,c.right_van_thoff].iter().all(|&x|bounded(x,1.,10.))||!bounded(c.temperature,250.,400.)||![c.left_area,c.right_area].iter().all(|&x|bounded(x,1e-6,1e6))||!bounded(c.density,100.,2000.)||!nonnegative(c.gravity,30.)||![c.left_external_pressure,c.right_external_pressure].iter().all(|&x|nonnegative(x,1e6))||!nonnegative(c.permeability,1e3)||!bounded(c.solvent_molar_volume,0.001,0.1){return Err("Invalid dilute membrane configuration")}
 let(a,ae)=product(c.left_solute,c.left_van_thoff);let(b,be)=product(c.right_solute,c.right_van_thoff);
 let fl=MINV.max(a/CMAX);let fr=MINV.max(b/CMAX);if c.left_volume<fl||c.right_volume<fr||exact_expansion([c.left_volume,-a,-ae])<0.||exact_expansion([c.right_volume,-b,-be])<0.{return Err("Initial compartment outside ideal dilute domain")}
 let guard=16.*EPS*c.left_volume.max(c.right_volume);let hi=(c.left_volume-fl-guard).max(0.);let lo=(fr-c.right_volume+guard).min(0.);
 Ok(Params{cfg:c,a,ae,b,be,rt:OSMOTIC_R*c.temperature,hl:c.density*c.gravity/(1e6*c.left_area),hr:c.density*c.gravity/(1e6*c.right_area),ext:c.left_external_pressure-c.right_external_pressure,lo,hi,floor_l:fl,floor_r:fr})
}
#[derive(Clone,Copy,Debug)]
pub struct State{pub transfer:f64,pub left_volume:f64,pub right_volume:f64,pub left_solute:f64,pub right_solute:f64,pub left_osmolarity:f64,pub right_osmolarity:f64,pub left_height:f64,pub right_height:f64,pub left_pressure:f64,pub right_pressure:f64,pub left_osmotic_pressure:f64,pub right_osmotic_pressure:f64,pub pressure_difference:f64,pub osmotic_difference:f64,pub driving_pressure:Option<f64>,pub raw_driving_pressure:f64,pub driving_error_scale:f64,pub delta_solvent_chemical_potential:Option<f64>,pub volume_flux:Option<f64>,pub direction:&'static str,pub validity:&'static str,pub limits:[f64;2]}
fn evaluate(p:&Params,q:f64)->Checked<State>{
 if !bounded(q,p.lo,p.hi){return Err("Transfer outside allowed volume/concentration domain")}
 let c=p.cfg;let l=c.left_volume-q;let r=c.right_volume+q;if l<p.floor_l||r<p.floor_r||exact_expansion([l,-p.a,-p.ae])<0.||exact_expansion([r,-p.b,-p.be])<0.{return Err("Rounded transfer violates domain")}
 let cl=p.a/l;let cr=p.b/r;let ol=p.rt*cl;let or=p.rt*cr;let(ap,ape)=product(p.a,r);let(al,ale)=product(p.ae,r);let(bp,bpe)=product(p.b,l);let(bl,ble)=product(p.be,l);let cd=exact_expansion([ap,ape,al,ale,-bp,-bpe,-bl,-ble])/(l*r);
 let hl=p.hl*l;let hr=p.hr*r;let hd=c.density*c.gravity/1e6*product_difference(l,c.right_area,r,c.left_area)/(c.left_area*c.right_area);
 let od=p.rt*cd;let pd=sum([p.ext,hd]);let raw=sum([p.ext,hd,-od]);
 let lr=sum([c.left_volume,-q,-l]);let rr=sum([c.right_volume,q,-r]);let ve=2.*(p.hl*lr.abs()+p.hr*rr.abs()+p.rt*(cl*lr.abs()/l+cr*rr.abs()/r));
 let error=64.*EPS*(p.ext.abs()+hd.abs()+od.abs())+ve;let resolved=error==0.||raw.abs()>error;let dp=resolved.then_some(raw);
 let direction=if !resolved{"unresolved"}else if raw>0.{"left-to-right"}else if raw<0.{"right-to-left"}else{"balanced-stored"};
 Ok(State{transfer:q,left_volume:l,right_volume:r,left_solute:c.left_solute,right_solute:c.right_solute,left_osmolarity:cl,right_osmolarity:cr,left_height:l/(1000.*c.left_area),right_height:r/(1000.*c.right_area),left_pressure:c.left_external_pressure+hl,right_pressure:c.right_external_pressure+hr,left_osmotic_pressure:ol,right_osmotic_pressure:or,pressure_difference:pd,osmotic_difference:od,driving_pressure:dp,raw_driving_pressure:raw,driving_error_scale:error,delta_solvent_chemical_potential:dp.map(|d|d*c.solvent_molar_volume),volume_flux:if c.permeability==0.{Some(0.)}else{dp.map(|d|d*c.permeability)},direction,validity:"ideal-dilute",limits:[p.lo,p.hi]})
}
pub fn osmotic_state(c:Config,transfer:f64)->Checked<State>{evaluate(&parameters(c)?,transfer)}
fn free_energy_between(p:&Params,a:State,b:State)->Option<f64>{
 let q=b.transfer-a.transfer;if q==0.{return Some(0.)}if q.abs()<1e-280{return None}
 let c=p.cfg;let lra=sum([c.left_volume,-a.transfer,-a.left_volume]);let rra=sum([c.right_volume,a.transfer,-a.right_volume]);let lrb=sum([c.left_volume,-b.transfer,-b.left_volume]);let rrb=sum([c.right_volume,b.transfer,-b.right_volume]);
 let ratio=|v:f64,w:f64,ev:f64,ew:f64,d:f64|if (d/v).abs()<0.5{(d/v).ln_1p()}else{sum([(w/v).ln(),(ew/w).ln_1p(),-(ev/v).ln_1p()])};
 let ll=ratio(a.left_volume,b.left_volume,lra,lrb,-q);let lr=ratio(a.right_volume,b.right_volume,rra,rrb,q);
 let hydro_a=c.density*c.gravity/1e6*sum([product_difference(a.left_volume,c.right_area,a.right_volume,c.left_area),lra*c.right_area,-rra*c.left_area])/(c.left_area*c.right_area);
 let(al,ale)=product(p.a,ll);let(br,bre)=product(p.b,lr);
 let terms=[-p.ext*q,-hydro_a*q,0.5*(p.hl+p.hr)*q*q,-p.rt*al,-p.rt*ale,-p.rt*p.ae*ll,-p.rt*br,-p.rt*bre,-p.rt*p.be*lr];let v=sum(terms);let er=64.*EPS*sum(terms.map(f64::abs));(er==0.||v.abs()>er).then_some(v)
}
pub fn osmotic_free_energy_change(c:Config,from:f64,to:f64)->Checked<Option<f64>>{let p=parameters(c)?;Ok(free_energy_between(&p,evaluate(&p,from)?,evaluate(&p,to)?))}
fn sign(s:State)->Option<i32>{s.driving_pressure.map(|d|if d>0.{1}else if d<0.{-1}else{0})}
#[derive(Clone,Copy,Debug)]
pub struct Equilibrium{pub status:&'static str,pub transfer:Option<f64>,pub state:Option<State>,pub bracket:[f64;2],pub iterations:u32}
pub fn osmotic_equilibrium(c:Config)->Checked<Equilibrium>{
 let p=parameters(c)?;let(lo0,hi0)=(p.lo,p.hi);let a=evaluate(&p,lo0)?;let b=evaluate(&p,hi0)?;let sa=sign(a);let sb=sign(b);
 let out=|status,t,s,bracket,iterations|Equilibrium{status,transfer:t,state:s,bracket,iterations};
 if p.hl==0.&&p.hr==0.&&p.a==0.&&p.b==0.&&p.ext==0.{return Ok(out("neutral",Some(0.),Some(evaluate(&p,0.)?),[lo0,hi0],0))}
 if sa==Some(-1){return Ok(out("lower-domain-limit",Some(lo0),Some(a),[lo0,lo0],0))}
 if sb==Some(1){return Ok(out("upper-domain-limit",Some(hi0),Some(b),[hi0,hi0],0))}
 if sa==Some(0){return Ok(out("balanced-stored",Some(lo0),Some(a),[lo0,lo0],0))}
 if sb==Some(0){return Ok(out("balanced-stored",Some(hi0),Some(b),[hi0,hi0],0))}
 if sa.is_none()||sb.is_none(){return Ok(out("balance-unresolved",None,None,[lo0,hi0],0))}
 let(mut lo,mut hi)=(lo0,hi0);
 for i in 1..=128{let m=lo+(hi-lo)/2.;let s=evaluate(&p,m)?;let z=sign(s);if z==Some(0){return Ok(out("balanced-stored",Some(m),Some(s),[m,m],i))}if z.is_none(){return Ok(out("balance-tolerance",Some(m),Some(s),[lo,hi],i))}if m==lo||m==hi{return Ok(out("bracket-resolution",Some(m),Some(s),[lo,hi],i))}if z==Some(1){lo=m}else{hi=m}}
 let m=lo+(hi-lo)/2.;Ok(out("bracket-resolution",Some(m),Some(evaluate(&p,m)?),[lo,hi],128))
}
#[derive(Clone,Copy,Debug)]
pub struct Step{pub status:&'static str,pub transfer:f64,pub state:State,pub elapsed:f64,pub iterations:u32,pub volume_change:f64,pub residual:f64,pub free_energy_change:Option<f64>}
pub fn advance_osmosis(c:Config,transfer:f64,dt:f64)->Checked<Step>{
 let p=parameters(c)?;let a=evaluate(&p,transfer)?;if !nonnegative(dt,1e6){return Err("Invalid time step")}
 let unchanged=|status,elapsed|Step{status,transfer,state:a,elapsed,iterations:0,volume_change:0.,residual:0.,free_energy_change:Some(0.)};
 if dt==0.||c.permeability==0.{return Ok(unchanged("no-transport",dt))}
 let dir=match sign(a){None=>return Ok(unchanged("balance-unresolved",0.)),Some(0)=>return Ok(unchanged("balanced-stored",dt)),Some(d)=>d};
 let gain=dt*c.permeability;if gain==0.{return Ok(unchanged("step-unresolved",0.))}
 let end=if dir>0{p.hi}else{p.lo};if end==transfer{return Ok(unchanged("domain-limit",0.))}
 let residual=|s:State|sum([s.transfer-transfer,-gain*s.raw_driving_pressure]);let err=|s:State|gain*s.driving_error_scale+64.*EPS*((s.transfer-transfer).abs()+(gain*s.raw_driving_pressure).abs())+2.*EPS*s.transfer.abs().max(transfer.abs())*(1.+gain*(p.hl+p.hr+p.rt*(s.left_osmolarity/s.left_volume+s.right_osmolarity/s.right_volume)));
 let edge=evaluate(&p,end)?;let f_edge=residual(edge);if dir as f64*f_edge < -err(edge){return Ok(unchanged("domain-limit",0.))}
 let(mut lo,mut hi)=(transfer.min(end),transfer.max(end));
 let accept=|s:State,i,f|{let dq=s.transfer-transfer;if f64::abs(f)>1e-8*dq.abs().max((gain*s.raw_driving_pressure).abs())||dq==0.||s.left_volume==a.left_volume&&s.right_volume==a.right_volume||sign(s)==Some(-dir){return unchanged("step-unresolved",0.)}let fe=free_energy_between(&p,a,s);if fe.is_some_and(|f|f>0.){return unchanged("step-unresolved",0.)}Step{status:"advanced",transfer:s.transfer,state:s,elapsed:dt,iterations:i,volume_change:dq,residual:f,free_energy_change:fe}};
 if f_edge.abs()<=err(edge){return Ok(accept(edge,0,f_edge))}
 for i in 1..=128{let m=lo+(hi-lo)/2.;let s=evaluate(&p,m)?;let f=residual(s);if f.abs()<=err(s){return Ok(accept(s,i,f))}if m==lo||m==hi{return Ok(unchanged("step-unresolved",0.))}if f<0.{lo=m}else{hi=m}}
 Ok(unchanged("step-unresolved",0.))
}
