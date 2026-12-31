// Expected noninteracting spin ensemble; normalized reduced field x=μB/kT.
// Exact integration of piecewise-linear tanh(x) target, not exact tanh ODE.
import {equilibriumParamagnet} from './canonical-thermodynamics.js';
import {expectedParamagnetStep} from './microstates-paramagnet.js';
const E=128*Number.EPSILON;
const scalar=(x,lo,hi)=>typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi&&(x===0||Math.abs(x)>=1e-30);
const check=(p,s)=>{if(!p)throw new RangeError(s)};
function two(a,b){const s=a+b,z=s-a;return [s,(a-(s-z))+(b-z)]}
function add(p,x){const [s,e]=two(p[0],x);return two(s,p[1]+e)}
function sum(xs){let p=[0,0];for(const x of xs)p=add(p,x);return p[0]+p[1]}
function coeff(h){if(h===0)return [0,0,0];const a=-Math.expm1(-h);if(h<.1){let tb=h/2,tc=h/6,b=tb,c=tc;for(let k=2;k<=18;k++){tb*=-h/(k+1);tc*=-h/(k+2);b+=tb;c+=tc}return [a,b,c]}const b=1-a/h,c=.5-b/h;return [a,b,c]}
function boundedMean(x){check(Math.abs(x)<=1+64*E,'mean outside probability domain');return Math.max(-1,Math.min(1,x))}
function diagnostic(raw,num,bound=0){if(raw===0)raw=0;const panelValue=num===0||Math.abs(raw)>1000*num?raw:null;const value=panelValue!==null&&(bound===0||Math.abs(raw)>bound+1000*num)?raw:null;return {raw,panelValue,value,numericalGuard:num,interpolationBound:bound};}
function binaryEntropy(m){const p=(1-Math.abs(m))/2;return p===0?0:-p*Math.log(p)-(1-p)*Math.log1p(-p)}
function equilibriumDifference(x0,x1){const lo=Math.min(Math.abs(x0),Math.abs(x1)),hi=Math.max(Math.abs(x0),Math.abs(x1)),d=hi-lo;if(d===0)return 0;return Math.sign(Math.abs(x0)-Math.abs(x1))*Math.log1p(Math.tanh(lo)*Math.sinh(d)+2*Math.sinh(d/2)**2)}
export function finiteParamagnetFieldRamp({x0,x1,relaxation,meanSpin,spins=1,kT=1,panels=1024}={}){
 check(scalar(x0,-8,8)&&scalar(x1,-8,8)&&scalar(relaxation,0,1e4)&&scalar(meanSpin,-1,1)&&Number.isSafeInteger(spins)&&spins>=1&&spins<=1024&&scalar(kT,1e-30,1e30)&&Number.isSafeInteger(panels)&&panels>=1&&panels<=4096,'Invalid bounded field ramp');
 const dx=x1-x0,P=(dx===0||relaxation===0)?1:panels,h=relaxation/P,[a,b,c]=coeff(h),[at,bt]=coeff(relaxation),w0=a-b,w1=b,v0=b-c,v1=c;
 let D=[0,0],I=[0,0],eD=0,eI=0,q0=Math.tanh(x0);
 for(let j=0;j<P;j++){
   const q1=Math.tanh(j+1===P?x1:x0+dx*(j+1)/P),d0=sum([q0,-meanSpin,-D[0],-D[1]]),d1=sum([q1,-meanSpin,-D[0],-D[1]]),delta=sum([w0*d0,w1*d1]),offset=sum([D[0],D[1],v0*d0,v1*d1]);
   const sc0=Math.abs(q0)+Math.abs(meanSpin)+Math.abs(D[0])+Math.abs(D[1]),sc1=Math.abs(q1)+Math.abs(meanSpin)+Math.abs(D[0])+Math.abs(D[1]);
   eI+=((1-b)*eD+E*(Math.abs(offset)+v0*sc0+v1*sc1+Math.abs(D[0])))/P;
   eD=(1-a)*eD+E*(w0*sc0+w1*sc1+Math.abs(delta)+Math.abs(D[0]));
   I=add(I,offset/P);D=add(D,delta);q0=q1;
 }
 const dm=sum(D),im=sum(I),m1=boundedMean(sum([meanSpin,...D])),mAvg=boundedMean(sum([meanSpin,...I])),numM=eD+E*(Math.abs(meanSpin)+Math.abs(dm)),numAvg=eI+E*(Math.abs(meanSpin)+Math.abs(im));
 const interp=(dx/P)**2/8,bdM=interp*at,bdAvg=interp*bt,scale=kT*spins;
 const uTerms=[dx*meanSpin,x1*dm],u=-sum(uTerms),work=-dx*mAvg,q=sum([-x1*dm,dx*im]);
 const eu=E*(Math.abs(uTerms[0])+Math.abs(uTerms[1]))+Math.abs(x1)*eD,ew=Math.abs(dx)*numAvg+E*Math.abs(work),eq=Math.abs(x1)*eD+Math.abs(dx)*eI+E*(Math.abs(x1*dm)+Math.abs(dx*im));
 const bu=Math.abs(x1)*bdM,bw=Math.abs(dx)*bdAvg,bq=bu+bw;
 const startEquilibrium=equilibriumParamagnet({field:x0,moment:1,kT:1,spins}),endEquilibrium=equilibriumParamagnet({field:x1,moment:1,kT:1,spins});
 const entropy0=binaryEntropy(meanSpin),entropy1=binaryEntropy(m1),entropyProd=sum([entropy1,-entropy0,-q]),ep=Math.min(.5,bdM/2),np=Math.min(.5,numM/2);
 const h2=p=>p===0?0:-p*Math.log(p)-(1-p)*Math.log1p(-p);
 const entropyBound=h2(ep)+bq,entropyGuard=h2(np)+eq+E*(Math.abs(entropy0)+Math.abs(entropy1)+Math.abs(q));
 const scaled=(x,e,bnd)=>diagnostic(x*scale,scale*(e+E*Math.abs(x)),bnd*scale);
 const entropyResult=(relaxation===0||(x0===0&&x1===0&&meanSpin===0))?diagnostic(0,0,0):diagnostic(entropyProd,entropyGuard,entropyBound);check(entropyResult.value===null||entropyResult.value>=0,"entropy sign unresolved");
 const rev=equilibriumDifference(x0,x1),energyChange=scaled(u,eu,bu),workOn=scaled(work,ew,bw),heatIn=scaled(q,eq,bq);
 return {x0,x1,relaxation,panelsUsed:P,spins,kT,initialMeanSpin:meanSpin,finalMeanSpin:diagnostic(m1,numM,bdM),meanSpinChange:diagnostic(dm,eD,bdM),pathMeanSpin:diagnostic(mAvg,numAvg,bdAvg),pathMeanOffset:diagnostic(im,eI,bdAvg),energyChange,workOn,heatIn,energyResidual:sum([energyChange.raw,-workOn.raw,-heatIn.raw]),equilibriumFreeEnergyChange:scaled(rev,E*Math.abs(rev),0),initialEquilibrium:startEquilibrium,finalEquilibrium:endEquilibrium,entropyProductionPerSpin:entropyResult,targetInterpolationBound:interp,constantFieldReference:dx===0?expectedParamagnetStep({field:x0,previousField:x0,moment:1,kT:1,rate:relaxation,time:1,spins,meanSpin}):null};
}
