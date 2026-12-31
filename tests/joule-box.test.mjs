// The Joule Box against answers that don't come from it. docs/joule-box.md says where each one is from.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JouleBox } from "../js/joule-box.js";
import { start, evened } from "../js/joule-scenes.js";
import { matter, gases, ATM, WATER, COPPER, STONE, IRON, SAND, WALL, PLATE, GLASS, LEAD, NITROGEN, DRYICE, N2, O2, vapourPressure, boilingPoint, latent } from "../js/joule-data.js";

const C = (t) => t + 273.15;
const near = (a, b, part, words = "") => assert.ok(Math.abs(a - b) <= part * Math.abs(b), `${words}: ${a}, not within ${part * 100}% of ${b}`);
const ready = (box) => { box.refresh(); for (let i = 0; i < box.N; i++) if (!box.out[i]) box.settle(i); box.begin(); return box; };
const every = (box, f) => { for (let i = 0; i < box.N; i++) if (!box.out[i]) f(i); };
const mean = (box, kind) => { let m = 0, T = 0; every(box, (i) => { if (box.mat[i] === kind) { m += box.m[i]; T += box.m[i] * box.T[i]; } }); return T / m; };

test("Vapour pressures follow the steam tables within 5% from −10 to 150 °C", () => {
  // IAPWS-95, and IAPWS R14-08 under 0 °C, Pa.
  for (const [t, p] of [[-10, 259.9], [0, 611.2], [20, 2339.3], [50, 12352], [80, 47414], [100, 101418], [120, 198670], [150, 476160]])
    near(vapourPressure(matter[WATER], C(t), t >= 0), p, 0.05, `${t} °C`);
  near(boilingPoint(matter[WATER], ATM), 373.124, 1e-5);
  near(latent(matter[WATER], C(25)), 2.4417e6, 0.01, "heat of evaporation at 25 °C");
});

test("Heat in a copper bar fades as the diffusion equation says", () => {
  // cos(πx/L) between insulated ends decays as exp(−D k² t), with k² = (2 − 2cos(π/n))/dx² for n squares.
  const n = 24, box = new JouleBox({ W: n + 2, H: 3, open: false, heatRate: 1 });
  box.fill(0, 0, n + 2, 3, WALL);
  for (let x = 0; x < n; x++) box.put(box.at(x + 1, 1), COPPER, 300 + 5 * Math.cos(Math.PI * (x + 0.5) / n));
  ready(box);
  const p = matter[COPPER].solid, D = p.k / (p.rho * (p.a + p.b * 300)), k2 = (2 - 2 * Math.cos(Math.PI / n)) / box.dx ** 2;
  const size = () => { let s = 0; for (let x = 0; x < n; x++) s += (box.T[box.at(x + 1, 1)] - 300) * Math.cos(Math.PI * (x + 0.5) / n); return s; };
  const was = size(), steps = 1500;
  for (let k = 0; k < steps; k++) box.step();
  near(Math.log(was / size()), D * k2 * steps * box.dt, 0.03, "rate");
});

test("Ice in warm water ends at the temperature that the latent heat gives", () => {
  const box = new JouleBox({ W: 16, H: 16, open: false, heatRate: 600 });
  box.fill(0, 6, 16, 16, WATER, C(50)); box.fill(4, 2, 12, 5, WATER, C(-20));
  ready(box);
  const end = evened(box);
  for (let k = 0; k < 2500; k++) box.step();
  assert.ok(end > C(25) && end < C(45));
  assert.ok(Math.abs(mean(box, WATER) - end) < 0.3, `${mean(box, WATER)} and ${end}`);
});

test("A fixed volume warms by Q/Cv, and a free lid keeps its pressure and takes Q/Cp", () => {
  const { box } = start("lids"), lid = box.lids[0];
  const gas = (x0, y0) => { let pV = 0, nR = 0; for (let y = y0; y < box.h; y++) for (let x = x0; x < x0 + 32; x++) { const i = box.at(x, y); pV += box.P[i] * box.Vg[i]; nR += box.P[i] * box.Vg[i] / box.T[i]; } return pV / nR; };
  const a = gas(22, box.h - 30), b = gas(74, lid.y);
  for (let k = 0; k < 600; k++) box.step();
  const T = (gas(22, box.h - 30) + gas(74, lid.y)) / 2, up = [gas(22, box.h - 30) - a, gas(74, lid.y) - b];
  let cv = 0, r = 0; // of the damp air that is in there
  for (const [k, share] of box.air.entries()) { cv += share * (gases[k].a + gases[k].b * (T + a) / 2); r += share * gases[k].r; }
  assert.ok(up[0] > 15);
  near(up[0] / up[1], 1 + r / cv, 0.01, "cp/cv");
  near(box.P[box.at(90, lid.y + 2)], ATM + lid.load, 0.003, "pressure under the lid");
  assert.ok(Math.abs(box.energyCount().error) < 1e-6);
});

test("Steam lifts a weight once the water is as hot as its pressure asks for", () => {
  const { box, foreseen } = start("weight"), lid = box.lids[0];
  for (let k = 0; k < 760; k++) box.step();
  near(foreseen.T, 394, 0.002, "boiling point at 2 atm");
  // Bubbles need some 4 K over the boiling point to start, as at a real kettle's bottom.
  const over = mean(box, WATER) - foreseen.T;
  assert.ok(over > -1 && over < 6, `${over} K over`);
  let sum = 0;
  for (let k = 0; k < 40; k++) { box.step(); sum += box.P[box.at(64, lid.y + 1)] / 40; } // each bubble that bursts there shakes it by 2 %
  near(sum, ATM + lid.load, 0.05, "pressure of the steam");
  assert.ok(box.height(lid) > 0.15);
});

test("Ice water stays cold until the ice is gone, and boiling water stays at 100 °C", () => {
  const box = new JouleBox({ W: 12, H: 20, heatRate: 100 });
  box.fill(0, 0, 1, 20, WALL); box.fill(11, 0, 12, 20, WALL); box.fill(1, 19, 11, 20, PLATE, C(-5)); box.fill(1, 14, 11, 19, WATER, C(-5));
  ready(box);
  box.platePower = 60;
  const ice = () => { let m = 0; every(box, (i) => { if (box.mat[i] === WATER) m += box.m[i] * (1 - box.X[i]); }); return m; }, all = ice();
  while (ice() > all / 5 && box.steps < 4000) box.step();
  assert.ok(ice() < all / 4 && mean(box, WATER) < C(8), `${mean(box, WATER) - 273.15} °C with a fifth of the ice left`);
  box.platePower = 600;
  let hot = 0;
  for (let k = 0; k < 1500; k++) { box.step(); hot = Math.max(hot, mean(box, WATER)); }
  assert.ok(hot > C(99) && hot < C(107), `hottest ${hot - 273.15} °C`);
  assert.ok(box.masses().gas[2] < all, "none boiled away");
});

test("Still air stands under its own weight and stays at rest", () => {
  const box = new JouleBox({ W: 20, H: 60 });
  for (let k = 0; k < 200; k++) box.step();
  every(box, (i) => { near(box.P[i], box.outside(i), 1e-4); near(box.T[i], box.T0, 1e-4); });
});

test("Sand keeps its angle of repose", () => {
  const box = new JouleBox({ W: 80, H: 40 });
  box.fill(34, 5, 46, 40, SAND);
  ready(box);
  for (let k = 0; k < 900; k++) box.step();
  const top = (x) => { let y = 0; while (y < 40 && box.mat[box.at(x, y)] !== SAND) y++; return 40 - y; };
  let edge = 40; while (top(edge) > 0) edge++;
  near(top(40) / (edge - 40), 2 / 3, 0.2, "slope");
});

for (const [name, build] of [
  ["two gases that mix", (b) => every(b, (i) => { const x = i % b.W < b.W / 2; b.gas(i, x ? { [N2]: 1 } : { [O2]: 1 }, x ? 300 : 600, x ? 1e5 : 3e5); })],
  ["a hot iron ball in air", (b) => b.disc(20, 9, 4, IRON, C(1000))],
  ["ice in water", (b) => { b.fill(0, 15, 40, 24, WATER, C(30)); b.fill(8, 5, 24, 10, WATER, C(-20)); }],
  ["lava that falls in water", (b) => { b.fill(0, 17, 40, 24, WATER, C(20)); b.fill(10, 4, 26, 8, STONE, C(1300)); }],
  ["liquid nitrogen on water", (b) => { b.fill(0, 17, 40, 24, WATER, C(20)); b.fill(10, 4, 26, 7, NITROGEN, 77); }],
]) test(`In a closed box entropy never falls, and energy and stuff stay: ${name}`, () => {
  const box = new JouleBox({ W: 40, H: 24, open: false });
  build(box); ready(box);
  const stuff = () => { const { gas, solid } = box.masses(); return [...gas, ...solid]; }, was = stuff();
  let S = box.disorder();
  for (let k = 0; k < 250; k++) {
    box.step();
    const now = box.disorder();
    assert.ok(now >= S - 1e-9 * Math.abs(S), `step ${k}: ${now - S} J/K`);
    S = now;
  }
  stuff().forEach((m, k) => assert.ok(Math.abs(m - was[k]) < 1e-9, `stuff ${k}: ${m - was[k]} kg`));
  assert.ok(Math.abs(box.energyCount().error) < 1e-7 * 1e6, `${box.energyCount().error} J`);
});

test("A box kept at one temperature gives its entropy to the walls, and the two together gain", () => {
  const box = new JouleBox({ W: 30, H: 20, open: false, heatRate: 200 });
  box.fill(0, 10, 30, 20, WATER, C(60));
  ready(box); box.walls("bath");
  const S = box.disorder();
  let both = 0;
  for (let k = 0; k < 400; k++) { box.step(); const now = box.disorder() - S - box.count.given; assert.ok(now >= both - 1e-6, `step ${k}`); both = now; }
  assert.ok(box.disorder() < S - 10 && both > 1);
});

test("A drop that is far hotter than boiling leaves as steam and never cools below what is left of it can pay", () => {
  const box = new JouleBox({ W: 5, H: 5 }), i = box.at(2, 2);
  box.put(i, WATER, 373);
  const part = 1e-3; // a tiny drop, in air of 1000 K on all sides
  box.m[i] *= part; box.U[i] *= part; box.settle(i);
  box.U[i] += box.cap[i] * 650; box.settle(i);
  for (const b of [1, -1, box.W, -box.W]) box.gas(i + b, box.air, 1000);
  for (let n = 0; n < 6 && box.mat[i] === WATER; n++) { box.evaporate(0.1); assert.ok(box.T[i] > 200, `${box.T[i]} K after ${n + 1} rounds`); }
});
