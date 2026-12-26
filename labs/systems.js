import { choice, range } from "./kit/define.js";
import { stirling } from "../js/stirling.js";
import { staged } from "../js/staged.js";
import { ramjet } from "../js/ramjet.js";
import { rocketStage } from "./rocket.js";
import { rocketChart } from "./routing.js";
import { ramjetStage, ramjetChart } from "./ramjet.js";
import { brayton } from "../js/brayton.js";
import { rankine, refrigeration } from "../js/fluids.js";
import { stirlingStage } from "./stirling.js";
import { plant } from "./plant.js";
import { burner, burnerChart, productsChart } from "./combustion.js";
import { processPlot } from "./process-plot.js";

const control = (label, min, max, step, initial, unit) => range(label, [min,max,step], initial, {unit});
const fuel = choice("Fuel", [["methane","Methane · CH₄"],["hydrogen","Hydrogen · H₂"]], "methane");
const excess = control("Air ratio λ", 2.5, 4.5, .05, 3.2, "×");
const ratio = control("Pressure ratio", 2, 25, .5, 10, "×");
const compressor = control("Compressor efficiency", 76, 100, 1, 85, "%");
const turbine = control("Turbine efficiency", 80, 100, 1, 90, "%");
const air = { fuel, excess, ratio, compressor, turbine };

export const systems = [
  {
    name: "stirling", tab: "Stirling", title: "Stirling engine", fluid: "Ideal air",
    line: "Watch the regenerator store heat as the air cools, then return it on the next heating stroke.",
    phases: ["Expand", "Cool", "Compress", "Heat"], plots: ["pv", "ts"],
    calculate: stirling, pictures: { stage: stirlingStage, chart: processPlot },
    params: {
      hot: control("Hot reservoir", 500, 1500, 10, 900, "K"),
      cold: control("Cold reservoir", 250, 450, 5, 300, "K"),
      ratio: control("Expansion ratio", 1.2, 4, .1, 2, "×"),
      regeneration: control("Heat recovered", 0, 100, 1, 80, "%"),
    },
    prompt: "Move heat recovery from zero to 100%. How does the heat supplied change? Compare efficiency with the Carnot limit.",
  },
  {
    name: "brayton", tab: "Brayton", title: "Brayton gas turbine", fluid: "Ideal air",
    line: "Follow air from the compressor to the exhaust. Part of the turbine’s output drives the compressor.",
    phases: ["Compress", "Burn", "Expand", "Exhaust"], plots: ["ts", "pv"],
    calculate: brayton, pictures: { stage: plant, chart: processPlot }, params: air,
    prompt: "Set both efficiencies to 100%. Increase the pressure ratio and watch the fraction of heat converted to net work.",
  },
  {
    name: "combustion", tab: "Burner", compact: "Brayton burner", title: "Brayton burner", fluid: "Dry air", steady: true,
    line: "Burn methane or hydrogen in one kilogram of air. Increase the air ratio to dilute the fuel and lower the outlet temperature.",
    plots: ["products", "outlet"], calculate: brayton,
    pictures: { stage: burner, chart: (frame, plot) => plot === "products" ? productsChart(frame) : burnerChart(frame) },
    params: { ...air, turbine: { ...turbine, when: () => false } },
    prompt: "Switch fuels at the same air ratio. Compare carbon dioxide and water in the exhaust, then follow the hot gas through the turbine.",
  },
  {
    name: "ramjet", tab: "Ramjet", title: "Ramjet", fluid: "Ideal air", propulsion: true,
    line: "Flight supplies the compression. Follow air as it slows in the diffuser, heats in the burner and accelerates out of the nozzle.",
    phases: ["Flight", "Diffuser", "Burner", "Nozzle"], plots: ["energy", "pressure"],
    calculate: ramjet, pictures: { stage: ramjetStage, chart: ramjetChart },
    params: {
      mach: control("Flight Mach number", 1, 4, .1, 2, ""),
      heat: control("Burner heat", 0, 1200, 25, 800, "kJ/kg"),
      recovery: control("Inlet pressure recovery", 80, 100, 1, 95, "%"),
    },
    prompt: "Turn off the burner. Raise pressure recovery to 100%. What happens to the difference between flight and exhaust speeds?",
  },
  {
    name: "staged-combustion", tab: "Staged combustion", compact: "Staged rocket", title: "Staged-combustion rocket", fluid: "Methane and oxygen", propulsion: true,
    line: "The rocket carries its own oxygen. Hot gas drives the pumps through turbines, then enters the main chamber to finish burning.",
    phases: ["Pump", "Preburn", "Turbine", "Chamber"], plots: ["routing", "release"],
    calculate: staged, pictures: { stage: rocketStage, chart: rocketChart },
    params: {
      variant: choice("Cycle", [["fuel","Fuel-rich"],["oxidiser","Oxidiser-rich"],["full","Full flow"]], "full"),
      crossfeed: control("Crossfeed per branch", 5, 30, 1, 10, "%"),
      feed: control("Total propellant flow", 1, 10, 1, 5, "kg/s"),
    },
    prompt: "Compare the three cycles at the same crossfeed. Which routes all the propellant through turbines? Switch to Heat to see where it burns.",
  },
  {
    name: "rankine", tab: "Rankine", title: "Rankine steam turbine", fluid: "Water",
    line: "Follow water through a steam power plant. Tap the boiler to see the water boil at constant temperature.",
    phases: ["Pump", "Boil", "Expand", "Condense"], plots: ["ts", "ph"],
    calculate: rankine, pictures: { stage: plant, chart: processPlot },
    params: {
      boiler: control("Boiling point", 160, 300, 5, 250, "°C"),
      condenser: control("Condensing point", 30, 60, 5, 40, "°C"),
      superheat: control("Steam superheat", 0, 200, 10, 100, "K"),
      turbine: control("Turbine efficiency", 70, 100, 1, 85, "%"),
    },
    prompt: "Set superheat to zero. Step to the turbine outlet, then increase superheat. How much liquid remains in the steam?",
  },
  {
    name: "refrigeration", tab: "Refrigeration", title: "Vapour compression", fluid: "R134a",
    line: "The same loop cools one space and warms another. Follow R134a through the compressor, condenser, valve and evaporator.",
    phases: ["Compress", "Condense", "Valve", "Evaporate"], plots: ["ph", "ts"],
    calculate: refrigeration, pictures: { stage: plant, chart: processPlot },
    params: {
      task: choice("Useful output", [["cooling","Refrigerator · cooling"],["heating","Heat pump · heating"]], "cooling"),
      evaporator: control("Evaporating point", -30, 10, 1, -10, "°C"),
      condenser: control("Condensing point", 25, 55, 1, 40, "°C"),
      compressor: control("Compressor efficiency", 60, 100, 1, 80, "%"),
    },
    prompt: "Try cooling and heating with the same settings. Why does the heating COP exceed the cooling COP by exactly one?",
  },
];
