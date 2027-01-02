// The Joule Box has its slow loops twice: in Rust, and in JavaScript for where there is no WebAssembly. They have to agree.
import assert from "node:assert/strict";
import { test } from "node:test";
import { soak } from "../js/joule-bed.js";
import { kernelFor } from "../js/joule-kernel.js";
import { wasm } from "../js/joule-wasm.js";
import { scenes, start } from "../js/joule-scenes.js";

const FIELDS = ["U", "T", "m", "fog", "Vg", "P", "cap", "X", "k", "pore", "brew"];
const small = (scene) => (scene.name === "moka" ? { W: 80, H: 80, fine: 1 } : { W: Math.max(100, scene.least?.W ?? 0), H: Math.max(76, scene.least?.H ?? 0), fine: 1 });
/** The same box twice, once with the kernel and once without, after `steps` steps. */
function pair(scene, steps) {
  const all = { ...small(scene), seed: 4 }, slow = start(scene.name, { ...all, fast: false }), quick = start(scene.name, all);
  for (let n = 0; n < steps; n++) quick.step();
  slow.box.load(quick.box.save());
  assert.ok(quick.box.kernel && !slow.box.kernel);
  return [quick.box, slow.box];
}
const same = (a, b, what) => { for (const key of FIELDS) assert.deepEqual(a[key], b[key], `${what}: ${key}`); };

test("the kernel needs nothing but powers from outside, and the graphics card where it is asked to", () => {
  assert.ok(WebAssembly.Module.imports(new WebAssembly.Module(Buffer.from(wasm, "base64"))).every((it) => it.module === "Math" || (it.module === "card" && it.name === "solve")));
  assert.ok(kernelFor(10, 10, { reals: 1, bytes: 1, kinds: 1, matter: [] }));
});

for (const scene of scenes) test(`${scene.title}: heat, seeping water and the wind give the same in Rust as in JavaScript`, () => {
  const [a, b] = pair(scene, 90), hot = a.dt * a.pace, sum = (box) => box.phat.reduce((all, p, i) => (box.Vg[i] > 0 && !box.out[i] ? Math.max(all, p) : all), 0);
  a.refresh(); b.refresh();
  a.conduct(hot); b.conduct(hot);
  same(a, b, "heat");
  soak(a, hot); soak(b, hot);
  same(a, b, "water in the bed");
  // The pressure is solved to half a pascal in a square on average, each in its own way. All else follows from it to the last digit.
  a.flow(a.dt); b.flow(b.dt);
  let off = 0, n = 0;
  for (let i = 0; i < a.N; i++) if (a.Vg[i] > 0 && !a.out[i]) { off += (a.phat[i] - b.phat[i]) ** 2; n++; }
  assert.ok(Math.sqrt(off / n) < 20, `pressures ${Math.sqrt(off / n).toFixed(2)} Pa apart, of up to ${sum(a).toFixed(0)}`);
  assert.ok(Math.abs(a.energyCount().error - b.energyCount().error) < 1e-3, `${a.energyCount().error} J and ${b.energyCount().error} J unaccounted for`);
});

test("a box without the kernel goes on like one that has it", () => {
  const scene = scenes.find((it) => it.name === "cooker"), [a, b] = pair(scene, 60);
  for (let n = 0; n < 60; n++) { a.step(); b.step(); }
  const mean = (box) => { let U = 0, m = 0; for (let i = 0; i < box.N; i++) if (!box.out[i]) { U += box.U[i]; m += box.m[i]; } return [U, m]; };
  mean(a).forEach((v, n) => assert.ok(Math.abs(v - mean(b)[n]) < 1e-3 * Math.abs(v), `${v} and ${mean(b)[n]}`));
});

// The card itself needs a browser: tests/joule-gpu.py. Here another solver stands in for it, to see that what Rust gives it is enough, and that Rust checks what it gives back.
test("a card gets all that the rounds need, and a poor or a lost one does no harm", () => {
  const scene = scenes.find((it) => it.name === "cooker");
  const solve = (share) => (run, fresh, enough) => {
    const at = (n, which, N) => new Float64Array(run.memory.buffer, run.pressure_place(n, which), N), w = run.pressure_place(0, 0), N = w * run.pressure_place(0, 1);
    const [own, wx, wy, sum, left, x] = [2, 3, 4, 5, 6, 7].map((which) => at(0, which, N)), r = left.slice(), p = new Float64Array(N), d = new Float64Array(N), q = new Float64Array(N);
    let rz = 0, rounds = 0;
    for (; rounds < 3000; rounds++) { // conjugate gradients with nothing else
      let now = 0, rr = 0, along = 0;
      for (let i = 0; i < N; i++) if (sum[i] > 0) { now += r[i] * r[i] / sum[i]; rr += r[i] * r[i]; }
      if (rr <= enough) break;
      for (let i = 0; i < N; i++) if (sum[i] > 0) p[i] = r[i] / sum[i] + (rz ? now / rz : 0) * p[i];
      for (let i = 0; i < N; i++) if (sum[i] > 0) { q[i] = own[i] * p[i] + wx[i] * (p[i] - p[i - 1]) + wx[i + 1] * (p[i] - p[i + 1]) + wy[i] * (p[i] - p[i - w]) + wy[i + w] * (p[i] - p[i + w]); along += p[i] * q[i]; }
      for (let i = 0; i < N; i++) if (sum[i] > 0) { d[i] += now / along * p[i]; r[i] -= now / along * q[i]; }
      rz = now;
    }
    for (let i = 0; i < N; i++) if (sum[i] > 0) x[i] += share * d[i];
    return Math.max(1, rounds);
  };
  for (const [what, card] of [["a good one", { solve: solve(1) }], ["a poor one", { solve: solve(0.3) }], ["a lost one", { solve: () => 0 }]]) {
    const [a] = pair(scene, 60), b = start(scene.name, { ...small(scene), seed: 4 }).box;
    b.load(a.save());
    b.kernel.use(card);
    a.refresh(); b.refresh();
    a.flow(a.dt); b.flow(b.dt);
    let off = 0, n = 0;
    for (let i = 0; i < a.N; i++) if (a.Vg[i] > 0 && !a.out[i]) { off += (a.phat[i] - b.phat[i]) ** 2; n++; }
    assert.ok(b.leftover < 0.55, `${what}: ${b.leftover} Pa left over`);
    assert.ok(Math.sqrt(off / n) < 20, `${what}: ${Math.sqrt(off / n)} Pa apart`);
    assert.ok(Math.abs(b.energyCount().error) < 1e-3);
  }
});
