// Reference ideal gas and binary regular solution in consistent particle units.
// kT is energy, S is entropy in k_B, U/H/F/G are energy. Positive W is by gas.
import { quantumMode } from './quantum-modes.js';
const MIN=1e-40,MAX=1e40,EPS=Number.EPSILON;
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
const bounded=(v,l,h)=>Number.isFinite(v)&&v>=l&&v<=h;
const positive=v=>bounded(v,MIN,MAX);
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
function prod(...xs){if(xs.some(x=>x===0))return 0;let p=1,stable=true;for(const x of xs){p*=x;if(!Number.isFinite(p)||Math.abs(p)<1e-280)stable=false}if(stable)return p;const sign=xs.reduce((s,x)=>s*Math.sign(x),1);return sign*Math.exp(sum(xs.map(x=>Math.log(Math.abs(x)))))}
function productError(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b);return [p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh)]}
function quotientMinus(n,d,a){const [p,e]=productError(d,a);return sum([n,-p,-e])/d}
function logRatio(a,b){const d=(b-a)/a;return Math.abs(d)<.5?Math.log1p(d):Math.log(b/a)}
// log(num/(a*b)), with the rounded denominator product residual retained.
function logProductRatio(num,a,b){const [p,e]=productError(a,b),d=(num-p-e)/p;return Math.abs(d)<.5?Math.log1p(d):Math.log(num/p)-Math.log1p(e/p)}
function finite(v){check(v===null||Number.isFinite(v),'Unrepresentable result');return v}
function difference(a,b){const v=a+b,scale=Math.abs(a)+Math.abs(b);return ((a<0&&b>0)||(a>0&&b<0))&&Math.abs(v)<=64*EPS*scale?null:finite(v)}
function factor(v,...xs){return v===null?null:finite(prod(v,...xs))}
const reference=(r={})=>{const {cv=1.5,kT0=1,specificVolume0=1,entropy0=0}=r;check(bounded(cv,.001,1000)&&positive(kT0)&&positive(specificVolume0)&&bounded(entropy0,-1e6,1e6),'Invalid ideal-gas reference');return {cv,kT0,specificVolume0,entropy0}};
function fromLog(t0,d){const t=t0*Math.exp(d);check(positive(t),'Temperature outside reference domain');return t}
export function idealThermodynamicState({basis='TVN',kT,V,N,S,P,reference:ref}={}){
 const r=reference(ref),{cv:c,kT0:t0,specificVolume0:v0,entropy0:s0}=r;
 check(positive(N)&&['TVN','SVN','SPN','TPN'].includes(basis),'Invalid natural-variable basis or amount');
 let fixedS=false,fixedP=false;
 if(basis==='TVN'){check(positive(kT)&&positive(V),'Invalid temperature or volume')}
 if(basis==='SVN'){check(bounded(S,-1e50,1e50)&&positive(V),'Invalid entropy or volume');fixedS=true;kT=fromLog(t0,sum([quotientMinus(S,N,s0),-logProductRatio(V,N,v0)])/c)}
 if(basis==='TPN'){check(positive(kT)&&bounded(P,1e-120,1e120),'Invalid temperature or pressure');fixedP=true;V=N*kT/P;check(positive(V),'Volume outside reference domain')}
 if(basis==='SPN'){check(bounded(S,-1e50,1e50)&&bounded(P,1e-120,1e120),'Invalid entropy or pressure');fixedS=true;fixedP=true;kT=fromLog(t0,sum([quotientMinus(S,N,s0),-logProductRatio(t0,P,v0)])/(c+1));V=N*kT/P;check(positive(V),'Volume outside reference domain')}
 if(!fixedP)P=N*kT/V;
 let terms,sErr;
 if(fixedS){const s=S/N,[p,e]=productError(s,N);terms=[s];sErr=Math.abs(S-p-e)/N;}
 else{const lt=logRatio(t0,kT),lv=logProductRatio(V,N,v0);terms=[s0,c*lt,lv];sErr=64*EPS*(Math.abs(c*lt)+Math.abs(lv));}
 const s=sum(terms),sResolved=sErr===0||Math.abs(s)>sErr;
 const coef=(...a)=>{const v=sum([...a,...terms.map(x=>-x)]);return sErr===0||Math.abs(v)>sErr?v:null};
 const z=coef(0),one=coef(1),cf=coef(c),cg=coef(c,1);
 const entropy=fixedS?S:sResolved?finite(prod(N,s)):null,mu=factor(cg,kT),F=factor(cf,N,kT),G=factor(cg,N,kT);
 const U=finite(prod(c,N,kT)),H=finite(prod(c+1,N,kT));
 const sym=(a,b,c,d,e,f)=>[[a,b,c],[b,d,e],[c,e,f]];
 const natural={
  U:{variables:[entropy,V,N],gradient:[kT,-P,mu],hessian:sym(kT/(c*N),-kT/(c*V),factor(one,kT/(c*N)),P/V*(1+1/c),factor(cg,-kT/(c*V)),finite(prod(c+(1-s)**2,kT/(c*N))))},
  H:{variables:[entropy,P,N],gradient:[kT,V,mu],hessian:sym(kT/((c+1)*N),kT/((c+1)*P),factor(z,kT/((c+1)*N)),-V/P*c/(c+1),factor(cg,kT/((c+1)*P)),factor(z===null?null:z*z,kT/((c+1)*N)))},
  F:{variables:[kT,V,N],gradient:[entropy===null?null:-entropy,-P,mu],hessian:sym(-c*N/kT,-N/V,one,P/V,-kT/V,kT/N)},
  G:{variables:[kT,P,N],gradient:[entropy===null?null:-entropy,V,mu],hessian:sym(-(c+1)*N/kT,N/P,z,-V/P,kT/P,0)}
 };
 for(const a of Object.values(natural)){a.gradient.forEach(finite);a.hessian.flat().forEach(finite)}
 return {basis,reference:r,kT,V,N,P,S:entropy,s:sResolved||fixedS?s:null,U,H,F,G,mu,entropyResolved:sResolved||fixedS,potentialsResolved:{F:F!==null,G:G!==null,mu:mu!==null},natural};
}
// Local exact differential terms at the state; finite steps are not gradients.
export function potentialDifferential(state,kind,delta){
 const g=state?.natural?.[kind]?.gradient;check(Array.isArray(g)&&Array.isArray(delta)&&delta.length===3&&Array.from({length:3},(_,i)=>Object.hasOwn(delta,i)&&bounded(delta[i],-1e120,1e120)).every(Boolean),'Invalid potential differential');
 const terms=g.map((v,i)=>delta[i]===0?0:factor(v,delta[i]));
 const expansion=terms.includes(null)?null:g.flatMap((v,i)=>delta[i]===0?[0]:productError(v,delta[i]));
 return {terms,total:expansion===null?null:finite(sum(expansion))};
}
// Standard reversible legs of a fixed positive sample. target = V except
// isochoric target = kT. Work/heat are path quantities, not state functions.
export function reversibleIdealPath({initial,kind,target}={}){
 const a=idealThermodynamicState({basis:'TVN',kT:initial?.kT,V:initial?.V,N:initial?.N,reference:initial?.reference});
 check(positive(target)&&['isochoric','isothermal','isobaric','adiabatic'].includes(kind),'Invalid reversible leg');
 let T=a.kT,V=a.V,dT=0,dS=0,W=0,Q=0;const c=a.reference.cv,N=a.N;
 if(kind==='isochoric'){T=target;dT=T-a.kT;dS=prod(N,c,logRatio(a.kT,T))}
 else{V=target;const l=logRatio(a.V,V);
  if(kind==='isothermal'){W=prod(N,a.kT,l);dS=prod(N,l)}
  else if(kind==='isobaric'){dT=prod(a.kT,(V-a.V)/a.V);T=a.kT*(V/a.V);W=prod(a.P,V-a.V);dS=prod(N,c+1,l)}
  else{dT=prod(a.kT,Math.expm1(-l/c));T=a.kT*Math.exp(-l/c);W=-prod(c,N,dT);dS=0}
 }
 check(positive(T),'Path endpoint outside temperature domain');
 const dU=finite(prod(c,N,dT));Q=kind==='adiabatic'?0:finite(dU+W);
 const b=idealThermodynamicState({basis:'TVN',kT:T,V,N,reference:a.reference});
 return {kind,start:a,end:b,dU,dS,Q,W:finite(W),firstLawResidual:finite(dU-Q+W)};
}
export function reversibleIdealRoutes({initial,endPressure,endVolume}={}){
 const a=idealThermodynamicState({basis:'TVN',kT:initial?.kT,V:initial?.V,N:initial?.N,reference:initial?.reference});
 const end=idealThermodynamicState({basis:'TVN',kT:endPressure*endVolume/a.N,V:endVolume,N:a.N,reference:a.reference});check(bounded(endPressure,1e-120,1e120),'Invalid end pressure');
 const corner1=idealThermodynamicState({basis:'TVN',kT:endPressure*a.V/a.N,V:a.V,N:a.N,reference:a.reference}),corner2=idealThermodynamicState({basis:'TVN',kT:a.P*endVolume/a.N,V:endVolume,N:a.N,reference:a.reference});
 const [ep,ee]=productError(endPressure,endVolume),[sp,se]=productError(a.N,a.kT);
 const pd=sum([ep,ee,-sp,-se]),dU=prod(a.reference.cv,pd),ratio=pd/(sp+se);
 const lt=Math.abs(ratio)<.5?Math.log1p(ratio):sum([Math.log(ep/sp),Math.log1p(ee/ep),-Math.log1p(se/sp)]);
 const dS=factor(difference(a.reference.cv*lt,logRatio(a.V,end.V)),a.N);
 const W1=prod(endPressure,endVolume-a.V),W2=prod(a.P,endVolume-a.V);
 return {start:a,end,volumeFirst:{corner:corner2,W:W2,Q:dU+W2},pressureFirst:{corner:corner1,W:W1,Q:dU+W1},dU,dS};
}
// Binary symmetric regular solution at fixed kT and pressure. interaction =
 // excess Gibbs energy coefficient per particle; zero = ideal mixture.
function logSum(logs){const m=Math.max(-Infinity,...logs);return m===-Infinity?m:m+Math.log(sum(logs.map(v=>Math.exp(v-m))))}
function expVisible(l){if(l===null)return null;const a=Math.exp(l);return Number.isFinite(a)&&a>0?a:null}
export function binaryMixture({x,kT,N=1,muA0=0,muB0=0,interaction=0}={}){
 check(bounded(x,0,1)&&positive(kT)&&positive(N)&&bounded(muA0,-MAX,MAX)&&bounded(muB0,-MAX,MAX)&&bounded(interaction,-MAX,MAX),'Invalid mixture inputs');
 const a=x,b=1-x,la=a===0?null:Math.log(a),lb=a===1?null:Math.log1p(-a),chi=interaction/kT;
 const logEntropy=logSum([la===null||la===0?-Infinity:la+Math.log(-la),lb===null||lb===0?-Infinity:lb+Math.log(-lb)]);
 const entropyMixPerParticle=Math.exp(logEntropy),entropyMix=Math.exp(logEntropy+Math.log(N));
 const idealPer=-Math.exp(logEntropy+Math.log(kT)),idealTotal=-Math.exp(logEntropy+Math.log(kT)+Math.log(N));
 const excessPer=prod(interaction,a,b),excessTotal=prod(interaction,a,b,N),mixPer=difference(idealPer,excessPer),mixTotal=difference(idealTotal,excessTotal);
 function component(l,other,mu0){
  if(l===null)return {logActivity:null,activity:0,deltaMu:null,mu:null,present:false};
  const excessLog=prod(chi,other,other),logActivity=difference(l,excessLog),deltaMu=difference(prod(kT,l),prod(interaction,other,other));
  return {logActivity,activity:expVisible(logActivity),deltaMu,mu:deltaMu===null?null:difference(mu0,deltaMu),present:true};
 }
 const A=component(la,b,muA0),B=component(lb,a,muB0);
 let curvature=null,stability='boundary';
 if(a>0&&a<1){
  const logIdeal=Math.log(kT)-la-lb,ideal=Math.exp(logIdeal),repulsion=2*interaction;
  if(!Number.isFinite(ideal)){stability='locally-stable';}
  else{curvature=difference(ideal,-repulsion);stability=curvature===null?'marginal-unresolved':curvature>0?'locally-stable':curvature<0?'unstable':'marginal';}
 }
 const gTerms=[prod(N,a,muA0),prod(N,b,muB0),idealTotal,excessTotal],g=sum(gTerms),gScale=sum(gTerms.map(Math.abs));
 const G=gScale===0||Math.abs(g)>64*EPS*gScale?finite(g):null;
 return {x,kT,N,interaction,chi,A,B,entropyMixPerParticle,entropyMix,idealMixFreeEnergyPerParticle:idealPer,excessFreeEnergyPerParticle:excessPer,mixtureFreeEnergyPerParticle:mixPer,idealMixFreeEnergy:idealTotal,excessFreeEnergy:excessTotal,mixtureFreeEnergy:mixTotal,G,curvature,stability};
}
// Symmetric binodal solve in positive logit y, x_low=1/(1+exp(y)).
// Nontrivial root y/tanh(y/2)=chi, monotone for y>0; excludes y=0.
export function regularSolutionCoexistence({kT,interaction}={}){
 check(positive(kT)&&bounded(interaction,-MAX,MAX),'Invalid regular solution parameters');
 const chi=interaction/kT,d=(interaction-2*kT)/kT;
 const blank=(status,spinodalMinority=null)=>({chi,status,spinodalMinority,binodalMinority:null,logBinodalMinority:null,logit:null,bracket:null,rootEquationResidual:null,dimensionlessCommonTangentResidual:null});
 if(Math.abs(d)<=64*EPS*Math.max(2,Math.abs(chi)))return blank('critical-unresolved');
 if(chi<2)return blank('single-phase');
 const spinodalMinority=1/chi/(1+Math.sqrt(d/chi));
 if(chi>700)return blank('binodal-unresolved',spinodalMinority);
 const f=y=>y<.01?y*y*(1/6+y*y*(-1/360+y*y*(1/15120-y*y/604800)))-d:y/Math.tanh(y/2)-chi;
 let lo=0,hi=chi;for(let i=0;i<100;i++){const m=lo+(hi-lo)/2;if(m===lo||m===hi)break;if(f(m)>0)hi=m;else lo=m}
 const y=lo+(hi-lo)/2,q=Math.exp(-y),binodalMinority=q/(1+q),residual=f(y);
 if(!(binodalMinority>0&&binodalMinority<spinodalMinority&&Math.abs(residual)<=128*EPS*chi))return blank('binodal-unresolved',spinodalMinority);
 return {chi,status:'coexistence',spinodalMinority,binodalMinority,logBinodalMinority:-y-Math.log1p(q),logit:y,bracket:[lo,hi],rootEquationResidual:residual,dimensionlessCommonTangentResidual:y-chi*Math.tanh(y/2)};
}
// Exchange criterion ONLY for reservoirs with equal thermal energy.
export function chemicalExchange({kTLeft,kTRight,muLeft,muRight}={}){
 check(positive(kTLeft)&&kTLeft===kTRight&&[muLeft,muRight].every(v=>v===null||bounded(v,-1e120,1e120)),'Expected common positive temperature and chemical potentials');
 if(muLeft===null||muRight===null)return {deltaMu:null,direction:'unresolved'};
 const d=muLeft-muRight;
 return {deltaMu:d,direction:d>0?'left-to-right':d<0?'right-to-left':'equal-stored'};
}
// Explicit finite independent sites with 0/1 occupancy, E per occupied site.
// This does not supply a microscopic partition function for the ideal EOS.
export function independentSiteGrand({energy,mu,kT,sites=1}={}){
 check(bounded(energy,-MAX,MAX)&&bounded(mu,-MAX,MAX)&&positive(kT)&&Number.isSafeInteger(sites)&&sites>=1&&sites<=1e9,'Invalid independent sites');
 const x=(energy-mu)/kT,q=Math.exp(-Math.abs(x)),ld=Math.log1p(q),logP=x>=0?-x-ld:-ld,logHole=x>=0?-ld:x-ld;
 const mode=quantumMode({statistics:'fermi',x}),logThermal=x>37?-x:x< -37?x:Math.log(ld);
 const occupancy=mode.mean,meanNumber=occupancy>=1e-280?sites*occupancy:Math.exp(Math.log(sites)+logP);
 const numberVariance=mode.variance>=1e-280?sites*mode.variance:Math.exp(Math.log(sites)+logP+logHole);
 const shiftedGrand=-Math.exp(Math.log(kT)+Math.log(sites)+logThermal),ground=prod(sites,Math.min(0,energy-mu)),logXi=sites*Math.max(0,-x)+(ld>=1e-280?sites*ld:Math.exp(Math.log(sites)+logThermal));
 const Xi=Math.exp(logXi);
 return {sites,x,occupancy,logOccupancy:logP,meanNumber,numberVariance,logXi,Xi:Number.isFinite(Xi)&&Xi>0?Xi:null,grandPotential:ground+shiftedGrand,relativeGrandPotential:shiftedGrand,ground,numberResponse:Math.exp(Math.log(sites)+logP+logHole-Math.log(kT))};
}
// Explicit classical MB mixture partition with caller-supplied one-particle
// partition functions z_A,z_B at fixed T,V; no inferred microscopic EOS Z.
export function classicalMixturePartition({countA,countB,logSingleA,logSingleB,kT}={}){
 check([countA,countB].every(v=>Number.isInteger(v)&&v>=0&&v<=10000)&&bounded(logSingleA,-MAX,MAX)&&bounded(logSingleB,-MAX,MAX)&&positive(kT),'Invalid classical partition inputs');
 const factorial=n=>sum(Array.from({length:n},(_,i)=>Math.log(i+1)));
 const logFactA=factorial(countA),logFactB=factorial(countB),terms=[prod(countA,logSingleA),prod(countB,logSingleB),-logFactA,-logFactB],lz=sum(terms),scale=sum(terms.map(Math.abs));
 const resolved=scale===0||Math.abs(lz)>64*EPS*scale;
 const muAdd=(n,l)=>{const d=difference(Math.log(n+1),-l);return factor(d,kT)};
 const muRemove=(n,l)=>n===0?null:factor(difference(Math.log(n),-l),kT);
 const small=Math.min(countA,countB),large=Math.max(countA,countB),logMixMultiplicity=sum(Array.from({length:small},(_,i)=>Math.log1p(large/(i+1))));
 return {countA,countB,kT,logZ:resolved?lz:null,Z:resolved?expVisible(lz):null,freeEnergy:resolved?finite(-prod(kT,lz)):null,absoluteResolved:resolved,logFactA,logFactB,logMixMultiplicity,muAddA:muAdd(countA,logSingleA),muAddB:muAdd(countB,logSingleB),muRemoveA:muRemove(countA,logSingleA),muRemoveB:muRemove(countB,logSingleB)};
}
