// What each setting and reading of the First law lab means, for whoever points at it.
const settings = {
  route: p => "<b>Pressure first</b> locks the piston while the heat changes the pressure, then lets it move. <b>Volume first</b> does it the other way round. Both end in the same state, so ΔU is the same, but Q and W are not. <b>By hand</b> gives you the piston and the heat, to make a path of your own.",
  goal: () => "<b>Same end</b>: reach the final state of the two ready-made paths, and compare ΔU. <b>Back to start</b>: go round and come back. Then ΔU is zero, so the net heat is the net work, and you have made an engine or a heat pump.",
  load: () => "What rests on the free piston. <b>All at once</b>: the gas pushes against the new load all the way, and is not in equilibrium until the piston stops. <b>Grain by grain</b>: the load always matches the pressure of the gas, which gives the most work.",
  walls: () => "<b>Insulated</b>: heat passes only when you add or remove it. <b>Leaky</b>: heat passes to and from a room that stays at the first temperature. A clock runs, so a quick stroke and a slow one end differently.",
  leak: p => `How much heat passes through the walls each second for each kelvin of difference. At ${p.leak} W/K a difference falls by about two thirds in ${(Number(p.dim) / 2 * 8.314 / p.leak).toFixed(1)} s.`,
  heating: () => "<b>Locked</b>: the gas cannot do work, so all the heat stays in it. <b>Free</b>: the piston moves at constant pressure, and part of the heat leaves as work. A free piston carries weights, which you can change.",
  pressure: () => "The final pressure divided by the first. Below 1 the gas has to give heat away.",
  expansion: p => `The final ${p.dim === "2" ? "area" : "volume"} divided by the first. Below 1 the gas is compressed, so work is done on it and W is negative.`,
  startT: p => `How hot the gas is at the start. Q, W and ΔU all grow with it${p.model === "ideal" ? ", in the same proportion for an ideal gas" : ""}.`,
  model: () => "<b>Ideal</b>: the particles do not notice each other, so U depends on T alone. <b>van der Waals</b> and <b>Virial</b> add their size and attraction. Then U also depends on how far apart they are, and ΔU = Q − W still holds.",
  a: () => "How strongly the particles attract each other. Pulling them apart takes energy, so a gas that expands at a fixed temperature gains some U.",
  b: () => "The room that one mole of particles keeps for itself. It raises the pressure, and so the work.",
  colour: () => "<b>Temperature</b> gives every temperature a colour of its own. <b>Glow</b> is the colour of something that glows at that temperature, brightened so that you can see it.",
  labels: () => "What is drawn around the cylinder. <b>Names</b> writes Q, W and ΔU with their numbers. <b>Other path</b> shows its final amounts as dashed outlines. <b>Gauges</b> are the temperature, the pressure and the volume.",
};
const readings = {
  U: p => p.model === "ideal" ? `The energy of the moving particles: ${p.dim === "2" ? "nRT" : "3nRT/2"}. Only changes of it enter the first law.` : "The energy of the moving particles together with that of their attraction. Only changes of it enter the first law.",
  Q: () => "All the heat since the start of the path. Positive goes into the gas, negative out of it. It is the band under the cylinder.",
  W: () => "All the work that the gas has done since the start, ∫ P dV: the area under the path on the P–V plot. Negative means that the piston did work on the gas.",
  dU: () => "What is left of the heat after the work: Q − W. It depends only on where the gas is now, not on how it came there.",
  state: () => "The equation that ties pressure, size and temperature together at this moment. It gives the work of each step, and the first law gives the heat.",
};
export function explainFirst(key, p) {
  const [kind, name] = key.split(":");
  return (kind === "reading" ? readings[name] : settings[key])?.(p) ?? "";
}
// Short names for buttons. The long ones stay as their titles.
export const shortNames = {
  model: { ideal: "Ideal", vdw: "van der Waals", virial: "Virial" },
  colour: { thermal: "Temperature", blackbody: "Glow" },
};
