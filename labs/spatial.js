import { scene, circle, ink, soft, paper, wall, hot, cold, label, repeat } from "./space.js";
import { stirlingSpace, pistonSpace } from "./space-engines.js";
import { plantSpace, rocketSpace, ductSpace, vortexSpace } from "./space-flow.js";
import { particleCount, position } from "./particles.js";
import { heightFor, isoHeight } from "./chamber.js";
import { units } from "./units.js";
import { pressureText } from "./chart.js";

function gasSpace(f,movable) {
  const {gas:g,capacity,path,leg,kind}=f, planar=g.dim===2;
  const c=scene(f.camera,[0,0,-124],530);
  const {line,ring,tube,pt}=c;
  const rim=z=>planar?[[-72,0,z],[72,0,z]]:circle([0,0,z],2,72);
  const h=volume=>-isoHeight(heightFor(volume,capacity));
  const top=h(g.V), floor=h(0), locked=kind==="isochoric";
  c.fit([...rim(floor),...rim(-60),[-24,0,0],[24,0,0]],445,220);
  const box=planar?line([[-72,0,-60],...rim(floor),[72,0,-60]],soft,2,wall,'fill-opacity=".22"'):
    tube([0,0,floor],[0,0,-60],2,72,72,soft,wall,.18);
  const lid=planar?line(rim(top),ink,6):tube([0,0,top],[0,0,top+8],2,71,71,ink,wall,.36);
  const [u,v]=pt([0,0,top+44]);
  const handle=`<g id="piston"><g class="piston-face">${lid}</g>
    <g class="handle${locked?" locked":""}">
    ${line([[0,0,top],[0,0,top+63]],locked?soft:ink,5)}
    ${line([[-24,0,top+63],[24,0,top+63]],locked?soft:ink,5)}
    ${movable||locked?c.pin([0,0,top+44],16,wall)+label(u,v+6,locked?"×":"↕",locked?soft:ink,21):""}
    ${movable&&!locked?`<rect x="${u-48}" y="${v-32}" width="96" height="64" fill="transparent"/>`:""}
    </g></g>`;
  const q=path.states[leg+1].Q-path.states[leg].Q;
  const complete=f.t===path.kinds.length && path.kinds.length>1;
  const mode=complete?"complete":kind==="adiabatic"?"insulated":q>0?"in":q<0?"out":"none";
  const particles=`<g id="particles" fill="var(--particle)">${repeat(particleCount(g.n),()=>'<circle r="2.8"/>')}</g>`;
  const {unit,pUnit}=units(g.dim);
  const name={in:"Heat in",out:"Heat out",none:"No heat",complete:"Net heat",insulated:"Insulated"}[mode];
  const heat=(complete?g.Q:g.Q-path.states[leg].Q).toFixed(1);
  const model=`<g data-heat="${mode}">${box}${particles}${handle}</g>`;
  c.volumeY=value=>pt([0,0,h(value)+44])[1];
  c.particle=(i,distance,traversals)=>{
    const {x,y,z}=position(i,g.dim,distance,traversals);
    const point=pt([.7*x,.7*z,floor+(top-floor)*y]);
    return {transform:"translate("+point.join(" ")+")",opacity:.85};
  };
  return {c,model,labels:[[g.T.toFixed(1)+" K"],[pressureText(g.P)+" "+pUnit],
    [name+" · "+heat+" J",mode==="in"?hot:mode==="out"?cold:ink],[g.V.toFixed(1)+" "+unit]]};
}

export function spatial(demo,frame,movable=false) {
  const render={
    stirling:stirlingSpace, engines:f=>pistonSpace(f,false), "four-stroke":f=>pistonSpace(f,true),
    ramjet:f=>ductSpace(f,false),combustion:f=>ductSpace(f,true),
    brayton:plantSpace, rankine:plantSpace, refrigeration:plantSpace,
    vortex:vortexSpace, "staged-combustion":rocketSpace,
  }[demo.name] ?? gasSpace;
  const {c,model,labels}=render(frame,movable);
  const notes=labels.map(([value,tone],i)=>label(i%2?497:13,i<2?22:304,value,tone,19,i%2?"end":"start")).join("");
  return {c,svg:`<g class="orbit-model" stroke-linecap="round" stroke-linejoin="round">
    <desc id="heat-description">${demo.title.replaceAll("&","&amp;")}. ${labels.map(v=>v[0]).join(". ")}</desc>
    ${model}${notes}</g>`};
}
