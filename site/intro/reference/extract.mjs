import fs from 'node:fs'
const lab=fs.readFileSync("lab.html","utf8")
const mod=i=>lab.split('const module'+i+' = (() => {')[1].split('\n})();')[0]
const part=(x,y)=>lab.slice(lab.indexOf(x),lab.indexOf(y,lab.indexOf(x)))
fs.writeFileSync('intro/backend.js',`// Private ThermoKit a075e1b2, extracted from bundled lab.
globalThis.TK={...(()=>{${mod(3)}})(),...(()=>{${mod(14)}})(),...(()=>{
${mod(51).split('return {linkage, gammaStirling}')[0]}
const module11=(()=>{${mod(11)}})();
const {scene,circle,samples,repeat,ink,soft,paper,wall,hot,cold,label}=module11;
const fmt=x=>+x.toFixed(3),clamp=x=>Math.min(1,Math.max(0,x));
${part('function innerRadius(radius','// Both crank-driven')}
${part('function reservoirTint','return {chargeTint, heatWidth')}
${part('function callout(c,x,title,point)','function ideal(f)')
  .replace('function crank(theta,x,y,tone) {','function crank(theta,x,y,tone) {\n    if(f.drawCrank)return f.drawCrank(c,theta,x,y,tone);')
  .replace('tube([0,rear+9,0],[0,front-9,0],1,6,6,ink,soft,1)', 'tube([0,f.drawCrank?rear:rear+9,0],[0,f.drawCrank?front:front-9,0],1,6,6,ink,soft,1)')
  .replace('return {c,model:', 'return {c,power,shells:[bore(left,right,front,displacerBore,soft,wall,.2),bore(head,-104,rear,powerBore,soft,wall,.22)],model:')}
return {gamma,gammaStirling,linkage}})()};`)
