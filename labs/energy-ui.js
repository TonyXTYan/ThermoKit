// The energy, entropy and lost work plots that the engine labs share: which lab has which,
// and the equation, the legend and the question that go with each.
import { statePlot, energies } from "./energy-plot.js";
import { lostPlot } from "./lost-plot.js";
import { energiesOf, counted } from "../js/energies.js";
import { lostWork } from "../js/lost-work.js";

const shared = ["potential","lost"];
// The labs whose own plots have no temperature against entropy.
const warmth = new Set(["four-stroke","combustion","ramjet","vortex"]);
export const sharedPlot = (lab, plot) => lab!=="stirling" && (shared.includes(plot) || plot==="ts" && warmth.has(lab));
// The burner has no timeline, so its plots show the air as it leaves.
const still = lab => lab==="combustion" ? 2 : undefined;
const heating = params => params?.task==="heating";

/** The plots of a lab, with the shared ones drawn here and the others by the lab itself. */
export const withEnergies = (lab, own) => lab==="stirling" ? own : (frame, plot) => !sharedPlot(lab,plot) ? own(frame,plot)
  : plot==="lost" ? lostPlot({ ...frame, still:still(lab)===undefined ? undefined : 1, heating:heating(frame.params), keptHeating:heating(frame.keptParams) })
  : statePlot({ ...frame, still:still(lab) }, plot==="ts" ? "t" : frame.potential ?? "f");

const fixed = (x, digits = 1) => (Number(x.toFixed(digits)) || 0).toFixed(digits).replace("-","−"), signed = x => x<0 ? "("+fixed(x)+")" : fixed(x);
export function energyMath(lab, { path, gas, t, potential:which = "f" }, params, plot) {
  if (plot==="lost") {
    // The account can be for the whole cylinder where the plots are for a kilogram.
    const it = lostWork(path,{ heating:heating(params) }), energy = it.unit, entropy = energy==="J" ? "J/K" : "kJ/(kg·K)";
    return { equation:"<var>W<sub>lost</sub></var> = <var>T<sub>0</sub>S<sub>made</sub></var>",
      substitution:`<span>${fixed(it.T0,2)} K × ${fixed(it.made,3)} ${entropy}</span> <strong>≈ ${fixed(it.lost)} ${energy}</strong>`,
      readings:[["T₀",lab==="carnot" || heating(params) ? "Cold side" : "Outside",fixed(it.T0,2),"K"],["S","Entropy made",fixed(it.made,3),entropy],["Wᵢₙ","Goes in",fixed(it.given[1]),energy],["W","Comes out",fixed(it.got[1]),energy],["Wₗ","Lost",fixed(it.lost),energy]] };
  }
  const { energy, entropy } = counted(path), at = still(lab) ?? t, it = energiesOf(still(lab)===undefined ? gas : path.at(at),path,at), { u, h, f, g, ts, pv } = it;
  const [equation,sum,result] = { f:["<var>F</var> = <var>U</var> − <var>TS</var>",`${signed(u)} − ${signed(ts)}`,f], u:["<var>U</var> = <var>H</var> − <var>PV</var>",`${signed(h)} − ${signed(pv)}`,u],
    h:["<var>H</var> = <var>U</var> + <var>PV</var>",`${signed(u)} + ${signed(pv)}`,h], g:["<var>G</var> = <var>H</var> − <var>TS</var>",`${signed(h)} − ${signed(ts)}`,g] }[which];
  return { equation, substitution:`<span>${sum}</span> <strong>≈ ${fixed(result)} ${energy}</strong>`,
    readings:[["T","Temperature",fixed(it.T),"K"],["S","Entropy",fixed(it.s,3),entropy],["U","Internal",fixed(u),energy],["PV","Flow work",fixed(pv),energy],["TS","Bound",fixed(ts),energy]] };
}

// `key(kind, words)` is the page's own.
export function energyKeys(lab, path, plot, key) {
  if (plot==="lost") return key("","Could still be work")+key("cold","Lost for good");
  if (lab==="vortex") return key("","Hot outlet")+key("cold","Cold outlet")+"Both leave at once";
  if (lab==="staged-combustion") return key("","Burning")+"Gases at 298 K and 1 bar";
  return key("","Heat in")+(lab==="four-stroke" || lab==="ramjet" ? "" : key("cold","Heat out"))+key("grey","No heat")+(path.dome ? key("boundary","Saturation") : "");
}
export const lostQuestion = {
  carnot:"Every step is zero, because this engine makes no entropy. What does a real one have to do that this one does not?",
  engines:"Raise the compression ratio. Which of the two losses shrinks?",
  "four-stroke":"Advance the spark, then retard it. Where does the lost work go: into the burn or into the exhaust?",
  brayton:"Raise the pressure ratio. The exhaust loses less. What happens to the burner?",
  combustion:"Use less air, so that it gets hotter. Does burning lose more of the fuel's work, or less?",
  ramjet:"Fly faster. Which loss shrinks most?",
  rankine:"Most is lost in the boiler, where a hot flame warms cooler water. Raise the boiler temperature and watch that band.",
  refrigeration:"Which part wastes the most work? Bring the two temperatures closer and look again.",
  vortex:"Nearly everything is lost in the swirl. Raise the separation: how much more does the cold air keep?",
};
export const energyQuestion = (which, dome) => ({ f:"F is the part of the energy that could become work at a fixed temperature. Where does it fall fastest?", u:"U of a gas follows its temperature alone. Where does it stay level?",
  h:"H counts the work of pushing the gas through as well. How far apart are the ends of each step?", g:dome ? "Where does G stay level? There the fluid boils or condenses at a fixed temperature and pressure." : "Heating a gas at a fixed pressure lowers G, and squeezing it raises G. Which steps do that here?" })[which];
