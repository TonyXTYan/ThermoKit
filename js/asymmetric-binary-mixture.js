// Bounded illustrative Redlich–Kister correction to reviewed regular solution.
// All free energies and chemical potentials here are reduced by kT.
import {binaryMixture,regularSolutionCoexistence} from './thermodynamic-potentials.js';
const EPS=Number.EPSILON,E=64*EPS,EDGE=2**-40,ROOT_TOL=1e-10;
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const param=(chi,A)=>check(typeof chi==='number'&&Number.isFinite(chi)&&chi>=-4&&chi<=8&&typeof A==='number'&&Number.isFinite(A)&&A>=-2&&A<=2&&(chi===0||Math.abs(chi)>=1e-100)&&(A===0||Math.abs(A)>=1e-100),'Bounded reduced interaction parameters');
const composition=x=>check(typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1&&(x===0||x>=1e-100),'Bounded composition');
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t;}return s+c}
function diagnostic(xs,extra=0){const raw=sum(xs),errorEstimate=E*sum(xs.map(Math.abs))+extra;return {raw:raw===0?0:raw,value:errorEstimate===0||Math.abs(raw)>1000*errorEstimate?raw:null,errorEstimate};}
function terms(x,chi,A){
 const b=1-x,la=x===0?null:Math.log(x),lb=x===1?null:Math.log1p(-x),h=x*b*(2*x-1);
 const ideal=[x===0?0:x*la,x===1?0:b*lb],regular=chi*x*b,asymmetric=A*h;
 const muA=la===null?null:[la,chi*b*b,A*b*b*(4*x-1)],muB=lb===null?null:[lb,chi*x*x,A*x*x*(4*x-3)];
 return {ideal,regular,asymmetric,muA,muB};
}
const g=(x,c,a)=>{const t=terms(x,c,a);return sum([...t.ideal,t.regular,t.asymmetric]);};
const slope=(x,c,a)=>sum([Math.log(x),-Math.log1p(-x),c*(1-2*x),a*(6*x*(1-x)-1)]);
const curvature=(x,c,a)=>sum([1/x,1/(1-x),-2*c,6*a*(1-2*x)]);
const third=(x,a)=>sum([-1/(x*x),1/((1-x)*(1-x)),-12*a]);
const mA=(x,c,a)=>sum(terms(x,c,a).muA),mB=(x,c,a)=>sum(terms(x,c,a).muB);
export function asymmetricBinaryMixture({x,chi,asymmetry:A=0}={}){
 param(chi,A);composition(x);
 const t=terms(x,chi,A),base=binaryMixture({x,kT:1,interaction:chi}),gMix=diagnostic([base.idealMixFreeEnergyPerParticle,base.excessFreeEnergyPerParticle,t.asymmetric]);
 const comp=q=>q===null?{present:false,logActivity:null,activity:0,chemicalPotential:null}:{present:true,logActivity:diagnostic(q),activity:Math.exp(sum(q)),chemicalPotential:diagnostic(q)};
 const C=x===0||x===1?null:diagnostic([1/x,1/(1-x),-2*chi,6*A*(1-2*x)]);
 const d=x===0||x===1?null:diagnostic([Math.log(x),-Math.log1p(-x),chi*(1-2*x),A*(6*x*(1-x)-1)]);
 return {x,chi,asymmetry:A,baseRegularSolution:base,reducedMixingFreeEnergy:gMix,asymmetricExcess:t.asymmetric,componentA:comp(t.muA),componentB:comp(t.muB),slope:d,curvature:C,localStability:C===null?'boundary':C.value===null?'marginal-unresolved':C.value>0?'locally-stable':'unstable'};
}
function root(lo,hi,fun,increasing){
 let l=fun(lo),r=fun(hi);if(l===0)return {x:lo,bracket:[lo,lo]};if(r===0)return {x:hi,bracket:[hi,hi]};
 if(!Number.isFinite(l)||!Number.isFinite(r)||(increasing?l>0||r<0:l<0||r>0))return null;
 for(let j=0;j<80;j++){const m=lo+(hi-lo)/2;if(m===lo||m===hi)break;const v=fun(m);if(!Number.isFinite(v))return null;if(v===0)return {x:m,bracket:[m,m]};if((v>0)===increasing){hi=m;r=v}else{lo=m;l=v}}
 return {x:lo+(hi-lo)/2,bracket:[lo,hi]};
}
export function asymmetricMixtureCoexistence({chi,asymmetry:A=0}={}){
 param(chi,A);
 const m=root(EDGE,1-EDGE,x=>third(x,A),true);check(m!==null,'Curvature minimum unresolved');
 const minX=m.x,minCurv=curvature(minX,chi,A),criticalGuard=1e-7*(1+Math.abs(chi)+Math.abs(A));
 const blank=(status,spinodal=null)=>({chi,asymmetry:A,status,curvatureMinimumX:minX,minimumCurvature:minCurv,criticalGuard,spinodal,binodal:null,commonSlope:null,chemicalPotentialResidual:null,commonTangentResidual:null,method:null});
 if(Math.abs(minCurv)<=criticalGuard)return blank('critical-unresolved');
 if(minCurv>0)return blank('single-phase');
 let spinodal,binodal,method;
 if(A===0){
  const parent=regularSolutionCoexistence({kT:1,interaction:chi});if(parent.status!=='coexistence')return blank('binodal-unresolved');
  spinodal=[parent.spinodalMinority,1-parent.spinodalMinority];binodal=[parent.binodalMinority,1-parent.binodalMinority];method='reviewed-symmetric';
 }else{
  const l=root(EDGE,minX,x=>curvature(x,chi,A),false),r=root(minX,1-EDGE,x=>curvature(x,chi,A),true);
  if(!l||!r)return blank('spinodal-unresolved');spinodal=[l.x,r.x];
  const sl=slope(r.x,chi,A),sh=slope(l.x,chi,A);if(!(sl<sh))return blank('binodal-unresolved',spinodal);
  const phases=s=>{const p=root(EDGE,l.x,x=>slope(x,chi,A)-s,true),q=root(r.x,1-EDGE,x=>slope(x,chi,A)-s,true);return p&&q?[p.x,q.x]:null};
  const balance=s=>{const x=phases(s);return x?mB(x[1],chi,A)-mB(x[0],chi,A):NaN};
  const b0=balance(sl),b1=balance(sh);if(!(b0>1e-12&&b1< -1e-12))return blank('binodal-unresolved',spinodal);
  const rt=root(sl,sh,balance,false);if(!rt)return blank('binodal-unresolved',spinodal);binodal=phases(rt.x);method='asymmetric-common-tangent';
  if(!binodal)return blank('binodal-unresolved',spinodal);
 }
 const [xL,xR]=binodal,[sL,sR]=spinodal;
 if(!(EDGE<xL&&xL<sL&&sL<minX&&minX<sR&&sR<xR&&xR<1-EDGE&&curvature(xL,chi,A)>0&&curvature(xR,chi,A)>0))return blank('binodal-unresolved',spinodal);
 const pL=slope(xL,chi,A),pR=slope(xR,chi,A),commonSlope=(pL+pR)/2,muAResidual=mA(xR,chi,A)-mA(xL,chi,A),muBResidual=mB(xR,chi,A)-mB(xL,chi,A),secant=(g(xR,chi,A)-g(xL,chi,A))/(xR-xL),residual=Math.max(Math.abs(pR-pL),Math.abs(secant-commonSlope),Math.abs(muAResidual),Math.abs(muBResidual));
 if(!Number.isFinite(residual)||residual>ROOT_TOL)return blank('binodal-unresolved',spinodal);
 const boundaryTolerance=Math.max(1e-10,4*ROOT_TOL/Math.min(curvature(xL,chi,A),curvature(xR,chi,A)));
 return {chi,asymmetry:A,status:'coexistence',curvatureMinimumX:minX,minimumCurvature:minCurv,criticalGuard,spinodal,binodal,method,commonSlope,chemicalPotentialResidual:[muAResidual,muBResidual],commonTangentResidual:residual,boundaryTolerance};
}
export function asymmetricMixtureEquilibrium({x,chi,asymmetry:A=0}={}){
 const state=asymmetricBinaryMixture({x,chi,asymmetry:A}),coexistence=asymmetricMixtureCoexistence({chi,asymmetry:A});
 const blank=(phase,convexEnvelope=null)=>({state,coexistence,phase,rightFraction:null,leftFraction:null,fractionConditioningEstimate:null,fractionStatus:null,leverResidual:null,convexEnvelope,freeEnergyGain:null});
 if(coexistence.status==='single-phase')return blank('homogeneous',state.reducedMixingFreeEnergy);
 if(coexistence.status!=='coexistence')return blank('unresolved');
 const [l,r]=coexistence.binodal,t=coexistence.boundaryTolerance;if(Math.abs(x-l)<=t||Math.abs(x-r)<=t)return blank('binodal-boundary-unresolved');
 if(x<l||x>r)return blank('homogeneous',state.reducedMixingFreeEnergy);
 const gap=r-l;if(!(gap>2*t))return blank("unresolved");const f=(x-l)/gap,gL=g(l,chi,A),gR=g(r,chi,A),fractionConditioningEstimate=t/(gap-2*t),lineGuard=ROOT_TOL+t*Math.max(Math.abs(slope(l,chi,A)),Math.abs(slope(r,chi,A)))+fractionConditioningEstimate*Math.abs(gR-gL),env=diagnostic([(1-f)*gL,f*gR],lineGuard),gain=diagnostic([state.reducedMixingFreeEnergy.raw,-env.raw],lineGuard+ROOT_TOL);
 if(gain.value!==null&&gain.value<0)return blank('unresolved');
 return {state,coexistence,phase:'two-phase',rightFraction:f,leftFraction:1-f,fractionConditioningEstimate,fractionStatus:fractionConditioningEstimate>1e-6?'conditioning-limited':'approximate',leverResidual:(1-f)*l+f*r-x,convexEnvelope:env,freeEnergyGain:gain};
}
