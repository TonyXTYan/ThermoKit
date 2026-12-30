import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {idealThermodynamicState,potentialDifferential,reversibleIdealPath,reversibleIdealRoutes,binaryMixture,regularSolutionCoexistence,chemicalExchange,independentSiteGrand,classicalMixturePartition} from '../js/thermodynamic-potentials.js';
import {state,process,paths,entropyChange,R} from '../js/thermo.js';
import {mixingEntropy} from '../js/mixing.js';
import {quantumMode} from '../js/quantum-modes.js';
const parse=s=>s.split(',').map(x=>x==='-'?null:Number(x));
const near=(a,b,name='')=>{if(b===null){assert.equal(a,null,name);return}assert.ok(a!==null&&Number.isFinite(a)&&Math.abs(a-b)<=Math.max(8*Number.MIN_VALUE,Math.abs(b)*3e-10, Math.abs(b)<1e-90?0:1e-13),name+' '+a+' vs '+b)};
const same=(a,b,name)=>{assert.equal(a.length,b.length,name);a.forEach((v,i)=>near(v,b[i],name+' ['+i+']'))};
test('44 independent exact-symbolic and 100-digit reference cases',()=>{
 const lines=readFileSync(new URL('../oracle/thermodynamic-potentials-fixtures.txt',import.meta.url),'utf8').trim().split('\n');assert.equal(lines.length,44);
 for(const line of lines){const [kind,name,args,...f]=line.split('|'),v=parse(args);
  if(kind==='I'){
   const [kT,V,N,cv,kT0,specificVolume0,entropy0]=v,reference={cv,kT0,specificVolume0,entropy0},a=idealThermodynamicState({kT,V,N,reference}),s=parse(f[0]);
   same([a.S,a.P,a.mu],s,name);for(const [j,k] of ['U','H','F','G'].entries()){const p=a.natural[k];same([a[k],...p.gradient,...p.hessian.flat()],parse(f[j+1]),name+k);}
   if(!['high-scale','low-scale'].includes(name))for(const basis of ['SVN','TPN','SPN']){const b=idealThermodynamicState({basis,kT,V,N,S:a.S,P:a.P,reference});near(b.kT,kT,name+basis);near(b.V,V,name+basis);}
  }else if(kind==='M'){
   const [x,kT,N,muA0,muB0,interaction]=v,r=binaryMixture({x,kT,N,muA0,muB0,interaction}),b=parse(f[0]);
   const c=p=>[p.logActivity,p.activity,p.deltaMu,p.mu],actual=[...c(r.A),...c(r.B),r.entropyMixPerParticle,r.entropyMix,r.idealMixFreeEnergyPerParticle,r.excessFreeEnergyPerParticle,r.mixtureFreeEnergyPerParticle,r.idealMixFreeEnergy,r.excessFreeEnergy,r.mixtureFreeEnergy,r.G,r.curvature];
   if(name==='critical'){assert.equal(r.curvature,null);b[b.length-1]=null}
   same(actual,b,name);
  }else if(kind==='B'){
   const r=regularSolutionCoexistence({interaction:v[0],kT:1});assert.equal(r.status,f[0],name);const b=parse(f[1]);same([r.spinodalMinority,r.binodalMinority,r.logit],b,name);
   if(r.status==='coexistence'){assert.ok(r.binodalMinority<r.spinodalMinority&&r.spinodalMinority<.5);assert.ok(Math.abs(r.dimensionlessCommonTangentResidual)<=128*Number.EPSILON*r.chi);assert.ok(r.bracket[0]<=r.logit&&r.logit<=r.bracket[1]);}
  }else if(kind==='G'){
   const [energy,mu,kT,sites]=v,r=independentSiteGrand({energy,mu,kT,sites});same([r.x,r.occupancy,r.logOccupancy,r.meanNumber,r.numberVariance,r.logXi,r.grandPotential,r.relativeGrandPotential,r.ground,r.numberResponse],parse(f[0]),name);
  }else{
   const [countA,countB,logSingleA,logSingleB,kT]=v,r=classicalMixturePartition({countA,countB,logSingleA,logSingleB,kT});same([r.logZ,r.freeEnergy,r.logFactA,r.logFactB,r.logMixMultiplicity,r.muAddA,r.muAddB,r.muRemoveA,r.muRemoveB],parse(f[0]),name);
  }
 }
});
test('state exactness, natural gradients/Hessians and extensivity',()=>{
 const ref={cv:1.7,kT0:1.2,specificVolume0:.8,entropy0:.2},a=idealThermodynamicState({kT:2.2,V:3.4,N:2.5,reference:ref});
 near(a.H,a.U+a.P*a.V);near(a.F,a.U-a.kT*a.S);near(a.G,a.H-a.kT*a.S);near(a.G,a.N*a.mu);
 const scale=3,b=idealThermodynamicState({kT:a.kT,V:a.V*scale,N:a.N*scale,reference:ref});for(const k of ['U','H','F','G','S'])near(b[k],scale*a[k],k);near(b.P,a.P);near(b.mu,a.mu);
 for(const [kind,basis] of [['U','SVN'],['H','SPN'],['F','TVN'],['G','TPN']]){
  const p=a.natural[kind],vars=p.variables;
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)near(p.hessian[i][j],p.hessian[j][i],kind+' Maxwell');
  const stateAt=x=>idealThermodynamicState({basis,...(basis[0]==='S'?{S:x[0]}:{kT:x[0]}),...(basis[1]==='V'?{V:x[1]}:{P:x[1]}),N:x[2],reference:ref});
  for(let i=0;i<3;i++){const lo=[...vars],hi=[...vars],d=1e-5*Math.max(1,Math.abs(vars[i]));lo[i]-=d;hi[i]+=d;const q=stateAt(lo),r=stateAt(hi);
   assert.ok(Math.abs((r[kind]-q[kind])/(2*d)-p.gradient[i])<2e-8);for(let j=0;j<3;j++)assert.ok(Math.abs((r.natural[kind].gradient[j]-q.natural[kind].gradient[j])/(2*d)-p.hessian[j][i])<2e-8,kind+' Hessian '+j+i);
  }
 }
 const bigRef={cv:.001,kT0:1,specificVolume0:1,entropy0:1e6};
 for(const [N,S,e] of [[1e20,1e26,1.000000047647294575],[1e40,1e46,.999999962761216887]]){const v=idealThermodynamicState({basis:'SVN',S,V:N,N,reference:bigRef});assert.ok(Math.abs(v.kT-e)<1e-13);const p=idealThermodynamicState({basis:'SPN',S,P:1,N,reference:bigRef});const expected=Math.exp(Math.log(e)*.001/1.001);assert.ok(Math.abs(p.kT-expected)<1e-13);}
 const d=potentialDifferential(a,'U',[.1,.2,.3]);near(d.total,a.kT*.1-a.P*.2+a.mu*.3);
 const cancelled=idealThermodynamicState({kT:3,V:3,N:2});assert.equal(potentialDifferential(cancelled,'U',[4503599627370497,6755399441055745,0]).total,1);assert.equal(potentialDifferential(cancelled,'U',[-4503599627370497,-6755399441055745,0]).total,-1);
});
test('reversible paths agree with existing monatomic model, closed-state vs heat/work',()=>{
 for(const dim of [2,3]){
  const old=state(2,400,5,dim,'ideal'),initial={N:old.n,kT:R*old.T,V:old.V,reference:{cv:dim/2}};
  const a=idealThermodynamicState(initial);near(a.U,old.U);near(a.P,old.P);
  for(const kind of ['isochoric','isothermal','isobaric','adiabatic']){
   const target=kind==='isochoric'?500:8,o=process(old,kind,target),r=reversibleIdealPath({initial,kind,target:kind==='isochoric'?R*target:target});
   near(r.end.kT,R*o.T,kind);near(r.W,o.W,kind);near(r.Q,o.Q,kind);near(r.dU,o.dU,kind);near(r.dS,entropyChange(old,o)/R,kind);assert.ok(Math.abs(r.firstLawResidual)<=4*Number.EPSILON*Math.max(Math.abs(r.Q),Math.abs(r.W),Math.abs(r.dU)));
  }
  const [r1,r2]=paths(old,1.4,2),r=reversibleIdealRoutes({initial,endPressure:old.P*1.4,endVolume:old.V*2});near(r.volumeFirst.W,r2.W);near(r.pressureFirst.W,r1.W);near(r.volumeFirst.Q,r2.Q);near(r.pressureFirst.Q,r1.Q);near(r.dU,r1.dU);near(r.dU,r2.dU);assert.notEqual(r.volumeFirst.Q,r.pressureFirst.Q);
 }
 const simple=reversibleIdealRoutes({initial:{kT:1,V:1,N:1},endPressure:2,endVolume:3});near(simple.volumeFirst.corner.P,1);near(simple.volumeFirst.corner.V,3);near(simple.volumeFirst.W,2);near(simple.pressureFirst.corner.P,2);near(simple.pressureFirst.corner.V,1);near(simple.pressureFirst.W,4);
 const tinyRoute=reversibleIdealRoutes({initial:{kT:1,V:1,N:1},endPressure:1+2**-52,endVolume:1-2**-52});assert.equal(tinyRoute.dU,-1.5*2**-104);const nearAdiabatic=reversibleIdealRoutes({initial:{kT:1,V:1,N:1,reference:{cv:1}},endPressure:1-2**-51,endVolume:1+2**-52});assert.equal(nearAdiabatic.dS,null);
 const tiny=reversibleIdealPath({initial:{kT:1e40,V:1e40,N:1},kind:'isobaric',target:1e-40});near(tiny.end.kT,1e-40,'extreme isobaric');
});
test('mixture partial derivatives, coexistence equal potentials, exchange and factorial bridge',()=>{
 const t=2,N=10,x=.3,interaction=5,ma=1,mb=-2,r=binaryMixture({x,kT:t,N,interaction,muA0:ma,muB0:mb});
 near(r.G,N*(x*r.A.mu+(1-x)*r.B.mu),'Euler');
 const d=1e-5,a=binaryMixture({x:x-d,kT:t,N,interaction,muA0:ma,muB0:mb}),b=binaryMixture({x:x+d,kT:t,N,interaction,muA0:ma,muB0:mb});
 assert.ok(Math.abs((b.G-a.G)/(2*d*N)-(r.A.mu-r.B.mu))<1e-8);
 const g1=binaryMixture({x:(N*x+d)/(N+d),kT:t,N:N+d,interaction,muA0:ma,muB0:mb}),g0=binaryMixture({x:(N*x-d)/(N-d),kT:t,N:N-d,interaction,muA0:ma,muB0:mb});assert.ok(Math.abs((g1.G-g0.G)/(2*d)-r.A.mu)<1e-8);
 near(binaryMixture({x,kT:t,N}).entropyMix,mixingEntropy('distinct',N,x));
 assert.ok(Math.abs(binaryMixture({x:.5,kT:1,muA0:-1,muB0:1}).G+Math.log(2))<1e-14);const nearCritical=regularSolutionCoexistence({kT:1e-13,interaction:2.0000000000000452e-13});assert.ok(Math.abs(nearCritical.logit-5.20687733585e-7)<1e-18);
 const c=regularSolutionCoexistence({kT:1,interaction:3}),l=binaryMixture({x:c.binodalMinority,kT:1,interaction:3,muA0:2,muB0:1}),h=binaryMixture({x:1-c.binodalMinority,kT:1,interaction:3,muA0:2,muB0:1});near(l.A.mu,h.A.mu);near(l.B.mu,h.B.mu);near((h.G-l.G)/(1-2*c.binodalMinority),1);assert.equal(chemicalExchange({kTLeft:1,kTRight:1,muLeft:3,muRight:2}).direction,'left-to-right');
 const cfg={countA:3,countB:4,logSingleA:2,logSingleB:3,kT:2},p=classicalMixturePartition(cfg),p2=classicalMixturePartition({...cfg,countA:4});near(p2.freeEnergy-p.freeEnergy,p.muAddA);near(p.logMixMultiplicity,Math.log(35));
 for(const x of [-10,-1,0,1,10]){const g=independentSiteGrand({energy:x,mu:0,kT:1,sites:9}),q=quantumMode({statistics:'fermi',x});near(g.meanNumber,9*q.mean);near(g.numberVariance,9*q.variance);near(g.logXi,9*q.logZ);}
});
test('unresolved/invalid domains and finite tails are explicit',()=>{
 for(const N of [0,-1,Infinity,NaN])assert.throws(()=>idealThermodynamicState({kT:1,V:1,N}));
 for(const x of [-.1,1.1,NaN])assert.throws(()=>binaryMixture({x,kT:1}));
 assert.throws(()=>chemicalExchange({kTLeft:1,kTRight:2,muLeft:1,muRight:1}));assert.throws(()=>independentSiteGrand({energy:0,mu:0,kT:0}));assert.throws(()=>classicalMixturePartition({countA:-1,countB:0,logSingleA:1,logSingleB:1,kT:1}));
 const unresolved=idealThermodynamicState({kT:Math.E,V:1,N:1,reference:{cv:1}});assert.equal(unresolved.F,null);
 const grand=independentSiteGrand({energy:750,mu:0,kT:1,sites:1e9});assert.equal(grand.occupancy,0);assert.ok(grand.logXi>0&&grand.meanNumber>0&&grand.numberVariance>0&&grand.numberResponse>0);
 const tail=binaryMixture({x:Number.MIN_VALUE,kT:1e40,N:1e40,interaction:0});assert.ok(tail.entropyMix>0&&tail.idealMixFreeEnergy<0);assert.equal(tail.curvature,null);assert.equal(tail.stability,'locally-stable');
 assert.equal(regularSolutionCoexistence({kT:1,interaction:2}).status,'critical-unresolved');assert.equal(regularSolutionCoexistence({kT:1,interaction:1000}).status,'binodal-unresolved');
});
