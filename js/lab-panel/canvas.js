// The size of a lab's picture: as much as there is room for, a ratio, or a size typed by hand. Nothing here touches a page, so it can be tested without one.
// Nothing is ever stretched. A lab draws a picture of size[0] by size[1], and `zoom` makes it smaller on the page where a size typed by hand has no room.
const { floor, max, min, round } = Math;

export const LEAST = 200, MOST = 4000;
/** The choices of the menu, by what stands in a link. A size typed by hand is written 1280x720. */
export const canvases = { auto: 'Auto', '16x9': '16:9', '4x3': '4:3', '1x1': 'Square', '9x16': 'Tall, 9:16' };

/** What a link or the memory of the browser says, or null for anything that isn't a canvas. */
export function readCanvas(text) {
  if (Object.hasOwn(canvases, text ?? '')) return text;
  const [, w, h] = /^(\d{3,4})x(\d{3,4})$/.exec(text ?? '') ?? [];
  return w && [w, h].every(it => it >= LEAST && it <= MOST) ? `${Number(w)}x${Number(h)}` : null;
}

/** The size to draw at in a room of [width, height] pixels, and how much smaller than that it is shown. */
export function fitCanvas(choice, [w, h]) {
  if (choice === 'auto') return { size: [floor(w), floor(h)], zoom: 1 };
  const [a, b] = choice.split('x').map(Number);
  if (Object.hasOwn(canvases, choice)) {
    const unit = min(w / a, h / b);
    return { size: [max(1, round(a * unit)), max(1, round(b * unit))], zoom: 1 };
  }
  return { size: [a, b], zoom: min(1, w / a, h / b) };
}
