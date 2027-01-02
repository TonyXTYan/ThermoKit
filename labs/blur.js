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
// The moving engine within its picture: what comes before it, itself and the rest.
export function engineIn(svg) {
  const at = svg.indexOf('<g class="gamma-engine');
  if (at<0) return null;
  const whole = pieces(svg.slice(at))[0];
  return { before:svg.slice(0,at), engine:tree(whole), after:svg.slice(at+whole.length) };
}
// Adding light makes an exact mean, also of glass that one can see through. A screen has
// only 256 steps of each colour, which would tint a sum of many faint layers. So take
// the mean of a few at a time, and then the mean of those.
const layers = list => `<g style="isolation:isolate">${list.map(([svg,share]) => `<g opacity="${share.toFixed(4)}" style="mix-blend-mode:plus-lighter">${svg}</g>`).join("")}</g>`;
function mean(list) {
  const few = 7, groups = [];
  for (let i=0;i<list.length;i+=few) { const some = list.slice(i,i+few); groups.push([layers(some.map(svg => [svg,1/some.length])),some.length/list.length]); }
  return `<g class="blurred" pointer-events="none">${groups.length>1 ? layers(groups) : groups[0][0]}</g>`;
}
// Shapes that move and follow each other are averaged together, since they cover each other.
function blend(all) {
  const [[svg,open,inside]] = all;
  if (all.every(it => it[0]===svg)) return svg;
  if (!inside || all.some(it => it[1]!==open || it[2]?.length!==inside.length)) return mean(all.map(it => it[0]));
  let out = open, moving = [];
  const flush = () => { if (moving.length) out += mean(all.map((_,k) => moving.map(each => each[k][0]).join(""))); moving = []; };
  inside.forEach((_,i) => {
    const each = all.map(it => it[2][i]), group = each[0][2] && each.every(it => it[1]===each[0][1] && it[2]?.length===each[0][2].length);
    if (each.every(it => it[0]===each[0][0]) || group) { flush(); out += blend(each); } else moving.push(each);
  });
  flush();
  return out+"</g>";
}
// `now` is the picture to keep, with its labels. `then` are the engines of the moments.
export function blurred(now, then) {
  const own = engineIn(now);
  return own && then.length>1 ? own.before+blend(then)+own.after : now;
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
      if (!this.#kept.has(place) && (out.length<2 || performance.now()<until)) this.#kept.set(place,engineIn(draw(4*place/places))?.engine);
      const it = this.#kept.get(place);
      if (it) out.push(it);
    }
    return out;
  }
}
