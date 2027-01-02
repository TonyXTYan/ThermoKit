// The page's side of a box that works in a thread of its own (works.js). The page has the same box too, as it was after the last steps that came, so everything that draws or reads asks that one.
//
// What a hand does happens to the page's box at once, and to the one in the thread a moment later. A state that comes back without it gets it done once more, so nothing drawn ever flickers.
// To stop, the page simply leaves: its own box then is the box. Steps that the thread was ahead by were never shown, and are gone.
import { pack, unpack } from "../../js/joule-file.js";
import { act } from "./hands.js";

export class Far {
  /** `made` is a Worker, or null where there can't be one. It counts from the moment that it has answered. */
  constructor(made) {
    Object.assign(this, { thread: made, ready: false, run: null, turn: 0, id: 0, pending: [], latest: null, sensors: null, gun: null, room: null, engine: "auto", work: null, asked: null, timings: 0 });
    if (!made) return;
    made.addEventListener("message", ({ data }) => this.hear(data));
    for (const type of ["error", "messageerror"]) made.addEventListener(type, () => this.end());
  }
  hear(it) {
    if (it.say === "ready") this.ready = true;
    else if (it.say === "broken") this.end();
    else if (it.say === "timed") { const { asked } = this; if (asked?.id === it.id) { this.asked = null; asked.done(it); } }
    else if (it.turn === this.turn && this.run) this.latest = it;
    else this.back(it.squares); // about a box that the page has left
  }
  /** Without the thread the page does all of it itself. */
  end() { this.asked?.done(null); this.asked = null; this.thread?.terminate(); this.thread = null; this.ready = false; this.leave(); }
  send(it, buffers = []) { this.thread.postMessage({ turn: this.turn, ...it }, buffers); }
  back(squares) { if (this.thread) this.send({ do: "room", squares }, [squares]); }

  /** Whether this box works in the thread now. */
  has(run) { return this.run !== null && this.run === run; }
  /** From here on the thread works on this box. */
  take(run, sensors) {
    this.leave();
    this.run = run; this.turn++; this.id = 0; this.pending = []; this.sensors = sensors; this.gun = null;
    const { rest, squares } = pack(run);
    this.send({ do: "take", rest, squares, sensors: plain(sensors), engine: this.engine }, [squares]);
  }
  /** What works out the box from here on. Another box is made for it in the thread, from this one. */
  use(engine) { if (engine === this.engine) return; this.engine = engine; this.work = null; this.leave(); }
  /** How long a step of this box takes on each engine: { ms: { rust, card, js }, card }, or null where there is no thread. */
  time(run, sensors) {
    if (!this.ready) return Promise.resolve(null);
    this.asked?.done(null);
    if (!this.has(run)) this.take(run, sensors);
    return new Promise((done) => { this.asked = { id: ++this.timings, done }; this.send({ do: "time", id: this.timings }); });
  }
  /** The page's own box is the one that counts again. */
  leave() {
    if (this.latest) this.back(this.latest.squares);
    this.run = this.latest = null; this.pending = [];
  }
  /** Something done by hand, which the page's box has had already. */
  hand(it) { if (!this.run) return; this.pending.push({ id: ++this.id, it }); this.send({ do: "hand", id: this.id, act: it }); }
  /** What goes on between two pictures: the time, where the sensors are, and the brush that gives or takes. */
  due(seconds, most, sensors, gun) {
    if (sensors !== this.sensors) { this.sensors = sensors; this.send({ do: "sensors", sensors: plain(sensors) }); }
    if (["at", "width", "shape", "height", "power", "air", "fire", "stroke"].some((key) => gun?.[key] !== this.gun?.[key])) { this.gun = gun; this.send({ do: "gun", gun }); }
    this.send({ do: "due", seconds, most });
  }
  /** Puts what has come from the thread into the page's box, and gives what the sensors read in each step since the last time, or null where nothing has come. */
  news() {
    const it = this.latest;
    if (!it) return null;
    this.latest = null;
    unpack(this.run, it);
    this.work = it.work ?? null;
    this.back(it.squares);
    this.pending = this.pending.filter(({ id }) => id > it.id);
    for (const { it: done } of this.pending) act(this.run, done);
    return it.seen;
  }
}
const plain = (sensors) => sensors.map(({ id, kind, x, y }) => ({ id, kind, x, y }));
