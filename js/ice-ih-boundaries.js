// IAPWS R14-08(2011), Eq. (1) and (6). International Association for the
// Properties of Water and Steam. https://iapws.org/public/documents/MdUFK/MeltSub2011.pdf
import {waterSaturation} from './water-saturation.js';
export const ICE_TRIPLE_T=273.16,ICE_TRIPLE_P=611.657,ICE_NUMERICAL_TRIPLE_P=611.654771007894;
const Tt=ICE_TRIPLE_T,Pt=ICE_TRIPLE_P;
const meltA=[1195393.37,80818.3159,3338.26860],meltB=[3,25.75,103.75];
const subA=[-21.2144006,27.3203819,-6.10598130],subB=[.00333333333,1.20666667,1.70333333];
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const bounded=(x,l,h)=>Number.isFinite(x)&&x>=l&&x<=h;
const sum=a=>a.reduce((x,y)=>x+y,0);
export function iceIhMeltingPressure(T){
 check(bounded(T,251.165,Tt),'Outside Ice Ih melting correlation domain');
 const logTheta=Math.log1p((T-Tt)/Tt),pressure=Pt*(1-sum(meltA.map((a,i)=>a*Math.expm1(meltB[i]*logTheta))));
 const dpdt=-Pt/Tt*sum(meltA.map((a,i)=>a*meltB[i]*Math.exp((meltB[i]-1)*logTheta)));
 return {T,pressure,dpdt,relativePressureUncertainty:.02,logPressureRatio:Math.log(pressure/Pt),model:'IAPWS-R14-08-2011-Ih-melting-correlation'};
}
export function iceIhSublimationPressure(T){
 check(bounded(T,50,Tt),'Outside Ice Ih sublimation correlation domain');
 const logTheta=Math.log1p((T-Tt)/Tt),theta=T/Tt;
 // Sum of the three decimal coefficients is exactly zero; retain the
 // cancellation at θ=1 instead of subtracting large powers.
 const s=sum(subA.map((a,i)=>a*Math.expm1(subB[i]*logTheta))),lp=s/theta;
 const derivative=(sum(subA.map((a,i)=>a*subB[i]*Math.exp(subB[i]*logTheta)))-s)/(theta*T);
 const pressure=Pt*Math.exp(lp),dpdt=pressure*derivative,q=(Tt-T)/T,q130=(130-T)/T;
 const last=T>130?4e-4*(q-Math.log1p(q)):1.4e-4+.04*(q130-Math.log1p(q130));
 const relativePressureUncertainty=Math.hypot(1.1e-5,.01*q,last);
 return {T,pressure,dpdt,relativePressureUncertainty,logPressureRatio:lp,model:'IAPWS-R14-08-2011-Ih-sublimation-correlation'};
}
export function iceIhBoundaryTemperature(pressure,kind){
 check(kind==='melting'||kind==='sublimation','Expected Ice Ih melting or sublimation');
 const curve=kind==='melting'?iceIhMeltingPressure:iceIhSublimationPressure,low=curve(kind==='melting'?251.165:50),high=curve(Tt);
 check(bounded(pressure,Math.min(low.pressure,high.pressure),Math.max(low.pressure,high.pressure)),'Pressure outside boundary correlation domain');
 if(pressure===low.pressure||pressure===high.pressure){const state=pressure===low.pressure?low:high;return {state,bracket:[state.T,state.T],pressureResidual:0,iterations:0,status:'resolved-correlation-endpoint'};}
 let lo=low.T,hi=high.T,a=low,b=high,iterations=0;
 const target=Math.log(pressure/Pt);
 for(;iterations<80;iterations++){
  const mid=lo+(hi-lo)/2;if(mid===lo||mid===hi)break;const s=curve(mid);
  if((kind==='sublimation'&&s.logPressureRatio<=target)||(kind==='melting'&&s.logPressureRatio>=target)){lo=mid;a=s;}else{hi=mid;b=s;}
 }
 const state=Math.abs(a.logPressureRatio-target)<Math.abs(b.logPressureRatio-target)?a:b;
 return {state,bracket:[lo,hi],pressureResidual:state.pressure-pressure,iterations,status:'resolved-correlation-bracket'};
}
// Reference correlation classifier only: not a Gibbs global-minimum proof.
// Ice boundary bands use the release's uncertainty estimates (not exact
// confidence intervals for a classifier); the fluid band is a display
// margin. Overlapping boundary bands remain ambiguous.
export function waterIcePhaseReference(T,p){
 check(Number.isFinite(T)&&Number.isFinite(p)&&p>=0,'Invalid temperature or absolute pressure');
 const result=(phase,boundaries={})=>({T,pressure:p,phase,boundaries,model:'reference-correlations-only'});
 if(T<50||T>635||p>1e8||p===0)return result('unknown-outside-reference');
 if(T===Tt){const band=.01;return result(Math.abs(p-Pt)<=band?'triple-reference-band':p<Pt?'vapour':'liquid',{triplePressure:Pt,band});}
 if(T>Tt){const sat=waterSaturation(T),band=.001*sat.pressure;return result(Math.abs(p-sat.pressure)<=band?'liquid-vapour-reference-band':p<sat.pressure?'vapour':'liquid',{saturation:sat.pressure,band});}
 const sub=iceIhSublimationPressure(T),subBand=sub.relativePressureUncertainty*sub.pressure;
 const melt=T>=251.165?iceIhMeltingPressure(T):null,meltBand=melt?melt.relativePressureUncertainty*melt.pressure:null;
 const nearSub=Math.abs(p-sub.pressure)<=subBand,nearMelt=melt&&Math.abs(p-melt.pressure)<=meltBand;
 const phase=nearSub&&nearMelt?'ambiguous-reference-bands':nearSub?'ice-vapour-reference-band':nearMelt?'ice-liquid-reference-band':p<sub.pressure?'vapour':melt&&p>melt.pressure?'liquid':'ice-Ih';
 return result(phase,{sublimation:sub.pressure,sublimationBand:subBand,melting:melt?.pressure??null,meltingBand:meltBand});
}
