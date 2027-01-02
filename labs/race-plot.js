// The plots of the engine race: where each joule goes, what a hotter flame gives, and how
// much air or steam each engine needs for its work.
import { entrant, engineNames } from "../js/race.js";
import { noteTable } from "./stat-axes.js";

const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cool = "var(--blue)", grid = "var(--line)";
const round = x => Number(x.toFixed(2)), pct = x => (100*x).toFixed(1)+"%";
const text = (x,y,value,fill = soft,size = 15,anchor = "middle",more = "") => `<text x="${round(x)}" y="${round(y)}" fill="${fill}" font-size="${size}" text-anchor="${anchor}" ${more}>${value}</text>`;
const line = (points,colour,width = 2,more = "") => points.length>1 ? `<path d="M${points.map(p => p.map(round).join(" ")).join("L")}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" ${more}/>` : "";
const dashes = 'stroke-dasharray="6 5"';
const dot = (x,y,on) => `<circle cx="${round(x)}" cy="${round(y)}" r="${on ? 6 : 4}" fill="${on ? warm : "var(--paper)"}" stroke="${on ? "var(--paper)" : ink}" stroke-width="2"/>`;

function split({ path, kept }) {
  const x = v => 98+390*v/path.heat, limit = path.most;
  noteTable(() => ({ columns:["engine","Work (J)","Lost to entropy (J)","Waste that even Carnot has (J)"], rows:path.entrants.map(it => [engineNames[it.id],it.work,it.lost,path.heat-limit]) }));
  const rows = path.entrants.map((it,i) => {
    const y = 52+44*i, on = it.id===path.settings.pick, then = kept?.entrants[i];
    const part = (a,b,fill,more = "") => b-a>.5 ? `<rect x="${round(x(a))}" y="${y}" width="${round(x(b)-x(a))}" height="26" fill="${fill}" ${more}/>` : "";
    return `<g data-entrant="${it.id}" style="cursor:pointer">${text(90,y+19,engineNames[it.id],on ? ink : soft,16,"end",on ? 'font-weight="650"' : "")}
      ${part(0,it.work,warm)}${part(it.work,limit,"var(--well)",`stroke="${soft}" stroke-width="1"`)}${part(limit,path.heat,cool,'fill-opacity=".75"')}
      ${it.work>90 ? text(x(it.work)-6,y+19,it.work.toFixed(0),"var(--paper)",15,"end",'font-weight="600"') : text(x(it.work)+6,y+19,it.runs ? it.work.toFixed(0) : "Stalled",ink,15,"start")}
      ${then ? line([[x(then.work),y-5],[x(then.work),y+31]],ink,2,'class="kept-curve" stroke-dasharray="4 3"') : ""}</g>`;
  }).join("");
  return `${rows}${line([[x(limit),40],[x(limit),266]],ink,2,dashes)}${text(x(limit),30,`Carnot limit ${limit.toFixed(0)} J`,ink,16)}
    ${[0,250,500,750,1000].map(v => text(x(v),286,v)).join("")}${text(x(500),307,"Where 1000 J of heat goes (J)",ink,16)}`;
}

function axes([x0,x1],xs,[y0,y1],ys,xName,yName,xText = v => v) {
  const x = v => 62+420*(v-x0)/(x1-x0), y = v => 258-212*(v-y0)/(y1-y0);
  return { x, y, svg:xs.map(v => line([[x(v),46],[x(v),258]],grid,1)+text(x(v),277,xText(v))).join("")+ys.map(v => line([[62,y(v)],[482,y(v)]],grid,1)+text(54,y(v)+5,v,soft,15,"end")).join("")
    +text(272,303,xName,ink,16)+`<g transform="translate(17 152) rotate(-90)">${text(0,0,yName,ink,16)}</g>` };
}
// Names at the end of their curves, kept apart.
function ends(list, x) {
  const sorted = [...list].sort((a,b) => a.y-b.y);
  let edge = -1e9; for (const it of sorted) { it.at = Math.max(it.y,edge+15); edge = it.at; }
  edge = 252; for (const it of [...sorted].reverse()) { it.at = Math.min(it.at,edge); edge = it.at-15; }
  return sorted.map(it => text(x,it.at+4,it.name,it.on ? warm : soft,14,"end",`font-weight="${it.on ? 650 : 400}" stroke="var(--paper)" stroke-width="4" paint-order="stroke"`)).join("");
}

function sweep({ path, kept }) {
  const at = path.settings, { x, y, svg } = axes([600,1800],[600,900,1200,1500,1800],[0,90],[0,15,30,45,60,75,90],"Hot side (K)","Efficiency (%)");
  const temperatures = Array.from({ length:121 },(_,i) => 600+10*i), curve = (id,settings) => temperatures.map(hot => [hot,entrant(id,{ ...settings, hot })]).filter(([,it]) => it.runs).map(([hot,it]) => [x(hot),y(100*it.efficiency)]);
  noteTable(() => ({ columns:["Hot side (K)","Carnot (%)",...Object.values(engineNames).map(name => name+" (%)")], rows:temperatures.map(hot => [hot,100*(1-at.cold/hot),...Object.keys(engineNames).map(id => 100*entrant(id,{ ...at, hot }).efficiency)]) }));
  const curves = path.entrants.map(it => ({ it, on:it.id===at.pick, points:curve(it.id,at) })).sort((a,b) => a.on-b.on);
  return `${svg}${line(temperatures.map(hot => [x(hot),y(100*(1-at.cold/hot))]),ink,2,dashes)}${text(x(640),y(100*(1-at.cold/760))-10,"Carnot limit",ink,15,"start")}
    ${kept ? `<g class="kept-curve">${line(curve(kept.settings.pick,kept.settings),ink,1.8,'stroke-dasharray="3 4"')}</g>` : ""}
    ${curves.map(({ on, points }) => line(points,on ? warm : soft,on ? 3.2 : 1.8)).join("")}${line([[x(path.hot),46],[x(path.hot),258]],ink,1.2,'stroke-dasharray="2 4"')}
    ${path.entrants.filter(it => it.runs).map(it => dot(x(path.hot),y(100*it.efficiency),it.id===at.pick)).join("")}
    ${ends(curves.filter(c => c.points.length).map(({ it, on, points }) => ({ name:engineNames[it.id], on, y:points.at(-1)[1]-9 })),480)}
    ${text(62,30,`${engineNames[at.pick]} ${pct(path.entrants.find(it => it.id===at.pick).efficiency)} at ${path.hot} K`,ink,17,"start",'font-weight="600"')}`;
}

// The setting of each engine that trades efficiency against size.
const left = { diesel:-4, otto:12 };
const dials = { stirling:["regenerator",0,100], otto:["compression",4,20], diesel:["squeeze",12,24], brayton:["pressure",2,40], rankine:["boiler",160,300] };
function size({ path, kept }) {
  const at = path.settings, most = 1500, { x, y, svg } = axes([0,most],[0,300,600,900,1200,1500],[0,90],[0,15,30,45,60,75,90],"Work from each kilogram of air or steam (kJ)","Efficiency (%)");
  const place = it => [x(Math.min(most,it.w)),y(100*it.efficiency)], run = (id,settings) => { const [key,a,b] = dials[id]; return Array.from({ length:61 },(_,i) => a+(b-a)*i/60).map(own => [own,entrant(id,{ ...settings, [key]:own })]).filter(([,it]) => it.runs); }, trace = (...args) => run(...args).map(([,it]) => place(it));
  // Every curve, and the engines as they are set now.
  const rowOf = (id, own, it, now) => [engineNames[id],own,it.runs ? it.w : 0,100*it.efficiency,it.runs ? it.mass : "",now];
  noteTable(() => ({ columns:["Engine","Its own setting","Work per kilogram (kJ)","Efficiency (%)","Air or steam for 1000 J of heat (g)","Set now"],
    rows:path.entrants.flatMap(it => [rowOf(it.id,at[dials[it.id][0]],it,1),...run(it.id,at).map(([own,step]) => rowOf(it.id,own,step,0))]) }));
  const names = path.entrants.filter(it => it.runs).map(it => { const [u,v] = place(it), on = it.id===at.pick; return dot(u,v,on)+text(left[it.id] ? u-10 : u+10,v+(left[it.id] ?? -8),engineNames[it.id],on ? warm : soft,14,left[it.id] ? "end" : "start",`font-weight="${on ? 650 : 400}" stroke="var(--paper)" stroke-width="4" paint-order="stroke"`); }).join("");
  const mine = path.entrants.find(it => it.id===at.pick);
  return `${svg}${line([[62,y(100*path.limit)],[482,y(100*path.limit)]],ink,2,dashes)}${text(480,y(100*path.limit)-8,"Carnot limit",ink,15,"end")}
    ${kept ? `<g class="kept-curve">${line(trace(kept.settings.pick,kept.settings),ink,1.8,'stroke-dasharray="3 4"')}</g>` : ""}${path.entrants.map(it => line(trace(it.id,at),it.id===at.pick ? warm : soft,it.id===at.pick ? 3.2 : 1.6)).join("")}${names}
    ${text(62,30,mine.runs ? `${engineNames[at.pick]}: ${mine.mass<100 ? mine.mass.toFixed(2) : mine.mass.toFixed(0)} g for 1000 J of heat` : `${engineNames[at.pick]} has stalled`,ink,17,"start",'font-weight="600"')}`;
}
export const racePlot = (frame, plot) => `<g class="race-plot">${({ split, sweep, size }[plot] ?? split)(frame)}</g>`;
