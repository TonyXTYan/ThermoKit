// The pressure on a graphics card against the same in Rust. This needs a browser: tests/joule-gpu.py opens tests/joule-card.html, which shows what comes out.
import { cardFor } from "../js/joule-card.js";
import { scenes, start } from "../js/joule-scenes.js";

const canvas = () => (globalThis.OffscreenCanvas ? new OffscreenCanvas(1, 1) : document.createElement("canvas"));
/** One flow from the same state on both, in several scenes, and then some steps. Throws where they differ by too much. */
export async function check(tell = () => {}) {
  const card = cardFor(canvas());
  if (!card) throw new Error("No WebGL 2 that can draw numbers");
  tell(`Card: ${card.name()}`);
  const all = { scenes: 0, worst: 0, over: 0 };
  for (const [name, set, steps] of [["lava", { W: 100, H: 76 }, 60], ["cooker", { W: 100, H: 76 }, 90], ["moka", { W: 73, H: 66, fine: 2 }, 60], ["moka", { W: 90, H: 72, fine: 1 }, 200], ["jar", { W: 101, H: 77 }, 40], ["weight", { W: 100, H: 76 }, 60], ...scenes.map((it) => [it.name, { W: 84, H: 60, fine: 1 }, 15])]) {
    const a = start(name, { ...set, seed: 4 }), b = start(name, { ...set, seed: 4 });
    for (let n = 0; n < steps; n++) a.step();
    b.box.load(a.box.save());
    b.box.kernel.use(card);
    a.box.refresh(); b.box.refresh();
    const looks = card.looks;
    a.box.flow(a.box.dt); b.box.flow(b.box.dt);
    if (card.looks === looks && a.box.rounds > 0) throw new Error(`${name}: the card did nothing`);
    let off = 0, n = 0, most = 0;
    for (let i = 0; i < a.box.N; i++) if (a.box.Vg[i] > 0 && !a.box.out[i]) { const d = a.box.phat[i] - b.box.phat[i]; off += d * d; most = Math.max(most, Math.abs(d)); n++; }
    const apart = Math.sqrt(off / n), over = b.box.leftover;
    tell(`${name}, ${a.box.w} × ${a.box.h}: ${apart.toFixed(3)} Pa apart on average, ${most.toFixed(2)} at most; left over ${a.box.leftover.toFixed(3)} and ${over.toFixed(3)} Pa; rounds ${a.box.rounds} and ${b.box.rounds}`);
    if (!(apart < 20)) throw new Error(`${name}: ${apart} Pa apart`);
    if (!(over < 0.55)) throw new Error(`${name}: ${over} Pa left over`);
    for (let k = 0; k < 12; k++) b.step();
    const { error } = b.box.energyCount();
    if (!(Math.abs(error) < 0.05)) throw new Error(`${name}: ${error} J unaccounted for`);
    all.scenes++; all.worst = Math.max(all.worst, apart); all.over = Math.max(all.over, over);
    await new Promise((done) => setTimeout(done));
  }
  // Without the card the box goes on in Rust, in the middle of a run.
  const run = start("lava", { W: 100, H: 76, seed: 4 });
  run.box.kernel.use(card);
  for (let k = 0; k < 5; k++) run.step();
  card.close();
  for (let k = 0; k < 5; k++) run.step();
  if (!card.lost || !(Math.abs(run.box.energyCount().error) < 0.05)) throw new Error("The box doesn't go on without its card");
  tell("The card was taken away, and the box went on");
  return all;
}
/** Milliseconds for a step of the moka pot with the one and with the other, in turns, so that both see the same of the run. */
export async function time(tell = () => {}, { W = 178, H = 112, fine = 2, before = 60, blocks = 4, each = 5 } = {}) {
  const card = cardFor(canvas()), run = start("moka", { W, H, fine, seed: 1 }), spent = { rust: 0, card: 0 };
  for (let n = 0; n < before; n++) { run.step(); if (n % 10 === 9) await new Promise((done) => setTimeout(done)); }
  for (let n = 0; n < 2 * blocks; n++) {
    const which = n & 1 ? "card" : "rust";
    run.box.kernel.use(n & 1 ? card : null);
    if (n < 2) run.step(); // the first one on the card makes its programs ready
    const begin = performance.now();
    for (let k = 0; k < each; k++) run.step();
    spent[which] += performance.now() - begin;
    await new Promise((done) => setTimeout(done));
  }
  for (const key of ["rust", "card"]) spent[key] /= blocks * each;
  tell(`Moka pot, ${run.box.w} × ${run.box.h}: ${spent.rust.toFixed(1)} ms a step in Rust, ${spent.card.toFixed(1)} with the card (${card.name()})`);
  card.close();
  return spent;
}
