// Virtual one-neutral-solute model, inherited ideal dilute solvent convention.
// L, mol, s, K, kPa. Positive transfers left -> right.
import {osmoticState,advanceOsmosis,OSMOTIC_R} from './osmotic-membrane.js';
const E=Number.EPSILON,MIN=1e-12;
const ok=(x,l,r)=>Number.isFinite(x)&&x>=l&&x<=r;
const check=(b,m)=>{if(!b)throw new RangeError(m)};
function sum(xs){let e=[];for(let t of xs){const n=[];for(const x of e){const s=t+x,b=s-t,r=(t-(s-b))+(x-b);if(r)n.push(r);t=s}if(t)n.push(t);e=n}return e.reduce((a,b)=>a+b,0)}
function product(a,b){const p=a*b,aa=134217729*a,bb=134217729*b,h=aa-(aa-a),k=bb-(bb-b);return [p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k)]}
const neg=xs=>xs.map(x=>-x);
function cfg(c){check(c&&[c.leftVanTHoff??1,c.rightVanTHoff??1].every(x=>x===1)&&ok(c.leftSolute,MIN,1e6)&&ok(c.rightSolute,MIN,1e6),'One strictly positive neutral solute per compartment required');check(c.soluteMobility===0||ok(c.soluteMobility,1e-30,1e3),'Invalid solute mobility');osmoticState(c);return c}
function state(c,q,s){
 check(ok(q,-1e6,1e6)&&ok(s,-1e6,1e6),'Invalid transfers');
 const L=c.leftVolume-q,R=c.rightVolume+q,a=c.leftSolute-s,b=c.rightSolute+s;
 const le=sum([c.leftVolume,-q,-L]),re=sum([c.rightVolume,q,-R]),ae=sum([c.leftSolute,-s,-a]),be=sum([c.rightSolute,s,-b]);
 check([L,R].every(x=>ok(x,1e-6,1e6))&&[a,b].every(x=>ok(x,MIN,1e6))&&sum([L,le,-a,-ae])>=0&&sum([R,re,-b,-be])>=0&&sum([a,ae,-MIN])>=0&&sum([b,be,-MIN])>=0&&sum([L,le,-1e-6])>=0&&sum([R,re,-1e-6])>=0&&sum([1e6,-L,-le])>=0&&sum([1e6,-R,-re])>=0&&sum([1e6,-a,-ae])>=0&&sum([1e6,-b,-be])>=0,'Outside positive dilute domain');
 const base={...c,leftVolume:L,rightVolume:R,leftSolute:a,rightSolute:b};
 const osm=osmoticState(base),d=sum([...product(a,R),...neg(product(b,L))]);
 const T=c.temperature??298.15,hL=(c.density??1000)*(c.gravity??9.80665)/(1e6*(c.leftArea??.01)),hR=(c.density??1000)*(c.gravity??9.80665)/(1e6*(c.rightArea??.01));
 const inherited=2*(hL*Math.abs(le)+hR*Math.abs(re)+OSMOTIC_R*T*(Math.abs(ae)/L+Math.abs(be)/R+(a/L)*Math.abs(le)/L+(b/R)*Math.abs(re)/R));
 const osmError=osm.drivingErrorScale+inherited;
 if(osmError!==0&&Math.abs(osm.rawDrivingPressure)<=osmError){osm.drivingPressure=null;osm.direction='unresolved';osm.deltaSolventChemicalPotential=null;osm.volumeFlux=(c.permeability??.001)===0?0:null}
 osm.drivingErrorScale=osmError;
 const derr=2*(Math.abs(a*re)+Math.abs(b*le)+Math.abs(R*ae)+Math.abs(L*be))+32*E*Math.abs(d);
 const log=d===0?0:Math.abs(d)<.5*b*L?Math.log1p(d/(b*L)):Math.log(a/L)-Math.log(b/R);
 const logerr=derr/Math.min(a*R,b*L)+32*E*Math.abs(log);
 return {...osm,solventTransfer:q,soluteTransfer:s,rawSoluteLogActivityDifference:log,soluteLogActivityDifference:logerr===0||Math.abs(log)>logerr?log:null,soluteLogErrorScale:logerr,soluteFlux:c.soluteMobility===0?0:logerr===0||Math.abs(log)>logerr?c.soluteMobility*log:null,volumeRounding:[le,re],soluteRounding:[ae,be]};
}
export function selectiveMembraneState(config,solventTransfer=0,soluteTransfer=0){return state(cfg(config),solventTransfer,soluteTransfer)}
function remainder(x){if(Math.abs(x)>=.01)return (1+x)*Math.log1p(x)-x;let p=x*x,r=p/2;for(let k=3;k<=12;k++){p*=-x;r+=p/(k*(k-1))}return r}
export function advanceSelectiveMembrane(config,q,s,dt){
 const c=cfg(config),a=state(c,q,s);check(dt===0||ok(dt,1e-30,1e6),'Invalid step');
 const refusal=(reason)=>({status:'unresolved',reason,state:a,elapsed:0,solventVolumeChange:0,soluteAmountChange:0,solventEnergyChange:0,soluteEnergyChange:0,freeEnergyChange:0});
 if(dt===0)return {...refusal(null),status:'complete',elapsed:0};
 const rebased={...c,leftVolume:a.leftVolume,rightVolume:a.rightVolume,leftSolute:a.leftSolute,rightSolute:a.rightSolute};
 if((c.permeability??.001)!==0&&a.drivingPressure===null)return refusal('solvent-balance-rounding');
 const w=advanceOsmosis(rebased,0,dt);
 if(w.elapsed!==dt)return refusal('solvent-'+w.status);
 const q1=q+w.volumeChange,dq=q1-q;
 if(dq!==0&&Math.abs(dq-w.volumeChange)>1e-10*Math.abs(w.volumeChange)||dq===0&&w.volumeChange!==0)return refusal('solvent-transfer-rounding');
 let b;try{b=state(c,q1,s)}catch(e){if(e instanceof RangeError)return refusal('solvent-domain');throw e}
 const olderr=a.volumeRounding.reduce((v,x)=>v+Math.abs(x),0)+a.soluteRounding.reduce((v,x)=>v+Math.abs(x),0);
 if(dq!==0){
  const g=dt*(c.permeability??.001),target=g*b.rawDrivingPressure;
  if(Math.sign(dq)!==Math.sign(a.drivingPressure)||b.drivingPressure===null||Math.sign(b.drivingPressure)===-Math.sign(dq)||Math.abs(dq-target)+g*b.drivingErrorScale>1e-8*Math.max(Math.abs(dq),Math.abs(target))||olderr>1e-9*Math.abs(dq))return refusal('solvent-rebase-rounding');
 }
 if(dq===0&&c.permeability!==0&&olderr!==0)return refusal('solvent-balance-rounding');
 const gain=dt*c.soluteMobility,dir=b.soluteLogActivityDifference===null?null:Math.sign(b.soluteLogActivityDifference);
 let end=b,ds=0,soluteEnergy=0,residual=0;
 if(gain!==0&&dir===null)return refusal('solute-balance-rounding');
 if(gain!==0&&dir!==0){
  const L=b.leftVolume,R=b.rightVolume,nl=b.leftSolute,nr=b.rightSolute;
  const cap=dir>0?Math.min(nl-MIN,R-nr):Math.max(MIN-nr,nl-L);
  const lim=s+cap*(1-64*E);
  if(lim===s)return refusal('solute-domain');
  const at=t=>state(c,q1,t);
  let edge;try{edge=at(lim)}catch(e){if(e instanceof RangeError)return refusal('solute-domain');throw e}
  const f=x=>sum([x.soluteTransfer,-s,-gain*x.rawSoluteLogActivityDifference]);
  if(dir*f(edge)<0)return refusal('solute-domain');
  let lo=Math.min(s,lim),hi=Math.max(s,lim),done=false;
  for(let i=0;i<160;i++){
   const m=lo+(hi-lo)/2;let x;try{x=at(m)}catch(e){if(e instanceof RangeError)return refusal('solute-domain');throw e}
   const r=f(x),d=m-s,scale=Math.max(Math.abs(d),Math.abs(gain*x.rawSoluteLogActivityDifference));
   if(d!==0&&Math.abs(r)+gain*x.soluteLogErrorScale<=1e-8*scale){end=x;ds=d;residual=r;done=true;break}
   if(m===lo||m===hi)break;
   if(r<0)lo=m;else hi=m
  }
  if(!done||Math.sign(ds)!==dir||end.soluteLogActivityDifference===null||Math.sign(end.soluteLogActivityDifference)===-dir)return refusal('solute-step-rounding');
  if(end.leftSolute===b.leftSolute||end.rightSolute===b.rightSolute)return refusal('solute-amount-rounding');
  const terms=[-ds*b.rawSoluteLogActivityDifference,nl*remainder(-ds/nl),nr*remainder(ds/nr)];
  const raw=OSMOTIC_R*(c.temperature??298.15)*sum(terms);
  const err=OSMOTIC_R*(c.temperature??298.15)*(Math.abs(ds)*b.soluteLogErrorScale+64*E*sum(terms.map(Math.abs))+4*(Math.abs(b.soluteRounding[0])*Math.abs(ds/nl)+Math.abs(b.soluteRounding[1])*Math.abs(ds/nr)));
  soluteEnergy=Math.abs(raw)>err?raw:null;
  if(soluteEnergy!==null&&soluteEnergy>0)return refusal('solute-energy');
 }
 const solventEnergy=w.freeEnergyChange,energy=solventEnergy===null||soluteEnergy===null?null:sum([solventEnergy,soluteEnergy]);
 return {status:'complete',reason:null,state:end,elapsed:dt,solventVolumeChange:dq,soluteAmountChange:ds,solventEnergyChange:solventEnergy,soluteEnergyChange:soluteEnergy,freeEnergyChange:energy,soluteResidual:residual};
}
