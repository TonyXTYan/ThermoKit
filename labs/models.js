import { cranked } from "../js/gamma.js";
import { LiveEngine } from "../js/live-engine.js";
import { statistics } from "./statistics.js";
import { choice, define, range } from "./kit/define.js";
import { state, process, paths, carnot, defaultInteractions } from "../js/thermo.js";
import { hottest, gasFloor, firstFloor, firstSize, hotFloor, coldLimits } from "./temperature.js";
import { ByHand } from "./by-hand.js";
import { energyCard } from "./energy-card.js";
import { energyChart } from "./energy-chart.js";
import { engineCycle } from "../js/engine.js";
import { contact } from "../js/contact.js";
import { contactStage } from "./contact.js";
import { contactChart } from "./contact-plot.js";
import { systems } from "./systems.js";
import { withEnergies } from "./energy-ui.js";
import { isSolid, sideView } from "./spatial.js";
import { crankTimeline } from "./machine.js";
import { chamber, carnotCapacity } from "./chamber.js";
import { chart } from "./chart.js";

const dim = choice("Dimensions", [["3", "3D"], ["2", "2D"]], "3");
const model = choice("Equation of state", [
  ["ideal", "Ideal gas"], ["vdw", "van der Waals"], ["virial", "Virial expansion (through B₃)"],
], "ideal");
const colour = choice("Particle colour", [
  ["thermal", "Temperature scale"], ["blackbody", "Blackbody (brightened)"],
], "thermal", { look: true });
const interacting = p => p.model !== "ideal";
const gasSettings = {
  dim, model,
  a: range("Attraction a", [0, 1200, 10], defaultInteractions.a, { unit: "J·L/mol²", when: interacting }),
  b: range("Excluded volume b", [0, 1.2, 0.01], defaultInteractions.b, { unit: "L/mol", when: interacting }),
};
const amount = range("Amount of gas", [0.5, 2, 0.05], 1, { unit: "mol" });
const initial = floor => range("Initial temperature", [10, hottest, 5], 300,
  { unit: "K", limits: p => [floor(p), hottest] });
const scale = (label, min, max, value, more) => range(label, [min, max, 0.05], value, { unit: "×", ...more });
const byHand = p => p.route === "hand", looping = p => byHand(p) && p.goal === "loop";
const pictures = { stage: chamber, chart };
const clock = (end) => ({ end, pace: (_, sim) => sim.pace ?? 1 / 3, step: 1, unit: "leg" });

// Position counts legs of a path. It has no physical time scale.
function simulation(model) {
  return {
    t: 0,
    seek(t) { this.t = t; },
    advance(by) { this.t += by; },
    frame() {
      const { path } = model;
      const leg = Math.min(path.kinds.length - 1, Math.floor(this.t));
      return { ...model, t: this.t, leg, kind: path.kinds[leg], gas: path.at(this.t) };
    },
  };
}

export const gas = define({
  name: "ideal-gas", title: "Gas laws", tab: "Gas laws",
  line: "Drag the piston. How does the pressure change?",
  pictures, clock: clock(1),
  params: {
    ...gasSettings,
    kind: choice("Process", [
      ["isothermal", "Isothermal"], ["isobaric", "Isobaric"], ["isochoric", "Isochoric"], ["adiabatic", "Adiabatic"],
    ], "isothermal"),
    volume: range("Volume", [8, 36, 0.1], 24, { unit: "L", when: p => p.kind !== "isochoric" }),
    finalT: range("Final temperature", [10, hottest, 5], 450, {
      unit: "K", when: p => p.kind === "isochoric", limits: p => [gasFloor(p, true), hottest],
    }),
    startT: initial(gasFloor), amount, colour,
  },
  simulate(params) {
    const { dim, model, kind, startT, amount, volume, finalT } = params;
    const a = state(amount, startT, 16, Number(dim), model, params);
    const fixed = kind === "isochoric";
    const x0 = fixed ? a.T : a.V;
    const x1 = fixed ? finalT : volume;
    const locus = x => process(a, kind, x);
    const at = t => locus(x0 + t * (x1 - x0));
    const path = { kinds: [kind], states: [at(0), at(1)], at };
    return simulation({ path, locus, limits: fixed ? [gasFloor(params, true), hottest] : [8, 36], capacity: 36 });
  },
});

export const temperature = define({
  name: "temperature", title: "What is temperature?", tab: "Temperature", system: true, fluid: "Helium and argon",
  line: "Which way will heat flow? Connect the two sealed gases. The colder gas gains more entropy per joule than the hotter gas loses.",
  clock: {end:1, pace:()=>1/6, step:.1, unit:"fraction"},
  pictures: {stage:contactStage, chart:contactChart}, plots:["slope","equilibrium","atoms"],
  params: {
    dim,
    ta: range("Helium · initial temperature", [150,900,5], 600, {unit:"K"}),
    tb: range("Argon · initial temperature", [150,900,5], 300, {unit:"K"}),
    na: range("Helium", [.5,4,.1], 1, {unit:"mol"}),
    nb: range("Argon", [.5,4,.1], 2, {unit:"mol"}),
  },
  simulate(params) {
    const at = f => contact(params,f);
    return simulation({path:{params, kinds:["contact"], states:[at(0),at(1)], at}});
  },
});

export const first = define({
  name: "first-law", title: "First law of thermodynamics", tab: "First law",
  line: "Heat that goes in stays in the gas or leaves as work. Which path makes the gas do more work?",
  pictures: { stage: chamber, chart, energy: energyChart, card: energyCard }, clock: clock(2), box: "0 0 510 350", buttons: true,
  params: {
    route: choice("Path", [["heat", "Pressure first"], ["expand", "Volume first"], ["hand", "By hand"]], "heat"),
    goal: choice("Goal", [["meet", "Same end"], ["loop", "Back to start"]], "meet", { when: byHand }),
    heating: choice("Piston while you heat", [["locked", "Locked"], ["free", "Free"]], "locked", { look: true, when: byHand }),
    load: choice("Changing the load", [["once", "All at once"], ["grains", "Grain by grain"]], "once", { look: true, when: p => byHand(p) && p.heating === "free" }),
    walls: choice("Walls", [["tight", "Insulated"], ["leaky", "Leaky"]], "tight", { when: byHand }),
    leak: range("Leak to the room", [1, 20, 0.5], 4, { unit: "W/K", when: p => byHand(p) && p.walls === "leaky" }),
    pressure: scale("Pressure ratio", 0.25, 4, 2, { when: p => !looping(p) }),
    expansion: scale("Volume ratio", 0.5, 2.5, 2, { when: p => !looping(p) }),
    startT: initial(firstFloor),
    ...gasSettings, colour,
  },
  simulate(params) {
    const { dim, model, route, startT, pressure, expansion, walls, leak } = params;
    const start = state(1, startT, firstSize, Number(dim), model, params);
    const loop = looping(params), both = loop ? [] : paths(start, pressure, expansion), capacity = 32;
    if (route !== "hand") {
      const i = route === "heat" ? 0 : 1;
      return simulation({ path: both[i], other: both[1 - i], both, capacity });
    }
    const hand = new ByHand(start, loop ? start : both[0].states[2], { loop, leaky: walls === "leaky", conductance: leak });
    return {
      hand,
      // What was done so far stays as it is when only the next moves leak.
      set({ walls }, changed) { if (changed.some(key => key !== "walls")) return false; hand.leaky = walls === "leaky"; return true; },
      get pace() { return hand.pace; },
      get t() { return hand.t; },
      get end() { return hand.end; },
      seek(t) { hand.seek(t); },
      advance(by) { hand.advance(by); },
      frame() {
        const { path, t } = hand, leg = Math.max(0, Math.min(path.kinds.length - 1, Math.floor(t)));
        return { path, other: both[0] ?? null, both, hand, capacity, t, leg, kind: path.kinds[leg] ?? "none", gas: hand.gas };
      },
    };
  },
});

export const engine = define({
  name: "carnot", title: "Carnot engine", tab: "Carnot",
  line: "Follow the cycle, then reverse it to pump heat from cold to hot.",
  pictures: { ...pictures, chart: withEnergies("carnot",chart) }, clock: clock(4),
  params: {
    ...gasSettings,
    mode: choice("Machine", [["engine", "Heat engine"], ["fridge", "Refrigerator"], ["pump", "Heat pump"]], "engine"),
    hot: range("Hot reservoir", [15, hottest, 5], 500, { unit: "K", limits: p => [hotFloor(p), hottest] }),
    cold: range("Cold reservoir", [10, hottest - 5, 5], 300, { unit: "K", limits: coldLimits }),
    ratio: scale("Hot isotherm ratio", 1.2, 3, 2),
    colour,
  },
  simulate(params) {
    const { dim, model, hot, cold, ratio, mode } = params;
    const initialSize = 10;
    const path = carnot(1, hot, cold, ratio, initialSize, mode !== "engine", Number(dim), model, params);
    // Size the ruler for the whole ratio slider. The ideal adiabat gives
    // the largest stroke because excluded volume reduces the expansion.
    const maximum = initialSize * engine.params.ratio.max * (hot / cold) ** (Number(dim) / 2);
    return simulation({ path, capacity: carnotCapacity(maximum) });
  },
});

export const machine = define({
  name: "engines", title: "Piston engines", tab: "Otto & Diesel",
  line: "Compare Otto and Diesel cycles with ideal air. Change the flywheel inertia and watch the shaft speed.",
  pictures: { stage: sideView({ name: "engines", title: "Piston engines", phases: ["Compress","Heat","Expand","Cool"] }), chart: withEnergies("engines",chart) }, clock: clock(4),
  params: {
    cycle: choice("Cycle", [["otto", "Otto"], ["diesel", "Diesel"]], "otto"),
    compression: range("Compression ratio", [6, 20, 0.1], 10, { unit: "×" }),
    heat: range("Heat input per cycle", [300, 900, 5], 750, { unit: "J" }),
    inertia: range("Flywheel inertia", [0.04, 0.20, 0.01], 0.08, { unit: "kg·m²" }),
  },
  simulate(params) {
    const path = engineCycle(params);
    const other = engineCycle({ ...params, cycle: params.cycle === "otto" ? "diesel" : "otto" });
    return simulation({ path, other, capacity: path.states[0].V, crankTime: crankTimeline(path) });
  },
});

const processLabs = systems.map(spec => define({
  ...spec, system: true, pictures: { ...(isSolid(spec.name) ? { stage: sideView(spec) } : {}), ...spec.pictures, chart: withEnergies(spec.name,spec.pictures.chart) }, clock: clock(4),
  simulate(params) {
    if (params.physics==="real" && cranked(params.drive)) return new LiveEngine(params,spec.calculate);
    const going = spec.run?.(params);
    if (going) return going;
    const path = spec.calculate(params);
    return simulation({ path, crankTime: path.drive === "wheel" || cranked(path.drive) ? crankTimeline(path) : null });
  },
}));

export const labs = [gas, temperature, first, engine, machine, ...processLabs, ...statistics];
