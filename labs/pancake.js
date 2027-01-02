import { scene, rpmText, circle, isoPitch, repeat, ink, soft, wall, hot, cold } from "./space.js";
import { pancake, pancakeLimits } from "../js/pancake.js";
import { runningGear, callout, stageOf } from "./running-gear.js";
import { matrixCell } from "./piston-response.js";
import { shards } from "./shards.js";
import { lit } from "./bulb.js";

// One drawing for every view. The power cylinder stands in the middle of the
// cold plate and its rod ends on the hub. Behind it come the wheel, the stand
// and the displacer rod, which goes through the plate to one side. Face on, the
// cylinder would hide that rod. Flat therefore looks at the engine from the
// side, across the shaft, which is at the origin along y.
const { radius:r, displacerRod, powerRod, chamber, displacer, thickness, gap, plate, top, bore, powerGap, hole } = pancake;
const turn = 2*Math.PI;
const roof = top-plate, floor = roof-2*gap-2*r-thickness, base = floor-plate;
const middle = 27, liftAt = -34, standY = -17, back = -25;
export const plateAt = { middle, liftAt, standY }; // the planes of the power piston and of the displacer rod
const view = 53; // the starting direction, from which both rods are in sight
const rim = 54, crown = 5; // the wheel, and how far the crown is beyond the wrist pin
const head = -powerRod-r-crown-powerGap, mouth = head+powerGap+2*r+12;
const bounds = [...circle([0,middle,top],2,chamber),...circle([0,middle,base-22],2,chamber*.7),
  ...circle([0,middle,base],2,chamber),...circle([0,0,0],1,rim)];
const share = (x,[lo,hi]) => .18+.5*(x-lo)/(hi-lo);

const bulbAt = [-26,86,top];
export function pancakeSpace(f) {
  const {path,gas:g} = f, flat = !f.camera, burst = f.broken ?? {};
  const c = scene(f.camera ?? {yaw:0,pitch:-isoPitch,perspective:false},[0,middle-20,-35],640,flat ? -90 : view);
  c.fit(bounds,476,232,255,158);
  const {line,tube,barrel} = c, k = c.zoom(), above = c.eye[2] >= -.01;
  const warm = share(path.hot,pancakeLimits.hot), cool = share(565-path.cold,pancakeLimits.cold);
  // --- the chamber. A quarter is cut out of everything but the hot plate, so
  // that the air on both sides of the displacer shows in every view. Flat shows
  // the whole section. Each part is a slab: its side, its two cut faces, its top.
  const from = -.05*turn, until = .19*turn;
  const arc = (R,z,a,b) => circle([0,middle,z],2,R,a,b);
  const faces = a => -Math.sin(a)*c.eye[0]+Math.cos(a)*c.eye[1]; // of a cut face that looks towards larger angles
  const spot = (a,R,z) => [R*Math.cos(a),middle+R*Math.sin(a),z];
  const both = (pts,tone,alpha,edge) => line(pts,"none",0,wall)+line(pts,edge,1.5,tone,`fill-opacity="${alpha}"`);
  // The part of the rim in view runs half a turn about the eye's bearing.
  const bearing = Math.atan2(c.eye[1],c.eye[0]);
  const rimParts = cut => {
    const n = 48, out = [];
    let run = [];
    for (let i=0;i<=n;++i) {
      const a = bearing-Math.PI/2+i*Math.PI/n, b = ((a%turn)+turn)%turn;
      if (cut && (b<until || b-turn>from)) { if (run.length>1) out.push(run); run=[]; }
      else run.push(a);
    }
    if (run.length>1) out.push(run);
    return out;
  };
  function slab(lo,hi,R,{side,sideAlpha=1,face=side,faceAlpha=sideAlpha,edge=side,cut=true,lid=true}) {
    if (flat) return both([[0,middle-R,lo],[0,middle+R,lo],[0,middle+R,hi],[0,middle-R,hi],[0,middle-R,lo]],side,sideAlpha,edge);
    const z = above ? hi : lo;
    const walls = rimParts(cut).map(run => both([...run.map(a=>spot(a,R,lo)),...run.toReversed().map(a=>spot(a,R,hi)),spot(run[0],R,lo)],side,sideAlpha,edge)).join("");
    const open = cut ? [[from,1],[until,-1]].filter(([a,sign]) => sign*faces(a)>0).map(([a]) =>
      both([spot(a,0,lo),spot(a,R,lo),spot(a,R,hi),spot(a,0,hi),spot(a,0,lo)],side,sideAlpha,edge)).join("") : "";
    const pie = cut ? [spot(0,0,z),...arc(R,z,until,from+turn),spot(0,0,z)] : arc(R,z);
    return open+walls+(lid ? both(pie,face,faceAlpha,edge) : "");
  }
  const low = floor+gap+2*r*g.displacer, high = low+thickness;
  const wrist = -displacerRod-r+2*r*g.displacer;
  // Air slips round the edge of the displacer, in the plane of each cut.
  const edge = (chamber+displacer)/2, down = g.flow>0;
  // From behind, the rest of the chamber stands in front of the opening.
  const cuts = flat ? [-Math.PI/2,Math.PI/2] : Math.cos(bearing-(from+until)/2) < .1 ? [] : [[from,1],[until,-1]].filter(([a,sign]) => sign*faces(a)>0).map(([a])=>a);
  const round = cuts.map(a => {
    const above = (high+roof)/2, below = (floor+low)/2;
    const way = [spot(a,46,above),spot(a,edge,above),spot(a,edge,below),spot(a,46,below)];
    const run = down ? way : way.reverse(), head = ink;
    return line(run,head,2,"none",'opacity=".35"')+line(run,ink,2.4,"none",`stroke-dasharray="2 8" stroke-dashoffset="${(down ? -1 : 1)*Math.round(g.hotMass*700)}"`)+
      c.arrow(run[2],run[3],ink,7);
  }).join("");
  const cells = cuts.map(a => repeat(6,i => {
    const {active,full} = matrixCell(path,g,6,i), pts = [spot(a,displacer-6-i*7,low+2.5),spot(a,displacer-6-i*7,high-2.5)];
    return line(pts,wall,3,"none",`opacity="${active}"`)+line(pts,hot,3,"none",`opacity="${full}"`);
  })).join("");
  const chamberParts = [
    "hot" in burst ? "" : slab(base,floor,chamber,{side:hot,face:hot,faceAlpha:.55,cut:false}),
    "hot" in burst ? "" : slab(floor,low,chamber,{side:hot,sideAlpha:warm,edge:hot,lid:false}),
    slab(low,high,displacer,{side:soft,sideAlpha:.5,face:soft,edge:ink})+`<g class="regenerator">${cells}</g>`,
    ("cold" in burst ? "" : slab(high,roof,chamber,{side:cold,sideAlpha:cool,edge:cold,lid:false}))+line([[0,liftAt,high],[0,liftAt,roof]],ink,3.4*k),
    "cold" in burst ? "" : slab(roof,top,chamber,{side:cold,sideAlpha:.85,faceAlpha:.3,edge:cold}),
  ];
  const vessel = `<g class="pancake-chamber">${(above ? chamberParts : chamberParts.reverse()).join("")}${round}</g>`;
  const warmIn = `<g class="heat-in">${[-.9,-.3,.3,.9].map(u => {
    const x = flat ? [0,middle+u*60] : spot(bearing+u*.75,chamber,0), from = [x[0],x[1],base-21], to = [x[0],x[1],base-4];
    return line([from,to],hot,3)+c.arrow(from,to,hot,7);
  }).join("")}</g>`;

  // --- what stands on the cold plate
  const spin = g.angle, lead = path.lead*Math.PI/180;
  // Both cylinders are below the shaft, so the cranks are as far apart as the lead.
  const p = Math.PI/2+spin, d = p+lead, xp = -powerRod-r+2*r*g.power;
  const {wheel,stand,handle,link,disc} = runningGear(c,{flat:false,rim,throwRadius:r,spin,inertia:path.inertia*250,ground:top,hub:18,standY,back});
  const lift = line([[0,liftAt,top],[0,liftAt,wrist]],ink,3.4*k)+tube([0,liftAt,top],[0,liftAt,top+6],2,7,7,ink,wall,1);
  const upright = (a,b,R,tone,fill,alpha,face) => barrel([0,middle,a],[0,middle,b],R,tone,fill,alpha,face);
  const out = g.powerFlow>=0;
  const cylinder = `<g class="power-cylinder">${upright(head,head+3,bore+5,ink,wall,1,wall)}
    ${upright(head+3,xp-crown,bore,cold,cold,cool)}${upright(head,mouth,bore,soft,wall,.25)}
    ${upright(xp-crown,xp+crown,bore-1,ink,wall,1,wall)}</g>${link([0,middle,xp],p,middle,cold)}`;
  const machine = c.order([[[0,liftAt,0],lift+disc+link([0,liftAt,wrist],d,liftAt,hot,back)],[[0,standY,0],stand],[[0,0,0],wheel],[[0,middle,0],cylinder],...lit(c,f,bulbAt,[-20,standY,top])]);
  const coldOut = (flat ? [[0,middle+62],[0,middle+78]] : [[66,middle-20],[82,middle-20]]).map(([x,y]) => line([[x,y,top+3],[x,y,top+20]],cold,3)+c.arrow([x,y,top+3],[x,y,top+20],cold,7)).join("");
  // Air passes between the chamber and the cylinder through a hole in the plate.
  const ends = [[0,middle,roof-2],[0,middle,head+15]];
  const port = `<g class="transfer-duct">${line([[0,middle,roof-2],[0,middle,head+4]],ink,2.4,"none",'stroke-dasharray="2 6"')}${xp-crown-head>11 || !out ? c.arrow(...(out ? ends : ends.toReversed()),ink,6) : ""}</g>`;
  const parts = [vessel,coldOut+machine+port];
  const model = `<g class="gamma-engine pancake-engine">${(above ? parts : parts.reverse()).join("")}${warmIn}${flat ? "" : handle}${Object.entries(burst).map(([side,seconds]) => shards(c,seconds,side,{ a:[0,middle,side==="hot" ? base : high], b:[0,middle,side==="hot" ? low : top], radius:chamber, ground:base-18 })).join("")}</g>`;
  const rpm = rpmText(g.rpm,3);
  const notes = flat ? callout(c,497,132,"Power piston",[0,middle+bore,head+14])+callout(c,13,176,"Displacer",spot(cuts[0],displacer-48,(low+high)/2))
    : callout(c,13,118,"Power piston",[0,middle+bore,head+14])+(cuts.length ? callout(c,497,222,"Displacer",spot(cuts[0],displacer-48,(low+high)/2)) : "");
  // Point at the air where the chamber is cut open, and at its rim from behind.
  // Notes on the left point at the cut that is further left on the page.
  const across = (cuts.length ? cuts : [bearing-.6,bearing+.6]).map(a => [c.pt(spot(a,chamber,0))[0],a]).sort((p,q) => p[0]-q[0]).map(([,a]) => a);
  const seen = (R,z,right) => spot(across.at(right ? -1 : 0),cuts.length ? R : chamber,z);
  const spots = { hot:seen(52,(floor+low)/2), cold:seen(66,(high+roof)/2), power:[0,middle,(head+3+xp-crown)/2], regenerator:seen(displacer-32,(low+high)/2),
    source:seen(chamber-12,(base+floor)/2), sink:seen(chamber-12,(roof+top)/2,true), work:[0,4,0], bulb:[bulbAt,10*k,c], rim,
    torch:flat ? [0,middle+chamber*.7,base] : spot(bearing+.75,chamber,(base+floor)/2), ice:flat ? [0,middle-chamber*.6,top] : spot(bearing-1.3,chamber*.66,top), tilt:flat ? 38 : 7 };
  return { c, model, notes, spots, labels:[["Displacer lead · "+path.lead+"°",ink],["Flywheel · "+rpm,ink],["Hot plate · "+path.hot+" K",hot],["Cold plate · "+path.cold+" K",cold]],
    description:`Pancake Stirling engine. Hot plate ${path.hot} K below, cold plate ${path.cold} K above. Displacer leads the power piston by ${path.lead}°. Flywheel at ${rpm.trim()}` };
}

export const pancakeStage = frame => stageOf(pancakeSpace,{...frame,camera:undefined});
