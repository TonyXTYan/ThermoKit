// Free isotropic thermal expansion and bounded elastic illustrations.
// Temperature K unless explicitly Celsius, lengths m, areas m², volumes m³,
// density kg/m³, Young's modulus/stress Pa. Coefficients per K.
const EPS=Number.EPSILON;
const bounded=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
const coef=(v,h)=>v===0||bounded(Math.abs(v),1e-30,h);
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
function product(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b);return [p,((ah*bh-p)+ah*(b-bh)+(a-ah)*bh)+(a-ah)*(b-bh)]}
function expansion(xs){let e=[];for(const t of xs){let q=t,next=[];for(const x of e){const s=q+x,b=s-q,r=(q-(s-b))+(x-b);if(r!==0)next.push(r);q=s}if(q!==0)next.push(q);e=next}return e}
function times(a,b){return expansion(a.flatMap(x=>b.flatMap(y=>product(x,y))))}
function expm1mx(x){if(Math.abs(x)<.02){let t=x*x/2,s=t;for(let k=3;k<=12;k++){t*=x/k;s+=t}return s}return Math.expm1(x)-x}
function guarded(xs){const x=sum(xs),scale=sum(xs.map(Math.abs));return scale===0||Math.abs(x)>64*EPS*scale?x:null}
function law({from,to,reference=293.15,alpha0,slope=0}={}){
 check([from,to,reference].every(x=>bounded(x,1,2000))&&coef(alpha0,.01)&&coef(slope,1e-4),'Invalid differential expansion law');
 const coeff=t=>sum(expansion([alpha0,...product(slope,t),...product(-slope,reference)]));
 const atFrom=coeff(from),atTo=coeff(to);
 check(Math.abs(atFrom)<=.02&&Math.abs(atTo)<=.02,'Coefficient leaves bounded illustrative domain');
 const mean=expansion([alpha0,...product(slope/2,from),...product(slope/2,to),...product(-slope,reference)]);
 const de=expansion([to,-from]),logTerms=times(mean,de),logStrain=sum(logTerms);
 check(Math.abs(logStrain)<=.25,'Log expansion exceeds model domain');
 return {from,to,reference,alpha0,slope,atFrom,atTo,meanCoefficient:sum(mean),deltaTemperature:sum(de),logStrain,logTerms};
}
export function thermalLogStrain(spec){const {logTerms,...a}=law(spec);return a}
const size=x=>bounded(x,1e-12,1e12);
const POS=Object.freeze({aluminum:23.1e-6,steel:11.5e-6,silicon:2.6e-6,'fused-silica':.5e-6});
export const nearRoomExpansionPresets=POS;
export function typicalMaterialLaw({material,from,to}={}){
 check(Object.hasOwn(POS,material)&&[from,to].every(x=>bounded(x,283.15,303.15)),'Unknown typical or outside near-room modeling range');
 return {from,to,reference:293.15,alpha0:POS[material],slope:0};
}
export function isotropicSolidExpansion({length0=1,area0=1,volume0=1,density0=1,...spec}={}){
 check([length0,area0,volume0,density0].every(size),'Invalid solid reference dimensions/density');
 const l=law(spec),s=l.logStrain,lf=Math.expm1(s),af=Math.expm1(2*s),vf=Math.expm1(3*s);
 return {logStrain:s,deltaTemperature:l.deltaTemperature,alphaAtFrom:l.atFrom,alphaAtTo:l.atTo,meanAlpha:l.meanCoefficient,lengthRatio:Math.exp(s),areaRatio:Math.exp(2*s),volumeRatio:Math.exp(3*s),lengthFraction:lf,areaFraction:af,volumeFraction:vf,length:length0*Math.exp(s),area:area0*Math.exp(2*s),volume:volume0*Math.exp(3*s),lengthChange:length0*lf,areaChange:area0*af,volumeChange:volume0*vf,density:density0*Math.exp(-3*s),mass:density0*volume0,linearApproximation:s,areaApproximation:2*s,volumeApproximation:3*s};
}
export function volumetricLiquidExpansion({volume0=1,density0=1,beta0,betaSlope=0,...spec}={}){
 check(size(volume0)&&size(density0),'Invalid liquid reference volume/density');
 const l=law({...spec,alpha0:beta0,slope:betaSlope}),s=l.logStrain,vf=Math.expm1(s);
 return {logVolumeRatio:s,betaAtFrom:l.atFrom,betaAtTo:l.atTo,meanBeta:l.meanCoefficient,volumeRatio:Math.exp(s),volumeFraction:vf,volume:volume0*Math.exp(s),volumeChange:volume0*vf,density:density0*Math.exp(-s),mass:volume0*density0,smallStrainApproximation:s};
}
// NISTIR 7383 GLP 10 eq.1, Tanaka et al. Metrologia 38 (2001).
// Air-free water, 0–40 °C near atmospheric pressure.
const TM=3.983035,AA=301.797,CC=522528.9,DD=69.34881,RHO=999.97495;
function water(t){
 check(t===0||bounded(t,1e-30,40),'Water reference is limited to 0–40 °C (positive input ≥1e-30)');
 const u=t-TM,g=(t+AA)/(CC*(t+DD)),f=u*u*g,df=u*(2*g+u*(DD-AA)/(CC*(t+DD)**2));
 return {temperatureC:t,density:RHO*(1-f),beta:df/(1-f),deficitFraction:f,maximumDensityTemperatureC:TM,maximumDensity:RHO};
}
export function airFreeWaterDensity(temperatureC){return water(temperatureC)}
export function airFreeWaterExpansion({fromC,toC,volume0=1}={}){
 check(size(volume0),'Invalid water reference volume');const a=water(fromC),b=water(toC),dt=toC-fromC,u=fromC-TM,g=(toC+AA)/(CC*(toC+DD));
 const sym=sum(expansion([toC,fromC,-TM,-TM]));
 const change=dt===0?0:guarded([sym*g,u*u*(DD-AA)/(CC*(toC+DD)*(fromC+DD))]);
 const vf=change===null?null:dt*change/(1-b.deficitFraction);
 return {from:a,to:b,volume0,volumeRatio:vf===null?null:1+vf,volumeFraction:vf,volumeChange:vf===null?null:volume0*vf,volume:vf===null?null:volume0*(1+vf),mass:volume0*a.density};
}
function fit(gap){return gap===null?'unresolved':gap>0?'clear':gap<0?'interference':'touching-stored'}
export function ballAndRingFit({ball,ring}={}){
 check(size(ball?.diameter)&&size(ring?.diameter),'Invalid ball/ring diameters');
 const a=law(ball),b=law(ring),ac=ball.diameter*Math.expm1(a.logStrain),bc=ring.diameter*Math.expm1(b.logStrain);
 const initial=ring.diameter-ball.diameter,difference=sum(expansion([...b.logTerms,...a.logTerms.map(x=>-x)]));
 const g=guarded([initial,ring.diameter*Math.expm1(difference)]),gap=g===null?null:Math.exp(a.logStrain)*g;
 return {ballDiameter:ball.diameter*Math.exp(a.logStrain),ringDiameter:ring.diameter*Math.exp(b.logStrain),ballChange:ac,ringChange:bc,initialClearance:initial,clearance:gap,fit:fit(gap)};
}
export function expansionGap({initialGap,left,right}={}){
 check(bounded(initialGap,0,1e12)&&size(left?.length)&&size(right?.length),'Invalid expansion gap geometry');
 const l=left.length*Math.expm1(law(left).logStrain),r=right.length*Math.expm1(law(right).logStrain),gap=guarded([initialGap,-l,-r]);
 return {leftChange:l,rightChange:r,clearance:gap,fit:fit(gap)};
}
export function constrainedThermalStress({young,imposedStrain=0,...spec}={}){
 check(bounded(young,1e3,1e13)&&bounded(imposedStrain,-.01,.01),'Invalid elastic constraint');
 const thermalStrain=Math.expm1(law(spec).logStrain);check(Math.abs(thermalStrain)<=.01,'Outside small-strain elastic model');
 const mechanicalStrain=guarded([imposedStrain,-thermalStrain]);check(mechanicalStrain===null||Math.abs(mechanicalStrain)<=.01,'Outside small mechanical strain model');
 return {thermalStrain,imposedStrain,mechanicalStrain,stress:mechanicalStrain===null?null:young*mechanicalStrain,energyDensity:mechanicalStrain===null?null:.5*young*mechanicalStrain**2};
}
// Unit-width free beam; z=0 at bond, bottom z<0, top z>0.
// Perfect bonding, small uniaxial elastic strain, plane sections.
export function bimetalFreeBeam({bottom,top,length=1}={}){
 check(size(length)&&[bottom,top].every(s=>bounded(s?.thickness,1e-8,1)&&bounded(s?.young,1e3,1e13)),'Invalid bilayer beam geometry');
 const l=law(bottom),r=law(top),e1=Math.expm1(l.logStrain),e2=Math.expm1(r.logStrain);
 check(Math.abs(e1)<=.01&&Math.abs(e2)<=.01,'Outside small thermal strain model');
 const mismatch=Math.exp(l.logStrain)*Math.expm1(sum(expansion([...r.logTerms,...l.logTerms.map(x=>-x)])));
 const t1=bottom.thickness,t2=top.thickness,E1=bottom.young,E2=top.young,w1=E1*t1,w2=E2*t2,A=w1+w2,z1=-t1/2,z2=t2/2,sep=z2-z1;
 const w1terms=product(E1,t1),w2terms=product(E2,t2),zbar=sum(expansion([...times(w1terms,[z1]),...times(w2terms,[z2])]))/A,pair=w1*w2/A,EI=w1*t1*t1/12+w2*t2*t2/12+pair*sep*sep;
 const curvature=pair*sep*mismatch/EI;
 const linear=sum(expansion([...times(w1terms,l.logTerms),...times(w2terms,r.logTerms)])),rem=sum(expansion([...times(w1terms,[expm1mx(l.logStrain)]),...times(w2terms,[expm1mx(r.logStrain)])]));
 const ns=guarded([linear,rem]),neutralStrain=ns===null?null:ns/A,interfaceStrain=neutralStrain===null?null:guarded([neutralStrain,-curvature*zbar]);
 const mech1=z=>sum([w2/A*mismatch,curvature*(z-zbar)]),mech2=z=>sum([-w1/A*mismatch,curvature*(z-zbar)]);
 const mech=[mech1(-t1),mech1(0),mech2(0),mech2(t2)],theta=curvature*length;
 check(mech.every(x=>Math.abs(x)<=.01)&&Math.abs(theta)<=Math.PI/2,'Outside small-strain/bounded beam arc model');
 const forceResidual=sum([w1*mech1(z1),w2*mech2(z2)]),momentResidual=sum([w1*(mech1(z1)*z1+curvature*t1*t1/12),w2*(mech2(z2)*z2+curvature*t2*t2/12)]);
 return {bottomThermalStrain:e1,topThermalStrain:e2,mismatch,neutralAxis:zbar,neutralStrain,interfaceStrain,curvature,flexuralRigidityPerWidth:EI,stresses:mech.map((m,i)=>m*(i<2?E1:E2)),forceResidual,momentResidual,tipAngle:theta,tipX:theta===0?length:length*Math.sin(theta)/theta,tipY:theta===0?0:length*2*Math.sin(theta/2)**2/theta,bendRadius:curvature===0?null:1/Math.abs(curvature)};
}

// Discrete coordinate Gibbs illustration in a confining single well.
// Energy U/kB in K, x dimensionless. This is not a material CTE predictor.
export function anharmonicBondReference({quadratic=100,cubic=-20,quartic=10,temperature=300,span=5,pairs=256}={}){
 check(bounded(quadratic,.001,1e6)&&bounded(quartic,.001,1e6)&&coef(cubic,1e6)&&bounded(temperature,1,1e4)&&bounded(span,.1,10)&&Number.isSafeInteger(pairs)&&pairs>=64&&pairs<=1024&&9*cubic*cubic<32*quadratic*quartic*(1-64*EPS),'Expected bounded confining single-well potential');
 const dx=span/pairs,rows=[],weights=[1],odd=[],second=[];
 for(let j=1;j<=pairs;j++){
  const x=j*dx,even=quadratic*x*x+quartic*x**4,o=cubic*x**3,min=even-Math.abs(o);
  check(min>=0,'Potential outside single-well guard');
  const w=Math.exp(-min/temperature),gap=2*Math.abs(o)/temperature,other=w*Math.exp(-gap),mult=j===pairs?.5:1;
  const left=cubic>=0?w:other,right=cubic>=0?other:w;
  rows.push({x,energyLeft:even-o,energyRight:even+o,leftWeight:mult*left,rightWeight:mult*right});
  weights.push(mult*(left+right));odd.push(-Math.sign(cubic)*x*mult*w*(-Math.expm1(-gap)));second.push(x*x*mult*(left+right));
 }
 const Z=sum(weights),mean=sum(odd)/Z;
 const variance=sum([mean*mean,...rows.map(a=>a.leftWeight*(-a.x-mean)**2+a.rightWeight*(a.x-mean)**2)])/Z;
 const edge=rows.at(-1),edgeRelative=2*Math.max(edge.leftWeight,edge.rightWeight);
 const meshScale=dx*Math.max(Math.sqrt(quadratic/temperature),(quartic/temperature)**.25,Math.cbrt(Math.abs(cubic)/temperature));
 const status=meshScale>.25||sum(weights.slice(1))<1e-10?'grid-under-resolved':edgeRelative>Math.exp(-12)?'boundary-significant':'finite-grid';
 return {temperature,quadratic,cubic,quartic,span,pairs,dx,mean,variance,secondMoment:sum(second)/Z,logCoordinateIntegral:Math.log(dx*Z),edgeRelative,meshScale,status,rows};
}
