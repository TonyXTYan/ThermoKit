// Common coordinates for the statistical mechanics plots, in SVG units.
import { label, stroke, hot, ink, soft, round } from "./space.js";

const ticks = ([a,b]) => Array.from({length:5},(_,i)=>a+(b-a)*i/4);
const tick = v => String(+v.toPrecision(4)).replace("-", "−");
// The numbers that a plot draws, in its own units: run `draw` and note every curve and
// point that goes through these axes. Null if it draws no curve.
let noted = null;
// A plot without these axes says its numbers itself: `table` gives { columns, rows }.
export const noteTable = table => { noted?.push({ curves:[], table:table() }); };
export function plotted(draw) {
  noted = [];
  const all = noted;
  try { draw(); } finally { noted = null; }
  const drawn = all.find(plot => plot.table || plot.curves.length);
  if (!drawn) return null;
  if (drawn.table) return drawn.table;
  const plain = label => label.replace(/<[^>]*>/g,"").replace(" · 0 = latest","");
  return { columns:["curve",plain(drawn.xlabel),plain(drawn.ylabel)], rows:[...drawn.curves.flatMap((points,i) => points.map(([x,y]) => [i+1,x,y])),...drawn.dots.map(([x,y]) => ["point",x,y])] };
}
export function axes({x:xs,y:ys,xlabel,ylabel,xticks=ticks(xs),yticks=ticks(ys),title="",value="",xtickLabel=tick,ytickLabel=tick}) {
  const x = v => round(79+410*(v-xs[0])/(xs[1]-xs[0]));
  const y = v => round(258-218*(v-ys[0])/(ys[1]-ys[0]));
  const grid = label(8,22,title,ink,18,"start")+label(502,22,value,soft,18,"end")
    + xticks.map(v=>stroke("M"+x(v)+" 40V258","var(--grid)",1)+label(x(v),279,xtickLabel(v),soft,16)).join("")
    + yticks.map(v=>stroke("M79 "+y(v)+"H489","var(--grid)",1)+label(70,y(v)+5,ytickLabel(v),soft,16,"end")).join("")
    + stroke("M79 40V258H489","var(--edge)",1.4)
    + label(284,307,xlabel,ink,18)
    + '<g transform="translate(16 149) rotate(-90)">'+label(0,0,ylabel,ink,18)+'</g>';
  const note = noted && { xlabel:String(xlabel), ylabel:String(ylabel), curves:[], dots:[] };
  if (note) noted.push(note);
  const curve = (points,colour=hot,width=3,attr="") => points.length
    ? (note?.curves.push(points),stroke)("M"+points.map(([a,b])=>x(a)+" "+y(b)).join("L"),colour,width,"none",attr) : "";
  const dot = (a,b,colour=hot,r=5) =>
    (note?.dots.push([a,b]),"")+`<circle cx="${x(a)}" cy="${y(b)}" r="${r}" fill="${colour}" stroke="var(--paper)" stroke-width="1.5"/>`;
  return {x,y,grid,curve,dot};
}

// Once the plot starts scrolling, keep tick labels stationary and put
// the newest recorded sample at zero. Scrubbing leaves that origin fixed.
export function timeAxis([lo,hi],xlabel) {
  const xticks = Array.from({length:7},(_,i)=>lo+(hi-lo)*i/6);
  return { x:[lo,hi], xticks, xlabel:lo>0 ? xlabel+" · 0 = latest" : xlabel,
    xtickLabel:v=>tick(round(lo>0 ? v-hi : v)) };
}
