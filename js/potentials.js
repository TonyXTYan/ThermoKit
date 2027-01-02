// Internal energy, enthalpy, Helmholtz and Gibbs energy of the air, per kilogram.
// kJ/kg, kPa, m³/kg. Ideal air with fixed heat capacities. Its energy is zero at 0 K and
// its entropy is zero at 300 K and 100 kPa. F and G depend on that choice.
const R = .287, cv = 2.5*R, cp = cv+R;

// Air at two temperatures is two bodies of air at one pressure. Each has its own T s, and
// the energies and entropies add. `path` gives the walls where the air has their temperature.
export function potentials(gas, path = {}) {
  const spaces = gas.vHot===undefined ? [[gas.v,gas.T]] : [[gas.vHot,gas.hotT ?? path.hot],[gas.vCold,gas.coldT ?? path.cold]];
  let mass = 0, s = 0, u = 0, h = 0, ts = 0;
  for (const [v,T] of spaces) {
    const m = gas.P*v/(R*T), each = cp*Math.log(T/300)-R*Math.log(gas.P/100);
    mass += m; s += m*each; u += m*cv*T; h += m*cp*T; ts += m*T*each;
  }
  return { s:s/mass, u:u/mass, h:h/mass, f:(u-ts)/mass, g:(h-ts)/mass, ts:ts/mass, pv:(h-u)/mass };
}

// The cycle of the textbook: all of the air at one temperature, two isotherms and two
// steps at constant volume. `regeneration` in percent is the share of the heat of those
// steps that comes back.
export function textbook({ hot, cold, vMin, vMax, regeneration }) {
  const swing = Math.log(vMax/vMin), heat = R*hot*swing+(1-regeneration/100)*cv*(hot-cold);
  return { efficiency:R*(hot-cold)*swing/heat, P:(T,v) => R*T/v };
}
