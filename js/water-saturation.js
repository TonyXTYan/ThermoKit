// IAPWS SR1-86(1992), equations (1)–(3), ITS-90 (ordinary water).
// https://iapws.org/technical-guidance/release/Supp-sat
// Ancillary liquid-vapour saturation only; not IAPWS-95 EOS or ice.
export const WATER_TRIPLE_T=273.16,WATER_CRITICAL_T=647.096,WATER_CRITICAL_P=22064000,WATER_CRITICAL_DENSITY=322;
const A=[-7.85951783,1.84408259,-11.7866497,22.6807411,-15.9618719,1.80122502],AP=[1,1.5,3,3.5,4,7.5];
const B=[1.99274064,1.09965342,-.510839303,-1.75493479,-45.5170352,-6.74694450e5],BP=[1/3,2/3,5/3,16/3,43/3,110/3];
const C=[-2.03150240,-2.68302940,-5.38626492,-17.2991605,-44.7586581,-63.9201063],CP=[1/3,2/3,4/3,3,37/6,71/6];
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
const powers=(cs,ps,t)=>sum(cs.map((c,i)=>c*t**ps[i]));
function require(ok,msg){if(!ok)throw new RangeError(msg)}
export function waterSaturation(T){
 require(Number.isFinite(T)&&T>=WATER_TRIPLE_T&&T<=WATER_CRITICAL_T,'Temperature outside IAPWS ancillary saturation domain');
 const Tc=WATER_CRITICAL_T,pc=WATER_CRITICAL_P,rhoc=WATER_CRITICAL_DENSITY;
 // Difference form retains distance of adjacent floating-point critical temperatures.
 const tau=(Tc-T)/Tc,f=powers(A,AP,tau),df=powers(A.map((a,i)=>a*AP[i]),AP.map(p=>p-1),tau);
 const logPressureRatio=Tc/T*f,pressure=pc*Math.exp(logPressureRatio),pressureDeficit=-pc*Math.expm1(logPressureRatio);
 const dLogPressure=-Tc*f/(T*T)-df/T,dpdT=pressure*dLogPressure;
 const liquidLog=Math.log1p(powers(B,BP,tau)),vapourLog=powers(C,CP,tau);
 const liquidDensity=rhoc*Math.exp(liquidLog),vapourDensity=rhoc*Math.exp(vapourLog);
 const deltaSpecificVolume=Math.exp(-liquidLog)*Math.expm1(liquidLog-vapourLog)/rhoc;
 const latentEntropy=dpdT*deltaSpecificVolume,latentEnthalpy=T*latentEntropy;
 require(pressure>0&&dpdT>0&&liquidDensity>=vapourDensity&&vapourDensity>0&&deltaSpecificVolume>=0&&Number.isFinite(latentEnthalpy),'Invalid ancillary output');
 return {T,tau,pressure,logPressureRatio,pressureDeficit,dpdT,dLogPressure,liquidDensity,vapourDensity,liquidSpecificVolume:1/liquidDensity,vapourSpecificVolume:1/vapourDensity,deltaSpecificVolume,latentEntropy,latentEnthalpy,atCritical:T===Tc,model:'IAPWS-SR1-86-1992-ancillary'};
}
export function waterSaturationTemperature(pressure){
 const low=waterSaturation(WATER_TRIPLE_T),high=waterSaturation(WATER_CRITICAL_T);
 require(Number.isFinite(pressure)&&pressure>=low.pressure&&pressure<=high.pressure,'Pressure outside ancillary saturation domain');
 if(pressure===low.pressure||pressure===high.pressure){const state=pressure===low.pressure?low:high;return {state,bracket:[state.T,state.T],pressureResidual:state.pressure-pressure,iterations:0,status:'resolved-endpoint'};}
 let lo=low.T,hi=high.T,m=lo,state=low,iterations=0;
 for(;iterations<80;iterations++){m=lo+(hi-lo)/2;state=waterSaturation(m);if(state.pressure===pressure||m===lo||m===hi)break;if(state.pressure<pressure)lo=m;else hi=m;}
 const alternatives=[waterSaturation(lo),state,waterSaturation(hi)];state=alternatives.reduce((a,b)=>Math.abs(b.pressure-pressure)<Math.abs(a.pressure-pressure)?b:a);
 return {state,bracket:[lo,hi],pressureResidual:state.pressure-pressure,iterations,status:'resolved-numerical'};
}
