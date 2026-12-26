import { ramjet } from "../js/ramjet.js";
import { staged } from "../js/staged.js";

// Fixed scales across slider settings and views. Take the upper limits
// from the models at their control extremes. Stroke minima keep the
// smallest flows visible. These are symbols, not pipe or flame dimensions.
const fastest = ramjet({mach:4, heat:1200, recovery:100}).states[4].speed;
// All 8 kg/s of oxygen plus 30% of the 2 kg/s fuel feed.
const richest = staged({variant:"oxidiser", feed:10, crossfeed:30});
const round = n => +n.toFixed(2);

export function jetSignals(path) {
  const incoming = path.states[0].speed / fastest, outgoing = path.states[4].speed / fastest;
  return { intake:round(2 + 4*incoming), exhaust:round(2 + 4*outgoing), reach:round(14 + 35*outgoing) };
}

export function rocketSignals(p) {
  // The square root gives narrow crossfeeds enough weight to see.
  const width = mass => round(1 + 5*Math.sqrt(mass/richest.lower.mass));
  const branch = (inlet, cross, local, outlet) => ({
    inlet:width(inlet), cross:cross ? width(cross) : 0, local:width(local), outlet:width(outlet.mass),
    flame:.3 + .7*Math.sqrt(outlet.released/richest.lower.released),
  });
  return {
    fuel:branch(p.fuel, p.lower.fuel, p.upper.fuel, p.upper),
    oxygen:branch(p.oxygen, p.upper.oxygen, p.lower.oxygen, p.lower),
    main:.3 + .7*Math.sqrt(p.main/richest.total),
    plume:Math.sqrt(p.feed/richest.feed),
  };
}

export const outletWidth = fraction => round(2 + 5*fraction);
