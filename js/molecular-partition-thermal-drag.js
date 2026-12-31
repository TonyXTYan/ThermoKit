// Normalized virtual moving-plane drag split and isolated thermal encounter.
// Uses actual parent ballistic partition advance, no physical apparatus model.
import {advancePartitionHardSpheres} from './molecular-hard-spheres.js';
import {thermalWallUniforms} from './molecular-thermal-wall.js';
import {sum,prod,mul,diff,val,esign} from './molecular-precise.js';
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const bound=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const vel=x=>bound(x,-1e4,1e4)&&(x===0||Math.abs(x)>=1e-100);
const mass=x=>bound(x,1e-4,1e4);
const dense=a=>Array.isArray(a)&&Array.from({length:a.length},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const vec=a=>dense(a)&&a.length===3&&a.every(vel);
const neg=a=>a.map(x=>-x);
const deltaEnergy=(m,b,a)=>mul(mul(diff(b,a),sum([b],[a])),[m/2]);
const deltaMomentum=(m,b,a)=>mul(diff(b,a),[m]);
/** Exact isolated stored-velocity drag update, physical ideal exponential
 * target, no displacement in this operator; reject unresolved velocity kick. */
export function partitionDragKick({velocity,m,exposure}={}){
 check(vel(velocity)&&mass(m)&&bound(exposure,0,80),'Invalid virtual drag kick');
 if(velocity===0||exposure===0)return {velocity,externalMomentum:0,dissipatedEnergy:0,idealDissipatedEnergy:0};
 const d=velocity*Math.expm1(-exposure),v=velocity*Math.exp(-exposure);
 const realised=val(diff(v,velocity));
 check(vel(v)&&v!==0&&d!==0&&realised!==0&&Math.abs(realised-d)<=1e-8*Math.abs(d),'Unresolved drag velocity update');
 const externalMomentum=val(deltaMomentum(m,v,velocity)),dissipatedEnergy=-val(deltaEnergy(m,v,velocity));
 const idealDissipatedEnergy=-(m/2*velocity*velocity)*Math.expm1(-2*exposure);
 check(dissipatedEnergy>0&&Math.abs(dissipatedEnergy-idealDissipatedEnergy)<=2e-8*idealDissipatedEnergy,'Unresolved drag energy update');
 return {velocity:v,externalMomentum,dissipatedEnergy,idealDissipatedEnergy};
}
function initialCheck(initial,dt,drag,panels,maxEvents){
 check(initial?.partition!==undefined&&bound(dt,0,100)&&bound(drag,0,1e4)&&Number.isInteger(panels)&&bound(panels,1,256)&&Number.isInteger(maxEvents)&&bound(maxEvents,1,10000),'Invalid split settings');
 check(initial.aperture===undefined&&initial.thermalWalls===undefined,'Only closed translating partition supported');
 check(dt===0||initial.t+dt>initial.t,'Unrepresentable requested time');
}
/** Symmetric kick/ballistic/kick splitting. Nonzero-drag incomplete children
 * refuse atomically; no claim of exact continuous drag collision times. */
export function advanceDragPartition(initial,dt,{drag=0,panels=16,maxEvents=10000}={}){
 initialCheck(initial,dt,drag,panels,maxEvents);
 if(drag===0||dt===0){const a=advancePartitionHardSpheres(initial,dt,maxEvents);return {...a,dragMomentum:0,dragDissipatedEnergy:0,energyResidual:a.energyChange,splitPanels:0,timeError:0,dragModel:'exact-ballistic'};}
 let s=advancePartitionHardSpheres(initial,0,maxEvents).state;
 let dragP=[],diss=[],wallP=[[],[],[]],walls=Array.from({length:6},()=>[]),side=[[],[]],stop=[[],[]];
 const events=[],flights=[],boundaryScale=[0,0,0];let elapsed=0;
 const kick=z=>{const q=s.partition,k=partitionDragKick({velocity:q.v,m:q.m,exposure:z});dragP=sum(dragP,deltaMomentum(q.m,k.velocity,q.v));boundaryScale[0]+=Math.abs(k.externalMomentum);diss=sum(diss,neg(deltaEnergy(q.m,k.velocity,q.v)));q.v=k.velocity;};
 for(let i=0;i<panels;i++){
  const target=i===panels-1?dt:dt*(i+1)/panels,h=target-elapsed,z=drag*h/2;
  check(h>0&&z>0&&z<=80&&s.t+h>s.t,'Unresolved split panel');
  kick(z);
  check(events.length<maxEvents,'Split event budget exhausted');
  const a=advancePartitionHardSpheres(s,h,maxEvents-events.length);
  check(a.status==='complete'&&a.remaining===0,'Incomplete ballistic panel; split refused atomically');
  s=a.state;kick(z);elapsed=target;
  // validate final kicked state against actual parent contract.
  s=advancePartitionHardSpheres(s,0,1).state;
  events.push(...a.events);flights.push(...a.flights);
  for(let j=0;j<3;j++)wallP[j]=sum(wallP[j],[a.boundaryMomentum[j]]);
  for(let j=0;j<6;j++){walls[j]=sum(walls[j],[a.wallImpulse[j]]);boundaryScale[j>>1]+=a.wallImpulse[j];}
  for(let j=0;j<2;j++){side[j]=sum(side[j],[a.partitionImpulse[j]]);stop[j]=sum(stop[j],[a.stopImpulse[j]]);boundaryScale[0]+=a.stopImpulse[j];}
 }
 const timeError=val(diff(s.t,initial.t+dt));check(timeError===0,'Unresolved split clock');
 // Endpoint energy/momentum from stored velocity changes, not sums of rounded energies.
 let gasE=[],deltaP=[[],[],[]];for(let i=0;i<s.particles.length;i++){const p=s.particles[i],q=initial.particles[i];check(p.id===q.id,'Partition identity changed');for(let j=0;j<3;j++){gasE=sum(gasE,deltaEnergy(p.m,p.v[j],q.v[j]));deltaP[j]=sum(deltaP[j],deltaMomentum(p.m,p.v[j],q.v[j]));}}
 const q=s.partition,p=initial.partition,partE=deltaEnergy(q.m,q.v,p.v),deltaE=sum(gasE,partE);
 deltaP[0]=sum(deltaP[0],deltaMomentum(q.m,q.v,p.v));const boundaryMomentum=wallP.map(val);boundaryMomentum[0]=val(sum(wallP[0],dragP));
 const authoritativeBoundaryMomentum=boundaryMomentum.map((x,j)=>boundaryScale[j]===0||Math.abs(x)>1e-10*boundaryScale[j]?x:null);
 const momentumResidual=deltaP.map((a,j)=>val(sum(a,neg(j===0?sum(wallP[j],dragP):wallP[j]))));
 const wallImpulse=walls.map(val),partitionImpulse=side.map(val),stopImpulse=stop.map(val),areas=[s.box[1]*s.box[2],s.box[1]*s.box[2],s.box[0]*s.box[2],s.box[0]*s.box[2],s.box[0]*s.box[1],s.box[0]*s.box[1]];
 return {state:s,elapsed:dt,remaining:0,status:'complete',tie:[],events,flights,wallImpulse,wallPressure:wallImpulse.map((x,j)=>x===0?0:x/areas[j]/dt),partitionImpulse,partitionPressure:partitionImpulse.map(x=>x===0?0:x/areas[0]/dt),stopImpulse,gasEnergyChange:val(gasE),partitionEnergyChange:val(partE),energyChange:val(deltaE),boundaryMomentum,authoritativeBoundaryMomentum,momentumResidual,dragMomentum:val(dragP),dragDissipatedEnergy:val(diss),energyResidual:val(sum(deltaE,diss)),splitPanels:panels,dragModel:'symmetric-ballistic-split',timeError};
}
export function partitionDragRefinement(initial,dt,options={}){
 const panels=options.panels??16;check(Number.isInteger(panels)&&bound(panels,1,128),'Invalid refinement panels');
 const coarse=advanceDragPartition(initial,dt,{...options,panels}),fine=advanceDragPartition(initial,dt,{...options,panels:2*panels});
 check(coarse.status==='complete'&&fine.status==='complete','Incomplete refinement');
 return {coarse,fine,positionDifference:fine.state.partition.x-coarse.state.partition.x,velocityDifference:fine.state.partition.v-coarse.state.partition.v,energyDifference:fine.dragDissipatedEnergy-coarse.dragDissipatedEnergy,eventCountDifference:fine.events.length-coarse.events.length};
}
/** Isolated finite-mass normal encounter. Caller must establish contact and
 * exclude shared ties; not automatically applied by the live parent loop. */
export function thermalPartitionEncounter({m,partitionMass,velocity,partitionVelocity,side,kT,accommodation=1,uniforms}={}){
 check(mass(m)&&mass(partitionMass)&&vec(velocity)&&vel(partitionVelocity)&&(side===-1||side===1)&&bound(kT,1e-180,1e6)&&bound(accommodation,0,1)&&dense(uniforms)&&uniforms.length===2&&bound(uniforms[0],0,1)&&uniforms[0]<1&&uniforms[1]>0&&uniforms[1]<1,'Invalid thermal partition encounter');
 const re=diff(velocity[0],partitionVelocity),incomingRelative=val(re);
 check(side*esign(re)<0&&Math.abs(incomingRelative)>=1e-100,'Expected resolved incoming relative velocity');
 const scale=Math.max(m,partitionMass),a=m/scale,b=partitionMass/scale,mu=m*(b/(a+b)),sigma=Math.sqrt(kT)/Math.sqrt(mu);
 check(sigma<=1e3,'Unsupported thermal relative speed scale');
 const diffuse=uniforms[0]<accommodation,outgoingRelative=diffuse?side*sigma*Math.sqrt(-2*Math.log(uniforms[1])):-incomingRelative;
 check(outgoingRelative!==0&&Math.abs(outgoingRelative)>=1e-100&&Number.isFinite(outgoingRelative),'Unsupported outgoing relative velocity');
 const d=outgoingRelative-incomingRelative,dv=d*b/(a+b),dq=-d*a/(a+b),v=velocity[0]+dv,q=partitionVelocity+dq;
 const vp=val(diff(v,velocity[0])),qp=val(diff(q,partitionVelocity)),actualRelative=val(diff(v,q));
 check(vel(v)&&vel(q)&&dv!==0&&dq!==0&&vp!==0&&qp!==0&&Math.abs(vp-dv)<=1e-8*Math.abs(dv)&&Math.abs(qp-dq)<=1e-8*Math.abs(dq)&&side*actualRelative>0&&Math.abs(actualRelative-outgoingRelative)<=1e-8*Math.abs(outgoingRelative),'Unresolved thermal partition transfer');
 const J=deltaMomentum(m,v,velocity[0]),Jq=deltaMomentum(partitionMass,q,partitionVelocity),momentumResidual=val(sum(J,Jq));
 const actualE=val(sum(deltaEnergy(m,v,velocity[0]),deltaEnergy(partitionMass,q,partitionVelocity)));
 const idealHeatRaw=diffuse?val(deltaEnergy(mu,outgoingRelative,incomingRelative)):0;
 const energyScale=mu/2*(outgoingRelative*outgoingRelative+incomingRelative*incomingRelative);
 check(Math.abs(actualE-idealHeatRaw)<=1e-8*energyScale,'Unresolved encounter-scale energy conservation');
 const heatResolved=!diffuse||Math.abs(idealHeatRaw)>1e-10*energyScale&&Math.abs(actualE-idealHeatRaw)<=1e-8*Math.abs(idealHeatRaw);
 const heatIn=heatResolved?(diffuse?actualE:0):null;
 return {velocity:[v,velocity[1],velocity[2]],partitionVelocity:q,diffuse,incomingRelative,outgoingRelative,actualRelative,reducedMass:mu,sigma,gasImpulse:val(J),partitionImpulse:val(Jq),momentumResidual,storedEnergyChange:actualE,idealHeatRaw,modelEnergyResidual:val(diff(actualE,idealHeatRaw)),heatIn,heatResolved,energyResidual:heatIn===null?null:val(diff(actualE,heatIn))};
}
export function seededThermalPartitionEncounter(settings,seed){
 const d=thermalWallUniforms(seed);return {...thermalPartitionEncounter({...settings,uniforms:d.uniforms.slice(0,2)}),nextSeed:d.nextSeed};
}
