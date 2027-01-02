import { torques, mapKeyOf, swings, traced } from "../js/live-engine.js";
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

// What the plot against time can show. Each has its own colour and scale.
export const traces = { speed:["Speed","rpm","--accent"], heatIn:["Heat in","W","--trace-heat"], heatOut:["Heat out","W","--blue"], work:["Work of the air","W","--ink"],
  friction:["Lost to friction","W","--trace-friction"], coil:["Lost in the coil","W","--trace-coil"], electric:["Work output, electric","W","--trace-electric"],
  wheel:["Gained by the wheel","W","--trace-wheel"], efficiency:["Efficiency","%","--trace-share"] };
// Four equal steps of a plain size that hold the whole range. Every curve has its own
// four, so that all of them share the same lines across the plot.
const parts = 4;
function scaleOf(low, high) {
  let step = nice((high-low)/parts);
  while (step*(Math.floor(low/step+1e-9)+parts)<high*(1-1e-9)) step = nice(step*1.01);
  const first = Math.floor(low/step+1e-9);
  return Array.from({length:parts+1},(_,i) => Number(((first+i)*step).toPrecision(6)));
}
const signed = v => String(v).replace("-","−");
// Which turns get a number: every one, or every 2nd, 5th, 10th and so on, so that they have room.
function turnMarks(marks, start, now, x, left) {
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
const first = 60, column = 46;
export const windows = { turns:"Last 3 turns", recent:"Last seconds", all:"Whole run" };
// The curves in view, each with its own scale and unit.
export function curvesOf({ live, span="recent", seconds=10, shown=["speed"] }) {
  const all = live.history, now = all.at(-1)[0], recent = span!=="all", turns = live.path.seconds>.01 ? 3*live.path.seconds : 1, long = span==="turns" ? turns : recent ? seconds : nice(Math.max(2,now*1.05)), start = recent ? Math.max(0,now-long) : 0;
  let from = all.length-1;
  while (from>0 && all[from-1][0]>=start) --from;
  const list = all.slice(from), curves = shown.map(key => {
    const k = traced.indexOf(key), [name,unit,colour] = traces[key];
    // Two points for each step of the picture at most, which are the ends of the swing there.
    const points = swings(list.map(row => [row[0],row[k]]),edge-left), values = points.map(p => p[1]);
    let low = Math.min(...values), high = Math.max(...values);
    // The last seconds of the speed fill the height, so that the swing within a turn
    // shows. Everything else has nought in it.
    if (key==="speed" && recent) { const wide = Math.max(high-low,.12*high,5), middle = (low+high)/2; low = Math.max(0,middle-wide/2); high = low+wide; }
    else { low = Math.min(0,low); high = Math.max(high,low+1e-3,0); }
    const milli = unit==="W" && Math.max(high,-low)<1, times = milli ? 1e3 : unit==="%" ? 100 : 1;
    return { key, name, unit:milli ? "mW" : unit, colour:`var(${colour})`, points, times, ys:scaleOf(low*times,high*times) };
  });
  return { curves, now, start, long, recent, list };
}
// With this many curves there is no room for all their scales, so the list under the plot has them.
export const mostScales = 4;
export const rangeOf = ({ ys, unit }) => `${signed(ys[0])} to ${signed(ys.at(-1))} ${unit}`;
// The values at one moment: a line down the plot, a dot on each curve, and a list.
function valuesAt(list, time) {
  let low = 0, high = list.length-1;
  while (high-low>1) { const mid = (low+high)>>1; if (list[mid][0]<=time) low = mid; else high = mid; }
  const a = list[low], b = list[high], part = b[0]>a[0] ? Math.min(1,Math.max(0,(time-a[0])/(b[0]-a[0]))) : 1;
  return a.map((v,i) => v+part*(b[i]-v));
}
function cursor({ live, pointer }, curves, list, x, a, b, start, long, now) {
  if (pointer==null || pointer<a-6 || pointer>b+6) return "";
  const time = Math.min(now,Math.max(list[0][0],start+long*(pointer-a)/(b-a))), values = valuesAt(list,time), at = x(time);
  const turn = live.marks.findLast(([s]) => s<=time+1e-9)?.[1] ?? 1, rows = curves.map(({ key, name, unit, colour, times, ys }) => {
    const value = values[traced.indexOf(key)]*times, places = Math.min(4,Math.max(0,2-Math.floor(Math.log10(ys[1]-ys[0]))));
    return { name, colour, words:`${signed(Number(value.toFixed(places))===0 ? 0 : value.toFixed(places))} ${unit}`, y:round(base-(base-first)*(value-ys[0])/(ys.at(-1)-ys[0])) };
  });
  const wide = 226, tall = 26+17*rows.length, left = at<(a+b)/2 ? Math.min(at+12,508-wide) : Math.max(2,at-12-wide), up = first+4;
  const decimals = Math.min(4,Math.max(2,2-Math.floor(Math.log10(long/10))));
  return `<g class="cursor" pointer-events="none"><path d="M${at} ${first}V${base}" stroke="var(--ink)" stroke-width="1.2"/>
    ${rows.map(r => `<circle cx="${at}" cy="${r.y}" r="5" fill="${r.colour}" stroke="var(--paper)" stroke-width="2"/>`).join("")}
    <rect x="${round(left)}" y="${up}" width="${wide}" height="${tall}" rx="5" fill="var(--paper)" fill-opacity=".92" stroke="var(--edge)"/>
    <g font-size="14" fill="var(--ink)" style="font-variant-numeric:tabular-nums">${text(round(left+9),up+17,`${time.toFixed(decimals)} s`,"start",'font-weight="600"')}${text(round(left+wide-9),up+17,`Turn ${turn}`,"end")}
      ${rows.map((r,i) => text(round(left+9),up+34+17*i,r.name,"start",`fill="${r.colour}"`)+text(round(left+wide-9),up+34+17*i,r.words,"end")).join("")}</g></g>`;
}
export function timeChart(frame) {
  const { live, gas } = frame, { curves, now, start, long, recent, list } = curvesOf(frame), one = curves.length===1, scaled = curves.length<=mostScales ? curves : [];
  // The scales stand left and right in turn, from the plot outwards.
  const count = side => scaled.filter((_,i) => i%2===side).length, a = one ? left : 14+column*Math.max(1,count(0)), b = one ? edge : 496-column*count(1);
  const x = v => round(a+(b-a)*(v-start)/long), line = i => round(base-(base-first)*i/parts), apart = recent ? nice(long/5) : long/5;
  const xs = recent ? Array.from({length:6},(_,i) => apart*(Math.ceil(start/apart)+i)).filter(v => v<=start+long+1e-9) : ticks(long);
  const axis = ({ ys, unit, colour, key },i) => {
    const out = Math.floor(i/2)*column, at = i%2 ? b+8+out : a-8-out, anchor = i%2 ? "start" : "end";
    return `<g class="scale-${key}" font-size="${one ? 17 : 15}" fill="${one ? "currentColor" : colour}">${ys.map((v,k) => text(at,line(k)+5,signed(v),anchor)).join("")}${one ? "" : text(i%2 ? at+6 : at-6,base+20,unit,anchor)}</g>`;
  };
  // The more curves, the finer and fainter each, so that those below still show.
  const more = curves.length-1, weight = round(Math.max(1,2.2-.15*more)), strength = round(Math.max(.55,1-.06*more));
  const drawn = curves.map(({ key, ys, points, colour, times }) => {
    const y = v => round(base-(base-first)*(v*times-ys[0])/(ys.at(-1)-ys[0]));
    // Each scale has nought at its own height. A curve that goes below it shows where.
    return `${ys[0]<0 && ys.at(-1)>0 ? `<path class="nought" d="M${a} ${y(0)}H${b}" stroke="${colour}" stroke-width="1.2" stroke-dasharray="2 5" opacity=".8"/>` : ""}
      <path class="trace-${key}" d="M${points.map(p => x(p[0])+" "+y(p[1])).join("L")}" fill="none" stroke="${colour}" stroke-width="${weight}" opacity="${strength}" stroke-linejoin="round"/><circle cx="${x(now)}" cy="${y(points.at(-1)[1])}" r="4.5" fill="${colour}" stroke="var(--paper)" stroke-width="1.5"/>`;
  }).join("");
  return `${head(`${room(now.toFixed(1),5)} s after the push`,live.standing ? "Stopped" : rpmText(gas.rpm))}
    ${turnMarks(live.marks,start,now,x,a)}
    ${xs.map(v => `<path d="M${x(v)} ${first}V${base}" stroke="var(--grid)"/>`).join("")}${Array.from({length:parts+1},(_,i) => `<path d="M${a} ${line(i)}H${b}" stroke="var(--grid)"/>`).join("")}
    <path d="M${a} ${first}V${base}H${b}" fill="none" stroke="var(--edge)"/>${scaled.map(axis).join("")}
    ${one ? `<g transform="translate(18 157) rotate(-90)" font-size="18" fill="var(--ink)">${text(0,0,`${curves[0].name} (${curves[0].unit})`)}</g>` : ""}${drawn}
    <g font-size="${one ? 17 : 15}" fill="currentColor">${xs.map(v => text(x(v),base+20,Number(v.toPrecision(6)))).join("")}</g>${text((a+b)/2,303,"Time of the engine (s)","middle",'font-size="18" fill="var(--ink)"')}${cursor(frame,curves,list,x,a,b,start,long,now)}`;
}

// The same settings give the same curves, so work them out once.
const curves = new Map();
const signature = (p, skip = []) => JSON.stringify(Object.entries(p).filter(([key]) => !skip.includes(key)));
// What hands do to the engine now, in steps, so that the curves are not worked out for every picture.
const handsOn = live => live ? { hot:20*Math.round(live.heat.hot/20), cold:20*Math.round(live.heat.cold/20), brake:live.braked ? Number(live.engine.set.brake.toPrecision(2)) : 0 } : {};
function curve(p, rated, hands = {}) {
  const key = signature(p,["push"])+JSON.stringify(hands);
  if (!curves.has(key)) {
    if (curves.size>40) curves.clear();
    const sample = most => torques(p,Array.from({length:17},(_,i) => most*(i+.35)/16.35),hands);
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
export function torqueChart({ path, params, live }) {
  const now = path.meanRpm; // over this turn, as the torques are
  const list = curve(params,{gamma:900,pancake:200,syringes:400}[path.drive],handsOn(live)), scale = small(path) ? 1e3 : 1, unit = small(path) ? "mN·m" : "N·m";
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

// What the map can have along its two axes: a short name, a long one, a unit and the range.
const held = (v, lo, hi) => Math.min(hi,Math.max(lo,v));
export const mapAxes = {
  hotT:["Hot side","Hot side (K)"," K",p => { const cold = p[mapKeyOf(p,"coldT")]; return { gamma:[held(cold,400,1300),1500], pancake:[held(cold,305,380),400], syringes:[held(cold,400,900),980] }[p.drive]; }],
  coldT:["Cold side","Cold side (K)"," K",p => { const hot = p[mapKeyOf(p,"hotT")]; return { gamma:[250,held(hot,300,600)], pancake:[265,held(hot,285,340)], syringes:[210,held(hot,260,500)] }[p.drive]; }],
  load:["Generator","Generator load (%)","%",() => [0,90]], friction:["Friction","Friction (% of usual)","%",() => [20,300]],
  hotFilm:["Hot heat","Heat transfer, hot side (% of usual)","%",() => [25,300]], coldFilm:["Cold heat","Heat transfer, cold side (% of usual)","%",() => [25,300]],
  regeneration:["Regenerator","Regenerator efficiency (%)","%",() => [0,100]], lead:["Lead angle","Lead (°)","°",() => [60,120]],
};
const columns = 13, rows = 15;
// More or less lead can both be worse, so the map never looks for a limit of it. With the
// lead up the side it is worked out on its side: `turned` says so.
export function mapPlan(p, right, upward = "hotT") {
  const turned = upward==="lead", [across,up] = turned ? [upward,right] : [right,upward];
  const list = (name, count) => { const [lo,hi] = mapAxes[name][3](p); return Array.from({length:count},(_,i) => lo+(hi-lo)*i/(count-1)); };
  const values = list(across,columns), levels = list(up,rows), keys = [across,up].map(name => mapKeyOf(p,name));
  return { across, up, turned, values, levels, key:[signature(p,keys),...keys,across,up,turned,values[0],values.at(-1),levels[0],levels.at(-1)].join() };
}
const place = ({ values, levels, turned }) => {
  const [first,second] = turned ? [levels,values] : [values,levels], [a,b] = [first[0],first.at(-1)], [lo,hi] = [second[0],second.at(-1)];
  const x = v => round(left+(mapEdge-left)*(held(v,a,b)-a)/(b-a)), y = v => round(base-(base-top)*(held(v,lo,hi)-lo)/(hi-lo));
  return { x, y, at:(value,level) => turned ? [x(level),y(value)] : [x(value),y(level)], ends:[[a,b],[lo,hi]],
    right:px => a+(b-a)*(px-left)/(mapEdge-left), upward:py => lo+(hi-lo)*(base-py)/(base-top) };
};
// The settings at a point of the picture, or nothing outside the axes.
export function settingsAt(map, px, py) {
  if (px<left-8 || px>mapEdge+8 || py<top-8 || py>base+8) return null;
  const { right, upward, ends } = place(map);
  return { right:held(right(px),...ends[0]), upward:held(upward(py),...ends[1]) };
}
export function mapChart({ map, params }) {
  const { x, y, at, ends } = place(map), { columns:list, levels, values, sense, turned } = map, names = turned ? [map.up,map.across] : [map.across,map.up];
  const now = name => params[mapKeyOf(params,name)], here = names.map(now), step = (all, long) => long/(all.length-1);
  const [wide,tall] = turned ? [step(levels,mapEdge-left),step(values,base-top)] : [step(values,mapEdge-left),step(levels,base-top)];
  // The colour says how fast: from faint at rest to full at the top of the bar.
  const speeds = ticks(nice(Math.max(1,...list.flatMap(c => c.speeds))/4)*4), fastest = speeds.at(-1), shade = rpm => round(.1+.85*rpm/fastest);
  // The lines cut the last cells to size, so carry their colour on to the edge.
  const filled = c => { const slowest = (sense>0 ? c.speeds : c.speeds.toReversed()).find(v => v) || 0; return c.speeds.map(rpm => rpm || slowest); };
  const cells = list.map(c => filled(c).map((rpm,j) => { if (!rpm) return ""; const [u,v] = at(c.value,levels[j]); return `<rect x="${round(u-wide/2)}" y="${round(v-tall/2)}" width="${round(wide)}" height="${round(tall)}" opacity="${shade(rpm)}"/>`; }).join("")).join("");
  // Between the two lines the engine keeps running but does not start.
  const line = (f, all=list) => all.map(c => at(c.value,f(c)).join(" ")).join("L"), start = c => c.start, keep = c => c.keep, worst = sense>0 ? levels[0] : levels.at(-1);
  const between = (f,g) => list.length>1 ? `M${line(f)}L${line(g,list.toReversed())}Z` : "";
  const column = list.reduce((a,c) => !a || Math.abs(c.value-now(map.across))<Math.abs(a.value-now(map.across)) ? c : a,null), past = limit => sense*(now(map.up)-limit)>=0;
  const state = !column || !map.done ? "Working it out…" : past(column.start) ? "Starts and runs" : past(column.keep) ? "Needs a harder kick" : "Stops";
  const some = list.some(c => Number.isFinite(c.start));
  const marks = (name, [lo,hi], count) => { if (name==="lead") return [60,75,90,105,120]; const gap = nice((hi-lo)/count), out = []; for (let v=Math.ceil(lo/gap-1e-9)*gap;v<=hi+1e-9;v+=gap) out.push(Number(v.toFixed(6))); return out; };
  const title = name => name==="lead" ? `${params.drive==="syringes" ? "Hot piston" : "Displacer"} lead (°)` : mapAxes[name][1], say = (name,v) => `${mapAxes[name][0]} ${Math.round(v)}${mapAxes[name][2]}`;
  return `<defs><clipPath id="map-area"><rect x="${left}" y="${top}" width="${mapEdge-left}" height="${base-top}"/></clipPath>
      <linearGradient id="map-speed" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent)" stop-opacity="${shade(0)}"/><stop offset="1" stop-color="var(--accent)" stop-opacity="${shade(fastest)}"/></linearGradient>
      <pattern id="map-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--paper)"/><path d="M0 0V7" stroke="var(--blue)" stroke-width="4"/></pattern></defs>
    ${head(state,`${say(names[1],here[1])} · ${say(names[0],here[0])}`)}
    <g clip-path="url(#map-area)"><g fill="var(--accent)" shape-rendering="crispEdges">${cells}</g>
      <path class="stall-area" d="${between(keep,() => worst)}" fill="var(--trough)"/><path class="keep-area" d="${between(start,keep)}" fill="url(#map-hatch)"/>
      <path class="start-line" d="${list.length ? "M"+line(start) : ""}" fill="none" stroke="var(--ink)" stroke-width="2.6"/><path class="keep-line" d="${list.length ? "M"+line(keep) : ""}" fill="none" stroke="var(--blue)" stroke-width="2.2"/></g>
    ${axes(marks(names[0],ends[0],5),marks(names[1],ends[1],5),x,y,title(names[0]),title(names[1]),mapEdge)}
    ${map.done && !some ? text((left+mapEdge)/2,(top+base)/2,"It does not start anywhere here","middle",'fill="var(--ink)" font-size="18"') : ""}
    <path d="M${left} ${y(here[1])}H${mapEdge}M${x(here[0])} ${top}V${base}" stroke="var(--ink)" stroke-dasharray="4 4" stroke-width="1.3" opacity=".55"/>${dot(x(here[0]),y(here[1]))}
    <g class="speed-key" font-size="15" fill="currentColor"><rect x="${mapEdge+18}" y="${top}" width="14" height="${base-top}" fill="url(#map-speed)" stroke="var(--edge)"/>
      ${text(mapEdge+18,top-7,"rpm","start")}${speeds.map(rpm => text(mapEdge+37,round(base-(base-top)*rpm/fastest)+5,rpm,"start")).join("")}</g>
    <rect class="map-touch" x="${left}" y="${top}" width="${mapEdge-left}" height="${base-top}" fill="transparent"/>`;
}

// The numbers behind each plot of an engine that runs by itself, all of them: the whole
// run against time, or every cell of the map.
export function liveTable(plot, { live, path, params, map }) {
  if (plot==="flywheel") {
    const unit = { rpm:"rpm", W:"W", "%":"1" };
    let turn = 0;
    return { columns:["time (s)","turn",...traced.slice(1).map(key => `${traces[key][0]} (${unit[traces[key][1]]})`)],
      rows:live.history.map(([s,...rest]) => { while (live.marks[turn+1]?.[0]<=s) ++turn; return [s,live.marks[turn][1],...rest]; }) };
  }
  if (plot==="torque") return { columns:["speed (rpm)","air (N m)","friction (N m)","generator (N m)"],
    rows:curve(params,{gamma:900,pancake:200,syringes:400}[path.drive],handsOn(live)).map(s => [s.rpm,s.air,s.friction,s.generator]) };
  if (plot==="map" && map) { const name = key => mapAxes[key][1].replace("(°)","(deg)"); return { columns:[name(map.across),name(map.up),"settled speed (rpm)","starts","keeps running"],
    rows:map.columns.flatMap(c => map.levels.map((level,i) => [c.value,level,c.speeds[i],map.sense*(level-c.start)>=0 ? 1 : 0,map.sense*(level-c.keep)>=0 ? 1 : 0])) }; }
  return null;
}
