import {anharmonicBondReference} from './thermal-expansion.js';
const EPS=Number.EPSILON;
const require=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const finite=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
const sum=xs=>{let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c};
const Y=48,delta=.05;
function tailMoments(){const e=Math.exp(-delta*Y*Y),I=[e/(2*delta*Y),e/(2*delta)];for(let k=2;k<=8;k++)I[k]=Y**(k-1)*e/(2*delta)+(k-1)/(2*delta)*I[k-2];return I}
function moments(A,B,C,n){
 const h=Y/n,rows=[];
 for(let j=0;j<=n;j++){
  const y=j*h,e=A*y*y+C*y**4,o=B*y**3,w=Math.exp(-(e-Math.abs(o))),gap=2*Math.abs(o),other=w*Math.exp(-gap);
  const factor=h/3*(j===0||j===n?1:j%2?4:2);
  const l=factor*(B>=0?w:other),r=factor*(B>=0?other:w),dif=-Math.sign(B)*factor*w*(-Math.expm1(-gap));
  rows.push({y,e,o,l,r,dif,s:l+r})
 }
 const z=sum(rows.map(q=>q.s)),m=sum(rows.map(q=>q.y*q.dif))/z,u=sum(rows.map(q=>q.e*q.s+q.o*q.dif))/z;
 const v=sum(rows.map(q=>q.l*(-q.y-m)**2+q.r*(q.y-m)**2))/z;
 const cv=sum(rows.map(q=>q.l*(q.e-q.o-u)**2+q.r*(q.e+q.o-u)**2))/z;
 const ct=rows.map(q=>q.y*((q.e-u)*q.dif+q.o*q.s));
 const cov=sum(ct)/z,cs=sum(ct.map(Math.abs))/z;
 return [z,m,u,v,cv,cov,cs];
}
/** Classical continuum configurational coordinate in an illustrative polynomial well.
 * Terms in U/kB have units K for the dimensionless coordinate x. */
export function continuumAnharmonicCoordinate({quadratic=100,cubic=-20,quartic=10,temperature=300,panels=2048}={}){
 require(finite(quadratic,.001,1e6)&&finite(quartic,.001,1e6)&&(cubic===0||finite(Math.abs(cubic),1e-30,1e6))&&finite(temperature,1,1e4)&&Number.isSafeInteger(panels)&&panels>=512&&panels<=8192&&panels%4===0&&9*cubic*cubic<32*quadratic*quartic*(1-64*EPS),'Expected bounded confining single-well potential');
 const L=Math.min(Math.sqrt(temperature/quadratic),(temperature/quartic)**.25),A=quadratic*L**2/temperature,B=cubic*L**3/temperature,C=quartic*L**4/temperature;
 const a=moments(A,B,C,panels/2),b=moments(A,B,C,panels),[z,m,u,v,cv,cov,cs]=b;
 const dif=b.map((x,i)=>Math.abs(x-a[i]));
 require([0,1,2,3,4].every(i=>dif[i]<=1e-8*Math.abs(b[i])),'Continuum quadrature refinement unresolved');
 const covError=dif[5]+128*EPS*cs, resolved=B===0||Math.abs(cov)>1000*covError;
 const I=tailMoments(),tail={partition:2*I[0],firstMoment:2*Math.abs(B)*I[4],secondMoment:2*I[2],energy:2*(A*I[2]+Math.abs(B)*I[3]+C*I[4]),energySquared:6*(A*A*I[4]+B*B*I[6]+C*C*I[8])};
 const grid=anharmonicBondReference({quadratic,cubic,quartic,temperature,span:Math.min(10,Math.max(.1,8*L)),pairs:1024});
 return {scale:L,normalizedCoefficients:[A,B,C],panels,cutoff:Y,normalizedPartition:z,logCoordinateIntegral:Math.log(L)+Math.log(z),mean:L*m,variance:L*L*v,coordinateEnergyOverKT:u,coordinateHeatCapacityOverKB:cv,meanDerivative:resolved?L*cov/temperature:null,rawMeanDerivative:L*cov/temperature,derivativeErrorIndicator:L*covError/temperature,refinementDifferences:dif.slice(0,6),unnormalizedDimensionlessTailUpper:tail,finiteGrid:{span:grid.span,pairs:grid.pairs,mean:grid.mean,variance:grid.variance,status:grid.status,meshScale:grid.meshScale,edgeRelative:grid.edgeRelative}};
}
