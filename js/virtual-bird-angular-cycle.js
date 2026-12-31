// Normalized synthetic angular mechanics, no apparatus/material specification.
import {virtualBirdDefaults,virtualBirdInitial,virtualBirdStep,virtualBirdReversibleDrive} from './virtual-drinking-bird.js';
const check=(b,m)=>{if(!b)throw new RangeError(m)};
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const E=Number.EPSILON;
const resolvedState=x=>x===0||Math.abs(x)>=1e-80;
const resolvedIncrement=x=>x===0||Math.abs(x)>=1e-100;
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
function twoSum(a,b){const s=a+b,z=s-a;return [s,(a-(s-z))+(b-z)]}
function twoProduct(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b);return [p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh)]}
const coeff=(g,s,f)=>sum([g,...twoProduct(s,f).map(x=>-x)]);
const shiftedSin=(a,b)=>{const [h,l]=twoSum(a,b);return Math.sin(h)*Math.cos(l)+Math.cos(h)*Math.sin(l)};
function sinc(x){if(Math.abs(x)<.001){const q=x*x;return 1-q/6+q*q/120}return Math.sin(x)/x}
function potential(g,s,f,a){return 2*g*Math.sin(a/2)**2+2*s*f*Math.cos(a/2)**2}
const torque=(A,a)=>A===0||a===0?0:-A*Math.sin(a);
function gradient(A,a,d){return A*shiftedSin(a,d/2)*sinc(d/2)}
function angularDomain(g,s,I,damping,load,angle,omega,f,dt){
 check(bounded(g,.001,10)&&bounded(s,.001,20)&&bounded(I,.05,10)&&bounded(damping,0,10)&&bounded(load,0,10)&&bounded(angle,-Math.PI,Math.PI)&&bounded(omega,-20,20)&&bounded(f,0,1)&&bounded(dt,0,.02)&&(dt===0||dt>=1e-8)&&[angle,omega,f,damping,load].every(resolvedState),'Invalid normalized angular domain or under-resolved nonzero state');
}
// Discrete-gradient pendulum: Δθ=dt*(ω0+ω1)/2, IΔω=-dt*(G+c*Δθ/dt).
// G is the exact-real secant of U at fixed redistribution f.
export function virtualBirdAngularMechanics({gravity:g,shift:s,inertia:I,mechanicalDamping:damping,loadDamping:load,angle:a,angularVelocity:w,fluidFraction:f,time:dt}={}){
 angularDomain(g,s,I,damping,load,a,w,f,dt);const A=coeff(g,s,f),c=damping+load,energy0=potential(g,s,f,a)+.5*I*w*w;
 if(dt===0)return {angle:a,angularVelocity:w,displacement:0,torque:torque(A,a),potential:potential(g,s,f,a),kinetic:.5*I*w*w,energy:energy0,deltaKinetic:0,deltaPotential:0,dampingOut:0,workOut:0,energyResidual:0,kinematicResidual:0,iterations:0};
 const den=1+c*dt/(2*I),factor=dt*dt/(2*I);check(factor*Math.abs(A)/2/den<.25,'Angular step outside contraction domain');
 const map=d=>(dt*w-factor*gradient(A,a,d))/den;
 let d=dt*w/den,iterations=0;for(;iterations<48;iterations++){const next=map(d);if(next===d)break;d=next}
 const target=map(d);check(Math.abs(d-target)<=128*E*(Math.abs(d)+Math.abs(target)+Math.abs(dt*w)+Math.abs(factor*gradient(A,a,d))),'Angular implicit step unresolved');
 const end=a+d,stored=end-a;
 check(bounded(end,-Math.PI,Math.PI)&&resolvedState(end)&&resolvedIncrement(d)&&(d===0||Math.abs(stored-d)<=1e-7*Math.abs(d)),'Angular displacement unresolved or outside domain');
 const mid=stored/dt,G=gradient(A,a,stored),kick=-dt*(G+c*mid)/I,omega=w+kick,actualKick=omega-w;
 check(bounded(omega,-20,20)&&resolvedState(omega)&&resolvedIncrement(kick)&&(kick===0||Math.abs(actualKick-kick)<=1e-7*Math.abs(kick)),'Angular impulse unresolved or outside domain');
 const kinematicResidual=stored-dt*(w+omega)/2;
 check(Math.abs(kinematicResidual)<=1e-7*(Math.abs(stored)+Math.abs(dt*(w+omega)/2)),'Angular midpoint residual unresolved');
 const deltaKinetic=.5*I*actualKick*(omega+w),deltaPotential=2*A*shiftedSin(a,stored/2)*Math.sin(stored/2);
 const dampingOut=damping*dt*mid*mid,workOut=load*dt*mid*mid;
 const energyResidual=sum([deltaKinetic,deltaPotential,dampingOut,workOut]);
 check(Math.abs(energyResidual)<=2e-7*(Math.abs(deltaKinetic)+Math.abs(deltaPotential)+dampingOut+workOut),'Angular energy ledger unresolved');
 return {angle:end,angularVelocity:omega,displacement:stored,torque:torque(A,end),potential:potential(g,s,f,end),kinetic:.5*I*omega*omega,energy:potential(g,s,f,end)+.5*I*omega*omega,deltaKinetic,deltaPotential,dampingOut,workOut,energyResidual,kinematicResidual,iterations};
}
export const virtualBirdAngularDefaults=Object.freeze({...virtualBirdDefaults,gravity:.025,shift:.08,inertia:.1,mechanicalDamping:.025,loadDamping:.01,tipAngle:1.1,resetAngle:.2});
function settings(config){const c={...virtualBirdAngularDefaults,...config};virtualBirdInitial(c);angularDomain(c.gravity,c.shift,c.inertia,c.mechanicalDamping,c.loadDamping,0,0,0,0);check(bounded(c.tipAngle,.6,1.6)&&bounded(c.resetAngle,.05,.4),'Invalid angular event thresholds');return c}
function stateCheck(c,s){
 check(s&&bounded(s.head,.25,4)&&bounded(s.body,.25,4)&&bounded(s.wet,0,100)&&bounded(s.time,0,1e6)&&((s.phase==='upright'&&Math.abs(s.angle)<c.tipAngle)||(s.phase==='returning'&&s.fluidFraction===0&&Math.abs(s.angle)>c.resetAngle)),'Invalid angular bird state');
 angularDomain(c.gravity,c.shift,c.inertia,c.mechanicalDamping,c.loadDamping,s.angle,s.angularVelocity,s.fluidFraction,0);return {...s};
}
export function virtualBirdAngularInitial(config=virtualBirdAngularDefaults,{head,body,wet=10,angle=.05,angularVelocity=0,fluidFraction=0,phase='upright'}={}){
 const c=settings(config);return stateCheck(c,{head:head??c.ambient,body:body??c.ambient,wet,angle,angularVelocity,fluidFraction,phase,time:0});
}
function payDrive(c,s,dt){
 const price=2*c.shift*Math.cos(s.angle/2)**2,capacity=price*(1-s.fluidFraction);
 if(s.phase!=='upright'||capacity===0||dt===0)return {work:0,paid:0,entropyTransfer:0,entropyResidual:0,status:s.phase==='returning'?'returning':'no-capacity-or-time',time:0};
 let time=dt,r;
 for(let i=0;i<16;i++){
  r=virtualBirdReversibleDrive({head:s.head,body:s.body,headCapacity:c.headCapacity,bodyCapacity:c.bodyCapacity,rate:c.driveRate,pressureSensitivity:c.pressureSensitivity,time});
  if(r.workStored<=capacity)break;
  time*=.9*capacity/r.workStored;
 }
 if(r.workStored<=0||r.workStored>capacity)return {work:0,paid:0,entropyTransfer:0,entropyResidual:0,status:r.workStored<=0?r.status:'capacity-unresolved',time:0};
 const f=s.fluidFraction+r.workStored/price,paid=price*(f-s.fluidFraction);
 if(!(f<=1&&paid>0&&Math.abs(paid-r.workStored)<=1e-7*r.workStored))return {work:0,paid:0,entropyTransfer:0,entropyResidual:0,status:'under-resolved-redistribution',time:0};
 s.head=r.head;s.body=r.body;s.fluidFraction=f;
 return {work:r.workStored,paid,entropyTransfer:r.entropyTransfer,entropyResidual:r.entropyResidual,status:'resolved-paid-drive',time};
}
export function virtualBirdAngularStep(config,state,dt){
 const c=settings(config),start=stateCheck(c,state);check(bounded(dt,0,.02)&&(dt===0||dt>=1e-8),'Invalid angular cycle step');
 const thermal=virtualBirdStep({...c,driveRate:0},{head:start.head,body:start.body,wet:start.wet,time:start.time,lift:0,phase:'upright',dwellRemaining:0},dt);
 const s={...start,head:thermal.state.head,body:thermal.state.body,wet:thermal.state.wet,time:thermal.state.time};
 const drive=payDrive(c,s,dt),mechanics=virtualBirdAngularMechanics({...c,angle:s.angle,angularVelocity:s.angularVelocity,fluidFraction:s.fluidFraction,time:dt});
 s.angle=mechanics.angle;s.angularVelocity=mechanics.angularVelocity;let release=0;const events=[];
 if(dt>0&&s.phase==='upright'&&Math.abs(s.angle)>=c.tipAngle){
  release=2*c.shift*s.fluidFraction*Math.cos(s.angle/2)**2;s.fluidFraction=0;s.phase='returning';
  events.push({kind:'tip',time:s.time,bracket:[start.time,s.time],released:release,angle:s.angle,angularVelocity:s.angularVelocity});
 }else if(dt>0&&s.phase==='returning'&&(Math.abs(s.angle)<=c.resetAngle||start.angle*s.angle<=0)){
  check(Math.abs(s.angle)<c.tipAngle,'Reset crossing overshoot; refine step');s.phase='upright';
  events.push({kind:'reset',time:s.time,bracket:[start.time,s.time],released:0,angle:s.angle,angularVelocity:s.angularVelocity});
 }
 stateCheck(c,s);
 const L=thermal.ledger,deltaThermal=c.headCapacity*(s.head-start.head)+c.bodyCapacity*(s.body-start.body);
 const deltaMechanical=sum([drive.paid,mechanics.deltaKinetic,mechanics.deltaPotential,-release]),deltaEnergy=sum([deltaThermal,deltaMechanical]);
 const dampingOut=mechanics.dampingOut+release,workOut=mechanics.workOut,expected=sum([L.ambientHeatHead,L.ambientHeatBody,-L.evaporationOut,-dampingOut,-workOut]);
 const energyResidual=deltaEnergy-expected,scale=Math.max(1,c.headCapacity*start.head,c.bodyCapacity*start.body,potential(c.gravity,c.shift,start.fluidFraction,start.angle),.5*c.inertia*start.angularVelocity**2,Math.abs(expected));
 check(Math.abs(energyResidual)<=1e-10*scale+Math.abs(mechanics.energyResidual)+Math.abs(drive.work-drive.paid),'Angular cycle energy ledger unresolved');
 return {state:s,events,mechanicallyStationary:s.angularVelocity===0&&mechanics.displacement===0,driveStatus:drive.status,driveTime:drive.time,mechanics,torque:torque(coeff(c.gravity,c.shift,s.fluidFraction),s.angle),potential:potential(c.gravity,c.shift,s.fluidFraction,s.angle),kinetic:mechanics.kinetic,
 ledger:{...L,storedDriveWork:drive.work,redistributionEnergyChange:drive.paid,entropyTransfer:drive.entropyTransfer,entropyResidual:drive.entropyResidual,angularDampingOut:mechanics.dampingOut,tipDissipationOut:release,dampingOut,workOut,dampingEntropyProduction:dampingOut/c.ambient,partialEntropyProduction:L.sensibleEntropyProduction+dampingOut/c.ambient,deltaThermal,deltaMechanical,deltaEnergy,energyResidual}};
}
export function virtualBirdAngularTrace(config,initial,{step,steps}={}){
 const c=settings(config);check(bounded(step,1e-8,.02)&&Number.isSafeInteger(steps)&&steps>=0&&steps<=4096,'Invalid angular trace budget');
 let s=stateCheck(c,initial);const frames=[{...s}],events=[],ledgers=[];for(let i=0;i<steps;i++){const z=virtualBirdAngularStep(c,s,step);s=z.state;frames.push({...s});events.push(...z.events);ledgers.push(z.ledger)}
 const totals={};for(const k of ['ambientHeatHead','ambientHeatBody','ambientHeadScale','ambientBodyScale','evaporationOut','evaporated','storedDriveWork','redistributionEnergyChange','entropyTransfer','entropyResidual','angularDampingOut','tipDissipationOut','dampingOut','workOut','sensibleEntropyProduction','dampingEntropyProduction','partialEntropyProduction','deltaThermal','deltaMechanical','deltaEnergy','energyResidual'])totals[k]=sum(ledgers.map(l=>l[k]));
 for(const [side,scale] of [['Head','ambientHeadScale'],['Body','ambientBodyScale']]){const key='ambientHeat'+side,flag='ambient'+side+'Unresolved';totals[flag]=ledgers.some(l=>l[flag])||totals[scale]>0&&Math.abs(totals[key])<=1e-9*totals[scale];totals['authoritativeAmbientHeat'+side]=totals[flag]?null:totals[key]}
 totals.inventoryUnderResolved=ledgers.some(l=>l.inventoryUnderResolved);totals.inventoryResidual=initial.wet-s.wet-totals.evaporated;
 totals.summedStepEnergyResidual=totals.energyResidual;const external=sum([totals.ambientHeatHead,totals.ambientHeatBody,-totals.evaporationOut,-totals.dampingOut,-totals.workOut]);
 totals.energyResidual=totals.deltaEnergy-external;
 totals.rawEndpointEnergyChange=sum([c.headCapacity*(s.head-initial.head),c.bodyCapacity*(s.body-initial.body),.5*c.inertia*(s.angularVelocity-initial.angularVelocity)*(s.angularVelocity+initial.angularVelocity),potential(c.gravity,c.shift,s.fluidFraction,s.angle),-potential(c.gravity,c.shift,initial.fluidFraction,initial.angle)]);
 totals.rawEndpointEnergyResidual=totals.rawEndpointEnergyChange-external;
 const tips=events.filter(e=>e.kind==='tip'),tipIntervals=tips.slice(1).map((e,i)=>({elapsed:e.time-tips[i].time,bracket:[Math.max(0,e.bracket[0]-tips[i].bracket[1]),e.bracket[1]-tips[i].bracket[0]]}));
 return {frames,events,totals,tipIntervals,final:s,status:tips.length>1?'observed-repeated-tips':tips.length===1?'one-tip':'no-observed-tip'};
}
