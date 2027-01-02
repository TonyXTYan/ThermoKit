// The box at work in a thread of its own, so that the page stays quick while a step takes long. worker.js runs this in a Worker, and far.js is the page's side of it. The tests put the two together
// without a thread.
//
//   const works = new Works(send, later)     send(message, buffers) tells the page something, later(what) calls back once other messages have been heard. A third one gives the time in ms
//   works.hear(message)
//
// Messages from the page:
//   { do: "take", turn, rest, squares, sensors, engine }   from here on this box is the one that counts, in the state that pack() gave. `turn` comes back with all that is sent about it
//   { do: "due", seconds, most }                    the clock on the wall went on. More than `most` seconds are never owed, or a slow computer would never catch up
//   { do: "hand", id, act }                         something done by hand (hands.js)
//   { do: "gun", gun }                              the brush that gives or takes: { at, width, shape, height, power, air, fire, stroke }, or null once it is up. `power` is heat in W on the falling clock, or with `air` pressure in Pa/s.
//                                                   Another number for `stroke` says that it came up in between
//   { do: "sensors", sensors }
//   { do: "room", squares }                         a buffer that the page has read, to be filled again
//   { do: "time", id }                              how long a step of this box takes on each engine, from the state that it is in. The box itself stands still meanwhile
// and to the page:
//   { say: "ready" }
//   { say: "state", turn, id, rest, squares, seen, work }   the box after some more steps, with everything done to it by hand up to `id`, and what the sensors read in each step.
//                                                     `work` is { engine, ms, card, trying }: what did these steps, how long one takes, the name of the card, and whether Auto is still measuring
//   { say: "timed", id, ms, card }                    milliseconds for a step: { rust, card, js }, without those that there aren't
//   { say: "broken" }                                 this thread can't go on. The page goes on by itself with what it has
import { pack, unpack } from "../../js/joule-file.js";
import { start } from "../../js/joule-scenes.js";
import { blow } from "./brush.js";
import { act } from "./hands.js";
import { stepped } from "./steps.js";

/** Auto tries the card only for boxes of this many squares, since a small one is done before the card has started, and keeps it where a step takes at least this much less. */
export const ENOUGH = 20000, BETTER = 0.95;
const SETTLE = 24, EACH = 6, BLOCKS = 6; // steps before Auto starts to measure, in one go, and how many such goes. The first on each engine doesn't count
/** A processor that acts as a card. */
export const acted = (name) => /swiftshader|llvmpipe|software|basic render/i.test(name ?? "");
const SPELL = 12; // ms of steps before it listens again. One step may take longer
const ROOMS = 1;  // how many states may be on their way at once

export class Works {
  /** `find()` gives a card (js/joule-card.js) or null. It is asked once, when a card is first wanted. */
  constructor(send, later, now = () => performance.now(), find = () => null) { Object.assign(this, { send, later, now, find, found: undefined, engine: "rust", now_: "rust", ms: 0, did: 0, trial: null, kept: new Map(), run: null, turn: 0, id: 0, gun: null, heated: null, sensors: [], owed: 0, seen: [], rooms: ROOMS, room: null, busy: false }); }
  hear(it) {
    if (it.do === "take") {
      const { scene, W, H, fine } = it.rest;
      this.run = start(scene, { W, H, fine, ...(it.engine === "js" ? { fast: false } : {}) });
      unpack(this.run, it);
      this.choose(it.engine ?? "rust");
      Object.assign(this, { turn: it.turn, id: 0, gun: null, heated: null, sensors: it.sensors, owed: 0, seen: [] });
      this.room = it.squares;
    } else if (it.do === "room") { this.rooms++; this.room = it.squares; this.tell(); }
    else if (!this.run || it.turn !== this.turn) return; // about a box that is no longer here
    else if (it.do === "time") this.send({ say: "timed", id: it.id, ...this.time() });
    else if (it.do === "hand") { act(this.run, it.act); this.id = it.id; this.news = true; }
    else if (it.do === "gun") { this.heated = it.gun && (it.gun.stroke === this.gun?.stroke ? this.heated ?? it.gun.at : it.gun.at); this.gun = it.gun; }
    else if (it.do === "sensors") this.sensors = it.sensors;
    else if (it.do === "due") { this.owed = Math.min(this.owed + it.seconds, Math.max(it.most, it.seconds)); this.go(); }
  }
  // --- engines ---
  get card() { if (this.found === undefined) { try { this.found = this.find(); } catch { this.found = null; } } return this.found?.lost ? null : this.found; }
  /** "rust", "card", "js", or "auto" for the quicker of the first two. Where there is no such thing, the next best one does it. */
  choose(engine) {
    const { box } = this.run, size = `${box.w}x${box.h}`;
    Object.assign(this, { engine, trial: null, spent: 0, did: 0 });
    if (engine === "auto" && box.kernel && box.w * box.h >= ENOUGH && !this.kept.has(size) && this.card && !acted(this.card.name())) this.trial = { size, steps: 0, ms: { rust: 0, card: 0 } };
    this.put(engine === "card" || (engine === "auto" && this.kept.get(size) === "card") ? "card" : "rust");
  }
  put(which) {
    const { kernel } = this.run.box;
    if (!kernel) { this.now_ = "js"; return; }
    const card = which === "card" ? this.card : null;
    kernel.use(card);
    this.now_ = card ? "card" : "rust";
  }
  /** What did a step, and how long it took. Auto measures here, in turns, so that both engines see the same of the run. */
  took(ms) {
    this.ms = this.did++ ? this.ms + (ms - this.ms) * 0.1 : ms;
    if (this.now_ === "card" && this.card === null) { this.put("rust"); this.trial = null; } // the browser has taken it away
    const it = this.trial;
    if (!it) return;
    const n = it.steps++ - SETTLE;
    if (n < 0) return;
    const block = Math.floor(n / EACH);
    if (block > 1) it.ms[this.now_] += ms;
    if (block + 1 >= BLOCKS && n % EACH === EACH - 1) {
      const best = it.ms.card < BETTER * it.ms.rust ? "card" : "rust";
      this.kept.set(it.size, best); this.trial = null; this.did = 0;
      this.put(best);
    } else if (n % EACH === EACH - 1) this.put(block & 1 ? "rust" : "card");
  }
  /** Milliseconds for a step on each engine, each from a copy of the box as it is. About a second for each of them. */
  time(span = 700, most = 60) {
    const { rest, squares } = pack(this.run), { scene, W, H, fine } = rest, ms = {};
    for (const which of ["rust", "card", "js"]) {
      if (which === "card" && !this.card) continue;
      const run = start(scene, { W, H, fine, ...(which === "js" ? { fast: false } : {}) });
      if (which !== "js" && !run.box.kernel) continue;
      unpack(run, { rest, squares: squares.slice(0) });
      if (which === "card") run.box.kernel.use(this.card);
      run.step(); run.step(); // the first ones are always slow
      let n = 0;
      const begin = this.now();
      while (n < most && (n < 2 || this.now() - begin < span)) { run.step(); n++; }
      ms[which] = (this.now() - begin) / n;
      if (which === "card" && this.card === null) delete ms.card;
    }
    return { ms, card: this.card?.name() ?? null };
  }

  go() {
    if (this.busy || !this.run || this.owed < this.run.box.dt) return;
    this.busy = true;
    this.later(() => { this.busy = false; this.work(); });
  }
  work() {
    const { run } = this, { box } = run, begin = this.now();
    while (this.owed >= box.dt && this.now() - begin < SPELL) {
      this.owed -= box.dt;
      const from = this.now();
      this.seen.push(stepped(run, this.sensors, () => {
        if (!this.gun) return;
        blow(box, this.heated, this.gun, box.dt);
        this.heated = this.gun.at;
      }));
      this.took(this.now() - from);
    }
    this.tell();
    this.go();
  }
  /** Sends the box as it is, unless the page is still busy with the last one. */
  tell() {
    if (!this.rooms || !this.run || (!this.seen.length && !this.news)) return;
    const { rest, squares } = pack(this.run, this.room);
    this.rooms--; this.room = null; this.news = false;
    this.send({ say: "state", turn: this.turn, id: this.id, rest, squares, seen: this.seen, work: { engine: this.now_, ms: this.ms, card: this.now_ === "card" ? this.card?.name() ?? null : null, trying: this.trial !== null } }, [squares]);
    this.seen = [];
  }
}
