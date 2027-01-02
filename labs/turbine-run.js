import { balance, steady, built, pressed, surgeFlow, loadOf, frictionOf, airflow, top } from "../js/turbine-run.js";
import { room } from "./space.js";
import { ink, soft, hot, cool, grid, left, edge, fmt, text, nice, line, dot, ring, head, steps, timeChart } from "./run-plot.js";

// A gas turbine that runs by itself: what hands can do to it, its readings and its plots.
const fixed = (n, digits = 1) => n.toFixed(digits).replace("-","−");
const percent = (n, digits = 1) => fixed(100*n,digits)+"%";
const MW = W => room(fixed(Math.abs(W)<5e3 ? 0 : W/1e6,2),5);
const clock = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;

const limits = new Map(), once = (map, key, make, most = 120) => { if (!map.has(key)) { if (map.size>most) map.clear(); map.set(key,make()); } return map.get(key); };
const keyOf = ({ ratio, compressor, turbine, fuel, vane, guard, throttle, load, opening }) => JSON.stringify([ratio,compressor,turbine,fuel,vane,guard,throttle,load,opening]);
const balanceOf = p => once(limits,keyOf(p),() => balance(p));

function stateOf(it) {
  if (it.idle) return "rest";
  const by = it.now.torque/it.params.inertia/1047;
  return Math.abs(by)<.0015 ? "steady" : by>0 ? "faster" : "slower";
}
const statusOf = it => it.idle ? "At rest" : `${percent(it.n,0)} speed · ${clock(it.seconds)}`;
function captionOf(it) {
  if (it.melted) return `The turbine blades melted at ${Math.round(it.melted)} K`;
  if (it.surging) return "Surge: the air turns back through the compressor";
  if (it.tripped) return `Over ${100*top}% speed, so the trip cut the fuel`;
  if (it.starting && !it.lit) return it.n>.2 ? "Fast enough to light the flame" : "The starter turns the shaft";
  return { rest:"At rest. Hold the starter", faster:"The turbine gives more than it has to", slower:it.lit ? "The turbine gives too little" : "No flame, so the shaft slows down", steady:"The turbine gives just what is taken" }[stateOf(it)];
}
const acts = it => [
  ["start","Starter","Hold to turn the shaft with an electric motor, up to half speed",true],
  it.melted ? ["fuel","New blades","Fit new turbine blades"] : it.tripped ? ["fuel","Reset and light","Reset the trip and light the flame again"] : it.lit ? ["fuel","Cut flame","Shut off the fuel"] : ["fuel","Light flame","Open the fuel valve and light it"],
  ["again","Start again","Go back to the beginning"],
];
function hintOf(it) {
  if (it.melted || it.tripped || it.lit && it.n>.35) return "";
  if (it.lit) return it.starting ? "Keep holding until half speed" : "Hold this to help it along";
  return it.n>.2 ? "Now light the flame" : it.starting ? "" : "Hold this until 20% speed";
}
const row = (key, name, value) => `<div data-help="reading:${key}"><dt>${name}</dt><dd>${value}</dd></div>`;
const taken = it => it.now.load+frictionOf(it.it,it.n);
function math(it) {
  const { gives, takes } = it.now, other = taken(it);
  return {
    equation:"<span><var>Jω</var> d<var>ω</var>/d<var>t</var></span> = <span><var>P</var><sub>T</sub></span> − <span><var>P</var><sub>C</sub></span> − <span><var>P</var><sub>L</sub></span>",
    readings:[["N","Speed",room(fixed(100*it.n,1),5),"%"],["T₃","Hot gas",room(Math.round(it.now.T),4),"K"],["P<sub>T</sub>","Turbine",MW(gives),"MW"],["P<sub>C</sub>","Compressor",MW(takes),"MW"],["P<sub>L</sub>","Load",MW(other),"MW"]],
    substitution:`<span>${MW(gives)} − ${MW(takes)} − ${MW(other)}</span> <strong>= ${MW(gives-takes-other)} MW</strong>`,
  };
}
const efficiencyOf = it => it.now.feed>0 ? it.now.load/(it.now.feed*it.it.lhv) : 0;
const marginOf = it => { const least = surgeFlow(it.it,it.n); return it.n>.05 ? it.flow/least-1 : null; };
function balanceRows(it) {
  return { heading:"Fuel into power", law:"<var>η</var> = <var>P</var> / <var>Q̇</var>",
    detail:row("blades","Turbine blades",`${Math.round(it.blades)} K`),
    rows:row("feed","Fuel flow",`${fixed(1000*it.now.feed,0)} g/s`)+row("made","Electricity made",`${fixed(it.made/3.6e6,2)} kWh`)+row("efficiency","Efficiency now",percent(efficiencyOf(it)))+row("margin","Room before surge",marginOf(it)===null ? "–" : percent(marginOf(it),0)),
    note:`The blades melt at ${it.params.blades} K. They follow the gas within a few seconds.` };
}
function summary(it) {
  const settles = balanceOf(it.params).findLast(b => b.steady), p = it.params, full = steady(it.it,1,p.throttle/100*it.it.feed,p.fuel,p.opening/100);
  const low = settles && balanceOf(p).findLast(b => !b.steady && b.n<settles.n);
  const words = settles ? `With this fuel and load it settles at ${percent(settles.n,0)} speed.${low ? ` Below ${percent(low.n,0)} it slows down until it stops.` : ""}${settles.n>=top ? " That is above the trip." : ""}`
    : !full ? "With this fuel the compressor surges at full speed." : full.gives>full.takes+frictionOf(it.it,1)+loadOf(it.it,1,p.load) ? "This fuel gives more than the load takes at any speed, so it ends at the trip." : "This fuel can't keep the shaft turning with this load.";
  return `<h2>A speed to hold</h2><dl>${row("flow","Air flow",`${fixed(it.flow,1)} kg/s`)}${row("pressure","Pressure ratio",fixed(it.P/1e5,2))}${row("rpm","Shaft",`${Math.round(it.rpm).toLocaleString("en-GB").replace(/,/g," ")} rpm`)}</dl><p>${words}</p>`;
}

// ---- Plots ----
function historyChart({ going:it, span, seconds }) {
  const settles = balanceOf(it.params).findLast(b => b.steady), rows = it.history.map(([s,n,T,blades]) => [s,100*n,T,Math.min(T,2600),blades]);
  return timeChart({ name:"turbine-history", title:`${percent(it.n)} speed`, rows, span, seconds, along:"Time (s)",
    upper:{ name:"Speed (%)", least:100, whole:20, marks:[{ at:100*top, words:"Trip", first:true, firm:false, name:"trip-speed" },...(settles && settles.n<top ? [{ at:100*settles.n, words:"Settles here", below:true, firm:true, name:"top-speed" }] : [])], lines:[{ of:1, tone:hot, name:"speed-line" }] },
    lower:{ name:"K", least:1600, marks:[{ at:it.params.blades, words:"Blades melt", first:true, firm:false, name:"melts" }], lines:[{ of:3, tone:hot, name:"gas-line" },{ of:4, tone:cool, name:"blade-line", dashed:true }] } });
}

// The compressor map: pressure against flow at each speed. The running point leaves a trail,
// which goes round and round in a surge.
const maps = new Map();
function mapOf(p) {
  return once(maps,JSON.stringify([p.ratio,p.compressor,p.vane]),() => {
    const it = built(p), speeds = [.4,.6,.8,.9,1,1.1].map(n => ({ n, points:Array.from({ length:41 },(_,i) => { const flow = surgeFlow(it,n)*(1+i*.8/40); return [flow,pressed(it,n,flow)/1e5]; }).filter(([,r]) => r>=1) }));
    return { speeds, edge:Array.from({ length:45 },(_,i) => { const n = .1+i*.0238, flow = surgeFlow(it,n); return [flow,pressed(it,n,flow)/1e5]; }) };
  });
}
function compressorChart({ going:it }) {
  const { speeds, edge:limit } = mapOf(it.params), wide = 14, high = nice(1.02*Math.max(...speeds.flatMap(s => s.points.map(p => p[1])))-1)+1;
  const x = m => left+(edge-left)*Math.max(-1,Math.min(wide,m)+2)/(wide+2), y = r => 254-208*Math.max(-.05,Math.min(1.03,(r-1)/(high-1))), on = ([m,r]) => [x(m),y(r)];
  const now = it.seconds, trail = it.history.filter(r => r[0]>now-4).map(r => on([r[5],r[6]])), margin = marginOf(it);
  return `<g class="compressor-map"><defs><clipPath id="map-area"><path d="M${left} 42H${edge}V258H${left}Z"/></clipPath></defs>${head(it.surging ? "Surging" : margin===null ? "At rest" : `${percent(margin,0)} from surge`,`${fixed(it.flow,1)} kg/s`)}
    <g stroke="${grid}">${steps(0,wide,7).map(m => `<path d="M${fmt(x(m))} 46V254"/>`).join("")}${steps(1,high,4).map(r => `<path d="M${left} ${fmt(y(r))}H${edge}"/>`).join("")}</g>
    <g font-size="16" fill="currentColor">${steps(0,wide,7).map(m => text(x(m),275,m)).join("")}${[1,...steps(1,high,4).filter(r => r>1+.12*(high-1))].map(r => text(left-8,y(r)+5,r,"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+edge)/2,302,"Air flow (kg/s)")}<g transform="translate(17 150) rotate(-90)">${text(0,0,"Pressure ratio")}</g></g>
    <g clip-path="url(#map-area)"><path class="surge-area" d="M${left} 254L${limit.map(on).map(p => p.map(fmt).join(" ")).join("L")}V42H${left}Z" fill="${hot}" opacity=".16"/>
      ${speeds.map(({ n, points }) => line(points.map(on),soft,"speed-line",'style="stroke-width:1.6"')).join("")}${line(limit.map(on),ink,"surge-line",'stroke-dasharray="6 4"')}
      ${line(trail,hot,"trail",'opacity=".75"')}</g>
    <g font-size="14" fill="${soft}">${speeds.filter(({ n, points }) => points.length>4 && n!==.9).map(({ n, points }) => { const [u,v] = on(points.findLast(([m]) => m<wide-.9) ?? points[0]); return text(Math.min(u+5,edge-34),Math.max(56,v+(v>240 ? -6 : 4)),Math.round(100*n)+"%","start",'stroke="var(--paper)" stroke-width="4" paint-order="stroke"'); }).join("")}</g>
    ${text(left+12,64,"Surge","start",`font-size="16" fill="${hot}" font-weight="600"`)}${dot(...on([it.flow,it.P/1e5]),hot)}</g>`;
}

// What the turbine gives and what the rest takes, at every speed the shaft could have.
const powers = new Map();
function powersOf(p) {
  return once(powers,keyOf(p),() => {
    const it = built(p), feed = p.throttle/100*it.feed;
    return Array.from({ length:66 },(_,i) => { const n = .02*i, s = n ? steady(it,n,feed,p.fuel,p.opening/100) : { gives:0, takes:0 }; return { n, gives:s ? s.gives/1e6 : null, compressor:s ? s.takes/1e6 : null, all:s ? (s.takes+frictionOf(it,n)+loadOf(it,n,p.load))/1e6 : null }; });
  });
}
function powerChart({ going:it }) {
  const list = powersOf(it.params), known = list.filter(r => r.gives!==null), most = nice(1.04*Math.max(1,...known.flatMap(r => [r.gives,r.all]))), x = n => left+(edge-left)*n/1.3, y = P => 254-208*Math.max(0,Math.min(1.02,P/most));
  const meet = balanceOf(it.params), at = b => steady(it.it,b.n,it.params.throttle/100*it.it.feed,it.params.fuel,it.params.opening/100), top3 = meet.findLast(b => b.steady), holes = list.filter(r => r.gives===null);
  // No steady power exists where the compressor surges, so the lines break off there.
  const stretches = list.reduce((rows,r,i) => { if (r.gives===null) return rows; if (!i || list[i-1].gives===null) rows.push([]); rows.at(-1).push(r); return rows; },[]).filter(row => row.length>1);
  return `<g class="turbine-power">${head(top3 ? `Settles at ${percent(top3.n,0)}` : "No speed to hold",`Now ${percent(it.n,0)}`)}
    ${holes.length ? `<rect class="surges" x="${fmt(x(holes[0].n-.01))}" y="46" width="${fmt(x(holes.at(-1).n+.01)-x(holes[0].n-.01))}" height="208" fill="${hot}" opacity=".16"/>${x(holes.at(-1).n)-x(holes[0].n)>50 ? text((x(holes[0].n)+x(holes.at(-1).n))/2,66,"Surges","middle",`font-size="15" fill="${hot}" font-weight="600"`) : ""}` : ""}
    <g stroke="${grid}">${[0,.2,.4,.6,.8,1,1.2].map(n => `<path d="M${fmt(x(n))} 46V254"/>`).join("")}${[0,.25,.5,.75,1].map(k => `<path d="M${left} ${254-208*k}H${edge}"/>`).join("")}</g>
    <g font-size="16" fill="currentColor">${[0,20,40,60,80,100,120].map(n => text(x(n/100),275,n)).join("")}${[0,.25,.5,.75,1].map(k => text(left-8,254-208*k+5,Number((most*k).toPrecision(3)),"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+edge)/2,302,"Shaft speed (%)")}<g transform="translate(17 150) rotate(-90)">${text(0,0,"Power (MW)")}</g></g>
    ${stretches.map(row => line(row.map(r => [x(r.n),y(r.compressor)]),soft,"compressor-curve",'style="stroke-width:1.8"')+line(row.map(r => [x(r.n),y(r.all)]),cool,"taken-curve",'stroke-dasharray="8 5"')+line(row.map(r => [x(r.n),y(r.gives)]),hot,"given-curve")).join("")}
    ${meet.map(b => { const s = at(b); return s ? ring(b,x(b.n),y(s.gives/1e6)) : ""; }).join("")}
    <path d="M${fmt(x(Math.min(1.3,it.n)))} 46V254" stroke="${ink}" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>${dot(x(Math.min(1.3,it.n)),y((it.now.takes+taken(it))/1e6),cool)}${dot(x(Math.min(1.3,it.n)),y(it.now.gives/1e6),hot)}</g>`;
}
export const turbineCharts = { history:historyChart, flowmap:compressorChart, power:powerChart };
const titles = { history:"Shaft speed, gas temperature and blade temperature against time", flowmap:"Compressor map: pressure ratio against air flow, with the surge line and the running point", power:"Turbine power and the power taken against shaft speed" };
const legends = {
  history:[["","Speed and gas"],["cold","Blades"]], flowmap:[["","Last 4 seconds"],["boundary","Surge line"]], power:[["","Turbine"],["grey","Compressor"],["alternate","Compressor and load"],["dot","Settles"]],
};
function table(plot, it) {
  if (plot==="history") return { columns:["time (s)","speed (%)","gas (K)","blades (K)","load (W)","air flow (kg/s)","pressure ratio"], rows:it.history.map(([s,n,...more]) => [s,100*n,...more]) };
  if (plot==="flowmap") return { columns:["speed (%)","air flow (kg/s)","pressure ratio"], rows:mapOf(it.params).speeds.flatMap(({ n, points }) => points.map(p => [100*n,...p])) };
  if (plot==="power") return { columns:["speed (%)","turbine (MW)","compressor (MW)","compressor, friction and load (MW)"], rows:powersOf(it.params).filter(r => r.gives!==null).map(r => [100*r.n,r.gives,r.compressor,r.all]) };
  return null;
}
const plots = ["history","flowmap","power"];
const pace = { now:1, choices:[.1,1,5,20], names:["⅒×","1×","5×","20×"], least:.02, most:30, says:x => x===1 ? "Real time" : x<1 ? `${Number((1/x).toPrecision(2))} times slower than real time` : `${x} times faster than real time` };
const prompt = "Start it, then give it more fuel and more load in turns. Next, set the guide vanes to Stay open and try to start it again. What does the air do on the Map?";

const helps = {
  mode:() => "<b>One loop</b>: the machine runs steadily, and you follow a kilogram of air through it. <b>Run</b>: the shaft has an inertia and a speed of its own, so you have to start it. It keeps real time.",
  throttle:() => "How far the fuel valve is open. 100% is what the machine was built for at full speed, with gas of 1500 K in front of the turbine.",
  load:() => "What the generator takes. 100% is the net power that the machine was built for. Like a heater, it takes less when the shaft turns slower.",
  vane:() => "<b>Follow the speed</b>: blades at the inlet turn to let in less air while the shaft is slow. <b>Stay open</b>: the compressor gets more than its last stages can pass at low speed, so it surges when you start it.",
  guard:() => "<b>On</b>: the valve gives no more fuel than the pressed air can take. <b>Off</b>: you get all you ask for, and can melt the blades in seconds.",
  opening:() => "How wide the nozzles in front of the turbine are, compared with the design. Narrow ones hold back the air and bring the compressor closer to surge.",
  inertia:() => "How hard it is to change the speed of the shaft. A heavy shaft takes longer to start, and forgives more.",
  blades:() => "The temperature at which the turbine blades melt. Good alloys with cooling stand gas of about 1700 to 1900 K.",
  begin:() => "Where a run begins: at rest, or at the speed that this fuel and load would hold. Where they hold none, it begins at full speed.",
  ratio:p => p.mode==="run" ? "The pressure ratio at full speed. At lower speeds it is much less." : "",
  compressor:p => p.mode==="run" ? "The compressor at its best, at full speed and full flow. Away from there it does worse." : "",
  turbine:p => p.mode==="run" ? "The turbine at its best, when its blades move at half the speed of the gas that meets them." : "",
};
const readings = {
  blades:() => "The temperature of the turbine blades. They follow the gas with a delay of 4 seconds.",
  feed:() => "How much fuel burns now, after the limiter.",
  made:() => "What the generator has made since the start.",
  efficiency:() => "The part of the heat of the fuel that leaves as electricity right now.",
  margin:() => "How much more air flows than the least that the compressor needs at this speed. Below zero the flow breaks down.",
  flow:() => "The air that the compressor passes. Below zero it comes back out of the front.",
  pressure:() => "The pressure in the burner over the pressure outside.",
  rpm:() => "10 000 rpm is full speed.",
};
export function explainTurbine(key, p) {
  const [kind, name] = key.split(":");
  return (kind==="reading" ? readings[name] : helps[key])?.(p) ?? "";
}
export const turbineRunning = { plots, pace, prompt, legends, titles, acts, stateOf, statusOf, captionOf, hintOf, balanceOf, math, balanceRows, summary, table };
