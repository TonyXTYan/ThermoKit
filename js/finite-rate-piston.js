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
const GAUSS16=[[0.0052995325041750307,0.013576229705877088],[0.0277124884633837,0.031126761969323728],[0.067184398806084122,0.047579255841246303],[0.1222977958224985,0.062314485627767036],[0.19106187779867811,0.074797994408288354],[0.27099161117138632,0.084578259697501323],[0.35919822461037054,0.09130170752246182],[0.45249374508118129,0.09472530522753432],[0.54750625491881877,0.09472530522753432],[0.64080177538962946,0.09130170752246182],[0.72900838882861363,0.084578259697501323],[0.80893812220132189,0.074797994408288354],[0.87770220417750155,0.062314485627767036],[0.93281560119391593,0.047579255841246303],[0.9722875115366163,0.031126761969323728],[0.99470046749582497,0.013576229705877088]];
const GAUSS32=[[0.0013680690752592151,0.0035093050047352529],[0.0071942442273658092,0.0081371973654528716],[0.017618872206246805,0.012696032654631012],[0.032546962031130167,0.017136931456510882],[0.051839422116973954,0.021417949011113418],[0.075316193133715015,0.025499029631188046],[0.10275810201602881,0.029342046739267783],[0.13390894062985514,0.032911111388180841],[0.16847786653489238,0.036172897054424169],[0.20614212137961885,0.039096947893535114],[0.24655004553388532,0.041655962113473353],[0.28932436193468236,0.043826046502201892],[0.33406569885893617,0.04558693934788189],[0.38035631887393145,0.046922199540402255],[0.42776401920860174,0.047819360039637354],[0.47584616715613082,0.04827004425736383],[0.52415383284386918,0.04827004425736383],[0.57223598079139826,0.047819360039637354],[0.61964368112606849,0.046922199540402255],[0.66593430114106389,0.04558693934788189],[0.71067563806531764,0.043826046502201892],[0.75344995446611462,0.041655962113473353],[0.79385787862038115,0.039096947893535114],[0.83152213346510762,0.036172897054424169],[0.86609105937014486,0.032911111388180841],[0.89724189798397114,0.029342046739267783],[0.92468380686628504,0.025499029631188046],[0.94816057788302599,0.021417949011113418],[0.96745303796886983,0.017136931456510882],[0.98238112779375319,0.012696032654631012],[0.99280575577263419,0.0081371973654528716],[0.99863193092474078,0.0035093050047352529]];
// Positive Newton entropy-production integral on normalized time.
// Fixed paired Gauss-Legendre rules; discrepancy is a numerical check,
// not a rigorous interval error certificate.
function positiveEntropy(a,b,z,T0,Ta,C){
 if(Math.abs(z)>50)return null;
 const evalRule=rule=>{
   let v=0,error=0;
   for(const [u,w] of rule){
     const [p1]=phi(z*u),e=Math.exp(-z*u),T=T0*e+b*u*Ta*p1;
     const terms=[...product(Ta-T0,e),...product(a*u*Ta,p1)],gap=sum(terms),err=64*EPS*sum(terms.map(Math.abs));
     v+=w*gap*gap/(T*Ta);error+=w*(2*Math.abs(gap)*err+err*err)/(T*Ta);
   }
   return [v,error];
 };
 const [fine,err]=evalRule(GAUSS32),[coarse]=evalRule(GAUSS16);
 if(!Number.isFinite(fine)||fine<=0||Math.abs(coarse-fine)>1e-9*fine||err>1e-9*fine)return null;
 return C*b*fine;
}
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
 const dSgas=b===0?0:(()=>{
   if(a!==0&&b<.1){const [pb]=phi(b),s=resolved([(Ta/T0)*Math.exp(a)*p1,-pb]);return s===null?null:p.C*Math.log1p(b*s)}
   const s=resolved([lT,a]);return s===null||ltError>0&&Math.abs(s)<=ltError?null:p.C*s})();
 const dSbath=Q===null?null:-Q/Ta;
 let dStotal=null,entropyMethod='unresolved';
 if(b===0){dStotal=0;entropyMethod='adiabatic-exact'}
 else if(a===0&&dT!==null){const x=dT/T0;const s=log1pmx(x)+dT*(Ta-T0)/(T0*Ta);dStotal=s>=0?p.C*s:null;if(dStotal!==null)entropyMethod='isochoric-analytic'}
 else{
   dStotal=positiveEntropy(a,b,z,T0,Ta,p.C);if(dStotal!==null)entropyMethod='positive-gauss16-32';
   else if(dSgas!==null&&dSbath!==null){const s=sum([dSgas,dSbath]),scale=Math.abs(dSgas)+Math.abs(dSbath);if(s>1e-8*scale){dStotal=s;entropyMethod='resolved-ledger'}}
 }
 const e=Math.exp(-z),K=p.conductance,delta=Ta-T0;
 const transient=K===0||delta===0?0:e>=1e-280?K*delta*e:Math.sign(delta)*Math.exp(sum([Math.log(K),Math.log(Math.abs(delta)),-z]));
 const heatRate=K===0?0:resolved([transient,K*a*Ta*p1]),workRate=p.n*R*p.logVolumeRate*T;
 const exponent=L!==0&&Math.abs(L)>=1e-10&&dT!==null?(b===0?1+1/p.c:1-lT/L):null;
 return {time:t,state:gas,logVolumeChange:L,thermalNumber:b,compressionNumber:a,relaxationExponent:z,temperatureChange:dT,meanTemperature:averageT,Q,W,dU,firstLawResidual,dSgas,dSbath,dStotal,entropyMethod,heatRate,workRate,volumeRate:p.logVolumeRate*V,effectivePolytropicExponent:exponent};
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
