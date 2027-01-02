import { torques, settingKeys } from "../js/live-engine.js";
import { rpmText, room } from "./space.js";

// Plots of the engine that runs by itself: its speed since the push, the torques
// that decide the speed, and the settings at which it runs at all.
const left = 82, right = 484, top = 48, base = 254;
const round = n => Number(n.toFixed(2));
const text = (x, y, value, anchor = "middle", more = "") => `<text x="${x}" y="${y}" text-anchor="${anchor}" ${more}>${value}</text>`;
const small = path => path.drive !== "gamma";
const nice = span => { const p = 10**Math.floor(Math.log10(span)); return p*[1,2,2.5,5,10].find(k => p*k>=span); };
const ticks = (most, count=4) => { const step = nice(most/count), out = []; for (let v=0;v<=most*1.0001;v+=step) out.push(Number(v.toPrecision(6))); return out; };

function axes(xs, ys, x, y, across, up) {
  return `<g font-size="17" fill="currentColor">${xs.map(v => `<path d="M${x(v)} ${top}V${base}" stroke="var(--grid)"/>${text(x(v),base+22,v)}`).join("")}
    ${ys.map(v => `<path d="M${left} ${y(v)}H${right}" stroke="var(--grid)"/>${text(left-10,y(v)+6,v,"end")}`).join("")}</g>
    <g font-size="18" fill="var(--ink)">${text((left+right)/2,305,across)}<g transform="translate(18 151) rotate(-90)">${text(0,0,up)}</g></g>
    <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>`;
}
const head = (a, b) => `<g fill="var(--ink)" font-size="19" font-weight="500">${text(18,25,a,"start")}${text(right,25,b,"end")}</g>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="var(--accent)" opacity=".17"/><circle class="live-marker" cx="${x}" cy="${y}" r="6" fill="var(--accent)" stroke="var(--paper)" stroke-width="2"/>`;

export function speedHistory({ live, gas }) {
  const now = live.seconds, points = [...live.history,[now,live.stalled && live.t>=live.path.end ? 0 : gas.rpm]];
  const long = nice(Math.max(2,now*1.05)), high = nice(1.12*Math.max(...points.map(p => p[1])));
  const x = v => round(left+(right-left)*v/long), y = v => round(base-(base-top)*v/high);
  return `${head(`${room(now.toFixed(1),5)} s after the push`,live.stalled && live.t>=live.path.end ? "Stopped" : rpmText(gas.rpm))}
    ${axes(ticks(long),ticks(high),x,y,"Time of the engine (s)","Speed (rpm)")}
    <path class="speed-history" d="M${points.map(p => x(p[0])+" "+y(p[1])).join("L")}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round"/>
    ${dot(x(now),y(points.at(-1)[1]))}`;
}

// The same settings give the same curves, so work them out once.
const curves = new Map();
const signature = (p, skip = []) => JSON.stringify(Object.entries(p).filter(([key]) => !skip.includes(key)));
function curve(p, rated) {
  const key = signature(p,["push"]);
  if (!curves.has(key)) {
    if (curves.size>40) curves.clear();
    const sample = most => torques(p,Array.from({length:17},(_,i) => most*(i+.35)/16.35));
    // Go far enough to show where the air no longer keeps up.
    let list = sample(2*rated);
    if (list.at(-1).air>list.at(-1).friction+list.at(-1).generator) list = sample(5*rated);
    curves.set(key,list);
  }
  return curves.get(key);
}
// Speeds at which the two torques are equal, and whether the engine comes back to them.
export function meetings(list) {
  const spare = list.map(s => s.air-s.friction-s.generator), out = [];
  for (let i=1;i<list.length;++i) if (spare[i-1]*spare[i]<0) {
    const f = spare[i-1]/(spare[i-1]-spare[i]);
    out.push({ rpm:list[i-1].rpm+f*(list[i].rpm-list[i-1].rpm), torque:list[i-1].air+f*(list[i].air-list[i-1].air), steady:spare[i]<0 });
  }
  return out;
}
export function torqueChart({ path, params }) {
  const now = path.meanRpm; // over this turn, as the torques are
  const list = curve(params,{gamma:900,pancake:200,syringes:400}[path.drive]), scale = small(path) ? 1e3 : 1, unit = small(path) ? "mN·m" : "N·m";
  const far = list.at(-1).rpm, high = nice(1.1*scale*Math.max(...list.map(s => Math.max(s.air,s.friction+s.generator))));
  const x = v => round(left+(right-left)*Math.min(v,far)/far), y = v => round(base-(base-top)*Math.max(0,Math.min(1,v/high)));
  const line = f => list.map(s => x(s.rpm)+" "+y(scale*f(s))).join("L"), meet = meetings(list), rest = meet.findLast(m => m.steady);
  return `${head(rest ? `Balance at ${Math.round(rest.rpm)} rpm` : "No balance, so it stops",`Now ${rpmText(now)}`)}
    ${axes(ticks(far),ticks(high),x,y,"Speed (rpm)",`Mean torque (${unit})`)}
    <g fill="none" stroke-width="3" stroke-linejoin="round"><path class="air-torque" d="M${line(s => s.air)}" stroke="var(--accent)"/>
      <path class="drag-torque" d="M${line(s => s.friction+s.generator)}" stroke="var(--blue)" stroke-dasharray="9 5"/>
      <path class="rub-torque" d="M${line(s => s.friction)}" stroke="var(--soft)" stroke-width="1.8" stroke-dasharray="2 5"/></g>
    <path d="M${x(now)} ${top}V${base}" stroke="var(--ink)" stroke-dasharray="5 4" stroke-width="1.6" opacity=".7"/>
    ${meet.map(m => `<circle cx="${x(m.rpm)}" cy="${y(scale*m.torque)}" r="6.5" fill="${m.steady ? "var(--ink)" : "var(--paper)"}" stroke="var(--ink)" stroke-width="2"><title>${m.steady ? "Comes back to" : "Needs more than"} ${Math.round(m.rpm)} rpm</title></circle>`).join("")}`;
}

// What the map can have along its bottom.
export const acrossKeys = { load:["Load","Generator load (%)",0,90], friction:["Friction","Friction (% of usual)",20,300], film:["Heat","Heat transfer (% of usual)",25,300],
  regeneration:["Recovery","Heat recovered (%)",0,100], lead:["Lead","Lead (°)",60,120] };
const columns = 13, rows = 15;
export function mapPlan(p, across, limits) {
  const [,,a,b] = acrossKeys[across], [lo,hi] = limits;
  return { values:Array.from({length:columns},(_,i) => a+(b-a)*i/(columns-1)), temperatures:Array.from({length:rows},(_,i) => lo+(hi-lo)*i/(rows-1)),
    key:signature(p,[across,settingKeys(p.drive)[0]])+across };
}
const place = (map) => {
  const [a,b] = [map.values[0],map.values.at(-1)], [lo,hi] = [map.temperatures[0],map.temperatures.at(-1)];
  return { x:v => round(left+(right-left)*(v-a)/(b-a)), y:T => round(base-(base-top)*(Math.min(T,hi)-lo)/(hi-lo)),
    value:x => a+(b-a)*(x-left)/(right-left), temperature:y => lo+(hi-lo)*(base-y)/(base-top) };
};
// The settings at a point of the picture, or nothing outside the axes.
export function settingsAt(map, px, py) {
  if (px<left-8 || px>right+8 || py<top-8 || py>base+8) return null;
  const at = place(map), hold = (v,list) => Math.min(list.at(-1),Math.max(list[0],v));
  return { value:hold(at.value(px),map.values), temperature:hold(at.temperature(py),map.temperatures) };
}
export function mapChart({ map, params }) {
  const { x, y } = place(map), { columns:list, temperatures } = map, hot = params[settingKeys(params.drive)[0]], here = params[map.across];
  const wide = (right-left)/(map.values.length-1), tall = (base-top)/(temperatures.length-1), ceiling = temperatures.at(-1);
  const fastest = Math.max(1,...list.flatMap(c => c.speeds));
  // The lines cut the lowest cells to size, so carry their colour down to the axis.
  const filled = c => c.speeds.map((rpm,j) => rpm || c.speeds.find(v => v) || 0);
  const cells = list.map(c => filled(c).map((rpm,j) => rpm ? `<rect x="${round(x(c.value)-wide/2)}" y="${round(y(temperatures[j])-tall/2)}" width="${round(wide)}" height="${round(tall)}" opacity="${round(.16+.74*rpm/fastest)}"/>` : "").join("")).join("");
  // Between the two lines the engine keeps running but does not start.
  const top1 = c => y(Math.min(c.start,ceiling)), low = c => y(Math.min(c.keep,ceiling));
  const path = f => list.map((c,i) => (i ? "L" : "M")+x(c.value)+" "+f(c)).join("");
  const band = list.length>1 ? `${path(top1)}L${list.toReversed().map(c => x(c.value)+" "+low(c)).join("L")}Z` : "";
  const below = list.length>1 ? `${path(low)}L${x(list.at(-1).value)} ${base}L${x(list[0].value)} ${base}Z` : "";
  const column = list.reduce((a,c) => !a || Math.abs(c.value-here)<Math.abs(a.value-here) ? c : a,null);
  const state = !column || !map.done ? "Working it out…" : hot>=column.start ? "Starts and runs" : hot>=column.keep ? "Runs, but will not start" : "Stops";
  const some = list.filter(c => c.start<=ceiling), [name] = acrossKeys[map.across];
  const xs = map.across==="lead" ? [60,75,90,105,120] : ticks(map.values.at(-1),4).filter(v => v>=map.values[0]), first = temperatures[0], step = nice((ceiling-first)/5), ys = [];
  for (let T=Math.ceil(first/step)*step;T<=ceiling;T+=step) ys.push(T);
  return `<defs><clipPath id="map-area"><rect x="${left}" y="${top}" width="${right-left}" height="${base-top}"/></clipPath>
      <pattern id="map-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--paper)"/><path d="M0 0V7" stroke="var(--blue)" stroke-width="4"/></pattern></defs>
    ${head(state,`${Math.round(hot)} K · ${name} ${Math.round(here)}${map.across==="lead" ? "°" : "%"}`)}
    <g clip-path="url(#map-area)"><g fill="var(--accent)" shape-rendering="crispEdges">${cells}</g>
      <path class="stall-area" d="${below}" fill="var(--trough)"/><path class="keep-area" d="${band}" fill="url(#map-hatch)"/>
      <path class="start-line" d="${path(top1)}" fill="none" stroke="var(--ink)" stroke-width="2.6"/><path class="keep-line" d="${path(low)}" fill="none" stroke="var(--blue)" stroke-width="2.2"/></g>
    ${axes(xs,ys,x,y,acrossKeys[map.across][1],"Hot side (K)")}
    ${map.done && !some.length ? text((left+right)/2,(top+base)/2,"It does not start anywhere here","middle",'fill="var(--ink)" font-size="18"') : ""}
    <path d="M${left} ${y(hot)}H${right}M${x(here)} ${top}V${base}" stroke="var(--ink)" stroke-dasharray="4 4" stroke-width="1.3" opacity=".55"/>${dot(x(here),y(hot))}
    <rect class="map-touch" x="${left}" y="${top}" width="${right-left}" height="${base-top}" fill="transparent" style="cursor:crosshair"/>`;
}
