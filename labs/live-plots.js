import { torques, settingKeys, swings, traced } from "../js/live-engine.js";
import { rpmText, room } from "./space.js";

// Plots of the engine that runs by itself: its speed since the push, the torques
// that decide the speed, and the settings at which it runs at all.
const left = 82, edge = 484, mapEdge = 418, top = 48, base = 254;
const round = n => Number(n.toFixed(2));
const text = (x, y, value, anchor = "middle", more = "") => `<text x="${x}" y="${y}" text-anchor="${anchor}" ${more}>${value}</text>`;
const small = path => path.drive !== "gamma";
const nice = span => { const p = 10**Math.floor(Math.log10(span)); return p*[1,2,2.5,5,10].find(k => p*k>=span); };
const ticks = (most, count=4) => { const step = nice(most/count), out = []; for (let v=0;v<=most*1.0001;v+=step) out.push(Number(v.toPrecision(6))); return out; };

function axes(xs, ys, x, y, across, up, right = edge) {
  return `<g font-size="17" fill="currentColor">${xs.map(v => `<path d="M${x(v)} ${top}V${base}" stroke="var(--grid)"/>${text(x(v),base+22,v)}`).join("")}
    ${ys.map(v => `<path d="M${left} ${y(v)}H${right}" stroke="var(--grid)"/>${text(left-10,y(v)+6,v,"end")}`).join("")}</g>
    <g font-size="18" fill="var(--ink)">${text((left+right)/2,305,across)}<g transform="translate(18 151) rotate(-90)">${text(0,0,up)}</g></g>
    <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>`;
}
const head = (a, b, right = edge) => `<g fill="var(--ink)" font-size="19" font-weight="500">${text(18,25,a,"start")}${text(right,25,b,"end")}</g>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="var(--accent)" opacity=".17"/><circle class="live-marker" cx="${x}" cy="${y}" r="6" fill="var(--accent)" stroke="var(--paper)" stroke-width="2"/>`;

// What the plot against time can show. A strip holds the curves that share a unit.
export const traces = { speed:["Speed","rpm","--accent"], heatIn:["Heat in","W","--trace-heat"], heatOut:["Heat out","W","--blue"], work:["Work of the air","W","--ink"],
  friction:["Lost to friction","W","--trace-friction"], coil:["Lost in the coil","W","--trace-coil"], electric:["Electricity","W","--trace-electric"],
  wheel:["Gained by the wheel","W","--trace-wheel"], efficiency:["Efficiency","%","--trace-share"] };
const even = (low, high, count) => {
  const step = nice((high-low)/count), a = Math.floor(low/step+1e-9), b = Math.ceil(high/step-1e-9);
  return Array.from({length:b-a+1},(_,i) => Number(((a+i)*step).toPrecision(6)));
};
// Which turns get a number: every one, or every 2nd, 5th, 10th and so on, so that they have room.
function turnMarks(marks, start, now, x) {
  const seen = marks.filter(([s]) => s>=start && s<=now), gaps = seen.slice(1).map(([s],i) => x(s)-x(seen[i][0])).sort((a,b) => a-b);
  const gap = gaps[gaps.length>>1] || 99, every = least => { for (let p=1;;p*=10) for (const k of [1,2,5]) if (p*k*gap>=least) return p*k; };
  const fine = every(5), coarse = every(44);
  let ticks = "", past = -99;
  for (const [s,number] of seen) {
    const at = x(s), named = number%coarse===0 || number===1;
    if (number%fine && !named) continue;
    const room = named && at-past>=34;
    if (room) { past = at; ticks += text(at,45,number,at<left+12 ? "start" : "middle"); }
    ticks += `<path d="M${at} ${first}v${room ? -8 : -4}" stroke="var(--edge)"/>`;
  }
  return `<g class="turn-axis" font-size="14" fill="currentColor">${text(left-10,45,"Turn","end")}${ticks}</g>`;
}
const first = 60, between = 13;
export function timeChart({ live, gas, path, span="recent", shown=["speed"] }) {
  const all = live.history, now = all.at(-1)[0], recent = span==="recent", long = recent ? 10 : nice(Math.max(2,now*1.05)), start = recent ? Math.max(0,now-long) : 0;
  let from = all.length-1;
  while (from>0 && all[from-1][0]>=start) --from;
  const list = all.slice(from), x = v => round(left+(edge-left)*(v-start)/long);
  const apart = long/5, xs = recent ? Array.from({length:6},(_,i) => apart*(Math.ceil(start/apart)+i)).filter(v => v<=start+long+1e-9) : ticks(long);
  const units = ["rpm","W","%"].filter(unit => shown.some(key => traces[key][1]===unit)), tall = (base-first-between*(units.length-1))/Math.max(1,units.length), little = small(path);
  const strips = units.map((unit,i) => {
    const up = first+i*(tall+between), down = up+tall, scale = unit==="%" ? 100 : unit==="W" && little ? 1e3 : 1;
    // Two points for each step of the picture at most, which are the ends of the swing there.
    const curves = shown.filter(key => traces[key][1]===unit).map(key => { const k = traced.indexOf(key); return { key, points:swings(list.map(row => [row[0],row[k]*scale]),edge-left) }; });
    const values = curves.flatMap(c => c.points.map(p => p[1]));
    let low = Math.min(...values), high = Math.max(...values);
    // The last seconds of the speed fill the height, so that the swing within a turn
    // shows. Everything else has nought in it.
    if (unit==="rpm" && recent) { const wide = Math.max(high-low,.12*high,5), middle = (low+high)/2; low = Math.max(0,middle-wide/2); high = low+wide; }
    else { low = Math.min(0,low); high = Math.max(high,low+(unit==="%" ? .1 : 1e-3*scale),0); }
    const ys = even(low,high,units.length>1 ? 3 : 4), y = v => round(down-tall*(v-ys[0])/(ys.at(-1)-ys[0]));
    const name = unit==="W" && little ? "mW" : unit;
    return `<g font-size="${units.length>1 ? 15 : 17}" fill="currentColor">${xs.map(v => `<path d="M${x(v)} ${round(up)}V${round(down)}" stroke="var(--grid)"/>`).join("")}
      ${ys.map(v => `<path d="M${left} ${y(v)}H${edge}" stroke="var(--${v===0 && ys[0]<0 ? "edge" : "grid"})"/>${text(left-8,y(v)+5,v<0 ? "−"+-v : v,"end")}`).join("")}</g>
      <g transform="translate(18 ${round((up+down)/2)}) rotate(-90)" font-size="${units.length>1 ? 16 : 18}" fill="var(--ink)">${text(0,0,units.length>1 ? name : `${{rpm:"Speed",W:"Power","%":"Efficiency"}[unit]} (${name})`)}</g>
      <path d="M${left} ${round(up)}V${round(down)}H${edge}" fill="none" stroke="var(--edge)"/>
      ${curves.map(({key,points}) => `<path class="trace-${key}" d="M${points.map(p => x(p[0])+" "+y(p[1])).join("L")}" fill="none" stroke="var(${traces[key][2]})" stroke-width="${curves.length>2 ? 1.7 : 2}" stroke-linejoin="round"/><circle cx="${x(now)}" cy="${y(points.at(-1)[1])}" r="4.5" fill="var(${traces[key][2]})" stroke="var(--paper)" stroke-width="1.5"/>`).join("")}`;
  }).join("");
  return `${head(`${room(now.toFixed(1),5)} s after the push`,live.stalled && live.t>=live.path.end ? "Stopped" : rpmText(gas.rpm))}
    ${turnMarks(live.marks,start,now,x)}${strips}
    <g font-size="17" fill="currentColor">${xs.map(v => text(x(v),base+20,Number(v.toPrecision(6)))).join("")}</g>${text((left+edge)/2,303,"Time of the engine (s)","middle",'font-size="18" fill="var(--ink)"')}`;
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
  const x = v => round(left+(edge-left)*Math.min(v,far)/far), y = v => round(base-(base-top)*Math.max(0,Math.min(1,v/high)));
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
export const acrossKeys = { load:["Generator","Generator load (%)",0,90], friction:["Friction","Friction (% of usual)",20,300], hotFilm:["Hot heat","Heat transfer, hot side (% of usual)",25,300], coldFilm:["Cold heat","Heat transfer, cold side (% of usual)",25,300],
  regeneration:["Recovery","Heat recovered (%)",0,100], lead:["Lead angle","Lead (°)",60,120] };
const columns = 13, rows = 15;
export function mapPlan(p, across, limits) {
  const [,,a,b] = acrossKeys[across], [lo,hi] = limits;
  return { values:Array.from({length:columns},(_,i) => a+(b-a)*i/(columns-1)), temperatures:Array.from({length:rows},(_,i) => lo+(hi-lo)*i/(rows-1)),
    key:signature(p,[across,settingKeys(p.drive)[0]])+across };
}
const place = (map) => {
  const [a,b] = [map.values[0],map.values.at(-1)], [lo,hi] = [map.temperatures[0],map.temperatures.at(-1)];
  return { x:v => round(left+(mapEdge-left)*(v-a)/(b-a)), y:T => round(base-(base-top)*(Math.min(T,hi)-lo)/(hi-lo)),
    value:x => a+(b-a)*(x-left)/(mapEdge-left), temperature:y => lo+(hi-lo)*(base-y)/(base-top) };
};
// The settings at a point of the picture, or nothing outside the axes.
export function settingsAt(map, px, py) {
  if (px<left-8 || px>mapEdge+8 || py<top-8 || py>base+8) return null;
  const at = place(map), hold = (v,list) => Math.min(list.at(-1),Math.max(list[0],v));
  return { value:hold(at.value(px),map.values), temperature:hold(at.temperature(py),map.temperatures) };
}
export function mapChart({ map, params }) {
  const { x, y } = place(map), { columns:list, temperatures } = map, hot = params[settingKeys(params.drive)[0]], here = params[map.across];
  const wide = (mapEdge-left)/(map.values.length-1), tall = (base-top)/(temperatures.length-1), ceiling = temperatures.at(-1);
  // The colour says how fast: from faint at rest to full at the top of the bar.
  const speeds = ticks(nice(Math.max(1,...list.flatMap(c => c.speeds))/4)*4), fastest = speeds.at(-1), shade = rpm => round(.1+.85*rpm/fastest);
  // The lines cut the lowest cells to size, so carry their colour down to the axis.
  const filled = c => c.speeds.map((rpm,j) => rpm || c.speeds.find(v => v) || 0);
  const cells = list.map(c => filled(c).map((rpm,j) => rpm ? `<rect x="${round(x(c.value)-wide/2)}" y="${round(y(temperatures[j])-tall/2)}" width="${round(wide)}" height="${round(tall)}" opacity="${shade(rpm)}"/>` : "").join("")).join("");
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
  return `<defs><clipPath id="map-area"><rect x="${left}" y="${top}" width="${mapEdge-left}" height="${base-top}"/></clipPath>
      <linearGradient id="map-speed" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent)" stop-opacity="${shade(0)}"/><stop offset="1" stop-color="var(--accent)" stop-opacity="${shade(fastest)}"/></linearGradient>
      <pattern id="map-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--paper)"/><path d="M0 0V7" stroke="var(--blue)" stroke-width="4"/></pattern></defs>
    ${head(state,`${Math.round(hot)} K · ${name} ${Math.round(here)}${map.across==="lead" ? "°" : "%"}`)}
    <g clip-path="url(#map-area)"><g fill="var(--accent)" shape-rendering="crispEdges">${cells}</g>
      <path class="stall-area" d="${below}" fill="var(--trough)"/><path class="keep-area" d="${band}" fill="url(#map-hatch)"/>
      <path class="start-line" d="${path(top1)}" fill="none" stroke="var(--ink)" stroke-width="2.6"/><path class="keep-line" d="${path(low)}" fill="none" stroke="var(--blue)" stroke-width="2.2"/></g>
    ${axes(xs,ys,x,y,map.across==="lead" ? `${params.drive==="syringes" ? "Hot piston" : "Displacer"} lead (°)` : acrossKeys[map.across][1],"Hot side (K)",mapEdge)}
    ${map.done && !some.length ? text((left+mapEdge)/2,(top+base)/2,"It does not start anywhere here","middle",'fill="var(--ink)" font-size="18"') : ""}
    <path d="M${left} ${y(hot)}H${mapEdge}M${x(here)} ${top}V${base}" stroke="var(--ink)" stroke-dasharray="4 4" stroke-width="1.3" opacity=".55"/>${dot(x(here),y(hot))}
    <g class="speed-key" font-size="15" fill="currentColor"><rect x="${mapEdge+18}" y="${top}" width="14" height="${base-top}" fill="url(#map-speed)" stroke="var(--edge)"/>
      ${text(mapEdge+18,top-7,"rpm","start")}${speeds.map(rpm => text(mapEdge+37,round(base-(base-top)*rpm/fastest)+5,rpm,"start")).join("")}</g>
    <rect class="map-touch" x="${left}" y="${top}" width="${mapEdge-left}" height="${base-top}" fill="transparent"/>`;
}
