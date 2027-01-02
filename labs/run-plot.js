// What the plots of machines that run by themselves share: axes, curves and the time plot.
export const ink = "var(--ink)";
export const soft = "var(--soft)";
export const hot = "var(--accent)";
export const cool = "var(--blue)";
export const paper = "var(--paper)";
export const grid = "var(--grid)";
export const left = 70;
export const edge = 492;
export const fmt = n => Number(n.toFixed(2));
export const text = (x, y, value, anchor = "middle", more = "") => `<text x="${fmt(x)}" y="${fmt(y)}" text-anchor="${anchor}" ${more}>${value}</text>`;
export const nice = span => { const p = 10**Math.floor(Math.log10(span)); return p*[1,2,2.5,5,10].find(k => p*k>=span*(1-1e-9)); };
export const line = (points, tone, name, more = "") => points.length>1 ? `<path class="${name}" d="M${points.map(([x,y]) => `${fmt(x)} ${fmt(y)}`).join("L")}" fill="none" stroke="${tone}" stroke-width="2.6" stroke-linejoin="round" ${more}/>` : "";
export const dot = (x, y, tone) => `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="5.5" fill="${tone}" stroke="${paper}" stroke-width="2"/>`;
// Where two powers or forces are equal: full where the machine comes back, hollow where it leaves.
export const ring = (b, x, y) => `<circle class="balance-${b.steady ? "steady" : "loose"}" cx="${fmt(x)}" cy="${fmt(y)}" r="6.5" fill="${b.steady ? ink : paper}" stroke="${ink}" stroke-width="2"><title>${b.steady ? "Comes back to this speed" : "Needs more than this speed"}</title></circle>`;
export const head = (a, b) => `<g fill="${ink}" font-size="19" font-weight="500">${text(14,24,a,"start")}${text(edge,24,b,"end")}</g>`;
export const steps = (lo, hi, count) => { const by = nice((hi-lo)/count), out = []; for (let v=Math.ceil(lo/by-1e-9)*by;v<=hi+by*1e-6;v+=by) out.push(Number(v.toFixed(6))); return out; };
const thin = (rows, most = 420) => { const every = Math.ceil(rows.length/most); return rows.filter((_,i) => i%every===0 || i===rows.length-1); };

/** Two plots over time, one above the other. Each has `lines` of { of, tone, name, dashed }, where `of` is the column, and `marks` of { at, words, firm, name, first, below }, levels that matter, with their words on the left for `first` and under the line for `below`. `least` is the least top of its axis. */
export function timeChart({ name, title, rows, span, seconds, along, upper, lower }) {
  const now = rows.at(-1)[0], recent = span==="recent", long = recent ? seconds : nice(Math.max(10,now*1.04)), from = recent ? Math.max(0,now-long) : 0;
  const x = s => left+(edge-left)*(s-from)/long, seen = thin(rows.filter(r => r[0]>=from-.1)), last = rows.at(-1);
  const ticks = steps(from,from+long,5).filter(s => s<=from+long);
  function panel({ name, least, lines, marks = [], whole }, base, high, count) {
    const top = Math.max(least,...seen.flatMap(r => lines.map(l => r[l.of])),...marks.map(m => m.at))*1.04, most = whole ? Math.ceil(top/whole)*whole : count===2 ? nice(top) : Math.ceil(2*top)/2;
    const y = v => base-high*Math.min(1,v/most), at = count===2 ? [0,most/2,most] : steps(0,most,4);
    return { most, back:`<g stroke="${grid}">${at.map(v => `<path d="M${left} ${fmt(y(v))}H${edge}"/>`).join("")}</g><g font-size="15" fill="currentColor">${at.map(v => text(left-8,y(v)+5,Number(v.toPrecision(4)),"end")).join("")}</g>`,
      name:`<g transform="translate(17 ${base-high/2}) rotate(-90)">${text(0,0,name)}</g>`,
      marks:marks.map(m => `<path class="${m.name}" d="M${left} ${fmt(y(m.at))}H${edge}" stroke="${m.firm ? ink : soft}" stroke-width="1.6" stroke-dasharray="${m.firm ? "9 4" : "3 5"}"/>${text(m.first ? left+5 : edge-4,y(m.at)+(y(m.at)>base-high+16 && !m.below ? -6 : 15),m.words,m.first ? "start" : "end",`font-size="14" fill="${soft}"`)}`).join(""),
      lines:lines.map(l => line(seen.map(r => [x(r[0]),y(r[l.of])]),l.tone,l.name,l.dashed ? 'stroke-dasharray="7 4"' : "")).join("")+lines.map(l => dot(x(now),y(last[l.of]),l.tone)).join("") };
  }
  const a = panel(upper,158,112,4), b = panel(lower,264,80,2);
  return `<g class="${name}">${head(title,`${now.toFixed(1).padStart(5,"\u2007")} s`)}
    <g stroke="${grid}">${ticks.map(s => `<path d="M${fmt(x(s))} 46V158M${fmt(x(s))} 184V264"/>`).join("")}</g>${a.back}${b.back}
    <g font-size="15" fill="currentColor">${ticks.map(s => text(x(s),285,s)).join("")}</g><g font-size="16" fill="${ink}">${a.name}${b.name}${text((left+edge)/2,308,along)}</g>
    ${a.marks}${b.marks}${a.lines}${b.lines}</g>`;
}
