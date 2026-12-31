// Virtual generalized-volume ideal piston; dimensionless, not hardware.
import {finiteRatePistonStep} from './finite-rate-piston.js';
import {R} from './thermo.js';
const REF_T=256,ENERGY=R*REF_T,C=1.5;
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
const bounded=(x,l,h)=>Number.isFinite(x)&&x>=l&&x<=h;
function addExpansion(e,t){const n=[];for(const x of e){const s=t+x,b=s-t,r=(t-(s-b))+(x-b);if(r)n.push(r);t=s}if(t)n.push(t);return n}
function sum(xs){let e=[];for(const t of xs)e=addExpansion(e,t);return e.reduce((a,b)=>a+b,0)}
class Acc{constructor(){this.e=[];this.abs=0;this.unknown=false;}push(v){if(v===null){this.unknown=true;return;}this.e=addExpansion(this.e,v);this.abs+=Math.abs(v);}value(){return this.e.reduce((a,b)=>a+b,0)}resolved(){const v=this.value();return this.unknown?null:this.abs===0||Math.abs(v)>1e-10*this.abs?v:null;}}
function prod(a,b){const p=a*b,aa=134217729*a,bb=134217729*b,h=aa-(aa-a),k=bb-(bb-b);return [p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k)]}
function twoSum(a,b){const s=a+b,z=s-a;return [s,(a-(s-z))+(b-z)]}
function scale(xs,x){return xs.flatMap(v=>prod(v,x))}
function config(c={}){
 const {initial={},inertia=1,externalPressure=1,spring=1,damping=.2,heatConductance=.5,ambientTemperature=1,duration=1,steps=64}=c;
 const {volume=1,velocity=0,temperature=1}=initial;
 check(bounded(volume,.25,4)&&bounded(temperature,.25,4)&&bounded(velocity,-4,4)&&bounded(inertia,.25,4)&&bounded(externalPressure,.1,4)&&bounded(spring,0,4)&&bounded(damping,0,4)&&bounded(heatConductance,0,4)&&bounded(ambientTemperature,.25,4)&&(duration===0||bounded(duration,1e-6,10))&&Number.isInteger(steps)&&steps>=1&&steps<=256,'Invalid virtual piston model');
 // Nonzero conductance must map to the validated parent admissible domain.
 check([spring,damping,heatConductance].every(x=>x===0||x>=1e-12)&&(velocity===0||Math.abs(velocity)>=1e-100),'Nonzero coefficient or velocity below bounded resolution domain');
 return {initial:{volume,velocity,temperature},inertia,externalPressure,spring,damping,heatConductance,ambientTemperature,duration,steps};
}
function force(c,s){
 // Exact stored numerator of theta/v - pext - k(v-1), before division.
 const v=s.volume,terms=[s.temperature,...prod(-c.externalPressure,v),...scale(scale(twoSum(v,-1),-c.spring),v)];
 return sum(terms)/v;
}
function boundaryFeasible(c,s){
 const f=force(c,s),w=s.velocity,v=s.volume,t=s.temperature;
 if(w===0&&f===0&&(c.heatConductance===0||t===c.ambientTemperature))return true;
 if(v===.25&&w<=0||v===4&&w>=0)return false;
 const thermalDrive=sum([...scale(scale(twoSum(c.ambientTemperature,-t),c.heatConductance),v),...prod(-t,w)]);
 if(t===.25&&thermalDrive<=0||t===4&&thermalDrive>=0)return false;
 const accel=sum([f,...prod(-c.damping,w)]);
 if(w===-4&&accel<=0||w===4&&accel>=0)return false;
 return true;
}
function resolveIncrement(old,next,d){
 return d===0?next===old:next!==old&&Math.abs((next-old)-d)<=.001*Math.abs(d);
}
function valid(s){return bounded(s.volume,.25,4)&&bounded(s.temperature,.25,4)&&bounded(s.velocity,-4,4)&&(s.velocity===0||Math.abs(s.velocity)>=1e-100)}
function point(c,s,time,Q,W,D,S){
 return {time,...s,pressure:s.temperature/s.volume,force:force(c,s),gasEnergy:C*s.temperature,
  kineticEnergy:.5*c.inertia*s.velocity*s.velocity,loadPotential:c.externalPressure*(s.volume-1)+.5*c.spring*(s.volume-1)**2,
  heatIntoGas:Q,workByGas:W,dampingEnergyToBath:D,entropyProduction:S};
}
function appliedHeat(c,s,h,q,entropy){
 if(c.heatConductance===0||s.temperature===c.ambientTemperature)return true;
 const z=finiteRatePistonStep({initial:{n:1,T:REF_T*s.temperature,V:s.volume,dim:3},endVolume:s.volume,duration:h,conductance:R*c.heatConductance,ambientTemperature:REF_T*c.ambientTemperature});
 if(z.Q===null||z.temperatureChange===null)return false;
 const next=z.state.T/REF_T,d=z.temperatureChange/REF_T;
 if(!resolveIncrement(s.temperature,next,d)||!bounded(next,.25,4))return false;
 s.temperature=next;q.push(z.Q/ENERGY);entropy.push(z.dStotal===null?null:z.dStotal/R);return true;
}
function damp(c,s,h,D,entropy){
 if(c.damping===0||s.velocity===0)return true;
 const x=-c.damping*h/c.inertia,w=s.velocity,d=w*Math.expm1(x),next=w*Math.exp(x);
 if(d===0||!resolveIncrement(w,next,d)||!bounded(next,-4,4))return false;
 const lost=-.5*c.inertia*w*w*Math.expm1(2*x);
 if(!(lost>=0&&Number.isFinite(lost)))return false;
 s.velocity=next;D.push(lost);entropy.push(lost/c.ambientTemperature);return true;
}
function kick(c,s,h){
 const f=force(c,s),d=h*f/c.inertia,next=s.velocity+d;
 if((f!==0&&d===0)||!resolveIncrement(s.velocity,next,d)||!bounded(next,-4,4))return false;
 s.velocity=next;return true;
}
function drift(c,s,h,W){
 const old=s.volume,dx=prod(h,s.velocity),d=sum(dx),next=sum([old,...dx]);
 if((s.velocity!==0&&d===0)||sum([old,...dx,-.25])<0||sum([old,...dx,-4])>0||!resolveIncrement(old,next,d)||!bounded(next,.25,4))return false;
 if(next===old)return true;
 const z=finiteRatePistonStep({initial:{n:1,T:REF_T*s.temperature,V:old,dim:3},endVolume:next,duration:h,conductance:0,ambientTemperature:REF_T*c.ambientTemperature});
 if(z.temperatureChange===null||z.dU===null)return false;
 const t=z.state.T/REF_T,dt=z.temperatureChange/REF_T;
 if(!resolveIncrement(s.temperature,t,dt)||!bounded(t,.25,4))return false;
 s.volume=next;s.temperature=t;W.push(z.W/ENERGY);return true;
}
function ledger(c,s,q,w,d){
 const a=c.initial,dV=twoSum(s.volume,-a.volume),dT=twoSum(s.temperature,-a.temperature),dw=twoSum(s.velocity,-a.velocity);
 const dU=sum(scale(dT,C)),dK=sum(scale(dw.flatMap(x=>scale(twoSum(s.velocity,a.velocity),x)),.5*c.inertia));
 const dP=sum([...scale(dV,c.externalPressure),...scale(dV.flatMap(x=>scale([sum([s.volume,a.volume,-2])],x)),.5*c.spring)]);
 const Q=q.value(),W=w.value(),D=d.value(),dMechanical=sum([dK,dP]),dTotal=sum([dU,dMechanical]),gasResidual=sum([dU,-Q,W]),mechanicalResidual=sum([dMechanical,-W,D]),totalResidual=sum([dTotal,-Q,D]);
 const energyScale=Math.max(1,Math.abs(dU),Math.abs(dK),Math.abs(dP),Math.abs(Q),Math.abs(W),Math.abs(D));
 return {deltaGasEnergy:dU,deltaKineticEnergy:dK,deltaLoadPotential:dP,deltaMechanicalEnergy:dMechanical,deltaTotalEnergy:dTotal,
  rawHeatIntoGas:Q,rawWorkByGas:W,heatIntoGas:q.resolved(),workByGas:w.resolved(),dampingEnergyToBath:D,
  rawGasResidual:gasResidual,rawMechanicalResidual:mechanicalResidual,rawTotalResidual:totalResidual,energyScale,normalizedTotalResidual:Math.abs(totalResidual)/energyScale};
}
function run(c,count){
 const s={...c.initial},q=new Acc(),w=new Acc(),d=new Acc(),entropy=new Acc(),points=[point(c,s,0,0,0,0,0)];
 const failed=reason=>({status:'domain-or-resolution',reason});
 if(c.duration===0)return {status:'complete',state:s,ledger:ledger(c,s,q,w,d),entropyProduction:0,points};
 const h=c.duration/count;
 for(let i=0;i<count;i++){
  if(!boundaryFeasible(c,s)||!appliedHeat(c,s,h/2,q,entropy)||!damp(c,s,h/2,d,entropy)||!kick(c,s,h/2)||!drift(c,s,h,w)||!kick(c,s,h/2)||!damp(c,s,h/2,d,entropy)||!appliedHeat(c,s,h/2,q,entropy)||!valid(s))return failed('substep-domain-or-unrepresentable-increment');
  // Cumulative point fields are raw model diagnostics, not independently
  // sign-resolved or a continuous exact solution.
  points.push(point(c,s,i===count-1?c.duration:(i+1)*h,q.value(),w.value(),d.value(),entropy.unknown?null:entropy.value()));
 }
 return {status:'complete',state:s,ledger:ledger(c,s,q,w,d),entropyProduction:entropy.unknown?null:entropy.value(),points};
}
export function simulateForceDrivenIdealPiston(settings={}){
 const c=config(settings),initial=point(c,c.initial,0,0,0,0,0);
 const refuse=(reason,refinementIndicator=null)=>({status:'domain-or-resolution',reason,initial,final:null,elapsed:0,refinementIndicator,requestedDuration:c.duration});
 let coarse,fine;
 try{coarse=run(c,c.steps);if(coarse.status!=='complete')return refuse(coarse.reason);fine=run(c,2*c.steps);if(fine.status!=='complete')return refuse(fine.reason);}
 catch(e){if(e instanceof RangeError)return refuse('shared-substep-domain');throw e}
 const diff=(a,b)=>Math.abs(a-b)/Math.max(1,Math.abs(a),Math.abs(b));
 const keys=['volume','temperature','velocity','heatIntoGas','workByGas','dampingEnergyToBath'];
 let refinementIndicator=0;for(let i=0;i<coarse.points.length;i++)for(const key of keys)refinementIndicator=Math.max(refinementIndicator,diff(coarse.points[i][key],fine.points[2*i][key]));
 if(refinementIndicator>.005||Math.max(fine.ledger.normalizedTotalResidual,Math.abs(fine.ledger.rawGasResidual)/fine.ledger.energyScale,Math.abs(fine.ledger.rawMechanicalResidual)/fine.ledger.energyScale)>.005)return refuse('refinement-or-energy-residual',refinementIndicator);
 return {status:'complete',reason:null,initial,final:fine.points.at(-1),elapsed:c.duration,requestedDuration:c.duration,steps:c.steps,fineSteps:c.duration===0?0:2*c.steps,points:fine.points,ledger:fine.ledger,entropyProduction:fine.entropyProduction,refinementIndicator,coarseFinal:coarse.state,coarseLedger:coarse.ledger,assumption:'virtual-lumped-ideal-gas-not-rapid-flow'};
}
