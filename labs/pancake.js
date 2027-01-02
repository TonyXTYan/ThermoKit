import { scene, circle, isoPitch, repeat, ink, soft, paper, wall, hot, cold, label } from "./space.js";
import { pancake, pancakeLimits } from "../js/pancake.js";
import { innerRadius } from "./rim.js";
import { matrixCell } from "./piston-response.js";

// One drawing for every view. Flat looks straight along the shaft, so the
// parts stand where they do in Isometric and Perspective. The shaft is at the
// origin, along y. The wheel turns behind both rods, which end on its crank.
const { radius:r, displacerRod, powerRod, chamber, displacer, thickness, gap, plate, top, bore, powerGap, pipe } = pancake;
const turn = 2*Math.PI;
const roof = top-plate, floor = roof-2*gap-2*r-thickness, base = floor-plate;
const middle = 9, front = 20; // the planes of the displacer and of the power piston
const rim = 54, crown = 5; // the wheel, and how far the crown is beyond the wrist pin
const head = -powerRod-r-crown-powerGap, mouth = head+powerGap+2*r+14;
const bounds = [...circle([0,middle,top],2,chamber),...circle([0,middle,base-22],2,chamber*.7),
  ...circle([0,middle,base],2,chamber),...circle([0,0,0],1,rim)];
const share = (x,[lo,hi]) => .18+.5*(x-lo)/(hi-lo);

export function pancakeSpace(f) {
  const {path,gas:g} = f, flat = !f.camera;
  const c = scene(f.camera ?? {yaw:0,pitch:-isoPitch,perspective:false},[0,middle,-35],640,flat ? 0 : -23);
  c.fit(bounds,476,232,255,158);
  const {line,tube,pin,ring} = c, k = c.zoom(), above = c.eye[2] >= -.01;
  const warm = share(path.hot,pancakeLimits.hot), cool = share(565-path.cold,pancakeLimits.cold);
  // --- the chamber. A quarter is cut out of everything but the hot plate, so
  // that the air on both sides of the displacer shows in every view. Flat shows
  // the whole section. Each part is a slab: its side, its two cut faces, its top.
  const from = .06*turn, until = .29*turn;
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
      if (cut && b>from && b<until) { if (run.length>1) out.push(run); run=[]; }
      else run.push(a);
    }
    if (run.length>1) out.push(run);
    return out;
  };
  function slab(lo,hi,R,{side,sideAlpha=1,face=side,faceAlpha=sideAlpha,edge=side,cut=true,lid=true}) {
    if (flat) return both([[-R,middle,lo],[R,middle,lo],[R,middle,hi],[-R,middle,hi],[-R,middle,lo]],side,sideAlpha,edge);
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
  const cuts = flat ? [0,Math.PI] : Math.cos(bearing-(from+until)/2) < .1 ? [] : [[from,1],[until,-1]].filter(([a,sign]) => sign*faces(a)>0).map(([a])=>a);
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
    slab(base,floor,chamber,{side:hot,face:hot,faceAlpha:.55,cut:false}),
    slab(floor,low,chamber,{side:hot,sideAlpha:warm,edge:hot,lid:false}),
    slab(low,high,displacer,{side:soft,sideAlpha:.5,face:soft,edge:ink})+`<g class="regenerator">${cells}</g>`,
    slab(high,roof,chamber,{side:cold,sideAlpha:cool,edge:cold,lid:false})+line([[0,middle,high],[0,middle,roof]],ink,3.4*k),
    slab(roof,top,chamber,{side:cold,sideAlpha:.85,faceAlpha:.3,edge:cold}),
  ];
  const vessel = `<g class="pancake-chamber">${(above ? chamberParts : chamberParts.reverse()).join("")}${round}</g>`;
  const warmIn = `<g class="heat-in">${[-.9,-.3,.3,.9].map(u => {
    const x = flat ? [u*60,middle] : spot(bearing+u*.75,chamber,0), from = [x[0],x[1],base-21], to = [x[0],x[1],base-4];
    return line([from,to],hot,3)+c.arrow(from,to,hot,7);
  }).join("")}</g>`;

  // --- what stands on the cold plate
  const spin = g.angle, lead = path.lead*Math.PI/180;
  // Clockwise, as the wheel is drawn. The power cylinder lies to the left and
  // the displacer hangs below, so at 90° of lead both rods share one pin.
  const crank = (a,y) => [r*Math.cos(a),y,-r*Math.sin(a)];
  const p = Math.PI+spin, d = Math.PI/2+spin+lead;
  const xp = -powerRod-r+2*r*g.power;
  const rod = (a,b,tone) => line([a,b],paper,9*k)+line([a,b],ink,6.4*k)+line([a,b],tone,2.6*k);
  const at = (a,R) => [R*Math.cos(a),0,-R*Math.sin(a)];
  const inner = innerRadius(rim,path.inertia*250);
  const band = y => line([...circle([0,y,0],1,rim),...circle([0,y,0],1,inner)],ink,1.4,soft,'class="wheel-rim" fill-rule="evenodd"');
  const wheel = `<g class="flywheel">${flat ? "" : band(-9)+band(-6)+band(-3)}
    ${repeat(6,i => line([[0,0,0],at(spin+i*turn/6,inner+1)],ink,6*k)+line([[0,0,0],at(spin+i*turn/6,inner+1)],wall,3.6*k))}${band(0)}
    ${line([at(spin-.1,inner),at(spin-.1,rim),at(spin+.1,rim),at(spin+.1,inner)],"none",0,hot)}
    ${tube([0,-2,0],[0,4,0],1,18,18,ink,wall,1)}${ring([0,4,0],1,18,ink,1.6,wall)}</g>`;
  const stand = y => line([[-20,y,top],[0,y,0],[20,y,top]],ink,7*k)+line([[-20,y,top],[0,y,0],[20,y,top]],wall,4*k)+
    tube([0,y-3,0],[0,y+3,0],1,8,8,ink,wall,1);
  const shaft = tube([0,-28,0],[0,0,0],1,4.5,4.5,ink,soft,1);
  const link = rod([0,middle,wrist],crank(d,middle),hot)+tube(crank(d,4),crank(d,middle+2),1,3.6,3.6,ink,hot,1)+
    ring(crank(d,middle+2),1,3.6,ink,1.3,hot);
  const lift = line([[0,middle,top],[0,middle,wrist]],ink,3.4*k)+tube([0,middle,top],[0,middle,top+6],2,7,7,ink,wall,1)+pin([0,middle,wrist],3.6*k,hot);
  const lying = (a,b,R,tone,fill,alpha) => tube([a,front,0],[b,front,0],0,R,R,tone,fill,alpha);
  const foot = head+powerGap/2+pipe;
  const ends = c.eye[0] < 0 ? head : mouth; // the end of the barrel that faces the viewer
  const riser = `<g class="transfer-duct">${tube([foot,front,top],[foot,front,-bore],2,pipe,pipe,ink,cold,.5)}
    ${tube([foot,front,top],[foot,front,top+4],2,pipe+4,pipe+4,ink,wall,1)}
    ${g.powerFlow>=0 ? c.arrow([foot,front,top+6],[foot,front,-bore-14],ink,6) : c.arrow([foot,front,-bore],[foot,front,top+18],ink,6)}</g>`;
  const cylinder = `<g class="power-cylinder">${riser}
    ${line([[mouth-8,front,top],[mouth-8,front,-bore]],ink,7*k)}${line([[mouth-8,front,top],[mouth-8,front,-bore]],wall,4*k)}
    ${lying(head,mouth,bore,soft,wall,.3)}${lying(head,xp-crown,bore,cold,cold,cool)}
    ${lying(xp-crown,xp+crown,bore-1,ink,wall,1)}${ring([ends===head ? xp-crown : xp+crown,front,0],0,bore-1,ink,1.5,wall)}
    ${rod([xp,front,0],crank(p,front),cold)}${pin([xp,front,0],3.4*k,cold)}
    ${tube(crank(p,4),crank(p,front+2),1,3.6,3.6,ink,cold,1)}${ring(crank(p,front+2),1,3.6,ink,1.3,cold)}
    ${ring([head,front,0],0,bore,soft,2)}${ring([mouth,front,0],0,bore,soft,2)}</g>`;
  const machine = c.order([[[0,-22,0],stand(-22)+shaft],[[0,0,0],wheel],[[0,middle,0],lift+link],[[0,front,0],cylinder]]);
  const handle = flat ? `<circle class="wheel-handle" cx="${c.pt([0,0,0])[0]}" cy="${c.pt([0,0,0])[1]}" r="${rim*k}" opacity="0" pointer-events="all"/>
    <g class="wheel-plane" transform="translate(${c.pt([0,0,0]).join(" ")})"></g>`
    : line(circle([0,0,0],1,rim),ink,18,ink,'class="wheel-handle" opacity="0" pointer-events="all"');
  const coldOut = [66,82].map(x => line([[x,-16,top+3],[x,-16,top+20]],cold,3)+c.arrow([x,-16,top+3],[x,-16,top+20],cold,7)).join("");
  const parts = [vessel,coldOut+machine];
  const model = `<g class="gamma-engine pancake-engine">${(above ? parts : parts.reverse()).join("")}${warmIn}${handle}</g>`;
  const rpm = Math.round(g.rpm)+" rpm";
  const callout = (x,y,name,point) => {
    const [u,v] = c.pt(point), side = x<255 ? 1 : -1;
    return `<g pointer-events="none">${label(x,y,name,soft,17,side>0 ? "start" : "end")}
      <path d="M${x+side*(name.length*8.3+5)} ${y-5}L${u} ${v}" fill="none" stroke="${soft}" stroke-width="1.5" stroke-dasharray="3 4"/>${pin(point,3)}</g>`;
  };
  const notes = callout(13,112,"Air pipe",[foot-pipe,front,-bore-22])+
    (cuts.length ? callout(497,flat ? 176 : 218,"Displacer",spot(cuts[0],displacer-48,(low+high)/2)) : "");
  return { c, model, notes, labels:[["Power piston",cold],["Flywheel · "+rpm,ink],["Hot plate · "+path.hot+" K",hot],["Cold plate · "+path.cold+" K",cold]],
    description:`Pancake Stirling engine. Hot plate ${path.hot} K below, cold plate ${path.cold} K above. Displacer leads the power piston by ${path.lead}°. Flywheel at ${rpm}` };
}

export function pancakeStage(frame) {
  const {model,notes,labels,description} = pancakeSpace({...frame,camera:undefined});
  return `<g stroke-linecap="round" stroke-linejoin="round"><desc id="heat-description">${description}.</desc>${model}${notes}
    ${labels.map(([value,tone],i) => label(i%2 ? 497 : 13,i<2 ? 22 : 304,value,tone,19,i%2 ? "end" : "start")).join("")}</g>`;
}
