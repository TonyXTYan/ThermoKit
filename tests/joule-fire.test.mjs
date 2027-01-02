// Fire in the Joule Box: real heating values, as much oxygen as the reaction needs, and every atom and joule accounted for.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JouleBox } from "../js/joule-box.js";
import { scenes, start } from "../js/joule-scenes.js";
import { gases, fires, H2, O2, N2, CO2, STEAM, SPIRIT, WOODGAS, MAGNESIA, WOOD, COAL, IRON } from "../js/joule-data.js";

const near = (a, b, by, words = "") => assert.ok(Math.abs(a - b) <= by * Math.abs(b), `${words} ${a}, not ${b}`);
/** Moles of carbon, hydrogen, oxygen and nitrogen in the box, with what has blown out of it. */
function atoms(box) {
  const { gas, solid } = box.masses(), n = Array.from(gas, (m, k) => (m + box.moles.vent[k]) / gases[k].M), wood = solid[WOOD] / gases[WOODGAS].M + n[WOODGAS];
  return [n[CO2] + 2 * n[SPIRIT] + 6 * wood + solid[COAL] / 0.0120107, 2 * n[STEAM] + 2 * n[H2] + 6 * n[SPIRIT] + 10 * wood, 2 * n[O2] + n[STEAM] + 2 * n[CO2] + n[SPIRIT] + 5 * wood + 100 * n[MAGNESIA], 2 * n[N2]];
}

for (const { name } of scenes.filter((it) => it.fire && !it.taps)) test(`Scene ${name}: every atom and every joule stays`, () => {
  const run = start(name), { box } = run, was = atoms(box), fuel = box.shares().fuel;
  for (let k = 0; k < 420; k++) {
    run.step();
    if (k % 20 === 0) for (let i = 0; i < box.N; i++) assert.ok(box.out[i] || !(box.cap[i] > 0) || (box.T[i] > 250 && box.T[i] < 3000 && box.P[i] >= 0), `step ${k}: ${box.T[i]} K`);
  }
  atoms(box).forEach((n, k) => assert.ok(Math.abs(n - was[k]) < 2e-4 * was[k] + 1e-9, `${"CHON"[k]}: ${n} mol, was ${was[k]}`));
  assert.ok(fuel - box.shares().fuel > 5e3, "it burns");
  assert.ok(Math.abs(box.energyCount().error) < 0.01, `${box.energyCount().error} J`);
});

// Higher heating values at 298 K, with liquid water: hydrogen 141.8, ethanol 29.67, cellulose 17.43 MJ/kg. These two arrive as vapour, which
// adds the 0.92 and 0.54 that it took to make it. And in a closed box the air outside does no work: ΔU = ΔH − Δn·RT, Δn moles of gas more.
for (const [fuel, HHV, gone] of [[H2, 141.8, 1.5], [SPIRIT, 29.67 + 0.92, 2], [WOODGAS, 17.43 + 0.54, 1]]) test(`${gases[fuel].words}: heating value, products and entropy in a closed box`, () => {
  const box = new JouleBox({ W: 20, H: 16, open: false, heatRate: 1 }), fire = fires.find((it) => it.fuel === fuel);
  // Half as much fuel as the air could burn.
  const air = { [O2]: fire.o * gases[O2].M, [N2]: fire.o / 0.21 * 0.79 * gases[N2].M }, all = gases[fuel].M / 2 + air[O2] + air[N2];
  const mix = { [fuel]: gases[fuel].M / 2 / all, [O2]: air[O2] / all, [N2]: air[N2] / all };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 20; x++) box.gas(box.at(x, y), mix, 420);
  box.begin();
  for (let y = 6; y < 9; y++) for (let x = 8; x < 11; x++) box.warm(box.at(x, y), 12);
  const m0 = box.masses().gas, was = atoms(box), E = box.shares().fuel;
  let S = box.disorder();
  for (let k = 0; k < 900; k++) { box.step(); const now = box.disorder(); assert.ok(now >= S - 1e-9 * Math.abs(S), `step ${k}: entropy ${now - S}`); S = now; }
  const m1 = box.masses().gas, burnt = m0[fuel] - m1[fuel];
  assert.ok(m1[fuel] < 0.02 * m0[fuel], `${m1[fuel] / m0[fuel]} left`);
  near((E - box.shares().fuel) / burnt / 1e6, HHV - gone * 8.314 * 298.15 / gases[fuel].M / 1e6, 0.003, "MJ/kg");
  near((m0[O2] - m1[O2]) / burnt, fire.o * gases[O2].M / gases[fuel].M, 1e-3, "oxygen");
  near((m1[STEAM] - m0[STEAM]) / burnt, fire.w * gases[STEAM].M / gases[fuel].M, 1e-3, "water");
  atoms(box).forEach((n, k) => assert.ok(Math.abs(n - was[k]) < 2e-4 * was[k] + 1e-9));
  assert.ok(Math.abs(box.energyCount().error) < 1e-6);
});

test("A spirit flame in a closed glass goes out for want of oxygen, with most of its fuel left", () => {
  const run = start("jar", { W: 80, H: 72 }), { box } = run, before = box.masses().gas;
  for (let k = 0; k < 2000; k++) run.step();
  const gas = box.masses().gas;
  assert.ok(gas[SPIRIT] > before[SPIRIT] / 2);
  let hot = 0, o = 0, all = 0;
  for (let y = 26; y < 70; y++) for (let x = 24; x < 56; x++) { const i = box.at(x, y); if (box.mat[i]) continue; hot = Math.max(hot, box.T[i]); o += box.g[O2][i]; all += box.gasMass(i); }
  assert.ok(hot < 700, `still ${hot} K`);
  assert.ok(o / all < 0.1, `oxygen left: ${o / all}`);
});

test("A flame runs into a still mixture at about its laminar speed", () => {
  const box = new JouleBox({ W: 60, H: 4, heatRate: 1 });
  box.fill(0, 0, 60, 1, 1); box.fill(0, 3, 60, 4, 1); box.fill(59, 1, 60, 3, 1);
  const mix = { [SPIRIT]: 0.0999, [O2]: 0.2097, [N2]: 0.6904 };
  for (let x = 0; x < 59; x++) for (let y = 1; y < 3; y++) box.gas(box.at(x, y), mix);
  box.begin();
  for (const y of [1, 2]) box.warm(box.at(0, y), 12);
  const front = () => { let x = 0; for (let c = 0; c < 59; c++) if (box.T[box.at(c, 1)] > 800) x = c; return x; };
  while (front() < 10 && box.steps < 300) box.step();
  const t = box.t, x = front();
  while (front() < 50 && box.steps < 900) box.step();
  const v = (front() - x) * box.dx / (box.t - t);
  assert.ok(v > 0.42 * 0.7 && v < 0.42 * 2, `${v} m/s`);
});
