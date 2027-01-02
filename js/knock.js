// Whether the last of the petrol charge lights by itself before the flame reaches it.
// The ignition delay of Douglas and Eyzat (SAE 780080) in ms, with p in atm and T in K, is
// 17.68 (octane/100)^3.402 p^-1.7 exp(3800/T). Livengood and Wu add up dt/delay while the
// charge is squeezed. It lights when the sum reaches one.
export const octane = 98, rpm = 3000;
// A mixture of air and fuel has a lower γ than the air of the lab, so squeezing warms it less.
const mixture = 1.33;

/** The sum at the end of the burn, and the crank angle in degrees where it reaches one. */
export function knock(path) {
  if (path.diesel || !path.heat) return { sum:0, at:null };
  const start = path.at(1), step = .25;
  let sum = 0, at = null;
  for (let deg=180;deg<path.finish;deg+=step) {
    const { P } = path.at((deg+step/2)/180), T = start.T*(P/start.P)**((mixture-1)/mixture);
    sum += step/(6*rpm)/(17.68e-3*(octane/100)**3.402*(P/101.325)**-1.7*Math.exp(3800/T));
    if (at===null && sum>=1) at = deg+step;
  }
  return { sum, at };
}
