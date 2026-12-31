import {periodicAcousticThermodynamics as grouped} from '../js/periodic-acoustic-phonons.js';
import {einsteinCanonical as oscillator} from '../js/canonical-thermodynamics.js';
import assert from 'node:assert/strict';
const n=64,kT=.2;
function direct(){
 const a=Array.from({length:n},(_,j)=>Math.sin(Math.PI*j/n)**2);let s=0,c=0;
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){
  if(i+j+k===0)continue;
  const v=oscillator({spacing:2*Math.sqrt(a[i]+a[j]+a[k]),kT,modes:1}).total.heatCapacity,t=s+v;c+=Math.abs(s)>=Math.abs(v)?s-t+v:v-t+s;s=t;
 }
 return s+c;
}
grouped({sitesPerAxis:n,kT});direct();
let times=[],raw=[],relative=[];
for(let i=0;i<3;i++){let t=performance.now(),z=grouped({sitesPerAxis:n,kT});times.push(performance.now()-t);t=performance.now();const r=direct();raw.push(performance.now()-t);relative.push(Math.abs((z.heatCapacity-r)/r));assert.ok(relative.at(-1)<1e-12)}
console.log(JSON.stringify({node:process.version,arch:process.arch,groups:grouped({sitesPerAxis:n,kT}).groups.length,modes:n**3-1,groupedMs:times,directMs:raw,relative}));
