// Ideal dilute solvent transport through an ideal solute-impermeable membrane.
// Units: L, mol, K, kPa, s, m²; kPa·L = J. q > 0 is L transferred left→right.
export const OSMOTIC_R=8.31446261815324;
const EPS=Number.EPSILON,MINV=1e-6,MAXV=1e6,CMAX=1;
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const nonnegative=(x,hi)=>x===0||bounded(x,1e-30,hi);
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
function sum(xs){let s=0,c=0;for(const x of xs){const t=s+x;c+=Math.abs(s)>=Math.abs(x)?(s-t)+x:(x-t)+s;s=t}return s+c}
function product(a,b){const p=a*b,sa=134217729*a,sb=134217729*b,ah=sa-(sa-a),bh=sb-(sb-b);return [p,((ah*bh-p)+ah*(b-bh)+(a-ah)*(bh))+(a-ah)*(b-bh)]}
function productDifference(a,b,c,d){const [p,e]=product(a,b),[r,f]=product(c,d);return sum([p,e,-r,-f])}
function exactExpansion(terms){let e=[];for(const t of terms){let q=t,next=[];for(const x of e){const s=q+x,b=s-q,r=(q-(s-b))+(x-b);if(r!==0)next.push(r);q=s}if(q!==0)next.push(q);e=next}return sum(e)}
export function diluteOsmoticPressure({concentration,temperature,vanTHoff=1}={}){
 check(bounded(temperature,250,400)&&nonnegative(concentration,CMAX)&&bounded(vanTHoff,1,10)&&exactExpansion([CMAX,...product(concentration,vanTHoff).map(x=>-x)])>=0,'Outside ideal dilute osmotic domain');
 return OSMOTIC_R*temperature*concentration*vanTHoff;
}
function parameters(cfg={}){
 const {leftVolume,rightVolume,leftSolute=0,rightSolute=0,leftVanTHoff=1,rightVanTHoff=1,temperature=298.15,leftArea=.01,rightArea=.01,density=1000,gravity=9.80665,leftExternalPressure=101.325,rightExternalPressure=101.325,permeability=.001,solventMolarVolume=.01801528}=cfg;
 check([leftVolume,rightVolume].every(x=>bounded(x,MINV,MAXV))&&[leftSolute,rightSolute].every(x=>nonnegative(x,MAXV))&&[leftVanTHoff,rightVanTHoff].every(x=>bounded(x,1,10))&&bounded(temperature,250,400)&&[leftArea,rightArea].every(x=>bounded(x,1e-6,1e6))&&bounded(density,100,2000)&&nonnegative(gravity,30)&&[leftExternalPressure,rightExternalPressure].every(x=>nonnegative(x,1e6))&&nonnegative(permeability,1e3)&&bounded(solventMolarVolume,.001,.1),'Invalid dilute membrane configuration');
 const [a,ae]=product(leftSolute,leftVanTHoff),[b,be]=product(rightSolute,rightVanTHoff);
 const floorL=Math.max(MINV,a/CMAX),floorR=Math.max(MINV,b/CMAX);
 check(leftVolume>=floorL&&rightVolume>=floorR&&exactExpansion([leftVolume,-a,-ae])>=0&&exactExpansion([rightVolume,-b,-be])>=0,'Initial compartment outside ideal dilute domain');
 // Move a few ulps inside computed domain limits; never move a boundary initial state.
 const guard=16*EPS*Math.max(leftVolume,rightVolume);
 const maxTransfer=Math.max(0,leftVolume-floorL-guard),minTransfer=Math.min(0,floorR-rightVolume+guard);
 const rt=OSMOTIC_R*temperature,hL=density*gravity/(1e6*leftArea),hR=density*gravity/(1e6*rightArea),ext=leftExternalPressure-rightExternalPressure;
 return {leftVolume,rightVolume,leftSolute,rightSolute,leftVanTHoff,rightVanTHoff,temperature,leftArea,rightArea,density,gravity,leftExternalPressure,rightExternalPressure,permeability,solventMolarVolume,a,ae,b,be,rt,hL,hR,ext,minTransfer,maxTransfer,floorL,floorR};
}
function evaluate(p,transfer){
 check(bounded(transfer,p.minTransfer,p.maxTransfer),'Transfer outside allowed volume/concentration domain');
 const L=p.leftVolume-transfer,R=p.rightVolume+transfer;
 check(L>=p.floorL&&R>=p.floorR&&exactExpansion([L,-p.a,-p.ae])>=0&&exactExpansion([R,-p.b,-p.be])>=0,'Rounded transfer violates domain');
 const cL=p.a/L,cR=p.b/R,osmoticL=p.rt*cL,osmoticR=p.rt*cR;
 const concentrationDifference=exactExpansion([...product(p.a,R),...product(p.ae,R),...product(p.b,L).map(x=>-x),...product(p.be,L).map(x=>-x)])/(L*R);
 const hydroL=p.hL*L,hydroR=p.hR*R,hydroDifference=p.density*p.gravity/1e6*productDifference(L,p.rightArea,R,p.leftArea)/(p.leftArea*p.rightArea);
 const osmoticDifference=p.rt*concentrationDifference,pressureDifference=sum([p.ext,hydroDifference]);
 const raw=sum([p.ext,hydroDifference,-osmoticDifference]);
 const lrem=sum([p.leftVolume,-transfer,-L]),rrem=sum([p.rightVolume,transfer,-R]);
 const volumeError=2*(p.hL*Math.abs(lrem)+p.hR*Math.abs(rrem)+p.rt*(cL*Math.abs(lrem)/L+cR*Math.abs(rrem)/R));
 const error=64*EPS*(Math.abs(p.ext)+Math.abs(hydroDifference)+Math.abs(osmoticDifference))+volumeError;
 const resolved=error===0||Math.abs(raw)>error,drivingPressure=resolved?raw:null;
 const direction=drivingPressure===null?'unresolved':raw>0?'left-to-right':raw<0?'right-to-left':'balanced-stored';
 return {transfer,leftVolume:L,rightVolume:R,leftSolute:p.leftSolute,rightSolute:p.rightSolute,leftOsmolarity:cL,rightOsmolarity:cR,leftHeight:L/(1000*p.leftArea),rightHeight:R/(1000*p.rightArea),leftPressure:p.leftExternalPressure+hydroL,rightPressure:p.rightExternalPressure+hydroR,leftOsmoticPressure:osmoticL,rightOsmoticPressure:osmoticR,pressureDifference,osmoticDifference,drivingPressure,rawDrivingPressure:raw,drivingErrorScale:error,deltaSolventChemicalPotential:resolved?raw*p.solventMolarVolume:null,volumeFlux:resolved?p.permeability*raw:p.permeability===0?0:null,direction,validity:'ideal-dilute',limits:[p.minTransfer,p.maxTransfer]};
}
export function osmoticState(config,transfer=0){return evaluate(parameters(config),transfer)}
// Mechanical + ideal-solute free-energy change (J), arbitrary zero at a.
// Not an absolute solvent chemical potential or microscopic liquid partition.
function freeEnergyBetween(p,a,b){
 const q=b.transfer-a.transfer;if(q===0)return 0;
 if(Math.abs(q)<1e-280)return null;
 const lra=sum([p.leftVolume,-a.transfer,-a.leftVolume]),rra=sum([p.rightVolume,a.transfer,-a.rightVolume]);
 const lrb=sum([p.leftVolume,-b.transfer,-b.leftVolume]),rrb=sum([p.rightVolume,b.transfer,-b.rightVolume]);
 const ratio=(v,w,ev,ew,d)=>Math.abs(d/v)<.5?Math.log1p(d/v):sum([Math.log(w/v),Math.log1p(ew/w),-Math.log1p(ev/v)]);
 const ll=ratio(a.leftVolume,b.leftVolume,lra,lrb,-q),lr=ratio(a.rightVolume,b.rightVolume,rra,rrb,q);
 const hydroA=p.density*p.gravity/1e6*sum([productDifference(a.leftVolume,p.rightArea,a.rightVolume,p.leftArea),lra*p.rightArea,-rra*p.leftArea])/(p.leftArea*p.rightArea);
 const terms=[-p.ext*q,-hydroA*q,.5*(p.hL+p.hR)*q*q,...product(p.a,ll).map(x=>-p.rt*x),-p.rt*p.ae*ll,...product(p.b,lr).map(x=>-p.rt*x),-p.rt*p.be*lr];
 const v=sum(terms),err=64*EPS*sum(terms.map(Math.abs));
 return err===0||Math.abs(v)>err?v:null;
}
export function osmoticFreeEnergyChange(config,from,to){const p=parameters(config);return freeEnergyBetween(p,evaluate(p,from),evaluate(p,to))}
function sign(s){return s.drivingPressure===null?null:Math.sign(s.drivingPressure)}
// D(q) is nonincreasing. A returned interval is a numerical sign bracket,
// not a rigorous outward-rounded certificate.
export function osmoticEquilibrium(config){
 const p=parameters(config),lo0=p.minTransfer,hi0=p.maxTransfer,a=evaluate(p,lo0),b=evaluate(p,hi0),sa=sign(a),sb=sign(b);
 const out=(status,transfer,state,bracket,iterations)=>({status,transfer,state,bracket,iterations});
 if(p.hL===0&&p.hR===0&&p.a===0&&p.b===0&&p.ext===0)return out('neutral',0,evaluate(p,0),[lo0,hi0],0);
 if(sa===-1)return out('lower-domain-limit',lo0,a,[lo0,lo0],0);
 if(sb===1)return out('upper-domain-limit',hi0,b,[hi0,hi0],0);
 if(sa===0)return out('balanced-stored',lo0,a,[lo0,lo0],0);
 if(sb===0)return out('balanced-stored',hi0,b,[hi0,hi0],0);
 if(sa===null||sb===null)return out('balance-unresolved',null,null,[lo0,hi0],0);
 let lo=lo0,hi=hi0;
 for(let i=1;i<=128;i++){const m=lo+(hi-lo)/2,s=evaluate(p,m),z=sign(s);
  if(z===0)return out('balanced-stored',m,s,[m,m],i);
  if(z===null)return out('balance-tolerance',m,s,[lo,hi],i);
  if(m===lo||m===hi)return out('bracket-resolution',m,s,[lo,hi],i);
  if(z>0)lo=m;else hi=m;
 }
 const m=lo+(hi-lo)/2;return out('bracket-resolution',m,evaluate(p,m),[lo,hi],128)
}
// Backward Euler: q1−q0 = dt·permeability·D(q1). Monotone scalar solve.
// Stop before invalid dilute domain; no elapsed time reported for rejected steps.
export function advanceOsmosis(config,transfer,dt){
 const p=parameters(config),a=evaluate(p,transfer);check(nonnegative(dt,1e6),'Invalid time step');
 const unchanged=(status,elapsed=0)=>({status,transfer,state:a,elapsed,iterations:0,volumeChange:0,residual:0,freeEnergyChange:0});
 if(dt===0||p.permeability===0)return unchanged('no-transport',dt);
 const dir=sign(a);if(dir===null)return unchanged('balance-unresolved');if(dir===0)return unchanged('balanced-stored',dt);
 const gain=dt*p.permeability;if(gain===0)return unchanged('step-unresolved');
 const end=dir>0?p.maxTransfer:p.minTransfer;if(end===transfer)return unchanged('domain-limit');
 const residual=s=>sum([s.transfer-transfer,-gain*s.rawDrivingPressure]),err=s=>gain*s.drivingErrorScale+64*EPS*(Math.abs(s.transfer-transfer)+Math.abs(gain*s.rawDrivingPressure))+2*EPS*Math.max(Math.abs(s.transfer),Math.abs(transfer))*(1+gain*(p.hL+p.hR+p.rt*(s.leftOsmolarity/s.leftVolume+s.rightOsmolarity/s.rightVolume)));
 const edge=evaluate(p,end),fedge=residual(edge);
 if(dir*fedge < -err(edge))return unchanged('domain-limit');
 let lo=Math.min(transfer,end),hi=Math.max(transfer,end);
 const accept=(s,i,f)=>{
  const dq=s.transfer-transfer;
  if(Math.abs(f)>1e-8*Math.max(Math.abs(dq),Math.abs(gain*s.rawDrivingPressure))||dq===0||s.leftVolume===a.leftVolume&&s.rightVolume===a.rightVolume)return unchanged('step-unresolved');
  if(sign(s)===-dir)return unchanged('step-unresolved');
  const freeEnergyChange=freeEnergyBetween(p,a,s);if(freeEnergyChange!==null&&freeEnergyChange>0)return unchanged('step-unresolved');
  return {status:'advanced',transfer:s.transfer,state:s,elapsed:dt,iterations:i,volumeChange:dq,residual:f,freeEnergyChange};
 };
 if(Math.abs(fedge)<=err(edge))return accept(edge,0,fedge);
 for(let i=1;i<=128;i++){const m=lo+(hi-lo)/2,s=evaluate(p,m),f=residual(s);
  if(Math.abs(f)<=err(s))return accept(s,i,f);
  if(m===lo||m===hi)return unchanged('step-unresolved');
  if(f<0)lo=m;else hi=m;
 }
 return unchanged('step-unresolved');
}
