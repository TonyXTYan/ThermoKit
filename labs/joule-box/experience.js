// Presentation-only helpers for the Joule Box. No simulation state is changed.
const clamp = (v, low, high) => Math.min(Math.max(v, low), high);

/** Place a tooltip beside its pointer, then clamp it to the visible stage.
 * All dimensions are CSS pixels, in the stage's coordinate system.
 * Return null when the entire tooltip cannot fit; never cover the time bar. */
export function tooltipPosition({ width, height, x, y, tooltipWidth, tooltipHeight, canvasTop = 0, canvasBottom = height }) {
  const gap = 6, offset = 18;
  const left = x + offset + tooltipWidth <= width - gap ? x + offset : x - offset - tooltipWidth;
  const maxTop = Math.min(height - gap, canvasBottom - gap) - tooltipHeight;
  const minTop = Math.max(gap, canvasTop + gap);
  if (width - tooltipWidth - gap < gap || maxTop < minTop) return null;
  const top = clamp(y - 30, minTop, maxTop);
  return { left: clamp(left, gap, width - tooltipWidth - gap), top };
}

/** Native keyboard focus and scrolling, without changing play state or the tool. */
export function goTo(element, block = "nearest") {
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block, inline: "nearest", behavior: "instant" });
}

/** Keep the complete inspection in the panel when it cannot fit on the picture.
 * No pointer leaves the last clipped reading available to read or scroll to.
 * The next fitting reading or a scene change clears that fallback. */
export function showInspection(tip, fallback, reading, words, geometry) {
  if (!words) { tip.hidden = true; return; }
  tip.hidden = false;
  if (tip.innerHTML !== words) tip.innerHTML = words;
  const bounds = tip.getBoundingClientRect();
  const at = tooltipPosition({ ...geometry, tooltipWidth: bounds.width, tooltipHeight: bounds.height });
  if (at) {
    tip.style.left = `${at.left}px`;
    tip.style.right = "";
    tip.style.top = `${at.top}px`;
    fallback.hidden = true;
    reading.innerHTML = "";
  } else {
    tip.hidden = true;
    fallback.hidden = false;
    if (reading.innerHTML !== words) reading.innerHTML = words;
  }
}

export function clearInspection(tip, fallback, reading) {
  tip.hidden = fallback.hidden = true;
  tip.innerHTML = reading.innerHTML = "";
}
