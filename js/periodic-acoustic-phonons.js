import {einsteinCanonical,debyeCapacity} from './canonical-thermodynamics.js';
const EPS=Number.EPSILON;
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const bound=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const sum=xs=>{let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c};
const factorial=[1,1,2,6];
function multiplicity(indices,n,d){
 let ways=factorial[d],repeat=1,signs=1;
 for(let i=0;i<d;i++){
  const j=indices[i];if(j!==0&&2*j!==n)signs*=2;
  if(i&&j===indices[i-1])repeat++;else if(i){ways/=factorial[repeat];repeat=1}
 }
 return ways/factorial[repeat]*signs;
}
/** Exact integer grouping by sign-folded sorted wave-vector indices, not by
 * numerically equal frequencies. One real scalar coordinate per site. */
export function periodicAcousticSpectrum({dimension=3,sitesPerAxis=16,baseSpacing=1}={}){
 const d=dimension,n=sitesPerAxis;
 check(Number.isSafeInteger(d)&&d>=1&&d<=3&&Number.isSafeInteger(n)&&n>=2&&n<=64&&bound(baseSpacing,1e-20,1e20),'Invalid bounded periodic acoustic lattice');
 const top=Math.floor(n/2),sin2=Array.from({length:top+1},(_,j)=>Math.sin(Math.PI*j/n)**2),groups=[];
 function generate(prefix,lo){
  if(prefix.length===d){
   if(prefix.every(j=>j===0))return;
   const frequencyRatio=2*Math.sqrt(sum(prefix.map(j=>sin2[j]))),count=multiplicity(prefix,n,d);
   groups.push({indices:prefix,multiplicity:count,frequencyRatio,spacing:baseSpacing*frequencyRatio});return;
  }
  for(let j=lo;j<=top;j++)generate([...prefix,j],j);
 }
 generate([],0);
 const modes=n**d-1;
 check(groups.reduce((s,g)=>s+g.multiplicity,0)===modes,'Internal multiplicity invariant');
 groups.sort((a,b)=>a.frequencyRatio-b.frequencyRatio||a.indices.reduce((r,j,i)=>r||j-b.indices[i],0));
 return {dimension:d,sitesPerAxis:n,baseSpacing,sites:n**d,modes,excludedZeroModes:1,groups,minimumGap:2*baseSpacing*Math.sin(Math.PI/n),gapMultiplicity:n===2?d:2*d,maximumGap:2*baseSpacing*Math.sqrt(d)*Math.sin(Math.PI*top/n),scope:'finite-periodic-scalar-harmonic'};
}
/** All energies use the supplied consistent energy unit; S and Cv in kB.
 * Translation zero mode excluded; no continuum or material measurement. */
export function periodicAcousticThermodynamics({dimension=3,sitesPerAxis=16,baseSpacing=1,kT=1}={}){
 check(bound(kT,1e-20,1e20)&&bound(baseSpacing/kT,1e-4,100),'Invalid bounded acoustic thermal ratio');
 const spec=periodicAcousticSpectrum({dimension,sitesPerAxis,baseSpacing}),{modes,groups}=spec;
 const rows=groups.map(g=>einsteinCanonical({spacing:g.spacing,kT,modes:g.multiplicity}).total);
 const totals=Object.fromEntries(['logZThermal','thermalEnergy','zeroPointEnergy','thermalFreeEnergy','entropy','heatCapacity'].map(k=>[k,sum(rows.map(r=>r[k]))]));
 const z0=totals.zeroPointEnergy/kT,rawLogZ=totals.logZThermal-z0,rawFreeEnergy=totals.zeroPointEnergy+totals.thermalFreeEnergy;
 const resolved=Math.abs(rawLogZ)>1e-10*(totals.logZThermal+z0)&&Math.abs(rawFreeEnergy)>1e-10*(totals.zeroPointEnergy-totals.thermalFreeEnergy);
 const logZ=resolved?rawLogZ:null,freeEnergy=resolved?rawFreeEnergy:null,Z=resolved?Math.exp(rawLogZ):null;
 const x=spec.minimumGap/kT;
 let debye=null;
 if(dimension===3){
  const theta=baseSpacing*Math.cbrt(6*Math.PI**2*modes/spec.sites),r=debyeCapacity({theta,kT,atoms:1});
  const f=modes/3;
  debye={cutoffSpacing:theta,heatCapacity:r.heatCapacity*f,perMode:r.heatCapacity/3,quadratureEstimate:r.quadratureEstimate*f,tailBound:r.tailBound*f,lowTemperatureReference:r.lowTemperatureReference===null?null:r.lowTemperatureReference*f,highTemperatureLimit:modes,scope:'continuum-sphere-slope-and-mode-count-matched'};
 }
 return {...spec,kT,...totals,meanEnergy:totals.zeroPointEnergy+totals.thermalEnergy,rawLogZ,rawFreeEnergy,logZ,freeEnergy,Z:Z!==null&&Number.isFinite(Z)&&Z>0?Z:null,absoluteResolved:resolved,heatCapacityPerMode:totals.heatCapacity/modes,highTemperatureLimit:modes,gapOverKT:x,lowestModeAsymptotic:x>=5?spec.gapMultiplicity*x*x*Math.exp(-x):null,debye};
}
