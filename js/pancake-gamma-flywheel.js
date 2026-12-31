// Virtual normalized rotor/bulk gas, fixed inherited Gamma geometry.
// Not an apparatus, two-zone flow, sustained engine or efficiency solver.
import {pancakeGammaGeometry} from './pancake-gamma.js';
const C=2.5,TURN=2*Math.PI;
const bound=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
function addExp(e,t){const n=[];for(const x of e){const s=t+x,b=s-t,r=(t-(s-b))+(x-b);if(r)n.push(r);t=s}if(t)n.push(t);return n}
function sum(xs){let e=[];for(const x of xs)e=addExp(e,x);return e.reduce((a,b)=>a+b,0)}
function prod(a,b){const p=a*b,aa=134217729*a,bb=134217729*b,h=aa-(aa-a),k=bb-(bb-b);return [p,((h*k-p)+h*(b-k)+(a-h)*k)+(a-h)*(b-k)]}
class Acc{constructor(){this.e=[];this.abs=0}push(v,a){this.e=addExp(this.e,v);this.abs+=a}value(){return this.e.reduce((a,b)=>a+b,0)}resolved(){const x=this.value();return this.abs===0||Math.abs(x)>1e-10*this.abs?x:null}}
function config(c={}){
 const {initial={},lead=90,hotTemperature=1.1,coldTemperature=1,hotConductance=.5,coldConductance=.5,inertia=.05,externalPressure=1,friction=.01,load=.01,duration=4,steps=128}=c;
 const {phaseTurns=0,spin=1,temperature=1}=initial;
 check(bound(phaseTurns,-1,1)&&bound(spin,-3,3)&&(spin===0||Math.abs(spin)>=1e-100)&&bound(temperature,.5,1.5)&&bound(lead,-180,180)&&bound(hotTemperature,.75,1.5)&&bound(coldTemperature,.75,hotTemperature)&&bound(inertia,.01,1)&&bound(externalPressure,.5,1.5)&&[hotConductance,coldConductance].every(x=>x===0||bound(x,1e-12,4))&&[friction,load].every(x=>x===0||bound(x,1e-12,.1))&&(duration===0||bound(duration,1e-6,12))&&Number.isInteger(steps)&&steps>=1&&steps<=256,'Invalid normalized virtual flywheel model');
 const base=pancakeGammaGeometry({lead,angle:0}).totalVolume;
 return {initial:[phaseTurns,spin,temperature],lead,hotTemperature,coldTemperature,hotConductance,coldConductance,inertia,externalPressure,friction,load,duration,steps,base};
}
function geom(c,q){
 const raw=q%1,f=raw===0?0:raw<0?1+raw:raw,angle=360*f;
 const nearCardinal=Math.min(Math.abs(raw),Math.abs(Math.abs(raw)-.5),1-Math.abs(raw));
 check(nearCardinal===0||nearCardinal>=4096*Number.EPSILON*Math.max(1,Math.abs(q)),'Nonzero phase below bounded resolution domain');
 check((raw===0||f>0&&f<1)&&((angle!==0&&angle!==180&&angle!==360)||raw===0||Math.abs(raw)===.5),'Phase wrapping unresolved at stored precision');
 const g=pancakeGammaGeometry({lead:c.lead,angle});
 const exactDead=raw===0||Math.abs(raw)===.5;
 return {angleDegrees:angle,volume:g.totalVolume/c.base,volumeDerivative:exactDead?0:TURN*g.dTotalVolume/c.base,hotFraction:g.hotContactFraction,coldFraction:g.coldContactFraction};
}
function valid(x){return bound(x[0],-64,64)&&bound(x[1],-4,4)&&(x[1]===0||Math.abs(x[1])>=1e-100)&&bound(x[2],.5,1.5)}
function derivative(c,x,guard=true){
 if(!valid(x))return null;
 const [q,w,t]=x,g=geom(c,q),v=g.volume,p=t/v,dv=g.volumeDerivative;
 const H=c.hotConductance*g.hotFraction,K=c.coldConductance*g.coldFraction;
 const h=H*(c.hotTemperature-t),k=K*(c.coldTemperature-t),work=p*dv*w;
 const d=c.friction*w*w,l=c.load*w*w;
 const torque=dv===0?0:sum([t,...prod(-c.externalPressure,v)])/v*dv;
 const accel=sum([torque,...prod(-c.friction,w),...prod(-c.load,w)])/c.inertia;
 const td=sum([h,k,-work])/C;
 const S=H*(c.hotTemperature-t)**2/(t*c.hotTemperature)+K*(c.coldTemperature-t)**2/(t*c.coldTemperature)+d/c.coldTemperature;
 // Refuse obvious outward motion at a supported-domain boundary before a
 // finite RK panel can hide it. No between-node continuous certificate.
 const stationary=w===0&&accel===0&&td===0;
 if(guard&&!stationary&&(q===-64&&w<=0||q===64&&w>=0||w===-4&&accel<=0||w===4&&accel>=0||t===.5&&td<=0||t===1.5&&td>=0))return null;
 return {dx:[w,accel,td],rates:[h,k,work,d,l,S],g,pressure:p,torque};
}
function increment(x,d){
 const z=x.map((v,i)=>v+d[i]);
 if(!valid(z)||d.some((a,i)=>a!==0&&(z[i]===x[i]||Math.abs((z[i]-x[i])-a)>.001*Math.abs(a))))return null;
 return z;
}
function advance(c,x,h){
 const a=derivative(c,x);if(!a)return null;
 const z=increment(x,a.dx.map(v=>v*h/2));if(!z)return null;const b=derivative(c,z);if(!b)return null;
 const z2=increment(x,b.dx.map(v=>v*h/2));if(!z2)return null;const d=derivative(c,z2);if(!d)return null;
 const z3=increment(x,d.dx.map(v=>v*h));if(!z3)return null;const e=derivative(c,z3);if(!e)return null;
 const combine=(key,i)=>sum([a[key][i],2*b[key][i],2*d[key][i],e[key][i]])*(h/6);
 const state=increment(x,x.map((_,i)=>combine('dx',i)));if(!state)return null;
 const rates=a.rates.map((_,i)=>combine('rates',i)),absolute=a.rates.map((_,i)=>(Math.abs(a.rates[i])+2*Math.abs(b.rates[i])+2*Math.abs(d.rates[i])+Math.abs(e.rates[i]))*h/6);
 if(rates.slice(3).some(v=>v<0)||!rates.every(Number.isFinite))return null;
 return {state,rates,absolute};
}
function point(c,x,time,a){
 const z=derivative(c,x,false);if(!z)throw new RangeError('Invalid stored state');
 const [q,w,t]=x,g=z.g;return {time,phaseTurns:q,spin:w,temperature:t,angleDegrees:g.angleDegrees,volume:g.volume,volumeDerivative:g.volumeDerivative,hotContactFraction:g.hotFraction,coldContactFraction:g.coldFraction,pressure:z.pressure,gasTorque:z.torque,gasEnergy:C*t,rotorEnergy:.5*c.inertia*w*w,loadPotential:c.externalPressure*(g.volume-1),rawHeatHot:a[0].value(),rawHeatCold:a[1].value(),rawGasWork:a[2].value(),frictionHeat:a[3].value(),loadWork:a[4].value(),entropyProduction:a[5].value()};
}
function ledger(c,x,a){
 const z0=c.initial,g0=geom(c,z0[0]),g=geom(c,x[0]),U=C*(x[2]-z0[2]),K=.5*c.inertia*(x[1]-z0[1])*(x[1]+z0[1]),V=c.externalPressure*(g.volume-g0.volume);
 const [Qh,Qc,W,D,L,S]=a.map(v=>v.value()),mechanical=sum([K,V]),total=sum([U,mechanical]);
 const gasResidual=sum([U,-Qh,-Qc,W]),mechanicalResidual=sum([mechanical,-W,D,L]),totalResidual=sum([total,-Qh,-Qc,D,L]);
 const energyScale=Math.max(1,...[U,K,V,Qh,Qc,W,D,L].map(Math.abs));
 return {deltaGasEnergy:U,deltaRotorEnergy:K,deltaLoadPotential:V,deltaMechanicalEnergy:mechanical,deltaTotalEnergy:total,rawHeatHot:Qh,rawHeatCold:Qc,rawGasWork:W,heatHot:a[0].resolved(),heatCold:a[1].resolved(),gasWork:a[2].resolved(),frictionHeat:D,loadWork:L,entropyProduction:S,
  rawGasResidual:gasResidual,rawMechanicalResidual:mechanicalResidual,rawTotalResidual:totalResidual,energyScale,normalizedResidual:Math.max(...[gasResidual,mechanicalResidual,totalResidual].map(Math.abs))/energyScale};
}
function run(c,count){
 let x=c.initial.slice();const a=Array.from({length:6},()=>new Acc()),points=[point(c,x,0,a)];
 if(c.duration!==0){const h=c.duration/count;for(let i=0;i<count;i++){const z=advance(c,x,h);if(!z)return null;x=z.state;z.rates.forEach((v,j)=>a[j].push(v,z.absolute[j]));points.push(point(c,x,i===count-1?c.duration:(i+1)*h,a));}}
 return {points,ledger:ledger(c,x,a)};
}
export function simulatePancakeGammaFlywheel(settings={}){
 const c=config(settings),a0=Array.from({length:6},()=>new Acc());
 let initial;try{initial=point(c,c.initial,0,a0)}catch(e){if(e instanceof RangeError)return {status:'domain-or-resolution',reason:'phase-resolution',initial:null,final:null,elapsed:0,requestedDuration:c.duration};throw e}
 const refuse=(reason,refinementIndicator=null)=>({status:'domain-or-resolution',reason,initial,final:null,elapsed:0,requestedDuration:c.duration,refinementIndicator});
 let coarse,fine;try{coarse=run(c,c.steps);fine=run(c,2*c.steps)}catch(e){if(e instanceof RangeError)return refuse('phase-or-shared-geometry-resolution');throw e}
 if(!coarse||!fine)return refuse('panel-domain-or-unrepresentable-increment');
 const keys=['phaseTurns','spin','temperature','rawHeatHot','rawHeatCold','rawGasWork','frictionHeat','loadWork','entropyProduction'];
 let refinementIndicator=0;for(let i=0;i<coarse.points.length;i++)for(const k of keys){const a=coarse.points[i][k],b=fine.points[2*i][k];refinementIndicator=Math.max(refinementIndicator,Math.abs(a-b)/Math.max(1,Math.abs(a),Math.abs(b)))}
 if(refinementIndicator>.002||fine.ledger.normalizedResidual>.002)return refuse('refinement-or-energy-residual',refinementIndicator);
 for(const [key,raw] of [['heatHot','rawHeatHot'],['heatCold','rawHeatCold'],['gasWork','rawGasWork']])if(fine.ledger[key]!==null&&fine.ledger[raw]!==0&&Math.abs(fine.ledger[raw])<=10*Math.abs(fine.ledger[raw]-coarse.ledger[raw]))fine.ledger[key]=null;
 return {status:'complete',reason:null,initial,final:fine.points.at(-1),elapsed:c.duration,requestedDuration:c.duration,steps:c.steps,fineSteps:c.duration===0?0:2*c.steps,points:fine.points,ledger:fine.ledger,coarseFinal:coarse.points.at(-1),coarseLedger:coarse.ledger,refinementIndicator,assumption:'virtual-normalized-uniform-bulk-not-sustained-cycle'};
}
