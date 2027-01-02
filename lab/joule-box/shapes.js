// What a brush reaches: a circle, a rectangle, or with "fill" all of one kind that hangs together with the square under it.
// A brush is { shape, width, height } in squares, with `shape` one of SHAPES. Without one it is a circle. Only a rectangle has a height of its own.

export const SHAPES = [["circle", "Circle"], ["rectangle", "Rectangle"], ["fill", "Fill"]];

/** The first square that a side of `n` squares covers when its middle is at `c`, so that it always covers n of them. */
export const edge = (c, n) => Math.round(c - n / 2);
/** How far a brush may move before it has to be put down again, or its strokes would have gaps. */
export const stride = ({ shape, width, height = width }) => Math.max(1, (shape === "rectangle" ? Math.min(width, height) : width) / 3);

/** The squares of the box under a round or rectangular brush with its middle at (cx, cy). */
export function under(box, { shape, width, height = width }, cx, cy) {
  const found = [], put = (x, y) => { if (x >= 0 && y >= 0 && x < box.w && y < box.h) found.push(box.at(x, y)); };
  if (shape === "rectangle") {
    const x0 = edge(cx, width), y0 = edge(cy, height);
    for (let y = y0; y < y0 + height; y++) for (let x = x0; x < x0 + width; x++) put(x, y);
    return found;
  }
  const r = width / 2;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r + 0.1) put(x, y);
  return found;
}

/**
 * All squares of one kind that hang together with the one at `at`, side by side and not corner to corner, so that a slanting wall one square thick holds.
 * Gas is one kind, whatever is in it. With `melted` a liquid and the same matter as a solid are two: ice floating in water stays where the water is filled.
 */
export function region(box, at, melted = false) {
  const x = Math.floor(at.x), y = Math.floor(at.y);
  if (!(x >= 0 && y >= 0 && x < box.w && y < box.h)) return [];
  const { mat, wet, out, W } = box, first = box.at(x, y), kind = mat[first], runs = wet[first] > 0, seen = new Uint8Array(box.N), found = [first];
  seen[first] = 1;
  for (let n = 0; n < found.length; n++) for (const step of [-1, 1, -W, W]) {
    const i = found[n] + step;
    if (seen[i] || out[i] || mat[i] !== kind || (melted && kind && wet[i] > 0 !== runs)) continue;
    seen[i] = 1;
    found.push(i);
  }
  return found;
}
