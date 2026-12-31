// Virtual normalized two-zone common-pressure gas and finite thermal store.
// Actual fixed parent geometry; prescribed crank, not hardware or rotor.
import {pancakeGammaGeometry} from './pancake-gamma.js';
const CV=1.5,CP=2.5,TURN=2*Math.PI,E=Number.EPSILON;
const check=(b,m)=>{if(!b)throw new RangeError(m)};
const bound=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const nonnegative=(x,b)=>x===0||bound(x,1e-12,b);
function grow(a,b){let q=b,o=[];for(const x of a){const s=q+x,bv=s-q,y=(q-(s-bv))+(x-bv);if(y)o.push(y);q=s}if(q)o.push(q);return o}
const expansion=xs=>xs.reduce(grow,[]);
const val=e=>e.reduce((a,b)=>a+b,0);
const sum=xs=>val(expansion(xs));
function prod(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b);return [p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh)]}
const mul=(a,b)=>expansion(a.flatMap(x=>b.flatMap(y=>prod(x,y))));
function log1pmx(x){if(Math.abs(x)<.02){let p=-x*x/2,s=p;for(let k=3;k<=18;k++){p*=-x*(k-1)/k;s+=p}return s}return Math.log1p(x)-x}
function setup(c={}){
 const {initial={},lead=90,turnsPerTime=.2,hotBath=1.1,coldBath=1,hotConductance=.5,coldConductance=.5,regeneratorCapacity=1,effectiveness=.7,duration=2,steps=128}=c;
 const {phaseTurns=0,hotTemperature=1,coldTemperature=1,regeneratorTemperature=1}=initial;
 check(bound(phaseTurns,-1,1)&&bound(lead,-180,180)&&bound(turnsPerTime,-2,2)&&(turnsPerTime===0||Math.abs(turnsPerTime)>=1e-8)&&bound(hotBath,.75,1.5)&&bound(coldBath,.75,hotBath)&&nonnegative(hotConductance,4)&&nonnegative(coldConductance,4)&&bound(regeneratorCapacity,.1,10)&&(effectiveness===0||bound(effectiveness,1e-12,1))&&[hotTemperature,coldTemperature,regeneratorTemperature].every(x=>bound(x,.5,1.5))&&(duration===0||bound(duration,1e-6,4))&&Number.isSafeInteger(steps)&&steps>=16&&steps<=512&&duration/steps<=.02,'Invalid bounded normalized two-zone model');
 const base=pancakeGammaGeometry({lead,angle:0}).totalVolume;
 return {initial:[hotTemperature,coldTemperature,regeneratorTemperature],phaseTurns,lead,turnsPerTime,hotBath,coldBath,hotConductance,coldConductance,regeneratorCapacity,effectiveness,duration,steps,base};
}
function geom(c,t){
 const phaseExpansion=expansion([c.phaseTurns,...prod(c.turnsPerTime,t)]),q=val(phaseExpansion),phaseResidual=sum([...phaseExpansion,-q]),raw=q%1,f=raw<0?1+raw:raw,angle=360*f;
 check(bound(q,-9,9)&&(raw===0||f>0&&f<1)&&((angle!==0&&angle!==180&&angle!==360)||raw===0||Math.abs(raw)===.5),'Unresolved phase wrapping');
 const frame=pancakeGammaGeometry({lead:c.lead,angle});
 const powDead=(raw===0||Math.abs(raw)===.5)&&phaseResidual===0;
 const wrapResidual=raw<0?sum([1,raw,-f]):0;
 const dispOffset=sum([...prod(f,360),...prod(phaseResidual,360),...prod(wrapResidual,360),c.lead,-180*Math.round((angle+c.lead)/180)]),dispDead=dispOffset===0;
 const nearPower=Math.min(Math.abs(raw),Math.abs(Math.abs(raw)-.5),1-Math.abs(raw)),margin=4096*E*Math.max(1,Math.abs(q));
 const geometryResolved=c.turnsPerTime===0||(powDead||nearPower>=margin)&&(dispDead||Math.abs(dispOffset)/360>=margin);
 const Vh=frame.hotVolume/c.base,Vc=frame.coldVolume/c.base,V=Vh+Vc;
 const dVh=dispDead||c.turnsPerTime===0?0:TURN*c.turnsPerTime*frame.dHotVolume/c.base,dV=powDead||c.turnsPerTime===0?0:TURN*c.turnsPerTime*frame.dTotalVolume/c.base,dVc=dV-dVh;
 return {phaseTurns:q,phaseResidual,angleDegrees:angle,volumeHot:Vh,volumeCold:Vc,volume:V,volumeRateHot:dVh,volumeRateCold:dVc,volumeRate:dV,authoritativeVolumeRateHot:geometryResolved?dVh:null,authoritativeVolumeRateCold:geometryResolved?dVc:null,authoritativeVolumeRate:geometryResolved?dV:null,geometryResolved,volumeResidual:V-frame.totalVolume/c.base};
}
const valid=x=>x.every(v=>bound(v,.25,4));
function entropyFlow(source,destination,store,eta){
 const delta=(store-source)/source,x=eta*delta;
 const regen=log1pmx(x)+x*delta/(1+delta);
 const exitDiff=sum([source,-destination,...prod(eta,store-source)]),mix=-log1pmx(exitDiff/destination);
 check(regen>=0&&mix>=0&&Number.isFinite(regen+mix),'Unresolved conditional flow entropy');
 return {regen,mix};
}
function rates(c,x,t,guard=true){
 if(!valid(x))throw new RangeError('Temperature outside two-zone domain');
 const [Th,Tc,Tr]=x,g=geom(c,t),{volumeHot:Vh,volumeCold:Vc,volume:V,volumeRateHot:dVh,volumeRateCold:dVc,volumeRate:dV}=g;
 const ah=Vh/Th,ac=Vc/Tc,den=ah+ac,p=1/den,nh=ah/den,nc=ac/den;
 check(bound(p,.08,6)&&bound(nh,.005,.995)&&bound(nc,.005,.995),'Common-pressure allocation outside admitted domain');
 const Qh=c.hotConductance*(c.hotBath-Th),Qc=c.coldConductance*(c.coldBath-Tc);
 const Ah=expansion([Qh,...prod(-CP*p,dVh)]),Bc=expansion([Qc,...prod(-CP*p,dVc)]);
 const numerator=sum([...mul([Vh],Bc),...mul([-Vc],Ah)]);
 const numScale=Vh*(Math.abs(Qc)+Math.abs(CP*p*dVc))+Vc*(Math.abs(Qh)+Math.abs(CP*p*dVh));
 const flowResolved=g.geometryResolved&&(numScale===0||Math.abs(numerator)>1e-10*numScale);
 // Flow sign follows numerator: denominator is positive for both directions.
 const forward=numerator>=0,source=forward?Tc:Th,destination=forward?Th:Tc;
 const deltaExit=c.effectiveness*(Tr-source),exit=source+deltaExit,hs=CP*source,he=CP*exit;
 const hh=forward?he:hs,hc=forward?hs:he,flow=numerator/(Vh*hc+Vc*hh);
 const regHeat=deltaExit===0||flow===0?0:-CP*deltaExit*Math.abs(flow),work=p*dV,dp=sum([Qh,Qc,-CP*work,-regHeat])/(CV*V);
 const dh=Th*sum([dp/p,dVh/Vh,-flow/nh]),dc=Tc*sum([dp/p,dVc/Vc,flow/nc]),dr=regHeat/c.regeneratorCapacity;
 const Sbath=c.hotConductance*(c.hotBath-Th)**2/(Th*c.hotBath)+c.coldConductance*(c.coldBath-Tc)**2/(Tc*c.coldBath);
 const terms=entropyFlow(source,destination,Tr,c.effectiveness);
 const Sreg=CP*Math.abs(flow)*terms.regen,Smix=CP*Math.abs(flow)*terms.mix;
 const dx=[dh,dc,dr],r=[Qh,Qc,work,flow,regHeat,Sbath,Sreg,Smix,Math.abs(flow)];
 check(dx.every(Number.isFinite)&&r.every(Number.isFinite),'Unrepresentable two-zone rate');
 if(guard)check(!x.some((v,i)=>v===.25&&dx[i]<0||v===4&&dx[i]>0),'Outward temperature-domain derivative');
 // Actual subsystem rate identities; raw floating diagnostics only.
 const hotResidual=sum([CV*Vh*dp,CP*p*dVh,-Qh,-hh*flow]);
 const coldResidual=sum([CV*Vc*dp,CP*p*dVc,-Qc,hc*flow]);
 return {...g,hotTemperature:Th,coldTemperature:Tc,regeneratorTemperature:Tr,pressure:p,hotMoles:nh,coldMoles:nc,moleResidual:sum([nh,nc,-1]),gasEnergy:CV*p*V,regeneratorEnergy:c.regeneratorCapacity*Tr,
  hotHeatRate:Qh,coldHeatRate:Qc,workRate:work,authoritativeWorkRate:g.geometryResolved?work:null,rawHotMoleRate:flow,hotMoleRate:flowResolved?flow:null,flowDirection:flowResolved?(flow>0?'cold-to-hot':flow<0?'hot-to-cold':'none'):'unresolved',rawFlowDirection:flow>0?'cold-to-hot':flow<0?'hot-to-cold':'none',flowResolved,sourceTemperature:source,exitTemperature:exit,regeneratorHeatRate:regHeat,pressureRate:dp,hotTemperatureRate:dh,coldTemperatureRate:dc,regeneratorTemperatureRate:dr,bathEntropyRate:Sbath,regeneratorEntropyRate:Sreg,mixingEntropyRate:Smix,hotRateResidual:hotResidual,coldRateResidual:coldResidual,dx,r};
}
export function pancakeGammaTwoZoneRates(config={}){const c=setup(config);return rates(c,c.initial,0)}
function increment(x,d){const z=x.map((v,i)=>v+d[i]);check(valid(z)&&d.every((a,i)=>a===0||(z[i]!==x[i]&&Math.abs((z[i]-x[i])-a)<=.001*Math.abs(a))),'Unrepresentable two-zone temperature increment');return z}
function advance(c,x,t,h){
 const a=rates(c,x,t),b=rates(c,increment(x,a.dx.map(v=>v*h/2)),t+h/2),d=rates(c,increment(x,b.dx.map(v=>v*h/2)),t+h/2),e=rates(c,increment(x,d.dx.map(v=>v*h)),t+h);
 const combine=(key,i)=>sum([a[key][i],2*b[key][i],2*d[key][i],e[key][i]])*h/6;
 return {state:increment(x,x.map((_,i)=>combine('dx',i))),integrals:a.r.map((_,i)=>combine('r',i)),abs:a.r.map((_,i)=>(Math.abs(a.r[i])+2*Math.abs(b.r[i])+2*Math.abs(d.r[i])+Math.abs(e.r[i]))*h/6),unresolved:[a,b,d,e].some(z=>!z.flowResolved)};
}
function run(c,N,points){
 let x=c.initial.slice(),a=Array.from({length:9},()=>[]),scale=Array(9).fill(0),unresolved=0;const h=c.duration/N,initial=rates(c,x,0),frames=points?[{time:0,...initial}]:[];
 if(c.duration>0)for(let i=0;i<N;i++){
  const t=i*h;check(c.turnsPerTime===0||geom(c,t).phaseTurns!==geom(c,(i+1)*h).phaseTurns,'Unrepresentable prescribed phase increment');
  const z=advance(c,x,t,h);x=z.state;if(z.unresolved)unresolved++;for(let j=0;j<9;j++){a[j]=grow(a[j],z.integrals[j]);scale[j]+=z.abs[j]}
  if(points){const endTime=i===N-1?c.duration:(i+1)*h;frames.push({time:endTime,...rates(c,x,endTime,false)})}
 }
 const end=rates(c,x,c.duration,false),I=a.map(val);
 const [Qh,Qc,W,flow,Qr,Sb,Sr,Sm,absFlow]=I;
 const dU=CV*sum([...prod(end.pressure,end.volume),...prod(-initial.pressure,initial.volume)]),dReg=c.regeneratorCapacity*(x[2]-c.initial[2]),dEnergy=sum([dU,dReg]),dN=end.hotMoles-initial.hotMoles;
 const dSgas=CP*sum([initial.hotMoles*Math.log1p((x[0]-c.initial[0])/c.initial[0]),initial.coldMoles*Math.log1p((x[1]-c.initial[1])/c.initial[1]),dN*Math.log(x[0]/x[1])])-Math.log1p((end.pressure-initial.pressure)/initial.pressure);
 const dSreg=c.regeneratorCapacity*Math.log1p((x[2]-c.initial[2])/c.initial[2]),entropy=sum([Sb,Sr,Sm]);
 const residuals=[sum([dN,-flow]),sum([dReg,-Qr]),sum([dU,-Qh,-Qc,W,Qr]),sum([dEnergy,-Qh,-Qc,W]),sum([dSgas,dSreg,-Qh/c.hotBath,-Qc/c.coldBath,-entropy])];
 const ledger={deltaHotMoles:dN,deltaGasEnergy:dU,deltaRegeneratorEnergy:dReg,deltaTotalEnergy:dEnergy,deltaGasEntropy:dSgas,deltaRegeneratorEntropy:dSreg,rawHeatHot:Qh,rawHeatCold:Qc,rawWork:W,rawHotMoleTransfer:flow,rawRegeneratorHeat:Qr,bathEntropyProduction:Sb,regeneratorEntropyProduction:Sr,mixingEntropyProduction:Sm,entropyProduction:entropy,absoluteMoleTransfer:absFlow,massResidual:residuals[0],regeneratorResidual:residuals[1],gasEnergyResidual:residuals[2],energyResidual:residuals[3],entropyResidual:residuals[4],normalizedResidual:Math.max(...residuals.map(Math.abs))/Math.max(1,...scale),unresolvedFlowPanels:unresolved};
 return {x,end,frames,I,scale,ledger};
}
export function pancakeGammaTwoZoneTrace(config={}){
 const c=setup(config),a=run(c,c.steps,false),b=run(c,2*c.steps,true);
 const refinement=[...b.x.map((v,i)=>Math.abs(v-a.x[i])),...b.I.map((v,i)=>Math.abs(v-a.I[i]))];
 const scaled=Math.max(...refinement.map((v,i)=>v/Math.max(1,i<3?Math.abs(b.x[i]):b.scale[i-3])));
 const converged=scaled<=2e-5&&b.ledger.normalizedResidual<=2e-5;
 const authoritative=i=>b.scale[i]===0?0:converged&&Math.abs(b.I[i])>1e-10*b.scale[i]&&refinement[i+3]<=1e-4*Math.abs(b.I[i])?b.I[i]:null;
 const ledger={...b.ledger,heatHot:authoritative(0),heatCold:authoritative(1),work:authoritative(2),hotMoleTransfer:authoritative(3),regeneratorHeat:authoritative(4)};
 return {mode:'normalized-prescribed-common-pressure-two-zone',final:b.end,frames:b.frames,ledger,panels:c.duration===0?0:2*c.steps,refinementDifference:refinement,scaledRefinement:scaled,status:converged?'resolved-practical-refinement':'refine-or-unresolved'};
}
