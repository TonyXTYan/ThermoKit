import { scene, rpmText, circle, cameraState, isoPitch, repeat, ink, soft, wall, hot, cold } from "./space.js";
import { linkage } from "../js/gamma.js";
import { runningGear, callout, stageOf } from "./running-gear.js";
import { matrixCell, reservoirTint } from "./piston-response.js";
import { shards } from "./shards.js";
import { lit } from "./bulb.js";

// One drawing for every view, as for the pancake engine. Both cylinders point
// at the shaft, so both rods end on the crank at the wheel's hub. The power
// cylinder is tilted until the head stands right above the cold end of the
// displacer tube. One straight pipe then joins the two.
const { radius:r, powerRod, displacerRod, powerBore, displacerBore, hotGap, coldGap, powerGap } = linkage;
const tilt = 40*Math.PI/180, across = [-Math.cos(tilt),Math.sin(tilt)];
const middle = 9, front = 18; // the planes of the displacer and of the power piston
const length = 96, body = displacerBore-5; // the displacer. Air passes through the gap round it
const right = -146, left = right-length-2*r-hotGap-coldGap, rim = 77, ground = -85;
const head = powerRod+r+8+powerGap, mouth = 104; // distances from the shaft
const along = (distance,side=0) => [across[0]*distance-across[1]*side,front,across[1]*distance+across[0]*side];
const port = right-coldGap/2, lamp = left+15;
const join = (-port-powerBore*Math.sin(tilt))/Math.cos(tilt), y = 14; // where the pipe meets the barrel
const low = [port,y,displacerBore-2], high = [port,y,across[1]*join-powerBore*Math.cos(tilt)+1];
// Where the rods and the pipe are at one moment, as [x, z] in the plane of each.
export function layout(gas,lead) {
  const pinAt = a => [r*Math.cos(a),-r*Math.sin(a)], flat = ([x,,z]) => [x,z];
  return {
    power: {y:front, wrist:flat(along(powerRod+r-2*r*gas.power)), pin:pinAt(Math.PI+tilt+gas.angle)},
    displacer: {y:middle, wrist:[-displacerRod-r+2*r*gas.displacer,0], pin:pinAt(Math.PI+gas.angle+lead*Math.PI/180)},
    pipe: {low:flat(low), high:flat(high)}, tube: {left,right},
    cylinder: {axis:across, head, crown:powerRod+r+8},
  };
}
const bounds = [...circle([left,middle,0],0,displacerBore),...circle([0,0,0],1,rim),...circle([0,0,0],1,rim).map(([x,,z])=>[x,-9,z]),
  along(head,powerBore),along(head,-powerBore),[lamp,middle,ground],[0,-22,ground],[20,-22,ground],[rim+24,30,ground]];

const bulbAt = [rim+14,30,ground];
export function gammaSpace(f) {
  const {path,gas:g} = f, flat = !f.camera, burst = f.broken ?? {};
  const c = scene(f.camera ?? {yaw:0,pitch:-isoPitch,perspective:false},[-110,middle,10],705,flat ? 0 : -23);
  c.fit(bounds,476,232,255,158);
  const {line,tube,barrel,pin,ring} = c, k = c.zoom();
  const {warm,cool,flame} = reservoirTint(path);
  const lead = path.lead*Math.PI/180;
  const {wheel,stand,handle,link} = runningGear(c,{flat,rim,throwRadius:r,spin:g.angle,inertia:path.inertia,ground,hub:31});
  const bar = (pts,width=7) => line(pts,ink,width*k)+line(pts,wall,(width-3)*k);

  // --- the displacer in its tube, with the flame under the hot end
  const near = left+hotGap+2*r*g.displacer, far = near+length, wrist = far+displacerRodEnd;
  const bore = (a,b,R,tone,fill,alpha,face) => barrel([a,middle,0],[b,middle,0],R,tone,fill,alpha,face);
  const inward = g.flow>0; // towards the hot end
  const gap = (displacerBore+body)/2, hotSpot = (left+near)/2, coldSpot = (far+right)/2;
  const ways = [1,-1].map(side => {
    const way = [[coldSpot,middle,side*8],[coldSpot,middle,side*gap],[hotSpot,middle,side*gap],[hotSpot,middle,side*8]];
    const run = inward ? way : way.reverse(), half = [(near+far)/2+(inward ? -9 : 9),middle,side*gap];
    return line(run,ink,2,"none",'opacity=".35"')+
      line(run,ink,2.4,"none",`stroke-dasharray="2 8" stroke-dashoffset="${(inward ? -1 : 1)*Math.round(g.hotMass*300)}"`)+
      c.arrow(run[1],half,ink,7);
  }).join("");
  const cells = repeat(6,i => {
    const {active,full} = matrixCell(path,g,6,i), x = near+13+i*14, pts = [[x,middle,-11],[x,middle,11]];
    return line(pts,wall,4,"none",`opacity="${active}"`)+line(pts,hot,4,"none",`opacity="${full}"`);
  });
  const tubeParts = `<g class="displacer-tube">
    ${"hot" in burst ? "" : bore(left,near,displacerBore,hot,hot,warm)}${bore(far,right,displacerBore,cold,cold,cool)}
    ${"hot" in burst ? "" : bore(left,right,displacerBore,soft,wall,.2)}
    ${bore(near,far,body,ink,wall,1,wall)}${bore(near,far,body,ink,soft,.5)}<g class="regenerator">${cells}</g>
    ${line([[far,middle,0],[wrist,middle,0]],ink,3.6*k)}${bore(right-2,right+5,7,ink,wall,1,wall)}${ways}</g>`;
  const feet = bar([[-196,middle,-displacerBore],[-196,middle,ground]])+bar([[-262,middle,-displacerBore],[-262,middle,ground]]);
  const burner = `<g class="spirit-lamp">${tube([lamp,middle,ground],[lamp,middle,ground+14],2,17,12,ink,wall,1)}
    ${line([[lamp,middle,ground+14],[lamp,middle,ground+20]],ink,4*k)}
    <g class="flame">${line([[lamp-9,middle,ground+21],[lamp-5,middle,ground+21+15*flame],[lamp,middle,ground+21+28*flame],[lamp+6,middle,ground+21+13*flame],[lamp+9,middle,ground+21],[lamp-9,middle,ground+21]],hot,2,hot)}</g></g>`;

  // --- the power cylinder, which points at the shaft too
  const at = powerRod+r-2*r*g.power, crown = at+8;
  const lying = (a,b,R,tone,fill,alpha,face) => barrel(along(a),along(b),R,tone,fill,alpha,face);
  const out = g.powerFlow>=0, between = t => low.map((x,i)=>x+(high[i]-x)*t);
  const pipe = `<g class="transfer-duct">${barrel(low,high,5,ink,wall,1)}${barrel(low,high,5,ink,cold,.55)}
    ${barrel([port,y,displacerBore-3],[port,y,displacerBore+3],8,ink,wall,1,wall)}
    ${c.arrow(between(out ? .2 : .8),between(out ? .62 : .38),ink,7)}</g>`;
  const power = `<g class="power-cylinder">${"cold" in burst ? "" : lying(crown,head,powerBore,cold,cold,cool)+lying(mouth,head,powerBore,soft,wall,.25)}
    ${lying(at-7,crown,powerBore-1,ink,wall,1,wall)}</g>${link(along(at),Math.PI+tilt+g.angle,front,cold)}`;

  const [px,,pz] = along(mouth+10,powerBore-3), post = bar([[px,-6,pz],[px,-6,ground]]);
  const base = `<g class="shaft-stand">${line([[px,-6,ground],[px,middle,ground]],soft,4*k)}${line([[-262,middle,ground],[0,middle,ground],[0,-22,ground]],soft,4*k)}
    ${line([[-22,-22,ground],[22,-22,ground]],soft,4*k)}</g>`;
  const model = `<g class="gamma-engine">${base}${c.order([[[0,-22,0],stand],[[0,-4,0],post],[[0,0,0],wheel],...lit(c,f,bulbAt,[20,-22,ground]),
    [[0,middle,0],feet+burner+tubeParts+link([wrist,middle,0],Math.PI+g.angle+lead,middle,hot)],[[0,front,0],pipe+power]])}${handle}${Object.entries(burst).map(([side,seconds]) => shards(c,seconds,side,side==="hot" ? { a:[left,middle,0], b:[right,middle,0], radius:displacerBore, ground } : { a:along(mouth), b:along(head), radius:powerBore, ground })).join("")}</g>`;
  const rpm = rpmText(g.rpm,4);
  const notes = callout(c,13,96,"Air pipe",[port-5,y,(low[2]+high[2])/2])+callout(c,13,flat ? 128 : 126,"Displacer",[near+24,middle,body-4]);
  const spots = { flames:[[lamp,middle,ground+34]], hot:[hotSpot,middle,0], cold:[coldSpot,middle,0], power:along((crown+head)/2), regenerator:[(near+far)/2,middle,0],
    source:[lamp,middle,ground+34], sink:[right,middle,-displacerBore], work:[0,4,0], bulb:[bulbAt,10*k,c], rim,
    torch:[left+38,middle,-displacerBore], ice:along((head+mouth)/2,-powerBore) };
  return { c, model, notes, spots, labels:[["Power piston · "+path.cold+" K",cold],["Flywheel · "+rpm,ink],["Hot end · "+path.hot+" K",hot],["Displacer lead · "+path.lead+"°",ink]],
    description:`Gamma Stirling engine. Displacer leads the power piston by ${path.lead}°. One shared flywheel at ${rpm.trim()}. Hot end ${path.hot} K, cold end ${path.cold} K` };
}
// From the cold face of the displacer to its wrist pin.
const displacerRodEnd = -displacerRod-r-(left+hotGap+length);

export const gammaStage = frame => stageOf(gammaSpace,{...frame,camera:frame.camera ?? (frame.depth ? cameraState(0,0,false) : undefined)});
