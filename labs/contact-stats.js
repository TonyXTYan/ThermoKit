// Three plots of the Temperature lab on what temperature says about chances: how a packet of
// energy changes the number of arrangements, how the energy of one atom is spread, and how
// often heat runs backwards.
import { ink, soft, hot, cold, label, stroke, samples, round } from "./space.js";
import { axes, noteTable } from "./stat-axes.js";
import { randomFrom } from "./kit/run.js";
import { kelvins } from "./contact-values.js";
import { substances } from "../js/bodies.js";
import { boltzmann, gain, tails, backwards, throws, heatOf } from "../js/chances.js";

const tone = [hot,cold], dashed = 'stroke-dasharray="6 5"';
const sides = f => [f.a,f.b];
const raised = n => String(n).replace("-","−").replace(/./g,c => ({ "−":"⁻",0:"⁰",1:"¹",2:"²",3:"³",4:"⁴",5:"⁵",6:"⁶",7:"⁷",8:"⁸",9:"⁹" })[c]);
const tens = n => "10"+raised(n);
const nice = span => { const p = 10**Math.floor(Math.log10(span)); return p*[1,2,2.5,5,10].find(k => p*k>=span-1e-12*p); };
const ticks = (lo, hi, step) => { const out = []; for (let k=Math.ceil(lo/step-1e-9);k*step<=hi+1e-9*step;k++) out.push(+(k*step).toPrecision(9)); return out; };
/** A factor in few figures: 3.34, 11.2, 4210 or 1.6 × 10⁷. */
export const times = x => { const e = Math.floor(Math.log10(x)); return e>5 || e<-3 ? (x/10**e).toFixed(1)+" × "+tens(e) : x>=999.5 ? x.toFixed(0) : x>=99.95 ? x.toFixed(0) : x>=9.995 ? x.toFixed(1) : +x.toFixed(2)===1 && Math.abs(x-1)>1e-9 ? x.toFixed(4) : x<.1 ? x.toPrecision(2) : x.toFixed(2); };
/** A chance: 40%, 0.22%, or 1 in 10¹⁹. */
export const chance = p => p<=0 ? "never" : p>=.0995 ? (100*p).toFixed(1)+"%" : p>=.001 ? (100*p).toFixed(2)+"%" : "1 in "+(p>1e-6 ? Math.round(1/p).toLocaleString("en-GB") : tens(Math.round(-Math.log10(p))));

/** By what factor each body's arrangements change when the packet goes the chosen way, and both together. */
export function packetFactors(f) {
  const size = +f.params.packet, each = sides(f).map(b => gain(size,b.T)), way = f.params.pass;
  if (way==="none") return { size, way, each, both:null };
  const both = way==="ab" ? [1/each[0],each[1]] : [each[0],1/each[1]];
  return { size, way, each:both, both:both[0]*both[1] };
}
const most = 1500;
function packet(f) {
  const { size, way, each, both } = packetFactors(f), big = Math.max(...each,1), unit = 10**Math.max(0,Math.ceil(Math.log10(big/most)-1e-9));
  noteTable(() => ({ columns:["body","Temperature (K)","Packet (zJ)","Arrangements after / before"], rows:sides(f).map((b,i) => ["AB"[i],b.T,size*(way==="none" ? 1 : (way==="ab")===(i===1) ? 1 : -1),each[i]]) }));
  const wide = 226, high = 172, shown = Math.max(4,big/unit);
  let across = 2;
  while (across*Math.floor(high/(wide/across))<shown) across++;
  const pitch = Math.min(38,wide/across), r = .4*pitch;
  const panels = sides(f).map((b,i) => {
    const x0 = i ? 268 : 16, n = each[i]/unit, full = Math.floor(n+1e-9), rest = n-full, at = k => [round(x0+(k%across+.5)*pitch),round(252-(Math.floor(k/across)+.5)*pitch)];
    const dots = full ? `<path d="${Array.from({length:full},(_,k) => "M"+at(k).join(" ")+"h0").join("")}" stroke="${tone[i]}" stroke-width="${round(2*r)}" stroke-linecap="round" fill="none"/>` : "";
    const part = rest>.004 && r*Math.sqrt(rest)>.3 ? `<circle cx="${at(full)[0]}" cy="${at(full)[1]}" r="${round(r*Math.sqrt(rest))}" fill="${tone[i]}"/>` : "";
    const gone = way!=="none" && (way==="ab")===(i===0), does = way==="none" ? "gets it" : gone ? "gives it" : "gets it";
    return label(x0+4,54,`${"AB"[i]} ${does}: × ${times(each[i])}`,tone[i],19,"start")+dots+part
      + (unit===1 ? `<circle cx="${at(0)[0]}" cy="${at(0)[1]}" r="${round(r+1.5)}" fill="none" stroke="${ink}" stroke-width="1.6"/>` : "")
      + label(x0+4,276,kelvins(b.T)+" K",soft,16,"start");
  });
  return label(8,22,`A packet of ${size} zJ`,ink,18,"start")+label(502,22,both===null ? "How many more arrangements?" : `Both together: × ${times(both)}`,both===null ? soft : ink,18,"end")
    + stroke("M255 42V262","var(--grid)",1)+panels.join("")
    + label(255,302,unit===1 ? "Ringed: one arrangement before. Dots: what it becomes" : `Each dot is ${unit.toLocaleString("en-GB")} for every one before`,soft,16);
}

const note = (title, lines) => axes({ x:[0,1], y:[0,1], xticks:[], yticks:[], xlabel:"", ylabel:"", title, value:"" }).grid+lines.map((words,i) => label(284,136+26*i,words,i ? soft : ink,i ? 16 : 17)).join("");

/** The atom that is followed: what it has shown, and the temperature that its average gives. */
export function watched(f) {
  const i = ["a","b","wall"].indexOf(f.params.one), seen = f.lone.ones[i];
  return { i, seen, name:i<2 ? "atom of "+"AB"[i] : "wall atom", T:seen.all>.5 ? seen.sum/seen.all/boltzmann : NaN, body:i<2 ? sides(f)[i].T : NaN, colour:i<2 ? tone[i] : ink };
}
function one(f) {
  if (!f.small) return note("One atom",["Only moving atoms can be followed.","Press Use moving atoms under the picture."]);
  const { i, seen, name, T, body, colour } = watched(f);
  if (i===2 && !f.joined) return note("One atom",["The wall is held still.","Press Connect to let its atoms move."]);
  const { wide } = f.lone, end = 50, low = -4, top = 0;
  const { grid, curve, x, y } = axes({ x:[0,end], y:[low,top], xticks:ticks(0,end,10), yticks:[-4,-3,-2,-1,0], ytickLabel:tens, xlabel:"Its energy of motion in a plane (zJ)", ylabel:"Share of the time (1/zJ)",
    title:"One "+name, value:Number.isFinite(T) ? `Its average says ${T.toFixed(0)} K` : "Watching…" });
  const line = T => { const k = boltzmann*T, at = e => Math.log10(Math.exp(-e/k)/k), last = Math.min(end,-k*Math.log(k*10**low)); return [[0,at(0)],[last,at(last)]]; };
  const bars = seen.all>.5 ? Array.from(seen.seen,(s,b) => { const h = Math.log10(s/seen.all/wide); return b*wide<end && h>low ? `<rect x="${round(x(b*wide)+1)}" y="${y(Math.min(top,h))}" width="${round(410*wide/end-2)}" height="${round(258-y(Math.min(top,h)))}" fill="${colour}" opacity=".32"/>` : ""; }).join("") : "";
  return grid+bars+(Number.isFinite(body) ? curve(line(body),soft,1.8,dashed) : "")+(Number.isFinite(T) ? curve(line(T),colour,3) : curve([[0,low],[0,low]],"none",0))
    + label(484,60,Number.isFinite(body) ? `Dashed: all of ${"AB"[i]}, ${body.toFixed(0)} K` : "Steeper means colder",soft,15,"end");
}

// The same throws of chance serve every temperature, so nothing jumps when the bodies change.
const kept = {};
const groups = { 1:3000, 10:2000, 100:1500, 1000:400 };
const thrown = n => kept[n] ??= (random => Array.from({length:groups[n]},() => throws(n,random)))(randomFrom(77+n));
/** The density of the mean heat per hit in groups of n, as its exact transform turned back. */
export function density(n, on, back) {
  if (n===1) return q => Math.exp(q>0 ? -q/on : q/back)/(on+back);
  const ks = [], top = Math.sqrt(2*Math.log(1e7)*n/(on*on+back*back)*1.6)*1.3, steps = 320, dk = top/steps;
  for (let j=0;j<=steps;j++) {
    const k = j*dk, u = k*on/n, v = k*back/n, size = ((1+u*u)*(1+v*v))**(-n/2);
    ks.push([k,(j%steps ? 1 : .5)*size*dk/Math.PI,n*(Math.atan(u)-Math.atan(v))]);
  }
  return q => Math.max(0,ks.reduce((sum,[k,a,phase]) => sum+a*Math.cos(phase-k*q),0));
}
const single = f => sides(f).every(b => substances[b.key].kind==="atoms");
/** What the plot of single hits shows: the chance that heat goes to the hotter gas, and what was seen. */
export function hits(f) {
  if (!single(f)) return null;
  const n = +f.params.hits, [a,b] = sides(f), [ma,mb] = [a,b].map(s => substances[s.key].mass), { on, back } = tails(a.T,b.T,ma,mb), even = Math.abs(a.T-b.T)<.05, flip = a.T<b.T;
  const list = thrown(n), count = Math.min(list.length,Math.floor((150+100*Math.max(0,f.t ?? 0))*(n===1000 ? .25 : 1)));
  const heats = Array.from({length:count},(_,i) => heatOf(list[i],a.T,b.T,ma,mb)/n), wrong = heats.filter(q => flip ? q>0 : q<0).length;
  return { n, on, back, even, flip, heats, seen:wrong/count, chance:flip ? backwards(n,b.T,a.T,mb,ma) : backwards(n,a.T,b.T,ma,mb) };
}
function runs(f) {
  const h = hits(f);
  if (!h) return note("Heat in single hits",["These hits are worked out for helium and argon.","Their particles are single atoms."]);
  const { n, on, back, even, flip, heats } = h, mean = on-back, spread = 3.6*Math.sqrt((on*on+back*back)/n), step = nice((Math.abs(mean)+2*spread)/7);
  const lo = step*Math.floor((Math.min(0,mean)-spread)/step), hi = step*Math.ceil((Math.max(0,mean)+spread)/step), bin = step/4, bins = Math.round((hi-lo)/bin), at = density(n,on,back);
  const counts = new Float64Array(bins);
  for (const q of heats) { const k = Math.floor((q-lo)/bin); if (k>=0 && k<bins) counts[k]++; }
  const line = [...samples(70,u => lo*(1-u)),...samples(70,u => hi*u).slice(1)].map(q => [q,at(q)]), peak = Math.max(...line.map(p => p[1])), tall = nice(1.3*peak);
  const { grid, curve, x, y } = axes({ x:[lo,hi], y:[0,tall], xticks:ticks(lo,hi,step*((hi-lo)/step>8 ? 2 : 1)), yticks:ticks(0,tall,nice(tall/4)), xlabel:n===1 ? "Heat from A to B in one hit (zJ)" : `Heat from A to B, per hit in ${n} (zJ)`, ylabel:"Density (1/zJ)",
    title:n===1 ? "Single hits" : n+" hits together", value:even ? "Equally likely both ways" : `Backwards: ${chance(h.chance)}` });
  const bars = Array.from(counts,(c,k) => { const q = lo+k*bin, high = Math.min(tall,c/heats.length/bin); return c ? `<rect x="${round(x(q)+.5)}" y="${y(high)}" width="${round(410*bin/(hi-lo)-1)}" height="${round(258-y(high))}" fill="${tone[q<-1e-9*step ? 1 : 0]}" opacity="${!even && (q<-1e-9*step)!==flip ? .75 : .3}"/>` : ""; }).join("");
  return grid+bars+curve(line,ink,2)+stroke(`M${x(0)} 40V258`,soft,1.5)
    + (even ? "" : label(x(0)+(flip ? 8 : -8),58,"to the hotter gas",soft,15,flip ? "start" : "end"));
}
export const chanceCharts = { packet, one, back:runs };
