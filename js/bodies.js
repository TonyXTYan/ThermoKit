// What can be put in thermal contact: two noble gases, nitrogen and a block of copper.
// Each has a fixed volume (an area in 2D) and amount. Everything is per mole, in J and K.
import { R } from "./thermo.js";

// Molar masses in g/mol (NIST Chemistry WebBook). Nitrogen's vibration is its fundamental,
// 2329.9 cm⁻¹. Copper's Debye temperature is the one that fits its heat capacity near 0 K (Kittel).
export const substances = {
  helium:{ name:"Helium", mass:4.002602, kind:"atoms" },
  argon:{ name:"Argon", mass:39.948, kind:"atoms" },
  nitrogen:{ name:"Nitrogen", mass:28.0134, kind:"pairs", vibration:3352 },
  copper:{ name:"Copper", mass:63.546, kind:"solid", debye:343 },
};
export const isGas = key => substances[key].kind !== "solid";

// Gauss–Legendre points on [0, 1], by Newton's method on the Legendre polynomial.
const order = 24;
const points = Array.from({length:order},(_,i) => {
  let x = Math.cos(Math.PI*(i+.75)/(order+.5)), slope = 1;
  for (let k=0;k<8;k++) {
    let p = 1, q = 0;
    for (let n=1;n<=order;n++) [p,q] = [((2*n-1)*x*p-(n-1)*q)/n,p];
    slope = order*(x*p-q)/(x*x-1);
    x -= p/slope;
  }
  return [(1+x)/2,1/((1-x*x)*slope*slope)];
});
const planck = x => x<1e-8 ? 1-x/2 : x/Math.expm1(x); // x/(eˣ − 1)
/** Debye's function in d dimensions, d/xᵈ ∫₀ˣ tᵈ/(eᵗ − 1) dt, which is 1 when it is hot. */
export function debye(d, x) {
  let sum = 0;
  for (const [u,w] of points) sum += w*u**(d-1)*planck(x*u);
  return d*sum;
}

/** Internal energy in J/mol, from 0 at absolute zero. The energy at absolute zero itself is left out. */
export function energy(key, T, d = 3) {
  const s = substances[key];
  if (s.kind === "atoms") return d/2*R*T;
  if (s.kind === "pairs") return (d-.5)*R*T+R*s.vibration/Math.expm1(s.vibration/T);
  return d*R*T*debye(d,s.debye/T);
}
/** Heat capacity at fixed volume in J/(mol K). */
export function capacity(key, T, d = 3) {
  const s = substances[key];
  if (s.kind === "atoms") return d/2*R;
  if (s.kind === "pairs") { const x = s.vibration/T; return (d-.5)*R+R*planck(x)**2*Math.exp(x); }
  const x = s.debye/T;
  return d*R*((d+1)*debye(d,x)-d*planck(x));
}
/** Entropy in J/(mol K). For a gas only differences between two temperatures mean something here. */
export function entropy(key, T, d = 3) {
  const s = substances[key];
  if (s.kind === "atoms") return d/2*R*Math.log(T);
  const x = (s.vibration ?? s.debye)/T;
  if (s.kind === "pairs") return (d-.5)*R*Math.log(T)+R*(planck(x)-Math.log(-Math.expm1(-x)));
  return R*((d+1)*debye(d,x)-d*Math.log(-Math.expm1(-x)));
}
/** The temperature at which a mole holds this much energy. `near` is where to begin to look. */
export function temperatureOf(key, u, d = 3, near = 300) {
  if (substances[key].kind === "atoms") return 2*u/(d*R);
  let T = near;
  for (let k=0;k<60;k++) {
    const step = (energy(key,T,d)-u)/capacity(key,T,d), next = Math.max(T/2,T-step);
    if (Math.abs(next-T)<1e-11*T) return next;
    T = next;
  }
  return T;
}
/** Root mean square speed in m/s of the atoms or molecules of a gas as a whole. */
export const rms = (key, T, d = 3) => Math.sqrt(d*R*T/(substances[key].mass/1000));
