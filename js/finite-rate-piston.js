// Internally equilibrated ideal monatomic gas, prescribed exponential size.
// Units as thermo.js: mol, K, L/kPa (3D) or m²/N·m⁻¹ (2D); J, s, W/K.
// Positive Q into gas, positive W by gas. Fixed ambient, Newton conductance.
import {R,state} from './thermo.js';
const EPS=Number.EPSILON;
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
function product(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b);return [p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh)]}
function logRatio(a,b){const x=(b-a)/a;return Math.abs(x)<.5?Math.log1p(x):Math.log(b/a)}
function resolved(terms){const v=sum(terms),scale=sum(terms.map(Math.abs));return scale===0||Math.abs(v)>64*EPS*scale?v:null}
function productSum(a,b,c,d){return resolved([...product(a,b),...product(c,d)])}
function phi(z){
 if(Math.abs(z)<.01){let p1=1,p2=.5,t1=1,t2=.5;for(let k=1;k<=10;k++){t1*=-z/(k+1);t2*=-z/(k+2);p1+=t1;p2+=t2}return [p1,p2]}
 const p1=-Math.expm1(-z)/z;return [p1,(1-p1)/z];
}
function log1pmx(x){if(Math.abs(x)<.01){let t=-x*x/2,s=t;for(let k=3;k<=12;k++){t*=-x*(k-1)/k;s+=t}return s}return Math.log1p(x)-x}
function configure({initial,endVolume,duration,conductance=0,ambientTemperature=300,geometry=null}={}){
 const {n,T,V,dim=3}=initial??{};
 check(bounded(n,1e-6,1e3)&&bounded(T,1,1e4)&&bounded(V,1e-6,1e6)&&[2,3].includes(dim)&&bounded(endVolume,1e-6,1e6)&&bounded(duration,1e-12,1e9)&&bounded(ambientTemperature,1,1e4)&&(conductance===0||bounded(conductance,1e-20,1e9)),'Outside finite-rate ideal piston domain');
 if(geometry!==null)check(dim===3&&bounded(geometry?.area,1e-8,1e4)&&bounded(geometry?.molarMass,1e-4,1),'Acoustic estimate requires 3D area and molar mass');
 const start=state(n,T,V,dim,'ideal'),c=dim/2,C=c*n*R,L=logRatio(V,endVolume),a=L/c,b=conductance*duration/C;
 return {start,endVolume,duration,conductance,ambientTemperature,geometry,n,T,V,dim,c,C,L,a,b,logVolumeRate:L/duration};
}
function at(p,f){
 const t=p.duration*f,L=p.L*f,a=p.a*f,b=p.b*f,z=sum([a,b]),[p1,p2]=phi(z),Ta=p.ambientTemperature,T0=p.T;
 const drive=productSum(b,Ta-T0,-a,T0),dT=drive===null?null:drive*p1;
 const T=dT!==null&&Math.abs(dT)<.5*T0?T0+dT:T0*Math.exp(-z)+b*Ta*p1;
 check(bounded(T,1,1e4),'Temperature leaves ideal piston reference domain');
 const V=f===1?p.endVolume:f===0?p.V:p.V*Math.exp(L);
 const gas=state(p.n,T,V,p.dim,'ideal'),averageT=sum([T0*p1,b*Ta*p2]);
 const dU=dT===null?null:p.C*dT;
 const W=b===0&&dU!==null?-dU:p.C*a*averageT;
 // 1 = phi1 + z*phi2; rearrangement avoids subtracting almost equal
 // ambient and average temperatures at high wall conductance.
 const qb=productSum(Ta-T0,p1,a*Ta,p2);
 const Q=b===0?0:a===0?dU:qb===null?null:p.C*b*qb;
 const firstLawResidual=Q===null||dU===null?null:sum([dU,-Q,W]);
 const lT=dT===null?logRatio(T0,T):dT/T0>-.5?Math.log1p(dT/T0):logRatio(T0,T);
 const ltError=dT===null?128*EPS*(Math.abs(b*(Ta-T0))+Math.abs(a*T0))*p1/Math.min(T0,T):0;
 const dSgas=b===0?0:(()=>{const s=resolved([lT,a]);return s===null||ltError>0&&Math.abs(s)<=ltError?null:p.C*s})();
 const dSbath=Q===null?null:-Q/Ta;
 let dStotal=null;
 if(b===0)dStotal=0;
 else if(a===0&&dT!==null){const x=dT/T0;const s=log1pmx(x)+dT*(Ta-T0)/(T0*Ta);dStotal=s>=0?p.C*s:null}
 else if(dSgas!==null&&dSbath!==null){const s=resolved([dSgas,dSbath]);dStotal=s!==null&&s>=0?s:null}
 const heatGap=productSum(Ta-T0,Math.exp(-z),a*Ta,p1);
 const heatRate=p.conductance===0?0:heatGap===null?null:p.conductance*heatGap,workRate=p.n*R*p.logVolumeRate*T;
 const exponent=L!==0&&Math.abs(L)>=1e-10&&dT!==null?(b===0?1+1/p.c:1-lT/L):null;
 return {time:t,state:gas,logVolumeChange:L,thermalNumber:b,compressionNumber:a,relaxationExponent:z,temperatureChange:dT,meanTemperature:averageT,Q,W,dU,firstLawResidual,dSgas,dSbath,dStotal,heatRate,workRate,volumeRate:p.logVolumeRate*V,effectivePolytropicExponent:exponent};
}
function diagnostics(p,end){
 const thermalTime=p.conductance===0?null:p.C/p.conductance,volumeTime=p.L===0?null:p.duration/Math.abs(p.L);
 let acoustic=null,regime='unassessed';
 if(p.geometry!==null){const {area,molarMass}=p.geometry,maximumLength=Math.max(p.V,p.endVolume)/(1000*area),minimumSoundSpeed=Math.sqrt((1+1/p.c)*R*Math.min(p.T,end.state.T)/molarMass),maxSpeed=Math.abs(p.logVolumeRate)*maximumLength;
  const machUpper=maxSpeed/minimumSoundSpeed;acoustic={maximumLength,minimumSoundSpeed,maxSpeed,machUpper,crossingTime:maximumLength/minimumSoundSpeed};regime=machUpper>=.1?'rapid-compression-warning':'acoustic-estimate-only';
 }
 return {heatCapacity:p.C,thermalTime,volumeTime,thermalToDriveRatio:p.L===0?null:p.b/Math.abs(p.L),logVolumeRate:p.logVolumeRate,acoustic,regime,assumption:'prescribed-lumped-ideal'};
}
export function finiteRatePistonStep(settings){const p=configure(settings),end=at(p,1);return {start:p.start,...end,diagnostics:diagnostics(p,end)}}
export function finiteRatePistonTrace(settings,samples=101){
 check(Number.isSafeInteger(samples)&&samples>=2&&samples<=1024,'Invalid trace sample count');
 const p=configure(settings),end=at(p,1),points=Array.from({length:samples},(_,i)=>i===samples-1?end:at(p,i/(samples-1)));
 return {start:p.start,points,end,diagnostics:diagnostics(p,end)};
}
