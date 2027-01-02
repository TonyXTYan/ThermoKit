import { scene, rpmText, circle, isoPitch, repeat, ink, soft, paper, wall, hot, cold } from "./space.js";
import { syringes, syringeLimits } from "../js/syringes.js";
import { runningGear, callout, stageOf } from "./running-gear.js";
import { matrixCell } from "./piston-response.js";
import { shards } from "./shards.js";

// Two syringes lie side by side on a board, one on each side of the wheel.
// From the side one would hide the other, so Flat looks straight down at the
// board. All views come from this one drawing. The shaft is at the origin.
const { radius:r, rod, bore, plunger, gap, barrel:length, tip } = syringes;
const front = 24, behind = -30, standY = -15, back = -21, rim = 62, ground = -74;
const closed = -rod-r-plunger-gap, open = closed+length; // the two ends of a barrel
const bend = closed-tip-16, middle = (front+behind)/2, lamp = closed+12;
const board = [[bend-14,54],[74,54],[74,-58],[bend-14,-58]];
const bounds = [...board.map(([x,y]) => [x,y,ground]),...circle([0,0,0],1,rim),[lamp,front,ground]];
const share = (x,[lo,hi]) => Math.min(.85,.2+.45*(x-lo)/(hi-lo));

export function syringeSpace(f) {
  const {path,gas:g} = f, flat = !f.camera;
  const c = scene(f.camera ?? {yaw:0,pitch:90-isoPitch,perspective:false},[-90,0,-20],700,flat ? 0 : -24);
  c.fit(bounds,476,228,255,159);
  const {line,tube,barrel,pin} = c, k = c.zoom();
  const spin = g.angle, half = path.lead*Math.PI/360;
  const {wheel,stand,link,disc,handle} = runningGear(c,{flat:false,rim,throwRadius:r,spin,inertia:path.inertia*1e4/60,ground,hub:27,standY,back});
  const bar = (pts,width=7) => line(pts,ink,width*k)+line(pts,wall,(width-3)*k);

  // One syringe: the glass barrel with its flange, the plunger and its rod.
  function syringe(y,travel,angle,tone,alpha,from,broken=false) {
    const wrist = -rod-r+2*r*travel, face = wrist-plunger;
    const part = (a,b,R,edge,fill,opacity,near) => barrel([a,y,0],[b,y,0],R,edge,fill,opacity,near);
    const cradle = x => bar([[x,y,ground],[x,y,-bore]],9);
    const body = `<g class="syringe">${cradle(closed+56)}${cradle(open-8)}
      ${part(closed-tip,closed,4,soft,wall,1)}${part(closed-tip,closed,4,tone,tone,alpha)}
      ${broken ? "" : part(closed,face,bore-1,tone,tone,alpha)}
      ${part(face,wrist-3,bore-2,ink,wall,1,wall)}${part(face,wrist-3,bore-2,ink,soft,.35)}
      ${broken ? "" : part(closed,open,bore,soft,wall,.16)+part(open-3,open,bore+6,ink,wall,.9,wall)}
      ${part(wrist-4,wrist,bore+2,ink,wall,1,wall)}
      ${broken ? "" : repeat(6,i => line([[closed+12+i*12,y,bore],[closed+12+i*12,y+(i%2 ? 3.5 : 6),bore-1]],soft,1.4))}
      </g>`;
    return {body, link:link([wrist,y,0],Math.PI+angle,y,tone,from)};
  }
  const warm = share(path.hot,syringeLimits.hot), cool = share(625-path.cold,syringeLimits.cold);
  const hotOne = syringe(front,g.displacer,spin+half,hot,warm,4,f.broken?.hot!==undefined), coldOne = syringe(behind,g.power,spin-half,cold,cool,back,f.broken?.cold!==undefined);

  // The tube runs from tip to tip, with the steel wool in its middle.
  const way = [[closed-tip+3,front,0],[bend,front,0],[bend,behind,0],[closed-tip+3,behind,0]];
  const toHot = g.flow>0, [a,b] = [middle-13,middle+13];
  const arm = (y,sign) => [[bend,y-sign*9,0],[bend,y+sign*3,0]];
  const ends = sign => sign>0 ? arm : (y,s) => arm(y,s).reverse();
  const arrows = [(b+front)/2+1,(a+behind)/2-1].map(y => c.arrow(...ends(toHot ? 1 : -1)(y,1),ink,6)).join("");
  const wool = `<g class="regenerator">${tube([bend,a,0],[bend,b,0],1,8,8,ink,wall,1)}${repeat(6,i => {
    const {active,full} = matrixCell(path,g,6,i), y = b-3-i*4, pts = [[bend-6,y,5],[bend+6,y,5]];
    return line(pts,soft,2.6*k,"none",`opacity="${active}"`)+line(pts,hot,2.6*k,"none",`opacity="${full}"`);
  })}</g>`;
  const hose = `<g class="transfer-duct">${line(way,ink,9*k)}${line(way,wall,6*k)}
    ${line(way,ink,1.8,"none",`opacity=".7" stroke-dasharray="2 7" stroke-dashoffset="${(-Math.round(g.hotMass*240))}"`)}${wool}${arrows}</g>`;

  const size = Math.min(1.9,.75+.6*(path.hot-syringeLimits.hot[0])/300);
  const burner = `<g class="spirit-lamp">${tube([lamp,front,ground],[lamp,front,ground+17],2,18,13,ink,wall,1)}
    ${line([[lamp,front,ground+17],[lamp,front,ground+23]],ink,4*k)}
    <g class="flame">${line([[-7,0],[-4,11],[0,24],[5,10],[7,0],[-7,0]].map(([x,z]) => [lamp+x,front,ground+23+z*size]),hot,2,hot)}</g></g>`;
  const edge = board.map(([x,y]) => [x,y,ground]), under = board.map(([x,y]) => [x,y,ground-7]);
  const plank = (pts,fill) => line([...pts,pts[0]],soft,1.6,fill);
  const sides = flat ? "" : edge.map((p,i) => plank([p,edge[(i+1)%4],under[(i+1)%4],under[i]],wall)).join("");
  const base = `<g class="board">${sides}${plank(edge,paper)}<path d="M${edge.map(p => c.pt(p).join(" ")).join("L")}Z" fill="${soft}" opacity=".13"/></g>`;
  const model = `<g class="gamma-engine syringe-engine">${base}${c.order([[[0,behind,0],coldOne.link],[[0,back,0],disc],[[0,standY,0],stand],[[0,0,0],wheel],
    [[0,front,0],hotOne.link],[[open,behind,0],coldOne.body],[[open,front,0],burner+hotOne.body],[[bend,middle,0],hose]])}${flat ? "" : handle}${Object.entries(f.broken ?? {}).map(([side,seconds]) => { const y = side==="hot" ? front : behind; return shards(c,seconds,side,{ a:[closed,y,0], b:[open,y,0], radius:bore, ground }); }).join("")}</g>`;
  const rpm = rpmText(g.rpm,3);
  const notes = callout(c,13,flat ? 66 : 122,"Steel wool",[bend,flat ? b-26 : middle,flat ? 0 : 8],"below")+
    (flat ? callout(c,13,268,"Flame",[lamp-12,front+13,0],"above") : "");
  const face = travel => -rod-r+2*r*travel-plunger;
  const spots = { hot:[(closed+face(g.displacer))/2,front,0], cold:[(closed+face(g.power))/2,behind,0], regenerator:[bend,middle,0],
    source:[lamp,front,ground+34], sink:[closed+40,behind,0], work:[0,4,0], rim,
    torch:[closed+34,front,flat ? 0 : -bore], ice:[closed+44,behind,bore] };
  return { c, model, notes, spots, labels:[["Cold syringe · "+path.cold+" K",cold],["Flywheel · "+rpm,ink],["Hot syringe · "+path.hot+" K",hot],["Hot piston lead · "+path.lead+"°",ink]],
    description:`Stirling engine made of two glass syringes. Hot syringe ${path.hot} K, cold syringe ${path.cold} K. The hot piston leads by ${path.lead}°. Flywheel at ${rpm.trim()}` };
}
export const syringeStage = frame => stageOf(syringeSpace,{...frame,camera:undefined});
