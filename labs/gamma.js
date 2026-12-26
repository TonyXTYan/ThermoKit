import { benchFrame } from "./orbit.js";
import { innerRadius, spokedWheel } from "./rim.js";
import { matrixCell, reservoirTint } from "./piston-response.js";
import { stirlingBench } from "./bench.js";
import { linkage } from "../js/gamma.js";

const ink="var(--ink)", soft="var(--soft)", edge="var(--edge)", pale="var(--well)";
const hot="var(--accent)", cold="var(--blue)", paper="var(--paper)", fill="var(--trough)";
const {radius:r, powerRod, displacerRod, powerBore, displacerBore, hotGap, coldGap, powerGap} = linkage;
const fmt = n => Number(n.toFixed(2));
const text = (x,y,label,colour=ink,size=18) => `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}">${label}</text>`;
const line = (d,colour,width=2,extra="") => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" ${extra}/>`;
const pin = (x,y,size,colour) => `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${size}" fill="${colour}" stroke="${ink}" stroke-width="1.7"/>`;
const repeat = (n,fn) => Array.from({length:n},(_,i)=>fn(i)).join("");

const rear = -126, front = 14;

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
    ${line(throwPath,ink,14)}${line(throwPath,colour,9)}
    ${pin(...cam.point(0,web),7,colour)}
    ${pin(...cam.point(0,web),3,paper)}
    ${line(`M${cam.p(u,web,-v)}L${cam.p(u,station,-v)}`,soft,10)}
    <g transform="${plane(0,station)}">
    ${line(d,paper,11)}${line(d,ink,7)}${line(d,fill,3)}
    ${pin(x,0,5.5,colour)}${pin(u,v,6,colour)}</g>
  </g>`;
}

function wheel(cam,angle,inertia) {
  const {plane,depth} = cam;
  const width = 77-innerRadius(77,inertia);
  return `${depth ? `<circle class="rim-depth" transform="${plane(0,-9)}" r="${77-width/2}" stroke="${edge}" fill="none" stroke-width="${width}"/>` : ""}
    <g class="wheel-plane" transform="${plane(0,0)}">
      ${spokedWheel(77,fmt(angle*180/Math.PI),inertia)}
    </g>`;
}

function lamp(x,y,theta,flame) {
  const sway = fmt(2*Math.sin(5*theta));
  return `<g class="spirit-lamp" transform="translate(${x} ${y})">
    <path d="M-9 -22V-15L-22 -11V0H22V-11L9 -15V-22Z" fill="${fill}" stroke="${soft}" stroke-width="2"/>
    ${line("M-17 -6H17",hot,4)}${line("M0 -22V-30",ink,5)}
    <g class="flame" transform="translate(0 -25) scale(1 ${flame})">
      <path d="M0 0Q-17 -2 ${sway} -26C1 -18 21 -4 0 0Z" fill="${hot}"/>
      <path d="M0 -1Q-6 -3 0 -12Q6 -3 0 -1" fill="${paper}"/>
    </g>
  </g>`;
}

export function gammaStage({path,gas,depth=false,camera}) {
  const cam=stirlingBench(depth,depth?391:393,depth?115:149,camera), {plane,p,shell,end,point} = cam;
  const theta=gas.angle, lead=path.lead*Math.PI/180;
  const {warm,cool,flame}=reservoirTint(path);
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
  // Both branches meet at a tee above the cold end. The power port is
  // halfway into the head clearance, on the visible side of the barrel.
  // Each branch carries a different flow, set by its chamber's gas mass.
  const port = head+powerGap/2, tee = right-coldGap/2, bend = -73;
  const passage = `M${p(port,rear+powerBore)}L${p(port,bend)}L${p(tee,bend)}L${p(tee,front,38)}`;
  const bypass = `M${left+hotGap/2} ${-displacerBore}V-38H${tee}`;
  const [tx,ty] = point(port,bend);
  const axle = `M${p(0,rear+9)}L${p(0,front-9)}`;
  const model = `    <g class="shaft-stand">
      ${line(`M${p(-168,front,-85)}L${p(0,front,-85)}L${p(0,-82,-85)}L${p(-117,-82,-85)}L${p(-117,rear,-85)}`,edge,5)}
      ${[-82,-27].map(y => `<path d="M${p(-12,y,-85)}L${p(0,y)}L${p(12,y,-85)}Z" fill="${fill}" stroke="${soft}" stroke-width="2"/>
        ${pin(...point(0,y),11,fill)}`).join("")}

      ${line(`M${p(-168,front,-85)}L${p(-168,front,-displacerBore)}M${p(-117,rear,-85)}L${p(-117,rear,-powerBore)}`,soft,8,'stroke-linecap="butt"')}
    </g>
    <g class="common-shaft">
      ${line(axle,paper,17)}${line(axle,soft,12)}${line(axle,ink,3)}
      ${[-82,-27].map(y=>pin(...point(0,y),10,fill)+pin(...point(0,y),6,soft)).join("")}
    </g>
    <g class="power-cylinder">
      ${shell(head,-104,rear,powerBore,pale,soft)}
      ${shell(head,xp-8,rear,powerBore,cold,cold,cool)}
      ${shell(xp-8,xp+7,rear,powerBore-1,fill,ink)}
      ${end(xp+7,rear,powerBore-1,ink,fill)}
      ${linkageView(cam,theta,rear,xp,cold)}
    </g>
    ${wheel(cam,theta,path.inertia)}
    <!-- A dashed centreline traces the hidden shaft through the spokes. -->
    ${line(axle,paper,5,'stroke-dasharray="4 6"')}${line(axle,ink,2,'stroke-dasharray="4 6"')}
    ${line(`M${p(0,0)}L${p(0,front-9)}`,ink,9)}
    <g class="displacer-tube">
      ${shell(left,right,front,displacerBore,pale,soft)}
      ${shell(left,displacer,front,displacerBore,hot,hot,warm)}
      ${shell(displacer+96,right,front,displacerBore,cold,cold,cool)}
      ${shell(displacer,displacer+96,front,displacerBore-1,fill,ink)}
      ${end(displacer+96,front,displacerBore-1,ink,fill)}
      ${line(`M${p(displacer+96,front)}L${p(xd,front)}`,ink,5)}
      ${end(right,front,displacerBore,soft)}
      ${pin(...point(right,front),6,fill)}
      <g class="regenerator" transform="${plane(0,front)}">
        ${line(bypass,soft,9)}${line(bypass,paper,6)}
        ${line(bypass,gas.flow>0 ? hot : cold,3,`stroke-dasharray="1 10" stroke-dashoffset="${phase}"`)}
        <rect x="-242" y="-46" width="40" height="16" rx="3" fill="${fill}" stroke="${ink}" stroke-width="1.5"/>
        ${repeat(6,i=>{
          const {active,full}=matrixCell(path,gas,6,i);
          const d=`M${-237+i*6} -43v10`;
          return line(d,soft,3,`opacity="${active}"`)+line(d,hot,3,`opacity="${full}"`);
        })}
        ${line(`M${-189-4*flow} -43l${6*flow} 5 ${-6*flow} 5`,ink,2.3)}
      </g>
    </g>
    <g class="transfer-duct">
      ${line(passage,soft,10)}${line(passage,pale,6)}
      ${line(passage,cold,3,`class="power-flow" stroke-dasharray="2 10" stroke-dashoffset="${fmt(gas.powerMass*150)}"`)}
      ${line(`M${p(tee,front,38)}L${p(tee,front,displacerBore)}`,soft,10)}
      ${line(`M${p(tee,front,38)}L${p(tee,front,displacerBore)}`,pale,6)}
      ${pin(...point(tee,front,38),5,cold)}
    </g>
    ${linkageView(cam,theta+lead,front,xd,hot)}
    <circle class="wheel-handle" transform="${plane(0,0)}" r="77" opacity="0" pointer-events="all"/>
    ${lamp(lampX,fmt(lampY+85),theta,flame)}
`;
  const body = camera ? benchFrame(cam,model,[
    [left,front,0,displacerBore], [right,front,0,displacerBore], [left+15,front,-85],
    [head,rear,0,powerBore], [-104,rear,0,powerBore], [-117,rear,-85],
    [-168,front,-85], [0,front,-85], [0,-82,-85], [-242,front,46], [tee,front,46],
    [0,0,0,77,"y"], [0,-9,0,77,"y"], [0,rear,0,r+9,"y"],
  ],[
    ["Hot end · "+path.hot+" K",hot], ["Power piston · "+path.cold+" K",cold],
    ["Displacer lead · "+path.lead+"°",ink], ["Flywheel · "+rpm,ink],
  ]) : model + `    <g class="machine-labels">
      ${text(72,23,"Power piston",cold,19)}
      ${text(72,48,path.cold+" K",ink,19)}
      ${line(`M134 24H${depth ? px : 168}V${py}H${px}`,soft,1.5)}
      ${text(depth?52:116,83,"Gas duct",cold)}
      ${line(`M${depth?94:158} 81L${tx-22} ${ty}H${tx-7}`,soft,1.5)}
      ${text(depth?56:54,depth?119:105,"Hot end",hot,18)}
      ${text(depth?56:54,depth?142:128,path.hot+" K",ink,19)}
      ${line(`M${dx} ${dy}V${guide-9}H155`,soft,1.5)}
      ${text(155,guide+15,"Displacer",hot,19)}
      ${line(`M${wx} ${wy+4}V${guide-10}`,soft,1.5)}
      ${text(391,guide+13,"Flywheel",soft,18)}
      ${text(391,guide+40,rpm,ink,22)}
      ${text(155,guide+40,"Lead "+path.lead+"°",ink,20)}
    </g>
`;
  return `<g class="gamma-engine" text-anchor="middle" stroke-linejoin="round" stroke-linecap="round">
    <desc id="heat-description">Gamma Stirling engine. Displacer leads the power piston by ${path.lead}°. One shared flywheel at ${rpm}. Hot end ${path.hot} K, cold end ${path.cold} K.</desc>
    ${body}
  </g>`;
}
