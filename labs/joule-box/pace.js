// Whether the box keeps up with the clock on the wall. A computer that is too slow for it doesn't work any less exactly: the box just takes longer.

const SPAN = 1; // s over which it looks

export class Pace {
  constructor() { this.anew(); }
  /** After a rest, or with another box, what was before says nothing. */
  anew() { this.wall = this.done = this.due = this.seen = 0; this.slow = false; }
  /** In `wall` seconds the box went on by `done`, and should have by `due`. */
  took(wall, done, due) {
    const keep = Math.exp(-wall / SPAN);
    this.wall = keep * this.wall + wall; this.done = keep * this.done + done; this.due = keep * this.due + due;
    this.seen += wall;
    if (this.seen < SPAN) return; // the first steps are always slow
    const part = this.done / this.due;
    this.slow = part < (this.slow ? 0.97 : 0.9); // so that it doesn't come and go at the edge
  }
  /** Seconds of the box for each second on the wall. */
  get rate() { return this.wall > 0 ? this.done / this.wall : 0; }
  /** What to tell the visitor, or nothing while it keeps up. */
  get words() {
    if (!this.slow) return "";
    if (this.rate < 0.005) return "Running below 0.01× real time";
    const of = (n) => `${n < 0.095 ? n.toFixed(2) : n < 0.95 ? n.toFixed(1) : String(Number(n.toFixed(1)))}×`, due = this.due / this.wall;
    return this.rate < 0.95 ? `Runs at ${of(this.rate)} real time` : `Runs at ${of(this.rate)}, not ${of(due)}`;
  }
}
