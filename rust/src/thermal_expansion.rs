//! Stress-free thermal expansion, sourced atmospheric water density,
//! and bounded linear elastic illustrations. SI; temperatures K or explicit °C.
const EPS:f64=f64::EPSILON;
type Checked<T>=Result<T,&'static str>;
fn bounded(v:f64,a:f64,b:f64)->bool{v.is_finite()&&v>=a&&v<=b}
fn coef(v:f64,h:f64)->bool{v==0.||bounded(v.abs(),1e-30,h)}
fn size(x:f64)->bool{bounded(x,1e-12,1e12)}
fn sum(xs:impl IntoIterator<Item=f64>)->f64{let(mut s,mut c):(f64,f64)=(0.,0.);for x in xs{let t=s+x;c+=if s.abs()>=x.abs(){(s-t)+x}else{(x-t)+s};s=t}s+c}
fn product(a:f64,b:f64)->[f64;2]{let p=a*b;let sa=134217729.*a;let sb=134217729.*b;let ah=sa-(sa-a);let bh=sb-(sb-b);[p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh)]}
fn expansion(xs:impl IntoIterator<Item=f64>)->Vec<f64>{let mut e=Vec::new();for t in xs{let mut q=t;let mut next=Vec::new();for x in e{let s=q+x;let b=s-q;let r=(q-(s-b))+(x-b);if r!=0.{next.push(r)}q=s}if q!=0.{next.push(q)}e=next}e}
fn times(a:&[f64],b:&[f64])->Vec<f64>{expansion(a.iter().flat_map(|&x|b.iter().flat_map(move|&y|product(x,y))))}
fn expm1mx(x:f64)->f64{if x.abs()<0.02{let mut t=x*x/2.;let mut s=t;for k in 3..=12{t*=x/k as f64;s+=t}s}else{x.exp_m1()-x}}
fn guarded<const N:usize>(xs:[f64;N])->Option<f64>{let x=sum(xs);let sc=sum(xs.map(f64::abs));(sc==0.||x.abs()>64.*EPS*sc).then_some(x)}
#[derive(Clone,Copy,Debug)]pub struct Law{pub from:f64,pub to:f64,pub reference:f64,pub alpha0:f64,pub slope:f64}
#[derive(Clone,Debug)]pub struct LogStrain{pub law:Law,pub at_from:f64,pub at_to:f64,pub mean_coefficient:f64,pub delta_temperature:f64,pub log_strain:f64,log_terms:Vec<f64>}
pub fn thermal_log_strain(s:Law)->Checked<LogStrain>{
 if ![s.from,s.to,s.reference].iter().all(|&x|bounded(x,1.,2000.))||!coef(s.alpha0,0.01)||!coef(s.slope,1e-4){return Err("Invalid differential expansion law")}
 let coeff=|t|sum(expansion(std::iter::once(s.alpha0).chain(product(s.slope,t)).chain(product(-s.slope,s.reference))));
 let af=coeff(s.from);let at=coeff(s.to);if af.abs()>0.02||at.abs()>0.02{return Err("Coefficient leaves bounded illustrative domain")}
 let mean=expansion(std::iter::once(s.alpha0).chain(product(s.slope/2.,s.from)).chain(product(s.slope/2.,s.to)).chain(product(-s.slope,s.reference)));
 let de=expansion([s.to,-s.from]);let log_terms=times(&mean,&de);let x=sum(log_terms.iter().copied());if x.abs()>0.25{return Err("Log expansion exceeds model domain")}
 Ok(LogStrain{law:s,at_from:af,at_to:at,mean_coefficient:sum(mean),delta_temperature:sum(de),log_strain:x,log_terms})
}
pub fn typical_material_law(material:&str,from:f64,to:f64)->Checked<Law>{
 if ![from,to].iter().all(|&x|bounded(x,283.15,303.15)){return Err("Outside near-room modeling range")}
 let a=match material{"aluminum"=>23.1e-6,"steel"=>11.5e-6,"silicon"=>2.6e-6,"fused-silica"=>0.5e-6,_=>return Err("Unknown typical material")};Ok(Law{from,to,reference:293.15,alpha0:a,slope:0.})
}
#[derive(Clone,Copy,Debug)]pub struct Solid{pub log_strain:f64,pub delta_temperature:f64,pub alpha_at_from:f64,pub alpha_at_to:f64,pub mean_alpha:f64,pub length_ratio:f64,pub area_ratio:f64,pub volume_ratio:f64,pub length_fraction:f64,pub area_fraction:f64,pub volume_fraction:f64,pub length:f64,pub area:f64,pub volume:f64,pub length_change:f64,pub area_change:f64,pub volume_change:f64,pub density:f64,pub mass:f64,pub linear_approximation:f64,pub area_approximation:f64,pub volume_approximation:f64}
pub fn isotropic_solid_expansion(spec:Law,length0:f64,area0:f64,volume0:f64,density0:f64)->Checked<Solid>{
 if ![length0,area0,volume0,density0].into_iter().all(size){return Err("Invalid solid reference dimensions/density")}
 let l=thermal_log_strain(spec)?;let s=l.log_strain;let lf=s.exp_m1();let af=(2.*s).exp_m1();let vf=(3.*s).exp_m1();
 Ok(Solid{log_strain:s,delta_temperature:l.delta_temperature,alpha_at_from:l.at_from,alpha_at_to:l.at_to,mean_alpha:l.mean_coefficient,length_ratio:s.exp(),area_ratio:(2.*s).exp(),volume_ratio:(3.*s).exp(),length_fraction:lf,area_fraction:af,volume_fraction:vf,length:length0*s.exp(),area:area0*(2.*s).exp(),volume:volume0*(3.*s).exp(),length_change:length0*lf,area_change:area0*af,volume_change:volume0*vf,density:density0*(-3.*s).exp(),mass:density0*volume0,linear_approximation:s,area_approximation:2.*s,volume_approximation:3.*s})
}
#[derive(Clone,Copy,Debug)]pub struct Liquid{pub log_volume_ratio:f64,pub beta_at_from:f64,pub beta_at_to:f64,pub mean_beta:f64,pub volume_ratio:f64,pub volume_fraction:f64,pub volume:f64,pub volume_change:f64,pub density:f64,pub mass:f64,pub small_strain_approximation:f64}
/// Here Law.alpha0/slope mean *volumetric* beta coefficients, not linear.
pub fn volumetric_liquid_expansion(spec:Law,volume0:f64,density0:f64)->Checked<Liquid>{
 if !size(volume0)||!size(density0){return Err("Invalid liquid reference volume/density")}
 let l=thermal_log_strain(spec)?;let s=l.log_strain;let vf=s.exp_m1();Ok(Liquid{log_volume_ratio:s,beta_at_from:l.at_from,beta_at_to:l.at_to,mean_beta:l.mean_coefficient,volume_ratio:s.exp(),volume_fraction:vf,volume:volume0*s.exp(),volume_change:volume0*vf,density:density0*(-s).exp(),mass:volume0*density0,small_strain_approximation:s})
}
const TM:f64=3.983035;const AA:f64=301.797;const CC:f64=522528.9;const DD:f64=69.34881;const RHO:f64=999.97495;
#[derive(Clone,Copy,Debug)]pub struct Water{pub temperature_c:f64,pub density:f64,pub beta:f64,pub deficit_fraction:f64,pub maximum_density_temperature_c:f64,pub maximum_density:f64}
pub fn air_free_water_density(t:f64)->Checked<Water>{
 if !(t==0.||bounded(t,1e-30,40.)){return Err("Water reference is limited to 0–40 C")}
 let u=t-TM;let g=(t+AA)/(CC*(t+DD));let f=u*u*g;let df=u*(2.*g+u*(DD-AA)/(CC*(t+DD).powi(2)));Ok(Water{temperature_c:t,density:RHO*(1.-f),beta:df/(1.-f),deficit_fraction:f,maximum_density_temperature_c:TM,maximum_density:RHO})
}
#[derive(Clone,Copy,Debug)]pub struct WaterExpansion{pub from:Water,pub to:Water,pub volume0:f64,pub volume_ratio:Option<f64>,pub volume_fraction:Option<f64>,pub volume_change:Option<f64>,pub volume:Option<f64>,pub mass:f64}
pub fn air_free_water_expansion(from:f64,to:f64,volume0:f64)->Checked<WaterExpansion>{
 if !size(volume0){return Err("Invalid water reference volume")}
 let a=air_free_water_density(from)?;let b=air_free_water_density(to)?;let dt=to-from;let u=from-TM;let g=(to+AA)/(CC*(to+DD));let sym=sum(expansion([to,from,-TM,-TM]));let change=if dt==0.{Some(0.)}else{guarded([sym*g,u*u*(DD-AA)/(CC*(to+DD)*(from+DD))])};let vf=change.map(|c|dt*c/(1.-b.deficit_fraction));
 Ok(WaterExpansion{from:a,to:b,volume0,volume_ratio:vf.map(|x|1.+x),volume_fraction:vf,volume_change:vf.map(|x|volume0*x),volume:vf.map(|x|volume0*(1.+x)),mass:volume0*a.density})
}
fn fit(g:Option<f64>)->&'static str{match g{None=>"unresolved",Some(x)if x>0.=>"clear",Some(x)if x<0.=>"interference",_=>"touching-stored"}}
#[derive(Clone,Copy,Debug)]pub struct Fit{pub ball_diameter:f64,pub ring_diameter:f64,pub ball_change:f64,pub ring_change:f64,pub initial_clearance:f64,pub clearance:Option<f64>,pub fit:&'static str}
pub fn ball_and_ring_fit(ball:Law,bd:f64,ring:Law,rd:f64)->Checked<Fit>{
 if !size(bd)||!size(rd){return Err("Invalid ball/ring diameters")}let a=thermal_log_strain(ball)?;let b=thermal_log_strain(ring)?;let d=rd-bd;let diff=sum(expansion(b.log_terms.iter().copied().chain(a.log_terms.iter().map(|x|-x))));let g=guarded([d,rd*diff.exp_m1()]).map(|g|g*a.log_strain.exp());
 Ok(Fit{ball_diameter:bd*a.log_strain.exp(),ring_diameter:rd*b.log_strain.exp(),ball_change:bd*a.log_strain.exp_m1(),ring_change:rd*b.log_strain.exp_m1(),initial_clearance:d,clearance:g,fit:fit(g)})
}
#[derive(Clone,Copy,Debug)]pub struct Gap{pub left_change:f64,pub right_change:f64,pub clearance:Option<f64>,pub fit:&'static str}
pub fn expansion_gap(initial_gap:f64,left:Law,ll:f64,right:Law,rl:f64)->Checked<Gap>{
 if !bounded(initial_gap,0.,1e12)||!size(ll)||!size(rl){return Err("Invalid expansion gap geometry")}let l=ll*thermal_log_strain(left)?.log_strain.exp_m1();let r=rl*thermal_log_strain(right)?.log_strain.exp_m1();let g=guarded([initial_gap,-l,-r]);Ok(Gap{left_change:l,right_change:r,clearance:g,fit:fit(g)})
}
#[derive(Clone,Copy,Debug)]pub struct Stress{pub thermal_strain:f64,pub imposed_strain:f64,pub mechanical_strain:Option<f64>,pub stress:Option<f64>,pub energy_density:Option<f64>}
pub fn constrained_thermal_stress(spec:Law,young:f64,imposed:f64)->Checked<Stress>{
 if !bounded(young,1e3,1e13)||!bounded(imposed,-0.01,0.01){return Err("Invalid elastic constraint")}
 let th=thermal_log_strain(spec)?.log_strain.exp_m1();if th.abs()>0.01{return Err("Outside small-strain elastic model")}
 let m=guarded([imposed,-th]);if m.is_some_and(|x|x.abs()>0.01){return Err("Outside small mechanical strain model")}
 Ok(Stress{thermal_strain:th,imposed_strain:imposed,mechanical_strain:m,stress:m.map(|x|young*x),energy_density:m.map(|x|0.5*young*x*x)})
}
#[derive(Clone,Copy,Debug)]pub struct Layer{pub law:Law,pub thickness:f64,pub young:f64}
#[derive(Clone,Copy,Debug)]pub struct Bilayer{pub bottom_thermal_strain:f64,pub top_thermal_strain:f64,pub mismatch:f64,pub neutral_axis:f64,pub neutral_strain:Option<f64>,pub interface_strain:Option<f64>,pub curvature:f64,pub flexural_rigidity_per_width:f64,pub stresses:[f64;4],pub force_residual:f64,pub moment_residual:f64,pub tip_angle:f64,pub tip_x:f64,pub tip_y:f64,pub bend_radius:Option<f64>}
pub fn bimetal_free_beam(bottom:Layer,top:Layer,length:f64)->Checked<Bilayer>{
 if !size(length)||![bottom,top].iter().all(|s|bounded(s.thickness,1e-8,1.)&&bounded(s.young,1e3,1e13)){return Err("Invalid bilayer beam geometry")}
 let l=thermal_log_strain(bottom.law)?;let r=thermal_log_strain(top.law)?;let e1=l.log_strain.exp_m1();let e2=r.log_strain.exp_m1();if e1.abs()>0.01||e2.abs()>0.01{return Err("Outside small thermal strain model")}
 let mismatch=l.log_strain.exp()*sum(expansion(r.log_terms.iter().copied().chain(l.log_terms.iter().map(|x|-x)))).exp_m1();
 let(t1,t2,e_1,e_2)=(bottom.thickness,top.thickness,bottom.young,top.young);let w1=e_1*t1;let w2=e_2*t2;let a=w1+w2;let z1=-t1/2.;let z2=t2/2.;let sep=z2-z1;let w1terms=product(e_1,t1);let w2terms=product(e_2,t2);let zb=sum(expansion(times(&w1terms,&[z1]).into_iter().chain(times(&w2terms,&[z2]))))/a;let pair=w1*w2/a;let ei=w1*t1*t1/12.+w2*t2*t2/12.+pair*sep*sep;let k=pair*sep*mismatch/ei;let linear=sum(expansion(times(&w1terms,&l.log_terms).into_iter().chain(times(&w2terms,&r.log_terms))));let rem=sum(expansion(times(&w1terms,&[expm1mx(l.log_strain)]).into_iter().chain(times(&w2terms,&[expm1mx(r.log_strain)]))));let ns=guarded([linear,rem]).map(|n|n/a);let es=ns.and_then(|n|guarded([n,-k*zb]));
 let m1=|z|sum([w2/a*mismatch,k*(z-zb)]);let m2=|z|sum([-w1/a*mismatch,k*(z-zb)]);let m=[m1(-t1),m1(0.),m2(0.),m2(t2)];let angle=k*length;
 if m.iter().any(|x|x.abs()>0.01)||angle.abs()>std::f64::consts::PI/2.{return Err("Outside small-strain/bounded beam arc model")}
 let force=sum([w1*m1(z1),w2*m2(z2)]);let moment=sum([w1*(m1(z1)*z1+k*t1*t1/12.),w2*(m2(z2)*z2+k*t2*t2/12.)]);
 Ok(Bilayer{bottom_thermal_strain:e1,top_thermal_strain:e2,mismatch,neutral_axis:zb,neutral_strain:ns,interface_strain:es,curvature:k,flexural_rigidity_per_width:ei,stresses:[e_1*m[0],e_1*m[1],e_2*m[2],e_2*m[3]],force_residual:force,moment_residual:moment,tip_angle:angle,tip_x:if angle==0.{length}else{length*angle.sin()/angle},tip_y:if angle==0.{0.}else{length*2.*(angle/2.).sin().powi(2)/angle},bend_radius:(k!=0.).then(||1./k.abs())})
}
#[derive(Clone,Copy,Debug)]pub struct BondRow{pub x:f64,pub energy_left:f64,pub energy_right:f64,pub left_weight:f64,pub right_weight:f64}
#[derive(Clone,Debug)]pub struct Bond{pub temperature:f64,pub quadratic:f64,pub cubic:f64,pub quartic:f64,pub span:f64,pub pairs:usize,pub dx:f64,pub mean:f64,pub variance:f64,pub second_moment:f64,pub log_coordinate_integral:f64,pub edge_relative:f64,pub mesh_scale:f64,pub status:&'static str,pub rows:Vec<BondRow>}
pub fn anharmonic_bond_reference(quadratic:f64,cubic:f64,quartic:f64,temperature:f64,span:f64,pairs:usize)->Checked<Bond>{
 if !bounded(quadratic,0.001,1e6)||!bounded(quartic,0.001,1e6)||!coef(cubic,1e6)||!bounded(temperature,1.,1e4)||!bounded(span,0.1,10.)||!(64..=1024).contains(&pairs)||9.*cubic*cubic>=32.*quadratic*quartic*(1.-64.*EPS){return Err("Expected bounded confining single-well potential")}
 let dx=span/pairs as f64;let mut rows=Vec::with_capacity(pairs);let mut weights=vec![1.];let mut odd=Vec::new();let mut second=Vec::new();
 for j in 1..=pairs{let x=j as f64*dx;let even=quadratic*x*x+quartic*x.powi(4);let o=cubic*x.powi(3);let min=even-o.abs();if min<0.{return Err("Potential outside single-well guard")}let w=(-min/temperature).exp();let gap=2.*o.abs()/temperature;let other=w*(-gap).exp();let mult=if j==pairs{0.5}else{1.};let(left,right)=if cubic>=0.{(w,other)}else{(other,w)};rows.push(BondRow{x,energy_left:even-o,energy_right:even+o,left_weight:mult*left,right_weight:mult*right});weights.push(mult*(left+right));odd.push(-cubic.signum()*x*mult*w*(-(-gap).exp_m1()));second.push(x*x*mult*(left+right));}
 let z=sum(weights.iter().copied());let mean=sum(odd)/z;let variance=sum(std::iter::once(mean*mean).chain(rows.iter().map(|r|r.left_weight*(-r.x-mean).powi(2)+r.right_weight*(r.x-mean).powi(2))))/z;let edge=rows.last().unwrap();let er=2.*edge.left_weight.max(edge.right_weight);let mesh_scale=dx*(quadratic/temperature).sqrt().max((quartic/temperature).powf(0.25)).max((cubic.abs()/temperature).cbrt());let status=if mesh_scale>0.25||sum(weights[1..].iter().copied())<1e-10{"grid-under-resolved"}else if er>(-12f64).exp(){"boundary-significant"}else{"finite-grid"};Ok(Bond{temperature,quadratic,cubic,quartic,span,pairs,dx,mean,variance,second_moment:sum(second)/z,log_coordinate_integral:(dx*z).ln(),edge_relative:er,mesh_scale,status,rows})
}
