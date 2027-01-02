// An energy of the air against its entropy, and under it where energy and entropy go.
import { axis, arrow, fading } from "./process-plot.js";
import { potentials } from "../js/potentials.js";
import { energiesOf, counted, outletsOf } from "../js/energies.js";
import { tabletop } from "../js/gamma.js";
import { noteTable } from "./stat-axes.js";
import { smear, quarters } from "./blur.js";

export const energies = { f:["Helmholtz","F","Helmholtz energy"], u:["Internal","U","Internal energy"], h:["Enthalpy","H","Enthalpy"], g:["Gibbs","G","Gibbs energy"] };
const left = 84, right = 484, top = 36, base = 172, kept = new WeakMap();
const ink = "var(--ink)", warm = "var(--accent)", cool = "var(--blue)", soft = "var(--soft)";
const round = x => Number(x.toFixed(2)), minus = s => s.replace("-","−");
const text = (x,y,value,anchor="middle",more="") => `<text x="${x}" y="${y}" text-anchor="${anchor}" ${more}>${value}</text>`;
const seen = (path,which) => gas => { const it = potentials(gas,path); return [it.s,it[which]]; };

function diagram(path, which, whole) {
  const see = seen(path,which), legs = path.kinds.map((_,i) => Array.from({length:49},(_,j) => see(path.at(i+j/48))));
  const around = other => other ? Array.from({length:97},(_,i) => seen(other,which)(other.at(i/24))) : [];
  const ideal = around(path.ideal), last = around(whole && whole!==path ? whole : null), all = [...legs.flat(),...ideal,...last];
  const x = axis(all.map(p => p[0]),left,right), y = axis(all.map(p => p[1]),base,top), point = ([s,e]) => [x.position(s),y.position(e)];
  const grid = `<g stroke="var(--grid)" fill="none">${x.ticks.map(([px]) => `<path d="M${px} ${top}V${base}"/>`).join("")}${y.ticks.map(([py]) => `<path d="M${left} ${py}H${right}"/>`).join("")}</g>
    <g font-size="15" fill="currentColor">${x.ticks.map(([px,n]) => text(px,base+18,n)).join("")}${y.ticks.map(([py,n]) => text(left-9,py+5,n,"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+right)/2,base+39,"Entropy S (kJ/(kg·K))")}<g transform="translate(17 ${(top+base)/2}) rotate(-90)">${text(0,0,energies[which][1]+" (kJ/kg)")}</g></g>
    <path d="M${left} ${top}V${base}H${right}" stroke="var(--edge)" fill="none"/>
    ${ideal.length ? `<path class="ideal-loop" d="M${ideal.map(point).join("L")}Z" stroke="${soft}" opacity=".75" stroke-dasharray="3 5" stroke-width="1.8" fill="none"/>` : ""}`;
  // The entropy of the air rises where it takes in heat.
  const strokes = legs.map((leg,i) => { const points = leg.map(point); return `<g color="${i<2 ? warm : cool}"><path d="M${points.join("L")}" stroke="currentColor" stroke-linejoin="round" fill="none"/>${arrow(points)}</g>`; });
  return { grid, point, strokes, last:last.length ? `<path class="last-turn" d="M${last.map(point).join("L")}Z" fill="none" stroke="${warm}" stroke-width="2.4" opacity=".55"/>` : "" };
}

// Energy and entropy from the hot side to the cold side in this turn. Work takes energy
// away but no entropy, so one band gets thinner and the other does not.
export function flows(path) {
  const b = path.budget, scale = path.charge ? path.charge : 1;
  const heat = b ? b.heatIn : scale*path.heat, out = b ? b.heatOut : scale*path.rejected, work = b ? b.work : scale*path.W;
  return { heat, out, work, entropyIn:heat/path.hot, entropyOut:out/path.cold };
}
function streams(path, angle) {
  const it = flows(path), small = tabletop(path.drive), unit = path.charge ? small ? "mJ" : "J" : "kJ/kg", times = small ? 1e3 : 1;
  // Entropy of a joule-sized engine is best in mJ/K, and of a small one in µJ/K.
  const some = path.charge ? 1e3*times : 1, each = path.charge ? small ? "µJ/K" : "mJ/K" : "kJ/(kg·K)", say = (x,digits) => minus(x.toFixed(digits)), digits = path.charge ? 0 : 2;
  const going0 = it.heat>0 || it.out>0, a = 92, b = 418, most = Math.max(it.heat,it.out,1e-12), much = Math.max(it.entropyIn,it.entropyOut,1e-12);
  const wide = x => round(Math.max(1.5,26*x/most)), thick = x => round(Math.max(1.5,22*x/much));
  const band = (y,w1,w2,colour) => `<path d="M${a} ${round(y-w1/2)}C${a+150} ${round(y-w1/2)} ${b-150} ${round(y-w2/2)} ${b} ${round(y-w2/2)}V${round(y+w2/2)}C${b-150} ${round(y+w2/2)} ${a+150} ${round(y+w1/2)} ${a} ${round(y+w1/2)}Z" fill="${colour}" opacity=".3"/>
    <path class="flow" d="M${a} ${y}H${b}" stroke="${colour}" stroke-width="2.5" stroke-dasharray="3 15" stroke-linecap="round" stroke-dashoffset="${round(-54*angle/(2*Math.PI))}" opacity=".9"/>`;
  // Of the work, only some becomes electricity. Friction and the coil turn the rest into
  // heat again, which the room takes, with new entropy. What is left speeds the wheel up.
  const b2 = path.budget, room = 293, lost = b2 ? Math.max(0,b2.friction+b2.coil) : 0, long = 196;
  let from = 216;
  const shares = b2 ? [["Electricity",b2.electric,"var(--trace-electric)"],["Friction",b2.friction,"var(--trace-friction)"],["Heat in the coil",b2.coil,"var(--trace-coil)"]].map(([name,part,colour]) => {
    const size = round(long*Math.max(0,part)/Math.max(1e-12,it.work,b2.electric+lost)), at = from;
    from = round(from+size);
    return size>.2 ? `<rect class="share" x="${at}" y="258" width="${size}" height="9" fill="${colour}"><title>${name} ${say(times*part,1)} ${unit}</title></rect>` : "";
  }).join("") : "";
  const losses = b2 && going0 ? `<rect x="216" y="258" width="${long}" height="9" fill="none" stroke="var(--edge)"/>${shares}
    <text class="lost" x="100" y="281" font-size="13" fill="${ink}"><tspan fill="var(--trace-electric)">Electricity ${say(times*b2.electric,1)}</tspan> · <tspan fill="var(--trace-friction)">lost as heat ${say(times*lost,1)}</tspan> → room +${say(some*lost/room,digits)} ${each}</text>` : "";
  const side = (x,name,T,colour) => `<rect x="${x}" y="226" width="80" height="84" rx="7" fill="${colour}" fill-opacity=".16" stroke="${colour}"/>${text(x+40,263,name,"middle",`font-size="16" font-weight="600" fill="${colour}"`)}${text(x+40,284,Math.round(T)+" K","middle",`font-size="15" fill="${ink}"`)}`;
  const halo = `font-size="15" fill="${ink}" stroke="var(--paper)" stroke-width="4" stroke-linejoin="round" paint-order="stroke"`, going = going0, heatY = b2 ? 236 : 241, entropyY = b2 ? 299 : 296;
  return `<g class="flows">${side(10,"Hot",path.hot,warm)}${side(420,"Cold",path.cold,cool)}
    ${going ? band(heatY,wide(it.heat),wide(it.out),warm)+band(entropyY,thick(it.entropyIn),thick(it.entropyOut),cool) : ""}
    ${text(100,heatY+5,`Heat ${say(times*it.heat,1)} ${unit}`,"start",halo)}${text(412,heatY+5,`${say(times*it.out,1)} ${unit}`,"end",halo)}
    ${losses}${going && !b2 ? `<path d="M225 250V262M219 257L225 264L231 257" fill="none" stroke="${warm}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ""}${b2 ? text(100,267,`Work ${say(times*it.work,1)} ${unit}`,"start",halo) : text(238,272,`Work ${say(times*it.work,1)} ${unit}`,"start",halo)}
    ${text(100,entropyY+5,`Entropy ${say(some*it.entropyIn,digits)} ${each}`,"start",halo)}${text(412,entropyY+5,`${say(some*it.entropyOut,digits)} ${each}`,"end",halo)}</g>`;
}

export function energyPlot({ path, gas, leg, t, whole, trace, stood, during, potential:which="f" }) {
  noteTable(() => ({ columns:["position","S (kJ/(kg K))",...Object.values(energies).map(([,letter]) => letter+" (kJ/kg)")],
    rows:Array.from({length:481},(_,i) => { const at = (path.end ?? 4)*i/480, it = potentials(path.at(at),path); return [at,it.s,...Object.keys(energies).map(key => it[key])]; }) }));
  if (!kept.has(path)) kept.set(path,new Map());
  const cache = kept.get(path);
  if (!cache.has(which)) cache.set(which,diagram(path,which,whole));
  const { grid, point, strokes, last } = cache.get(which), now = potentials(gas,path), [x,y] = point([now.s,now[which]]), letter = energies[which][1];
  const gone = stood!==undefined, fade = gone ? `<g class="fading" opacity="${round(Math.max(0,1-stood/fading))}" style="animation-delay:${round(-stood)}s">` : "<g>";
  // Which way both go at this moment.
  let going = "";
  // In a long exposure they point everywhere, so leave them out.
  if (!gone && gas.rpm!==0 && !(during?.length>12)) {
    const end = path.end ?? 4, a = Math.max(0,Math.min(t,end-.1)), [p,q] = [a,Math.min(end,a+.1)].map(at => point(seen(path,which)(path.at(at))));
    const reach = d => Math.sign(d)*Math.min(52,3.2*Math.abs(d)), dx = reach(q[0]-p[0]), dy = reach(q[1]-p[1]);
    const ray = (ex,ey,colour,name) => Math.hypot(ex,ey)<5 ? "" : `<g class="going" stroke="${colour}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M${x} ${y}l${round(ex)} ${round(ey)}"/><path d="M${round(x+ex)} ${round(y+ey)}${ex ? `m${-7*Math.sign(ex)} -5l${7*Math.sign(ex)} 5l${-7*Math.sign(ex)} 5` : `m-5 ${-7*Math.sign(ey)}l5 ${7*Math.sign(ey)}l5 ${-7*Math.sign(ey)}`}"/></g>${text(round(x+ex+(ex ? 11*Math.sign(ex) : 11)),round(y+ey+(ex ? 5 : ey>0 ? 8 : 2)),name,"middle",`font-size="15" font-weight="600" fill="${colour}" stroke="var(--paper)" stroke-width="4" paint-order="stroke"`)}`;
    going = ray(dx,0,cool,"S")+ray(0,dy,warm,letter);
  }
  const share = during?.length ? quarters(during) : [0,1,2,3].map(i => Number(i===leg && t<4));
  const moving = at => {
    const then = at===t ? gas : path.at(at), it = potentials(then,path), [x,y] = point([it.s,it[which]]);
    return `<circle cx="${x}" cy="${y}" r="13" fill="${warm}" opacity=".15"/><circle class="process-marker" cx="${x}" cy="${y}" r="6" fill="${warm}" stroke="var(--paper)" stroke-width="2"/>${streams(path,then.angle ?? at*Math.PI/2)}`;
  };
  return `<g fill="${ink}" font-size="18" font-weight="500">${text(12,20,`${letter} = ${minus(now[which].toFixed(1))} kJ/kg`,"start")}${text(right,20,`S = ${minus(now.s.toFixed(3))} kJ/(kg·K)`,"end")}</g>${grid}${fade}${gone ? last : ""}
    ${trace ? trace.flatMap(({path:p,from,to}) => [0,1,2,3].map(i => {
      const a = Math.max(i,from), b = Math.min(i+1,to), count = Math.max(1,Math.ceil((b-a)*48)), see = seen(p.at && p.hot ? p : path,which);
      return b>a ? `<path class="trace" d="M${Array.from({length:count+1},(_,j) => point(see(p.at(a+(b-a)*j/count)))).join("L")}" fill="none" stroke="${i<2 ? warm : cool}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>` : "";
    })).join("") : path.loose ? "" : strokes.map((svg,i) => `<g stroke-width="${round(2.4+2.6*(share[i] ?? Number(i===leg)))}">${svg}</g>`).join("")}</g>${going}
    ${smear(moving,t,during)}`;
}

// The same plot for every other engine lab: an energy, or the temperature, of its fluid
// against its entropy. It has the whole height, since Lost work shows where these go.
const upright = { ...energies, t:["Temperature","T","Temperature"] }, floor = 254, sheets = new WeakMap();
const valueOf = { f:"f", u:"u", h:"h", g:"g", t:"T" };
function sheet(path, which, other) {
  const key = valueOf[which], { energy, entropy } = counted(path), at = t => { const it = energiesOf(path.at(t),path,t); return [it.s,it[key]]; };
  const apart = path.cycle==="vortex", fine = path.kinds[0]==="intake" ? 180 : 64, legs = apart ? [] : path.kinds.map((_,i) => Array.from({length:fine+1},(_,j) => at(i+j/fine)));
  const points = apart ? Object.entries(outletsOf(path)).map(([name,it]) => [name,[it.s,which==="t" ? path[name] : it[key]]]) : [];
  // The tables have no volume close to the critical point, which U and F need.
  const needs = key==="u" || key==="f", full = path.dome ?? [], known = s => !needs || s.v!==undefined, place = s => { const it = energiesOf(s,path); return [it.s,it[key]]; };
  const gap = full.findIndex(s => !known(s)), sides = gap<0 ? [full] : [full.slice(0,gap),full.slice(gap).filter(known)], domes = sides.map(side => side.map(place)), dome = domes.flat();
  // The run that is kept to compare with, on the same axes.
  const then = t => { const it = energiesOf(other.at(t),other,t); return [it.s,it[key]]; };
  const ghost = !other ? [] : apart ? Object.entries(outletsOf(other)).map(([name,it]) => [it.s,which==="t" ? other[name] : it[key]]) : Array.from({length:4*fine+1},(_,i) => then(i/fine));
  const all = [...legs.flat(),...points.map(([,p]) => p),...dome,...ghost];
  const x = axis(all.map(p => p[0]),left,right), y = axis(all.map(p => p[1]),floor,top), point = ([s,e]) => [x.position(s),y.position(e)];
  const grid = `<g stroke="var(--grid)" fill="none">${x.ticks.map(([px]) => `<path d="M${px} ${top}V${floor}"/>`).join("")}${y.ticks.map(([py]) => `<path d="M${left} ${py}H${right}"/>`).join("")}</g>
    <g font-size="15" fill="currentColor">${x.ticks.map(([px,n]) => text(px,floor+18,minus(String(n)))).join("")}${y.ticks.map(([py,n]) => text(left-9,py+5,minus(String(n)),"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+right)/2,floor+42,`Entropy S (${entropy})`)}<g transform="translate(14 ${(top+floor)/2}) rotate(-90)">${text(0,0,`${upright[which][1]} (${which==="t" ? "K" : energy})`)}</g></g>
    <path d="M${left} ${top}V${floor}H${right}" stroke="var(--edge)" fill="none"/>
    ${dome.length ? `<path class="saturation" d="${domes.map(side => "M"+side.map(point).join("L")).join("")}" stroke="${soft}" opacity=".8" stroke-dasharray="5 4" stroke-width="2" fill="none"/>` : ""}
    ${!other ? "" : apart ? ghost.map(point).map(([px,py]) => `<circle class="kept-curve" cx="${px}" cy="${py}" r="6" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 2.5" opacity=".7"/>`).join("") : `<path class="kept-curve" d="M${ghost.map(point).join("L")}" stroke="var(--ink)" opacity=".6" stroke-dasharray="8 6" stroke-width="2.2" stroke-linejoin="round" fill="none"/>`}`;
  const strokes = legs.map((leg,i) => {
    const heat = part => { const s = path.at(Math.min(4,i+part)); return path.cycle==="staged-combustion" ? s.released : s.Q; }, drawn = leg.map(point);
    const tone = (a,b) => { const q = heat(Math.min(b,1-1e-9))-heat(a); return Math.abs(q)<1e-6*Math.max(1,Math.abs(path.heat ?? path.Qhot ?? 1)) ? soft : q>0 ? warm : cool; };
    // Within a stroke the fuel may burn for a part of the time only.
    let runs = "", from = 0, colour = tone(0,1/fine);
    for (let j=1;j<=fine;j++) { const next = j<fine ? tone(j/fine,(j+1)/fine) : ""; if (next!==colour) { runs += `<path d="M${drawn.slice(from,j+1).join("L")}" stroke="${colour}" stroke-linejoin="round" fill="none"/>`; from = j; colour = next; } }
    return `<g class="process-leg" color="${tone(0,1)}">${runs}${arrow(drawn)}</g>`;
  });
  return { grid, point, strokes, points, other };
}

export function statePlot({ path, gas, leg, t, still, kept:other }, which = "f") {
  const { energy, entropy } = counted(path), unit = which==="t" ? "K" : energy, key = valueOf[which];
  const show = (x,digits) => minus(x.toFixed(digits)), small = Math.max(...[0,1,2,3].map(i => Math.abs(energiesOf(path.at(i),path,i).s)))<10;
  noteTable(() => ({ columns:["position",`S (${entropy})`,"T (K)",...Object.values(energies).map(([,letter]) => `${letter} (${energy})`)],
    rows:Array.from({length:161},(_,i) => { const it = energiesOf(path.at(i/40),path,i/40); return [i/40,it.s,it.T,...Object.keys(energies).map(name => it[name])]; }) }));
  if (!sheets.has(path)) sheets.set(path,{});
  const kept = sheets.get(path), { grid, point, strokes, points } = kept[which]?.other===other && kept[which] || (kept[which] = sheet(path,which,other));
  const at = still ?? t, now = energiesOf(still===undefined ? gas : path.at(still),path,at), [x,y] = point([now.s,now[key]]), on = still===undefined ? leg : Math.max(0,Math.ceil(still)-1);
  const reading = `<g fill="${ink}" font-size="18" font-weight="500">${text(12,20,`${upright[which][1]} = ${show(now[key],1)} ${unit}`,"start")}${text(right,20,`S = ${show(now.s,small ? 3 : 1)} ${entropy}`,"end")}</g>`;
  if (points.length) {
    // Three streams that are there at once. The model has no states between them.
    const spot = Object.fromEntries(points.map(([name,p]) => [name,point(p)])), colour = { inlet:ink, hot:warm, cold:cool }, chosen = on<2 ? "inlet" : on===2 ? "hot" : "cold";
    const name = { inlet:"Supply", hot:"Hot outlet", cold:"Cold outlet" };
    return `${reading}${grid}${["hot","cold"].map(out => `<path d="M${spot.inlet}L${spot[out]}" stroke="${colour[out]}" stroke-width="2" stroke-dasharray="4 5" fill="none"/>`).join("")}
      ${points.map(([id]) => { const [px,py] = spot[id], right = px>300, under = id==="hot" ? py<floor-34 : py<top+24; return `${id===chosen ? `<circle class="process-marker" cx="${px}" cy="${py}" r="13" fill="${colour[id]}" opacity=".2"/>` : ""}<circle cx="${px}" cy="${py}" r="6" fill="${colour[id]}" stroke="var(--paper)" stroke-width="2"/>${text(px+(right ? -13 : 13),py+(under ? 24 : -13),name[id],right ? "end" : "start",`font-size="16" fill="${ink}"`)}`; }).join("")}`;
  }
  return `${reading}${grid}${strokes.map((svg,i) => `<g stroke-width="${i===on && at<=4 ? 5 : 2.4}">${svg}</g>`).join("")}
    <circle cx="${x}" cy="${y}" r="13" fill="${warm}" opacity=".15"/><circle class="process-marker" cx="${x}" cy="${y}" r="6" fill="${warm}" stroke="var(--paper)" stroke-width="2"/>`;
}
