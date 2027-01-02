import { circle, repeat, ink, soft, paper, wall, hot, label } from "./space.js";
import { innerRadius } from "./rim.js";

// The two sides of an engine keep their numbers, and which is hot can change.
const nouns = { gamma:"Reservoir", pancake:"Plate", syringes:"Syringe" };
export const sideName = (drive, number, swapped) => `${nouns[drive]} ${number} (${(number===1)===!swapped ? "hot" : "cold"})`;
// How deep the colour of some air is, by its temperature and whether it is the hot side.
export const depth = (T, isHot, [cool,warm], middle) => isHot ? Math.max(.16,Math.min(.72,.16+.55*(T-middle)/(warm-middle))) : Math.max(.16,Math.min(.72,.16+.55*(middle-T)/(middle-cool)));

// A flywheel in the plane y = 0 on a shaft at the origin, and rods that end on
// the crank at its hub. Both crank-driven Stirling engines are built on this.
const turn = 2*Math.PI;
export function runningGear(c, {flat,rim,throwRadius:r,spin,inertia,ground,hub,standY=-22,back=null}) {
  const {line,tube,ring,pin} = c, k = c.zoom();
  // Angles run clockwise from the right, as the wheel turns.
  const pinAt = (a,y) => [r*Math.cos(a),y,-r*Math.sin(a)];
  const at = (a,R) => [R*Math.cos(a),0,-R*Math.sin(a)];
  const rod = (a,b,tone) => line([a,b],paper,9*k)+line([a,b],ink,6.4*k)+line([a,b],tone,2.6*k);
  const inner = innerRadius(rim,inertia);
  const band = y => line([...circle([0,y,0],1,rim),...circle([0,y,0],1,inner)],ink,1.4,soft,'class="wheel-rim" fill-rule="evenodd"');
  // Seen edge on, the wheel is a solid strip. The index still passes along it.
  const strip = Math.abs(c.eye[1])<.05 ? tube([0,-9,0],[0,0,0],1,rim,rim,ink,soft,1)+(a => line([[...a.slice(0,1),-9,a[2]],a],hot,5*k))(at(spin,rim)) : "";
  const wheel = strip ? `<g class="flywheel">${strip}${tube([0,-2,0],[0,4,0],1,hub,hub,ink,wall,1)}</g>` : `<g class="flywheel">${flat ? "" : `<g class="rim-depth">${[-9,-6,-3].map(y => band(y).replace("wheel-rim","wheel-side")).join("")}</g>`}
    ${repeat(6,i => line([[0,0,0],at(spin+i*turn/6,inner+1)],ink,6*k)+line([[0,0,0],at(spin+i*turn/6,inner+1)],wall,3.6*k))}${band(0)}
    ${line([at(spin-.1,inner),at(spin-.1,rim),at(spin+.1,rim),at(spin+.1,inner)],"none",0,hot)}
    ${tube([0,-2,0],[0,4,0],1,hub,hub,ink,wall,1)}${ring([0,4,0],1,hub,ink,1.6,wall)}</g>`;
  const legs = [[-20,standY,ground],[0,standY,0],[20,standY,ground]];
  const stand = `<g class="common-shaft">${line(legs,ink,7*k)+line(legs,wall,4*k)}
    ${tube([0,standY-3,0],[0,standY+3,0],1,8,8,ink,wall,1)}${tube([0,standY-6,0],[0,0,0],1,4.5,4.5,ink,soft,1)}</g>`;
  // A second crank at the far end of the shaft, where a rod runs behind the stand.
  const disc = back===null ? "" : tube([0,back-3,0],[0,back,0],1,hub,hub,ink,wall,1);
  const [x,y] = c.pt([0,0,0]);
  // In Flat the wheel turns about a point on the page. Otherwise about the axis of the scene.
  const handle = flat ? `<circle class="wheel-handle" cx="${x}" cy="${y}" r="${rim*k}" opacity="0" pointer-events="all"/>
    <g class="wheel-plane" transform="translate(${x} ${y})"></g>`
    : line(circle([0,0,0],1,rim),ink,18,ink,'class="wheel-handle" opacity="0" pointer-events="all"');
  // A rod in the plane y, from its wrist to the crankpin at angle a.
  const link = (wrist,a,y,tone,from=4) => `<g class="crank-link">${rod(wrist,pinAt(a,y),tone)}
    ${tube(pinAt(a,from),pinAt(a,y),1,3.6,3.6,ink,tone,1)}${ring(pinAt(a,y),1,3.6,ink,1.3,tone)}${pin(wrist,3.4*k,tone)}</g>`;
  return {wheel,stand,handle,link,disc};
}

// A name beside the picture with a line to its part.
// The line starts beside the name, or under or over it where `from` says so.
export function callout(c,x,y,name,point,from) {
  const [u,v] = c.pt(point), side = x<255 ? 1 : -1, wide = name.length*8.6;
  const start = from ? [x+side*wide/2,from==="below" ? y+6 : y-17] : [x+side*(wide+9),y-5];
  return `<g class="note" pointer-events="none">${label(x,y,name,soft,17,side>0 ? "start" : "end")}
    <path d="M${start.join(" ")}L${u} ${v}" fill="none" stroke="${soft}" stroke-width="1.5" stroke-dasharray="3 4"/>${c.pin(point,3)}</g>`;
}
// The same drawing for the page, which has no camera in Flat.
export function stageOf(space,frame) {
  const {c,model,notes,labels,description,spots} = space(frame);
  frame.report?.(spots,c.pt);
  return `<g stroke-linecap="round" stroke-linejoin="round"><desc id="heat-description">${description}.</desc>${model}${notes}
    <g class="machine-labels">${labels.map(([value,tone],i) => label(i%2 ? 497 : 13,i<2 ? 22 : 304,value,tone,19,i%2 ? "end" : "start")).join("")}</g></g>`;
}

// A hand that flicks the wheel: an arrow along the rim, the way that it turns. It
// grows in the first third of its time and fades in the last. `part` goes from 0 to 1.
export function kickArrow(rim, at, part, backwards=false) {
  const grown = 1-(1-Math.min(1,part*3))**2, opacity = Math.min(1,(1-part)*2.5), from = -.92*Math.PI, to = from+.62*Math.PI*grown;
  const points = Array.from({length:19},(_,i) => { const along = from+(to-from)*i/18, a = backwards ? -Math.PI-along : along; return at([(rim+11)*Math.cos(a),0,-(rim+11)*Math.sin(a)]); });
  const [u,v] = points.at(-1), [x,y] = points.at(-3), long = Math.hypot(u-x,v-y) || 1, [p,q] = [(u-x)/long,(v-y)/long], size = 17;
  const head = [[u+p*size,v+q*size],[u-q*size*.72,v+p*size*.72],[u+q*size*.72,v-p*size*.72]].map(point => point.map(n => n.toFixed(1)).join(" ")).join("L");
  const line = points.map(point => point.map(n => n.toFixed(1)).join(" ")).join("L");
  return `<g class="kick" opacity="${opacity.toFixed(2)}" pointer-events="none"><path d="M${line}" fill="none" stroke="${paper}" stroke-width="15" stroke-linecap="round"/><path d="M${head}Z" fill="${hot}" stroke="${paper}" stroke-width="4" paint-order="stroke"/>
    <path d="M${line}" fill="none" stroke="${hot}" stroke-width="9" stroke-linecap="round"/></g>`;
}

// A pad that a hand presses on the rim, with the sparks of its rubbing.
// The colour of a pad: grey, then red, then white-hot.
export function padColour(T) {
  const stops = [[300,[138,134,128]],[600,[122,70,60]],[800,[205,58,32]],[920,[255,140,46]],[1000,[255,228,150]]], i = Math.max(1,stops.findIndex(([k]) => k>=T)), [[a,p],[b,q]] = T>=1000 ? [stops[4],stops[4]] : [stops[i-1],stops[i]], f = a===b ? 0 : Math.max(0,(T-a)/(b-a));
  return `rgb(${p.map((v,k) => Math.round(v+f*(q[k]-v))).join()})`;
}
// A cracked pad falls off in pieces, `seconds` after it broke.
export function padPieces(rim, at, seconds) {
  const fade = Math.max(0,Math.min(1,(2.6-seconds)/.8));
  return fade ? `<g class="pad-pieces" opacity="${fade.toFixed(2)}" pointer-events="none">${Array.from({length:9},(_,i) => {
    const a = 1.15+.7*i/8, [x,y] = at([(rim+8)*Math.cos(a),0,(rim+8)*Math.sin(a)]), side = (i-4)*16+9*Math.sin(i*7), u = x+side*seconds, v = Math.min(300,y-(50+12*(i%3))*seconds+190*seconds**2), s = 4+i%3;
    return `<path transform="translate(${u.toFixed(1)} ${v.toFixed(1)}) rotate(${Math.round(seconds*(160+50*i))})" d="M${-s} ${-s}L${s} ${-s/2}L${s/2} ${s}L${-s} ${s/2}Z" fill="${padColour(1000-180*seconds)}" stroke="${ink}" stroke-width="1"/>`; }).join("")}</g>` : "";
}
export function brakePad(rim, at, angle, turning, T=300) {
  const arc = (R,from,to) => Array.from({length:9},(_,i) => { const a = from+(to-from)*i/8; return at([R*Math.cos(a),0,R*Math.sin(a)]).map(n => n.toFixed(1)).join(" "); });
  const from = 1.15, to = 1.85, mid = (from+to)/2, [x,y] = at([(rim+30)*Math.cos(mid),0,(rim+30)*Math.sin(mid)]), [u,v] = at([(rim+13)*Math.cos(mid),0,(rim+13)*Math.sin(mid)]);
  const sparks = turning ? [0,1,2,3,4].map(i => { const a = from-.08-.11*((i*.37+angle*1.7)%1), R = rim+3+9*((i*.61+angle*2.3)%1), [p,q] = at([R*Math.cos(a),0,R*Math.sin(a)]); return `<circle cx="${p.toFixed(1)}" cy="${q.toFixed(1)}" r="1.8" fill="${hot}"/>`; }).join("") : "";
  return `<g class="brake-pad" pointer-events="none"><path d="M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
    <path d="M${[...arc(rim+2,from,to),...arc(rim+13,from,to).reverse()].join("L")}Z" fill="${padColour(T)}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>${sparks}</g>`;
}

// What a hand does, in numbers, where no other label is: a name and some values.
export function handNote(name, values, opacity=1) {
  const x = 497, y = 284-19*values.length;
  return `<g class="hand-note" opacity="${opacity.toFixed(2)}" pointer-events="none" text-anchor="end" fill="${hot}" stroke="${paper}" stroke-width="5" stroke-linejoin="round" paint-order="stroke" style="font-variant-numeric:tabular-nums">
    <text x="${x}" y="${y}" font-size="15">${name}</text>${values.map((value,i) => `<text x="${x}" y="${y+19*(i+1)}" font-size="17" font-weight="600">${value}</text>`).join("")}</g>`;
}
