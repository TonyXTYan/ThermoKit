// The cycle is drawn slowly enough to follow. Advance in proportion to
// shaft speed during motion, then hold dead centre to show heat transfer.
export function crankTimeline(path) {
  const samples = 80, seconds = [0];
  let a = path.states[0];
  for (let i = 1; i <= 4 * samples; i++) {
    const b = path.at(i / samples);
    // Integrate dt = dθ/ω by the trapezium rule, slowed by a factor of 216.
    // Each idealised instantaneous heat transfer gets one display second.
    const dt = a.angle === b.angle ? 1 / samples
      : 216 * (b.angle - a.angle) * 60 / (4 * Math.PI) * (1 / a.rpm + 1 / b.rpm);
    seconds.push(seconds[i - 1] + dt);
    a = b;
  }
  // With `round` it runs on into the next turns, so that fast playback
  // neither stops at the end of each one nor loses the time left over.
  return function advance(t, elapsed, round = false) {
    const pos = t * samples, i = Math.floor(pos), turn = seconds.at(-1);
    if (i >= seconds.length - 1 && !round) return 4;
    const begun = i >= seconds.length - 1 ? 0 : seconds[i] + (pos - i) * (seconds[i + 1] - seconds[i]);
    let target = begun + elapsed, j = i;
    if (target >= turn || i >= seconds.length - 1) {
      if (!round) return 4;
      target %= turn;
      j = 0;
    }
    while (seconds[j + 1] <= target) j++;
    return (j + (target - seconds[j]) / (seconds[j + 1] - seconds[j])) / samples;
  };
}

export const cycleName = path => path.cycle === "otto" ? "Otto" : "Diesel";
const percent = path => (100 * path.efficiency).toFixed(1) + "%";
const joules = value => value.toFixed(1).replace("-", "−") + " J";

export function machineMath({ path, gas }, wheel) {
  const readings = [
    ["P", "Pressure", gas.P.toFixed(2), "kPa"],
    ["V", "Volume", (1000 * gas.V).toFixed(1), "mL"],
    ["T", "Temperature", gas.T.toFixed(1), "K"],
    ["K", "Wheel energy", gas.kinetic.toFixed(1), "J"],
    ["Wₗ", "To load", gas.loadWork.toFixed(1), "J"],
  ];
  const omega = gas.rpm * Math.PI / 30;
  return wheel ? {
    readings, equation: "<var>K</var> = ½ <var>Iω²</var>",
    substitution: `<span>½ × ${path.inertia.toFixed(2)} × (${omega.toFixed(1)} rad/s)²</span> <strong>≈ ${joules(gas.kinetic)}</strong>`,
  } : {
    readings, equation: "<var>η</var> = <var>Wₙₑₜ</var> / <var>Qᵢₙ</var>",
    substitution: `<span>${joules(path.W)} / ${path.heat} J</span> <strong>≈ ${percent(path)}</strong>`,
  };
}

export function machineSummary({ path, other }) {
  const cycles = path.cycle === "otto" ? [path, other] : [other, path];
  return `<h2>Same compression and heat input</h2>
    <table><thead><tr><th>Cycle</th><th>Heat out</th><th>Work</th><th>Efficiency</th></tr></thead>
    <tbody>${cycles.map(p => `<tr class="${p === path ? "active" : ""}"><td>${cycleName(p)}</td>
      <td>${joules(p.heat - p.W)}</td><td>${joules(p.W)}</td><td>${percent(p)}</td></tr>`).join("")}</tbody></table>
    <p>${path.cycle === "otto" ? "Otto adds heat at constant volume." : "Diesel adds heat at constant pressure as the piston moves."}
    Both reject heat at constant volume.</p>
    <h2>Flywheel and load</h2>
    <p>The shaft runs from ${Math.round(path.minRpm)} to ${Math.round(path.maxRpm)} rpm against a constant ${path.torque.toFixed(1)} N·m load. The flywheel gives back energy during compression and stores it again during expansion.</p>`;
}

export const machineGuide = `<h3>A piston, a crank and a flywheel</h3>
  <p>The crank turns from 0° at bottom dead centre to 180° at the top and back to 360°. The connecting rod is 3.5 crank radii long. The cylinder contains a fixed charge of ideal air, initially at 100 kPa and 300 K in 500 mL. The shading changes from blue to orange as the air warms.</p>
  <p>Compression takes work. The flywheel keeps the crank turning while the gas resists it. During expansion the gas drives the shaft. A wheel with greater rotational inertia smooths out the speed variation for the same work.</p>
  <p>Tap a phase to study its midpoint. The timeline shows one closed cycle. Playback slows the motion and holds the crank angle to show instantaneous heat transfers at fixed volume. The rpm reading gives the modelled shaft speed.</p>
  <h3>Four processes</h3>
  <p>1. Compress the air without heat transfer. The compression ratio r equals the largest volume divided by the smallest.</p>
  <p>2. Add heat at constant volume for Otto, or constant pressure for Diesel. For the same heat input the temperature rises more in Otto because the piston does no work during heating.</p>
  <p>3. Expand without heat transfer. On both adiabats PV<sup>γ</sup> is constant. The model uses γ = 1.4 and U = 5nRT/2 for diatomic air with fixed heat capacities.</p>
  <p>4. Reject heat at constant volume to recover the initial state. The P–V loop encloses the net work. On this diagram 1000 kPa·mL equals 1 J. The T–S loop encloses the same net heat for these internally reversible paths. Efficiency η = Wₙₑₜ / Qᵢₙ.</p>
  <h3>Track the energy</h3>
  <p>Wheel energy K = ½Iω², where I is in kg·m² and ω is the shaft speed in rad/s (rpm × π/30). The wheel starts at 1800 rpm. Its change in energy is the work by the gas minus work against the atmosphere and the load.</p>
  <p>Atmospheric work is 100 kPa × (V − V₁) with V in litres. A constant load torque Wₙₑₜ/(2π) takes the entire net work over one revolution. Wheel energy therefore returns to its starting value.</p>
  <p>This air-standard model replaces combustion and gas exchange with heat transfers. It omits friction, piston inertia, intake and exhaust strokes. The efficiencies describe the ideal cycles at matched settings. Actual engines can operate at different compression ratios.</p>`;
