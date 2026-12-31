// The box at work in a thread of its own, so that the page stays quick while a step takes long. worker.js runs this in a Worker, and far.js is the page's side of it. The tests put the two together
// without a thread.
//
//   const works = new Works(send, later)     send(message, buffers) tells the page something, later(what) calls back once other messages have been heard. A third one gives the time in ms
//   works.hear(message)
//
// Messages from the page:
//   { do: "take", turn, rest, squares, sensors }   from here on this box is the one that counts, in the state that pack() gave. `turn` comes back with all that is sent about it
//   { do: "due", seconds, most }                    the clock on the wall went on. More than `most` seconds are never owed, or a slow computer would never catch up
//   { do: "hand", id, act }                         something done by hand (hands.js)
//   { do: "gun", gun }                              the brush that heats: { at, width, power, stroke } in squares and W on the falling clock, or null once it is up.
//                                                   Another number for `stroke` says that it came up in between
//   { do: "sensors", sensors }
//   { do: "room", squares }                         a buffer that the page has read, to be filled again
// and to the page:
//   { say: "ready" }
//   { say: "state", turn, id, rest, squares, seen }   the box after some more steps, with everything done to it by hand up to `id`, and what the sensors read in each step
//   { say: "broken" }                                 this thread can't go on. The page goes on by itself with what it has
import { pack, unpack } from "../../js/joule-file.js";
import { start } from "../../js/joule-scenes.js";
import { heatAlong } from "./brush.js";
import { act } from "./hands.js";
import { stepped } from "./steps.js";

const SPELL = 12; // ms of steps before it listens again. One step may take longer
const ROOMS = 1;  // how many states may be on their way at once

export class Works {
  constructor(send, later, now = () => performance.now()) { Object.assign(this, { send, later, now, run: null, turn: 0, id: 0, gun: null, heated: null, sensors: [], owed: 0, seen: [], rooms: ROOMS, room: null, busy: false }); }
  hear(it) {
    if (it.do === "take") {
      const { scene, W, H, fine } = it.rest;
      this.run = start(scene, { W, H, fine });
      unpack(this.run, it);
      Object.assign(this, { turn: it.turn, id: 0, gun: null, heated: null, sensors: it.sensors, owed: 0, seen: [] });
      this.room = it.squares;
    } else if (it.do === "room") { this.rooms++; this.room = it.squares; this.tell(); }
    else if (!this.run || it.turn !== this.turn) return; // about a box that is no longer here
    else if (it.do === "hand") { act(this.run, it.act); this.id = it.id; this.news = true; }
    else if (it.do === "gun") { this.heated = it.gun && (it.gun.stroke === this.gun?.stroke ? this.heated ?? it.gun.at : it.gun.at); this.gun = it.gun; }
    else if (it.do === "sensors") this.sensors = it.sensors;
    else if (it.do === "due") { this.owed = Math.min(this.owed + it.seconds, Math.max(it.most, it.seconds)); this.go(); }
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
      this.seen.push(stepped(run, this.sensors, () => {
        if (!this.gun) return;
        heatAlong(box, this.heated, this.gun.at, this.gun.width, this.gun.power * box.pace * box.dt);
        this.heated = this.gun.at;
      }));
    }
    this.tell();
    this.go();
  }
  /** Sends the box as it is, unless the page is still busy with the last one. */
  tell() {
    if (!this.rooms || !this.run || (!this.seen.length && !this.news)) return;
    const { rest, squares } = pack(this.run, this.room);
    this.rooms--; this.room = null; this.news = false;
    this.send({ say: "state", turn: this.turn, id: this.id, rest, squares, seen: this.seen }, [squares]);
    this.seen = [];
  }
}
