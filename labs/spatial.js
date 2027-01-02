import { scene, sideOn, circle, ink, soft, paper, wall, hot, cold, label, repeat } from "./space.js";
import { stirlingSpace, pistonSpace } from "./space-engines.js";
import { rocketSpace } from "./rocket-space.js";
import { raceSpace } from "./race-space.js";
import { steamSpace, coldSpace } from "./plant-space.js";
import { vortexSpace } from "./vortex-space.js";
import { particleCount, position } from "./particles.js";
import { ramjetSpace, burnerSpace, turbineSpace } from "./jet-space.js";
import { heightFor, isoHeight, dial, scale, ownDial, ownPort, gasHeat } from "./chamber.js";
import { energyBands } from "./energy-bands.js";
import { contactSpace } from "./contact.js";
import { units } from "./units.js";


function gasSpace(f,movable) {
  const {gas:g,capacity,path,leg,kind}=f, planar=g.dim===2;
  const c=scene(f.camera,[0,0,-124],530);
  const {line,tube,pt}=c;
  const rim=z=>planar?[[-72,0,z],[72,0,z]]:circle([0,0,z],2,72);
  const h=volume=>-isoHeight(heightFor(volume,capacity));
  const top=h(g.V), floor=h(0), locked=kind==="isochoric" && !movable;
  c.fit([...rim(floor),...rim(-60),[-24,0,0],[24,0,0]],206,250,246,146);
  const box=planar?line([[-72,0,-60],...rim(floor),[72,0,-60]],soft,2,"var(--well)",'fill-opacity=".8"'):
    tube([0,0,floor],[0,0,-60],2,72,72,soft,"var(--well)",.72);
  const lid=planar?line(rim(top),ink,6):tube([0,0,top],[0,0,top+8],2,71,71,ink,wall,.36);
  const [u,v]=pt([0,0,top+44]);
  const handle=`<g id="piston" data-shape="${planar?"plane":"disc"}"><g class="piston-face" fill="${ink}">${lid}</g>
    <g class="handle${locked?" locked":""}">
    ${line([[0,0,top],[0,0,top+63]],locked?soft:ink,5)}
    ${line([[-24,0,top+63],[24,0,top+63]],locked?soft:ink,5)}
    ${movable||locked?c.pin([0,0,top+44],16,paper)+(locked?
      `<path transform="translate(${u} ${v})" d="M-4 0v-5a4 4 0 1 1 8 0V0M-7 -1H7V9H-7Z" fill="${soft}" stroke="${soft}" stroke-width="2"/>`:
      label(u,v+6,"↕",ink,21)):""}
    ${movable&&!locked?`<rect x="${u-48}" y="${v-32}" width="96" height="64" fill="transparent"/>`:""}
    </g></g>`;
  const q=(path.states[leg+1] ?? g).Q-path.states[leg].Q;
  const complete=f.t===path.kinds.length && path.kinds.length>1;
  const mode=complete?"complete":kind==="adiabatic"?"insulated":q>0?"in":q<0?"out":"none";
  const radius=Math.min(2.9,Math.max(.65,c.zoom()*(top-floor)/3));
  const particles=`<g id="particles" fill="var(--particle)">${repeat(particleCount(g.n),()=>`<circle r="${radius}"/>`)}</g>`;
  const {unit,pUnit}=units(g.dim);
  const name={in:"Heat in",out:"Heat out",none:"No heat",complete:"Net heat",insulated:"Insulated"}[mode];
  const heat=(complete?g.Q:g.Q-path.states[leg].Q).toFixed(1);
  // The dial and scale stay upright, including when the cylinder is
  // viewed end-on. Connect the scale to the projected rim.
  const read=y=>244-(265-y);
  const edge=rim(top).map(pt).reduce((a,b)=>a[0]>b[0]?a:b);
  const mark=read(heightFor(g.V,capacity));
  const arrow=(dir,x)=>`<path class="flow-${dir}" d="M${x} 298v-18m-6 6l6 -6 6 6M${x+25} 298v-18m-6 6l6 -6 6 6" fill="none" stroke="${dir==="in"?hot:cold}" stroke-width="3" ${dir==="out"?'transform="translate(0 578) scale(1 -1)"':""}/>`;
  const tone=mode==="in"?hot:mode==="out"?cold:ink;
  c.volumeY=value=>pt([0,0,h(value)+44])[1];
  c.particle=(i,distance,traversals)=>{
    const {x,y,z}=position(i,g.dim,distance,traversals);
    const point=pt([.7*x,.7*z,floor+(top-floor)*y]);
    return {transform:"translate("+point.join(" ")+")",opacity:.85};
  };
  const shelf=`<path d="M${edge.join(" ")}L358 ${mark}" fill="none" stroke="${hot}" stroke-width="1.5" stroke-dasharray="3 4"/>
    ${scale(capacity,g.V,mark,unit,read,358)}`;
  if (f.both) {
    const gauges=!f.labels || f.labels.includes("gauges");
    return {c,labels:[],own:true,model:`${gauges ? dial(g.P,pUnit,ownPort(pt([0,0,floor])[0]),ownDial) : ""}
      <g class="gas-space" fill="var(--well)">${box}</g>${particles}${handle}
      ${gauges ? shelf+gasHeat(g.T) : ""}${energyBands(f,{lid:pt([0,0,top+8]),reach:66,labels:f.labels})}`};
  }
  const model=`<g data-heat="${mode}">
    ${dial(g.P,pUnit,"M126 158H"+pt([0,0,floor])[0])}
    <g class="gas-space" fill="var(--well)">${box}</g>${particles}${handle}
    ${shelf}
    <g text-anchor="middle" font-size="19" fill="${tone}">
      ${label(78,33,g.T.toFixed(1)+" K")}
      <text class="direction" x="78" y="63">${name}</text>
      <text class="reference" x="78" y="63">${path.kinds.length===1?"Net heat":"Leg "+(leg+1)+" heat"}</text>
      ${label(78,87,heat+" J",tone)}
    </g>
    ${complete || mode==="insulated" ? "" : arrow("in",234)+arrow("out",234)}
  </g>`;
  return {c,model,labels:[],description:(locked?"Piston locked. ":"")+name+" · "+heat+" J"};
}

// The machines with solid parts. Their Flat view is the same drawing from the side.
const solids = { engines:f=>pistonSpace(f,false), "four-stroke":f=>pistonSpace(f,true),
  ramjet:ramjetSpace, combustion:burnerSpace, brayton:turbineSpace, rankine:steamSpace, refrigeration:coldSpace,
  vortex:vortexSpace, "staged-combustion":rocketSpace, race:raceSpace };
export const isSolid = name => Object.hasOwn(solids,name);
export function spatial(demo,frame,movable=false) {
  const render={ temperature:contactSpace, stirling:stirlingSpace, ...solids }[demo.name] ?? gasSpace;
  const {c,model,labels,description,spots,notes:extra="",own}=render(frame,movable);
  frame.report?.(spots,c.pt);
  const notes=labels.map(([value,tone],i)=>label(i%2?497:13,i<2?22:304,value,tone,19,i%2?"end":"start")).join("");
  return {c,svg:`<g class="orbit-model" stroke-linecap="round" stroke-linejoin="round">
    ${own ? "" : `<desc id="heat-description">${demo.title.replaceAll("&","&amp;")}. ${frame.t<4 && demo.phases?.[frame.leg] ? demo.phases[frame.leg]+". " : ""}${description??labels.map(v=>v[0]).join(". ")}</desc>`}
    ${model}${extra}${notes}</g>`};
}
// The same from the side, as the picture of a lab without a camera.
export const sideView = demo => (frame, movable=false) => spatial(demo,{...frame,camera:frame.camera ?? sideOn},movable).svg;
