// Virtual stationary reflecting thermal wall. No actual apparatus model.
import {sum,mul,diff,val} from './molecular-precise.js';
import {idealEffusionReference} from './molecular-collisions.js';
const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const dense=a=>Array.isArray(a)&&Array.from({length:a.length},(_,i)=>Object.hasOwn(a,i)).every(Boolean);
const vel=x=>Number.isFinite(x)&&Math.abs(x)<=1e4&&(x===0||Math.abs(x)>=1e-100);
const open=u=>Number.isFinite(u)&&u>0&&u<1,half=u=>Number.isFinite(u)&&u>=0&&u<1;
const validWall=w=>Number.isInteger(w)&&w>=0&&w<6;
export function validateThermalBath({m,kT,accommodation=1}={}){
 check(Number.isFinite(m)&&m>=1e-4&&m<=1e4&&Number.isFinite(kT)&&kT>=1e-180&&kT<=1e6&&Number.isFinite(accommodation)&&accommodation>=0&&accommodation<=1,'Invalid thermal wall bath');
 const sigma=Math.sqrt(kT)/Math.sqrt(m);check(sigma<=1e3,'Unsupported thermal speed scale');return sigma;
}
function nearestQuadrant(u){
 const q=Math.floor(4*u+.5),a=2*Math.PI*(u-q/4),c=Math.cos(a),s=Math.sin(a);
 return [[c,s],[-s,c],[-c,-s],[s,-c]][q%4];
}
export function thermalOutgoingVelocity({m,kT,wall,uniforms}={}){
 const sigma=validateThermalBath({m,kT});
 check(validWall(wall)&&dense(uniforms)&&uniforms.length===3&&open(uniforms[0])&&open(uniforms[1])&&half(uniforms[2]),'Invalid wall or supplied variates');
 const k=wall>>1,side=wall%2===0?1:-1,t=[0,1,2].filter(i=>i!==k),[c,s]=nearestQuadrant(uniforms[2]),v=[0,0,0];
 v[k]=side*sigma*Math.sqrt(-2*Math.log(uniforms[0]));const a=sigma*Math.sqrt(-2*Math.log(uniforms[1]));v[t[0]]=a*c;v[t[1]]=a*s;
 check(v.every(vel)&&side*v[k]>0&&(c===0||v[t[0]]!==0)&&(s===0||v[t[1]]!==0),'Unrepresentable outgoing thermal velocity');
 return v;
}
export function thermalWallLedger(m,incoming,outgoing,wall){
 check(Number.isFinite(m)&&m>=1e-4&&m<=1e4&&validWall(wall)&&dense(incoming)&&dense(outgoing)&&incoming.length===3&&outgoing.length===3&&incoming.every(vel)&&outgoing.every(vel),'Invalid wall ledger state');
 const k=wall>>1,side=wall%2===0?1:-1;check(side*incoming[k]<0&&side*outgoing[k]>0,'Expected incoming/outgoing half-spaces');
 let heat=[];const momentum=incoming.map((x,i)=>{const d=diff(outgoing[i],x);heat=sum(heat,mul(mul(d,sum([outgoing[i]],[x])),[m/2]));return val(mul(d,[m]))});
 return {heatIn:val(heat),momentum,normalImpulse:side*momentum[k]};
}
export function scatterThermalWall({m,kT,wall,incoming,accommodation=1,uniforms}={}){
 validateThermalBath({m,kT,accommodation});
 check(validWall(wall)&&dense(incoming)&&incoming.length===3&&incoming.every(vel)&&dense(uniforms)&&uniforms.length===4&&half(uniforms[0])&&open(uniforms[1])&&open(uniforms[2])&&half(uniforms[3]),'Invalid incoming state or supplied variates');
 const k=wall>>1,side=wall%2===0?1:-1;check(side*incoming[k]<0,'Incoming velocity must approach wall');
 const diffuse=uniforms[0]<accommodation;
 const outgoing=diffuse?thermalOutgoingVelocity({m,kT,wall,uniforms:uniforms.slice(1)}):incoming.map((x,i)=>i===k?-x:x);
 return {outgoing,diffuse,...thermalWallLedger(m,incoming,outgoing,wall)};
}
export function thermalWallUniforms(seed){
 check(Number.isInteger(seed)&&seed>=1&&seed<=0xffffffff,'Invalid thermal RNG seed');
 let rng=seed>>>0;const uniforms=[];for(let i=0;i<4;i++){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;uniforms.push(((rng>>>0)+.5)/4294967296)}return{uniforms,nextSeed:rng>>>0};
}
export function thermalWallReference(m,kT){
 const sigma=validateThermalBath({m,kT}),r=idealEffusionReference(1,kT,m,3);
 return {sigma,meanNormalSpeed:sigma*Math.sqrt(Math.PI/2),normalSecondMoment:2*sigma*sigma,tangentialSecondMoment:sigma*sigma,meanOutgoingEnergy:r.meanEscapedEnergy};
}
