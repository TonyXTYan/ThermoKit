// Virtual 3D hard-sphere preparation, not a many-body equilibrium sampler.
import {thermalWallUniforms} from './molecular-thermal-wall.js';
import {initializeHardSpheres,initializePartitionHardSpheres,initializeEffusionHardSpheres} from './molecular-hard-spheres.js';
import {sum,prod,mul,diff,esign,val} from './molecular-precise.js';
const check=(ok,m)=>{if(!ok)throw new RangeError(m)};
const dense=a=>Array.isArray(a)&&Array.from({length:a.length},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const integer=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
function close(a,b,margin){
 let z=[];for(let k=0;k<3;k++){const d=diff(a.x[k],b.x[k]);z=sum(z,mul(d,d))}
 const r=sum([a.r],[b.r,margin]);return esign(sum(z,mul(r,r).map(x=>-x)))<=0;
}
function moments(ps){
 const mass=val(ps.reduce((a,p)=>sum(a,[p.m]),[]));
 const momentum=[0,1,2].map(k=>val(ps.reduce((a,p)=>sum(a,prod(p.m,p.v[k])),[])));
 const energy=val(ps.reduce((a,p)=>p.v.reduce((q,x)=>sum(q,mul(prod(x,x),[p.m*.5])),a),[]));
 return {mass,momentum,centerVelocity:mass===0?[0,0,0]:ps.length===1?[...ps[0].v]:momentum.map(x=>x/mass),energy};
}
function maxwell(u,sigma){
 if(sigma===0)return [0,0,0];
 const a=sigma*Math.sqrt(-2*Math.log(u[0])),b=sigma*Math.sqrt(-2*Math.log(u[2])),t=2*Math.PI*u[1],w=2*Math.PI*u[3];
 return [a*Math.cos(t),a*Math.sin(t),b*Math.cos(w)];
}
export function prepareHardSphereGas3D({box,groups,seed=1,attemptsPerParticle=128,removeCOM=false,partition,aperture}={}){
 check(dense(box)&&box.length===3&&box.every(x=>bounded(x,.01,100))&&dense(groups)&&groups.length>=1&&groups.length<=256&&integer(seed,1,0xffffffff)&&integer(attemptsPerParticle,1,256)&&typeof removeCOM==='boolean','Invalid bounded 3D preparation');
 check(!(partition!==undefined&&aperture!==undefined),'Concurrent partition and aperture unsupported');
 const mode=partition!==undefined?'partition':aperture!==undefined?'effusion':'closed';
 const initialize=ps=>mode==='partition'?initializePartitionHardSpheres(box,ps,partition):mode==='effusion'?initializeEffusionHardSpheres(box,ps,aperture):initializeHardSpheres(box,ps);
 initialize([]); // actual parent mode/geometry admission, before any draw
 const margin=512*Number.EPSILON*Math.max(...box),ps=[],types=new Map(),volumes=new Map();
 for(const g of groups){
  check(g&&integer(g.count,0,128)&&integer(g.species,0,255)&&bounded(g.m,1e-4,1e4)&&bounded(g.r,1e-5,50)&&(g.kT===0||bounded(g.kT,1e-12,1e6))&&(mode==='partition'?[-1,1].includes(g.side):(g.side===undefined||g.side===0)),'Invalid species preparation');
  if(g.count===0)continue;
  const old=types.get(g.species);check(old===undefined||(old.m===g.m&&old.r===g.r),'Species mass/radius mismatch');types.set(g.species,{m:g.m,r:g.r});
  check(ps.length+g.count<=128,'Too many spheres');
  const side=mode==='partition'?g.side:0,lo=[side===1?partition.x:0,0,0],hi=[side===-1?partition.x:box[0],box[1],box[2]],width=hi.map((x,k)=>x-lo[k]);
  check(width.every(d=>d>2*(g.r+margin)),'No resolved accessible center interval');
  const sigma=Math.sqrt(g.kT)/Math.sqrt(g.m);check(sigma<=1000,'Unsupported Maxwell speed scale');
  const solid=g.count*(4*Math.PI/3)*g.r**3,used=(volumes.get(side)??0)+solid;volumes.set(side,used);
  check(used<=width.reduce((a,b)=>a*b,1)*(1+512*Number.EPSILON),'Sphere volume exceeds chamber capacity');
  for(let j=0;j<g.count;j++)ps.push({id:ps.length,species:g.species,m:g.m,r:g.r,side,lo,hi,sigma,x:null,v:null});
 }
 let rng=seed,drawBlocks=0,placementAttempts=0;const draws=()=>{const a=thermalWallUniforms(rng);rng=a.nextSeed;drawBlocks++;return a.uniforms};
 // Largest radius first, stable original ID tie-break, output original IDs.
 const placed=[];
 for(const p of [...ps].sort((a,b)=>b.r-a.r||a.id-b.id)){
  let found=false;
  for(let k=0;k<attemptsPerParticle;k++){
   const u=draws();placementAttempts++;
   p.x=p.lo.map((a,i)=>{const low=a+p.r+margin,high=p.hi[i]-p.r-margin;return low+(high-low)*u[i]});
   if(placed.every(q=>p.side!==q.side||!close(p,q,margin))){placed.push(p);found=true;break}
  }
  check(found,'Bounded placement attempts exhausted; no partial state');
 }
 for(const p of ps)p.v=maxwell(draws(),p.sigma);
 const before=moments(ps);
 const removed=removeCOM?before.centerVelocity:[0,0,0];
 if(removeCOM)for(const p of ps)p.v=p.v.map((x,i)=>x-removed[i]);
 const after=moments(ps);
 const state=initialize(ps.map(p=>({id:p.id,species:p.species,m:p.m,r:p.r,x:p.x,v:p.v,...(mode==='partition'?{side:p.side}:{})})));
 const driftEnergy=.5*before.mass*removed.reduce((a,b)=>a+b*b,0);
 return {state,mode,initialSeed:seed,nextSeed:rng,drawBlocks,placementAttempts,attemptsPerParticle,placementMargin:margin,removeCOM,removedCenterVelocity:removed,before,after,driftEnergy,rawCOMEnergyResidual:before.energy-after.energy-driftEnergy};
}
