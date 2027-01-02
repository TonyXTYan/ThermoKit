import { scene, rpmText, circle, isoPitch, repeat, ink, soft, paper, wall, hot, cold } from "./space.js";
import { syringes } from "../js/syringes.js";
import { runningGear, callout, stageOf, sideName } from "./running-gear.js";
import { matrixCell } from "./piston-response.js";
import { shards } from "./shards.js";
import { lit } from "./bulb.js";

// Two syringes lie side by side on a board, one on each side of the wheel.
// From the side one would hide the other, so Flat looks straight down at the
// board. All views come from this one drawing. The shaft is at the origin.
const { radius:r, rod, bore, plunger, gap, barrel:length, tip } = syringes;
const front = 24, behind = -30, standY = -15, back = -21, rim = 62, ground = -74;
const closed = -rod-r-plunger-gap, open = closed+length; // the two ends of a barrel
const bend = closed-tip-16, middle = (front+behind)/2, lamp = closed+12;
const board = [[bend-14,54],[74,54],[74,-58],[bend-14,-58]];
const bounds = [...board.map(([x,y]) => [x,y,ground]),...circle([0,0,0],1,rim),[lamp,front,ground]];
const share = (x,[lo,hi]) => Math.max(.2,Math.min(.85,.2+.45*(x-lo)/(hi-lo)));
const dish = [closed+30,18]; // clear of the posts

const bulbAt = [58,42,ground];
export function syringeSpace(f) {
  const {path,gas:g} = f, flat = !f.camera;
  const c = scene(f.camera ?? {yaw:0,pitch:90-isoPitch,perspective:false},[-90,0,-20],700,flat ? 0 : -24);
  c.fit(bounds,476,228,255,159);
  const {line,tube,barrel,pin} = c, k = c.zoom();
  // The syringe in front and the one behind, whichever is hot. See `swapped` in js/syringes.js.
  const { swapped } = path, spin = (swapped ? -1 : 1)*g.angle, names = swapped ? ["cold","hot"] : ["hot","cold"], tones = { hot, cold };
  const half = path.lead*Math.PI/360;
  const {wheel,stand,link,disc,handle} = runningGear(c,{flat:false,rim,throwRadius:r,spin,inertia:path.inertia*1e4/60,ground,hub:27,standY,back});
  const bar = (pts,width=7) => line(pts,ink,width*k)+line(pts,wall,(width-3)*k);

  // One syringe: the glass barrel with its flange, the plunger and its rod.
  function syringe(y,travel,angle,tone,alpha,from,broken=false) {
    const wrist = -rod-r+2*r*travel, face = wrist-plunger;
    const part = (a,b,R,edge,fill,opacity,near) => barrel([a,y,0],[b,y,0],R,edge,fill,opacity,near);
    const cradle = x => bar([[x,y,ground],[x,y,-bore]],9);
    const piston = (a,b) => part(a,b,bore-2,ink,wall,1,wall)+part(a,b,bore-2,ink,soft,.35,"none");
    // The piston hides the far rims of the air and the glass, unless the far end is the closed one.
    const rims = c.eye[0]>0 ? undefined : "none";
    // From the nozzle to the thumb plate. Whatever is nearer the camera is drawn later,
    // and the glass over what is in it.
    const nozzle = `<g class="nozzle">${part(closed-tip,closed,4,soft,wall,1)}${part(closed-tip,closed,4,tone,tone,alpha)}</g>`;
    const air = broken ? "" : part(closed,face,bore-1,tone,tone,alpha,rims), inside = piston(face,open), outside = piston(open,wrist-3);
    const glass = broken ? "" : `<g class="glass">${part(closed,open,bore,soft,wall,.16,rims)}</g>`;
    const flange = broken ? "" : `<g class="flange">${part(open-3,open,bore+6,ink,wall,1,wall)}</g>`;
    const plate = `<g class="thumb-plate">${part(wrist-4,wrist,bore+2,ink,wall,1,wall)}</g>`;
    const body = `<g class="syringe">${cradle(closed+56)}${cradle(open-8)}
      ${(c.eye[0]>0 ? [nozzle,air,inside,glass,flange,outside,plate] : [plate,outside,flange,inside,air,glass,nozzle]).join("")}
      ${broken ? "" : repeat(6,i => line([[closed+12+i*12,y,bore],[closed+12+i*12,y+(i%2 ? 3.5 : 6),bore-1]],soft,1.4))}
      </g>`;
    return {body, link:link([wrist,y,0],Math.PI+angle,y,tone,from)};
  }
  const alpha = { hot:share(path.hot,[400,700]), cold:share(625-path.cold,[275,350]) }, travel = { hot:g.displacer, cold:g.power }, kelvin = { hot:path.hot, cold:path.cold };
  const [hotOne,coldOne] = [[front,spin+half,4],[behind,spin-half,back]].map(([y,angle,from],i) => syringe(y,travel[names[i]],angle,tones[names[i]],alpha[names[i]],from,f.broken?.[names[i]]!==undefined));

  // The tube runs from tip to tip, with the steel wool in its middle.
  const way = [[closed-tip+3,front,0],[bend,front,0],[bend,behind,0],[closed-tip+3,behind,0]];
  const toHot = g.flow>0!==!!swapped, [a,b] = [middle-13,middle+13];
  const arm = (y,sign) => [[bend,y-sign*9,0],[bend,y+sign*3,0]];
  const ends = sign => sign>0 ? arm : (y,s) => arm(y,s).reverse();
  const arrows = [(b+front)/2+1,(a+behind)/2-1].map(y => c.arrow(...ends(toHot ? 1 : -1)(y,1),ink,6)).join("");
  const wool = `<g class="regenerator">${tube([bend,a,0],[bend,b,0],1,8,8,ink,wall,1)}${repeat(6,i => {
    const {active,full} = matrixCell(path,g,6,i), y = swapped ? a+3+i*4 : b-3-i*4, pts = [[bend-6,y,5],[bend+6,y,5]];
    return line(pts,soft,2.6*k,"none",`opacity="${active}"`)+line(pts,hot,2.6*k,"none",`opacity="${full}"`);
  })}</g>`;
  const hose = `<g class="transfer-duct">${line(way,ink,9*k)}${line(way,wall,6*k)}
    ${line(way,ink,1.8,"none",`opacity=".7" stroke-dasharray="2 7" stroke-dashoffset="${((swapped ? 1 : -1)*Math.round(g.hotMass*240))}"`)}${wool}${arrows}</g>`;

  const lampAt = (y,T) => { const size = Math.max(.5,Math.min(2,.75+.6*(T-400)/300)); return `<g class="spirit-lamp">${tube([lamp,y,ground],[lamp,y,ground+17],2,18,13,ink,wall,1)}
    ${line([[lamp,y,ground+17],[lamp,y,ground+23]],ink,4*k)}
    <g class="flame">${line([[-7,0],[-4,11],[0,24],[5,10],[7,0],[-7,0]].map(([x,z]) => [lamp+x,y,ground+23+z*size]),hot,2,hot)}</g></g>`; };
  // A flame under a syringe that is warmer than the room, and a dish under one that is not:
  // cool water, or ice where it is colder still.
  function source(y,T) {
    if (T>330) return lampAt(y,T);
    const ice = T<285, x = dish[0], R = dish[1], top = ground+11;
    return `<g class="cooling">${tube([x,y,ground],[x,y,top],2,R,R,ink,cold,ice ? .2 : .34)}
      ${ice ? [[-9,-4],[1,5],[8,-6],[-2,-9],[-8,6]].map(([u,v]) => line([[x+u-4,y+v-3,top],[x+u+4,y+v-3,top],[x+u+4,y+v-3,top+7],[x+u-4,y+v-3,top+7],[x+u-4,y+v-3,top]],ink,1.3,"#dff1fb")).join("")
        : [-5,3].map(v => line([[x-10,y+v,top],[x-4,y+v+2,top],[x+3,y+v-1,top],[x+10,y+v+1,top]],ink,1.3)).join("")}</g>`;
  }
  const sources = names.map((name,i) => source(i ? behind : front,kelvin[name]));
  const edge = board.map(([x,y]) => [x,y,ground]), under = board.map(([x,y]) => [x,y,ground-7]);
  const plank = (pts,fill) => line([...pts,pts[0]],soft,1.6,fill);
  const sides = flat ? "" : edge.map((p,i) => plank([p,edge[(i+1)%4],under[(i+1)%4],under[i]],wall)).join("");
  const base = `<g class="board">${sides}${plank(edge,paper)}<path d="M${edge.map(p => c.pt(p).join(" ")).join("L")}Z" fill="${soft}" opacity=".13"/></g>`;
  const model = `<g class="gamma-engine syringe-engine">${base}${c.order([[[0,behind,0],coldOne.link],[[0,back,0],disc],[[0,standY,0],stand],[[0,0,0],wheel],...lit(c,f,bulbAt,[20,standY,ground]),
    [[0,front,0],hotOne.link],[[open,behind,0],sources[1]+coldOne.body],[[open,front,0],sources[0]+hotOne.body],[[bend,middle,0],hose]])}${flat ? "" : handle}${Object.entries(f.broken ?? {}).map(([side,seconds]) => { const y = side===names[0] ? front : behind; return shards(c,seconds,side,{ a:[closed,y,0], b:[open,y,0], radius:bore, ground }); }).join("")}</g>`;
  const rpm = rpmText(g.rpm,3);
  const notes = callout(c,13,flat ? 66 : 122,"Steel wool",[bend,flat ? b-26 : middle,flat ? 0 : 8],"below")+
    (flat && kelvin[names[0]]>330 ? callout(c,13,268,"Flame",[lamp-12,front+13,0],"above") : "");
  const face = travel => -rod-r+2*r*travel-plunger;
  const place = name => { const first = name===names[0]; return [(closed+face(travel[name]))/2,first ? front : behind,0]; }, depthOf = name => name===names[0] ? front : behind;
  const flames = names.map((name,i) => kelvin[name]>330 ? [lamp,i ? behind : front,ground+32] : null).filter(Boolean);
  const spots = { flames, hot:place("hot"), cold:place("cold"), regenerator:[bend,middle,0],
    source:[lamp,depthOf("hot"),ground+34], sink:[closed+40,depthOf("cold"),0], work:[0,4,0], bulb:[bulbAt,10*k,c], rim, backwards:!!swapped,
    torch:[closed+34,depthOf("hot"),flat ? 0 : -bore], ice:[closed+44,depthOf("cold"),bore] };
  const title = name => [sideName("syringes",name===names[0] ? 1 : 2,swapped)+" · "+kelvin[name]+" K",tones[name]];
  return { c, model, notes, spots, labels:[title(names[1]),["Flywheel · "+rpm,ink],title(names[0]),["Hot piston lead · "+path.lead+"°",ink]],
    description:`Stirling engine made of two glass syringes. ${sideName("syringes",1,swapped)} ${kelvin[names[0]]} K, ${sideName("syringes",2,swapped)} ${kelvin[names[1]]} K. The hot piston leads by ${path.lead}°. Flywheel at ${rpm.trim()}` };
}
export const syringeStage = frame => stageOf(syringeSpace,{...frame,camera:undefined});
