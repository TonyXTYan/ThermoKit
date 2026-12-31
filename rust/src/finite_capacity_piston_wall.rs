//! Constant logarithmic-volume rate, monatomic gas + finite wall + ambient bath.
const R:f64=8.31446261815324;
const E:f64=8192.0*f64::EPSILON;
const N:usize=6;
type Mat=[[f64;N];N];
#[derive(Clone,Copy,Debug)]pub struct FiniteWallInput{pub n:f64,pub volume0:f64,pub volume1:f64,pub gas_temperature:f64,pub wall_temperature:f64,pub ambient_temperature:f64,pub wall_capacity:f64,pub gas_wall_conductance:f64,pub wall_bath_conductance:f64,pub duration:f64}
#[derive(Clone,Copy,Debug)]pub struct SignedValue{pub raw:f64,pub value:Option<f64>,pub error_estimate:f64}
#[derive(Clone,Debug)]pub struct FiniteWallResult{pub gas_temperature:f64,pub wall_temperature:f64,pub pressure:f64,pub volume:f64,pub log_volume_ratio:f64,pub gas_capacity:f64,pub gas_wall_number:f64,pub wall_gas_number:f64,pub wall_bath_number:f64,pub gas_delta:SignedValue,pub wall_delta:SignedValue,pub gas_mean_temperature:f64,pub wall_mean_temperature:f64,pub work_by_gas:SignedValue,pub heat_into_gas:SignedValue,pub heat_into_wall_from_bath:SignedValue,pub gas_energy_change:SignedValue,pub wall_energy_change:SignedValue,pub gas_residual:f64,pub wall_residual:f64,pub total_residual:f64,pub entropy_gas:SignedValue,pub entropy_wall:SignedValue,pub entropy_bath:SignedValue,pub entropy_total:SignedValue}
fn check(x:f64,lo:f64,hi:f64)->bool{x.is_finite()&&x>=lo&&x<=hi&&(x==0.0||x.abs()>=1e-100)}
fn eye()->Mat{let mut t=[[0.;N];N];for i in 0..N{t[i][i]=1.;}t}
fn mul(a:&Mat,b:&Mat)->Mat{let mut c=[[0.;N];N];for i in 0..N{for k in 0..N{if a[i][k]!=0.{for j in 0..N{c[i][j]+=a[i][k]*b[k][j];}}}}c}
fn response(a:f64,g:f64,w:f64,b:f64)->Mat{
 let mut m=[[0.;N];N];m[0][0]=-2.*a/3.-g;m[0][1]=g;m[1][0]=w;m[1][1]=-w-b;m[0][2]=1.;m[1][3]=1.;m[4][0]=1.;m[5][1]=1.;
 let shift=0.0_f64.max(-m[0][0]).max(-m[1][1]);for i in 0..N{m[i][i]+=shift;}
 let norm=m.iter().map(|r|r.iter().sum::<f64>()).fold(1.0,f64::max);let s=norm.log2().ceil().max(0.) as u32;let scale=2.0_f64.powi(s as i32);
 for r in &mut m{for x in r{*x/=scale;}}
 let mut acc=eye();let mut tr=eye();for k in 1..=24 {tr=mul(&tr,&m);for i in 0..N{for j in 0..N{tr[i][j]/=k as f64;acc[i][j]+=tr[i][j];}}}
 let f=(-shift/scale).exp();for r in &mut acc{for x in r{*x*=f;}}for _ in 0..s {acc=mul(&acc,&acc);}acc
}
fn diag(raw:f64,error_estimate:f64)->SignedValue{let raw=if raw==0.{0.}else{raw};SignedValue{raw,error_estimate,value:if error_estimate==0.||raw.abs()>10000.*error_estimate{Some(raw)}else{None}}}
fn combine(xs:&[SignedValue])->SignedValue{let mut raw:f64=0.;let mut c=0.;let mut err=0.;let mut scale=0.;for x in xs{let y=raw+x.raw;c+=if raw.abs()>=x.raw.abs(){(raw-y)+x.raw}else{(x.raw-y)+raw};raw=y;err+=x.error_estimate;scale+=x.raw.abs();}diag(raw+c,err+E*scale)}
fn term(x:f64)->SignedValue{diag(x,E*x.abs())}
fn times(x:SignedValue,k:f64)->SignedValue{diag(x.raw*k,k.abs()*(x.error_estimate+E*x.raw.abs()))}
fn weights(a:&[f64;N],fg:SignedValue,fw:SignedValue)->SignedValue{combine(&[times(fg,a[2]),times(fw,a[3])])}
fn ratio(v1:f64,v0:f64)->f64{if (v1-v0).abs()<=0.5*v0{((v1-v0)/v0).ln_1p()}else{(v1/v0).ln()}}
pub fn finite_capacity_piston_wall(c:FiniteWallInput)->Result<FiniteWallResult,&'static str>{
 let FiniteWallInput{n,volume0:v0,volume1:v1,gas_temperature:tg,wall_temperature:tw,ambient_temperature:ta,wall_capacity:cw,gas_wall_conductance:kg,wall_bath_conductance:kb,duration:dt}=c;
 for (x,lo,hi) in [(n,1e-6,1e6),(v0,1e-9,1e9),(v1,1e-9,1e9),(tg,0.01,1e6),(tw,0.01,1e6),(ta,0.01,1e6),(cw,1e-6,1e12),(kg,0.,1e12),(kb,0.,1e12),(dt,0.,1e6)] {if !check(x,lo,hi){return Err("bounded input");}}
 let cg=1.5*n*R;let a=ratio(v1,v0);let g=kg*dt/cg;let w=kg*dt/cw;let b=kb*dt/cw;
 if a.abs()>10.||g>128.||w>128.||b>128.||(dt==0.&&v0!=v1)||[g,w,b].iter().any(|&x|x!=0.&&x<1e-100){return Err("bounded dimensionless path");}
 let m=response(a,g,w,b);let fg=combine(&[term(-2.*a*tg/3.),term(g*(tw-tg))]);let fw=combine(&[term(w*(tg-tw)),term(b*(ta-tw))]);let dg=weights(&m[0],fg,fw);let dw=weights(&m[1],fg,fw);let ig=weights(&m[4],fg,fw);let iw=weights(&m[5],fg,fw);let t1=tg+dg.raw;let w1=tw+dw.raw;
 if !t1.is_finite()||!w1.is_finite()||t1<=0.||w1<=0.||t1<=100.*dg.error_estimate||w1<=100.*dw.error_estimate{return Err("temperature unresolved");}
 let work=times(combine(&[term(tg),ig]),n*R*a);let qg=times(combine(&[term(tw-tg),iw,times(ig,-1.)]),kg*dt);let qb=times(combine(&[term(ta-tw),times(iw,-1.)]),kb*dt);let dug=times(dg,cg);let duw=times(dw,cw);
 let lg=(dg.raw/tg).ln_1p();let lw=(dw.raw/tw).ln_1p();let sg=if kg==0.{diag(0.,0.)}else{combine(&[times(diag(lg,dg.error_estimate/t1+E*lg.abs()),cg),term(n*R*a)])};let sw=times(diag(lw,dw.error_estimate/w1+E*lw.abs()),cw);let sb=times(qb,-1./ta);let st=combine(&[sg,sw,sb]);
 if st.value.is_some_and(|x|x<0.){return Err("entropy sign unresolved");}
 Ok(FiniteWallResult{gas_temperature:t1,wall_temperature:w1,pressure:n*R*t1/v1,volume:v1,log_volume_ratio:a,gas_capacity:cg,gas_wall_number:g,wall_gas_number:w,wall_bath_number:b,gas_delta:dg,wall_delta:dw,gas_mean_temperature:tg+ig.raw,wall_mean_temperature:tw+iw.raw,work_by_gas:work,heat_into_gas:qg,heat_into_wall_from_bath:qb,gas_energy_change:dug,wall_energy_change:duw,gas_residual:dug.raw-qg.raw+work.raw,wall_residual:duw.raw+qg.raw-qb.raw,total_residual:dug.raw+duw.raw+work.raw-qb.raw,entropy_gas:sg,entropy_wall:sw,entropy_bath:sb,entropy_total:st})
}
