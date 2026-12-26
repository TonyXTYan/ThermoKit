import { define, range, choice } from "./kit/define.js";
import { label, stroke, hot, cold, ink, soft, round, samples } from "./space.js";
import { axes } from "./stat-axes.js";
import { isingCritical, spontaneous, squareIsing } from "../js/ising.js";

const end = 600;
const fmt = x => x.toFixed(3).replace("-", "−");
const percent = x => (100*x).toFixed(1) + "%";
const signed = x => (x > 0 ? "+" : "") + fmt(x);

function simulate(params, { random }) {
  const model = squareIsing(params, random), history = [model.initial];
  let sum = 0, abs = 0;
  return {
    t: 0,
    advance(by) {
      this.t += by;
      const count = Math.floor(this.t + 1e-9);
      while (history.length <= count) {
        const step = model.sweep();
        sum += step.m;
        abs += Math.abs(step.m);
        history.push({ ...step, mean: sum / history.length, order: abs / history.length });
      }
    },
    frame() {
      return { ...params, ...history.at(-1), history: history.slice(), spins: model.snapshot() };
    },
  };
}

// Each tile and its arrow share a sign. Four paths suffice even for a
// thousand sites, and the arrowheads keep the signs legible without colour.
function stage({ size, spins, m, up }) {
  const w = 288 / size, cells = ["", ""], arrows = ["", ""];
  for (let i = 0; i < spins.length; i++) {
    const s = spins[i], k = s === 1 ? 0 : 1;
    const x = 14 + (i % size + .5) * w, y = 12 + (Math.floor(i / size) + .5) * w;
    const r = w * .32 * s;
    cells[k] += "M" + (x - w/2) + " " + (y - w/2) + "h" + w + "v" + w + "h-" + w + "Z";
    arrows[k] += `M${x} ${round(y+r)}V${round(y-r)}m${round(-.62*r)} ${round(.67*r)}L${x} ${round(y-r)}l${round(.62*r)} ${round(.67*r)}`;
  }
  const lattice = [hot, cold].map((colour,k) => cells[k] ?
    stroke(cells[k], "none", 0, colour, 'fill-opacity=".32"')
    + stroke(arrows[k], colour, round(w * .13), "none", 'stroke-linecap="round" stroke-linejoin="round"') : "").join("");
  const extent = round(134 * m);
  const colour = m > 0 ? hot : m < 0 ? cold : ink;
  return '<g class="ising-lattice">' + lattice + stroke("M14 12h288v288H14Z", soft, 1) + "</g>"
    + stroke("M340 22V290", "var(--trough)", 20)
    + stroke("M340 156v" + (-extent), colour, 20)
    + stroke("M324 156h32M329 22h22M329 290h22", soft, 1.6)
    + stroke("M326 " + round(156-extent) + "h28", ink, 3)
    + label(428, 38, "↑ Up", hot, 21) + label(428, 68, up, ink, 26)
    + label(428, 143, "Net spin / site", soft, 19) + label(428, 178, signed(m), colour, 30)
    + label(428, 261, "↓ Down", cold, 21) + label(428, 291, spins.length-up, ink, 26);
}

function orderPlot({ temp, m, order }) {
  const { grid, curve, dot, x } = axes({ x: [.5, 4], y: [0, 1], xticks: [.5,1,1.5,2,2.5,3,3.5,4],
    xlabel: "Temperature  kBT/J", ylabel: "Order  |m|", title: "Zero-field limit",
    value: "Tc = 2.269 J/kB" });
  // Approach the critical point with a shrinking spacing. The slope
  // diverges there, although the order parameter itself is continuous.
  const bulk = samples(140, u => {
    const t = isingCritical - (isingCritical - .5) * (1-u) ** 5;
    return [t, spontaneous(t)];
  });
  bulk.push([4, 0]);
  return grid + stroke("M" + x(isingCritical) + " 40V258", soft, 1.8, "none", 'stroke-dasharray="5 5"')
    + curve(bulk, hot) + (order == null ? "" : dot(temp, order, cold, 8)) + dot(temp, Math.abs(m), ink, 5);
}

function chart(f, key) {
  if (key === "order") return orderPlot(f);
  const { history, m, energy } = f;
  const energyView = key === "energytrace", now = energyView ? energy : m;
  const { grid, curve, dot } = axes({ x: [0, end], y: energyView ? [-2.5, 2.5] : [-1, 1],
    xticks: [0,100,200,300,400,500,600], yticks: energyView ? [-2,-1,0,1,2] : [-1,-.5,0,.5,1],
    xlabel: "Monte Carlo sweeps", ylabel: energyView ? "E / (N J)" : "Magnetisation  m",
    title: energyView ? "Energy per spin" : "Magnetisation", value: signed(now) + (energyView ? " J" : "") });
  return grid + curve([[0,0], [end,0]], soft, 1.3)
    + curve(history.map((s,i) => [i, energyView ? s.energy : s.m]), hot, 2)
    + (energyView ? "" : curve(history.slice(1).map((s,i) => [i+1,s.mean]), cold, 2.5))
    + dot(history.length-1, now, hot);
}

function info({ m, size, up, temp, field, energy, accepted, order, history }, key) {
  const n = size ** 2, down = n - up;
  return {
    variables: [["N","Spins",String(n)],["T","Bath",temp.toFixed(2)+" J/kB"],["h","Field",field.toFixed(2)+" J"],["m","Net spin",signed(m)]],
    rows: [["Energy per spin",fmt(energy)+" J"],["Mean |m|",order == null ? "—" : fmt(order)],
      ["Flips in last sweep",accepted == null ? "—" : percent(accepted)],["Bulk |m| at zero field",fmt(spontaneous(temp))]],
    substitution: `m = (${up} − ${down}) / ${n} ≈ ${signed(m)}`,
    caption: size+" × "+size+" lattice · periodic edges",
    legend: key === "order" ? [["Bulk",hot],["Mean |m|",cold],["Now",ink]]
      : key === "energytrace" ? [["Energy per spin",hot]] : [["Now",hot],["Mean m",cold]],
    note: (field ? "The field favours " + (field > 0 ? "up" : "down") + " spins. The bulk reference assumes zero field."
      : "Below 2.269 J/kB the infinite lattice can order spontaneously. Small lattices can reverse their magnetisation.")
      + " Means include every completed sweep, even during relaxation.",
    description: `Square Ising lattice after ${history.length-1} sweeps. ${up} spins up, ${down} down. Magnetisation ${signed(m)}.`,
  };
}

export const ising = define({
  name: "ising", tab: "Ising", title: "Ising magnet", stats: true,
  line: "Neighbours prefer to align. Raise the temperature and watch thermal fluctuations break up the domains.",
  params: {
    temp: range("Temperature", [.5, 4, .01], 2.2, { unit: "J/kB" }),
    field: range("Magnetic field energy", [-.5, .5, .01], 0, { unit: "J" }),
    size: choice("Sites per side", [8,16,24,32].map(n => [n,String(n)]), 24, { whole: true }),
    start: choice("Initial spins", [["random","Random"],["up","All up"],["down","All down"]], "random"),
  },
  clock: { end, step: 1, pace: () => 16, unit: "sweeps" }, simulate,
  plots: ["trace", "order", "energytrace"], plotLabels: ["History","Order","Energy"],
  stageLabel: "Spins", pictures: { stage, chart }, info,
  resultTitle: "Spin statistics",
  presets: [["Cold",{temp:1.5,field:0}],["Near critical",{temp:2.27,field:0}],["Hot",{temp:3.5,field:0}]],
  tryIt: "Start with all spins up. Compare a cold run with a hot one in Order. At which temperature does the lattice forget its initial direction?",
  tex: String.raw`E=-J\!\sum_{\langle i,j\rangle}s_i s_j-h\sum_i s_i`,
  formula: "Energy equals −J times the sum of neighbouring spin products minus h times the sum of spins.",
  guide: `<h2>From local flips to collective order</h2>
    <p>Each arrow is a spin s = ±1 on a periodic square lattice. Each neighbouring pair contributes −J for agreement or +J for disagreement. J is the positive coupling energy, used as the unit here. The field energy h favours up spins when positive.</p>
    <p>The heat bath sets T in units of J/kB. One Monte Carlo sweep attempts N random single-spin flips, with replacement. A flip costing ΔE is accepted with probability min(1, exp(−ΔE/kBT)). This samples the canonical ensemble. Sweeps measure computation, with no conversion to physical seconds.</p>
    <h2>Three measurements</h2>
    <p>History shows signed magnetisation m = Σsᵢ/N and its running mean. Order compares |m| and its running mean with the exact spontaneous magnetisation of one phase of an infinite square lattice at vanishing field. The dashed line marks kBTc/J = 2/ln(1 + √2). The bulk reference is [1 − sinh⁻⁴(2J/kBT)]¹⁄⁸ below this point and zero above. Energy counts each bond once.</p>
    <p>Changing a physical setting prepares a new run. A finite lattice has a smooth crossover. Its exact zero-field equilibrium mean m vanishes by symmetry. It may take many sweeps to reverse or equilibrate, especially near criticality.</p>
    <p>References include L. Onsager, Physical Review 65, 117 (1944), C. N. Yang, Physical Review 85, 808 (1952), and N. Metropolis et al., Journal of Chemical Physics 21, 1087 (1953).</p>`,
});
