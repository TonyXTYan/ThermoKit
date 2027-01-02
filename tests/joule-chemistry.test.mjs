// The chemistry of the Joule Box: real heats and real amounts, and every atom and joule accounted for.
import assert from "node:assert/strict";
import { test } from "node:test";
import { JouleBox } from "../js/joule-box.js";
import { CELL, FARADAY, FLIGHT } from "../js/joule-chemistry.js";
import { ANODE, ATM, BANG, CATHODE, CO2, FUSE, GLASS, H2, MAGNESIA, MAGNESIUM, METHANE, N2, O2, POWDER, ROCKET, SMOKE, STAR, STEAM, STONE, T_REF, WALL, WATER, WOOD, WOODGAS, energy, fires, gases, matter } from "../js/joule-data.js";
import { start } from "../js/joule-scenes.js";
import { pack, read, unpack, write } from "../js/joule-file.js";
import { flameAlong } from "../labs/joule-box/brush.js";
import { INKS, act } from "../labs/joule-box/hands.js";

const near = (a, b, by, words = "") => assert.ok(Math.abs(a - b) <= by * Math.abs(b), `${words} ${a}, not ${b}`);
const C = (t) => t + 273.15, FIREWORK = [POWDER, FUSE, STAR, ROCKET];
/** Every gas with what has left, and every solid. */
function stuff(box) { const { gas, solid } = box.masses(); return { gas: Array.from(gas, (m, k) => m + box.moles.vent[k]), solid }; }
/** Moles of hydrogen and oxygen atoms, and the mass of all firework matter with what it gave. */
function elements(box) {
  const { gas, solid } = stuff(box), n = (k) => gas[k] / gases[k].M;
  return { H: 2 * n(STEAM) + 2 * n(H2) + 4 * n(METHANE), O: 2 * n(O2) + n(STEAM) + 2 * n(CO2) + 100 * n(MAGNESIA), Mg: solid[MAGNESIUM] / 0.024305 + 100 * n(MAGNESIA), N: gas[N2], bang: FIREWORK.reduce((s, k) => s + solid[k], 0) };
}
const count = (box, kind) => { let n = 0; for (let i = 0; i < box.N; i++) if (!box.out[i] && box.mat[i] === kind) n++; return n; };
const run = (box, n, each = () => {}) => { for (let k = 0; k < n; k++) { box.step(); each(k); } return box; };

test("Methane has its heating value, and burns to water and carbon dioxide", () => {
  const box = new JouleBox({ W: 20, H: 16, open: false, heatRate: 1 }), { o } = fires.find((it) => it.fuel === METHANE), parts = { [METHANE]: gases[METHANE].M / 2, [O2]: o * gases[O2].M, [N2]: o / 0.21 * 0.79 * gases[N2].M }, all = Object.values(parts).reduce((a, b) => a + b);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 20; x++) box.gas(box.at(x, y), Object.fromEntries(Object.entries(parts).map(([k, m]) => [k, m / all])), 420);
  box.begin();
  for (let y = 6; y < 9; y++) for (let x = 8; x < 11; x++) box.warm(box.at(x, y), 12);
  const was = box.masses().gas, E = box.shares().fuel, atoms = elements(box);
  let S = box.disorder();
  run(box, 900, (k) => { const now = box.disorder(); assert.ok(now >= S - 1e-9 * Math.abs(S), `step ${k}: entropy ${now - S}`); S = now; });
  const now = box.masses().gas, burnt = was[METHANE] - now[METHANE];
  assert.ok(now[METHANE] < 0.02 * was[METHANE], `${now[METHANE] / was[METHANE]} left`);
  near((E - box.shares().fuel) / burnt / 1e6, 55.5 - 2 * 8.314 * 298.15 / gases[METHANE].M / 1e6, 0.004, "MJ/kg");
  near((now[CO2] - was[CO2]) / burnt, gases[CO2].M / gases[METHANE].M, 1e-3, "carbon dioxide");
  near(elements(box).H, atoms.H, 1e-4); near(elements(box).O, atoms.O, 1e-4);
  assert.ok(Math.abs(box.energyCount().error) < 1e-6);
});

test("Magnesium gives 601 kJ for each mole, takes half a mole of oxygen, and leaves its oxide", () => {
  const { solid } = matter[MAGNESIUM];
  near(energy(solid, T_REF) * 0.024305, 601240 - 0.5 * 8.314 * T_REF, 0.002, "J/mol at constant volume");
  const box = new JouleBox({ W: 40, H: 40, open: false, heatRate: 4 });
  box.fill(0, 38, 40, 40, STONE); box.fill(20, 30, 21, 38, MAGNESIUM, C(20)); box.fill(20, 28, 21, 30, MAGNESIUM, C(900));
  box.begin();
  const was = elements(box), before = stuff(box), E = box.shares().fuel;
  run(box, 500);
  const after = stuff(box), burnt = before.solid[MAGNESIUM] - after.solid[MAGNESIUM];
  assert.ok(burnt > 1e-5, `${burnt} kg`);
  near(before.gas[O2] - after.gas[O2], burnt * 0.5 * gases[O2].M / 0.024305, 1e-3, "oxygen");
  near(after.gas[MAGNESIA], burnt * (0.024305 + 0.5 * gases[O2].M) / 0.024305, 1e-3, "oxide");
  near(E - box.shares().fuel, burnt * energy(solid, T_REF), 1e-3, "heat");
  near(elements(box).Mg, was.Mg, 1e-4);
  assert.ok(Math.abs(box.energyCount().error) < 1e-4, `${box.energyCount().error} J`);
});

test("Powder burns where there is no oxygen, to the gases and the smoke that it is defined by", () => {
  const box = new JouleBox({ W: 60, H: 60, open: false, heatRate: 1 });
  for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) box.gas(box.at(x, y), { [N2]: 1 });
  box.fill(0, 58, 60, 60, STONE); box.fill(28, 56, 32, 58, POWDER, C(20)); box.put(box.at(30, 55), POWDER, C(400));
  box.begin();
  const was = stuff(box), E = box.shares().fuel;
  let S = box.disorder();
  run(box, 400, () => { const now = box.disorder(); assert.ok(now >= S - 1e-9 * S); S = now; });
  const now = stuff(box), burnt = was.solid[POWDER] - now.solid[POWDER];
  near(burnt, was.solid[POWDER], 1e-9, "all of it");
  for (const [k, part] of Object.entries(BANG.gives)) near(now.gas[k] - was.gas[k], part * burnt, 1e-6, gases[k].words);
  near(E - box.shares().fuel, BANG.heat * burnt, 1e-6, "heat");
  assert.ok(Math.abs(box.energyCount().error) < 1e-4, `${box.energyCount().error} J`);
});

test("A rocket climbs, bursts into stars in the air, and nothing of it is lost", () => {
  for (const fine of [1, 2]) {
    const box = new JouleBox({ W: 80 * fine, H: 80 * fine, dx: 0.01 / fine, open: false, heatRate: 2, seed: 9 }), i = box.at(40 * fine, 77 * fine);
    box.fill(0, 78 * fine, 80 * fine, 80 * fine, STONE); box.put(i, ROCKET, C(450)); box.begin();
    const was = stuff(box), all = was.solid[ROCKET];
    let burst = 0, high = 0, stars = 0;
    run(box, 260, () => {
      for (const it of box.events) if (it.type === "burst") { burst = box.t; high = (78 * fine - ((it.i / box.W) | 0)) / fine; stars = count(box, STAR); }
      for (let i = 0; i < box.N; i++) if (!box.out[i] && box.cap[i] > 0) assert.ok(box.T[i] > 200 && box.T[i] < 3500, `${box.T[i]} K`);
    });
    assert.ok(burst > FLIGHT.lasts && burst < 0.7, `after ${burst} s`);
    assert.ok(high > 25 && high < 75, `${high} cm up`);
    assert.ok(stars > 0.6 * Math.min(FLIGHT.stars, 20), `${stars} stars`);
    const now = stuff(box), left = FIREWORK.reduce((s, k) => s + now.solid[k], 0);
    near(left + now.gas[SMOKE] / BANG.gives[SMOKE], all, 1e-9, "its mass");
    near(now.gas[CO2] - was.gas[CO2], BANG.gives[CO2] * (all - left), 1e-6, "its gas");
    assert.ok(Math.abs(box.energyCount().error) < 1e-3, `${box.energyCount().error} J`);
  }
});

test("A fuse burns from end to end and lights a rocket, and stars in water only burn in a bubble", () => {
  const box = new JouleBox({ W: 60, H: 60, heatRate: 2 });
  box.fill(0, 58, 60, 60, WALL); box.fill(10, 57, 40, 58, FUSE, C(20)); box.put(box.at(40, 57), ROCKET, C(20)); box.put(box.at(10, 57), FUSE, C(450));
  box.begin();
  let gone = 0;
  run(box, 900, () => { if (!gone && count(box, ROCKET) === 0) gone = box.t; });
  assert.equal(count(box, FUSE), 0);
  assert.ok(gone > 0.8 && gone < 7, `the rocket was gone after ${gone} s`);
  const wet = new JouleBox({ W: 30, H: 30, heatRate: 2 });
  wet.fill(0, 10, 30, 30, WATER, C(20)); wet.fill(10, 20, 11, 28, STAR, C(450)); wet.begin();
  const m = wet.masses().solid[STAR];
  run(wet, 12);
  assert.equal(wet.masses().solid[STAR], m);
  run(wet, 400, () => { for (let i = 0; i < wet.N; i++) assert.ok(wet.out[i] || !(wet.cap[i] > 0) || (wet.T[i] > 200 && wet.T[i] < 3500 && wet.P[i] >= 0 && wet.P[i] < 60 * ATM), `${wet.T[i]} K, ${wet.P[i]} Pa`); });
  assert.ok(Math.abs(wet.energyCount().error) < 0.01, `${wet.energyCount().error} J`);
});

for (const seed of [1, 4, 16]) test(`A current splits water as Faraday says: two parts of hydrogen to one of oxygen, each in its own tube, with the bubbles of draw ${seed}`, () => {
  const it = start("electrolysis"), { box } = it, c = box.w >> 1, was = elements(box);
  let charge = 0, put = 0;
  box.seed = seed;
  for (let k = 0; k < 500; k++) { it.step(); charge += box.amps * box.dt * box.pace; put += box.volts * box.amps * box.dt * box.pace; }
  const gas = (kind, x0) => { let n = 0; for (let y = box.h - 56; y < box.h - 8; y++) for (let x = x0 - 4; x < x0 + 4; x++) { const i = box.at(x, y); if (!box.mat[i]) n += box.g[kind][i] / gases[kind].M; } return n; };
  const h = gas(H2, c - 13), o = gas(O2, c + 13);
  assert.ok(box.amps > 5 && box.amps < 200, `${box.amps} A`);
  near(h / o, 2, 0.01, "hydrogen to oxygen");
  near(h, (charge - box.charge) / (2 * FARADAY), 0.06, "mol of hydrogen");
  assert.ok(gas(O2, c - 13) < 1e-6 * o && gas(H2, c + 13) < 1e-6 * h, "nothing gets across");
  near(elements(box).H, was.H, 1e-6); near(elements(box).O, was.O, 1e-6);
  const { heat, error } = box.energyCount();
  near(heat + box.charge * CELL.even, put, 0.01, "J from the battery"); // what the last charge has paid for and not made yet
  assert.ok(Math.abs(error) < 1e-3, `${error} J`);
});

test("No current without two electrodes in the same water, or below the voltage that it takes", () => {
  const made = (volts, kinds, both = true) => {
    const box = new JouleBox({ W: 40, H: 30, heatRate: 30 });
    box.fill(0, 28, 40, 30, WALL); box.fill(0, 10, 1, 28, WALL); box.fill(39, 10, 40, 28, WALL); if (!both) box.fill(19, 5, 21, 28, WALL);
    box.fill(1, 14, both ? 39 : 19, 28, WATER, C(20)); if (!both) box.fill(21, 14, 39, 28, WATER, C(20));
    kinds.forEach((kind, n) => box.fill(8 + 22 * n, 16, 10 + 22 * n, 28, kind, C(20)));
    box.volts = volts; box.begin();
    return run(box, 80);
  };
  assert.ok(made(12, [CATHODE, ANODE]).amps > 1);
  assert.ok(made(12, [CATHODE, ANODE]).present[H2]);
  for (const box of [made(1.5, [CATHODE, ANODE]), made(12, [CATHODE, CATHODE]), made(12, [CATHODE]), made(12, [CATHODE, ANODE], false)]) { assert.ok(box.amps < 0.05, `${box.amps} A`); assert.ok(!box.present[H2]); assert.equal(box.charge, 0, "not for a moment"); assert.ok(Math.abs(box.count.heat) < 1e-9, `${box.count.heat} J`); }
});

test("A hole between two bodies of water lets the current through, and no more of it at first than later", () => {
  const box = new JouleBox({ W: 40, H: 30, heatRate: 1 });
  box.fill(0, 0, 40, 30, WALL); box.fill(1, 4, 39, 28, WATER, C(20)); box.fill(19, 4, 21, 28, WALL);
  box.fill(8, 16, 10, 28, CATHODE, C(20)); box.fill(30, 16, 32, 28, ANODE, C(20));
  box.volts = 12; box.begin(); run(box, 20);
  assert.equal(box.amps, 0);
  box.fill(19, 20, 21, 24, WATER, C(20)); box.step();
  const first = box.amps;
  run(box, 30);
  assert.ok(first > 1);
  near(first, box.amps, 0.05, "A through the hole");
});

test("Two cells side by side each make what their own current is worth", () => {
  const box = new JouleBox({ W: 80, H: 30, heatRate: 30 }), hydrogen = (x0, x1) => { let sum = 0; for (let y = 0; y < 30; y++) for (let x = x0; x < x1; x++) sum += box.g[H2][box.at(x, y)]; return sum; };
  box.fill(0, 0, 80, 30, WALL); box.fill(1, 4, 39, 28, WATER, C(20)); box.fill(41, 4, 79, 28, WATER, C(20)); box.fill(1, 1, 39, 4, 0, C(20)); box.fill(41, 1, 79, 4, 0, C(20));
  for (const [x, wide] of [[0, 12], [40, 22]]) { box.fill(x + 8, 16, x + 10, 28, CATHODE, C(20)); box.fill(x + 8 + wide, 16, x + 10 + wide, 28, ANODE, C(20)); }
  box.volts = 12; box.begin();
  run(box, 300);
  const waits = [0, 0];
  for (let i = 0; i < box.N; i++) waits[i % box.W < 41 ? 0 : 1] += box.due[i];
  const made = [hydrogen(0, 40), hydrogen(40, 80)];
  assert.ok(made[0] > 1.15 * made[1] && made[1] > 0, `${made} kg`); // the electrodes of the first are nearer to each other
  const all = made.map((kg, n) => 2 * FARADAY * kg / gases[H2].M + waits[n]);
  assert.ok(all[0] / all[1] > 1.2 && all[0] / all[1] < 2, `${all} C`);
  assert.ok(waits.every((q) => q >= 0 && q < 0.5 * all[1]), `${waits} C wait`);
  assert.ok(Math.abs(box.energyCount().error) < 1e-3);
});

test("An electrode with a single face in the water makes gas too", () => {
  const box = new JouleBox({ W: 40, H: 30, heatRate: 30 });
  box.fill(0, 28, 40, 30, WALL); box.fill(0, 10, 1, 28, WALL); box.fill(39, 10, 40, 28, WALL); box.fill(1, 14, 39, 28, WATER, C(20));
  box.fill(8, 20, 11, 22, GLASS, C(20)); box.fill(8, 21, 11, 23, GLASS, C(20)); box.fill(9, 21, 10, 22, CATHODE, C(20)); box.fill(9, 20, 10, 21, WATER, C(20)); box.fill(30, 16, 32, 28, ANODE, C(20));
  box.volts = 12; box.begin();
  let sum = 0;
  run(box, 300, () => { sum += box.amps * box.dt * box.pace; });
  assert.ok(box.present[H2] && sum > 100, `${sum} C`);
  assert.ok(box.charge < 0.3 * sum, `${box.charge} of ${sum} C still wait`);
});

test("The page reads the same current as the worker that works it out", () => {
  const from = start("electrolysis", {}), to = start("electrolysis", {});
  for (let k = 0; k < 10; k++) from.step();
  unpack(to, pack(from));
  assert.ok(from.box.amps > 1);
  assert.equal(to.box.amps, from.box.amps);
});

for (const [long, fine] of [[36, 1], [120, 1], [120, 2], [60, 4]]) test(`The resistance between two plates ${long} cm apart is that of the water between them from the first step on, with ${fine * fine} squares to a cm²`, () => {
  const box = new JouleBox({ W: (long + 8) * fine, H: 24 * fine, dx: 0.01 / fine, heatRate: 1 }), fill = (x0, y0, x1, y1, ...its) => box.fill(x0 * fine, y0 * fine, x1 * fine, y1 * fine, ...its);
  fill(0, 0, long + 8, 24, WALL); fill(2, 2, long + 6, 22, WATER, C(20)); fill(2, 2, 4, 22, CATHODE, C(20)); fill(long + 4, 2, long + 6, 22, ANODE, C(20));
  box.volts = 1.83 + 1; box.begin(); box.step();
  const right = CELL.sigma * 0.2 * 0.1 / (long / 100); // 20 cm high and 10 cm deep
  near(box.amps, right, 0.01, "A for a volt at once");
  run(box, 20);
  near(box.amps, right, 0.05, "A for a volt later, with the first bubbles");
});

test("An electrode out of the water changes nothing for a bubble under a shelf", () => {
  const left = [false, true].map((pole) => {
    const box = new JouleBox({ W: 40, H: 30 });
    box.fill(0, 0, 1, 30, WALL); box.fill(39, 0, 40, 30, WALL); box.fill(0, 29, 40, 30, WALL); box.fill(1, 10, 39, 29, WATER, C(20)); box.fill(12, 18, 26, 20, GLASS, C(20)); box.fill(19, 20, 20, 21, 0);
    if (pole) box.fill(5, 2, 7, 4, CATHODE, C(20));
    box.begin(); run(box, 8);
    let n = 0;
    for (let y = 20; y < 29; y++) for (let x = 1; x < 39; x++) if (!box.mat[box.at(x, y)]) n++;
    return n;
  });
  assert.equal(left[0], left[1]);
});

test("The gases from the cell burn back to water, with the heat that the battery put in them", () => {
  const box = new JouleBox({ W: 20, H: 20, open: false, heatRate: 1 }), M = gases[STEAM].M;
  near(energy(gases[H2], T_REF) * gases[H2].M + 0.5 * energy(gases[O2], T_REF) * gases[O2].M + 1.5 * 8.314 * T_REF, 2 * FARADAY * CELL.even, 0.002, "J for a mole");
  assert.ok(Math.abs(gases[H2].M + 0.5 * gases[O2].M - M) < 2e-5 && box.N);
});

test("The burner lights wood and a rocket, and what it brings is counted", () => {
  const box = new JouleBox({ W: 60, H: 60, heatRate: 10 });
  box.fill(0, 58, 60, 60, STONE); box.fill(20, 40, 22, 58, WOOD, C(20)); box.put(box.at(40, 57), ROCKET, C(20)); box.begin();
  for (let k = 0; k < 240; k++) { flameAlong(box, { x: 23, y: 50 }, { x: 23, y: 50 }, { shape: "circle", width: 4, height: 4 }, 3000 * box.dt, 3000 * box.pace * box.dt); if (k === 5) flameAlong(box, { x: 40.5, y: 57.5 }, { x: 40.5, y: 57.5 }, 2, 1, 1); box.step(); }
  assert.ok(box.present[WOODGAS], "the wood gives off gas");
  assert.equal(count(box, ROCKET), 0);
  const { hand, error } = box.energyCount();
  assert.ok(hand > 100 && Math.abs(error) < 1e-3, `${hand} J by hand, ${error} J off`);
});

test("A box with a cell in it goes into a file and back, and a file from before the chemistry still opens", async () => {
  const a = start("electrolysis");
  for (let k = 0; k < 150; k++) a.step();
  const { run: b } = await read(await write(a));
  for (let k = 0; k < 40; k++) { a.step(); b.step(); }
  for (const key of ["U", "m", "T", "phi", "mat"]) assert.deepEqual(b.box[key], a.box[key], key);
  assert.equal(b.box.charge, a.box.charge);
  const old = JSON.parse(await write(start("cooker")));
  old.vented = old.vented.slice(0, 7); delete old.counts.volts; old.pools = old.pools.map(([r, g, ...more]) => [r, [...g.slice(0, 7), g.at(-1)], ...more]);
  const { run: c } = await read(JSON.stringify(old));
  c.step();
  assert.equal(c.box.volts, 0);
  old.vented = old.vented.slice(0, 5);
  await assert.rejects(read(JSON.stringify(old)), /damaged/);
});

test("Electrodes that a hand draws come with a voltage, and one that was chosen stays", () => {
  const it = { box: new JouleBox({ W: 30, H: 30 }) }, at = { x: 10, y: 10 };
  act(it, { do: "stroke", ink: "cathode", a: at, b: at, shape: "circle", width: 2 });
  assert.equal(it.box.volts, 20);
  act(it, { do: "volts", to: 0 });
  act(it, { do: "stroke", ink: "anode", a: at, b: at, shape: "circle", width: 2 });
  assert.equal(it.box.volts, 0);
  assert.ok(matter[GLASS] && ATM);
});

test("The show of fireworks goes on for as long as it lasts, with every joule counted and no square too hot", () => {
  const it = start("fireworks"), { box } = it;
  let bursts = 0;
  for (let k = 0; k < 700; k++) {
    it.step();
    bursts += box.events.filter(({ type }) => type === "burst").length;
    if (k % 10 === 0) for (let i = 0; i < box.N; i++) assert.ok(box.out[i] || !(box.cap[i] > 0) || (box.T[i] > 200 && box.T[i] < 3500 && box.P[i] >= 0 && box.g.every((g) => g[i] >= 0)), `step ${k}: ${box.T[i]} K`);
  }
  assert.ok(bursts >= 10, `${bursts} bursts`);
  const { gas, solid } = stuff(box);
  near(solid.slice(POWDER, ROCKET + 1).reduce((a, b) => a + b) + gas[SMOKE] / BANG.gives[SMOKE], it.taps.reduce((n, tap) => n + tap.total - tap.left, 0) * 0.24 * 1700 * box.V, 2e-3, "kg of fireworks"); // a rocket that is put down takes the place of a little smoke
  assert.ok(Math.abs(box.energyCount().error) < 0.01, `${box.energyCount().error} J`);
});

for (const [open, heatRate, seed] of [[true, 30, 1], [false, 30, 6], [true, 2, 12]]) test(`Every material over every other with fire and a current, in ${open ? "an open" : "a closed"} box at ${heatRate}×`, () => {
  const box = new JouleBox({ W: 48, H: 32, open, heatRate, seed }), it = { box }, at = () => ({ x: box.random() * 48, y: box.random() * 32 });
  box.volts = 40; box.begin();
  for (let k = 0; k < 600; k++) {
    if (k % 6 === 0 && k < 450) { const a = at(); act(it, { do: "stroke", ink: INKS[(box.random() * INKS.length) | 0][0], a, b: box.random() < 0.5 ? a : at(), shape: box.random() < 0.5 ? "circle" : "rectangle", width: 1 + box.random() * 7, height: 1 + box.random() * 5 }); }
    if (k % 50 < 12) { const a = at(); flameAlong(box, a, a, 5, 30000 * box.dt, 30000 * box.dt * box.pace); }
    box.step();
    if (k % 5 === 0) for (let i = 0; i < box.N; i++) {
      if (box.out[i] || matter[box.mat[i]]?.inert) continue;
      assert.ok(box.T[i] > 0 && box.T[i] < 9000 && box.P[i] >= 0 && box.m[i] >= 0 && box.fog[i] >= 0 && Number.isFinite(box.U[i]) && box.g.every((g) => g[i] >= 0), `step ${k}, square ${i}: ${box.T[i]} K, ${box.P[i]} Pa, ${box.m[i]} kg`);
    }
  }
  assert.ok(Math.abs(box.energyCount().error) < 0.01, `${box.energyCount().error} J`);
});
