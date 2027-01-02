import { benchFrame } from "./orbit.js";
import { camDrive, stroke } from "./cams.js";
import { stirlingBench } from "./bench.js";
import { room, rpmText } from "./space.js";
import { heatWidth, matrixCell, reservoirTint } from "./piston-response.js";

// Equal bores stacked on one bench. The volume transfer moves the crowns
// by equal distances in opposite directions. Neglect duct volume and
// clearance in the ideal cycle. Pistons only enlarges the visible stroke.
const hot = "var(--accent)", cold = "var(--blue)", soft = "var(--soft)", ink = "var(--ink)";
const paper = "var(--paper)", well = "var(--well)", fill = "var(--trough)";
const fmt = x => Number(x.toFixed(3));
const label = (x, y, text, fill = soft, size = 18) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}">${text}</text>`;
const line = (d,colour,width=2,extra="") =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" ${extra}/>`;
const head = -252, spacing = 48, bore = 24, piston = 14;

// At high elevations the projected bores nearly touch. Keep the heat
// arrows beyond the outer tangents and the travel arrows on the pistons.
const heatEdge = cam => cam.camera ? bore*cam.radialScale+4 : cam.depth ? 35 : 27;

function cylinder(cam, yoke, travel, side, contact, direction, driven, tint) {
  const z = side*spacing, x = head+travel, end = driven ? -169 : -103;
  const colour = side < 0 ? hot : cold;
  const {p,plane,shell} = cam;
  // Heat enters from below the hot bore and leaves above the cold bore.
  const arrows = [-16,0,16].map(d => {
    const edge = heatEdge(cam);
    return line(`M${p(head+27+d,yoke,side>0 ? edge : -edge-16)}v-16m-5 5 5-5 5 5`,colour,contact);
  }).join("");
  const arrow = "M-12 0h24m-6 -4 6 4-6 4";
  return `<g class="cylinder" transform="translate(0 ${-z})">
    ${shell(head,end,yoke,bore,well,soft)}
    ${shell(head,x,yoke,bore,colour,colour,tint,true)}
    ${shell(x,x+piston,yoke,bore-1,fill,ink)}
    ${cam.end(x+piston,yoke,bore-1,ink,fill)}
    ${cam.end(end,yoke,bore,soft)}
    ${contact ? `<g class="contact">${arrows}</g>` : ""}
    ${direction && !driven ? `<g transform="${plane(x+piston/2,yoke,cam.camera ? 0 : -side*40)} scale(${direction} 1)">
      ${cam.camera ? line(arrow,paper,7) : ""}${line(arrow,ink,2.5)}</g>` : ""}
  </g>`;
}

function conduit(cam,yoke,direction,fraction,path,gas) {
  // The pipe starts at the lower, hot head. During cooling the charge
  // travels upwards through the regenerator to the cold cylinder.
  const elbow = head-37;
  const {p,plane} = cam;
  const pipe = `M${p(head,yoke,-spacing)}L${p(elbow,yoke,-spacing)}L${p(elbow,yoke,spacing)}L${p(head,yoke,spacing)}`;
  const dash = fmt(-direction*fraction*96);
  const cells = Array.from({length:8},(_,i) => {
    const {active,full} = matrixCell(path,gas,8,i);
    return `<rect x="-11" y="${19-6*i}" width="${fmt(22*active)}" height="4" fill="${soft}"/>
      <rect x="-11" y="${19-6*i}" width="${fmt(22*full)}" height="4" fill="${hot}"/>`;
  }).join("");
  return `<g class="regenerator">
    ${line(pipe,soft,12)}${line(pipe,paper,8)}
    ${direction ? line(pipe,ink,3,`class="flow" stroke-dasharray="1 10" stroke-dashoffset="${dash}"`) : ""}
    <g transform="${plane(elbow,yoke)}">
      <rect x="-15" y="-27" width="30" height="54" rx="4" stroke="${ink}" stroke-width="2" fill="${fill}"/>
      ${cells}
      ${direction ? `<g transform="scale(1 ${direction})">
        <rect x="-8" y="-19" width="16" height="38" rx="4" fill="${paper}"/>
        ${line("M0 12V-12m-5 6 5-6 5 6",ink,2.5)}</g>` : ""}
    </g>
  </g>`;
}

export function stirlingStage(frame) {
  const { path, gas, t, leg, depth, camera } = frame;
  const driven = path.drive === "wheel";
  const complete = t === 4;
  const fraction = (gas.progress ?? t) - leg;
  const coldShare = complete ? 0 : [0, fraction, 1, 1 - fraction][leg];
  const total = (driven ? stroke : 118) * gas.v / path.vMax;
  const shift = complete ? 0 : [0, 1, 0, -1][leg];
  const {warm,cool} = reservoirTint(path);
  const width = heatWidth(path,leg);
  const fromHot = !complete && (leg === 0 || (leg === 3 && path.regeneration < 100));
  const toCold = !complete && (leg === 2 || (leg === 1 && path.regeneration < 100));
  const title = complete ? "Net heat" : fromHot ? "Heat in" : toCold ? "Heat out" : "External heat";
  const colour = fromHot ? hot : toCold ? cold : ink;
  const heat = complete ? path.Q : Math.abs(gas.Q - path.states[leg].Q);
  const stored = room(gas.stored.toFixed(1),5) + " kJ/kg";
  const amount = room(heat.toFixed(1),5) + " kJ/kg";
  const hotTravel = total * (1 - coldShare), coldTravel = total * coldShare;
  const cam = stirlingBench(depth,depth ? 392 : 371,depth ? 110 : 164,camera);
  const yoke = depth ? 14 : 0;
  const [rx,ry] = cam.point(head-37,yoke);
  const model = `    ${conduit(cam,yoke,shift,fraction,path,gas)}
    ${cylinder(cam,yoke,hotTravel,-1,fromHot ? width : 0,complete ? 0 : [1,-1,0,1][leg],driven,warm)}
    ${cylinder(cam,yoke,coldTravel,1,toCold ? width : 0,complete ? 0 : [0,1,-1,-1][leg],driven,cool)}
    ${driven ? camDrive(frame,cam,hotTravel,coldTravel,yoke,head+piston,spacing) : ""}
`;
  frame.report?.({ hot:[head+9,yoke,-spacing], cold:[head+9,yoke,spacing], regenerator:[head-37,yoke,0], work:driven ? [0,0,0] :
    [head+(leg===1 || leg===2 ? coldTravel : hotTravel)+piston/2,yoke,leg===1 || leg===2 ? spacing : -spacing] },point => cam.point(...point));
  const body = camera ? benchFrame(cam,model,[
    [head-37,yoke,spacing], [head-37,yoke,-spacing], [head-52,yoke,0],
    ...[-1,1].flatMap(side=>[[head,yoke,side*spacing,bore],
      [driven ? -169 : -103,yoke,side*spacing,bore],[head+11,yoke,side*(spacing+heatEdge(cam)+16)],
      [head+43,yoke,side*(spacing+heatEdge(cam)+16)]]),
    ...(driven ? [[0,0,0,82,"y"],[0,-10,0,82,"y"]] : []),
  ],[
    ["Hot · "+path.hot+" K",hot],["Cold · "+path.cold+" K",cold],
    ["Stored · "+stored,ink], [title+" · "+amount,colour],
  ]) : model + `    ${label(79,18,"Regenerator")}
    ${label(79,42,stored,ink,19)}
    ${line(`M${rx-34} 51V${ry}H${rx-22}`,soft,1.5,'class="note"')}
    ${label(164,66,"Cold · "+path.cold+" K",cold,19)}
    ${label(143,depth ? 305 : 286,"Hot · "+path.hot+" K",hot,19)}
    ${label(driven ? 244 : 401,driven ? 18 : 79,title,colour)}
    ${label(driven ? 244 : 401,driven ? 42 : 104,amount,colour,20)}
    ${driven ? `
      ${label(275,271,"Shaft · "+room(Math.round(gas.angle*180/Math.PI),3)+"°")}
      ${label(275,297,rpmText(gas.rpm),ink,21)}
      ${label(420,271,"Wheel energy")}
      ${label(420,297,gas.kinetic.toFixed(1)+" J",ink,21)}
    ` : `
      ${label(401,192,"Air temperature")}
      ${label(401,217,gas.T.toFixed(1)+" K",ink,21)}
    `}
`;
  return `<g text-anchor="middle" stroke-linecap="round" stroke-linejoin="round">
    <desc id="heat-description">Air at ${gas.T.toFixed(1)} K. Regenerator stores ${stored.trim()}. ${title} ${amount.trim()}.${driven ? " Shared flywheel at "+Math.round(gas.rpm)+" rpm." : ""}</desc>
    ${body}
  </g>`;
}
