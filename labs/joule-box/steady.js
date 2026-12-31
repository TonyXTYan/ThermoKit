// The number that a sensor shows, beside it and in the list: the mean of the steps since it last changed, since a single square jumps too fast to read.
// It holds until the next steps are in. Where a hand has changed the box since the last step, or moved the sensor, all of that is over, and only the square itself knows.

export class Steady {
  constructor() { this.anew(); }
  anew() { this.sums = new Map(); this.means = new Map(); this.touched = null; }
  /** Before a step, with the box's count of changes by hand or by the plate: one that came since the last step was a hand's, and nothing from before it counts any more. */
  begin(touched) { if (touched !== this.touched) this.anew(); }
  /** After a step, each sensor's reading { id, x, y, value }, with null for the value where it reads nothing. */
  take(readings, touched) {
    for (const { id, x, y, value } of readings) {
      const was = this.sums.get(id), it = was?.x === x && was.y === y ? was : { x, y, sum: 0, n: 0 };
      if (value !== null) { it.sum += value; it.n++; }
      this.sums.set(id, it);
    }
    this.touched = touched;
  }
  /** The readings since the last time become what is shown. */
  show() {
    if (!this.sums.size) return; // no step since then
    this.means = new Map([...this.sums].filter(([, it]) => it.n).map(([id, { x, y, sum, n }]) => [id, { x, y, value: sum / n }]));
    this.sums = new Map();
  }
  /** What the sensor shows, or else what `now` reads in its square. */
  of({ id, x, y }, touched, now) {
    const it = this.means.get(id);
    return it && it.x === x && it.y === y && touched === this.touched ? it.value : now();
  }
}
