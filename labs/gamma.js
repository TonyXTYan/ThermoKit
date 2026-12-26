import { spokedWheel } from "./rim.js";
import { iso } from "./iso.js";
import { linkage } from "../js/gamma.js";

const ink="var(--ink)", soft="var(--soft)", edge="var(--edge)", pale="var(--well)";
const hot="var(--accent)", cold="var(--blue)", paper="var(--paper)", fill="var(--trough)";
const {radius:r, powerRod, displacerRod, powerBore, displacerBore, hotGap, coldGap, powerGap} = linkage;
const fmt = n => Number(n.toFixed(2));
const text = (x,y,label,colour=ink,size=18) => `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}">${label}</text>`;
const line = (d,colour,width=2,extra="") => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" ${extra}/>`;
const pin = (x,y,size,colour) => `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${size}" fill="${colour}" stroke="${ink}" stroke-width="1.7"/>`;
const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join("");

// Yaw the whole bench within the common isometric camera so the two
// parallel bores, on opposite ends of the shaft, do not hide each other.
// The front view offsets the rear crank plane to separate the two rods.
const yaw = -68*Math.PI/180;
const along = iso(Math.cos(yaw),Math.sin(yaw),0);
const shaft = iso(-Math.sin(yaw),Math.cos(yaw),0);
const rear = -88, front = 14;
function camera(depth) {
  const [dx,dy] = depth ? along : [1,0];
  const [bx,by] = depth ? shaft : [0,.98];
  const point = (x,y,z=0) => [fmt((depth ? 391 : 393)+dx*x+bx*y),fmt((depth ? 108 : 153)+dy*x+by*y-z)];
  const p = (...xyz) => point(...xyz).join(" ");
  const plane = (x,y,z=0) => `matrix(${dx} ${dy} 0 1 ${p(x,y,z)})`;
  const end = (x,y,radius,colour,bg="none") => depth ?
    `<circle transform="matrix(${bx} ${by} 0 1 ${p(x,y)})" r="${radius}" fill="${bg}" stroke="${colour}" stroke-width="2"/>` :
    line(`M${p(x,y,radius)}v${2*radius}`,colour);
  // Offset of the two tangent generators in the local axial plane.
  const k = depth ? by-dy*bx/dx : 0, scale = Math.hypot(1,k);
  function shell(x0,x1,y,radius,bg,colour,opacity=1) {
    const h = radius*scale, u = depth ? radius*bx*k/(dx*scale) : 0;
    const a = x0-u, b = x1-u, w = x1-x0;
    const d = `M${a} -${h}h${w}L${b+2*u} ${h}h-${w}Z`;
    return `<g transform="${plane(0,y)}">
      <path d="${d}" fill="${bg}" opacity="${opacity}"/>
      ${line(`M${a} -${h}h${w}M${a+2*u} ${h}h${w}`,colour)}
    </g>${end(x0,y,radius,colour)}${end(x1,y,radius,colour)}`;
  }
  return {point,p,plane,end,shell,depth};
}

// The pin centre is a fixed distance r from the shaft at all times.
// The crosshead is constrained to the bore axis and the pin-to-wrist
// distance equals the corresponding rod length in world coordinates.
function linkageView(cam,theta,station,x,colour) {
  const {plane} = cam, u = fmt(-r*Math.cos(theta)), v = fmt(-r*Math.sin(theta));
  const d = `M${x} 0L${u} ${v}`;
  // Each crank web sits inboard of the moving rod. The shaft ends
  // at the web, leaving the rod free to cross the shaft axis.
  const web = station===rear ? station+9 : station-9;
  const throwPath = `M${cam.p(0,web)}L${cam.p(u,web,-v)}`;
  return `<g class="crank-link">
    ${line(throwPath,ink,12)}${line(throwPath,colour,6)}
    ${pin(...cam.point(0,web),6,paper)}
    ${line(`M${cam.p(u,web,-v)}L${cam.p(u,station,-v)}`,soft,8)}
    <g transform="${plane(0,station)}">
    ${line(d,paper,11)}${line(d,ink,7)}${line(d,fill,3)}
    ${pin(x,0,5.5,colour)}${pin(u,v,6,colour)}</g>
  </g>`;
}

function wheel(cam,angle) {
  const {plane,depth} = cam;
  return `${depth ? `<circle class="rim-depth" transform="${plane(0,-9)}" r="71" stroke="${soft}" fill="none" stroke-width="9"/>` : ""}
    <g class="wheel-plane" transform="${plane(0,0)}">
      ${spokedWheel(77,fmt(angle*180/Math.PI))}
    </g>`;
}

function lamp(x,y,theta) {
  const sway = fmt(2*Math.sin(5*theta));
  return `<g class="spirit-lamp" transform="translate(${x} ${y})">
    <path d="M-9 -22V-15L-22 -11V0H22V-11L9 -15V-22Z" fill="${fill}" stroke="${soft}" stroke-width="2"/>
    ${line("M-17 -6H17",hot,4)}${line("M0 -22V-30",ink,5)}
    <path d="M0 -25Q-17 -27 ${sway} -51C1 -43 21 -29 0 -25Z" fill="${hot}"/>
    <path d="M0 -26Q-6 -28 0 -37Q6 -28 0 -26" fill="${paper}"/>
  </g>`;
}

export function gammaStage({path,gas,depth=false}) {
  const cam=camera(depth), {plane,p,shell,end,point} = cam;
  const theta=gas.angle, lead=path.lead*Math.PI/180;
  const xp = fmt(-powerRod-r+2*r*gas.power), xd = fmt(-displacerRod-r+2*r*gas.displacer);
  const head = -powerRod-r-8-powerGap, right = -146, left = right-96-2*r-hotGap-coldGap;
  const displacer = fmt(left+hotGap+2*r*gas.displacer);
  const [lampX,lampY] = point(left+15,front);
  const [px,py] = point(xp-5,rear,25);
  const [dx,dy] = point(displacer+43,front,-29);
  const [wx,wy] = point(0,0,-80);
  const phase = fmt(gas.hotMass*130);
  const flow = gas.flow>0 ? -1 : 1;
  const rpm = Math.round(gas.rpm)+" rpm";
  const guide = depth ? 255 : 257;
  // A bypass around the displacer connects the hot and cold ends.
  // The power cylinder opens into the cold end of this same sealed gas.
  const passage = `M${p(head,rear)}L${p(head-11,rear)}L${p(head-11,-40)}L${p(right-3,-40)}L${p(right-3,front)}`;
  const bypass = `M${left+3} 0V-38H${right-3}V0`;
  return `<g class="gamma-engine" text-anchor="middle" stroke-linejoin="round" stroke-linecap="round">
    <desc id="heat-description">Gamma Stirling engine. Displacer leads the power piston by ${path.lead}°. One shared flywheel at ${rpm}. Hot end ${path.hot} K, cold end ${path.cold} K.</desc>
    <g class="shaft-stand">
      ${line(`M${p(-168,front,-85)}L${p(0,front,-85)}L${p(0,-61,-85)}L${p(-145,-61,-85)}L${p(-145,rear,-85)}`,edge,5)}
      ${[-61,-27].map(y => `<path d="M${p(-12,y,-85)}L${p(0,y)}L${p(12,y,-85)}Z" fill="${fill}" stroke="${soft}" stroke-width="2"/>
        ${pin(...point(0,y),11,fill)}`).join("")}
      ${line(`M${p(0,rear+9)}L${p(0,0)}`,soft,9)}
      ${line(`M${p(-168,front,-85)}L${p(-168,front,-displacerBore)}M${p(-145,rear,-85)}L${p(-145,rear,-powerBore)}`,soft,8,'stroke-linecap="butt"')}
    </g>
    ${line(passage,soft,10)}${line(passage,pale,6)}
    ${line(passage,cold,3,`class="power-flow" stroke-dasharray="2 10" stroke-dashoffset="${fmt(gas.powerMass*150)}"`)}
    <g class="power-cylinder">
      ${shell(head,-104,rear,powerBore,pale,soft)}
      ${shell(head,xp-8,rear,powerBore,cold,cold,.22)}
      ${shell(xp-8,xp+7,rear,powerBore-1,fill,ink)}
      ${end(xp+7,rear,powerBore-1,ink,fill)}
      ${linkageView(cam,theta,rear,xp,cold)}
    </g>
    ${wheel(cam,theta)}
    ${line(`M${p(0,0)}L${p(0,front-9)}`,ink,9)}
    <g class="displacer-tube">
      ${shell(left,right,front,displacerBore,pale,soft)}
      ${shell(left,displacer,front,displacerBore,hot,hot,.26)}
      ${shell(displacer+96,right,front,displacerBore,cold,cold,.21)}
      ${shell(displacer,displacer+96,front,displacerBore-1,fill,ink)}
      ${end(displacer+96,front,displacerBore-1,ink,fill)}
      ${line(`M${p(displacer+96,front)}L${p(xd,front)}`,ink,5)}
      ${end(right,front,displacerBore,soft)}
      ${pin(...point(right,front),6,fill)}
      <g class="regenerator" transform="${plane(0,front)}">
        ${line(bypass,soft,9)}${line(bypass,paper,6)}
        ${line(bypass,gas.flow>0 ? hot : cold,3,`stroke-dasharray="1 10" stroke-dashoffset="${phase}"`)}
        <rect x="-242" y="-46" width="40" height="16" rx="3" fill="${fill}" stroke="${ink}" stroke-width="1.5"/>
        ${repeat(6,i=>line(`M${-237+i*6} -43v10`,gas.inventory/path.capacity*6>i ? hot : edge,3))}
        ${line(`M${-189-4*flow} -43l${6*flow} 5 ${-6*flow} 5`,ink,2.3)}
      </g>
    </g>
    ${linkageView(cam,theta+lead,front,xd,hot)}
    <circle class="wheel-handle" transform="${plane(0,0)}" r="77" fill="transparent"/>
    ${lamp(lampX,fmt(lampY+85),theta)}
    <g class="machine-labels">
      ${text(111,23,"Power piston",cold,19)}
      ${text(110,48,path.cold+" K",ink,19)}
      ${line(`M170 26H${px}V${py}`,soft,1.5)}
      ${text(depth?56:54,depth?119:105,"Hot end",hot,18)}
      ${text(depth?56:54,depth?142:128,path.hot+" K",ink,19)}
      ${line(`M${dx} ${dy}V${guide-9}H173`,soft,1.5)}
      ${text(170,guide+15,"Displacer",hot,19)}
      ${line(`M${wx} ${wy+4}V${guide-10}`,soft,1.5)}
      ${text(391,guide+13,"Flywheel",soft,18)}
      ${text(391,guide+40,rpm,ink,22)}
      ${text(170,guide+40,"Lead "+path.lead+"°",ink,20)}
    </g>
  </g>`;
}
