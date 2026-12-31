// The number that a sensor shows, beside it and in the list: the mean of all steps since it last changed, since a single square jumps too fast to read.
// It holds until the next step. Where a hand has changed the box since the last one, or moved the sensor, only the square itself knows.

export class Steady {
  constructor() { this.anew(); }
  anew() { this.sums = new Map(); this.means = new Map(); this.touched = null; }
  /** Each sensor's reading { id, x, y, value } in a step, with null for the value where it reads nothing. `touched` counts what hands have done to the box. */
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
