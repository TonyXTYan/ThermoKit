// Where a machine loses work: a band that starts with what goes in, and gets thinner at
// every step that makes entropy.
import { lostWork } from "../js/lost-work.js";
import { noteTable } from "./stat-axes.js";

const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cool = "var(--blue)";
const round = x => Number(x.toFixed(2)), show = (x,digits = 1) => (Math.abs(x)<.05 ? 0 : x).toFixed(digits).replace("-","−");
const text = (x,y,value,anchor = "middle",more = "") => `<text x="${x}" y="${y}" text-anchor="${anchor}" ${more}>${value}</text>`;
const start = 14, end = 496, top = 74, thick = 96, columns = [110,212,314,416], foot = 226;

export function lostPlot({ path, leg, t, still, heating, kept, keptHeating }) {
  // What a kept run lost stands under what this one loses.
  const then = kept ? lostWork(kept,{ heating:keptHeating }) : null, it = lostWork(path,{ heating }), [given,all] = it.given, [got,out] = it.got, size = x => all>1e-9 ? thick*Math.max(0,x)/all : 0;
  const share = x => all>1e-9 ? Math.round(100*x/all)+"%" : "0%", on = still ?? (t<4 ? leg : -1);
  noteTable(() => ({ columns:["step",`Work lost (${it.unit})`,`Entropy made (${it.unit}/K)`],
    rows:[[given,all,""],...it.parts.map(({ name, lost, kept }) => [name,lost,kept ? 0 : lost/it.T0]),[got,out,""]] }));
  // Each loss leaves from the lower edge of the band, as wide as it is large.
  let low = top+thick;
  const falls = it.parts.map(({ name, lost, kept },i) => {
    const w = size(lost), x = columns[i], under = low, colour = kept ? warm : cool, active = i===on;
    low -= w;
    const bend = 14, a = round(x-w/2), b = round(x+w/2);
    const body = w>.3 ? `<path class="lost-part" d="M${round(a-bend)} ${round(low)}H${round(b-2)}Q${b} ${round(low)} ${b} ${round(low+bend)}V${foot-9}L${x} ${foot}L${a} ${foot-9}V${round(under+bend)}Q${a} ${round(under)} ${round(a-bend)} ${round(under)}Z" fill="${colour}" fill-opacity="${active ? .95 : .6}"/>` : "";
    return { body, words:`<g font-weight="${active ? 600 : 400}">${text(x,foot+20,name,"middle",`font-size="15" fill="${active ? ink : "currentColor"}"`)}${text(x,foot+40,show(lost),"middle",`font-size="17" fill="${w>.3 ? colour : soft}"`)}${text(x,foot+58,then ? "was "+show(then.parts[i].lost) : share(lost),"middle",`font-size="14" fill="${soft}"${then ? ' class="kept-curve"' : ""}`)}</g>` };
  });
  // The upper edge is straight, and the lower edge has a step at each loss.
  let y = top+thick, edge = `M${start} ${top}H${end-12}L${end} ${round(top+size(out)/2)}L${end-12} ${round(top+size(out))}`;
  const steps = it.parts.map(({ lost },i) => { const before = y; y -= size(lost); return [round(columns[i]-size(lost)/2-14),round(before),round(y)]; });
  for (const [x,before,after] of steps.reverse()) edge += `H${x}${before===after ? "" : `V${before}`}`;
  const band = all>1e-9 ? `<path class="work-band" d="${edge}H${start}Z" fill="${warm}" fill-opacity=".85"/>` : text(255,top+50,"Nothing goes in, and nothing is lost","middle",`font-size="17" fill="${soft}"`);
  return `<g fill="currentColor"><g font-size="17" font-weight="500" fill="${ink}">${text(start,22,given,"start")}${text(end,22,got,"end")}</g>
    <g font-size="19" font-weight="600" fill="${ink}">${text(start,46,`${show(all)} ${it.unit}`,"start")}${text(end,46,`${show(out)} ${it.unit} · ${share(out)}`,"end")}</g>${then ? `<g class="kept-curve" font-size="14" fill="${soft}">${text(start,65,`was ${show(then.given[1])}`,"start")}${text(end,65,`was ${show(then.got[1])} · ${then.given[1]>1e-9 ? Math.round(100*then.got[1]/then.given[1]) : 0}%`,"end")}</g>` : ""}
    ${band}${falls.map(f => f.body).join("")}${falls.map(f => f.words).join("")}
    ${text(start,306,`Lost ${show(it.lost)} ${it.unit} = ${show(it.T0,0)} K × ${(it.unit==="J" || it.made>=10 ? it.made : it.made).toFixed(3)} ${it.unit==="J" ? "J/K" : "kJ/(kg·K)"} of new entropy`,"start",`font-size="15" fill="${soft}"`)}</g>`;
}
