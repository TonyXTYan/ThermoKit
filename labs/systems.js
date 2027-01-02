import { choice, range } from "./kit/define.js";
import { fourStroke } from "../js/four-stroke.js";
import { fourStrokePlot } from "./four-stroke-plot.js";
import { gammaStirling, cranked, tabletop } from "../js/gamma.js";
import { gammaStage } from "./gamma.js";
import { pancakeStirling, pancakeLimits } from "../js/pancake.js";
import { pancakeStage } from "./pancake.js";
import { syringeStirling, syringeLimits } from "../js/syringes.js";
import { syringeStage } from "./syringes.js";
import { strokeChart } from "./gamma-plot.js";
import { stirlingDrive } from "../js/stirling.js";
import { flywheelChart } from "./flywheel.js";
import { timeChart, torqueChart, mapChart } from "./live-plots.js";
import { vortex } from "../js/vortex.js";
import { separationChart } from "./separation.js";
import { staged } from "../js/staged.js";
import { ramjet } from "../js/ramjet.js";
import { rocketChart } from "./routing.js";
import { ramjetChart } from "./ramjet.js";
import { RamjetFlight } from "../js/ramjet-flight.js";
import { TurbineRun } from "../js/turbine-run.js";
import { turbineRunning, turbineCharts } from "./turbine-run.js";
import { ramjetFlight } from "./ramjet-flight.js";
import { brayton } from "../js/brayton.js";
import { rankine, refrigeration } from "../js/fluids.js";
import { race, engineNames } from "../js/race.js";
import { racePlot } from "./race-plot.js";
import { stirlingStage } from "./stirling.js";
import { burnerChart, productsChart } from "./combustion.js";
import { processPlot } from "./process-plot.js";
import { energyPlot } from "./energy-plot.js";

const control = (label, min, max, step, initial, unit) => range(label, [min,max,step], initial, {unit});
const flies = p => p.mode==="fly", standing = p => !flies(p), spins = p => p.mode==="run";
const fuel = choice("Fuel", [["methane","Methane · CH₄"],["hydrogen","Hydrogen · H₂"]], "methane");
const excess = control("Air ratio λ", 2.5, 4.5, .05, 3.2, "×");
const ratio = control("Pressure ratio", 2, 25, .5, 10, "×");
const compressor = control("Compressor efficiency", 76, 100, 1, 85, "%");
const turbine = control("Turbine efficiency", 80, 100, 1, 90, "%");
const air = { fuel, excess, ratio, compressor, turbine };

// The engine runs by itself, so friction, the generator and the push matter.
const runs = p => p.physics === "real" && cranked(p.drive);

export const systems = [
  {
    name: "race", tab: "Same heat", compact: "Engine race", title: "Same heat, every engine", fluid: "Air and steam", buttons: true,
    line: "Five engines get the same heat. Which lifts its weight highest, and how close does it come to the Carnot limit?",
    phases: ["Heat in","Lift","Waste","Lost"], plots: ["split","sweep","size"],
    calculate: params => { const path = race(params); path.settings.pick = params.pick; return path; }, pictures: { chart:racePlot },
    params: {
      hot: control("Hot side", 600, 1800, 10, 1400, "K"),
      cold: control("Cold side", 304, 332, 1, 310, "K"),
      quality: control("Machine quality", 70, 100, 1, 100, "%"),
      pick: choice("Tune", Object.entries(engineNames), "otto"),
      regenerator: range("Regenerator", [0,100,1], 80, { unit:"%", when:p => p.pick==="stirling" }),
      compression: range("Otto compression", [4,20,.5], 10, { unit:"×", when:p => p.pick==="otto" }),
      squeeze: range("Diesel compression", [12,24,.5], 18, { unit:"×", when:p => p.pick==="diesel" }),
      pressure: range("Pressure ratio", [2,40,1], 10, { unit:"×", when:p => p.pick==="brayton" }),
      boiler: range("Water boils at", [160,300,5], 250, { unit:"°C", when:p => p.pick==="rankine" }),
    },
    prompt: "Raise the Otto compression until it stalls. Why does it do no work just when its efficiency should be best?",
  },
  {
    name: "four-stroke", tab: "Four-stroke", compact: "Petrol & diesel", title: "Four-stroke combustion", fluid: "Ideal air",
    line: "A spark ignites the petrol (gasoline) and air mixture. Diesel fuel ignites when sprayed into hot compressed air.",
    phases: ["Intake","Compress","Power","Exhaust"], plots: ["timing","pv","ts","potential","lost"],
    calculate: fourStroke, pictures: {chart:fourStrokePlot},
    params: {
      cycle: choice("Fuel", [["petrol","Petrol"],["diesel","Diesel"]], "petrol", {
        brings: value => value==="diesel" ? {compression:17, advance:8, duration:54} : {compression:10, advance:15, duration:36},
      }),
      compression: control("Compression ratio", 8, 20, .1, 10, "×"),
      advance: control("Spark advance", 0, 30, 1, 15, "°"),
      duration: control("Burn duration", 30, 80, 1, 36, "°"),
      heat: control("Fuel energy per cycle", 0, 900, 5, 650, "J"),
    },
    prompt: "Change the timing advance. When does pressure peak relative to top dead centre at 360°? Compare the work over both turns.",
  },
  {
    name: "stirling", tab: "Stirling", title: "Stirling engine", fluid: "Ideal air",
    // What the lab's page shows when a link asks for nothing else: an engine that two
    // quick kicks start and one does not. A link with settings starts from the values
    // below, as older links and slides expect.
    opens: { drive:"syringes", physics:"real", load:50, push:0, warm:340, hot:550 }, // slow enough to follow
    line: "Watch the regenerator store heat as the air cools, then return it on the next heating stroke.",
    phases: ["Expand", "Cool", "Compress", "Heat"], plots: ["pv", "ts", "potential", "strokes", "flywheel", "torque", "map"],
    calculate: params => ({gamma:gammaStirling, pancake:pancakeStirling, syringes:syringeStirling}[params.drive] ?? (p => stirlingDrive({ ...p, hot:Math.max(p.hot,p.cold), cold:Math.min(p.hot,p.cold) })))(params),
    pictures: {
      stage: frame => ({gamma:gammaStage, pancake:pancakeStage, syringes:syringeStage}[frame.path.drive] ?? stirlingStage)(frame),
      chart: (frame, plot) => plot === "potential" ? energyPlot(frame) : frame.live && plot === "flywheel" ? timeChart(frame) : frame.live && plot === "torque" ? torqueChart(frame)
        : frame.map && plot === "map" ? mapChart(frame) : plot === "flywheel" ? flywheelChart(frame)
        : plot === "strokes" && cranked(frame.path.drive) ? strokeChart(frame) : processPlot(frame, plot),
    },
    params: {
      drive: choice("Drive", [["gamma","Gamma crank"],["pancake","Pancake"],["syringes","Syringes"],["wheel","Ideal cams"],["pistons","Pistons only"]], "gamma"),
      physics: choice("Engine", [["ideal","Ideal"],["real","Real"]], "ideal", { when: p => cranked(p.drive) }),
      lead: range("Displacer lead", [60,120,1], 90, { unit:"°", when: p => cranked(p.drive) }),
      inertia: range("Flywheel inertia", [.04,.20,.01], .08, { unit: "kg·m²", when: p => p.drive === "gamma" || p.drive === "wheel" }),
      disc: range("Flywheel inertia", [...pancakeLimits.inertia,.1], 4, { unit: "kg·cm²", when: p => p.drive === "pancake" }),
      warm: range("Plate 1", [...pancakeLimits.hot,1], 360, { unit:"K", when: p => p.drive === "pancake" }),
      cool: range("Plate 2", [...pancakeLimits.cold,1], 293, { unit:"K", when: p => p.drive === "pancake" }),
      lid: range("Flywheel inertia", [...syringeLimits.inertia,.1], 6, { unit: "kg·cm²", when: p => p.drive === "syringes" }),
      flame: range("Syringe 1", [...syringeLimits.hot,5], 550, { unit:"K", when: p => p.drive === "syringes" }),
      shade: range("Syringe 2", [...syringeLimits.cold,1], 305, { unit:"K", when: p => p.drive === "syringes" }),
      hot: range("Reservoir 1", [250,1500,10], 900, { unit:"K", when: p => !tabletop(p.drive) }),
      cold: range("Reservoir 2", [250,1500,5], 300, { unit:"K", when: p => !tabletop(p.drive) }),
      ratio: range("Expansion ratio", [1.2,4,.1], 2, { unit:"×", when: p => !cranked(p.drive) }),
      regeneration: control("Regenerator efficiency", 0, 100, 1, 80, "%"),
      load: range("Generator load", [0,90,1], 20, { unit:"%", when: runs }),
      friction: range("Friction", [20,300,5], 100, { unit:"%", when: runs }),
      hotFilm: range("Heat transfer, hot side", [25,300,5], 100, { unit:"%", when: runs }),
      coldFilm: range("Heat transfer, cold side", [25,300,5], 100, { unit:"%", when: runs }),
      push: range("Starting push", [0,300,5], 60, { unit:"rpm", when: runs }),
    },
    prompt: "Move Regenerator efficiency from zero to 100%. How does the heat supplied change? Compare efficiency with the Carnot limit.",
  },
  {
    name: "brayton", tab: "Brayton", title: "Brayton gas turbine", fluid: "Ideal air",
    line: "Follow air through the turbine cycle. Switch to Burner to see how the fuel and air ratio set the turbine inlet temperature.",
    phases: ["Compress", "Burn", "Expand", "Exhaust"], plots: ["ts", "pv", "potential", "lost"],
    calculate: brayton, pictures: { chart: (frame, plot) => frame.going && turbineCharts[plot] ? turbineCharts[plot](frame) : processPlot(frame,plot) },
    params: { mode: choice("Machine", [["loop","One loop"],["run","Run"]], "loop"),
      throttle: range("Fuel valve", [0,120,1], 30, { unit:"%", when:spins }),
      load: range("Generator load", [0,120,1], 10, { unit:"%", when:spins }),
      vane: choice("Guide vanes", [["auto","Follow the speed"],["open","Stay open"]], "auto", { when:spins }),
      guard: choice("Fuel limiter", [["on","On"],["off","Off"]], "on", { when:spins }),
      opening: range("Turbine nozzle area", [60,140,1], 100, { unit:"%", when:spins }),
      inertia: range("Shaft inertia", [5,60,1], 20, { unit:"kg·m²", when:spins }),
      blades: range("Blade limit", [1300,2200,25], 1700, { unit:"K", when:spins }),
      begin: choice("Begins", [["rest","At rest"],["running","Running"]], "rest", { when:spins }),
      ...air, excess: { ...excess, when: p => !spins(p) },
    },
    buttons: true, run: p => spins(p) && new TurbineRun(p), running: turbineRunning,
    prompt: "Raise the pressure ratio. Watch the compressor outlet narrow. How much of the turbine’s work now drives the compressor?",
  },
  {
    name: "combustion", tab: "Burner", compact: "Brayton burner", title: "Brayton burner", fluid: "Dry air", steady: true,
    line: "Burn methane or hydrogen in one kilogram of air. Increase the air ratio to dilute the fuel and lower the outlet temperature.",
    plots: ["products", "outlet", "ts", "potential", "lost"], calculate: brayton,
    pictures: { chart: (frame, plot) => plot === "products" ? productsChart(frame) : burnerChart(frame) },
    params: { ...air, fuel: { ...fuel, when: () => false }, turbine: { ...turbine, when: () => false } },
    prompt: "Switch fuels at the same air ratio. Compare carbon dioxide and water in the exhaust, then follow the hot gas through the turbine.",
  },
  {
    name: "ramjet", tab: "Ramjet", title: "Ramjet", fluid: "Ideal air", propulsion: true,
    line: "Flight supplies the compression. Follow air as it slows in the diffuser, heats in the burner and accelerates out of the nozzle.",
    phases: ["Flight", "Diffuser", "Burner", "Nozzle"], plots: ["energy", "pressure", "ts", "potential", "lost"],
    calculate: ramjet, pictures: { chart: ramjetChart },
    params: {
      mode: choice("Engine", [["parcel","One parcel"],["fly","Fly"]], "parcel"),
      mach: range("Flight Mach number", [1,4,.1], 2, { unit:"", when:standing }),
      heat: control("Burner heat", 0, 1200, 25, 800, "kJ/kg"),
      recovery: control("Inlet pressure recovery", 80, 100, 1, 95, "%"),
      release: range("Release Mach number", [.2,4,.05], .7, { unit:"", when:flies }),
      drag: range("Drag area / inlet area", [.1,1.5,.05], .7, { unit:"", when:flies }),
      mass: range("Mass", [100,1000,25], 250, { unit:"kg", when:flies }),
      nozzle: choice("Nozzle throat", [["adjusts","Adjusts"],["fixed","Fixed"]], "adjusts", { when:flies }),
      throat: range("Throat area / inlet area", [.3,1.5,.05], .8, { unit:"", when:p => flies(p) && p.nozzle==="fixed" }),
      liner: range("Burner wall limit", [1400,2600,50], 2200, { unit:"K", when:flies }),
    },
    buttons: true, run: p => flies(p) && new RamjetFlight(p), running: ramjetFlight,
    prompt: "Turn off the burner. Raise pressure recovery to 100%. What happens to the difference between flight and exhaust speeds?",
  },
  {
    name: "staged-combustion", tab: "Rocket", compact: "Staged rocket", title: "Staged-combustion rocket", fluid: "Methane and oxygen", propulsion: true,
    line: "The rocket carries its own oxygen. Hot gas drives the pumps through turbines, then enters the main chamber to finish burning.",
    phases: ["Pump", "Preburn", "Turbine", "Chamber"], plots: ["routing", "release", "potential"],
    calculate: staged, pictures: { chart: rocketChart },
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
    phases: ["Pump", "Boil", "Expand", "Condense"], plots: ["ts", "ph", "potential", "lost"],
    calculate: rankine, pictures: { chart: processPlot },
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
    phases: ["Compress", "Condense", "Valve", "Evaporate"], plots: ["ph", "ts", "potential", "lost"],
    calculate: refrigeration, pictures: { chart: processPlot },
    params: {
      task: choice("Useful output", [["cooling","Refrigerator · cooling"],["heating","Heat pump · heating"]], "cooling"),
      evaporator: control("Evaporating point", -30, 10, 1, -10, "°C"),
      condenser: control("Condensing point", 25, 55, 1, 40, "°C"),
      compressor: control("Compressor efficiency", 60, 100, 1, 80, "%"),
    },
    prompt: "Try cooling and heating with the same settings. Why does the heating COP exceed the cooling COP by exactly one?",
  },
  {
    name: "vortex", tab: "Vortex tube", title: "Ranque–Hilsch vortex tube", fluid: "Dry air",
    line: "One stream of compressed air splits into hot and cold air with no moving rotor. Drag the valve left for more cold air or right for less.",
    phases: ["Inlet", "Swirl", "Hot end", "Cold core"], plots: ["outlets", "cooling", "ts", "potential", "lost"],
    calculate: vortex, pictures: { chart: separationChart },
    params: {
      split: control("Cold fraction by mass", 10, 90, 1, 50, "%"),
      inlet: control("Inlet temperature", 260, 360, 1, 300, "K"),
      pressure: control("Supply pressure (absolute)", 2, 10, .1, 6, "bar"),
      separation: control("Assumed separation", 0, 100, 1, 50, "%"),
    },
    prompt: "Reduce the cold fraction. The cold outlet gets colder, but does it remove more energy per kilogram of supplied air? Check Cooling.",
  },
];
