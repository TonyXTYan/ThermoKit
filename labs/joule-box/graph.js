// The sensors in the picture, and their graphs. Thermometers are round and pressure sensors square, and each has its number and its colour.

const DARK = ["#ff9b5c", "#5cc8f2", "#a6d96a", "#e58fd0", "#f2d64b", "#b3a6ff"], LIGHT = ["#b34a00", "#0b6a9c", "#3f7300", "#97307d", "#7a5c00", "#5b45c9"];

/** Sensor number n, counted from 0, at x and y. `d` is how many pixels of the sheet make one on the screen. */
export function marker(c, kind, n, x, y, d, light, held = false) {
  const r = (held ? 10 : 8) * d;
  c.beginPath();
  if (kind === "t") c.arc(x, y, r, 0, 7); else c.rect(x - 0.9 * r, y - 0.9 * r, 1.8 * r, 1.8 * r);
  c.fillStyle = marker.pens(light)[n]; c.fill();
  c.lineWidth = 1.5 * d; c.strokeStyle = light ? "#fff" : "#000"; c.stroke();
  c.fillStyle = light ? "#fff" : "#000"; c.font = `bold ${11 * d}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif`;
  c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(n + 1), x, y + 0.5 * d);
}
/** What a sensor reads, beside its marker at x and y: to the right where it fits, or else to the left, and clear of the labels that are there already. Gives the place that it takes. */
export function label(c, words, n, x, y, d, light, taken = []) {
  c.font = `600 ${13 * d}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif`;
  const w = c.measureText(words).width + 12 * d, h = 21 * d, off = 12 * d, W = c.canvas.width, H = c.canvas.height, at = (left, top) => ({ left, top: Math.max(0, Math.min(H - h, top)), w, h });
  const clear = (a) => a.left >= 0 && a.left + w <= W && taken.every((b) => a.left >= b.left + b.w || b.left >= a.left + a.w || a.top >= b.top + b.h || b.top >= a.top + a.h);
  const tries = [0, 1, -1, 2, -2, 3, -3].flatMap((k) => [at(x + off, y - h / 2 + k * (h + 2 * d)), at(x - off - w, y - h / 2 + k * (h + 2 * d))]), it = tries.find(clear) ?? tries[x + off + w <= W ? 0 : 1];
  c.fillStyle = light ? "rgb(255 255 255 / 0.9)" : "rgb(0 0 0 / 0.78)"; c.fillRect(it.left, it.top, w, h);
  c.fillStyle = marker.pens(light)[n]; c.fillRect(it.left < x ? it.left + w - 3 * d : it.left, it.top, 3 * d, h);
  c.fillStyle = light ? "#111" : "#fff"; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(words, it.left + 6 * d, it.top + h / 2 + 0.5 * d);
  return it;
}
marker.pens = (light) => (light ? LIGHT : DARK);

const minus = (s) => s.replace("-", "−");
/** Even steps, up to five of them, over at least `least` and all of the values: [lowest, highest, step]. */
export function ticks(low, high, least) {
  if (high - low < least) { const more = (least - high + low) / 2; low -= more; high += more; }
  const raw = (high - low) / 5, ten = 10 ** Math.floor(Math.log10(raw)), by = [1, 2, 2.5, 5, 10].find((n) => n * ten >= raw * (1 - 1e-9)) * ten;
  return [Math.floor(low / by + 1e-9) * by, Math.ceil(high / by - 1e-9) * by, by];
}
/** The parts of a line without a gap. A sensor has nothing where it wasn't there yet, or where there is no such thing to read. */
export function runs(trace, id) {
  const all = [];
  let now = null;
  for (const { t, at } of trace) {
    const v = at.get(id);
    if (!v) { now = null; continue; }
    if (!now) all.push(now = []);
    now.push([t, v]);
  }
  return all;
}

/** Readings against time: the mean since the last point as the line, and behind it all that was read in between, from the lowest to the highest. `goal` is what was worked out beforehand, one number or a range of two. */
export function chart(sheet, trace, sensors, { of, unit, least, goal = [], event = null }, { ink, line, pens }) {
  const g = sheet.getContext("2d"), d = Math.min(devicePixelRatio || 1, 2), w = sheet.clientWidth, h = sheet.clientHeight;
  if (!w) return;
  if (sheet.width !== Math.round(w * d) || sheet.height !== Math.round(h * d)) { sheet.width = Math.round(w * d); sheet.height = Math.round(h * d); }
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  const lines = sensors.map((it) => runs(it.trace ?? trace, it.id).map((run) => run.map(([t, v]) => [t, of(v.mean), of(v.low), of(v.high)])));
  let from = Infinity, to = -Infinity;
  for (const v of [...goal, ...lines.flat(2).map((it) => it[1])]) { from = Math.min(from, v); to = Math.max(to, v); }
  if (!(to >= from)) return;
  // Half as much room again for the band. One moment that is far off would flatten all the rest, so there the band goes over the edge.
  const room = Math.max(least, (to - from) / 2), ends = lines.flat(2).reduce(([a, b], [, , low, high]) => [Math.min(a, low), Math.max(b, high)], [from, to]);
  from = Math.max(from - room, ends[0]); to = Math.min(to + room, ends[1]);
  const [low, high, by] = ticks(from, to, least), digits = Math.max(0, Math.ceil(-Math.log10(by) - 1e-9) + (Math.abs(by * 10 ** Math.ceil(-Math.log10(by)) % 1) > 1e-6 ? 1 : 0));
  g.font = "13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif";
  const words = (v) => minus(v.toFixed(digits)).replace(/^−(0\.?0*)$/, "$1"), rows = Math.round((high - low) / by);
  const left = 8 + Math.max(...Array.from({ length: rows + 1 }, (_, n) => g.measureText(words(low + n * by)).width)), bottom = h - 24, top = 24, right = w - 10, end = Math.max(20, ...sensors.map((it) => (it.trace ?? trace).at(-1)?.t ?? 0));
  const y = (v) => bottom - (v - low) / (high - low) * (bottom - top), x = (t) => left + t / end * (right - left);
  g.fillStyle = ink; g.strokeStyle = line; g.lineWidth = 1; g.textBaseline = "middle"; g.textAlign = "right";
  for (let n = 0; n <= rows; n++) { const v = low + n * by, at = Math.round(y(v)) + 0.5; g.beginPath(); g.moveTo(left, at); g.lineTo(right, at); g.stroke(); g.fillText(words(v), left - 6, at); }
  g.textBaseline = "alphabetic"; g.textAlign = "left"; g.fillText(unit, 0, 12); g.fillText("0", left, h - 6);
  g.textAlign = "right"; g.fillText(end >= 180 ? `${(end / 60).toFixed(1)} min of heating` : `${end.toFixed(0)} s of heating`, right, h - 6);
  if (goal.length === 2) { g.globalAlpha = 0.25; g.fillRect(left, y(goal[1]), right - left, y(goal[0]) - y(goal[1])); g.globalAlpha = 1; }
  if (goal.length) { g.setLineDash([5, 4]); g.strokeStyle = ink; g.beginPath(); g.moveTo(left, y(goal[0])); g.lineTo(right, y(goal[0])); g.stroke(); g.setLineDash([]); }
  g.save(); g.beginPath(); g.rect(left, top - 2, right - left + 2, bottom - top + 4); g.clip();
  g.lineWidth = 2; g.lineJoin = "round";
  lines.forEach((its, n) => {
    g.setLineDash(sensors[n].dashed ? [5, 4] : []);
    g.strokeStyle = g.fillStyle = pens[n];
    g.globalAlpha = 0.28;
    for (const run of its) if (run.length > 1) {
      g.beginPath();
      run.forEach(([t, , , v], k) => (k ? g.lineTo(x(t), y(v)) : g.moveTo(x(t), y(v))));
      for (let k = run.length - 1; k >= 0; k--) g.lineTo(x(run[k][0]), y(run[k][2]));
      g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    for (const run of its) {
      if (run.length === 1) { g.beginPath(); g.arc(x(run[0][0]), y(run[0][1]), 2, 0, 7); g.fill(); continue; }
      g.beginPath(); run.forEach(([t, v], k) => (k ? g.lineTo(x(t), y(v)) : g.moveTo(x(t), y(v)))); g.stroke();
    }
  });
  if (event !== null) {
    g.strokeStyle = ink; g.lineWidth = 1.5; g.setLineDash([2, 3]);
    g.beginPath(); g.moveTo(x(event), top); g.lineTo(x(event), bottom); g.stroke();
  }
  g.restore();
  if (event !== null) {
    g.fillStyle = ink;
    const text = "First coffee", half = g.measureText(text).width / 2;
    g.textAlign = "center";
    g.fillText(text, Math.max(left + half, Math.min(right - half, x(event))), 12);
  }
}
