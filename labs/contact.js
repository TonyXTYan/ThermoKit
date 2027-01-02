import { randomFrom } from "./kit/run.js";
import { scene, projectionCamera, isoPitch, ink, soft, paper, hot, cold, label, stroke, round } from "./space.js";
import { substances, rms } from "../js/bodies.js";
import { links, perMole, flight } from "../js/heat-flow.js";
import { wallAtoms } from "../js/atoms.js";
import { measuring } from "./contact-plot.js";
import { kelvins } from "./contact-values.js";
import { carried } from "./hand-tools.js";

// Orange is always body A, and blue is always body B. The thermometer and everything that
// belongs to both is in the colour of the text.
export const tone = [hot,cold];
const front = {yaw:-45, pitch:-isoPitch, perspective:false};
const middle = 140, centres = [115,395];
const square = [[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,0,-1]];
const corners = Array.from({length:8}, (_,i) => [i&1 ? 1:-1, i&2 ? 1:-1, i&4 ? 1:-1]);
const tracks = [43, 89].map(seed => {
  const random = randomFrom(seed);
  const normal = () => Math.sqrt(-2*Math.log(1-random())) * Math.cos(2*Math.PI*random());
  return Array.from({length:120}, () => [0,1,2].map(() => [2*random(),normal()]));
});
const bounce = x => 1 - Math.abs(x - 4*Math.floor(x/4) - 2);
const swing = .3; // seconds that a spin takes to swing round
const minus = text => text.replace("-","−");

// A cell about its own centre. In 2D every path lies in the xz plane.
function chamber(c, centre, side, planar, perspective) {
  c.fit(planar ? square : corners, 204, 168, centre, middle);
  const colour = tone[side];
  if (planar) return { edge:c.pt(square[side ? 0 : 1])[0], svg:c.line(square,colour,2,colour,'fill-opacity=".05"') };
  const edges = [], faces = [], crossings = [];
  for (const [i,p] of corners.entries()) for (let axis=0; axis<3; axis++) {
    const j = i ^ (1<<axis);
    if (i >= j) continue;
    // Meet the silhouette at the height of the link, whichever way the cell is turned.
    const [x,y] = c.pt(p), [u,v] = c.pt(corners[j]);
    if ((y<middle)!==(v<middle)) crossings.push(x+(u-x)*(middle-y)/(v-y));
    const visible = p.some((value,k) => k !== axis && value*c.eye[k] > (perspective ? 1/7 : 0));
    edges.push(c.line([p,corners[j]], colour, visible ? 1.8 : 1.1, "none", visible ? "" : 'stroke-dasharray="4 5" opacity=".7"'));
  }
  for (let axis=0; axis<3; axis++) {
    const a = 1<<((axis+1)%3), b = 1<<((axis+2)%3), i = c.eye[axis] > 0 ? 1<<axis : 0;
    faces.push(c.line([i,i+a,i+a+b,i+b].map(k=>corners[k]),"none",0,colour,'fill-opacity="'+[.04,.02,.07][axis]+'"'));
  }
  return { edge:round((side ? Math.min : Math.max)(...crossings)), svg:faces.join("")+edges.join("") };
}
const dot = ([x,y], r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;

// What is in a cell: atoms and molecules that fly about, or the atoms of a solid, which
// stay near their places and swing further when it is hot.
function contents(c, side, given, f, planar) {
  // With hidden temperatures every body moves as it would at 400 K, or its speed would tell.
  const hidden = f.params?.show==="hidden", body = hidden ? { ...given, T:400 } : given;
  const { kind } = substances[body.key], count = Math.round(body.n*perMole), colour = tone[side];
  const put = p => c.pt(planar ? [p[0],0,p[2]] : p);
  if (kind==="solid") {
    // A block of one density that stands on the floor, so more copper makes a taller one.
    const across = planar ? 11 : 4, gap = planar ? .165 : .235, swing = .22*gap*Math.sqrt(body.T/1000), at = k => (k-(across-1)/2)*gap;
    const sites = Array.from({length:count},(_,i) => planar ? [at(i%across),0,-.9+Math.floor(i/across)*gap] : [at(i%across),at(Math.floor(i/across)%across),-.88+Math.floor(i/across/across)*gap]);
    return sites.map((site,i) => [put(site.map((x,k) => x+swing*Math.sin(f.t*(7+.9*((i*5+k*3)%7))+i*2.4+k*1.9))),site.reduce((sum,x,k) => sum+x*c.eye[k],0)])
      .sort((a,b) => planar ? 0 : a[1]-b[1]).map(([[x,y]]) => `<circle cx="${x}" cy="${y}" r="${planar ? 5 : 5.6}" fill="${colour}" stroke="${paper}" stroke-width="1.2"/>`).join("");
  }
  if (kind==="spins") {
    // Spins that point up, along the field, are faint. Those that point down hold the energy. One that flips swings round.
    const across = planar ? 11 : 5, gap = planar ? .165 : .39, at = k => (k-(across-1)/2)*gap, long = planar ? .062 : .13, { down, at:since } = body.spins;
    return Array.from({length:count},(_,i) => {
      const site = planar ? [at(i%across),0,-.88+Math.floor(i/across)*gap] : [at(i%across),at(Math.floor(i/across)%across),-.8+Math.floor(i/across/across)*gap];
      const gone = since[i]<0 ? 1 : Math.min(1,Math.max(0,(f.t-since[i])/swing)), turn = down[i] ? gone : 1-gone, angle = Math.PI*turn*turn*(3-2*turn), u = long*Math.sin(angle), v = long*Math.cos(angle);
      const [x,y] = put([site[0]-u,site[1],site[2]-v]), [p,q] = put([site[0]+u,site[1],site[2]+v]), size = Math.hypot(p-x,q-y) || 1, a = 4.4*(p-x)/size, b = 4.4*(q-y)/size, w = .7;
      return stroke(`M${x} ${y}L${p} ${q}M${round(p-a+w*b)} ${round(q-b-w*a)}L${p} ${q} ${round(p-a-w*b)} ${round(q-b+w*a)}`,colour,round(1.6+.8*turn),"none",turn>=1 ? "" : `opacity="${(.45+.55*turn).toFixed(2)}"`);
    }).join("");
  }
  const pace = flight(rms(body.key,body.T,f.dims),f.dims), way = hidden ? pace*f.t : f.way[side], tail = .055*pace;
  return tracks[side].slice(0,count).map((track,i) => {
    const at = d => put(track.map(([x,v])=>.955*bounce(x+v*d)));
    const [x,y] = at(way), trail = stroke("M"+at(way-tail).join(" ")+"L"+x+" "+y,colour,2,"none",'opacity=".35"');
    if (kind!=="pairs") return trail+dot([x,y],3.3);
    const a = i*1.7+way*track[1][1]*1.5, u = 3.1*Math.cos(a), v = 3.1*Math.sin(a);
    return trail+dot([round(x-u),round(y-v)],2.7)+dot([round(x+u),round(y+v)],2.7);
  }).join("");
}

// The names and the numbers of a body. A hidden temperature shows what was measured.
export function named(f, side) {
  const body = f[side ? "b" : "a"], hidden = f.params?.show==="hidden";
  const T = hidden ? "? K" : kelvins(body.T)+" K";
  return { body, hidden, T, name:(side ? "B · " : "A · ")+substances[body.key].name,
    under:hidden ? body.seen===null ? "Not measured yet" : "Measured "+body.seen.toFixed(0)+" K" : "U = "+(body.U/1000).toFixed(2)+" kJ"+(Math.abs(body.gained)<5 ? "" : ` (${body.gained>0 ? "+" : "−"}${Math.abs(body.gained/1000).toFixed(2)})`) };
}
const watts = q => { const a = Math.abs(q); return a>=99.95 ? a.toFixed(0) : a>=9.995 ? a.toFixed(1) : a>=.0995 ? a.toFixed(2) : a.toPrecision(1); };
export const flowText = q => watts(q)+" J/s";

// A glass tube with a bulb. Its liquid goes from 100 K at the bulb to 1000 K at the top.
function thermometer(x, y, T, words) {
  const top = y-96, level = y-13-76*Math.min(1,Math.max(0,(T-100)/900));
  return `<g class="probe" style="cursor:grab"><title>Drag the thermometer to a body, or away</title><rect x="${x-22}" y="${top-8}" width="44" height="124" fill="transparent"/>`
    + `<path d="M${x-7} ${y-10}V${top+7}a7 7 0 0 1 14 0V${y-10}" fill="${paper}" stroke="${ink}" stroke-width="2"/>`
    + stroke(`M${x} ${y}V${round(level)}`,ink,5)+`<circle cx="${x}" cy="${y}" r="12" fill="${ink}"/></g>`+words;
}
export const probeHome = [255,278];
const probeAt = { a:[58,212], b:[338,212], off:probeHome };
/** The body at a place in the picture, for a thermometer that is let go there or a tool that is held to it. */
export const bodyAt = (x, y) => y>40 && y<235 && Math.abs(x-centres[0])<100 ? "a" : y>40 && y<235 && Math.abs(x-centres[1])<100 ? "b" : "off";

function linked(f, a, b) {
  const { joined, link } = f, hidden = f.params?.show==="hidden", gap = joined ? "" : `<path d="M238 ${middle-13}v26M272 ${middle-13}v26" stroke="${ink}" stroke-width="3"/>`;
  const body = joined ? `<rect x="${a}" y="${middle-9}" width="${round(b-a)}" height="18" fill="var(--trough)" stroke="${soft}" stroke-width="1.6"/>`
    : `<path d="M${a} ${middle-9}H238v18H${a}ZM272 ${middle-9}H${b}v18H272Z" fill="var(--trough)" stroke="${soft}" stroke-width="1.6"/>`;
  const way = f.flow>0 ? 1 : -1, moving = joined && !f.still && !hidden;
  const arrow = moving ? `<g transform="translate(255 ${middle}) scale(${way} 1)">`+stroke("M-24 0H24m-8 -6 8 6 -8 6",ink,2.8)+"</g>" : "";
  const above = !joined ? "" : hidden ? "?" : f.still ? "No net" : flowText(f.flow), below = !joined ? "Apart" : f.still && !hidden ? "flow" : links[link].name;
  return `<g class="link" style="cursor:pointer"><title>${joined ? "Take the link away" : "Join them"}</title><rect x="212" y="${middle-46}" width="86" height="92" fill="transparent"/>${body}${gap}${arrow}`
    + label(255,middle-20,above,ink,17)+label(255,middle+32,below,soft,17)+"</g>";
}

// Both cells side by side, each with its own temperature, and the link between them.
function cells(f) {
  const planar = f.dims===2, projection = planar ? front : f.camera ?? front;
  const sides = [0,1].map(side => {
    const c = scene(projection,[0,0,0],7), box = chamber(c,centres[side],side,planar,projection.perspective), { body, name, T, under } = named(f,side);
    return { edge:box.edge, svg:'<g class="contact-cell">'+box.svg+`<g fill="${tone[side]}">${contents(c,side,body,f,planar)}</g>`
      + label(centres[side],19,name,tone[side],20)+label(centres[side],46,T,ink,25)+label(centres[side],262,under,soft,18)+(body.spins && f.params?.show!=="hidden" ? label(centres[side],285,`${body.spins.down.reduce((a,b) => a+b,0)} of ${body.spins.down.length} spins down`,tone[side],16) : "")+"</g>" };
  });
  const { at, T } = f.probe, held = f.held, [x,y] = held ?? probeAt[at];
  const reading = T.toFixed(1)+" K", words = held ? "" : at==="off" ? label(277,284,reading,ink,18,"start") : label(centres[at==="a" ? 0 : 1],289,"Thermometer "+reading,ink,19);
  return sides[0].svg+sides[1].svg+linked(f,sides[0].edge,sides[1].edge)+(measuring(f) ? thermometer(x,y,T,words) : "");
}

const around = planar => planar ? [[0,0,0],[2,0,0],[2,0,1],[0,0,1]] : Array.from({length:8},(_,i) => [i&1 ? 2:0,i&2 ? 1:0,i&4 ? 1:0]);
/** Where each simulated atom is in the picture. */
function placing({ dims, places:at, camera }) {
  const planar = dims===2, c = scene(planar ? front : camera ?? front,planar ? [1,0,.5] : [1,.5,.5],9);
  c.fit(around(planar),400,196,255,154);
  return Object.assign(i => c.pt(planar ? [at[2*i],0,1-at[2*i+1]] : [at[3*i],at[3*i+1],1-at[3*i+2]]),{ c });
}
const reach = 46; // how far from its tip a tool still touches an atom
/** What a tool held at (x, y) works on: a whole body, or the simulated atoms near it. */
export function under(f, x, y) {
  if (!f.small) { const at = bodyAt(x,y); return at==="off" ? null : { side:at==="a" ? 0 : 1 }; }
  if (!(y>40 && y<275 && x>35 && x<475)) return null;
  const pt = placing(f), who = [];
  for (let i=0;i<f.count[0]+f.count[1];i++) { const [u,v] = pt(i); if (Math.hypot(u-x,v-y)<reach) who.push(i); }
  return { who };
}
export const spots = f => f.small ? [[145,160],[365,160]] : [[centres[0],150],[centres[1],150]];

// The simulated atoms: two boxes side by side, with the atoms of the wall between them.
function simulated(f) {
  const { dims, places:at, count } = f, planar = dims===2, pt = placing(f);
  const bounds = around(planar);
  const { c } = pt;
  const faces = [0,1].map(side => {
    const q = bounds.map(([x,...rest]) => [side+x/2,...rest]);
    if (planar) return c.line([...q,q[0]],tone[side],2,tone[side],'fill-opacity=".05"');
    return q.flatMap((p,i) => [1,2,4].filter(k => !(i&k)).map(k => c.line([p,q[i|k]],tone[side],1.5))).join("");
  }).join("");
  const r = planar ? [3.4,4.6] : [3.2,4.3], depth = i => planar ? 0 : at[3*i]*c.eye[0]+at[3*i+1]*c.eye[1]+(1-at[3*i+2])*c.eye[2];
  const all = Array.from({length:count[0]+count[1]+wallAtoms(dims)},(_,i) => i);
  if (!planar) all.sort((i,j) => depth(i)-depth(j));
  const atoms = all.map(i => {
    const side = i<count[0] ? 0 : i<count[0]+count[1] ? 1 : 2, [x,y] = pt(i);
    return `<circle cx="${x}" cy="${y}" r="${side===2 ? planar ? 7 : 5.5 : r[f[side ? "b" : "a"].key==="helium" ? 0 : 1]}" fill="${side===2 ? f.joined ? soft : "var(--trough)" : tone[side]}"${side===2 ? ` stroke="${soft}" stroke-width="1.5"` : ""}/>`;
  }).join("");
  const words = [0,1].map(side => { const { name, T } = named(f,side), x = side ? 365 : 145;
    return label(x,19,name,tone[side],20)+label(x,45,T,ink,24); }).join("");
  return faces+`<g class="link" style="cursor:pointer"><title>${f.joined ? "Hold the wall still" : "Let go of the wall"}</title><rect x="235" y="52" width="40" height="206" fill="transparent"/></g>`
    + `<g pointer-events="none">${atoms}${ring(f,pt)}</g>`+words+label(255,293,f.joined ? "Wall free to move" : "Wall held still",soft,18);
}

// A ring around the atom that the One atom plot follows.
function ring(f, pt) {
  const which = f.plot==="one" ? ["a","b","wall"].indexOf(f.params?.one) : -1;
  if (which<0) return "";
  const [x,y] = pt(f.lone.ones[which].i);
  return `<circle class="watched" cx="${x}" cy="${y}" r="11" fill="none" stroke="${ink}" stroke-width="2.4"/>`;
}
export function describe(f) {
  const [a,b] = [0,1].map(side => named(f,side)), says = ({ name, T, hidden, body }) => name+" "+(hidden ? body.seen===null ? "hidden temperature" : "measured "+body.seen.toFixed(0)+" K" : T);
  const between = !f.joined ? "Apart" : f.params?.show==="hidden" ? "Joined" : f.small ? "Joined by a wall of atoms" : f.still ? "Joined, no net heat flow" : `Joined, ${flowText(f.flow)} from ${f.flow>0 ? "A to B" : "B to A"}`;
  return minus(`${f.dims}D. ${says(a)}. ${says(b)}. ${between}.`)+(!measuring(f) ? "" : ` Thermometer ${f.probe.at==="off" ? "away" : "in "+f.probe.at.toUpperCase()}, ${f.probe.T.toFixed(1)} K.`);
}
export function contactStage(f) {
  // A slide says nothing of a camera, and the page none for the flat view.
  const frame = { ...f, camera:"camera" in f ? f.camera : projectionCamera(true) };
  return '<g stroke-linecap="round" stroke-linejoin="round"><desc id="heat-description">'+describe(f)+"</desc>"+(f.small ? simulated : cells)(frame)+(f.tool ? carried(f.tool,f.t) : "")+"</g>";
}
