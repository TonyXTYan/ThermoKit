// Motion blur, as a camera makes it: the mean of what the engine looks like at many
// moments while the shutter is open. Each picture is the same drawing at another angle
// of the wheel. What looks the same in all of them is drawn once.

import { tree, text } from "./patch.js";

// Adding light makes an exact mean, also of glass that one can see through. A screen has
// only 256 steps of each colour, which would tint a sum of many faint layers. So take
// the mean of a few at a time, and then the mean of those.
const layers = list => `<g style="isolation:isolate">${list.map(([svg,share]) => `<g opacity="${share.toFixed(4)}" style="mix-blend-mode:plus-lighter">${svg}</g>`).join("")}</g>`;
function mean(list) {
  const few = 7, groups = [];
  for (let i=0;i<list.length;i+=few) { const some = list.slice(i,i+few); groups.push([layers(some.map(svg => [svg,1/some.length])),some.length/list.length]); }
  return `<g class="blurred" pointer-events="none">${groups.length>1 ? layers(groups) : groups[0][0]}</g>`;
}
// Writing stays sharp, as it is now. Shapes that move and follow each other are averaged
// together, since they cover each other. `kept` has the means of the last picture by their
// place in it, for a picture of the same moments.
const written = node => node.svg!==undefined && /^<(text|desc|title|style)/.test(node.svg);
const same = (a, b) => a===b || (a.svg!==undefined ? a.svg===b.svg : a.open===b.open && a.inside.length===b.inside?.length && a.inside.every((it,i) => same(it,b.inside[i])));
function blend(now, all, kept, place) {
  const [first] = all, alike = it => it.inside && it.open===first.open && it.inside.length===first.inside?.length;
  const average = (at, list) => { let it = kept.get(at); if (!it) kept.set(at,it = { svg:mean(list()) }); return it; };
  if (written(now)) return now;
  if (first.svg!==undefined || !alike(now) || !all.every(alike)) return text(now).includes("<text") ? now : average(place,() => all.map(text));
  const inside = [];
  let moving = [], words = [], from = 0;
  const flush = () => { if (moving.length) { const these = moving; inside.push(average(place+"."+from,() => all.map((_,k) => these.map(i => text(all[k].inside[i])).join("")))); } inside.push(...words); moving = []; words = []; };
  first.inside.forEach((it,i) => {
    const own = now.inside[i], still = kept.get(place+"s"+i) ?? all.every(other => same(other.inside[i],it));
    kept.set(place+"s"+i,still);
    const group = it.inside && [own,...all.map(other => other.inside[i])].every(other => other.inside && other.open===it.open && other.inside.length===it.inside.length);
    if (written(own)) words.push(own);
    else if (still && !group) { flush(); inside.push(it); }
    else if (group) { flush(); inside.push(blend(own,all.map(other => other.inside[i]),kept,place+"."+i+"g")); }
    else { if (!moving.length) from = i; moving.push(i); }
  });
  flush();
  return { open:first.open, inside };
}
// `now` is the picture to keep, with its writing. `then` are the drawings of the moments.
// All are trees. `sign` names the moments, so that the means of the same ones are used again.
const memory = { sign:null, kept:new Map() };
export function blurred(now, then, sign) {
  if (then.length<2) return now;
  if (sign===undefined) return blend(now,then,new Map(),"");
  if (memory.sign!==sign) { memory.sign = sign; memory.kept = new Map(); }
  return blend(now,then,memory.kept,"");
}
// The same for a small part of a plot: `draw` makes it at a moment.
export const smear = (draw, now, during = []) => during.length>1 ? text(blurred(tree(draw(now)),during.map(t => tree(draw(t))))) : draw(now);
// How much of the time the engine is in each quarter of its turn. A whole turn has as
// much of each, though its moments do not divide by four.
export const isWhole = during => during.length===whole && during[1]>during[0] && during[whole-1]>3.8;
export const quarters = during => [0,1,2,3].map(i => isWhole(during) ? .25 : during.filter(t => Math.min(3,Math.floor(t))===i).length/during.length);
// The line of a slider, filled up to where its thumb is: the mean of that.
export function track(during, steps = 16) {
  const filled = x => during.filter(t => t/4>=x).length/during.length;
  return `linear-gradient(to right,${Array.from({length:steps+1},(_,i) => `color-mix(in srgb,var(--soft) ${Math.round(100*filled(i/steps))}%,var(--line))`).join()})`;
}

// Moments are at fixed angles, so that their drawings can be used again. The number of
// those of a whole turn has no factor in common with the six spokes: together they fill
// the gaps evenly.
export const places = 74, whole = 37;
// Which of them to look at, when the engine is at `t`, from 0 to 4, and goes on by `by`
// while the shutter is open.
export function moments(t, by, most = 24) {
  if (by>=4) return Array.from({length:whole},(_,i) => i*places/whole);
  const last = Math.round(t*places/4), count = Math.round(by*places/4), step = Math.max(1,Math.ceil(count/most)); // wider apart where the spokes overlap anyway
  return count<1 ? [] : Array.from({length:Math.floor(count/step)+1},(_,i) => last-i*step);
}
// The drawings by angle, for as long as `key` is the same. `draw` makes one. It is asked
// for only as many at a time as there is time for.
export class Album {
  #key = null; #kept = new Map();
  take(key, list, draw, budget = 9) {
    if (key!==this.#key) { this.#key = key; this.#kept.clear(); }
    const until = performance.now()+budget, out = [];
    for (const place of list) {
      if (!this.#kept.has(place) && (out.length<2 || performance.now()<until)) this.#kept.set(place,tree(draw(4*place/places)));
      const it = this.#kept.get(place);
      if (it) out.push(it);
    }
    return out;
  }
}
