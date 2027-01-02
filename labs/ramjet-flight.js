import { fastest, balance, engine, dragOf, settingsOf } from "../js/ramjet-flight.js";
import { room } from "./space.js";

// A ramjet that flies: what the hands can do, the forces in the picture, and its plots.
const ink = "var(--ink)", soft = "var(--soft)", hot = "var(--accent)", cool = "var(--blue)", paper = "var(--paper)", grid = "var(--grid)";
const fmt = n => Number(n.toFixed(2)), two = n => n.toFixed(2);
const text = (x, y, value, anchor = "middle", more = "") => `<text x="${fmt(x)}" y="${fmt(y)}" text-anchor="${anchor}" ${more}>${value}</text>`;
const nice = span => { const p = 10**Math.floor(Math.log10(span)); return p*[1,2,2.5,5,10].find(k => p*k>=span*(1-1e-9)); };
const force = N => `${(N/1000).toFixed(1).replace("-","−")} kN`;
const clock = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;

// What it does right now, from the forces on it.
function stateOf(it) {
  const { now, mach } = it, by = it.acceleration;
  if (it.idle) return "down";
  if (mach>=fastest-.001) return "end";
  if (Math.abs(by)<.02*Math.max(1,now.thrust/it.params.mass/9.81)) return "steady";
  return by>0 ? "faster" : "slower";
}
const statusOf = it => ({ down:"No speed left", end:`Mach ${fastest}, where this model ends` }[stateOf(it)] ?? `Mach ${two(it.mach)} · ${clock(it.seconds)}`);
function captionOf(it) {
  const state = stateOf(it);
  if (state==="down") return "No speed left. Press Release again";
  if (it.burnt) return `The liner burnt through at ${Math.round(it.burnt)} K`;
  if (it.boosting) return "The booster pushes";
  if (it.lit && it.params.heat && !it.now.burns) return "Too slow to burn";
  if (it.now.share<.995 && it.now.burns) return `${Math.round(100*(1-it.now.share))}% of the air spills round the inlet`;
  return { faster:"Thrust beats drag", slower:"Drag beats thrust", steady:"Thrust equals drag", end:"The model ends here" }[state];
}
// The buttons under the picture. Each is [id, name, what it does, held or pressed].
const acts = it => [
  ["boost","Booster","Hold to push with a 15 kN rocket",true],
  ["brake","Air brake","Hold to put plates out into the air",true],
  it.burnt ? ["flame","New liner","Fit a new burner liner and light it"] : it.lit ? ["flame","Cut flame","Shut off the fuel"] : ["flame","Light flame","Turn the fuel on again"],
  ["again","Release again","Start again at the release speed"],
];
const fixed = (n, digits = 1) => n.toFixed(digits).replace("-","−");
const row = (key, name, value) => `<div data-help="reading:${key}"><dt>${name}</dt><dd>${value}</dd></div>`;
// The equation of motion with its numbers, and the readings beside it.
function math(it) {
  const pull = it.now.thrust+it.boost, kN = n => room(fixed(n/1000,1),5);
  return {
    equation: "<var>m</var> d<var>u</var>/d<var>t</var> = <var>F</var> − <var>D</var>",
    readings: [["M","Mach",room(two(it.mach),4),""],["F","Thrust",kN(pull),"kN"],["D","Drag",kN(it.drag),"kN"],["u","Speed",room(Math.round(it.speed),4),"m/s"],["a","Gain",room(fixed(it.acceleration,1),6),"m/s²"]],
    substitution: `<span>${kN(pull)} − ${kN(it.drag)}</span> <strong>= ${room(fixed((pull-it.drag)/1000,1),5)} kN</strong>`,
  };
}
function balanceRows(it) {
  const { now } = it;
  return { heading:"Fuel into motion", law:"<var>η</var> = <var>F u</var> / <var>Q̇</var>",
    detail:row("liner","Burner wall",`${Math.round(it.liner)} K`),
    rows:row("fuel","Fuel flow",`${fixed(now.fuel,2)} kg/s`)+row("fuel","Fuel used",`${fixed(it.fuel,1)} kg`)+row("share","Heat into motion",`${fixed(100*shareOf(it),1)}%`)+row("impulse","Specific impulse",`${Math.round(impulseOf(it))} s`),
    note:`The burner wall gives way at ${it.params.liner} K. More heat gives more thrust and brings it closer.` };
}
function summary(it) {
  const list = balanceOf(it.params), low = list.find(b => !b.steady), top = list.findLast(b => b.steady);
  const words = !list.length ? engine(1,settingsOf(it.params)).thrust>dragOf(1,it.params.drag) ? "Thrust beats drag over the whole range." : "Drag beats thrust at every speed. Give it more heat or less drag."
    : `${low ? `Below Mach ${two(low.mach)} it loses speed, so something else has to bring it there. ` : ""}${top ? `Above that it gains speed until Mach ${two(top.mach)}, and comes back to it after a push.` : "Above that it gains speed up to Mach 5, where this model ends."}`;
  return `<h2>A speed to hold</h2><dl>${row("air","Air that goes in",`${Math.round(100*it.now.share)}%`)}${row("kept","Total pressure kept",`${fixed(100*it.now.kept,1)}%`)}<div><dt>Distance</dt><dd>${fixed(it.distance/1000,1)} km</dd></div></dl><p>${words}</p>`;
}
const limitsOf = new Map();
function balanceOf(p) {
  const s = settingsOf(p), key = JSON.stringify(s);
  if (!limitsOf.has(key)) { if (limitsOf.size>200) limitsOf.clear(); limitsOf.set(key,balance(s)); }
  return limitsOf.get(key);
}
// What to press first, for an engine that is losing its speed.
function hintOf(it) {
  const list = balanceOf(it.params), low = list.find(b => !b.steady);
  if (it.burnt || it.boosting || it.seconds<1.5 || stateOf(it)==="faster" || stateOf(it)==="steady") return "";
  if (!list.length) return "It cannot hold any speed like this. Try more heat or less drag.";
  return low && it.mach<low.mach ? `Hold this until Mach ${(low.mach+.05).toFixed(1)}${it.lit ? "" : ", then light the flame"}` : "";
}

// Thrust against drag under the picture: two arrows that pull from one point.
export function forces(it) {
  const pull = it.now.thrust+it.boost, drag = it.drag, most = nice(Math.max(pull,drag,5000)*1.02), long = 205*pull/most, back = 205*drag/most;
  const arrow = (x, tone, name) => Math.abs(x)<1 ? "" : `<path class="${name}" d="M254 ${292}H${fmt(254+x-Math.sign(x)*Math.min(9,Math.abs(x)))}" stroke="${tone}" stroke-width="9" stroke-linecap="butt"/><path d="M${fmt(254+x)} 292l${fmt(-Math.sign(x)*Math.min(12,Math.abs(x)))} -9v18Z" fill="${tone}"/>`;
  return `<g class="jet-forces">${text(14,272,`Thrust ${force(pull)}`,"start",`fill="${hot}" font-size="19"`)}${text(494,272,`Drag ${force(drag)}`,"end",`fill="${cool}" font-size="19"`)}
    ${arrow(-long,hot,"thrust-arrow")}${arrow(back,cool,"drag-arrow")}<circle cx="254" cy="292" r="5" fill="${ink}"/></g>`;
}

// ---- Plots ----
const left = 70, edge = 492;
const line = (points, tone, name, more = "") => points.length>1 ? `<path class="${name}" d="M${points.map(([x,y]) => `${fmt(x)} ${fmt(y)}`).join("L")}" fill="none" stroke="${tone}" stroke-width="2.6" stroke-linejoin="round" ${more}/>` : "";
const dot = (x, y, tone) => `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="5.5" fill="${tone}" stroke="${paper}" stroke-width="2"/>`;
const ring = (b, x, y) => `<circle class="balance-${b.steady ? "steady" : "loose"}" cx="${fmt(x)}" cy="${fmt(y)}" r="6.5" fill="${b.steady ? ink : paper}" stroke="${ink}" stroke-width="2"><title>${b.steady ? "Comes back to" : "Needs more than"} Mach ${two(b.mach)}</title></circle>`;
const head = (a, b) => `<g fill="${ink}" font-size="19" font-weight="500">${text(14,24,a,"start")}${text(edge,24,b,"end")}</g>`;
const steps = (lo, hi, count) => { const by = nice((hi-lo)/count), out = []; for (let v=Math.ceil(lo/by-1e-9)*by;v<=hi+by*1e-6;v+=by) out.push(Number(v.toFixed(6))); return out; };
const settles = list => { const top = list.findLast(b => b.steady), low = list.find(b => !b.steady); return top ? `Settles at Mach ${two(top.mach)}` : low ? "No top speed below Mach 5" : engineNever; };
const engineNever = "Drag always wins";
const thin = (rows, most = 420) => { const every = Math.ceil(rows.length/most); return rows.filter((_,i) => i%every===0 || i===rows.length-1); };

// Speed over time, with the speeds at which thrust equals drag, and the two forces below it.
export function historyChart({ going:it, span, seconds }) {
  const rows = it.history, now = rows.at(-1)[0], recent = span==="recent", long = recent ? seconds : nice(Math.max(10,now*1.04)), from = recent ? Math.max(0,now-long) : 0;
  const x = s => left+(edge-left)*(s-from)/long, seen = thin(rows.filter(r => r[0]>=from-.1));
  const list = balanceOf(it.params), mostM = Math.max(1,Math.ceil(2*Math.max(...seen.map(r => r[1]),...list.map(b => b.mach))*1.04)/2), y = M => 158-112*M/mostM;
  const mostF = nice(1.02*Math.max(5000,...seen.map(r => Math.max(r[2],r[3])))), v = N => 264-80*Math.min(1,N/mostF), last = rows.at(-1);
  const along = steps(from,from+long,5).filter(s => s<=from+long);
  return `<g class="flight-history">${head(`Mach ${two(it.mach)}`,`${room(now.toFixed(1),5)} s`)}
    <g stroke="${grid}">${along.map(s => `<path d="M${fmt(x(s))} 46V158M${fmt(x(s))} 184V264"/>`).join("")}${steps(0,mostM,4).map(M => `<path d="M${left} ${fmt(y(M))}H${edge}"/>`).join("")}${[0,.5,1].map(k => `<path d="M${left} ${264-80*k}H${edge}"/>`).join("")}</g>
    <g font-size="15" fill="currentColor">${steps(0,mostM,4).map(M => text(left-8,y(M)+5,M,"end")).join("")}${[0,.5,1].map(k => text(left-8,264-80*k+5,Number((mostF*k/1000).toPrecision(3)),"end")).join("")}${along.map(s => text(x(s),285,s)).join("")}</g>
    <g font-size="16" fill="${ink}"><g transform="translate(17 102) rotate(-90)">${text(0,0,"Mach")}</g><g transform="translate(17 224) rotate(-90)">${text(0,0,"kN")}</g>${text((left+edge)/2,308,"Time of flight (s)")}</g>
    ${list.map(b => `<path class="${b.steady ? "top-speed" : "least-speed"}" d="M${left} ${fmt(y(b.mach))}H${edge}" stroke="${b.steady ? ink : soft}" stroke-width="1.6" stroke-dasharray="${b.steady ? "9 4" : "3 5"}"/>${text(edge-4,y(b.mach)+(y(b.mach)>62 ? -6 : 15),b.steady ? "Settles here" : "Needs more than this","end",`font-size="14" fill="${soft}"`)}`).join("")}
    ${line(seen.map(r => [x(r[0]),y(r[1])]),hot,"speed-line")}${dot(x(now),y(last[1]),hot)}
    ${line(seen.map(r => [x(r[0]),v(r[3])]),cool,"drag-line",'stroke-dasharray="7 4"')}${line(seen.map(r => [x(r[0]),v(r[2])]),hot,"thrust-line")}${dot(x(now),v(last[3]),cool)}${dot(x(now),v(last[2]),hot)}</g>`;
}

const curves = new Map();
function curveOf(p) {
  const s = settingsOf(p), key = JSON.stringify(s);
  if (!curves.has(key)) {
    if (curves.size>60) curves.clear();
    curves.set(key,Array.from({length:101},(_,i) => { const M = fastest*i/100; return [M,engine(M,s).thrust,dragOf(M,s.drag)]; }));
  }
  return curves.get(key);
}
// Thrust and drag over the whole range of speeds. They cross where the speed stays.
export function forcesChart({ going:it }) {
  const list = curveOf(it.params), most = nice(1.04*Math.max(...list.map(r => r[1]),5000)), x = M => left+(edge-left)*M/fastest, y = N => 254-208*Math.max(0,Math.min(1.02,N/most)), meet = balanceOf(it.params);
  const pull = it.now.thrust+it.boost, drag = it.drag;
  return `<g class="flight-forces"><defs><clipPath id="force-area"><path d="M${left} 42H${edge}V254H${left}Z"/></clipPath></defs>${head(settles(meet),`Now Mach ${two(it.mach)}`)}
    <g stroke="${grid}">${[0,1,2,3,4,5].map(M => `<path d="M${fmt(x(M))} 46V254"/>`).join("")}${[0,.25,.5,.75,1].map(k => `<path d="M${left} ${254-208*k}H${edge}"/>`).join("")}</g>
    <g font-size="16" fill="currentColor">${[0,1,2,3,4,5].map(M => text(x(M),275,M)).join("")}${[0,.25,.5,.75,1].map(k => text(left-8,254-208*k+5,Number((most*k/1000).toPrecision(3)),"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+edge)/2,302,"Flight Mach number")}<g transform="translate(17 150) rotate(-90)">${text(0,0,"Force (kN)")}</g></g>
    <g clip-path="url(#force-area)">${line(list.map(r => [x(r[0]),y(r[1])]),hot,"thrust-curve")}${line(list.map(r => [x(r[0]),254-208*r[2]/most]),cool,"drag-curve",'stroke-dasharray="8 5"')}</g>
    ${meet.map(b => ring(b,x(b.mach),y(dragOf(b.mach,it.params.drag)))).join("")}
    <path d="M${fmt(x(it.mach))} 46V254" stroke="${ink}" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>${dot(x(it.mach),y(drag),cool)}${dot(x(it.mach),y(pull),hot)}</g>`;
}

const maps = new Map(), heats = Array.from({length:25},(_,i) => 50*i);
function mapOf(p) {
  const key = JSON.stringify({ ...settingsOf(p), heat:0 });
  if (!maps.has(key)) {
    if (maps.size>30) maps.clear();
    const at = heat => ({ heat, meet:heat ? balance({ ...settingsOf(p), heat }) : [] }), rows = heats.map(at), first = rows.findIndex(r => r.meet.length);
    // Close the tip: the least heat with which there is any speed to hold.
    if (first>0) { let lo = rows[first-1].heat, hi = rows[first].heat, tip = null; for (let i=0;i<7;++i) { const mid = (lo+hi)/2, row = at(mid); if (row.meet.length) { hi = mid; tip = row; } else lo = mid; } if (tip) rows.splice(first,0,tip); }
    maps.set(key,rows);
  }
  return maps.get(key);
}
// Where the engine gains speed: every speed and every heat. The dot moves along its row.
export function envelopeChart({ going:it }) {
  const rows = mapOf(it.params), x = M => left+(edge-left)*M/fastest, y = q => 254-208*q/1200, here = it.params.heat;
  const limit = steady => rows.flatMap(({ heat, meet }) => { const b = steady ? meet.findLast(b => b.steady) : meet.find(b => !b.steady); return b ? [[x(b.mach),y(heat)]] : []; });
  // Above its least speed the engine gains speed up to the other line, or to the end of the model.
  const gains = rows.filter(r => r.meet.some(b => !b.steady)), ends = gains.map(({ heat, meet }) => [x(meet.findLast(b => b.steady)?.mach ?? fastest),y(heat)]);
  const area = gains.length>1 ? "M"+[...limit(false),...ends.toReversed()].map(p => p.map(fmt).join(" ")).join("L")+"Z" : "";
  return `<g class="flight-map">${head(settles(balanceOf(it.params)),`${here} kJ/kg`)}
    <rect x="${left}" y="46" width="${edge-left}" height="208" fill="var(--trough)" opacity=".55"/><path class="gain-area" d="${area}" fill="${hot}" opacity=".34"/>
    <g stroke="${grid}">${[0,1,2,3,4,5].map(M => `<path d="M${fmt(x(M))} 46V254"/>`).join("")}${[0,300,600,900,1200].map(q => `<path d="M${left} ${fmt(y(q))}H${edge}"/>`).join("")}</g>
    ${line(limit(false),ink,"least-line",'stroke-dasharray="5 4"')}${line(limit(true),ink,"top-line")}
    <g font-size="16" fill="currentColor">${[0,1,2,3,4,5].map(M => text(x(M),275,M)).join("")}${[0,300,600,900,1200].map(q => text(left-8,y(q)+5,q,"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+edge)/2,302,"Flight Mach number")}<g transform="translate(17 150) rotate(-90)">${text(0,0,"Heat (kJ/kg)")}</g></g>
    <path d="M${left} ${fmt(y(here))}H${edge}" stroke="${ink}" stroke-width="1.3" stroke-dasharray="4 4" opacity=".6"/><circle cx="${fmt(x(it.mach))}" cy="${fmt(y(here))}" r="13" fill="${hot}" opacity=".2"/>${dot(x(it.mach),y(here),hot)}</g>`;
}
const prompt = "Cut the flame at top speed and light it again before the speed is gone. Then let the engine go at Mach 0.45 and save it with the booster.";
// The plots that only a flying engine has, and how fast it can be played.
const plots = ["history","forces","envelope"];
const pace = { now:1, choices:[.5,1,5,20], names:["½×","1×","5×","20×"], least:.05, most:60, says:x => x===1 ? "Real time" : x<1 ? `${Number((1/x).toPrecision(2))} times slower than real time` : `${x} times faster than real time` };
export const flightCharts = { history:historyChart, forces:forcesChart, envelope:envelopeChart };
const flightTitles = { history:"Mach number, thrust and drag against time of flight", forces:"Thrust and drag against flight Mach number", envelope:"Burner heat against flight Mach number, with where the engine gains speed" };
const legends = {
  history:[["","Speed and thrust"],["cold","Drag"]], forces:[["","Thrust"],["cold","Drag"],["dot","Settles"]], envelope:[["","Gains speed"],["boundary","Limits"]],
};
function flightTable(plot, it) {
  if (plot==="history") return { columns:["time (s)","Mach","thrust (N)","drag (N)","liner (K)","fuel flow (kg/s)"], rows:it.history };
  if (plot==="forces") return { columns:["Mach","thrust (N)","drag (N)"], rows:curveOf(it.params) };
  if (plot==="envelope") return { columns:["heat (kJ/kg)","Mach","settles"], rows:mapOf(it.params).flatMap(({ heat, meet }) => meet.map(b => [heat,b.mach,b.steady ? 1 : 0])) };
  return null;
}
// How strongly the thrust turns the heat of the fuel into motion, and for how long a
// kilogram of fuel carries its own weight.
const shareOf = it => it.now.fuel>0 && it.now.thrust>0 ? it.now.thrust*it.speed/(it.now.fuel*43e6) : 0;
const impulseOf = it => it.now.fuel>0 && it.now.thrust>0 ? it.now.thrust/(it.now.fuel*9.80665) : 0;

// What each setting and reading means, for whoever points at it.
const helps = {
  mode:() => "<b>One parcel</b>: the engine stands still in the picture, and you follow a little air through it. <b>Fly</b>: the engine has a mass and a drag, so thrust changes its speed. It keeps real time.",
  mach:() => "How fast the engine flies, as a multiple of the speed of sound. A ramjet has no compressor: the speed alone gives the pressure.",
  release:() => "The speed at which an aircraft lets go of the engine. Too slow, and drag wins.",
  heat:p => p.mode === "fly" ? "Heat from the fuel for each kilogram of air. This is the throttle. More heat gives more thrust and a hotter burner." : "Heat from the fuel for each kilogram of air. Heating a flow also costs a little total pressure.",
  recovery:p => p.mode === "fly" ? "How much total pressure the inlet keeps, apart from its shocks. Above Mach 1 the shocks take more, following a standard formula for good inlets." : "How much of the total pressure is left after the inlet. Shocks and friction take the rest.",
  mass:() => "What the engine has to speed up. A heavy one changes its speed slowly, but ends at the same top speed.",
  drag:() => "The drag of the whole craft, as an area that stops all the air it meets, compared with the area of the inlet. Lower is sleeker.",
  nozzle:() => "<b>Adjusts</b>: the nozzle always suits the flow. <b>Fixed</b>: its narrowest part has one size. Too small, and air spills round the inlet. Too large, and the shock moves in and wastes pressure.",
  throat:() => "The narrowest part of the fixed nozzle, compared with the inlet. Each speed and heat has one size that suits it best.",
  liner:() => "How hot the wall of the burner can get. It follows its gas within a few seconds, and burns through above this.",
};
const readings = {
  liner:() => "The temperature of the burner wall. Above its limit it burns through, and the fire goes out.",
  fuel:() => "Kerosene with 43 MJ in each kilogram.",
  impulse:() => "How many seconds a kilogram of fuel can lift its own weight. Rockets reach about 300 to 450 s, because they carry their oxygen too.",
  share:() => "The part of the heat of the fuel that pushes the craft along: thrust times speed, over heat.",
  air:() => "The part of the air in front of the inlet that goes in. The rest spills round it.",
  kept:() => "The total pressure after the inlet, compared with that of the air outside.",
};
export function explainRamjet(key, p) {
  const [kind, name] = key.split(":");
  return (kind === "reading" ? readings[name] : helps[key])?.(p) ?? "";
}

// All that the page needs to show it.
export const ramjetFlight = { plots, pace, prompt, legends, titles:flightTitles, acts, stateOf, statusOf, captionOf, hintOf, balanceOf, math, balanceRows, summary, table:flightTable };
