// What the sensors have read: a line for each on the graph, and the whole log as a table.
//
// A single square rings, above all in a boiling pot, and nobody's gauge would follow that. So a point is the mean of the readings since the last one, as a gauge
// with that response time would show, and it keeps the lowest and the highest of them. Nothing gets lost that way: the graph draws both as a band.
// When there are too many points, two neighbours become one, by their weights in time. If a sensor read nothing for a part of that time, the point is about the rest of it.

const join = (a, b) => { // two points of one sensor, or one that has nothing
  if (!a || !b) return a ?? b;
  const n = a.n + b.n;
  return { n, mean: (a.mean * a.n + b.mean * b.n) / n, low: Math.min(a.low, b.low), high: Math.max(a.high, b.high), x: b.x, up: b.up };
};
/** Two points become one, at the time of the later one. */
export function joined(a, b) {
  const at = new Map(a.at);
  for (const [id, it] of b.at) at.set(id, join(at.get(id), it));
  return { t: b.t, clock: b.clock, at };
}

/** Takes a reading in every step, and has a point for the last few of them. `most` is how many points it keeps. */
export class Log {
  constructor(every, most) { this.every = every; this.most = most; this.points = []; this.now = null; this.steps = 0; }
  /** `when` is { t, clock }: the clock of heat, and that of motion. `readings` are { id, value, x, up }, with null for the value where a sensor reads nothing. True where that has made a point. */
  take(when, readings) {
    const now = { ...when, at: new Map(readings.map(({ id, value, x, up }) => [id, value === null || value === undefined ? undefined : { n: 1, mean: value, low: value, high: value, x, up }])) };
    this.now = this.now ? joined(this.now, now) : now;
    if (++this.steps < this.every) return false;
    this.close();
    return true;
  }
  /** What has been read so far becomes a point, also before its time. */
  close() {
    if (!this.now) return;
    const last = this.points.at(-1);
    if (last?.clock === this.now.clock) { // no time has gone by, so only what a hand has moved or put there is news, also where that reads nothing
      const at = new Map(last.at);
      for (const [id, it] of this.now.at) { const was = at.get(id); if (!it || !was || was.x !== it.x || was.up !== it.up) at.set(id, it); }
      this.points[this.points.length - 1] = { ...last, at };
    } else this.points.push(this.now);
    this.now = null; this.steps = 0;
    if (this.points.length <= this.most) return;
    const half = [];
    for (let n = 0; n < this.points.length; n += 2) half.push(this.points[n + 1] ? joined(this.points[n], this.points[n + 1]) : this.points[n]);
    this.points = half; this.every *= 2;
  }
  copy() { return Object.assign(new Log(this.every, this.most), { points: [...this.points], now: this.now, steps: this.steps }); }
}

const cell = (text) => (/[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text), trim = (v, digits) => String(Number(v.toPrecision(digits)));
/** The log as a table with commas. `sensors` are { id, kind, name } in the order of their columns; one that has since been taken away can still be among them. Temperatures are in °C and pressures in Pa. */
export function table(points, sensors) {
  const its = sensors.map(({ id, kind, name }) => {
    const all = points.map((it) => it.at.get(id)).filter(Boolean), moved = all.some((it) => it.x !== all[0].x || it.up !== all[0].up), unit = kind === "t" ? "°C" : "Pa", of = (v) => (kind === "t" ? trim(v - 273.15, 7) : trim(v, 8));
    return { id, moved, of, head: [`${name}${all.length && !moved ? `, ${all[0].x} cm from the left, ${all[0].up} cm up` : ""}, mean (${unit})`, `${name}, lowest (${unit})`, `${name}, highest (${unit})`, ...(moved ? [`${name}, from the left (cm)`, `${name}, up (cm)`] : [])] };
  });
  const rows = [["Heat clock (s)", "Clock of motion (s)", ...its.flatMap((it) => it.head)]];
  for (const { t, clock, at } of points) rows.push([trim(t, 8), trim(clock, 8), ...its.flatMap(({ id, moved, of }) => { const it = at.get(id); return it ? [of(it.mean), of(it.low), of(it.high), ...(moved ? [String(it.x), String(it.up)] : [])] : Array(moved ? 5 : 3).fill(""); })]);
  return rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
