//! Vertical loose-displacer gamma, ideal-isothermal and separate prescribed
//! finite-rate one-bulk-temperature air reference. SI metres, L, kPa, J, mol, s.
use crate::cycles::{gamma_slider,gamma_two_zone_pressure};
use crate::gas::R;
const TURN:f64=2.*std::f64::consts::PI;
const EPS:f64=f64::EPSILON;
type Checked<T>=Result<T,&'static str>;
fn bounded(x:f64,a:f64,b:f64)->bool{x.is_finite()&&x>=a&&x<=b}
fn nonnegative(x:f64,max:f64)->bool{x==0.||bounded(x,1e-10,max)}
#[derive(Clone,Copy,Debug,Default)]struct Acc{s:f64,c:f64}
impl Acc{fn add(&mut self,x:f64){let t=self.s+x;self.c+=if self.s.abs()>=x.abs(){(self.s-t)+x}else{(x-t)+self.s};self.s=t}fn value(self)->f64{self.s+self.c}}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let mut a=Acc::default();for x in xs{a.add(x)}a.value()}
#[derive(Clone,Copy,Debug)]
pub struct Geometry{pub chamber_radius:f64,pub displacer_radius:f64,pub displacer_thickness:f64,pub hot_clearance:f64,pub cold_clearance:f64,pub displacer_crank:f64,pub displacer_rod:f64,pub power_radius:f64,pub power_crank:f64,pub power_rod:f64,pub power_clearance:f64,pub duct_volume:f64}
impl Default for Geometry{fn default()->Self{Self{chamber_radius:0.04,displacer_radius:0.0395,displacer_thickness:0.003,hot_clearance:0.001,cold_clearance:0.001,displacer_crank:0.0015,displacer_rod:0.02,power_radius:0.006,power_crank:0.0015,power_rod:0.02,power_clearance:0.002,duct_volume:0.0005}}}
#[derive(Clone,Copy)]struct Geo{g:Geometry,chamber_area:f64,power_area:f64,annular_volume:f64,chamber_volume:f64}
fn geometry(g:Geometry)->Checked<Geo>{
 if !bounded(g.chamber_radius,0.005,0.25)||!bounded(g.displacer_radius,0.001,g.chamber_radius-1e-6)||!bounded(g.displacer_thickness,1e-4,0.02)||![g.hot_clearance,g.cold_clearance,g.power_clearance].iter().all(|&x|bounded(x,1e-5,0.03))||![g.displacer_crank,g.power_crank].iter().all(|&x|bounded(x,1e-5,0.02))||!bounded(g.displacer_rod,1.01*g.displacer_crank,0.5f64.min(100.*g.displacer_crank))||!bounded(g.power_rod,1.01*g.power_crank,0.5f64.min(100.*g.power_crank))||!bounded(g.power_radius,0.0005,0.05)||!bounded(g.duct_volume,0.,0.1){return Err("Invalid bounded pancake geometry")}
 let ca=std::f64::consts::PI*g.chamber_radius*g.chamber_radius*1000.;let pa=std::f64::consts::PI*g.power_radius*g.power_radius*1000.;
 let av=std::f64::consts::PI*(g.chamber_radius-g.displacer_radius)*(g.chamber_radius+g.displacer_radius)*g.displacer_thickness*1000.;let cv=ca*(g.hot_clearance+g.cold_clearance+2.*g.displacer_crank)+av+g.duct_volume;
 Ok(Geo{g,chamber_area:ca,power_area:pa,annular_volume:av,chamber_volume:cv})
}
#[derive(Clone,Copy,Debug)]pub struct Frame{pub angle:f64,pub power:f64,pub displacer:f64,pub hot_gap:f64,pub cold_gap:f64,pub power_gap:f64,pub hot_volume:f64,pub cold_chamber_volume:f64,pub power_volume:f64,pub annular_volume:f64,pub duct_volume:f64,pub total_volume:f64,pub cold_volume:f64,pub d_hot_volume:f64,pub d_cold_volume:f64,pub d_total_volume:f64,pub hot_contact_fraction:f64,pub cold_contact_fraction:f64}
fn at_geometry(g:Geo,theta:f64,lead:f64)->Frame{
 let c=g.g;let[p,dp]=gamma_slider(theta,c.power_rod,c.power_crank);let[d,dd]=gamma_slider(theta+lead,c.displacer_rod,c.displacer_crank);
 let hg=c.hot_clearance+2.*c.displacer_crank*d;let cg=c.cold_clearance+2.*c.displacer_crank*(1.-d);let pg=c.power_clearance+2.*c.power_crank*p;
 let hv=g.chamber_area*hg;let ccv=g.chamber_area*cg;let pv=g.power_area*pg;let tv=g.chamber_volume+pv;let cv=ccv+g.annular_volume+c.duct_volume+pv;
 let dh=2.*c.displacer_crank*g.chamber_area*dd;let dv=2.*c.power_crank*g.power_area*dp;let fh=hv/(hv+ccv);
 Frame{angle:theta,power:p,displacer:d,hot_gap:hg,cold_gap:cg,power_gap:pg,hot_volume:hv,cold_chamber_volume:ccv,power_volume:pv,annular_volume:g.annular_volume,duct_volume:c.duct_volume,total_volume:tv,cold_volume:cv,d_hot_volume:dh,d_cold_volume:dv-dh,d_total_volume:dv,hot_contact_fraction:fh,cold_contact_fraction:1.-fh}
}
fn phase(deg:f64)->Checked<f64>{if !bounded(deg,-180.,180.){Err("Crank lead outside -180..180 degrees")}else{Ok(deg.to_radians())}}
pub fn pancake_gamma_geometry(g:Geometry,lead:f64,angle:f64)->Checked<Frame>{if !bounded(angle,0.,360.){return Err("Angle outside 0..360 degrees")}Ok(at_geometry(geometry(g)?,if angle==360.{0.}else{angle.to_radians()},phase(lead)?))}
#[derive(Clone,Copy,Debug)]pub struct Settings{pub geometry:Geometry,pub lead:f64,pub hot:f64,pub cold:f64,pub n:f64}
impl Default for Settings{fn default()->Self{Self{geometry:Geometry::default(),lead:90.,hot:330.,cold:300.,n:0.001}}}
#[derive(Clone,Copy)]struct Params{g:Geo,lead:f64,s:Settings,k:f64}
fn setup(s:Settings)->Checked<Params>{if !bounded(s.hot,250.,450.)||!bounded(s.cold,250.,450.)||s.hot<s.cold||!bounded(s.n,1e-6,1.){return Err("Invalid low-temperature gamma reservoirs/charge")}Ok(Params{g:geometry(s.geometry)?,lead:phase(s.lead)?,s,k:s.n*R})}
#[derive(Clone,Copy,Debug)]pub struct IsothermalState{pub geom:Frame,pub p:f64,pub t:f64,pub hot_temperature:f64,pub cold_temperature:f64,pub hot_moles:f64,pub cold_moles:f64,pub d_hot_moles:f64,pub work_per_radian:f64,pub hot_expansion_per_radian:f64}
fn two_zone(p:Params,theta:f64)->IsothermalState{
 let g=at_geometry(p.g,theta,p.lead);let hot=p.s.hot;let cold=p.s.cold;let pressure=gamma_two_zone_pressure(p.k,g.hot_volume,g.cold_volume,hot,cold);
 let nh=pressure*g.hot_volume/(R*hot);let nc=pressure*g.cold_volume/(R*cold);let t=pressure*g.total_volume/p.k;let d=g.hot_volume/hot+g.cold_volume/cold;let dh=p.s.n*(g.d_hot_volume*g.cold_volume-g.hot_volume*g.d_cold_volume)/(hot*cold*d*d);
 IsothermalState{geom:g,p:pressure,t,hot_temperature:hot,cold_temperature:cold,hot_moles:nh,cold_moles:nc,d_hot_moles:dh,work_per_radian:pressure*g.d_total_volume,hot_expansion_per_radian:pressure*g.d_hot_volume}
}
pub fn pancake_gamma_isothermal_state(s:Settings,angle:f64)->Checked<IsothermalState>{if !bounded(angle,0.,360.){return Err("Angle outside 0..360 degrees")}Ok(two_zone(setup(s)?,if angle==360.{0.}else{angle.to_radians()}))}
struct Integral{raw_work:f64,qh:Option<f64>,raw_qh:f64,scale:f64}
fn ideal_integral(p:Params,n:usize)->Integral{let h=TURN/n as f64;let(mut work,mut hot,mut abs)=(Acc::default(),Acc::default(),Acc::default());for i in 0..=n{let s=two_zone(p,if i==n{0.}else{i as f64*h});let w=if i==0||i==n{1.}else if i%2==1{4.}else{2.};work.add(w*s.work_per_radian);hot.add(w*s.hot_expansion_per_radian);abs.add(w*s.hot_expansion_per_radian.abs())}let raw_qh=hot.value()*h/3.;let scale=abs.value()*h/3.;let qh=if p.s.lead==0.||p.s.lead.abs()==180.{Some(0.)}else if raw_qh.abs()<=64.*EPS*scale{None}else{Some(raw_qh)};Integral{raw_work:work.value()*h/3.,qh,raw_qh,scale}}
fn panel_count(n:usize)->Checked<()>{if !(64..=2048).contains(&n)||n%2!=0{Err("Invalid even panel count")}else{Ok(())}}
#[derive(Clone,Debug)]pub struct IsothermalCycle{pub mode:&'static str,pub panels:usize,pub w:Option<f64>,pub qh:Option<f64>,pub qc:Option<f64>,pub raw_work:f64,pub heat_discrepancy:f64,pub integration_residual:Option<f64>,pub carnot:f64,pub efficiency:Option<f64>,pub convergence:&'static str,pub states:Vec<IsothermalState>}
pub fn pancake_gamma_isothermal_cycle(s:Settings,n:usize)->Checked<IsothermalCycle>{
 panel_count(n)?;let p=setup(s)?;let a=ideal_integral(p,n);let b=ideal_integral(p,2*n);let carnot=(s.hot-s.cold)/s.hot;let w=if s.hot==s.cold||s.lead==0.||s.lead.abs()==180.{Some(0.)}else{b.qh.map(|q|carnot*q)};let discrepancy=(b.raw_qh-a.raw_qh).abs();let residual=w.map(|w|b.raw_work-w);
 let states=(0..=2*n).map(|i|{let theta=i as f64*TURN/(2*n) as f64;let mut r=two_zone(p,if i==2*n{0.}else{theta});r.geom.angle=theta;r}).collect();
 let conv=discrepancy<=1e-8*b.scale.max(1e-30)&&residual.is_some_and(|x|x.abs()<=1e-8*b.scale.max(1e-30));
 Ok(IsothermalCycle{mode:"two-zone-isothermal-perfect-regeneration",panels:2*n,w,qh:b.qh,qc:w.zip(b.qh).map(|(w,q)|w-q),raw_work:b.raw_work,heat_discrepancy:discrepancy,integration_residual:residual,carnot,efficiency:w.zip(b.qh).filter(|(w,q)|*w>0.&&*q>0.).map(|_|carnot),convergence:if conv{"resolved"}else{"refine-or-unresolved"},states})
}

const G8:[(f64,f64);8]=[(0.019855071751231912,0.050614268145188532),(0.10166676129318664,0.11119051722668721),(0.2372337950418355,0.15685332293894344),(0.40828267875217511,0.18134189168918083),(0.59171732124782483,0.18134189168918083),(0.7627662049581645,0.15685332293894344),(0.89833323870681336,0.11119051722668721),(0.98014492824876809,0.050614268145188532)];
const G16:[(f64,f64);16]=[(0.0052995325041750307,0.013576229705877088),(0.0277124884633837,0.031126761969323728),(0.067184398806084122,0.047579255841246303),(0.1222977958224985,0.062314485627767036),(0.19106187779867811,0.074797994408288354),(0.27099161117138632,0.084578259697501323),(0.35919822461037054,0.09130170752246182),(0.45249374508118129,0.09472530522753432),(0.54750625491881877,0.09472530522753432),(0.64080177538962946,0.09130170752246182),(0.72900838882861363,0.084578259697501323),(0.80893812220132189,0.074797994408288354),(0.87770220417750155,0.062314485627767036),(0.93281560119391593,0.047579255841246303),(0.9722875115366163,0.031126761969323728),(0.99470046749582497,0.013576229705877088)];
fn phi(z:f64)->(f64,f64){if z.abs()<0.01{let(mut p1,mut p2,mut t1,mut t2)=(1.,0.5,1.,0.5);for k in 1..=10{t1*=-z/(k+1) as f64;t2*=-z/(k+2) as f64;p1+=t1;p2+=t2}(p1,p2)}else{let p1=-(-z).exp_m1()/z;(p1,(1.-p1)/z)}}
fn log_ratio(a:f64,b:f64)->f64{let x=(b-a)/a;if x.abs()<0.5{x.ln_1p()}else{(b/a).ln()}}
#[derive(Clone,Copy,Debug)]pub struct Thermal{pub rpm:f64,pub hot_conductance:f64,pub cold_conductance:f64,pub leak_conductance:f64,pub insulated_initial_temperature:Option<f64>}
impl Default for Thermal{fn default()->Self{Self{rpm:60.,hot_conductance:0.1,cold_conductance:0.1,leak_conductance:0.,insulated_initial_temperature:None}}}
#[derive(Clone,Copy)]struct FParams{p:Params,t:Thermal,period:f64,capacity:f64,initial_insulated:f64}
fn finite_setup(s:Settings,t:Thermal)->Checked<FParams>{let p=setup(s)?;let ins=t.insulated_initial_temperature.unwrap_or((s.hot+s.cold)/2.);
 if !bounded(t.rpm,1.,600.)||![t.hot_conductance,t.cold_conductance,t.leak_conductance].iter().all(|&v|nonnegative(v,1000.))||!bounded(ins,1.,1e4){return Err("Invalid gamma thermal drive/contact settings")}
 Ok(FParams{p,t,period:60./t.rpm,capacity:2.5*p.k,initial_insulated:ins})}
#[derive(Clone,Copy)]struct Panel{a0:Frame,a1:Frame,a:f64,b:f64,bh:f64,bc:f64,z:f64,p1:f64,p2:f64,source:f64,scale1:f64,eb:f64,add:f64}
fn plan(p:FParams,n:usize)->Checked<(Vec<Panel>,f64,f64)>{
 let h=TURN/n as f64;let dt=p.period/n as f64;let geo=(0..=n).map(|i|at_geometry(p.p.g,if i==n{0.}else{i as f64*h},p.p.lead)).collect::<Vec<_>>();let v0=geo[0].total_volume;let mut panels=Vec::with_capacity(n);let mut bsum=Acc::default();let mut added=0.;
 for i in 0..n{let a0=geo[i];let a1=geo[i+1];let mid=at_geometry(p.p.g,(i as f64+0.5)*h,p.p.lead);let l=log_ratio(a0.total_volume,a1.total_volume);let a=l/2.5;let bh=p.t.hot_conductance*mid.hot_contact_fraction*dt/p.capacity;let bc=p.t.cold_conductance*mid.cold_contact_fraction*dt/p.capacity;let b=bh+bc;let z=sum([a,b]);if b>20.{return Err("Thermal panel too stiff; refine panels or reduce conductance/rate ratio")}
 let(p1,p2)=phi(z);let source=sum([bh*p.p.s.hot,bc*p.p.s.cold]);let scale1=(a1.total_volume/v0).powf(1./2.5);let eb=(-b).exp();let add=source*p1*scale1;
 panels.push(Panel{a0,a1,a,b,bh,bc,z,p1,p2,source,scale1,eb,add});bsum.add(b);added=eb*added+add;}
 let b=bsum.value();let initial=if b==0.{p.initial_insulated}else{added/(-(-b).exp_m1())};if !bounded(initial,1.,1e4){return Err("Periodic bulk temperature outside reference domain")}Ok((panels,initial,b))
}
fn entropy_panel(p:FParams,s:Panel,t0:f64,temp_error:f64)->Option<(f64,f64)>{
 if s.b==0.{return Some((0.,0.))}
 let hot=p.p.s.hot;let cold=p.p.s.cold;
 let rule=|nodes:&[(f64,f64)]|{let(mut v,mut error)=(0.,0.);for &(u,w)in nodes{let(p1,_)=phi(s.z*u);let e=(-s.z*u).exp();let t=t0*e+s.source*u*p1;
 let ht=[(hot-t0)*e,u*s.a*hot*p1,u*s.bc*(hot-cold)*p1];let ct=[(cold-t0)*e,u*s.a*cold*p1,u*s.bh*(cold-hot)*p1];let hg=sum(ht);let cg=sum(ct);let he=temp_error*e+64.*EPS*sum(ht.map(f64::abs));let ce=temp_error*e+64.*EPS*sum(ct.map(f64::abs));
 v+=w*(s.bh*hg*hg/(t*hot)+s.bc*cg*cg/(t*cold));error+=w*(s.bh*(2.*hg.abs()*he+he*he)/(t*hot)+s.bc*(2.*cg.abs()*ce+ce*ce)/(t*cold))}
 (p.capacity*v,p.capacity*error)};
 let(fine,err)=rule(&G16);let(coarse,_)=rule(&G8);(fine.is_finite()&&fine>=0.&&(fine-coarse).abs()<=1e-8*fine.max(1e-300)&&err<=1e-3*fine.max(1e-300)).then_some((fine,err+(fine-coarse).abs()))
}
#[derive(Clone,Copy,Debug)]pub struct BulkState{pub geom:Frame,pub angle:f64,pub time:f64,pub p:f64,pub t:f64,pub hot_moles:f64,pub cold_moles:f64,pub u:f64,pub d_hot_moles:f64,pub hot_heat_rate:f64,pub cold_heat_rate:f64,pub work_rate:f64}
fn bulk(p:FParams,g:Frame,t:f64,theta:f64,time:f64)->BulkState{let pressure=p.p.k*t/g.total_volume;BulkState{geom:g,angle:theta,time,p:pressure,t,hot_moles:p.p.s.n*g.hot_volume/g.total_volume,cold_moles:p.p.s.n*g.cold_volume/g.total_volume,u:p.capacity*t,d_hot_moles:p.p.s.n*(g.d_hot_volume*g.total_volume-g.hot_volume*g.d_total_volume)/g.total_volume.powi(2),hot_heat_rate:p.t.hot_conductance*g.hot_contact_fraction*(p.p.s.hot-t),cold_heat_rate:p.t.cold_conductance*g.cold_contact_fraction*(p.p.s.cold-t),work_rate:pressure*g.d_total_volume*TURN/p.period}}
#[derive(Clone,Copy,Debug)]pub struct Point{pub state:BulkState,pub w:f64,pub qh:f64,pub qc:f64,pub du:f64,pub entropy_production:Option<f64>}
#[derive(Clone,Debug)]pub struct BulkCycle{pub initial_t:f64,pub final_t:f64,pub min_temperature:f64,pub max_temperature:f64,pub total_b:f64,pub gas_qh:Option<f64>,pub gas_qc:Option<f64>,pub qh:Option<f64>,pub qc:Option<f64>,pub raw_gas_qh:f64,pub raw_gas_qc:f64,pub raw_work:f64,pub thermodynamic_work:Option<f64>,pub work:Option<f64>,pub gas_entropy:Option<f64>,pub entropy_production:Option<f64>,pub entropy_ledger:f64,pub energy_residual:f64,pub period_energy_residual:f64,pub temperature_closure:f64,pub delta_u:f64,pub delta_u_ledger:f64,pub delta_s_gas:f64,pub work_discrepancy:Option<f64>,pub direct_leak_heat:f64,pub leak_entropy:f64,pub gross_energy:f64,pub closure:bool,pub points:Vec<Point>}
fn run(p:FParams,n:usize,trace:bool)->Checked<BulkCycle>{
 let(panels,initial,total_b)=plan(p,n)?;let(mut w,mut h,mut c,mut d,mut entropy,mut gross)=(Acc::default(),Acc::default(),Acc::default(),Acc::default(),Acc::default(),Acc::default());let(mut y,mut t,mut min,mut max)=(initial,initial,initial,initial);let mut er=true;let mut points=Vec::new();
 if trace{points.push(Point{state:bulk(p,panels[0].a0,initial,0.,0.),w:0.,qh:0.,qc:0.,du:0.,entropy_production:Some(0.)})}
 let hot=p.p.s.hot;let cold=p.p.s.cold;let temp_error=64.*EPS*(n+1) as f64*initial.max(hot);let(mut heat_error_h,mut heat_error_c,mut entropy_error)=(Acc::default(),Acc::default(),Acc::default());
 for(i,s)in panels.iter().copied().enumerate(){let t0=t;let dy=sum([(-s.b).exp_m1()*y,s.add]);y=if dy.abs()<0.5*y{y+dy}else{s.eb*y+s.add};t=y/s.scale1;
 if !bounded(t,1.,1e4){return Err("Bulk temperature leaves reference domain")}min=min.min(t);max=max.max(t);
 let avg=sum([t0*s.p1,s.source*s.p2]);let work=p.capacity*s.a*avg;let du=p.capacity*sum([s.bh*(hot-t0),s.bc*(cold-t0),-s.a*t0])*s.p1;
 let qh=p.capacity*s.bh*sum([(hot-t0)*s.p1,(s.a*hot+s.bc*(hot-cold))*s.p2]);let qc=p.capacity*s.bc*sum([(cold-t0)*s.p1,(s.a*cold+s.bh*(cold-hot))*s.p2]);let sp=entropy_panel(p,s,t0,temp_error);heat_error_h.add(p.capacity*s.bh*temp_error*s.p1.abs());heat_error_c.add(p.capacity*s.bc*temp_error*s.p1.abs());
 if let Some((v,e))=sp{entropy.add(v);entropy_error.add(e)}else{er=false}w.add(work);h.add(qh);c.add(qc);d.add(du);gross.add(work.abs()+qh.abs()+qc.abs()+du.abs());
 if trace{let f=(i+1)as f64/n as f64;points.push(Point{state:bulk(p,s.a1,t,f*TURN,f*p.period),w:w.value(),qh:h.value(),qc:c.value(),du:d.value(),entropy_production:er.then(||entropy.value())})}
 }
 let raw_gh=h.value();let raw_gc=c.value();let raw=w.value();let du=d.value();let se=er.then(||entropy.value());let delta_u=p.capacity*(t-initial);let delta_s=p.capacity*log_ratio(initial,t);let energy_residual=sum([du,-raw_gh,-raw_gc,raw]);let tc=t-initial;let entropy_ledger=sum([delta_s,-raw_gh/hot,-raw_gc/cold]);
 let carnot=(hot-cold)/hot;let scale=gross.value();let eh=heat_error_h.value()+64.*EPS*scale;let ec=heat_error_c.value()+64.*EPS*scale;
 let leak=p.t.leak_conductance*(hot-cold)*p.period;let le=p.t.leak_conductance*p.period*(hot-cold).powi(2)/(hot*cold);
 let mut gh=if p.t.hot_conductance==0.{Some(0.)}else{(raw_gh.abs()*1e-3>eh).then_some(raw_gh)};
 let mut gc=if p.t.cold_conductance==0.{Some(0.)}else{(raw_gc.abs()*1e-3>ec).then_some(raw_gc)};
 let mut tw=None;
 if total_b==0.{gh=Some(0.);gc=Some(0.);tw=Some(0.)}
 else if let Some(s)=se{
  if p.t.cold_conductance==0.{tw=Some(-hot*s);gh=tw;gc=Some(0.)}
  else if p.t.hot_conductance==0.{tw=Some(-cold*s);gh=Some(0.);gc=tw}
  else if let Some(q)=gh{let ent_term=cold*s;let heat_term=carnot*q;let candidate=sum([heat_term,-ent_term]);if carnot==0.||candidate.abs()*1e-3>carnot*eh+cold*entropy_error.value()+64.*EPS*scale{tw=Some(candidate)}}
 }
 let resid=tw.map(|x|raw-x);let period_energy_residual=du-delta_u;
 let closure=tw.is_some()&&gh.is_some()&&gc.is_some()&&tc.abs()<=1e-10*initial&&energy_residual.abs()<=1e-10*scale.max(1e-30)&&period_energy_residual.abs()<=1e-10*scale.max(1e-30)+p.capacity*temp_error&&resid.is_some_and(|x|x.abs()<=1e-8*scale.max(1e-30)+eh+ec)&&gh.zip(gc).zip(tw).is_some_and(|((h,c),w)|(h+c-w).abs()<=1e-8*scale.max(1e-30)+eh+ec);
 Ok(BulkCycle{initial_t:initial,final_t:t,min_temperature:min,max_temperature:max,total_b,gas_qh:gh,gas_qc:gc,qh:gh.map(|x|x+leak),qc:gc.map(|x|x-leak),raw_gas_qh:raw_gh,raw_gas_qc:raw_gc,raw_work:raw,thermodynamic_work:tw,work:if closure{tw}else{None},gas_entropy:se,entropy_production:se.map(|x|x+le),entropy_ledger,energy_residual,period_energy_residual,temperature_closure:tc,delta_u,delta_u_ledger:du,delta_s_gas:delta_s,work_discrepancy:resid,direct_leak_heat:leak,leak_entropy:le,gross_energy:scale,closure,points})
}
#[derive(Clone,Debug)]pub struct FiniteCycle{pub mode:&'static str,pub panels:usize,pub rpm:f64,pub period:f64,pub heat_capacity:f64,pub hot:f64,pub cold:f64,pub carnot:f64,pub cycle:BulkCycle,pub work_difference:Option<f64>,pub heat_difference:Option<f64>,pub convergence:&'static str,pub efficiency:Option<f64>,pub mechanical_dynamics:&'static str}
pub fn pancake_gamma_finite_cycle(s:Settings,t:Thermal,n:usize)->Checked<FiniteCycle>{
 panel_count(n)?;let p=finite_setup(s,t)?;let coarse=run(p,n,false)?;let fine=run(p,2*n,true)?;let scale=fine.gross_energy.max(1e-30);let wd=coarse.work.zip(fine.work).map(|(a,b)|(b-a).abs());let hd=fine.gas_qh.zip(coarse.gas_qh).zip(fine.gas_qc.zip(coarse.gas_qc)).map(|((a,b),(c,d))|(a-b).abs().max((c-d).abs()));
 let conv=fine.closure&&coarse.closure&&wd.is_some_and(|d|d<=1e-3*fine.work.unwrap().abs().max(coarse.work.unwrap().abs())+1e-12*scale)&&hd.is_some_and(|x|x<=1e-5*scale);
 let carnot=(s.hot-s.cold)/s.hot;let efficiency=if conv{fine.work.zip(fine.qh).filter(|&(w,q)|w>0.&&q>0.&&w/q<=carnot+64.*EPS).map(|(w,q)|w/q)}else{None};
 Ok(FiniteCycle{mode:"finite-rate-prescribed-bulk-air",panels:2*n,rpm:t.rpm,period:p.period,heat_capacity:p.capacity,hot:s.hot,cold:s.cold,carnot,cycle:fine,work_difference:wd,heat_difference:hd,convergence:if conv{"resolved"}else{"refine-or-unresolved"},efficiency,mechanical_dynamics:"prescribed-crank-only"})
}
