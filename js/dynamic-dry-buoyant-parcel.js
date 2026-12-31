// Virtual pressure-equilibrated dry parcel, fixed ambient profile, per-unit mass.
// State: anchored displacement z, velocity increment w, log thermal gain chi,
// signed bath heat Q, positive drag loss D, and gross heat G. SI units, no real weather model.
import {dryAtmosphereState,dryAdiabaticParcel} from './gravitational-thermodynamics.js';
import {R} from './thermo.js';
const E=Number.EPSILON;
function check(b,m){if(!b)throw new RangeError(m)}
const bound=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const nonnegative=(x,max)=>x===0||bound(x,1e-12,max);
function sum(xs){let s=0,c=0;for(const x of xs){let t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
function exactSum(xs){let e=[];for(let t of xs){const n=[];for(const x of e){const s=t+x,b=s-t,r=(t-(s-b))+(x-b);if(r!==0)n.push(r);t=s}if(t!==0)n.push(t);e=n}return sum(e)}
const zero=()=>[0,0,0,0,0,0],absTol=[1e-8,1e-9,1e-12,1e-5,1e-5,1e-5];
function parameters(cfg){
 const {atmosphere={},initialHeight=100,initialTemperature,initialVelocity=0,heatRelaxationRate=0,dragRate=0,duration=10,maxStep=.25,relativeTolerance=1e-8,maxSteps=4096}=cfg;
 const layers=atmosphere.layers??[{thickness:20000,lapseRate:.0065}];
 check(Array.isArray(layers)&&layers.length>=1&&layers.length<=64&&Array.from(layers).every(l=>l&&bound(l.thickness,1,1e5)), 'Outside bounded dynamic atmosphere layers');
 const topTerms=layers.map(l=>l.thickness),top=sum(topTerms);check(top<=1e5&&exactSum([1e5,...topTerms.map(x=>-x)])>=0&&bound(initialHeight,0,top)&&exactSum([...topTerms,-initialHeight])>=0,'Outside dynamic height domain');
 const ambient=dryAtmosphereState(atmosphere,initialHeight),T0=initialTemperature??ambient.temperature;
 check(bound(T0,100,2000)&&bound(initialVelocity,-200,200)&&(initialVelocity===0||Math.abs(initialVelocity)>=1e-10)&&nonnegative(heatRelaxationRate,2)&&nonnegative(dragRate,2)&&(duration===0||bound(duration,1e-6,120))&&bound(maxStep,.001,2)&&bound(relativeTolerance,1e-9,1e-4)&&Number.isSafeInteger(maxSteps)&&maxSteps>=1&&maxSteps<=8192,'Invalid dynamic parcel settings');
 const M=atmosphere.molarMass??.0289647,g=atmosphere.gravity??9.80665,gamma=atmosphere.gamma??1.4,Cp=gamma/(gamma-1)*R/M;
 return {atmosphere,layers:layers.length,top,topTerms,h0:initialHeight,T0,v0:initialVelocity,heatRelaxationRate,dragRate,duration,maxStep,rtol:relativeTolerance,maxSteps,M,g,Cp};
}
function state(p,y){
 const [z,w,chi,Q,D,G]=y,h=p.h0+z,v=p.v0+w;
 check(y.every(Number.isFinite)&&bound(h,0,p.top)&&exactSum([p.h0,z])>=0&&exactSum([...p.topTerms,-p.h0,-z])>=0&&bound(v,-500,500)&&exactSum([500,-p.v0,-w])>=0&&exactSum([500,p.v0,w])>=0&&bound(chi,-20,20)&&D>=0&&G>=0,'Outside dynamic parcel state domain');
 const a=dryAdiabaticParcel(p.atmosphere,p.h0,h,p.T0),Ta=a.endAmbient.temperature;
 const logTpChange=sum([a.logParcelTemperatureChange,chi]),Tp=p.T0*Math.exp(logTpChange),contrast=sum([a.rawLogTemperatureRatio,chi]);
 check(bound(Tp,1e-3,1e4)&&bound(Math.abs(contrast),0,12)&&bound(a.endAmbient.pressure,1e-100,1e100)&&bound(a.endAmbient.density,1e-100,1e100),'Outside representable pressure-equilibrated state');
 const hError=Math.abs(sum([p.h0,z,-h])),logError=a.temperatureContrastErrorScale+64*E*(Math.abs(a.rawLogTemperatureRatio)+Math.abs(chi))+hError*(Math.abs(a.dryLapseRate)+.1)/100;
 const rho=Math.exp(a.endAmbient.logPressure+Math.log(p.M/(R*Tp)));
 check(bound(rho,1e-100,1e100),'Outside representable parcel density');
 const rawBuoyancy=p.g*Math.expm1(contrast),heatRate=-p.Cp*p.heatRelaxationRate*Ta*Math.expm1(contrast),dragPower=p.dragRate*v*v;
 const rhs=[v,rawBuoyancy-p.dragRate*v,p.heatRelaxationRate*Math.expm1(-contrast),heatRate,dragPower,Math.abs(heatRate)];
 check(rhs.every(Number.isFinite),'Unrepresentable parcel rate');
 return {rhs,h,v,z,w,chi,Q,D,G,Ta,Tp,rho,a,contrast,logError,rawBuoyancy,heatRate,dragPower,logTpChange};
}
function rk(p,y,dt){
 const a=state(p,y).rhs,shift=(k,d)=>y.map((v,i)=>v+d*k[i]);
 const b=state(p,shift(a,dt/2)).rhs,c=state(p,shift(b,dt/2)).rhs,d=state(p,shift(c,dt)).rhs;
 const delta=a.map((v,i)=>dt/6*sum([v,2*b[i],2*c[i],d[i]]));
 const out=y.map((v,i)=>v+delta[i]);
 if(delta.some((x,i)=>x!==0&&out[i]===y[i]))throw new RangeError('Unrepresentable anchored increment');
 state(p,out);return out;
}
function snapshot(p,y,t,local,contrastRounding,motionRounding){
 const s=state(p,y),{z,w,chi,Q,D,G,v,Ta,Tp,a,contrast,rawBuoyancy,heatRate,dragPower,logTpChange}=s;
 const contrastError=s.logError+local[2]+contrastRounding;
 const buoyancy=contrastError===0||Math.abs(contrast)>1000*contrastError?rawBuoyancy:null;
 const heatAuthority=p.heatRelaxationRate===0?0:buoyancy===null?null:heatRate;
 const enthalpyChange=p.Cp*p.T0*Math.expm1(logTpChange),potentialChange=p.g*z,kineticChange=w*(p.v0+w/2),terms=[enthalpyChange,potentialChange,kineticChange],rawEnergyChange=sum(terms),rawBalanceResidual=sum([...terms,-Q,D]);
 const ledgerScale=sum([...terms.map(Math.abs),Math.abs(Q),Math.abs(D)]);
 const thermalLogError=256*E*(Math.abs(logTpChange)+Math.abs(chi)+Math.abs(z)/100)*(p.layers+1);
 const energyError=p.Cp*Tp*(local[2]+contrastRounding+s.logError+thermalLogError)+p.g*(local[0]+motionRounding[0])+Math.abs(v)*(local[1]+motionRounding[1])+64*E*ledgerScale;
 const energyChange=energyError===0||Math.abs(rawEnergyChange)>1000*energyError?rawEnergyChange:null;
 const heatError=local[3]+p.Cp*Tp*contrastRounding+64*E*G;
 const displacementError=local[0]+motionRounding[0],velocityIncrementError=local[1]+motionRounding[1];
 return {time:t,height:s.h,rawDisplacement:z,displacement:displacementError===0||Math.abs(z)>1000*displacementError?z:null,velocity:v,rawVelocityIncrement:w,velocityIncrement:velocityIncrementError===0||Math.abs(w)>1000*velocityIncrementError?w:null,displacementErrorScale:displacementError,velocityIncrementErrorScale:velocityIncrementError,logThermalGain:chi,ambientTemperature:Ta,parcelTemperature:Tp,ambientDensity:a.endAmbient.density,parcelDensity:s.rho,pressure:a.endAmbient.pressure,logPressure:a.endAmbient.logPressure,
  rawLogTemperatureRatio:contrast,logTemperatureRatio:buoyancy===null?null:contrast,temperatureContrastErrorScale:contrastError,rawBuoyantAcceleration:rawBuoyancy,buoyantAcceleration:buoyancy,rawHeatRatePerMass:heatRate,heatRatePerMass:heatAuthority,dragPowerPerMass:dragPower,
  enthalpyChange,potentialChange,kineticChange,rawEnergyChange,energyChange,rawHeatIn:Q,heatIn:heatError===0||Math.abs(Q)>1000*heatError?Q:null,dragLoss:D,grossHeatExchange:G,rawBalanceResidual,energyErrorScale:energyError,ledgerScale,localDefectIndicator:[...local]};
}
export function simulateDryBuoyantParcel(config={}){
 const p=parameters(config),local=zero();let y=zero(),t=0,step=Math.min(p.maxStep,p.duration),accepted=0,rejected=0,attempts=0,maxRatio=0,contrastRounding=0;const motionRounding=[0,0];
 const path=[snapshot(p,y,t,local,contrastRounding,motionRounding)];
 while(t<p.duration&&accepted<p.maxSteps&&attempts<32*p.maxSteps){
  attempts++;const dt=Math.min(step,p.duration-t);if(dt<1e-9||t+dt===t)break;
  let coarse,mid,fine;try{coarse=rk(p,y,dt);mid=rk(p,y,dt/2);fine=rk(p,mid,dt/2)}catch(e){if(!(e instanceof RangeError))throw e;rejected++;step=dt/2;continue}
  const defect=fine.map((x,i)=>Math.abs(x-coarse[i])/15),ratio=Math.max(...defect.map((x,i)=>x/(absTol[i]+p.rtol*Math.max(Math.abs(y[i]),Math.abs(fine[i])))));
  if(!Number.isFinite(ratio)||ratio>1){rejected++;step=dt*Math.max(.2,.8*ratio**(-.2));continue}
  const previous=state(p,y),next=state(p,fine);
  // Nonnegative drag integral and explicit exact disabled-channel invariants.
  if(fine[4]<y[4]||fine[5]<y[5]||(p.dragRate===0&&fine[4]!==0)||(p.heatRelaxationRate===0&&(fine[2]!==0||fine[3]!==0||fine[5]!==0))){rejected++;step=dt/2;continue}
  for(let i=0;i<6;i++)local[i]+=defect[i];
  // Local profile-rounding contribution to log thermal gain, not a rigorous global bound.
  const stageError=Math.max(previous.logError,next.logError),factor=Math.exp(Math.max(Math.abs(previous.contrast),Math.abs(next.contrast)));
  contrastRounding+=dt*p.heatRelaxationRate*factor*stageError;
  const forceError=p.g*factor*(stageError+contrastRounding+local[2]);
  motionRounding[0]+=dt*motionRounding[1]+.5*dt*dt*forceError;motionRounding[1]+=dt*forceError;
  t=dt===p.duration-t?p.duration:t+dt;y=fine;accepted++;maxRatio=Math.max(maxRatio,ratio);
  path.push(snapshot(p,y,t,local,contrastRounding,motionRounding));step=Math.min(p.maxStep,dt*(ratio===0?2:Math.min(2,Math.max(.5,.9*ratio**(-.2)))));
 }
 return {status:t===p.duration?'complete':'stopped-domain-or-resolution',requestedDuration:p.duration,elapsed:t,acceptedSteps:accepted,rejectedSteps:rejected,maxAcceptedErrorRatio:maxRatio,heatCapacityPressurePerMass:p.Cp,final:path[path.length-1],path};
}
