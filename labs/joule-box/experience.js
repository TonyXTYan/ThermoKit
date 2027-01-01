// Presentation-only helpers for the Joule Box. No simulation state is changed.
const clamp = (v, low, high) => Math.min(Math.max(v, low), Math.max(low, high));

/** Place a tooltip beside its pointer, then clamp it to the visible stage.
 * All dimensions are CSS pixels, in the stage's coordinate system. */
export function tooltipPosition({ width, height, x, y, tooltipWidth, tooltipHeight, canvasTop = 0, canvasBottom = height }) {
  const gap = 6, offset = 18;
  const left = x + offset + tooltipWidth <= width - gap ? x + offset : x - offset - tooltipWidth;
  const maxTop = Math.max(gap, Math.min(height - gap, canvasBottom - gap) - tooltipHeight);
  const minTop = Math.min(Math.max(gap, canvasTop + gap), maxTop);
  const top = clamp(y - 30, minTop, maxTop);
  return { left: clamp(left, gap, width - tooltipWidth - gap), top };
}

/** Native keyboard focus and scrolling, without changing play state or the tool. */
export function goTo(element, block = "nearest") {
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block, inline: "nearest", behavior: "instant" });
}
