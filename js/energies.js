// Internal energy, enthalpy, Helmholtz and Gibbs energy of the fluid of any engine lab, and
// its entropy. F = U − TS and G = H − TS, so both depend on where the entropy is zero.
import { potentials } from "./potentials.js";
import { entropyChange } from "./thermo.js";

const R = .287;
const from = (T,s,u,h) => ({ T, s, u, h, f:u-T*s, g:h-T*s, ts:T*s, pv:h-u });

// The pistons of the Otto and Diesel engine hold n moles of diatomic air, in J.
function charge({ n, T, P, U, V }) {
  const gas = 8.31446261815324*n;
  return from(T,3.5*gas*Math.log(T/300)-gas*Math.log(P/100),U,U+P*V);
}
// The gas of the Carnot engine in two or three dimensions, in J. Its entropy is zero at
// 300 K in 10 L, or 10 m², whatever the settings are.
const sample = gas => from(gas.T,entropyChange({ ...gas, T:300, V:10 },gas),gas.U,gas.U+gas.P*gas.V);

// Ideal gases at 298.15 K and 1 bar, from the NIST Chemistry WebBook: the enthalpy of
// formation in kJ/mol, the entropy in J/(mol K) and the mass in g/mol that the rocket uses.
const room = 298.15, perMole = 8.31446261815324;
const species = { fuel:[-74.87,186.25,16], oxygen:[0,205.15,32], carbon:[-393.51,213.79,44], water:[-241.826,188.84,18] };
// So many kg of fuel and oxygen in one stream, of which `burnt` kmol of fuel have burnt. H is
// in kJ and S in kJ/K. Gases in one stream mix.
function stream(fuel, oxygen, burnt) {
  const moles = { fuel:fuel/16-burnt, oxygen:oxygen/32-2*burnt, carbon:burnt, water:2*burnt };
  let H = 0, S = 0, count = 0;
  for (const name in moles) count += Math.max(0,moles[name]);
  for (const name in moles) {
    const n = Math.max(0,moles[name]), [formation,entropy] = species[name];
    if (n>1e-12*count) { H += 1e3*n*formation; S += n*(entropy-perMole*Math.log(n/count)); }
  }
  return { H, S, count };
}
// The rocket's propellant at the temperature and pressure of the tables, per kilogram. All
// that changes is what it is made of. Within a burner a part of each stream has burnt and
// the rest has not met its partner yet, so every quantity moves in a straight line.
const stations = new WeakMap();
function chemistry(path, t) {
  if (!stations.has(path)) {
    const sum = list => list.reduce((a,b) => ({ H:a.H+b.H, S:a.S+b.S, count:a.count+b.count }));
    const branch = b => b.released>0 ? stream(b.fuel,b.oxygen,Math.min(b.fuel/16,b.oxygen/64)) : sum([stream(b.fuel,0,0),stream(0,b.oxygen,0)]);
    const tanks = sum([stream(path.fuel,0,0),stream(0,path.oxygen,0)]), rich = sum([branch(path.upper),branch(path.lower)]);
    stations.set(path,[tanks,tanks,rich,rich,stream(path.fuel,path.oxygen,path.fuel/16)]);
  }
  const all = stations.get(path), i = Math.min(3,Math.floor(t)), part = t-i, mix = key => (all[i][key]*(1-part)+all[i+1][key]*part)/path.feed;
  const h = mix("H"), pv = mix("count")*perMole*room;
  return from(room,mix("S"),h-pv,h);
}

// One of the streams of the vortex tube: the supply, or an outlet at 1 bar.
const flowing = (T,P) => potentials({ T, P, v:R*T/P });
export const outletsOf = path => ({ inlet:flowing(path.inlet,100*path.pressure), hot:flowing(path.hot,100), cold:flowing(path.cold,100) });

// In what the energies of a lab are counted.
export const counted = path => path.states[0].n ? { energy:"J", entropy:"J/K" } : { energy:"kJ/kg", entropy:"kJ/(kg·K)" };

export function energiesOf(gas, path, t) {
  if (path.cycle==="staged-combustion") return chemistry(path,t);
  if (path.cycle==="vortex") {
    const i = Math.min(3,Math.floor(t)), it = outletsOf(path);
    return { ...[it.inlet,it.inlet,it.hot,it.cold][i], T:[path.inlet,path.inlet,path.hot,path.cold][i] };
  }
  if (path.dome) return from(gas.T,gas.s,gas.h-gas.P*gas.v,gas.h);
  if (gas.n) return path.inertia ? charge(gas) : sample(gas);
  // Per kilogram of the air that is there now. The valves change how much that is.
  return { ...potentials({ T:gas.T, P:gas.P, v:R*gas.T/gas.P }), T:gas.T };
}
