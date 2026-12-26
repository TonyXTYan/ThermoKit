import { choice, define, range } from "./kit/define.js";
import { state, process, paths, carnot } from "../js/thermo.js";
import { chamber } from "./chamber.js";
import { chart } from "./chart.js";

const amount = range("Amount of gas", [0.5, 2, 0.05], 1, { unit: "mol" });
const startT = range("Initial temperature", [200, 500, 5], 300, { unit: "K" });
const scale = (label, min, max, value) => range(label, [min, max, 0.05], value, { unit: "×" });
const pictures = { stage: chamber, chart };
const clock = (end) => ({ end, pace: () => 1 / 3, step: 1, unit: "leg" });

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
  name: "ideal-gas", title: "Ideal gas law", tab: "Ideal gas",
  line: "Drag the piston or adjust a setting to see how pressure, volume and temperature are linked.",
  pictures, clock: clock(1),
  params: {
    kind: choice("Process", [
      ["isothermal", "Isothermal"], ["isobaric", "Isobaric"], ["isochoric", "Isochoric"], ["adiabatic", "Adiabatic"],
    ], "isothermal"),
    volume: range("Volume", [8, 36, 0.1], 24, { unit: "L", when: p => p.kind !== "isochoric" }),
    finalT: range("Temperature", [150, 900, 5], 450, { unit: "K", when: p => p.kind === "isochoric" }),
    startT, amount,
  },
  simulate({ kind, startT, amount, volume, finalT }) {
    const a = state(amount, startT, 16);
    const fixed = kind === "isochoric";
    const x0 = fixed ? a.T : a.V;
    const x1 = fixed ? finalT : volume;
    const locus = x => process(a, kind, x);
    const at = t => locus(x0 + t * (x1 - x0));
    const path = { kinds: [kind], states: [at(0), at(1)], at };
    return simulation({ path, locus, limits: fixed ? [150, 900] : [8, 36], capacity: 36 });
  },
});

export const first = define({
  name: "first-law", title: "First law of thermodynamics", tab: "First law",
  line: "Take two routes between the same states. Which one makes the gas do more work?",
  pictures, clock: clock(2),
  params: {
    route: choice("Path", [["heat", "Raise pressure first"], ["expand", "Expand first"]], "heat"),
    pressure: scale("Pressure ratio", 1.2, 2.5, 2),
    expansion: scale("Volume ratio", 1.2, 2.5, 2),
    startT,
  },
  simulate({ route, startT, pressure, expansion }) {
    const both = paths(state(1, startT, 12), pressure, expansion);
    const i = route === "heat" ? 0 : 1;
    return simulation({ path: both[i], other: both[1 - i], capacity: 32 });
  },
});

export const engine = define({
  name: "carnot", title: "Carnot engine", tab: "Carnot engine",
  line: "Follow a reversible cycle through two reservoirs, then run it backwards to move heat uphill.",
  pictures, clock: clock(4),
  params: {
    mode: choice("Machine", [["engine", "Heat engine"], ["fridge", "Refrigerator"], ["pump", "Heat pump"]], "engine"),
    hot: range("Hot reservoir", [400, 700, 5], 500, { unit: "K" }),
    cold: range("Cold reservoir", [200, 350, 5], 300, { unit: "K" }),
    ratio: scale("Isothermal ratio", 1.2, 3, 2),
  },
  simulate({ hot, cold, ratio, mode }) {
    const path = carnot(1, hot, cold, ratio, 10, mode !== "engine");
    return simulation({ path, capacity: Math.max(...path.states.map(s => s.V)) });
  },
});

export const labs = [gas, first, engine];
