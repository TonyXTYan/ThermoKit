// Pancake vertical gamma geometry and separate ideal-isothermal/finite-rate
// prescribed crank references. SI lengths, litres, kPa, mol, J, s.
import {gammaSlider,gammaTwoZonePressure} from './gamma.js';
import {R} from './thermo.js';
const TURN=2*Math.PI, EPS=Number.EPSILON;
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
const nonnegative=(x,max)=>x===0||bounded(x,1e-10,max);
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
export const defaultPancakeGeometry=Object.freeze({chamberRadius:.04,displacerRadius:.0395,displacerThickness:.003,hotClearance:.001,coldClearance:.001,displacerCrank:.0015,displacerRod:.02,powerRadius:.006,powerCrank:.0015,powerRod:.02,powerClearance:.002,ductVolume:.0005});
function geometry(config={}){
 const g={...defaultPancakeGeometry,...config};
 const {chamberRadius:rc,displacerRadius:rd,displacerThickness:th,hotClearance:hc,coldClearance:cc,displacerCrank:dc,displacerRod:dr,powerRadius:rp,powerCrank:pc,powerRod:pr,powerClearance:cl,ductVolume:duct}=g;
 check(bounded(rc,.005,.25)&&bounded(rd,.001,rc-1e-6)&&bounded(th,1e-4,.02)&&[hc,cc,cl].every(x=>bounded(x,1e-5,.03))&&[dc,pc].every(x=>bounded(x,1e-5,.02))&&bounded(dr,1.01*dc,Math.min(.5,100*dc))&&bounded(pr,1.01*pc,Math.min(.5,100*pc))&&bounded(rp,.0005,.05)&&bounded(duct,0,.1),'Invalid bounded pancake geometry');
 const chamberArea=Math.PI*rc*rc*1000,powerArea=Math.PI*rp*rp*1000;
 // Internal gas bypass around the finite disc thickness, rod volume ignored.
 const annularVolume=Math.PI*(rc-rd)*(rc+rd)*th*1000;
 const chamberVolume=chamberArea*(hc+cc+2*dc)+annularVolume+duct;
 return {...g,chamberArea,powerArea,annularVolume,chamberVolume};
}
function atGeometry(g,theta,lead){
 const [p,dp]=gammaSlider(theta,g.powerRod,g.powerCrank),[d,dd]=gammaSlider(theta+lead,g.displacerRod,g.displacerCrank);
 const hotGap=g.hotClearance+2*g.displacerCrank*d,coldGap=g.coldClearance+2*g.displacerCrank*(1-d),powerGap=g.powerClearance+2*g.powerCrank*p;
 const hotVolume=g.chamberArea*hotGap,coldChamberVolume=g.chamberArea*coldGap,powerVolume=g.powerArea*powerGap;
 const totalVolume=g.chamberVolume+powerVolume,coldVolume=coldChamberVolume+g.annularVolume+g.ductVolume+powerVolume;
 const dHotVolume=2*g.displacerCrank*g.chamberArea*dd,dTotalVolume=2*g.powerCrank*g.powerArea*dp;
 const hotContactFraction=hotVolume/(hotVolume+coldChamberVolume);
 return {angle:theta,power:p,displacer:d,hotGap,coldGap,powerGap,hotVolume,coldChamberVolume,powerVolume,annularVolume:g.annularVolume,ductVolume:g.ductVolume,totalVolume,coldVolume,dHotVolume,dColdVolume:dTotalVolume-dHotVolume,dTotalVolume,hotContactFraction,coldContactFraction:1-hotContactFraction};
}
function phase(degrees){check(bounded(degrees,-180,180),'Crank lead outside −180..180 degrees');return degrees*Math.PI/180}
export function pancakeGammaGeometry({geometry:cfg,lead=90,angle=0}={}){
 check(bounded(angle,0,360),'Angle outside 0..360 degrees');
 return {...atGeometry(geometry(cfg),angle===360?0:angle*Math.PI/180,phase(lead)),angleDegrees:angle};
}
function setup({geometry:cfg,lead=90,hot=330,cold=300,n=.001}={}){
 check(bounded(hot,250,450)&&bounded(cold,250,450)&&hot>=cold&&bounded(n,1e-6,1),'Invalid low-temperature gamma reservoirs/charge');
 return {g:geometry(cfg),lead:phase(lead),leadDegrees:lead,hot,cold,n,k:n*R};
}
function twoZone(p,theta){
 const g=atGeometry(p.g,theta,p.lead),P=gammaTwoZonePressure(p.k,g.hotVolume,g.coldVolume,p.hot,p.cold);
 const nh=P*g.hotVolume/(R*p.hot),nc=P*g.coldVolume/(R*p.cold),T=P*g.totalVolume/p.k;
 const d=g.hotVolume/p.hot+g.coldVolume/p.cold;
 const dHotMoles=p.n*(g.dHotVolume*g.coldVolume-g.hotVolume*g.dColdVolume)/(p.hot*p.cold*d*d);
 return {...g,P,T,hotTemperature:p.hot,coldTemperature:p.cold,hotMoles:nh,coldMoles:nc,dHotMoles,workPerRadian:P*g.dTotalVolume,hotExpansionPerRadian:P*g.dHotVolume};
}
export function pancakeGammaIsothermalState(settings={}){
 check(bounded(settings.angle??0,0,360),'Angle outside 0..360 degrees');
 const p=setup(settings),a=settings.angle??0;return {...twoZone(p,a===360?0:a*Math.PI/180),angleDegrees:a};
}
function idealIntegral(p,N){
 const h=TURN/N,work=[],hot=[],absolute=[];
 for(let i=0;i<=N;i++){const s=twoZone(p,i===N?0:i*h),w=i===0||i===N?1:i%2?4:2;work.push(w*s.workPerRadian);hot.push(w*s.hotExpansionPerRadian);absolute.push(w*Math.abs(s.hotExpansionPerRadian))}
 const rawQh=sum(hot)*h/3,scale=sum(absolute)*h/3,zeroPhase=p.leadDegrees===0||Math.abs(p.leadDegrees)===180;
 const Qh=zeroPhase?0:Math.abs(rawQh)<=64*EPS*scale?null:rawQh;
 return {rawWork:sum(work)*h/3,Qh,rawQh,scale};
}
export function pancakeGammaIsothermalCycle(settings={},panels=256){
 check(Number.isSafeInteger(panels)&&panels%2===0&&panels>=64&&panels<=2048,'Invalid even isothermal panel count');
 const p=setup(settings),a=idealIntegral(p,panels),b=idealIntegral(p,2*panels),carnot=(p.hot-p.cold)/p.hot;
 // Exact cycle identity for perfect regeneration: W=(1-Tc/Th)∮P dVh.
 const W=p.hot===p.cold||p.leadDegrees===0||Math.abs(p.leadDegrees)===180?0:b.Qh===null?null:carnot*b.Qh;
 const discrepancy=Math.abs(b.rawQh-a.rawQh),integrationResidual=W===null?null:b.rawWork-W;
 return {mode:'two-zone-isothermal-perfect-regeneration',panels:2*panels,W,Qh:b.Qh,Qc:W===null||b.Qh===null?null:W-b.Qh,rawWork:b.rawWork,heatDiscrepancy:discrepancy,integrationResidual,carnot,efficiency:W!==null&&W>0&&b.Qh>0?carnot:null,convergence:discrepancy<=1e-8*Math.max(b.scale,1e-30)&&integrationResidual!==null&&Math.abs(integrationResidual)<=1e-8*Math.max(b.scale,1e-30)?'resolved':'refine-or-unresolved',states:Array.from({length:2*panels+1},(_,i)=>({...twoZone(p,i===2*panels?0:i*TURN/(2*panels)),angle:i*TURN/(2*panels)}))};
}

const G8=[[0.019855071751231912,0.050614268145188532],[0.10166676129318664,0.11119051722668721],[0.2372337950418355,0.15685332293894344],[0.40828267875217511,0.18134189168918083],[0.59171732124782483,0.18134189168918083],[0.7627662049581645,0.15685332293894344],[0.89833323870681336,0.11119051722668721],[0.98014492824876809,0.050614268145188532]];
const G16=[[0.0052995325041750307,0.013576229705877088],[0.0277124884633837,0.031126761969323728],[0.067184398806084122,0.047579255841246303],[0.1222977958224985,0.062314485627767036],[0.19106187779867811,0.074797994408288354],[0.27099161117138632,0.084578259697501323],[0.35919822461037054,0.09130170752246182],[0.45249374508118129,0.09472530522753432],[0.54750625491881877,0.09472530522753432],[0.64080177538962946,0.09130170752246182],[0.72900838882861363,0.084578259697501323],[0.80893812220132189,0.074797994408288354],[0.87770220417750155,0.062314485627767036],[0.93281560119391593,0.047579255841246303],[0.9722875115366163,0.031126761969323728],[0.99470046749582497,0.013576229705877088]];
// Uniform bulk ideal diatomic gas, contact fractions are prescribed geometric
// proxies. Independent analytic two-bath panel, not the two-zone isothermal
// model and not a coupled flywheel/flow/regenerator calculation.
function phi(z){
 if(Math.abs(z)<.01){let p1=1,p2=.5,t1=1,t2=.5;for(let k=1;k<=10;k++){t1*=-z/(k+1);t2*=-z/(k+2);p1+=t1;p2+=t2}return [p1,p2]}
 const p1=-Math.expm1(-z)/z;return [p1,(1-p1)/z];
}
function logRatio(a,b){const x=(b-a)/a;return Math.abs(x)<.5?Math.log1p(x):Math.log(b/a)}
function accumulator(){let s=0,c=0;return {add:x=>{const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t},value:()=>s+c}}
function finiteSetup(settings={}){
 const p=setup(settings),{rpm=60,hotConductance=.1,coldConductance=.1,leakConductance=0,insulatedInitialTemperature=(p.hot+p.cold)/2}=settings;
 check(bounded(rpm,1,600)&&[hotConductance,coldConductance,leakConductance].every(x=>nonnegative(x,1000))&&bounded(insulatedInitialTemperature,1,1e4),'Invalid gamma thermal drive/contact settings');
 return {...p,rpm,period:60/rpm,hotConductance,coldConductance,leakConductance,insulatedInitialTemperature,C:2.5*p.k,exponent:1/2.5};
}
function plan(p,N){
 const h=TURN/N,dt=p.period/N,geo=Array.from({length:N+1},(_,i)=>atGeometry(p.g,i===N?0:i*h,p.lead)),v0=geo[0].totalVolume,panels=[];
 const bSum=accumulator();let added=0;
 for(let i=0;i<N;i++){
  const a0=geo[i],a1=geo[i+1],mid=atGeometry(p.g,(i+.5)*h,p.lead),L=logRatio(a0.totalVolume,a1.totalVolume),a=p.exponent*L;
  const bh=p.hotConductance*mid.hotContactFraction*dt/p.C,bc=p.coldConductance*mid.coldContactFraction*dt/p.C,b=bh+bc,z=sum([a,b]);
  check(b<=20,'Thermal panel too stiff; reduce conductance/rate ratio or refine panels');
  const [p1,p2]=phi(z),source=sum([bh*p.hot,bc*p.cold]),scale0=(a0.totalVolume/v0)**p.exponent,scale1=(a1.totalVolume/v0)**p.exponent,eB=Math.exp(-b),add=source*p1*scale1;
  panels.push({a0,a1,mid,L,a,b,bh,bc,z,p1,p2,source,scale0,scale1,eB,add,dt});
  bSum.add(b);added=eB*added+add;
 }
 const totalB=bSum.value(),initialT=totalB===0?p.insulatedInitialTemperature:added/(-Math.expm1(-totalB));
 check(bounded(initialT,1,1e4),'Periodic bulk temperature outside reference domain');
 return {panels,initialT,totalB};
}
function entropyPanel(p,s,T0,tempError){
 if(s.b===0)return [0,0];
 const {a,bh,bc,z,source}=s;
 const rule=nodes=>{
  let v=0,error=0;for(const [u,w] of nodes){
   const [p1]=phi(z*u),e=Math.exp(-z*u),T=T0*e+source*u*p1;
   const ht=[(p.hot-T0)*e,u*a*p.hot*p1,u*bc*(p.hot-p.cold)*p1],ct=[(p.cold-T0)*e,u*a*p.cold*p1,u*bh*(p.cold-p.hot)*p1];
   const hotGap=sum(ht),coldGap=sum(ct),he=tempError*e+64*EPS*sum(ht.map(Math.abs)),ce=tempError*e+64*EPS*sum(ct.map(Math.abs));
   v+=w*(bh*hotGap*hotGap/(T*p.hot)+bc*coldGap*coldGap/(T*p.cold));
   error+=w*(bh*(2*Math.abs(hotGap)*he+he*he)/(T*p.hot)+bc*(2*Math.abs(coldGap)*ce+ce*ce)/(T*p.cold));
  }return [p.C*v,p.C*error];
 };
 const [fine,err]=rule(G16),[coarse]=rule(G8);
 return Number.isFinite(fine)&&fine>=0&&Math.abs(fine-coarse)<=1e-8*Math.max(fine,1e-300)&&err<=1e-3*Math.max(fine,1e-300)?[fine,err+Math.abs(fine-coarse)]:null;
}
function bulkState(p,g,T,theta,time){
 const P=p.k*T/g.totalVolume,hotMoles=p.n*g.hotVolume/g.totalVolume,coldMoles=p.n*g.coldVolume/g.totalVolume;
 return {...g,angle:theta,time,P,T,hotMoles,coldMoles,U:p.C*T,
  dHotMoles:p.n*(g.dHotVolume*g.totalVolume-g.hotVolume*g.dTotalVolume)/g.totalVolume**2,
  hotHeatRate:p.hotConductance*g.hotContactFraction*(p.hot-T),coldHeatRate:p.coldConductance*g.coldContactFraction*(p.cold-T),workRate:P*g.dTotalVolume*TURN/p.period};
}
function run(p,N,trace){
 const {panels,initialT,totalB}=plan(p,N),W=accumulator(),H=accumulator(),C=accumulator(),D=accumulator(),S=accumulator(),gross=accumulator();
 let y=initialT,temperature=initialT,entropyResolved=true;
 // Conservative heuristic scale for inherited binary64 temperature error,
 // including repeated geometry and affine recurrence rounding.
 const tempError=64*EPS*(N+1)*Math.max(initialT,p.hot);
 const heatErrorH=accumulator(),heatErrorC=accumulator(),entropyError=accumulator();
 const points=trace?[{...bulkState(p,panels[0].a0,initialT,0,0),W:0,Qh:0,Qc:0,dU:0,entropyProduction:0}]:null;
 let minTemperature=initialT,maxTemperature=initialT;
 for(const [i,s] of panels.entries()){
  const T0=temperature,{a,b,bh,bc,z,p1,p2,source}=s;
  // Y=T(V/V0)^(R/Cv) removes accumulated adiabatic exponent drift.
  const dy=sum([Math.expm1(-b)*y,s.add]);y=Math.abs(dy)<.5*y?y+dy:s.eB*y+s.add;
  temperature=y/s.scale1;
  check(bounded(temperature,1,1e4),'Bulk temperature leaves reference domain');
  minTemperature=Math.min(minTemperature,temperature);maxTemperature=Math.max(maxTemperature,temperature);
  const avg=sum([T0*p1,source*p2]),w=p.C*a*avg;
  const dU=p.C*sum([bh*(p.hot-T0),bc*(p.cold-T0),-a*T0])*p1;
  // Exact rearrangements of Ti−meanT for each contact, preserving sign
  // in the high-conductance and near-steady limits.
  const qh=p.C*bh*sum([(p.hot-T0)*p1,(a*p.hot+bc*(p.hot-p.cold))*p2]);
  const qc=p.C*bc*sum([(p.cold-T0)*p1,(a*p.cold+bh*(p.cold-p.hot))*p2]);
  const sp=entropyPanel(p,s,T0,tempError);
  heatErrorH.add(p.C*bh*tempError*Math.abs(p1));heatErrorC.add(p.C*bc*tempError*Math.abs(p1));if(sp===null)entropyResolved=false;else {S.add(sp[0]);entropyError.add(sp[1]);}
  W.add(w);H.add(qh);C.add(qc);D.add(dU);gross.add(Math.abs(w)+Math.abs(qh)+Math.abs(qc)+Math.abs(dU));
  if(trace){const f=(i+1)/N;points.push({...bulkState(p,s.a1,temperature,f*TURN,f*p.period),W:W.value(),Qh:H.value(),Qc:C.value(),dU:D.value(),entropyProduction:entropyResolved?S.value():null})}
 }
 const rawGasQh=H.value(),rawGasQc=C.value(),rawWork=W.value(),dU=D.value(),gasEntropy=entropyResolved?S.value():null;
 const deltaU=p.C*(temperature-initialT),deltaSgas=p.C*logRatio(initialT,temperature);
 const energyResidual=sum([dU,-rawGasQh,-rawGasQc,rawWork]),temperatureClosure=temperature-initialT,entropyLedger=sum([deltaSgas,-rawGasQh/p.hot,-rawGasQc/p.cold]);
 const carnot=(p.hot-p.cold)/p.hot,scale=gross.value();
 const directLeakHeat=p.leakConductance*(p.hot-p.cold)*p.period,leakEntropy=p.leakConductance*p.period*(p.hot-p.cold)**2/(p.hot*p.cold);
 const eh=heatErrorH.value()+64*EPS*scale,ec=heatErrorC.value()+64*EPS*scale;
 // A periodic one-reservoir system has exact Q=W=−T*S. Do not
 // infer a sign from cancellation of a nearly zero heat integral.
 let gasQh=p.hotConductance===0?0:Math.abs(rawGasQh)*1e-3>eh?rawGasQh:null;
 let gasQc=p.coldConductance===0?0:Math.abs(rawGasQc)*1e-3>ec?rawGasQc:null;
 let tw=null;
 if(totalB===0){gasQh=0;gasQc=0;tw=0;}
 else if(gasEntropy!==null&&p.coldConductance===0){tw=-p.hot*gasEntropy;gasQh=tw;gasQc=0;}
 else if(gasEntropy!==null&&p.hotConductance===0){tw=-p.cold*gasEntropy;gasQh=0;gasQc=tw;}
 else if(gasEntropy!==null&&gasQh!==null){
  const entTerm=p.cold*gasEntropy,heatTerm=carnot*gasQh,candidate=sum([heatTerm,-entTerm]);
  if(carnot===0||Math.abs(candidate)*1e-3>carnot*eh+p.cold*entropyError.value()+64*EPS*scale)tw=candidate;
 }
 const residual=tw===null?null:rawWork-tw;
 // Check both integrated ledger algebra and independent endpoint ΔU.
 const periodEnergyResidual=dU-deltaU;
 const closure=tw!==null&&gasQh!==null&&gasQc!==null&&Math.abs(temperatureClosure)<=1e-10*initialT&&Math.abs(energyResidual)<=1e-10*Math.max(scale,1e-30)&&Math.abs(periodEnergyResidual)<=1e-10*Math.max(scale,1e-30)+p.C*tempError&&Math.abs(residual)<=1e-8*Math.max(scale,1e-30)+eh+ec&&Math.abs(gasQh+gasQc-tw)<=1e-8*Math.max(scale,1e-30)+eh+ec;
 return {initialT,finalT:temperature,minTemperature,maxTemperature,totalB,gasQh,gasQc,Qh:gasQh===null?null:gasQh+directLeakHeat,Qc:gasQc===null?null:gasQc-directLeakHeat,rawGasQh,rawGasQc,rawWork,thermodynamicWork:tw,work:closure?tw:null,gasEntropy,entropyProduction:gasEntropy===null?null:gasEntropy+leakEntropy,entropyLedger,energyResidual,periodEnergyResidual,temperatureClosure,deltaU,deltaULedger:dU,deltaSgas,workDiscrepancy:residual,directLeakHeat,leakEntropy,grossEnergy:scale,closure,points};
}
export function pancakeGammaFiniteCycle(settings={},panels=256){
 check(Number.isSafeInteger(panels)&&panels>=64&&panels<=2048&&panels%2===0,'Invalid even finite-rate panel count');
 const p=finiteSetup(settings),coarse=run(p,panels,false),fine=run(p,2*panels,true),scale=Math.max(fine.grossEnergy,1e-30);
 const workDifference=coarse.work===null||fine.work===null?null:Math.abs(fine.work-coarse.work),heatDifference=[fine.gasQh,coarse.gasQh,fine.gasQc,coarse.gasQc].some(x=>x===null)?null:Math.max(Math.abs(fine.gasQh-coarse.gasQh),Math.abs(fine.gasQc-coarse.gasQc));
 const convergence=fine.closure&&coarse.closure&&workDifference!==null&&workDifference<=1e-3*Math.max(Math.abs(fine.work),Math.abs(coarse.work))+1e-12*scale&&heatDifference!==null&&heatDifference<=1e-5*scale?'resolved':'refine-or-unresolved';
 const carnot=(p.hot-p.cold)/p.hot,W=fine.work;
 const efficiency=convergence==='resolved'&&W!==null&&W>0&&fine.Qh>0&&W/fine.Qh<=carnot+64*EPS?W/fine.Qh:null;
 return {mode:'finite-rate-prescribed-bulk-air',panels:2*panels,rpm:p.rpm,period:p.period,heatCapacity:p.C,hot:p.hot,cold:p.cold,carnot,...fine,workDifference,heatDifference,convergence,efficiency,mechanicalDynamics:'prescribed-crank-only'};
}
