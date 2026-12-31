// Normalised pedagogical evaporative hybrid, not a physical apparatus model.
// Positive heat enters the apparatus; evaporation, damping and work leave it.
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const EPS=Number.EPSILON;
const GX=[.1834346424956498,.5255324099163290,.7966664774136267,.9602898564975363],GW=[.3626837833783620,.3137066458778873,.2223810344533745,.1012285362903763];
function twoSum(a,b){const s=a+b,z=s-a;return [s,(a-(s-z))+(b-z)]}
function twoProduct(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b),al=a-ah,bl=b-bh;return [p,((ah*bh-p)+ah*bl+al*bh)+al*bl]}
function heatRate(ambient,temperature,k,sink){const [gap,lo]=twoSum(ambient,-temperature),[p,r]=twoProduct(k,gap),[d,dl]=twoSum(p,-sink);return sum([d,dl,r,k*lo]);}
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c;}
function phi(z){return z===0?1:-Math.expm1(-z)/z;}
function oneMinusPhi(z){return Math.abs(z)<.01?z*(.5+z*(-1/6+z*(1/24+z*(-1/120+z/720)))):1-phi(z);}
function expRemainder(x){return Math.abs(x)<.01?x*x*(.5+x*(1/6+x*(1/24+x*(1/120+x*(1/720+x/5040))))):Math.expm1(x)-x;}
// Exact frozen constant evaporation sink, with separately evaluated signed
// ambient sensible heat to avoid subtractive cancellation. Entropy estimate
// uses positive segmented Gauss quadrature for sensible exchange only.
export function virtualBirdThermalNode({temperature,ambient,capacity,conductance,sink,time}){
 check(bounded(temperature,.25,4)&&bounded(ambient,.5,2)&&bounded(capacity,.1,10)&&bounded(conductance,0,10)&&bounded(sink,0,10+1e-7)&&bounded(time,0,1),'Invalid normalised thermal node');
 const z=conductance*time/capacity,a=-Math.expm1(-z),qEvap=sink*time;
 const delta=(heatRate(ambient,temperature,conductance,sink)/capacity)*time*phi(z),end=temperature+delta;
 check(bounded(end,.25,4),'Thermal node leaves admitted positive-temperature range');
 const qaParts=[capacity*(ambient-temperature)*a,qEvap*oneMinusPhi(z)],qAmbient=sum(qaParts);
 const ambientHeatResolved=qaParts[0]===0||qaParts[1]===0||Math.sign(qaParts[0])===Math.sign(qaParts[1])||Math.abs(qAmbient)>1e-9*sum(qaParts.map(Math.abs));
 let entropy=0;
 if(conductance&&time){
  const n=Math.max(16,Math.ceil(z*4)),half=time/(2*n);
  for(let i=0;i<n;i++)for(let j=0;j<GX.length;j++)for(const sign of [-1,1]){const t=(2*i+1+sign*GX[j])*half,u=conductance*t/capacity;
   const gap=(ambient-temperature)*Math.exp(-u)+sink*t/capacity*phi(u),temp=ambient-gap;
   check(temp>=.25-4*EPS&&temp<=4+4*EPS,'Thermal path leaves range');
   entropy+=GW[j]*conductance*gap*gap/(ambient*temp);
  }entropy*=half;
 }
 const storedDelta=capacity*(end-temperature),residual=storedDelta-(qAmbient-qEvap);
 check(Number.isFinite(entropy)&&entropy>=0&&Math.abs(residual)<=64*EPS*Math.max(1,capacity*temperature,Math.abs(qAmbient),qEvap),'Thermal ledger unresolved');
 return {temperature:end,temperatureChange:delta,ambientHeat:qAmbient,ambientHeatResolved,authoritativeAmbientHeat:ambientHeatResolved?qAmbient:null,evaporationOut:qEvap,storedDelta,energyResidual:residual,sensibleEntropyProduction:entropy};
}
// Finite reversible entropy transfer. Heat extraction from the warm node
// funds both heat into the cold node and a *real accounted* work increment.
export function virtualBirdReversibleDrive({head,body,headCapacity,bodyCapacity,rate,pressureSensitivity,time}){
 check(bounded(head,.25,4)&&bounded(body,.25,4)&&bounded(headCapacity,.1,10)&&bounded(bodyCapacity,.1,10)&&bounded(rate,0,10)&&bounded(pressureSensitivity,0,4)&&bounded(time,0,1),'Invalid normalised reversible drive');
 const gap=body-head,logPressureRatio=pressureSensitivity*gap;
 if(gap<=0||rate===0||pressureSensitivity===0||time===0)return {head,body,workStored:0,analyticWork:0,entropyTransfer:0,entropyResidual:0,logPressureRatio,status:'no-forward-drive'};
 const sEq=(headCapacity*bodyCapacity/(headCapacity+bodyCapacity))*Math.log1p(gap/head);
 const transfer=sEq*(-Math.expm1(-rate*time*logPressureRatio));
 const x=transfer/bodyCapacity,y=transfer/headCapacity;
 const dh=head*Math.expm1(y),db=body*Math.expm1(-x);
 const h=head+dh,b=body+db;
 const analyticWork=transfer*gap-bodyCapacity*body*expRemainder(-x)-headCapacity*head*expRemainder(y);
 const storedWork=-(headCapacity*(h-head)+bodyCapacity*(b-body));
 // Tiny reversible work can disappear in the rounded temperature state.
 // Freeze under-resolved exchange instead of monetising a phantom gradient.
 if(!(analyticWork>0&&storedWork>0&&Math.abs(storedWork-analyticWork)<=1e-7*analyticWork&&bounded(h,.25,4)&&bounded(b,.25,4))){
  return {head,body,workStored:0,analyticWork,entropyTransfer:0,entropyResidual:0,logPressureRatio,status:'under-resolved-drive'};
 }
 const entropyResidual=headCapacity*Math.log1p((h-head)/head)+bodyCapacity*Math.log1p((b-body)/body);
 // The exact submodel is reversible; do not interpret rounded residual as
 // physical negative entropy production.
 check(Math.abs(entropyResidual)<=1e-12*(headCapacity+bodyCapacity),'Reversible entropy ledger unresolved');
 return {head:h,body:b,workStored:storedWork,analyticWork,entropyTransfer:transfer,entropyResidual,logPressureRatio,status:'resolved-drive'};
}
export function virtualBirdPressureReference(head,body,sensitivity){
 check(bounded(head,.25,4)&&bounded(body,.25,4)&&bounded(sensitivity,0,4),'Invalid pressure reference');
 return {headPressure:Math.exp(sensitivity*(head-1)),bodyPressure:Math.exp(sensitivity*(body-1)),logPressureRatio:sensitivity*(body-head),pressureRatio:Math.exp(sensitivity*(body-head)),pressureDifference:Math.exp(sensitivity*(head-1))*Math.expm1(sensitivity*(body-head)),model:'synthetic-normalised-pressure'};
}
function settings(c){
 check(c&&bounded(c.ambient,.5,2)&&bounded(c.relativeHumidity,0,1)&&bounded(c.headCapacity,.1,10)&&bounded(c.bodyCapacity,.1,10)&&bounded(c.headConductance,0,10)&&bounded(c.bodyConductance,0,10)&&bounded(c.evaporationRate,0,1)&&bounded(c.latentCost,.1,10)&&bounded(c.driveRate,0,10)&&bounded(c.pressureSensitivity,0,4)&&bounded(c.tipEnergy,1e-7,10)&&bounded(c.dwell,.001,1)&&bounded(c.damping,0,1),'Invalid virtual bird settings');
 return c;
}
function validate(c,s){
 check(s&&bounded(s.head,.25,4)&&bounded(s.body,.25,4)&&bounded(s.wet,0,100)&&bounded(s.lift,0,c.tipEnergy)&&bounded(s.time,0,1e6)&&((s.phase==='upright'&&s.dwellRemaining===0&&s.lift<c.tipEnergy)||(s.phase==='tipped'&&s.lift===0&&bounded(s.dwellRemaining,Number.MIN_VALUE,c.dwell))),'Invalid virtual bird state');
 return {...s};
}
export const virtualBirdDefaults=Object.freeze({ambient:1,relativeHumidity:.25,headCapacity:1,bodyCapacity:2,headConductance:.8,bodyConductance:1,evaporationRate:.18,latentCost:2,driveRate:3,pressureSensitivity:2,tipEnergy:.015,dwell:.1,damping:.5});
export function virtualBirdInitial(config=virtualBirdDefaults,{head=config.ambient,body=config.ambient,wet=10}={}){
 const c=settings(config);return validate(c,{head,body,wet,lift:0,time:0,phase:'upright',dwellRemaining:0});
}
function thermalSegment(c,s,dt,L){
 const rate=c.evaporationRate*(1-c.relativeHumidity);
 if(rate&&s.wet>0&&dt>0){
  const wetTime=Math.min(dt,s.wet/rate),requested=Math.min(s.wet,rate*wetTime),remaining=Math.max(0,s.wet-requested),used=s.wet-remaining;
  if(used>0&&Math.abs(used-requested)<=1e-8*requested){
   // If the requested decrement cannot be represented faithfully, leave
   // both inventory and its latent heat unchanged; explicit status below.
   const a=virtualBirdThermalNode({temperature:s.head,ambient:c.ambient,capacity:c.headCapacity,conductance:c.headConductance,sink:c.latentCost*used/wetTime,time:wetTime});
   s.head=a.temperature;s.wet=remaining;L.ambientHeatHead+=a.ambientHeat;L.ambientHeadScale+=Math.abs(a.ambientHeat);L.ambientHeadUnresolved||=!a.ambientHeatResolved;L.evaporationOut+=a.evaporationOut;L.evaporated+=used;L.sensibleEntropyProduction+=a.sensibleEntropyProduction;
   if(dt>wetTime){const b=virtualBirdThermalNode({temperature:s.head,ambient:c.ambient,capacity:c.headCapacity,conductance:c.headConductance,sink:0,time:dt-wetTime});s.head=b.temperature;L.ambientHeatHead+=b.ambientHeat;L.ambientHeadScale+=Math.abs(b.ambientHeat);L.ambientHeadUnresolved||=!b.ambientHeatResolved;L.sensibleEntropyProduction+=b.sensibleEntropyProduction;}
  }else{L.inventoryUnderResolved=true;const a=virtualBirdThermalNode({temperature:s.head,ambient:c.ambient,capacity:c.headCapacity,conductance:c.headConductance,sink:0,time:dt});s.head=a.temperature;L.ambientHeatHead+=a.ambientHeat;L.ambientHeadScale+=Math.abs(a.ambientHeat);L.ambientHeadUnresolved||=!a.ambientHeatResolved;L.sensibleEntropyProduction+=a.sensibleEntropyProduction;}
 }else{const a=virtualBirdThermalNode({temperature:s.head,ambient:c.ambient,capacity:c.headCapacity,conductance:c.headConductance,sink:0,time:dt});s.head=a.temperature;L.ambientHeatHead+=a.ambientHeat;L.ambientHeadScale+=Math.abs(a.ambientHeat);L.ambientHeadUnresolved||=!a.ambientHeatResolved;L.sensibleEntropyProduction+=a.sensibleEntropyProduction;}
 const b=virtualBirdThermalNode({temperature:s.body,ambient:c.ambient,capacity:c.bodyCapacity,conductance:c.bodyConductance,sink:0,time:dt});s.body=b.temperature;L.ambientHeatBody+=b.ambientHeat;L.ambientBodyScale+=Math.abs(b.ambientHeat);L.ambientBodyUnresolved||=!b.ambientHeatResolved;L.sensibleEntropyProduction+=b.sensibleEntropyProduction;
}
export function virtualBirdStep(config,state,dt){
 const c=settings(config),s=validate(c,state);check(bounded(dt,0,.2)&&(dt===0||dt>=1e-8)&&s.time+dt<=1e6&&(dt===0||s.time+dt>s.time),'Invalid virtual step');
 const start={...s},events=[],L={ambientHeatHead:0,ambientHeatBody:0,ambientHeadScale:0,ambientBodyScale:0,ambientHeadUnresolved:false,ambientBodyUnresolved:false,evaporationOut:0,evaporated:0,workOut:0,dampingOut:0,sensibleEntropyProduction:0,dampingEntropyProduction:0,entropyTransfer:0,entropyResidual:0,storedDriveWork:0,inventoryUnderResolved:false};
 let remain=dt,elapsed=0,driveStatus='no-step';
 if(s.phase==='tipped'&&remain>0){
  const t=Math.min(remain,s.dwellRemaining);thermalSegment(c,s,t,L);elapsed=t;remain-=t;s.dwellRemaining-=t;driveStatus='tipped-dwell';
  if(s.dwellRemaining===0){s.phase='upright';events.push({kind:'reset',time:start.time+elapsed,bracket:[start.time+elapsed,start.time+elapsed],released:0,workOut:0,dampingOut:0});}
 }
 if(remain>0){
  thermalSegment(c,s,remain,L);
  const r=virtualBirdReversibleDrive({head:s.head,body:s.body,headCapacity:c.headCapacity,bodyCapacity:c.bodyCapacity,rate:c.driveRate,pressureSensitivity:c.pressureSensitivity,time:remain});
  driveStatus=r.status;
  if(r.workStored>0){
   const lift=s.lift+r.workStored,stored=lift-s.lift;
   if(stored>0&&Math.abs(stored-r.workStored)<=1e-7*r.workStored){
    s.head=r.head;s.body=r.body;s.lift=lift;L.storedDriveWork=stored;L.entropyTransfer=r.entropyTransfer;L.entropyResidual=r.entropyResidual;
    if(lift>=c.tipEnergy){
     const w=lift*(1-c.damping),d=lift-w;L.workOut+=w;L.dampingOut+=d;L.dampingEntropyProduction+=d/c.ambient;
     events.push({kind:'tip',time:start.time+dt,bracket:[start.time+elapsed,start.time+dt],released:lift,workOut:w,dampingOut:d,thresholdOvershoot:lift-c.tipEnergy});
     s.lift=0;s.phase='tipped';s.dwellRemaining=c.dwell;driveStatus='tip-threshold';
    }
   }else driveStatus='under-resolved-potential';
  }
 }
 s.time=start.time+dt;validate(c,s);
 L.ambientHeadUnresolved||=L.ambientHeadScale>0&&Math.abs(L.ambientHeatHead)<=1e-9*L.ambientHeadScale;L.ambientBodyUnresolved||=L.ambientBodyScale>0&&Math.abs(L.ambientHeatBody)<=1e-9*L.ambientBodyScale;L.authoritativeAmbientHeatHead=L.ambientHeadUnresolved?null:L.ambientHeatHead;L.authoritativeAmbientHeatBody=L.ambientBodyUnresolved?null:L.ambientHeatBody;
 const deltaThermal=c.headCapacity*(s.head-start.head)+c.bodyCapacity*(s.body-start.body),deltaMechanical=s.lift-start.lift,deltaEnergy=deltaThermal+deltaMechanical;
 const predicted=L.ambientHeatHead+L.ambientHeatBody-L.evaporationOut-L.workOut-L.dampingOut;
 const energyResidual=deltaEnergy-predicted,scale=Math.max(1,c.headCapacity*start.head,c.bodyCapacity*start.body,start.lift,Math.abs(predicted));
 check(Math.abs(energyResidual)<=1e-10*scale&&s.wet<=start.wet,'Virtual engine energy or mass ledger unresolved');
 return {state:s,events,driveStatus,pressureReference:virtualBirdPressureReference(s.head,s.body,c.pressureSensitivity),liquidUpperFraction:s.lift/c.tipEnergy,wetExhausted:s.wet===0,noEvaporativeDrive:s.wet===0||c.relativeHumidity===1||c.evaporationRate===0,ledger:{...L,deltaThermal,deltaMechanical,deltaEnergy,energyResidual,inventoryResidual:start.wet-s.wet-L.evaporated,partialEntropyProduction:L.sensibleEntropyProduction+L.dampingEntropyProduction}};
}
export function virtualBirdTrace(config,initial,{step,steps}){
 settings(config);check(bounded(step,1e-8,.2)&&Number.isSafeInteger(steps)&&steps>=0&&steps<=4096,'Invalid virtual trace budget');
 let s=validate(config,initial);const frames=[{...s}],events=[],ledger=[];for(let i=0;i<steps;i++){const r=virtualBirdStep(config,s,step);s=r.state;frames.push({...s});events.push(...r.events);ledger.push(r.ledger);}
 const totals={};for(const k of ['ambientHeatHead','ambientHeatBody','ambientHeadScale','ambientBodyScale','evaporationOut','evaporated','workOut','dampingOut','sensibleEntropyProduction','dampingEntropyProduction','storedDriveWork','entropyTransfer','entropyResidual','deltaThermal','deltaMechanical','deltaEnergy'])totals[k]=sum(ledger.map(v=>v[k]));
 totals.ambientHeadUnresolved=ledger.some(v=>v.ambientHeadUnresolved)||(totals.ambientHeadScale>0&&Math.abs(totals.ambientHeatHead)<=1e-9*totals.ambientHeadScale);totals.ambientBodyUnresolved=ledger.some(v=>v.ambientBodyUnresolved)||(totals.ambientBodyScale>0&&Math.abs(totals.ambientHeatBody)<=1e-9*totals.ambientBodyScale);totals.authoritativeAmbientHeatHead=totals.ambientHeadUnresolved?null:totals.ambientHeatHead;totals.authoritativeAmbientHeatBody=totals.ambientBodyUnresolved?null:totals.ambientHeatBody;totals.inventoryUnderResolved=ledger.some(v=>v.inventoryUnderResolved);totals.partialEntropyProduction=totals.sensibleEntropyProduction+totals.dampingEntropyProduction;totals.inventoryResidual=initial.wet-s.wet-totals.evaporated;totals.energyResidual=totals.deltaEnergy-(totals.ambientHeatHead+totals.ambientHeatBody-totals.evaporationOut-totals.workOut-totals.dampingOut);
 return {frames,events,totals,final:s,status:s.wet===0?'wet-exhausted':'finite-trace'};
}
