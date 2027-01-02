// Motion blur, as a camera makes it: the mean of what the engine looks like at many
// moments while the shutter is open. Each picture is the same drawing at another angle
// of the wheel. What looks the same in all of them is drawn once.

// The elements at the top level of some SVG.
export function pieces(svg) {
  const tags = /<(\/?)[a-zA-Z][^>]*?(\/?)>/g, out = [];
  let depth = 0, start = 0;
  for (let tag;(tag = tags.exec(svg));) {
    if (!depth && !tag[1]) start = tag.index;
    depth += tag[1] ? -1 : tag[2] ? 0 : 1;
    if (!depth) out.push(svg.slice(start,tags.lastIndex));
  }
  return out;
}
// The same as a tree: [its svg, its opening tag, what is in it], with nothing in it for a shape.
const tree = svg => {
  const open = svg.slice(0,svg.indexOf(">")+1);
  return open.startsWith("<g") && !open.endsWith("/>") ? [svg,open,pieces(svg.slice(open.length,-4)).map(tree)] : [svg,"",null];
};
export const drawing = svg => tree(`<g>${svg}</g>`);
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
// together, since they cover each other.
const written = svg => /^<(text|desc|title|style)/.test(svg);
function blend(now, all) {
  const [[svg,open,inside]] = all, alike = it => it?.[1]===open && it[2]?.length===inside?.length;
  if (written(now[0])) return now[0];
  if (all.every(it => it[0]===svg)) return svg;
  if (!inside || !alike(now) || !all.every(alike)) return now[0].includes("<text") ? now[0] : mean(all.map(it => it[0]));
  let out = open, moving = [], words = "";
  const flush = () => { if (moving.length) out += mean(all.map((_,k) => moving.map(each => each[k][0]).join(""))); out += words; moving = []; words = ""; };
  inside.forEach((_,i) => {
    const own = now[2][i], each = all.map(it => it[2][i]), first = each[0];
    const group = first[2] && [own,...each].every(it => it[1]===first[1] && it[2]?.length===first[2].length);
    if (written(own[0])) words += own[0];
    else if (group || each.every(it => it[0]===first[0])) { flush(); out += blend(own,each); } else moving.push(each);
  });
  flush();
  return out+"</g>";
}
// `now` is the picture to keep, with its writing. `then` are the drawings of the moments.
export const blurred = (now, then) => then.length>1 ? blend(drawing(now),then) : now;
// The same for a small part of a plot: `draw` makes it at a moment.
export const smear = (draw, now, during = []) => blurred(draw(now),during.length>1 ? during.map(t => drawing(draw(t))) : []);
// How much of the time the engine is in each quarter of its turn. A whole turn has as
// much of each, though its moments do not divide by four.
const isWhole = during => during.length===whole && during[1]>during[0] && during[whole-1]>3.8;
export const quarters = during => [0,1,2,3].map(i => isWhole(during) ? .25 : during.filter(t => Math.min(3,Math.floor(t))===i).length/during.length);
// The line of a slider, filled up to where its thumb is: the mean of that.
export function track(during, steps = 16) {
  const filled = x => during.filter(t => t/4>=x).length/during.length;
  return `linear-gradient(to right,${Array.from({length:steps+1},(_,i) => `color-mix(in srgb,var(--soft) ${Math.round(100*filled(i/steps))}%,var(--line))`).join()})`;
}

// Moments are at fixed angles, so that their drawings can be used again. The number of
// those of a whole turn has no factor in common with the six spokes: together they fill
// the gaps evenly.
export const places = 148, whole = 37;
// Which of them to look at, when the engine is at `t`, from 0 to 4, and goes on by `by`
// while the shutter is open.
export function moments(t, by) {
  if (by>=4) return Array.from({length:whole},(_,i) => i*places/whole);
  const last = Math.round(t*places/4), count = Math.round(by*places/4), step = Math.max(1,Math.ceil(count/whole));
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
      if (!this.#kept.has(place) && (out.length<2 || performance.now()<until)) this.#kept.set(place,drawing(draw(4*place/places)));
      const it = this.#kept.get(place);
      if (it) out.push(it);
    }
    return out;
  }
}
