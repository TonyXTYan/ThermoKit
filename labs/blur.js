// Motion blur, as a camera makes it: the mean of what the engine looks like at several
// moments while the shutter is open. Each picture is the same drawing at another moment.
// Parts that look the same in all of them are drawn once.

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
// The moving engine within its picture: what comes before, its own tag, its parts and the rest.
function engineIn(svg) {
  const at = svg.indexOf('<g class="gamma-engine');
  if (at<0) return null;
  const whole = pieces(svg.slice(at))[0], open = whole.slice(0,whole.indexOf(">")+1);
  return { before:svg.slice(0,at), open, parts:pieces(whole.slice(open.length,-4)), after:svg.slice(at+whole.length) };
}
// Adding light makes an exact mean, also of glass that one can see through.
const mean = list => `<g style="isolation:isolate">${list.map((svg,i) => `<g opacity="${(1/list.length).toFixed(4)}" style="mix-blend-mode:plus-lighter"${i ? ' pointer-events="none"' : ""}>${svg}</g>`).join("")}</g>`;
// `now` is the picture to keep, with its labels. `then` are those of the other moments.
export function blurred(now, then) {
  const first = engineIn(now), others = then.map(engineIn);
  if (!first || !others.length || others.some(it => it?.parts.length!==first.parts.length)) return now;
  return first.before+first.open+first.parts.map((part,i) => {
    const all = [part,...others.map(it => it.parts[i])];
    return all.every(it => it===part) ? part : mean(all);
  }).join("")+"</g>"+first.after;
}

// Positions in the turn, from 0 to 4, at which to look, besides `t` itself. `by` is how far
// the engine goes while the shutter is open. Beyond a turn all of it is in the picture, at
// fixed places, so that the blur stands still.
export function moments(t, by, most = 10) {
  if (by>=4) return Array.from({length:most},(_,i) => 4*(i+.5)/most);
  const count = Math.min(most,Math.ceil(by/.07)); // about 6 degrees apart
  return count<2 ? [] : Array.from({length:count-1},(_,i) => t-by*(i+1)/count);
}
