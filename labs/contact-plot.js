import { ink, soft, hot, cold, label, stroke, samples } from "./space.js";
import { axes, noteTable } from "./stat-axes.js";
import { speedDensity } from "./distributions.js";
import { chanceCharts } from "./contact-stats.js";
import { kelvins } from "./contact-values.js";
import { substances, isGas, isSpins, energy, entropy, temperatureOf, rms } from "../js/bodies.js";
import { R } from "../js/thermo.js";
import { clock, onward, common } from "../js/heat-flow.js";

const dashed = 'stroke-dasharray="6 5"', tone = [hot,cold];
const sides = f => [f.a,f.b];
const named = (f, i) => (i ? "B · " : "A · ")+substances[sides(f)[i].key].name;
const nice = span => { const p = 10**Math.floor(Math.log10(span)); return p*[1,2,2.5,5,10].find(k => p*k>=span-1e-12); };
const ticks = (lo, hi, step) => { const out = []; for (let k=Math.ceil(lo/step-1e-9);k*step<=hi+1e-9*step;k++) out.push(+(k*step).toPrecision(9)); return out; };
/** Seconds in the unit that suits a length of time: [name, seconds in it]. */
export const unitOf = span => span>=7200 ? ["hours",3600] : span>=150 ? ["minutes",60] : ["seconds",1];
export const hiddenAway = f => f.params?.show==="hidden";
/** Only hidden temperatures need a thermometer. Beside two that are shown it would be a third number to read. */
export const measuring = f => hiddenAway(f) && !f.small;

// Marks at least this far apart. Infinity stays, whatever is near it.
const apartBy = (gap, marks) => marks.reduce((kept,v) => { const last = kept.at(-1); return last===undefined || v-last>=gap ? [...kept,v] : v===0 || Math.abs(v)<1e-12 ? [...kept.slice(0,-1),v] : kept; },[]);
// Both temperatures against time, and how they go on if nobody touches them.
function time(f) {
  const { trace, real, small } = f, from = trace[0].real, rate = f.lapse, end = Math.max(from+clock.end*rate,real+.2*clock.end*rate), [name,unit] = unitOf(end-from);
  // What comes next would give a hidden temperature away before the thermometer settles.
  const hidden = hiddenAway(f), ahead = small || hidden ? [] : onward(f,end), keys = [...(hidden ? [] : ["a","b"]),...(measuring(f) ? ["p"] : [])];
  const rows = [...trace.filter(s => s.real<=real+1e-9),{ real, a:f.a.T, b:f.b.T, p:f.probe.T }];
  const all = [...rows.flatMap(s => keys.map(k => s[k])),...ahead.flatMap(r => keys.map(k => r[["real","a","b","p"].indexOf(k)]))].filter(Number.isFinite);
  let lo = 100*Math.floor((Math.min(...all)-20)/100), hi = 100*Math.ceil((Math.max(...all)+20)/100);
  if (hi-lo<300) hi = lo+300;
  // The temperature of magnets can pass through infinity. Height is −1000/T there, in which hotter is always higher.
  const spins = sides(f).some(b => isSpins(b.key)), up = T => spins ? -1000/T : T, marks = [100,150,200,300,600,Infinity,-600,-300,-200,-150,-100,-50];
  if (spins) {
    const ups = all.map(up), below = Math.min(...ups), above = Math.max(...ups);
    lo = Math.min(-7,1.1*below); hi = above<.9 ? 1 : 1.15*above+1;
    noteTable(() => ({ columns:["curve","Time (s)","Temperature (K)"], rows:keys.flatMap(k => rows.map(s => [({ a:"A",b:"B",p:"Thermometer" })[k],s.real,s[k]])) }));
  }
  const step = nice((end-from)/unit/5), value = hidden ? "Hidden until measured" : f.eq ? `Both meet at ${kelvins(f.eq)} K` : "Apart";
  const { x, y, grid, curve, dot } = axes({ x:[from/unit,end/unit], y:[lo,hi], xticks:ticks(from/unit,end/unit,step), yticks:spins ? apartBy((hi-lo)/13,marks.map(up).filter(v => v>=lo && v<=hi)) : ticks(lo,hi,nice((hi-lo)/4)), ...(spins && { ytickLabel:v => Math.abs(v)<1e-9 ? "∞" : (-1000/v).toFixed(0).replace("-","−") }),
    xlabel:small ? "Time (box crossings of helium)" : `Time (${name})`, ylabel:spins ? "Hotter is higher (K)" : "Temperature (K)", title:"Temperature", value:small && f.eq && !hidden ? `Shared out: ${f.eq.toFixed(0)} K` : value });
  const colour = { a:hot, b:cold, p:ink }, wide = { a:3, b:3, p:1.8 }, drawn = [...keys].reverse();
  const since = f.since!==null && f.since>from ? stroke(`M${x(f.since/unit)} 40V258`,soft,1.3,"none",'stroke-dasharray="3 4"')+label(x(f.since/unit)+5,54,"joined",soft,14,"start") : "";
  const goal = small && f.eq && !hidden ? stroke(`M79 ${y(up(f.eq))}H489`,soft,1.3,"none",dashed) : "";
  return grid+since+goal
    + drawn.map(k => curve(ahead.map(r => [r[0]/unit,up(r[["real","a","b","p"].indexOf(k)])]),colour[k],1.7,dashed+' opacity=".7"')).join("")
    + drawn.map(k => curve(rows.map(s => [s.real/unit,up(s[k])]),colour[k],wide[k])).join("")
    + drawn.map(k => dot(real/unit,up({ a:f.a.T, b:f.b.T, p:f.probe.T }[k]),colour[k],k==="p" ? 4 : 5.5)).join("");
}

// The entropy of each body against its energy, per mole. One over the temperature is the slope.
function slope(f) {
  const same = sides(f).every(b => substances[b.key].kind==="atoms"), d = f.dims, spins = sides(f).some(b => isSpins(b.key)), small = spins && sides(f).every(b => b.U/b.n<13500), tall = same || small ? [-15,15] : [-30,30], wide = same || small ? 14 : 24;
  const point = (key, T) => [energy(key,T,d)/1000,entropy(key,T,d)-entropy(key,300,d)];
  const over = key => isSpins(key) ? samples(160,u => temperatureOf(key,R*substances[key].gap*(.0005+.999*u))) : samples(120,u => 60*(1100/60)**u), keys = same ? [f.a.key] : [...new Set(sides(f).map(b => b.key))];
  noteTable(() => ({ columns:["body","Temperature (K)","Energy per mole (kJ/mol)","Entropy change (J/(mol K))"], rows:[...keys.flatMap(key => over(key).map(T => [substances[key].name,T,...point(key,T)])),...sides(f).map((b,i) => ["AB"[i],b.T,...point(b.key,b.T)])] }));
  const { x, y, grid, curve, dot } = axes({ x:[0,wide], y:tall, xticks:ticks(0,wide,same ? 2 : 4), yticks:ticks(...tall,same ? 5 : 10), xlabel:"Energy per mole (kJ/mol)", ylabel:"ΔS from 300 K (J/(mol K))",
    title:"Slope = 1/T", value:`A ${(1000/f.a.T).toFixed(2)} · B ${(1000/f.b.T).toFixed(2)} mK⁻¹`.replaceAll("-","−") });
  const inside = ([u,v]) => u<=wide && v>=tall[0] && v<=tall[1];
  const lines = keys.map(key => curve(over(key).map(T => point(key,T)).filter(inside),same ? soft : tone[sides(f).findIndex(b => b.key===key)],same ? 2.2 : 1.8));
  // A tangent of one length on the screen, whatever its slope.
  const tangents = sides(f).map((b,i) => {
    const [u,v] = point(b.key,b.T), up = 1000/b.T, sx = x(1)-x(0), sy = y(0)-y(1), long = (i ? 62 : 74)/Math.hypot(sx,up*sy);
    const ends = [-1,1].map(way => { const climbs = way*up>0, most = Math.min(long,way>0 ? wide-u : u,Math.abs(up)<1e-9 ? Infinity : (climbs ? tall[1]-v : v-tall[0])/Math.abs(up)); return [u+way*most,v+way*most*up]; });
    return stroke(`M${x(u)} ${y(v)}V258`,tone[i],1.3,"none",dashed)+stroke("M"+ends.map(([p,q]) => x(p)+" "+y(q)).join("L"),tone[i],i ? 3 : 5,"none",i ? 'stroke-dasharray="9 5"' : "")+dot(u,v,tone[i],i ? 5 : 7);
  });
  return grid+lines.join("")+tangents.join("");
}

/** The entropy per mole of both, below its most, when B holds this share of the energy. */
export function shortfall(f) {
  const d = f.dims, [a,b] = sides(f), total = a.U+b.U, n = a.n+b.n;
  const at = (body, U) => { const T = temperatureOf(body.key,U/body.n,d,body.T); return { T, S:body.n*(entropy(body.key,T,d)-entropy(body.key,300,d)) }; };
  // Most entropy where both have one temperature.
  const T = common([a,b],d), most = [a,b].reduce((s,body) => s+body.n*(entropy(body.key,T,d)-entropy(body.key,300,d)),0);
  const fits = (body, U) => !isSpins(body.key) || U>0 && U<body.n*R*substances[body.key].gap;
  return { T, best:b.n*energy(b.key,T,d)/total, of(share) {
    if (!fits(a,(1-share)*total) || !fits(b,share*total)) return { s:-Infinity, cold:0 };
    const p = at(a,(1-share)*total), q = at(b,share*total);
    return { s:(p.S+q.S-most)/n, cold:Math.min(p.T<0 ? Infinity : p.T,q.T<0 ? Infinity : q.T) };
  } };
}
function split(f) {
  const { T, best, of } = shortfall(f), total = f.a.U+f.b.U, now = f.b.U/total, began = (f.b.U-f.b.gained)/(total-f.a.gained-f.b.gained), low = -5;
  const { grid, curve, dot } = axes({ x:[0,100], y:[low,0], xticks:[0,20,40,60,80,100], yticks:[-5,-4,-3,-2,-1,0], xlabel:"Share of the energy in B (%)", ylabel:"ΔS from the top (J/(mol K))",
    title:"Total entropy", value:`Most at ${kelvins(T)} K` });
  const part = (from, to, n) => samples(n,u => from+(to-from)*u).map(x => [x,of(x)]).filter(([,p]) => p.s>=low && p.cold>40).map(([x,p]) => [100*x,p.s]);
  const moved = Math.abs(now-began)>1e-4 && of(began).s>=low;
  return grid+curve([...part(.005,best,70),...part(best,.995,70)],soft,2.2)+stroke(`M${79+410*best} 40V258`,soft,1.3,"none",dashed)
    + (moved ? curve(part(began,now,30),ink,4)+dot(100*began,of(began).s,"var(--paper)",5).replace('stroke="var(--paper)"',`stroke="${soft}"`) : "")
    + `<circle cx="${79+410*best}" cy="40" r="9" fill="none" stroke="${ink}" stroke-width="2"/>`+(of(now).s>=low ? dot(100*now,of(now).s,ink,6) : "");
}

// How fast the atoms or molecules of each gas are.
function speeds(f) {
  const d = f.dims, gases = sides(f).map((b,i) => [b,i]).filter(([b]) => isGas(b.key)), least = Math.min(...gases.map(([b]) => Math.min(b.T,b.start)/substances[b.key].mass));
  const peak = .62/(Math.sqrt(8.314462618*least*1000)/1000), tall = [1,1.5,2,3,4,5,6].find(v => v>=peak*(f.small ? 1.25 : 1)) ?? 6;
  const { grid, curve, dot, x, y } = axes({ x:[0,5], y:[0,tall], xticks:[0,1,2,3,4,5], yticks:ticks(0,tall,nice(tall/4)), xlabel:"Speed (km/s)", ylabel:"Density (s/km)",
    title:"Speeds", value:gases.map(([b,i]) => `${"AB"[i]} ${rms(b.key,b.T,d).toFixed(0)} m/s`).join(" · ") });
  return grid+gases.map(([b,i]) => {
    const v = rms(b.key,b.T,d)/1000, sigma = v/Math.sqrt(d), density = u => speedDensity(u,sigma,d), seen = b.speeds, all = seen?.reduce((s,n) => s+n,0), wide = seen && 5/seen.length;
    const bars = all ? Array.from(seen,(n,k) => { const h = Math.min(tall,n/all/wide); return n ? `<rect x="${x(k*wide)}" y="${y(h)}" width="${410/seen.length}" height="${258-y(h)}" fill="${tone[i]}" opacity=".28"/>` : ""; }).join("") : "";
    return bars+curve(samples(200,u => [5*u,density(5*u)]),tone[i],2.8,i ? dashed : "")+stroke(`M${x(v)} 258V${y(density(v))}`,tone[i],1.4,"none",dashed)+dot(v,density(v),tone[i]);
  }).join("")+(gases.length<2 ? label(300,80,sides(f).some(b => isSpins(b.key)) ? "Magnets turn, but stay in place" : "The atoms of copper stay in place",soft,16) : "");
}

const veiled = () => axes({ x:[0,1], y:[0,1], xticks:[], yticks:[], xlabel:"", ylabel:"", title:"Hidden", value:"" }).grid+label(284,140,"This plot would give the temperatures away.",ink,17)+label(284,166,"Measure both first, then show them.",soft,16);
export const names = { time:"Time", slope:"Slope", equilibrium:"Equilibrium", atoms:"Speeds", packet:"Packet", one:"One atom", back:"Backwards" };
export function contactChart(f, plot) {
  const draw = { time, slope, equilibrium:split, atoms:speeds, ...chanceCharts }[plot] ?? time;
  return '<g class="contact-chart" stroke-linejoin="round">'+(hiddenAway(f) && plot!=="time" ? veiled() : draw(f))+"</g>";
}
export const legends = (f, plot) => {
  const [a,b] = [0,1].map(i => [named(f,i),tone[i]]), two = isGas(f.b.key) || plot!=="atoms" ? [a,b] : [a], list = isGas(f.a.key) || plot!=="atoms" ? two : two.slice(1);
  if (hiddenAway(f)) return [["Thermometer",ink]];
  if (plot==="one") return [];
  if (plot==="back") return [["From A to B",hot],["From B to A",cold]];
  return plot==="equilibrium" ? [["Now, and the way here",ink],["Any other split",soft]] : list;
};
