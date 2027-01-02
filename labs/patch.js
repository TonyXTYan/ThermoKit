// Puts a new picture in place of the last one and touches only what is different. To read
// the whole of it again for every frame takes longer than all the rest.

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
// A picture as a tree. A group is { open, inside }, with its tag and what is in it, and
// anything else is { svg }.
export function tree(svg) {
  const root = { open:"<g>", inside:[] }, tags = /<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g, groups = [root];
  let depth = 0, start = 0; // within a shape or a text
  for (let tag;(tag = tags.exec(svg));) {
    const [all,close,name,own] = tag, here = groups.at(-1);
    if (!depth && name==="g") {
      if (own) here.inside.push({ svg:all });
      else if (close) groups.pop();
      else { const it = { open:all, inside:[] }; here.inside.push(it); groups.push(it); }
      continue;
    }
    if (!depth && !close) start = tag.index;
    depth += close ? -1 : own ? 0 : 1;
    if (!depth) here.inside.push({ svg:svg.slice(start,tags.lastIndex) });
  }
  return root;
}
export const text = node => node.inside ? node.open+node.inside.map(text).join("")+"</g>" : node.svg;

// Takes the writing out of a picture, into one of its own with the same groups round it.
// A group of which nothing changes stays the same object.
const words = node => node.svg!==undefined && /^<text/.test(node.svg);
export function apart(node) {
  const rest = [], written = [];
  let any = false;
  for (const it of node.inside) {
    if (words(it)) { written.push(it); any = true; continue; }
    if (!it.inside) { rest.push(it); continue; }
    const [plain,said] = apart(it);
    rest.push(plain);
    if (said.inside.length) { written.push(said); any = true; }
  }
  return [any ? { open:node.open, inside:rest } : node,{ open:node.open, inside:written }];
}

const shown = new WeakMap(); // what each picture on the page has now
function change(parent, old, next) {
  if (old.length!==next.length || parent.childElementCount!==next.length) { parent.innerHTML = next.map(text).join(""); return; }
  for (let i=0, at=parent.firstElementChild;i<next.length;++i) {
    const was = old[i], now = next[i], after = at.nextElementSibling;
    if (was!==now && !(was.svg!==undefined && was.svg===now.svg)) {
      if (was.inside && now.inside && was.open===now.open) change(at,was.inside,now.inside);
      else at.outerHTML = text(now);
    }
    at = after;
  }
}
// `picture` is a tree. Anything else that wrote there since makes it start again.
export function patch(element, picture) {
  const was = shown.get(element);
  if (was && element.firstElementChild===was.first) change(element,was.inside,picture.inside);
  else element.innerHTML = picture.inside.map(text).join("");
  shown.set(element,{ inside:picture.inside, first:element.firstElementChild });
}
