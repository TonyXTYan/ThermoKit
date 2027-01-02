import { installWorkbench, readingRoles } from "./workbench.js";
import { outletLiquid } from "./plant-response.js";
import { settingsLink } from "./settings-link.js";
import { latticeInput } from "./lattice-input.js";
import { designNote } from "./designs.js";
import { statViews, statControls, statSync, statRender, statActions, bindInspection } from "./stat-ui.js";
import { navigation } from "./navigation.js";
import { keepable, compared, keptText, keptFrom } from "./keep-curve.js";
import { comesTo } from "./outcomes.js";
import { goalsOf, Goals } from "./goals.js";
import { sharedPlot, energyMath, energyKeys, energyQuestion, lostQuestion } from "./energy-ui.js";
import { systemMath, balance, systemSummary, systemGuides } from "./system-ui.js";
import { nextHeat } from "./heat.js";
import { galleryRun } from "./recording.js";
import { machineMath, machineSummary, machineGuide, cycleName } from "./machine.js";
import { flywheelChart } from "./flywheel.js";
import { flightStep } from "./contact.js";
import { scenarios, prompts } from "./contact-ui.js";
import { labs, gas, temperature, first, engine, machine } from "./models.js";
import { moveParticles, heightFor, isoHeight, travelHeight } from "./chamber.js";
import { particleCount, refresh, resetParticles } from "./particles.js";
import { speedChart, correctionChart } from "./distributions.js";
import { spectrumChart } from "./spectrum.js";
import { temperatureKeys, temperatureChange, temperatureRange, positionAt, temperatureAt, travel } from "./temperature.js";
import { particleRGB, temperatureScale, temperatureEnds, temperatureKey, referenceSetting } from "./colour.js";
import { peakMicrons, blackbodyRGB } from "../js/blackbody.js";
import { equation, substitution, variables, coefficients, firstLaw, firstNumbers, firstAmounts, firstReadings } from "./equation.js";
import { explainFirst, shortNames } from "./first-help.js";
import { explainRace, raceCaption, racePrompts } from "./race-ui.js";
import { handRoom } from "./by-hand.js";
import { units } from "./units.js";
import { guide, credits } from "./guide.js";
import { cameraState, projectionCamera, room, rpmText } from "./space.js";
import { cranked, tabletop } from "../js/gamma.js";
import { cloudImage, drawnBy } from "./cloud.js";
import { frameMeter } from "./meter.js";
import { Album, blurred, moments, places, isWhole, quarters, track } from "./blur.js";
import { touchInput } from "./brush.js";
import { spatial, isSolid } from "./spatial.js";
import { timeOfAngle } from "./slider-crank.js";
import { annotate, labelModes, labelSet, labelsAtFirst, frameOf } from "./annotate.js";
import { explain } from "./help.js";
import { explainRamjet } from "./ramjet-flight.js";
import { explainTurbine } from "./turbine-run.js";
import { actionBar } from "./ui/actions.js";
import { icon, fillIcons } from "./ui/icons.js";
import { buttonsOf, optionsOf, press, onPick, ticksOf, setTicks, onTick } from "./ui/choices.js";
import { sliderRow, numberRow, menuRow, buttonRow, fillTrack } from "./ui/settings.js";
import { hoverHelp } from "./ui/help.js";
import { hint, hintMarkup } from "./ui/hint.js";
import { repeatWhileHeld, stopRepeating, stopRepeatingElsewhere, whileHeld } from "./ui/hold.js";
import { paceControl } from "./ui/pace.js";
import { readingRow, legendKey, updateValues, SteadyWidths, switchRows, showMath } from "./ui/readings.js";
import { newsLine } from "./ui/news.js";
import { handTools } from "./hand-tools.js";
import { MapThread } from "./map-thread.js";
import { bulbPower, brightness, powerText, bulbLight, splinters, glareSize, glareImage, glareReach, glareSvg } from "./bulb.js";
import { brightLayer, why } from "./bright.js";
import { patch, tree, apart } from "./patch.js";
import { csvOf, tableOf, setupText, setupLink, fileName, give, paint, canvasFor, pngOf, filming } from "./keep.js";
import { kickArrow, brakePad, padPieces, handNote, sideName } from "./running-gear.js";
import { Challenge, given, roundTime, steadyEfficiency } from "./challenge.js";
import { Records, feats } from "./achievements.js";
import { settingKeys, mapKeyOf, rolesOf, impulseOf, gainOf, kicksNeeded, limits, parked, scatter } from "../js/live-engine.js";
import { energies } from "./energy-plot.js";
import { mapAxes, mapPlan, settingsAt, traces, curvesOf, rangeOf, mostScales, windows, liveTable } from "./live-plots.js";

const $ = selector => document.querySelector(selector);
fillIcons(document);
const workbench = installWorkbench(() => render(),() => settingsLink(location.href,run,demo));
const navigate = navigation(labs,workbench.write,openLab);
const brayton = labs.find(d => d.name === "brayton");
const burner = labs.find(d => d.name === "combustion");
// The burner is a steady close-up of the same Run. Keep both chart
// selections and suspend the turbine clock while inspecting its burner.
const panels = new Map();
const root = document.documentElement;
const time = $("#time");
const stage = $("#stage");
const modal = $("#details");
const gallery = $("#gallery");
new MutationObserver(() => document.documentElement.toggleAttribute("data-gallery",gallery.open)).observe(gallery,{ attributes:true, attributeFilter:["open"] });
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
let depth = true, camera, scene, labelling = null; // what is written on the engines
// Where the real engine runs: what the map has along its bottom, and the map itself.
const withinSeconds = value => Number.isFinite(value) && value>0 ? Math.min(3600,Math.max(.1,value)) : null;
// The impulse of a hand and the speed that this wheel gets from it.
const impulseText = p => { const J = impulseOf(p); return J<.1 ? `${Number((1e3*J).toPrecision(2))} mN·m·s` : `${Number(J.toPrecision(2))} N·m·s`; };
const pushWords = p => p.push ? `${impulseText(p)}, ${Math.round(gainOf(p))} rpm` : "Off";
let labelled = null;
// The steps of a path by hand, kept while its settings change.
let handSteps = "";
const keptRuns = new Map();
let shown = ["speed","electric"], span = "recent", seconds = 10, pointer = null, across = "load", upward = "hotT", potential = "f", overlay = false, map = null, mapKey = "";
// The ideal engine is shown 216 times slower than it would turn, and its speeds
// count from there. The real one keeps its own time, so 1× is as fast as life.
const paces = {
  ideal: { now:1, choices:[.5,1,2,10], names:["½×","1×","2×","10×"], least:.1, most:216, slow:216, says:x => x===1 ? "Slow motion, 216 times slower than the engine" : `${x} times the usual slow motion` },
  real: { now:1, choices:[.01,.1,1,10], names:["0.01×","0.1×","1×","10×"], least:.001, most:20, slow:1, says:x => x===1 ? "Real time" : x<1 ? `${Math.round(1/x)} times slower than real time` : `${x} times faster than real time` },
  leaky: { now:1, choices:[.5,1,2,10], names:["½×","1×","2×","10×"], least:.1, most:50, says:x => x===1 ? "Real time" : x<1 ? `${Number((1/x).toPrecision(2))} times slower than real time` : `${x} times faster than real time` },
  path: { now:1, choices:[.5,1,2,10], names:["½×","1×","2×","10×"], least:.1, most:50, says:x => x===1 ? "Three seconds for each leg" : `${x} times as fast, ${Number((3/x).toPrecision(2))} seconds for each leg` },
};
// The speed of the open lab, or nothing where it has none to choose.
const timing = () => demo.name === "stirling" ? paces[run.frame.live ? "real" : "ideal"] : demo === first ? paces[run.frame.hand?.leaky ? "leaky" : "path"] : run.frame.going ? demo.running.pace : null;
// What a lab has to say about its settings, for whoever points at them.
const helps = { stirling:explain, "first-law":explainFirst, race:explainRace, ramjet:explainRamjet, brayton:explainTurbine };
// Keep the camera for other labs when visiting the two fixed contact views.
// A box of particles can be turned at once with a mouse. On a touch screen
// that waits for Rotate, so that a swipe still scrolls the page.
const mouse = window.matchMedia("(pointer: fine)");
const solid = () => !!demo.stats && !!demo.solid?.(run.params);
const turnable = () => demo.stats ? solid() : demo !== temperature;
const rotating = () => turnable() && !touch?.tool && (camera ? camera.free : solid() && depth && mouse.matches);
function projection() {
  $(".camera-controls").hidden = !turnable();
  $("#touch").hidden = !demo.touches;
  const mode = !depth ? "flat" : camera?.perspective ? "3d" : "iso";
  press($("#projection"),mode);
  const free = rotating();
  $("#rotate").disabled = !depth;
  $("#rotate").setAttribute("aria-pressed", free);
  $("#orbit-tools").hidden = !free;
  const showOutlet = demo.name === "rankine" || demo.name === "refrigeration";
  $("#caption").hidden = free && !showOutlet;
  stage.classList.toggle("rotating",free);
  stage.setAttribute("aria-describedby", ["heat-description", showOutlet && "caption", free && "orbit-tools"].filter(Boolean).join(" "));
  if (free || touch?.tool || demo.name === "lattice" || run.frame.hand) stage.setAttribute("tabindex", "0");
  else stage.removeAttribute("tabindex");
}
let touch, demo, run, plot, playing, loop, motion, distance, traversals;
const hasGas = () => !demo.stats && demo !== machine && !demo.system;
const withParticles = () => hasGas() || demo === temperature;
const noTransfer = () => demo === temperature && run.params.ta === run.params.tb;
let flights;
const fourStroke = () => demo.name === "four-stroke";
const hasPath = () => !demo.static && demo !== gas && !demo.steady;
const defaultPlot = () => run?.frame.going ? demo.running.plots[0] : demo.plots?.[0] ?? (demo === machine ? "flywheel" : "pv");
const num = (n, digits = 1) => Number(n.toFixed(digits)).toFixed(digits).replace("-", "−");
const upper = s => s[0].toUpperCase() + s.slice(1);

function setting(key, value) {
  const p = demo.params[key];
  if (p.kind !== "range" || !Number.isFinite(Number(value)) || value === "") return value;
  return Number((Math.round(Number(value) / p.step) * p.step).toFixed(2));
}

const narrow = window.matchMedia("(max-width:700px)");
// Leave room to read and focus settings below a sticky apparatus. The
// equation, plots and controls all change height independently of width.
const apparatus = $(".stage");
const header = $("header");
// On the hosted site the header has no box: the bar that every lab has stays at the top, and the name of the lab under it.
const headHeight = () => header.offsetHeight || [...header.children].reduce((sum, it) => sum + (getComputedStyle(it).position === "sticky" ? it.offsetHeight : 0), 0);
function fitStage() {
  const stacked = window.matchMedia("(max-width:999px)").matches;
  const height = apparatus.offsetHeight;
  // With many labels it can be taller than the window. Then it scrolls with the page.
  apparatus.classList.toggle("flow", stacked ? innerHeight - height - headHeight() < 200 : apparatus.classList.contains("noted") && height > innerHeight - headHeight() + 1);
  const sticky = stacked && getComputedStyle(apparatus).position === "sticky";
  root.style.setProperty("--pinned", (sticky ? height : 0) + "px");
}
new ResizeObserver(fitStage).observe(apparatus);
const heads = new ResizeObserver(()=>{
  root.style.setProperty("--head",headHeight()+"px");
  fitStage();
});
for (const it of [header,...header.children,$(".intro")]) heads.observe(it);
window.addEventListener("resize",fitStage);
window.addEventListener("resize",() => { if (run) render(); });
function view(showPlot) {
  $(".stage").classList.toggle("show-plot", showPlot);
  $(".stage").classList.toggle("speeds", plot === "speeds");
  // Keep the two fuel buttons available when the phone shows just the chart.
  if (narrow.matches && showPlot && demo === burner) $("#legend").before($("#fuels"));
  else $("#transfer").before($("#fuels"));
  if (narrow.matches && showPlot && demo === temperature) $("#legend").after($("#scenarios"));
  else $("#transfer").before($("#scenarios"));
  const chamberOnly = narrow.matches && !showPlot;
  $("#chamber-view").setAttribute("aria-pressed", chamberOnly);
  for (const button of document.querySelectorAll(".views [value]")) {
    button.setAttribute("aria-pressed", !chamberOnly && plot === button.value);
  }
}
// Phone screens need the full stage width for the active instrument.
const stacked = window.matchMedia("(max-width:999px)");
function positionControls() {
  // Keep the introduction even when the parameters are hidden.
  if (stacked.matches) $(".column").before($(".intro"));
  else if (root.classList.contains("embed")) $(".column").prepend($(".intro"));
  else $("header").append($(".intro"));
  if (narrow.matches) {
    $(".column").prepend($("#readings"));
    // Give the recorded interval the full space between the step buttons.
    $(".transport .buttons").prepend($("#live"));
  } else {
    $(".law").append($("#readings"));
    $("#leg").before($("#live"));
  }
}
stacked.onchange = positionControls;
narrow.onchange = () => {
  positionControls();
  view($(".stage").classList.contains("show-plot"));
};
$("#chamber-view").onclick = () => view(false);
for (const button of document.querySelectorAll(".views [value]")) {
  button.onclick = () => {
    plot = button.value;
    view(true);
    if (plot === "spectrum") change({ colour: "blackbody" });
    else render();
  };
}

function newSample() {
  resetParticles();
  distance = traversals = 0;
  flights = [0,0];
}

function openLab() {
  gallery.close();
  if (touch?.tool) touch.drop();
  stopRepeating();
  const [name, query] = location.hash.slice(1).split("?");
  const options = new URLSearchParams(query);
  demo = labs.find(d => d.name === name) || gas;
  const detail = demo === burner || (demo === brayton && options.get("detail") === "burner");
  if (detail) { demo = brayton; options.delete("mode"); } // the close-up of the burner is a steady one
  panels.clear();
  run?.close();
  const seed = demo.stats ? (options.has("seed") ? Number(options.get("seed")) >>> 0 : 42) : null;
  run = galleryRun(demo, {}, {seed});
  if (demo.opens && !Object.keys(demo.params).some(key => options.has(key))) run.set(demo.opens);
  // Apply temperature bounds after the gas model, amount and process.
  const temperatures = {};
  for (const key of Object.keys(demo.params)) {
    if (!options.has(key)) continue;
    if (!demo.stats && !demo.system && temperatureKeys.includes(key)) {
      const value = setting(key, options.get(key));
      if (Number.isFinite(value)) temperatures[key] = value;
      continue;
    }
    try { run.set({ [key]: setting(key, options.get(key)) }); }
    catch (e) { if (!(e instanceof RangeError)) throw e; }
  }
  if (hasGas() && options.get("plot") === "spectrum" && !options.has("colour")) temperatures.colour = "blackbody";
  run.set(temperatures);
  // The settings came one by one. The engine starts with all of them.
  if (run.frame.live) {
    run.frame.live.push();
    run.seek(run.frame.live.t);
  }
  if (run.frame.going) { run.frame.going.restart(); run.seek(0); }
  if (turnable() && options.has("depth")) {
    depth = options.get("depth") !== "flat";
    const perspective = ["perspective","3d"].includes(options.get("depth"));
    const free = options.get("rotate") === "on" || (!options.has("rotate") && options.get("depth")==="3d");
    camera = depth && (perspective || free || options.has("yaw") || options.has("pitch"))
      ? cameraState(options.get("yaw"), options.get("pitch"), perspective, free) : undefined;
  }
  if (options.has("labels")) labelling = options.get("labels");
  else if (labelled !== demo.name) labelling = labelsAtFirst(demo.name);
  labelled = demo.name;
  const curves = Object.keys(traces).filter(key => options.get("curves")?.split(",").includes(key));
  if (curves.length) shown = curves;
  if (Object.hasOwn(windows,options.get("span") ?? "")) span = options.get("span");
  if (options.has("seconds")) seconds = withinSeconds(Number(options.get("seconds"))) ?? seconds;
  if (Object.hasOwn(mapAxes,options.get("across") ?? "")) across = options.get("across");
  if (Object.hasOwn(mapAxes,options.get("up") ?? "")) upward = options.get("up");
  if (upward === across) [across,upward] = across === "hotT" ? ["load","hotT"] : [across,"hotT"];
  if (Object.hasOwn(energies,options.get("energy") ?? "")) potential = options.get("energy");
  const held = options.has("keep") && keptFrom(options.get("keep"),run.demo);
  if (held) try { const other = galleryRun(run.demo,held); if (other.params.dim === run.params.dim) keptRuns.set(detail ? burner.name : demo.name,{ params:other.params, path:other.frame.path }); } catch (e) { if (!(e instanceof RangeError)) throw e; }
  // What was kept here before may have been in the other number of dimensions.
  if (keptRuns.has(demo.name) && keptRuns.get(demo.name).params.dim !== run.params.dim) keptRuns.delete(demo.name);
  if (options.has("overlay")) overlay = options.get("overlay") === "on";
  if (demo.name === "lattice" && options.has("grid")) {
    run.frame.restore(options.get("grid"),Number(options.get("origin")),Number(options.get("epoch")));
  }
  handSteps = demo === first ? options.get("steps") ?? "" : "";
  run.frame.hand?.open(handSteps);
  const t = Number(options.get("t"));
  if (run.recording) {
    run.recording.open(options);
    run.seek(run.t);
  } else run.seek(demo === gas ? 1 : options.has("t") && Number.isFinite(t) && !noTransfer() ? t : run.frame.hand ? run.end : 0);
  if (detail) {
    demo = burner;
    panels.set(brayton, { plot: options.get("cyclePlot") === "pv" ? "pv" : "ts", showPlot: options.get("cycleView") === "plot" });
  }
  const request = options.get("plot");
  const motor = demo === machine, cycle = !demo.stats && demo !== temperature && demo !== first && demo !== gas;
  const plots = demo.running ? [...demo.running.plots,...demo.plots] : demo.plots ?? (motor ? ["pv", "ts", "potential", "lost", "flywheel"] : ["pv", ...(demo === first ? ["energy"] : []), "speeds", "spectrum"]);
  if (demo === engine) plots.push("ts", "potential", "lost");
  if (hasGas() && run.params.model !== "ideal") plots.push("corrections");
  plot = plots.includes(request) ? request : defaultPlot();
  $("main").classList.toggle("still", options.get("motion") === "off");
  const animate = !reduced.matches && options.get("motion") !== "off";
  motion = withParticles() && animate;
  // Saved links name a precise frame, including t=0. Leave it still.
  const autoplay = demo === temperature || demo.waits ? options.get("play")==="on" : options.get("play")!=="off";
  playing = hasPath() && !run.frame.hand && !noTransfer() && autoplay && animate && !options.has("t");
  loop = options.has("loop") ? options.get("loop") === "on" : cycle;
  newSample();
  root.classList.toggle("embed", options.get("embed") === "1");
  positionControls();
  workbench.open(options);
  present(plots, options.has("view") ? options.get("view") === "plot" : !!request && plot !== "pv");
  window.scrollTo(0, 0);
}

function present(plots, showPlot) {
  const motor = demo === machine;
  $("#brayton-mode").hidden = run.demo !== brayton;
  $("#burner-ports").hidden = $("#fuels").hidden = demo !== burner;
  $("#cycle-panel").setAttribute("aria-pressed", demo === brayton);
  $("#burner-panel").setAttribute("aria-pressed", demo === burner);
  document.title = demo.title + " · ThermoKit";
  $("h1").textContent = demo.title;
  $("#line").textContent = demo.line;
  $("#timeline").hidden = !hasPath();
  $("main").classList.toggle("machine", !hasGas());
  $("main").classList.toggle("system", !!demo.system);
  $("main").classList.toggle("contact", demo === temperature);
  $("main").classList.toggle("stats", !!demo.stats);
  $("main").classList.toggle("inspect", !!demo.inspect);
  $("#loop").hidden = !hasPath() || !!run.recording;
  showSpeed();
  const modes = labelModes(demo.name);
  $("#label-choice").hidden = !modes.length;
  $("#labels").innerHTML = ticksOf(modes);
  showLabelling();
  // The engines have many buttons under the picture, so theirs is with the settings.
  (modes.length ? $("#settings") : $(".transport .buttons")).append($("#reset"));
  $("#live").hidden = $("#record-bar").hidden = !run.recording;
  $("#leg").hidden = !!run.recording;
  $("#scenarios").hidden = demo !== temperature;
  time.setAttribute("aria-label",demo === temperature ? "Progress towards thermal equilibrium" : "Position on path");
  time.removeAttribute("aria-valuetext");
  time.step = demo.stats ? demo.clock.step : 0.001;
  if (demo.stats) time.setAttribute("aria-label",demo.clock.unit);
  for (const [id,step,corner] of [["previous","Initial state","Previous corner"],["next","Jump to equilibrium","Next corner"]]) {
    const button = $("#"+id);
    button.title = demo.stats ? (id==="previous" ? "Previous step" : "Next step") : demo === temperature ? step : corner;
    button.setAttribute("aria-label",button.title);
  }
  const other = $("#try a");
  other.hidden = demo !== engine && demo !== machine && !fourStroke() && !demo.propulsion && !demo.steady;
  if (demo === engine) {
    other.href = "#engines";
    other.textContent = "Explore a crank and flywheel in Otto & Diesel";
  } else if (fourStroke()) {
    other.textContent = "Compare with ideal Otto and Diesel cycles";
  } else if (demo.name === "staged-combustion" || motor || demo.steady) {
    other.href = "#four-stroke";
    other.textContent = "See four-stroke petrol and diesel combustion";
  } else if (demo.propulsion) {
    other.href = "#staged-combustion";
    other.textContent = "Explore staged combustion in a rocket";
  }
  for (const button of document.querySelectorAll(".views [value]")) button.hidden = demo.stats || !plots.includes(button.value);
  statViews(demo, key => { plot = key; view(true); render(); }, change);
  $("#cycles").hidden = !motor && !fourStroke();
  $("#fire").hidden = !fourStroke();
  if (motor || fourStroke()) {
    $("#cycles").setAttribute("aria-label",demo.params.cycle.label);
    document.querySelectorAll("#cycles button").forEach((button,i) => {
      [button.value,button.textContent] = demo.params.cycle.options[i];
    });
  }
  projection();
  $("#drive").hidden = demo.name !== "stirling";
  // Only a running Stirling engine has these, and syncModel() shows them for it.
  for (const id of ["physics-choice","kicker","stop-wheel","settle","span-choice","across-choice","potential-choice","challenge","records"]) $("#"+id).hidden = true;
  showGoals();
  $("#wheel-view").textContent = demo.name === "stirling" ? "Speed" : "Flywheel";
  $("#phases").hidden = !demo.phases && !motor;
  document.querySelectorAll("#phases button").forEach((b, i) => {
    b.textContent = (demo.phases ?? ["Compress","Heat","Expand","Cool"])[i];
  });
  $("#motion").hidden = !withParticles();
  $("#heat-controls").hidden = !hasGas();
  $("#dim").hidden = !withParticles();
  const cube = $('#dim [value="3"]');
  cube.textContent = demo === temperature ? "3D (isometric)" : "3D";
  cube.title = demo === temperature ? "Three-dimensional gases in isometric cells" : "Three-dimensional gas in a cylinder";
  if (demo === temperature) $("#dim").append(cube);
  else $("#dim").prepend(cube);
  $("#chamber-view").textContent = demo.stats ? demo.stageLabel : demo === temperature ? "Gases" : demo.steady ? "Chamber" : demo.propulsion || fourStroke() ? "Engine" : demo.system ? "Machine" : motor ? "Engine" : "Chamber";
  $(".balance h2").textContent = "Energy balance";
  $(".balance span").textContent = "ΔU = Q − W";
  $(".numbers p").textContent = "Heat in and work done by the gas are positive.";
  $("#related").hidden = !motor;
  view(showPlot);
  time.min = 0;
  time.max = run.recording ? 0 : run.end;
  syncModel();
  controls();
  render();
}

// The plots of the engine race name the engines too.
$("#chart").addEventListener("click",event => { const it = event.target.closest("[data-entrant]"); if (it) change({ pick:it.dataset.entrant }); });
function braytonPanel(next, station) {
  if (next === demo) return;
  panels.set(demo, { plot, showPlot: $(".stage").classList.contains("show-plot") });
  demo = next;
  const previous = panels.get(next);
  plot = previous?.plot ?? defaultPlot();
  if (station) {
    playing = false;
    run.seek(station);
  }
  present(demo.plots, station ? true : previous?.showPlot ?? false);
}
$("#burner-in").onclick = () => braytonPanel(brayton, 1);
$("#burner-out").onclick = () => braytonPanel(brayton, 2);
onPick($("#fuels"),fuel => change({ fuel }));
$("#cycle-panel").onclick = () => braytonPanel(brayton);
$("#burner-panel").onclick = () => braytonPanel(burner);

function controls() {
  if (demo.stats) { statControls(demo,change); return sync(); }
  $("#controls").innerHTML = Object.entries(demo.params).map(([key, p]) => {
    if (key === "dim" || key === "cycle" || key === "drive" || key === "physics") return "";
    const row = { id:key, wrapper:key+"-control", label:p.label, help:helps[demo.name] ? key : "" };
    if (!demo.system && temperatureKeys.includes(key)) return numberRow({ ...row, step:p.step, unit:"K", says:p.label+" in kelvin", data:` data-temperature="${key}"`, most:travel,
      note:key === "cold" ? "<small>The hot reservoir stays at least 5 K warmer and at most six times as hot.</small>" : "" });
    if (p.kind === "choice" && demo.buttons) return buttonRow({ ...row, options:p.options.map(([value,name]) => [value,shortNames[key]?.[value] ?? name,name]) });
    if (p.kind === "choice") return menuRow({ ...row, options:p.options });
    const held = { load:["bulb-new","New bulb","Put in a new light bulb"], friction:["brake-on","Brake","Hold to press a pad on the wheel"], hotFilm:["flame-on","Add heat","Hold to heat the hot side further. Careful with glass"], coldFilm:["ice-on","Remove heat","Hold to chill the cold side further. Careful with glass"] }[key];
    const beside = key === "push" ? `<button id="kick" type="button" data-quiet title="Flick the wheel. A heavy wheel gains less from it">Kick</button>`
      : held && demo.name === "stirling" ? `<button id="${held[0]}" type="button" data-hold title="${held[2]}">${held[1]}</button>${held[0] === "flame-on" ? `<span id="heat-hint" class="hint" role="status" hidden>${hintMarkup("Or hold this until it turns")}</span>` : ""}` : "";
    return sliderRow({ ...row, min:p.min, max:p.max, step:p.step, beside });
  }).join("");
  if (!hasGas()) return sync();
  $("#b-control").insertAdjacentHTML("afterend", '<dl id="coefficients" aria-label="Virial coefficients"></dl>');
  if (!$("#colour-control output")) $("#colour-control>div").insertAdjacentHTML("beforeend", '<output for="colour"></output>');
  $("#colour-control output").innerHTML = "<span></span> K";
  $("#colour-control output").setAttribute("aria-live", "off");
  $("#colour-control").insertAdjacentHTML("beforeend", `
    <input id="thermal-key" type="range" min="0" max="${travel}">
    <div id="thermal-labels"><span><span></span> K</span><label for="thermal-key"></label><span><span></span> K</span></div>
    <small id="stability" hidden></small>
    <div id="blackbody-key" hidden>
      <span></span>
      <div id="references">
        ${[["Room", 300], ["Lamp", 2700], ["Sun", 5800], ["Hot star", 20000]].map(([label, T]) =>
          `<button data-kelvin="${T}" style="--swatch:rgb(${blackbodyRGB(T)})">${label}<small>≈${T} K</small></button>`).join("")}
      </div>
      <span class="hue-note"></span>
    </div>`);
  $("#references").onclick = event => {
    const button = event.target.closest("button");
    if (!button) return;
    playing = false;
    change(referenceSetting(run, Number(button.dataset.kelvin)));
  };
  $("#thermal-key").onpointerdown = () => {
    playing = false;
    playback();
  };
  sync();
}

function syncModel() {
  if (demo.stats) { stage.classList.remove("blackbody","free"); return; }
  const p = run.params;
  press($("#dim"),p.dim);
  $("#correction-view").hidden = !hasGas() || p.model === "ideal";
  $("#plot-view").textContent = demo.system && !fourStroke() ? "P–v" : p.dim === "2" ? "P–A" : "P–V";
  $("#plot-view").title = demo.system && !fourStroke() ? "Pressure and specific volume" : p.dim === "2" ? "Pressure and area" : "Pressure and volume";
  $("#switch").textContent = demo.system ? "T–s" : "T–S";
  if (plot === "corrections" && p.model === "ideal") {
    plot = "pv";
    view(true);
  }
  stage.setAttribute("aria-label", demo === temperature ? p.dim + "D helium and argon in thermal contact" : demo.system ? demo.title + " schematic" : demo === machine ? "Piston, connecting rod, crank and flywheel"
    : p.dim === "2" ? "Planar gas with line pressure gauge and area scale"
    : "Cylindrical gas chamber with pressure gauge and volume scale");
  if (run.frame.hand) stage.setAttribute("aria-label",stage.getAttribute("aria-label")+". The up and down arrow keys move the piston");
}

function sync() {
  syncControls();
  for (const slider of document.querySelectorAll('#controls input[type=range]:not(#thermal-key)')) fillTrack(slider);
}

function syncControls() {
  const p = run.params;
  navigate(demo, p);
  if (demo.stats) return statSync(run);
  if (demo === temperature) {
    [...$("#scenarios").children].forEach((button,i) => {
      button.setAttribute("aria-pressed",Object.entries(scenarios[i][1]).every(([k,v])=>v===p[k]));
    });
  }
  if (demo.name === "stirling") {
    const gamma = cranked(p.drive);
    press($("#drive"),p.drive);
    $("#lead-control label").textContent = p.drive === "syringes" ? "Hot piston lead" : "Displacer lead";
    const sides = settingKeys(p.drive)?.slice(0,2) ?? ["hot","cold"], back = p[sides[1]] > p[sides[0]];
    sides.forEach((key,i) => { $("#"+key+"-control label").textContent = sideName(cranked(p.drive) ? p.drive : "gamma",i+1,back); });
    for (const key of given) { const on = !!game && !game.over; $("#"+key).disabled = on; $("#"+key+"-control").classList.toggle("given",on); }
    $("#challenge").hidden = $("#records").hidden = !run.frame.live;
    $("#line").textContent = p.drive === "syringes" ? "Two glass syringes, a tube with steel wool in it and a wheel. Heat one syringe and the air turns the crank." : p.drive === "pancake" ? "A hot drink can run this one. The wide displacer moves the air between the plates, and the small piston turns the wheel." : gamma ? "Both rods turn one flywheel. Drag it to compare the displacer and the power piston." : demo.line;
    $("#wheel-view").hidden = p.drive === "pistons";
    $("#wheel-view").textContent = run.frame.live ? "Time" : "Speed";
    $("#switch").hidden = gamma;
    const real = !!run.frame.live;
    $("#strokes-view").hidden = !gamma || real;
    $("#torque-view").hidden = $("#map-view").hidden = $("#kicker").hidden = $("#stop-wheel").hidden = $("#settle").hidden = !real;
    $("#loop").hidden = real;
    showSpeed();
    $("#physics-choice").hidden = !gamma;
    press($("#physics"),p.physics);
    $("#across").value = across;
    $("#upward").value = upward;
    document.querySelectorAll("#phases button").forEach((b,i) => {
      b.textContent = gamma ? (90*i)+"°–"+(90*i+90)+"°" : demo.phases[i];
    });
    if ((p.drive === "pistons" && plot === "flywheel") || (gamma && plot === "ts") || ((!gamma || real) && plot === "strokes") || (!real && ["torque","map"].includes(plot))) {
      plot = "pv";
      view(false);
    }
  }
  if (demo.running) {
    // What only the running machine has comes and goes with it.
    const going = !!run.frame.going, { plots } = demo.running;
    for (const button of document.querySelectorAll(".views [value]")) if (plots.includes(button.value)) button.hidden = !going;
    $("#loop").hidden = going;
    if (run.demo === brayton) $("#brayton-mode").hidden = going; // the close-up of the burner is a steady one
    if (!going && plots.includes(plot)) { plot = demo.plots[0]; view($(".stage").classList.contains("show-plot")); }
    showSpeed();
  }
  const { name, unit } = units(run.frame.gas.dim);
  for (const [key, spec] of Object.entries(demo.params)) {
    if (key === "dim" || key === "cycle" || key === "drive" || key === "physics") continue;
    const el = $("#" + key);
    const wrapper = el.closest(".control");
    wrapper.hidden = spec.when && !spec.when(p);
    if (spec.kind === "choice" && demo.buttons) { press(el,p[key]); continue; }
    el.value = p[key];
    if (!demo.stats && !demo.system && temperatureKeys.includes(key)) {
      const bounds = temperatureRange(run, key);
      el.min = bounds.min;
      el.max = bounds.max;
      const slider = $("#" + key + "-slider");
      slider.value = positionAt(p[key], bounds);
      slider.setAttribute("aria-valuetext", p[key] + " K");
      continue;
    }
    if (spec.kind !== "range") continue;
    if (key === "crossfeed") wrapper.querySelector("label").textContent = {
      full: "Crossfeed from each pump", fuel: "Oxygen to preburner", oxidiser: "Fuel to preburner",
    }[p.variant];
    if (key === "volume") wrapper.querySelector("label").textContent = name;
    if (key === "expansion") wrapper.querySelector("label").textContent = name + " ratio";
    if (key === "b") wrapper.querySelector("label").textContent = "Excluded " + name.toLowerCase() + " b";
    const suffix = { volume: unit, a: "J·" + unit + "/mol²", b: unit + "/mol" }[key] || spec.unit;
    const value = key === "push" ? pushWords(p) : num(p[key], spec.step < 0.1 ? 2 : spec.step < 1 ? 1 : 0) + " " + suffix;
    wrapper.querySelector("output").textContent = value;
    el.setAttribute("aria-valuetext", value);
  }
  if (demo === burner) {
    press($("#fuels"),p.fuel);
    const { states } = run.frame.path;
    $("#burner-in").textContent = "Inlet · " + Math.round(states[1].T) + " K";
    $("#burner-out").textContent = "Outlet · " + Math.round(states[2].T) + " K";
  }
  stage.classList.toggle("free", demo === gas && p.kind !== "isochoric" || !!run.frame.hand);
  if (hasPath()) time.max = run.recording ? time.max : run.end;
  if (demo.buttons && $("#thermal-key")) $("#thermal-key").hidden = $("#thermal-labels").hidden = $("#references").hidden = !!run.frame.hand;
  stage.classList.toggle("blackbody", p.colour === "blackbody");
  if (demo === machine || fourStroke()) {
    const diesel = p.cycle === "diesel";
    if (fourStroke()) {
      $("#fire").textContent = diesel ? "Injection" : "Spark";
      $("#fire").title = diesel ? "Pause at the start of fuel injection" : "Pause when the spark fires";
      $("#fire").disabled = $("#advance").disabled = $("#duration").disabled = p.heat===0;
      $("#advance-control label").textContent = diesel ? "Injection advance" : "Spark advance";
      $("#try a").href = "#engines?cycle="+(diesel ? "diesel" : "otto");
    } else {
      $("#related").href = $("#try a").href = "#four-stroke?cycle="+(diesel ? "diesel" : "petrol");
    }
    press($("#cycles"),p.cycle);
    return;
  }
  if (demo.system) return;
  const limited = demo === engine ? "hot" : "startT";
  const floor = temperatureRange(run, limited).min;
  $("#stability").hidden = floor === demo.params[limited].min;
  $("#stability").textContent = `Attraction sets a ${floor} K minimum for ${demo === engine ? "the hot reservoir" : p.kind === "isochoric" ? "both temperatures" : "the initial temperature"} to keep the gas stable.`;
  const blackbody = p.colour === "blackbody";
  $("#blackbody-key").hidden = !blackbody;
  $("#colour").setAttribute("aria-describedby", blackbody ? "blackbody-key" : "thermal-labels");
}

for (const [label,settings] of scenarios) {
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = () => change(settings);
  $("#scenarios").append(button);
}

function change(settings) {
  if (demo === temperature && !settings.dim) {
    playing = false;
    run.seek(0);
  }
  const t = run.t;
  if (hasGas() && settings.dim && settings.dim !== run.params.dim) { newSample(); keptRuns.delete(demo.name); }
  const outcome = run.set(settings);
  if (outcome === "fresh" && run.frame.hand) {
    run.frame.hand.open(handSteps);
    run.seek(run.end);
  }
  if (run.frame.hand) run.frame.hand.asleep = false;
  if (demo.stats) {
    // A new preparation has its partition back in place, so wait for Play again.
    if (demo.waits && outcome==="fresh") playing = false;
    if (demo.solid) projection();
    if (demo.name==="lattice" && settings.start && outcome!=="fresh") run.reset();
    if (demo.keepTime && outcome==="fresh" && t<=demo.clock.end) run.seek(t);
    sync();
    render();
    return;
  }
  if (["dim", "model", "a", "b", "colour"].some(k => k in settings)) syncModel();
  // A running engine knows where it is. Another starting push begins its run again.
  const { going } = run.frame;
  if (demo.running && settings.mode) {
    plot = defaultPlot();
    view($(".stage").classList.contains("show-plot"));
    playing = !reduced.matches;
    playback();
  }
  if (!run.frame.hand) run.seek(run.frame.live ? run.frame.live.t : going ? going.t : t);
  sync();
  render();
  tryGoals();
}

const joules = value => `${num(value)} J`;
// What a path by hand has come to, under the cylinder.
function handWords(hand, unit) {
  const { gas, loop, goal, leaky, otherWay, start } = hand, other = hand.t === hand.end && otherWay;
  if (hand.under === "sudden") return "All at once: not in equilibrium until the piston stops";
  if (other) {
    const way = other.sudden ? "Grain by grain" : "All at once", instead = other.sudden ? "all at once" : "grain by grain";
    return other.W > 0 ? `${way} the gas did ${joules(other.mine)} of work. It would have been ${joules(other.W)} ${instead}.` : `${way} it took ${joules(-other.mine)} of work. It would have been ${joules(-other.W)} ${instead}.`;
  }
  const clock = leaky ? `Room ${num(start.T)} K · ${num(hand.seconds)} s · ` : "";
  if (!hand.there) return clock+(loop ? hand.end ? `Back to ${num(goal.V)} ${unit} at ${num(goal.T)} K` : "Go round and come back to the circle" : `Aim for ${num(goal.V)} ${unit} at ${num(goal.T)} K`);
  if (!loop) return "You are there. ΔU is the same as on the other two paths.";
  return Math.abs(gas.W) < .05 ? "Back at the start, by the way you came: a loop with no area does no work." : gas.W > 0 ? `Back at the start: ΔU = 0, and ${joules(gas.W)} of heat became work.` : `Back at the start: ΔU = 0, and ${joules(-gas.W)} of work left as heat.`;
}
const legNames = { sudden:"Load at once", leaky:"Leaky walls" };
const percent = x => `${num(100*x)}%`;
function loopTable(hand) {
  const { hot, cold, W, share, limit } = hand.balance, closed = hand.there;
  const row = (name,value) => `<tr><td>${name}</td><td>${value}</td></tr>`;
  return `<h2>${closed ? "Your cycle" : "Your cycle so far"}</h2><table><tbody>${row("Heat in",joules(hot))}${row("Heat out",joules(cold))}${row("Net work by the gas",joules(W))}
    ${closed && share !== null && limit !== null ? row("Share of the heat that became work",percent(share))+row("Carnot’s limit for these temperatures",percent(limit)) : ""}</tbody></table>
    <p>${closed ? W > .05 ? "You have built an engine. No engine between the hottest and the coldest temperature that you reached can beat Carnot’s limit." : W < -.05 ? "You have built a heat pump: work goes in, and more heat comes out than went in." : "No area, no work. Come back by another way."
      : "Once you are back at the start ΔU is zero, so the heat that stayed behind is the work: the area inside your loop."}</p>`;
}
const key = legendKey;
const wheelKey = p => {
  const small = tabletop(p.drive), least = p.drive === "syringes" ? demo.params.lid.min : demo.params.disc?.min;
  const light = "Light wheel · " + (small ? least+" kg·cm²" : "0.04 kg·m²");
  return (small ? (p.drive === "syringes" ? p.lid : p.disc) === least : p.inertia === 0.04) ? key("", light) : key("", "Selected wheel") + key("alternate", light);
};
function details(frame) {
  describe(frame);
  if (!sharedPlot(demo.name,plot)) return;
  $("#legend").innerHTML = energyKeys(demo.name,frame.path,plot,key);
  if (plot !== "ts") $("#try p").textContent = plot === "lost" ? lostQuestion[demo.name] : energyQuestion(potential,frame.path.dome);
}
// The keys under the plots of a machine that runs by itself.
const runningKeys = () => Object.fromEntries(Object.entries(demo.running?.legends ?? {}).map(([name,keys]) => [name,keys.map(([type,label]) => key(type,label)).join("")]));
function describe({ kind, path, other, gas: state, leg }) {
  const { params: p } = run;
  const { name, unit, symbol } = units(state.dim);
  $("#compare").hidden = demo === gas;
  if (demo.system) {
    if (demo === temperature) {
      $("#caption").textContent = state.ta===state.tb ? "Thermal equilibrium · no net heat" :
        run.t===0 && !playing ? "Sealed cells · ready to connect" : "Heat flows from "+(state.ta>state.tb ? "helium to argon" : "argon to helium");
      $("#legend").innerHTML = plot==="equilibrium" ? key("dot","Start")+key("","Transfer")+key("cold","Maximum")
        : key("","Helium")+key("alternate","Argon")+(plot==="atoms" ? key("dot","RMS speed") : "Tangents show 1/T");
      $("#compare").innerHTML = systemSummary(demo, run.frame);
      $("#try p").textContent = prompts[plot];
      return;
    }
    if (fourStroke()) {
      $("#caption").textContent = state.phase;
      $("#legend").innerHTML = plot==="timing"
        ? (path.heat ? key("",path.diesel?"Injection":"Spark")+key("area","Burn interval") : "Fuel off")
        : key("cold","Compression")+key("","Power")+key("boundary","Gas exchange");
      $("#compare").innerHTML = systemSummary(demo,run.frame);
      $("#try p").textContent = demo.prompt;
      highlightPhase(leg);
      return;
    }
    if (demo.name === "race") {
      $("#caption").textContent = raceCaption(path,run.t);
      $("#legend").innerHTML = plot === "split" ? key("","Work")+key("grey","Lost to entropy")+key("cold","Waste of a perfect engine") : key("",upper(p.pick))+key("grey","The others")+key("boundary","Carnot limit");
      $("#compare").innerHTML = systemSummary(demo,run.frame);
      $("#try p").textContent = demo.name === "race" ? racePrompts(run.params)[plot] ?? demo.prompt : demo.prompt;
      highlightPhase(leg);
      return;
    }
    if (demo.name === "vortex") {
      $("#caption").textContent = run.t === run.end ? "Both outlets at 1 bar" :
        ["Tangential inlet", "Swirling flow", "Outer flow leaves", "Core flows back"][leg];
      $("#legend").innerHTML = plot === "cooling" ? "If the cold stream warms to the inlet temperature"
        : key("", "Hot") + key("cold", "Cold") + key("boundary", "Inlet");
      $("#compare").innerHTML = systemSummary(demo, run.frame);
      $("#try p").textContent = demo.prompt;
      highlightPhase(leg);
      return;
    }
    if (demo.propulsion) {
      const rocket = demo.name === "staged-combustion";
      const action = rocket ? ["Pressure rises", "Partial combustion", "Shaft work to pumps", "Combustion and expansion"]
        : ["Air enters at flight speed", "Air slows and pressure rises", path.heat ? "Heat added" : "Burner off", "Gas accelerates"];
      $("#caption").textContent = run.frame.going ? demo.running.captionOf(run.frame.going) : run.t === run.end ? "Exhaust leaves the nozzle" : action[leg];
      $("#legend").innerHTML = {
        ...runningKeys(),
        routing: key("", "From fuel") + key("cold", "From oxygen") + key("dot", "Stage"),
        release: key("cold", "Preburn") + key("", "Main chamber"),
        energy: "The two bands add to stagnation enthalpy",
        pressure: key("", "Static pressure") + key("alternate", "Total pressure"),
      }[plot];
      highlightPhase(leg);
      $("#compare").innerHTML = systemSummary(demo, run.frame);
      $("#try p").textContent = run.frame.going ? demo.running.prompt : demo.prompt;
      return;
    }
    if (run.frame.going) {
      $("#caption").textContent = demo.running.captionOf(run.frame.going);
      $("#legend").innerHTML = runningKeys()[plot] ?? key("","Heat in")+key("cold","Heat out")+key("dot","State now");
      $("#compare").innerHTML = systemSummary(demo, run.frame);
      $("#try p").textContent = demo.running.prompt;
      highlightPhase(leg);
      return;
    }
    if (path.real) {
      const { live } = run.frame, stopped = live.standing;
      $("#caption").textContent = stopped ? "Standing still" : upper(kind) + " · " + ["0–90°","90–180°","180–270°","270–360°"][leg];
      const info = systemSummary(demo, run.frame);
      if (!$("#powers")) $("#compare").innerHTML = '<h2></h2><dl id="powers"></dl><p></p>';
      const [title,,note] = $("#compare").children;
      if (title.textContent !== info.heading) title.textContent = info.heading;
      if (note.textContent !== info.note) note.textContent = info.note;
      showSwitches($("#powers"),info.rows,"power");
      $("#legend").innerHTML = plot === "flywheel" ? shown.map(name => `<span data-curve="${name}"><i style="border-color:var(${traces[name][2]})"></i>${traces[name][0]}<small></small></span>`).join("") : plot === "torque" ? key("","Air")+key("alternate","Friction and generator")
        : plot === "map" ? key("area","Starts and runs: brighter is faster")+key("sample","Only keeps running")+key("stops","Stops") : key("","Expansion")+key("cold","Compression")+(overlay && plot === "pv" ? key("book","Ideal cycle") : "")+"Dashed: perfect heat transfer";
      showRanges();
      $("#try p").textContent = plot === "map" ? "Tap the striped part, then press Stop and Kick. Does it start? Now run it hot, and cool it slowly into the same place."
        : plot === "torque" ? "Raise the generator load. Where do the torques meet now? Which load gives the most electricity?"
        : "Press Steady speed. Then lower the hot side a little at a time until the engine stops. How hot must it be to start again?";
      highlightPhase(leg);
      return;
    }
    if (cranked(path.drive)) {
      $("#caption").textContent = run.t === run.end ? "Revolution complete" : upper(kind) + " · " + ["0–90°","90–180°","180–270°","270–360°"][leg];
      $("#compare").innerHTML = systemSummary(demo, run.frame);
      $("#legend").innerHTML = plot === "flywheel" ? wheelKey(p) : plot === "strokes" ?
        (p.drive === "syringes" ? key("", "Hot piston") + key("alternate", "Cold piston") : key("", "Displacer") + key("alternate", "Power piston")) : key("","Expansion") + key("cold","Compression");
      $("#try p").textContent = plot === "flywheel" ? "Increase the inertia. Does it change the work per turn or the speed variation?"
        : "Change the "+(p.drive === "syringes" ? "hot piston" : "displacer")+" lead. Compare the timing in Motion with the area of the P–v loop.";
      highlightPhase(leg);
      return;
    }
    const phase = demo.phases?.[leg];
    const status = path.dome ? state.phase : demo.name === "brayton"
      ? ["Work in","Heat in","Work out","Heat out"][leg] : upper(kind);
    $("#caption").textContent = demo.steady ? "Complete combustion · 1 kg dry air"
      : run.t === run.end ? "Cycle complete" : phase + " · " + status;
    if (path.dome) {
      const readout = document.createElement("span");
      readout.className = "outlet-reading";
      const name = demo.name === "rankine" ? "Turbine" : "Valve";
      readout.textContent = name + " exit · " + (outletLiquid(path)*100).toFixed(1) + "% liquid";
      $("#caption").append(readout);
    }
    $("#compare").innerHTML = systemSummary(demo, run.frame);
    $("#try p").textContent = demo.prompt;
    if (plot === "flywheel") {
      $("#legend").innerHTML = wheelKey(p);
      $("#try p").textContent = "Increase the inertia. Watch the speed swing shrink while the work per cycle stays the same.";
      highlightPhase(leg);
    } else if (demo.steady) {
      $("#legend").innerHTML = plot === "products" ? "Mass of each product · 1 kg full scale"
        : key("", "Methane") + key("cold", "Hydrogen") + key("dot", "Selected fuel");
    } else {
      $("#legend").innerHTML = key("", "Heat in") + key("cold", "Heat out")
        + key("grey", "Other legs") + (path.dome ? key("boundary", "Saturation") : "");
      highlightPhase(leg);
    }
    return;
  }
  if (demo === gas) {
    $("#line").textContent = {
      isochoric: "The piston is locked. Tap or hold the burner or ice and watch the pressure.",
      isothermal: "Tap or hold the burner or ice, or drag the piston. Why does the temperature stay fixed?",
      isobaric: "Tap or hold the burner or ice. Watch the piston move at constant pressure.",
      adiabatic: "The gas is insulated. Drag the piston to change the temperature.",
    }[kind];
    const law = { isothermal: "T fixed", isochoric: symbol + " fixed", isobaric: "P fixed", adiabatic: "No heat transfer" }[kind];
    $("#caption").innerHTML = `<strong>${upper(kind)}</strong><span>${law}</span>`;
    $("#legend").innerHTML = key("", upper(kind)) + key("dot", "Initial state") + (kind === "isochoric" ? "" : key("area", "Work"));
    $("#try p").textContent = {
      isothermal: `Halve the ${name.toLowerCase()} from 16 ${unit} to 8 ${unit}. What happens to the pressure? Expand back to 16 ${unit} and check the energy balance.`,
      isochoric: `With the piston locked at 16 ${unit}, raise the temperature by 100 K. How much heat does that take in 2D and in 3D?`,
      isobaric: `Expand from 16 ${unit} to 32 ${unit}. The pressure stays fixed. How much of the heat supplied goes into work?`,
      adiabatic: `Compress to 8 ${unit}, then switch between 2D and 3D. Which gas gets hotter for the same compression ratio?`,
    }[kind];
  } else if (demo === first) {
    const { hand } = run.frame, names = Object.fromEntries(demo.params.route.options), [b,c] = run.frame.both;
    $("#caption").textContent = hand ? handWords(hand,unit)
      : `${run.t === run.end ? "Final state" : upper(kind)} · ${names[p.route]}`;
    $("#legend").innerHTML = (plot === "energy" ? key("","Q")+key("work","W")+key("stored","ΔU")+(hand?.loop ? "" : "Dashed: "+(hand ? names.heat.toLowerCase() : "the other path"))
      : key("", hand ? "Your path" : "This path") + (hand?.loop ? "" : key("alternate", hand ? "Ready-made paths" : "Other path")) + key("area work", hand?.loop && hand.there ? "Net work" : "Work so far") + (hand ? key("dot",hand.loop ? "Start" : "Goal") : "")
      + (hand?.otherWay && run.t === run.end ? key("dotted", hand.otherWay.sudden ? "All at once" : "Grain by grain") : ""));
    const rows = [["heat",b],["expand",c],...(hand ? [["hand",{ ...state, Q:state.Q }]] : [])];
    $("#compare").innerHTML = hand?.loop ? loopTable(hand) : `<h2>${hand ? "Three ways to the same state" : "Complete paths"}</h2><table><thead><tr><th>Path</th><th>Q (J)</th><th>W (J)</th><th>ΔU (J)</th></tr></thead>
      <tbody>${rows.map(([name,r]) => `<tr class="${name === p.route ? "active" : ""}"><td>${names[name]}${name === "hand" && !hand.there ? " so far" : ""}</td><td>${num(r.Q)}</td><td>${num(r.W)}</td><td>${num(r.dU)}</td></tr>`).join("")}</tbody></table>
      <p>ΔU depends only on the two ends. Q and W both differ by ${joules(Math.abs(b.W - c.W))} between the ready-made paths, the area between them on the plot.</p>`;
    $("#try p").textContent = hand?.loop ? "Come back to where you started. Heat the gas while it is small and cool it while it is large. How much of the heat becomes work? Then go round the other way."
      : hand && p.walls === "leaky" ? "Pull the piston out with a jerk, then push it back and pull it out slowly. Which stroke stays close to the isotherm?"
      : hand && p.heating === "free" ? "Halve the load all at once, press Previous corner, then do it grain by grain. Which way does the gas do more work?"
      : hand ? "Reach the goal with as little heat as you can. How much work did the gas do? Then press Play to see your path again."
      : plot === "energy" ? "Point at the plot to read all three. The gap between Q and ΔU is W. Where do the dashed lines meet the solid ones?"
      : "Stop at the first corner, then switch paths. Compare the bands so far. Step to the end: ΔU has come to the same level, whichever way you went.";
  } else if (demo === machine) {
    const phase = ["Compression", "Heat in", "Expansion", "Heat out"][leg];
    const timing = kind === "isochoric" ? "Crank held for display" : "Slow motion";
    $("#caption").innerHTML = run.t === run.end ? "Cycle complete" : `<strong>${phase}</strong><span>${timing}</span>`;
    highlightPhase(leg);
    $("#legend").innerHTML = plot !== "flywheel"
      ? key("", "Heat in") + key("cold", "Heat out") + key("grey", "Adiabatic") + key("area", plot === "ts" ? "Net heat" : "Net work")
      : wheelKey(p);
    $("#compare").innerHTML = machineSummary({ path, other });
    $("#try p").textContent = plot === "flywheel"
      ? "Increase the flywheel inertia. How much does the speed swing shrink? Check whether the net work changes."
      : "Switch between Otto and Diesel. Which cycle does more work for the same heat input and compression ratio?";
  } else {
    const reversed = p.mode !== "engine";
    const percent = 100 * path.efficiency;
    const result = reversed ? `COP ${(p.mode === "fridge" ? path.copCooling : path.copHeating).toFixed(2)}` : `Efficiency ${percent < 1 ? percent.toPrecision(3) : num(percent)}%`;
    $("#caption").innerHTML = `<span>${p.hot} K ↔ ${p.cold} K</span><strong>${result}</strong>`;
    $("#legend").innerHTML = key("", "Hot") + key("cold", "Cold") + key("grey", "Adiabatic") + key("area", plot === "ts" ? "Net heat" : "Net work");
    $("#compare").innerHTML = `<h2>One full cycle · ${result}</h2><table><thead><tr><th>Hot reservoir</th><th>Cold reservoir</th><th>Work ${reversed ? "in" : "out"}</th></tr></thead>
      <tbody><tr><td>${joules(Math.abs(path.Qhot))} ${reversed ? "to" : "from"} hot</td><td>${joules(Math.abs(path.Qcold))} ${reversed ? "from" : "to"} cold</td><td>${joules(Math.abs(path.W))}</td></tr></tbody></table>
      <p>${reversed ? "The coefficient of performance divides heat " + (p.mode === "fridge" ? "removed from the cold reservoir" : "delivered to the hot reservoir") + " by work supplied." : "Efficiency is work output divided by heat taken from the hot reservoir."}</p>`;
    $("#try p").textContent = "Bring the reservoirs closer in temperature. How do the area of the loop and the efficiency change?";
  }
  if (plot === "speeds") {
    const law = state.dim === 2 ? "Rayleigh" : "Maxwell–Boltzmann";
    $("#legend").innerHTML = key("sample", particleCount(state.n) + " particles") + key("", law);
    $("#try p").textContent = demo === gas
      ? "Choose Isochoric and raise the temperature from 300 K to 1200 K. Which speeds double? Pause the particles to compare the sample with the curve."
      : "Step through the path. Compare the most probable speed (mode), mean and root mean square (RMS) as the gas heats and cools.";
  } else if (plot === "spectrum") {
    $("#legend").innerHTML = key("", "Planck curve") + key("visible", "Visible 380–780 nm");
    $("#try p").textContent = "Compare a lamp with the Sun. Drag the colour bar to double the temperature. What happens to the peak wavelength? Each curve is scaled to its own peak.";
  } else if (plot === "corrections") {
    $("#legend").innerHTML = key("", "Raises pressure") + key("cold", "Lowers pressure");
    $("#try p").textContent = "Z is the pressure divided by its ideal value. " + (p.model === "vdw"
      ? `Switch to the virial expansion. How well do its two positive terms approximate the correction for excluded ${name.toLowerCase()}?`
      : "Compare the two repulsive terms. How does their ratio change as the gas expands?");
  }
}

function highlightPhase(leg) {
  document.querySelectorAll("#phases button").forEach((button, i) => {
    button.setAttribute("aria-pressed", run.t !== run.end && leg === i);
  });
}
function playback() {
  $("#loop").setAttribute("aria-pressed", loop);
  const particles = motion ? "Pause particles" : "Animate particles";
  if ($("#motion").textContent !== particles) $("#motion").textContent = particles;
  const play = $("#play");
  play.disabled = $("#loop").disabled = noTransfer() || !!run.frame.hand && !run.end;
  time.disabled = run.recording ? run.recording.head===run.recording.start : noTransfer();
  $("main").classList.toggle("paused", !playing && !demo.steady);
  if (run.recording) {
    const {head,cursor} = run.recording;
    const live = $("#live"), following = playing && cursor===head;
    const status = following ? "Live" : "Go live";
    if (live.textContent !== status) live.textContent = status;
    live.disabled = following;
  }
  const start = demo === temperature ? (run.t===0 ? "Connect" : "Resume") : "Play";
  const label = playing ? "Pause" : run.end > 0 && run.t === run.end ? "Replay" : start;
  // Replacing the pressed SVG between pointerdown and pointerup cancels
  // the click. Keep the same target through every frame of a running lab.
  if (play.textContent !== label) play.innerHTML = icon(playing ? "pause" : "play") + label;
}

const widths = new SteadyWidths(), steadyState = new SteadyWidths(), steadyColour = new SteadyWidths(), steadyNumbers = new SteadyWidths();
const steady = (rows, path, sample) => widths.of(demo.name,rows,path,part => sample(run.end*part));

// Readings that draw their own curve against time. The buttons stay the same ones
// while the engine runs, so that a press is never lost.
const showSwitches = (list, rows, kind = "turn") => switchRows(list,rows,
  name => name === "ideal" ? { on:plot === "pv" && overlay, colour:"--trace-electric" } : { on:plot === "flywheel" && shown.includes(name), colour:traces[name][2] }, name => kind+":"+name);
for (const list of [$(".numbers"),$("#compare")]) list.addEventListener("click",event => {
  const trace = event.target.closest("[data-trace]")?.dataset.trace;
  if (!trace) return;
  if (trace === "ideal") {
    overlay = plot !== "pv" || !overlay;
    if (plot !== "pv") $("#plot-view").click();
    sync();
    return render();
  }
  // From another plot, a press goes to this one and adds the curve.
  if (plot !== "flywheel") {
    if (!shown.includes(trace)) shown = [...shown,trace];
    $("#wheel-view").click();
  } else if (!shown.includes(trace)) shown = [...shown,trace];
  else if (shown.length>1) shown = shown.filter(key => key !== trace);
  shown = Object.keys(traces).filter(key => shown.includes(key));
  render();
});
// With more curves than the plot has room for scales, each says its range in the list under it.
function showRanges() {
  const f = run.frame;
  if (!f.live || plot !== "flywheel") return;
  const ranges = shown.length>mostScales ? curvesOf({...f,span,seconds,shown}).curves : [];
  for (const item of document.querySelectorAll("#legend [data-curve] small")) {
    const curve = ranges.find(c => c.key === item.parentElement.dataset.curve), words = curve ? " "+rangeOf(curve) : "";
    if (item.textContent !== words) item.textContent = words;
  }
}
function showColour(T) {
  const blackbody = run.params.colour === "blackbody";
  const light = root.dataset.theme === "light";
  const rgb = particleRGB(T, run.params.colour, light);
  if (stage.dataset.theme === root.dataset.theme) stage.style.removeProperty("--particle");
  else stage.style.setProperty("--particle", `rgb(${particleRGB(T,run.params.colour,!light)})`);
  $("main").style.setProperty("--particle", `rgb(${rgb})`);
  if (blackbody) {
    const peak = peakMicrons(T);
    const region = peak > 0.78 ? "infrared" : peak < 0.38 ? "ultraviolet" : "visible";
    $(".hue-note").textContent = T < 900
      ? "The visible tail is very faint. Brightening it gives red."
      : "Colour combines all visible wavelengths. Brightness is normalised.";
    $("#blackbody-key span").textContent = `Peak wavelength ${peak.toPrecision(3)} µm · ${region}`;
  }

  const bar = $("#thermal-key");
  const { key, min, max, low, high, gradient } = temperatureScale(run, light);
  const name = { finalT: "final T", startT: "initial T", hot: "hot reservoir", cold: "cold reservoir" }[key];
  bar.value = positionAt(run.params[key], { min, max });
  if (blackbody) for (const button of document.querySelectorAll("#references button")) {
    const target = Number(button.dataset.kelvin);
    button.disabled = target < low - 1e-8 || target > high + 1e-8;
  }
  bar.style.backgroundImage = gradient;
  bar.setAttribute("aria-label", "Gas temperature via " + name);
  bar.setAttribute("aria-valuetext", `${num(T)} K gas, ${name} ${run.params[key]} K`);
  $("#thermal-labels label").textContent = "Adjusts " + name;
  // One decimal and room for the longest number of the run, so that nothing moves while it plays.
  const row = list => list.map((x,i) => [["now","low","high"][i],"",num(x),"K"]), { path } = run.frame;
  let ends;
  const room = steadyColour.of(demo.name+key,row([T,low,high]),path,part => {
    const t = run.end*part;
    return row([path.at(t).T,...(ends ??= temperatureEnds(run))(t)]);
  });
  [$("#colour-control output span"),...document.querySelectorAll("#thermal-labels span span")].forEach((number,i) => {
    number.textContent = num([T,low,high][i]);
    number.style.minWidth = room[i]+"ch";
  });
}

const loads = [["#lighter",.5],["#heavier",2]];
// `shared` says that the plot has an equation and readings of its own, as Energy–S has.
function renderGas(s, shared) {
  if (demo !== first) for (const [id] of loads) $(id).hidden = true;
  if (!run.frame.hand) {
    $("#remove-heat").disabled = !nextHeat(run, -1);
    $("#add-heat").disabled = !nextHeat(run, 1);
  }
  showColour(s.T);
  $("#state").hidden = demo !== first;
  if (demo === first) {
    const f = run.frame;
    showMath($("#equation"), firstLaw());
    showMath($("#substitution"), firstNumbers(s));
    const row = s => firstAmounts(s).map((text,i) => [i,"",text,""]), room = steadyNumbers.of("numbers",row(s),f.path,part => row(f.path.at(run.end*part)));
    document.querySelectorAll("#substitution>span").forEach((number,i) => { number.style.minWidth = room[i]+"ch"; });
    updateValues($("#readings"), firstReadings(f), steady(firstReadings(f), f.path, t => firstReadings({ path:f.path, gas:f.path.at(t), leg:Math.max(0,Math.min(f.path.kinds.length-1,Math.floor(t))) })));
    showMath($("#state-law"), equation(s));
    updateValues($("#state dl"), variables(s), steadyState.of("state", variables(s), f.path, part => variables(f.path.at(run.end*part))));
    const free = !!f.hand && run.params.heating === "free", atOnce = run.params.load === "once";
    for (const [id,factor] of loads) {
      $(id).hidden = !free;
      if (!free) continue;
      const room = f.hand.canLoad(factor,atOnce);
      $(id).disabled = !room;
      $(id).title = room ? `${factor<1 ? "Halve" : "Double"} the load on the piston` : "The piston has no room to go that far";
    }
    if (f.hand) $("#remove-heat").disabled = $("#add-heat").disabled = false;
  } else if (!shared) {
    showMath($("#equation"), equation(s));
    showMath($("#substitution"), substitution(s));
    updateValues($("#readings"), variables(s), steady(variables(s), run.frame.path, t => variables(run.frame.path.at(t))));
  }
  $("#coefficients").hidden = s.model !== "virial";
  if (s.model === "virial") updateValues($("#coefficients"), coefficients(s));
}

// More than one kind of label needs lines above and below the picture. Measure the
// picture without them, then give it just so much more height, so that it stays as
// large as it was. Where the window is too short for that, the page scrolls.
let fitted = "";
function fitNotes(again = false) {
  const { rings, box } = labelModes(demo.name).length ? frameOf(demo.name,labelling,demo.box) : { rings:0, box:"0 0 510 312" };
  const key = box+innerWidth+"x"+innerHeight+demo.name+$(".stage").className.replace(/ (flow|noted)/g,"");
  if (key === fitted && !again) return;
  fitted = key;
  // The rest of the page may still be filling up, so measure once more after it.
  if (!again && rings) setTimeout(() => fitNotes(true),150);
  stage.style.height = stage.style.flex = "";
  apparatus.classList.remove("noted","flow");
  stage.setAttribute("viewBox",demo.box ?? "0 0 510 312");
  if (!rings) return;
  const scale = stage.getScreenCTM()?.a;
  stage.setAttribute("viewBox",box);
  if (!scale) return;
  stage.style.height = scale*Number(box.split(" ")[3])+"px";
  stage.style.flex = "none";
  apparatus.classList.add("noted");
  fitStage();
}
const spatialOrFlat = (frame, movable) => (frame.camera && spatial(demo,frame,movable)?.svg) ?? demo.pictures.stage(frame,movable);
// How far the engine went since the last picture, in quarter turns.
// `finest` is the most drawings that the blur may take. A device that cannot keep up gets fewer.
let gone = 0, finest = 24, strain = 1/60;
function keepUp(elapsed) {
  strain += .05*(Math.min(.1,elapsed)-strain);
  if (strain > 1/38 && finest > 8) { finest -= 4; strain = 1/50; }
  else if (strain < 1/56 && finest < 24) { finest += 4; strain = 1/50; }
}
const album = new Album();
// The positions in the turn that the engine has while the shutter is open, as marks on the
// wheel. None of them when the picture is to be sharp.
function exposure(f) {
  if (root.dataset.blur === "off" || !playing || !gone || demo.name !== "stirling" || !cranked(f.path.drive)) return [];
  const { end = 4, number = 2 } = f.path;
  // Before the first turn there is nothing, and a turn that ends early has no more of it.
  const list = moments(f.t,gone,finest).filter(at => at >= 0 || number > 1).map(at => (at+places) % places).filter(at => 4*at/places <= end);
  return list.length > 1 ? list : [];
}
const during = f => exposure(f).map(at => 4*at/places);
function blur(f, picture, drawn) {
  const list = exposure(f);
  if (!list.length) return tree(drawn);
  const { camera:eye } = picture.frame, key = JSON.stringify([run.params,f.live?.heat,eye && [eye.yaw,eye.pitch,eye.perspective],Object.keys(f.live ? broken?.sides ?? {} : {}),labelling,stage.dataset.theme,f.live?.bulb.melted]);
  const then = album.take(key,list,picture);
  return blurred(tree(drawn),then,key+list.slice(0,then.length));
}
// The quarters under the picture and the slider, as they look over the same time.
function blurControls(f) {
  const list = during(f), on = list.length > 0, spot = $("#time-blur"), share = on ? quarters(list) : [];
  document.querySelectorAll("#phases button").forEach((button,i) => {
    if (on) { button.dataset.lit = share[i] > .5 ? "most" : "some"; button.style.setProperty("--lit",Math.round(100*share[i])+"%"); }
    else if (button.dataset.lit) { delete button.dataset.lit; button.style.removeProperty("--lit"); }
  });
  time.classList.toggle("blurred",on);
  spot.hidden = !on;
  if (!on) return;
  time.style.setProperty("--track",track(list));
  spot.classList.toggle("far",list.length > 12);
  spot.innerHTML = list.map(t => `<i style="left:${(25*t).toFixed(2)}%;opacity:${(1/list.length).toFixed(4)}"></i>`).join("");
}
function drawStage(f) {
  const projectedView = demo === temperature ? f.gas.dim === 3 : depth;
  const viewCamera = projectionCamera(projectedView, demo === temperature ? undefined : camera, isSolid(demo.name));
  // To write even the same value makes the browser look at all of the drawing again.
  const view = viewCamera?.perspective ? "3d" : projectedView ? "depth" : "flat";
  if (stage.dataset.view !== view) stage.dataset.view = view;
  let spots, at;
  // What broke keeps the temperature at which it did, wherever its slider goes.
  const frame = { ...f, path:f.live && broken?.live === f.live ? { ...f.path, ...broken.kelvin } : f.path, params:run.params, plot, labels:demo.box ? labelSet(demo.name,labelling) : undefined, broken:f.live ? brokenFor(f.live) : undefined, depth:projectedView, camera:viewCamera, front: !projectedView,
    load:f.hand && run.params.heating === "free" ? { size:f.gas.P/f.hand.start.P, grains:run.params.load === "grains" } : undefined,
    light:stage.dataset.theme==="light", flights, report:(points,place) => { spots = points; at = place; } };
  const movable = stage.classList.contains("free");
  const projected = frame.camera && spatial(demo,frame,movable);
  scene = projected?.c;
  const moment = t => {
    let points, place;
    const then = { ...frame, gas:frame.path.at(t), t, leg:Math.min(3,Math.floor(t)), report:(p,to) => { points = p; place = to; } };
    return annotate(spatialOrFlat(then,movable),demo.name,then,labelling,points,place);
  };
  moment.frame = frame;
  const drawn = projected?.svg ?? demo.pictures.stage(frame,movable);
  fitNotes();
  const part = f.live && kicked ? (performance.now()-kicked.at)/kickTime : 1;
  const picture = demo.name === "stirling" ? blur(f,moment,annotate(drawn,demo.name,frame,labelling,spots,at)) : null, more = (part<1 && spots?.rim ? kickArrow(spots.rim,at,part,spots.backwards)+(f.live.braked ? "" : handNote("Kick",[kicked.impulse,`+${Math.round(kicked.rpm)} rpm`],Math.min(1,(1-part)*2.5))) : "")
    +(f.live?.braked && spots?.rim ? brakePad(spots.rim,at,(spots.backwards ? -1 : 1)*f.gas.angle,!standing(f.live),f.live.pad.T) : "")
    +(f.live?.pad.cracked && spots?.rim && !reduced.matches ? padPieces(spots.rim,at,(performance.now()-crackedAt)/1000) : "")
    +(f.live && padNote>0 && spots?.rim ? handNote(f.live.pad.cracked ? "The brake pad cracked" : "Brake heat",brakeWords(f.live),Math.min(1,padNote)) : "")
    +(f.live && spots?.torch ? handTools(spots,at,toolsNow(f.live)) : "")+bulbOn(f,spots,at);
  // While the blur stands still, so does its picture, if what changes is on a sheet of its own.
  const still = picture && isWhole(during(f));
  if (still) {
    const [plain,said] = apart(picture);
    patch(stage,{ inside:[plain] });
    patch(writing,{ inside:[said,tree(more)] });
    layWriting();
  } else if (picture) patch(stage,{ inside:[picture,tree(more)] });
  else stage.innerHTML = annotate(drawn,demo.name,frame,labelling,spots,at)+more;
  if (writing.hasAttribute("hidden") === !!still) { writing.toggleAttribute("hidden",!still); stage.classList.toggle("still",still); }
}
// What a screen that can goes beyond white for. It says under View options why one cannot.
const bright = brightLayer(stage,state => {
  $("#hdr").disabled = state !== "";
  $("#hdr-note").textContent = state === "" ? "The bulb and the flame can be brighter than white here." : state === null ? "Starting." : "Not here: "+why[state]+".";
});
const burst = { bulb:null, at:0 };
// The light on the page. A filament takes a moment to warm and to cool, so the brightness
// follows the power with a short delay. `level` is what it has reached.
const lamp = { live:null, level:0, at:0, place:null };
const glare = $("#glare i");
// Where the drawing is on the screen. To measure it takes time, so only after it moved.
let corner = null;
const moveGlare = () => { corner = null; };
for (const name of ["scroll","resize"]) addEventListener(name,moveGlare,{ passive:true, capture:true });
new ResizeObserver(moveGlare).observe(stage);
const writing = $("#writing");
let laid = null;
// The sheet lies right over the picture.
function layWriting() {
  const box = stage.getAttribute("viewBox");
  if (laid === corner && corner && writing.getAttribute("viewBox") === box) return;
  const { a, e, f } = findCorner(), on = $("#device").getBoundingClientRect(), [x,y,w,h] = box.split(" ").map(Number);
  laid = corner;
  writing.setAttribute("viewBox",box);
  Object.assign(writing.style,{ left:e+a*x-on.left+"px", top:f+a*y-on.top+"px", width:a*w+"px", height:a*h+"px" });
}
function findCorner() {
  const box = stage.getAttribute("viewBox");
  if (!corner || corner.box !== box || performance.now()-corner.at > 700) { const m = stage.getScreenCTM(); corner = { box, at:performance.now(), a:m.a, e:m.e, f:m.f }; }
  return corner;
}
function showGlare() {
  const { place } = lamp, on = !!place && lamp.level >= .02 && !demo.stats;
  if (glare.hidden === on) glare.hidden = !on;
  if (!on) return;
  const { a, e, f } = findCorner(), { u, v, R, pale } = place;
  if (glare.dataset.pale !== String(pale)) { glare.dataset.pale = pale; glare.style.background = glareImage(pale); }
  glare.style.transform = `translate(${(e+a*u-glareSize/2).toFixed(1)}px,${(f+a*v-glareSize/2).toFixed(1)}px) scale(${(2*a*glareReach(R,lamp.level)/glareSize).toFixed(4)})`;
}
// Whether it is still on its way.
const lampMoves = () => !!lamp.place && Math.abs(lamp.goal-lamp.level) > .01;
// The bulb of a real engine shines with the power that its generator gives at this moment.
function bulbOn(f, spots, at) {
  if (!f.live || !spots?.bulb) { bright.show([]); lamp.place = null; showGlare(); return ""; }
  const [[x,y,z],R,c] = spots.bulb, [u,v] = at([x,y,z+21]), drive = f.path.drive, { T, melted } = f.live.bulb, pale = stage.dataset.theme === "light", now = performance.now();
  const goal = melted ? 0 : brightness(drive,bulbPower(f.live,f.gas.rpm ?? 0)), after = Math.min(.1,(now-lamp.at)/1000);
  // One that melts goes out at once, and a new engine has no light from the last.
  lamp.level = lamp.live !== f.live || melted ? goal : lamp.level+(goal-lamp.level)*(1-Math.exp(-after/.14));
  Object.assign(lamp,{ live:f.live, goal, at:now, place:{ u, v, R, pale } });
  const { level } = lamp, { seconds, budget } = f.path, watts = seconds > .01 && budget && !f.live.loose ? budget.electric/seconds : bulbPower(f.live,f.gas.rpm ?? 0);
  const lights = root.dataset.hdr === "0" ? [] : [...(pale ? [] : spots.flames ?? []).map(p => { const [a,b] = at(p); return { x:a, y:b, r:R*.8, power:2.4, colour:[1,.62,.25], cover:.5 }; }),
    ...(level > .9 ? [{ x:u, y:v, r:R, power:1.6*level**2.2, colour:[1,.9,.68] }] : [])];
  bright.show(lights);
  showGlare();
  const words = melted ? "Melted" : run.params.load > 0 ? powerText(watts)+(T > 450 ? ` · ${Math.round(T)} K` : "") : "Unplugged", named = labelSet("stirling",labelling).length > 0;
  if (melted && burst.bulb !== f.live.bulb) Object.assign(burst,{ bulb:f.live.bulb, at:now });
  const since = (now-burst.at)/1000, glass = melted && since < 9 ? splinters(c,[x,y,z],reduced.matches ? 9 : since) : "";
  return glass+bulbLight([u,v],R,level,pale,melted ? 300 : T)+(named ? `<text class="bulb-power" pointer-events="none" x="${u}" y="${(v+R*3.1).toFixed(1)}" text-anchor="middle" font-size="15" fill="var(--ink)" stroke="var(--paper)" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${words}</text>` : "");
}

function render() {
  renderLab();
  readingRoles();
}

// The map takes a second or so, in a thread of its own where the page may have one.
const mapThread = new MapThread($("#map-worker")?.textContent,() => { if (plot === "map" && run.frame.live && !playing) render(); });
function runningMap() {
  const p = run.params, plan = mapPlan(p,across,upward);
  if (plan.key !== mapKey) {
    mapKey = plan.key;
    map = Object.assign(mapThread.start(p,plan),{ turned:plan.turned });
  }
  return map;
}
function showMapPoint(event) {
  if (plot !== "map" || !run.frame.live || !map) return false;
  const box = $("#chart").getScreenCTM().inverse(), at = new DOMPoint(event.clientX,event.clientY).matrixTransform(box), found = settingsAt(map,at.x,at.y);
  if (!found) return false;
  const near = (key,v) => { const {min,step} = demo.params[key]; return Number((min+Math.round((v-min)/step)*step).toFixed(4)); }, [x,y] = [across,upward].map(name => mapKeyOf(run.params,name));
  change({ [x]:near(x,found.right), [y]:near(y,found.upward) });
  return true;
}
let exploring = false;
$("#chart").addEventListener("pointerdown",event => {
  exploring = showMapPoint(event);
  if (exploring) $("#chart").setPointerCapture(event.pointerId);
});
$("#chart").addEventListener("pointermove",event => { if (exploring) showMapPoint(event); });
for (const name of ["pointerup","pointercancel"]) $("#chart").addEventListener(name,() => { exploring = false; });
for (const id of ["#across","#upward"]) $(id).innerHTML = optionsOf(Object.entries(mapAxes).map(([key,[name]]) => [key,name]));
// Choosing what the other axis has makes the two trade places.
function turnMap(right, up) {
  [across,upward] = right === up ? [upward,across] : [right,up];
  sync();
  render();
}
$("#across").onchange = event => turnMap(event.target.value,upward);
$("#upward").onchange = event => turnMap(across,event.target.value);
$("#swap-axes").onclick = () => turnMap(upward,across);
$("#potential").innerHTML = buttonsOf(Object.entries(energies).map(([key,[name,letter,full]]) => [key,name+" "+letter,full]));
onPick($("#potential"),value => { potential = value; render(); });
onPick($("#span"),value => { span = value; render(); });
// Follow the typing where it makes sense. To point at the field is to choose it.
$("#span-seconds").onfocus = $("#span-seconds").oninput = ({target}) => {
  span = "recent";
  seconds = withinSeconds(target.valueAsNumber) ?? seconds;
  render();
};
$("#span-seconds").onblur = () => render();
// Point at the plot against time to read every curve at that moment. A finger leaves it there.
function pointAt(event) {
  if (!(plot === "flywheel" && run.frame.live) && !(plot === "energy" && demo === first)) return;
  pointer = new DOMPoint(event.clientX,event.clientY).matrixTransform($("#chart").getScreenCTM().inverse()).x;
  if (!playing) render();
}
function pointAway() {
  if (pointer === null) return;
  pointer = null;
  if (!playing) render();
}
$("#chart").addEventListener("pointermove",pointAt);
$("#chart").addEventListener("pointerdown",pointAt);
$("#chart").addEventListener("pointerleave",event => { if (event.pointerType === "mouse") pointAway(); });
document.addEventListener("pointerdown",event => { if (!$("#chart").contains(event.target)) pointAway(); });
onPick($("#physics"),physics => {
  if (physics === run.params.physics) return;
  change({ physics });
  if (run.frame.live) { playing = !reduced.matches; playback(); }
});
// One button by the picture stops a turning wheel and kicks one that stands. The
// one beside the slider kicks at any time.
const standing = live => live.standing;
// Seconds since the wheel came to a stop, or nothing while it turns.
let stoodSince = null;
function stoodFor(live) {
  if (!standing(live)) { stoodSince = null; return undefined; }
  stoodSince ??= performance.now();
  return (performance.now()-stoodSince)/1000;
}
// The arrow of a kick shows for a moment. A wheel that stands waits for it to land.
const kickTime = 1100, landing = 300;
let kicked = null;
// The buttons that work for as long as they are held: a brake, a flame and ice. A tap
// counts as a quarter of a second. The walls go back to their settings afterwards.
const holding = new Map(), rates = { gamma:[200,60], pancake:[120,50], syringes:[150,60] }; // K a second
let broken = null;
// A round of the challenge.
let game = null, crackedFor = null, flicked = false;
const box = $("#challenge");
function showGame() {
  const on = !!game && !game.over, [head,words,numbers] = box.children, [,clock,button] = head.children, put = (at,value) => { if (at.textContent !== value) at.textContent = value; };
  box.classList.toggle("on",on);
  put(clock,on ? Math.ceil(game.left)+" s" : "");
  put(button,on ? "Give up" : game ? "Try again" : "Start");
  put(words,game ? game.words : `Reach the highest efficiency that the engine keeps, in ${roundTime} seconds. Do not break it. Temperatures, load, lead and wheel are yours to set.`);
  numbers.hidden = !game;
  const percent = x => x === null ? "–" : (100*x).toFixed(2)+"%";
  put(numbers.children[0].lastElementChild,percent(game?.now ?? null));
  put(numbers.children[1].lastElementChild,percent(game?.score ?? null));
}
function endGame() { game = null; showGame(); }
function playGame(now) {
  if (!game || game.over) return;
  const { live } = run.frame;
  if (!live || demo.name !== "stirling" || run.params.drive !== game.drive) { endGame(); return sync(); }
  game.update(now,live.recent,broken?.live === live);
  showGame();
  if (game.over) sync();
}
box.querySelector("button").onclick = () => {
  if (game && !game.over) endGame();
  else {
    $("#reset").click();
    game = new Challenge(run.params.drive,performance.now());
    playing = true;
    playback();
    showGame();
  }
  sync();
  render();
};
showGame();
// What has been done so far, for as long as this browser keeps it.
const store = "thermokit-stirling-records";
const records = new Records((() => { try { return localStorage.getItem(store) ?? ""; } catch { return ""; } })());
let noted = 0;
// The goals of the other engine labs look at the settings alone.
const goalStore = "thermokit-engine-goals", done = new Goals((() => { try { return localStorage.getItem(goalStore) ?? ""; } catch { return ""; } })());
function tryGoals() {
  if (!goalsOf(demo.name).length) return;
  const fresh = done.update(demo.name,comesTo(demo.name,run.frame.path,run.params));
  if (!fresh.length) return;
  tell(`★ ${fresh.map(({name}) => name).join(" · ")}`);
  showGoals();
}
function showGoals() {
  const list = goalsOf(demo.name), box = $("#goals");
  box.hidden = !list.length;
  if (!list.length) return;
  box.querySelector("span").textContent = `${done.count(demo.name)} of ${list.length}`;
  box.querySelector("ul").innerHTML = list.map(({id,name,how}) => `<li class="${done.has(demo.name,id) ? "done" : ""}"><b>${name}</b><span>${how}</span></li>`).join("");
  box.querySelector("button").hidden = !done.count(demo.name);
  try { localStorage.setItem(goalStore,done.text); } catch { /* Private browsing. */ }
}
$("#goals button").onclick = () => { done.forget(demo.name); showGoals(); };
function keepRecords(elapsed, now) {
  const { live } = run.frame;
  if (!live) return;
  if (live.idle) flicked = false;
  const { path } = live, { set } = live.engine, [most,least] = limits[run.params.drive], efficiency = steadyEfficiency(live.recent), steady = efficiency !== null && !standing(live) && !live.braked;
  const fresh = records.update({ drive:run.params.drive, swapped:!!path.swapped, rpm:run.frame.gas.rpm, mean:path.meanRpm, steady, efficiency, power:path.budget.electric/path.seconds, flicked:flicked || !!run.params.push,
    braked:live.braked, hot:set.hot, cold:set.cold, edge:set.hot >= most-25 || set.cold <= least+25, cracked:!!live.pad.cracked, melted:!!live.bulb.melted, broken:broken?.live === live ? Object.keys(broken.sides) : [], stars:game?.over === "time" ? game.stars : 0 },elapsed);
  if (fresh.length) tell(`★ ${fresh.map(({name}) => name).join(" · ")}`);
  if (fresh.length || now-noted > 1000) { noted = now; showRecords(); }
}
function showRecords() {
  const { text } = records, box = $("#records");
  if (box.dataset.shown === text) return;
  box.dataset.shown = text;
  try { localStorage.setItem(store,text); } catch { /* Private browsing. */ }
  box.querySelector("span").textContent = `${records.count} of ${feats.length}`;
  box.querySelector("dl").innerHTML = records.rows.map(([name,value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("");
  box.querySelector("ul").innerHTML = feats.map(({id,name,how,secret}) => { const done = records.done[id]; return `<li class="${done ? "done" : ""}"><b>${done || !secret ? name : "???"}</b><span>${done || !secret ? how : "A secret. Play on."}</span></li>`; }).join("");
  box.querySelector("button").hidden = !records.count && !Object.keys(records.best).length;
}
$("#records button").onclick = () => { Object.assign(records,new Records()); showRecords(); };
showRecords();
// Seconds since each side of this engine broke, if any did.
const brokenFor = live => broken?.live === live ? Object.fromEntries(Object.entries(broken.sides).map(([side,at]) => [side,reduced.matches ? 9 : (performance.now()-at)/1000])) : undefined;
const falling = live => Object.values(brokenFor(live) ?? {}).some(seconds => seconds<2.5);
function useHands(elapsed, now) {
  const { live } = run.frame;
  if (!live) return holding.clear();
  for (const [id,it] of holding) if (it.ends && now>it.ends) holding.delete(id);
  const [warm,chill] = rates[run.params.drive], { hot, cold } = live.heat, back = Math.exp(-elapsed/5);
  // Less than a degree a picture would be lost in rounding, so keep the exact amount here.
  if (hands.live !== live) { Object.assign(hands,{ live, hot:0, cold:0 }); padNote = 0; }
  hands.hot = holding.has("flame-on") ? hands.hot+warm*elapsed : hands.hot*back;
  hands.cold = holding.has("ice-on") ? hands.cold-chill*elapsed : hands.cold*back;
  if (Math.abs(hands.hot)<.5) hands.hot = 0;
  if (Math.abs(hands.cold)<.5) hands.cold = 0;
  const gone = broken?.live === live ? broken.sides : {};
  const shown = tools.heat>0 || tools.chill>0 || padNote>0; // draw once more when they end
  // The torch and the ice come and go quickly, and the fog hangs about for a while.
  tools.heat = eased(tools.heat,holding.has("flame-on"),elapsed,.12,.25);
  tools.chill = eased(tools.chill,holding.has("ice-on"),elapsed,.25,1.6);
  // The heat of the brake stays to read for a while after it is let go.
  if (live.pad.cracked && crackedFor !== live.pad) { crackedFor = live.pad; crackedAt = now; padNote = 4; holding.delete("brake-on"); }
  padNote = live.braked ? 3 : Math.max(0,padNote-elapsed);
  // What broke stays at the temperature at which it broke, until there is a new one.
  if (gone.hot) hands.hot = hot;
  if (gone.cold) hands.cold = cold;
  const changed = live.touch({ hot:hands.hot, cold:hands.cold, braked:broken?.live !== live && holding.has("brake-on") });
  hands.hot = Math.min(hands.hot,live.heat.hot+1);
  hands.cold = Math.max(hands.cold,live.heat.cold-1);
  if (changed) run.seek(live.t);
  const [most,least] = breaksAt(live), side = !gone.hot && live.engine.set.hot >= most ? "hot" : !gone.cold && live.engine.set.cold <= least ? "cold" : null;
  if (side) {
    // The other side can still break after it.
    if (broken?.live !== live) broken = { live, sides:{}, kelvin:{} };
    broken.sides[side] = now;
    broken.kelvin[side] = side === "hot" ? Math.min(most,live.engine.set.hot) : Math.max(least,live.engine.set.cold);
    holding.delete(side === "hot" ? "flame-on" : "ice-on");
    live.stop();
    run.seek(live.t);
    playing = false;
    playback();
    return true;
  }
  return changed || shown || lampMoves() || tools.heat>0 || tools.chill>0 || padNote>0 || falling(live);
}
// Where the parts of this engine break. A new part draws its own.
let strength = { live:null, at:[] };
function breaksAt(live, fresh = false) {
  if (fresh || strength.live !== live) strength = { live, at:limits[run.params.drive].map(kelvin => Math.round(kelvin+scatter*(2*Math.random()-1))) };
  return strength.at;
}
let crackedAt = 0, padNote = 0; // seconds that it still shows
function brakeWords(live) {
  const small = tabletop(run.params.drive), times = small ? 1e3 : 1;
  if (live.pad.cracked) return ["at "+Math.round(live.pad.cracked)+" K"];
  return [room((times*live.padHeat).toFixed(1),6)+(small ? " mJ" : " J"),...(live.braked ? [room((times*live.padPower).toFixed(0),4)+(small ? " mW" : " W")] : []),room(live.pad.T.toFixed(0),4)+" K"];
}
const hands = { live:null, hot:0, cold:0 }, tools = { heat:0, chill:0 };
const eased = (level, on, elapsed, come, go) => Math.min(1,Math.max(0,level+(on ? elapsed/come : -elapsed/go)));
function toolsNow(live) {
  const [most,least] = breaksAt(live), { hot, cold } = live.heat, { set } = live.engine, gone = broken?.live === live ? broken.sides : {};
  return { ...tools, hotShare:!gone.hot && hot ? hot/(most-set.hot+hot) : 0, coldShare:!gone.cold && cold ? cold/(least-set.cold+cold) : 0, time:reduced.matches ? 0 : performance.now()/1000 };
}
function hold(button) {
  const { live } = run.frame;
  holding.set(button.id,{ began:performance.now() });
  if (!live || broken?.live === live) return;
  if (button.id === "bulb-new") { holding.delete(button.id); live.newBulb(); wheelButton(); return render(); }
  if (button.id === "brake-on" && live.pad.cracked) { holding.delete(button.id); live.newPad(); wheelButton(); return render(); }
  playing = true;
  playback();
}
const release = id => { const it = holding.get(id); if (it && !it.ends) it.ends = Math.max(performance.now(),it.began+250); };
whileHeld($("#controls"),{ press:button => { help.hide(); hold(button); }, release, held:id => holding.has(id) && !holding.get(id).ends });
window.addEventListener("blur",() => { for (const id of holding.keys()) release(id); });
function kickWheel() {
  const { live } = run.frame;
  if (broken?.live === live) {
    // A new syringe first. The next press kicks.
    broken = null;
    breaksAt(live,true);
    Object.assign(hands,{ hot:0, cold:0 });
    live.touch({ hot:0, cold:0, braked:false });
    // A wall that its slider alone would break again goes back to where it was at first.
    const [hot,cold] = rolesOf(run.params), [most,least] = limits[run.params.drive], first = key => demo.opens[key] ?? demo.params[key].value, back = {};
    if (run.params[hot] >= most-scatter) back[hot] = first(hot);
    if (run.params[cold] <= least+scatter) back[cold] = first(cold);
    if (Object.keys(back).length) { run.set(back); sync(); }
    live.push();
    run.seek(live.t);
    playing = true;
    playback();
    return render();
  }
  kicked = { at:performance.now(), rpm:gainOf(run.params), impulse:impulseText(run.params), still:standing(live) };
  live.kick();
  flicked = true;
  run.seek(live.t);
  playing = true;
  playback();
  render();
}
// What to do with an engine that stands: how many kicks it takes, if any will do.
const partNames = { syringes:["syringe","syringe","syringes"], pancake:["plate","plate","plates"], gamma:["end","cylinder","cylinders"] };
function brokenParts() {
  const sides = ["hot","cold"].filter(side => broken.sides[side]), [hot,cold,both] = partNames[run.params.drive], set = broken.kelvin, name = sides.length>1 ? both : sides[0] === "hot" ? hot : cold;
  return { name, words:sides.length>1 ? `Both ${both} shattered, at ${set.hot} K and ${set.cold} K. Fit new ones.` : `The ${sides[0]} ${name} shattered at ${set[sides[0]]} K. Fit a new one, or break the other too.` };
}
let hinted = { key:"", words:"" };
const handHint = hint(() => $("#hand-hint")), kickHint = hint(() => $("#kick-hint")), heatHint = hint(() => $("#heat-hint"));
function kickWords() {
  if (broken?.live === run.frame.live) return brokenParts().words;
  const p = run.params, { live } = run.frame, angle = Math.round(live.path.end*90)*Math.PI/180, key = JSON.stringify([p,angle]);
  if (hinted.key !== key) {
    const count = kicksNeeded(p,live.ideal,angle);
    const parkedNow = Math.abs(live.path.end*90-parked[p.drive])<1;
    hinted = { key, count, words:count ? `Press Kick${["",""," twice, quickly"," three times, quickly"," four times, quickly"," five times, quickly"," six times, quickly"][count]}${parkedNow ? ", or hold Add heat," : ""} to start the engine.`
      : "It will not keep running like this. Try more heat or less load." };
  }
  return hinted.words;
}
// The buttons of a machine that runs by itself, other than the Stirling engine.
const showActions = actionBar($("#actions"),() => run.frame.going && demo.running.acts(run.frame.going),(id,on) => {
  const { going } = run.frame;
  if (!going) return;
  going.act(id,on);
  run.seek(going.t);
  if (on && !playing) { playing = true; playback(); }
  render();
});
// The words beside a running machine change a few times a second at most, or when it
// starts to do something else.
let told = { at:0, words:"" };
function stale(going) {
  const words = demo.running.captionOf(going), now = performance.now();
  if (told.words === words && now-told.at < 250) return false;
  told = { at:now, words };
  return true;
}
function wheelButton() {
  const { live } = run.frame;
  if (!live) return;
  const still = standing(live), stood = stoodFor(live), name = broken?.live === live ? "New "+brokenParts().name : "Kick";
  if ($("#push-wheel").textContent !== name) $("#push-wheel").textContent = name;
  $("#stop-wheel").disabled = $("#settle").disabled = still;
  const pad = live.pad.cracked ? "New pad" : "Brake";
  if ($("#brake-on") && $("#brake-on").textContent !== pad) $("#brake-on").textContent = pad;
  if ($("#bulb-new")) $("#bulb-new").hidden = !live.bulb.melted;
  const does = `Flick the wheel: ${impulseText(run.params)}, which gives this wheel ${Math.round(gainOf(run.params))} rpm`;
  for (const button of [$("#push-wheel"),$("#kick")]) if (button && button.title !== does) button.title = does;
  // Wait a moment, so that it does not flash up between two kicks or while a slider moves.
  const show = still && !kickHint.closed && stood > .4 && !(kicked && performance.now()-kicked.at < 700) && performance.now()-moved > 400;
  kickHint.show(show,show ? kickWords() : "");
  // Heat starts it too. Only an engine that has not moved yet says so.
  const fresh = still && !heatHint.closed && live.number===1 && !live.path.seconds && !live.heat.hot && !live.heat.cold && broken?.live !== live;
  const warm = fresh && stood > .4 && performance.now()-moved > 400 && !!kickWords() && hinted.count>0;
  heatHint.show(warm);
  if (still && !show && !kickHint.closed || fresh && !warm && hinted.count !== 0) { clearTimeout(waiting); waiting = setTimeout(wheelButton,200); }
}
let waiting = 0, moved = 0;
$("#settings").addEventListener("input",() => { moved = performance.now(); });
$("#push-wheel").onclick = kickWheel;
$("#stop-wheel").onclick = () => {
  run.frame.live.stop();
  run.seek(run.frame.live.t);
  playing = false;
  playback();
  render();
};
$("#settle").onclick = () => {
  const { live } = run.frame;
  live.settle();
  run.seek(live.t);
  playback();
  render();
};

// One run of each lab can stay on its plots.
function showKept() {
  const box = $("#keep-choice"), kept = keptRuns.get(demo.name), words = box.querySelector("span");
  box.hidden = !keepable(demo.name,plot);
  if (box.hidden) return;
  const button = $("#keep-curve"), name = kept ? "Let it go" : "Keep this curve";
  if (button.textContent !== name) button.textContent = name;
  button.setAttribute("aria-pressed",!!kept);
  if (!kept) { words.textContent = ""; delete words.dataset.shown; return; }
  const it = compared(run.demo,demo.name,kept,run.params,run.frame.path);
  const text = it.same ? it.settings : `${plot === "lost" ? "Was" : "Dashed"}: ${it.settings} · ${it.name} ${it.was} → <b>${it.now}</b>`;
  if (words.dataset.shown !== text) { words.dataset.shown = text; words.innerHTML = text; }
}
$("#keep-curve").onclick = () => {
  if (keptRuns.has(demo.name)) keptRuns.delete(demo.name);
  else keptRuns.set(demo.name,{ params:{ ...run.params }, path:run.frame.path });
  render();
};

function renderLab() {
  showKept();
  if (demo.stats) {
    $("#state").hidden = true;
    delete $("#device").dataset.transfer;
    statRender(run,plot,showMath,updateValues,solid() ? projectionCamera(depth,camera) : undefined);
    if (run.recording) fillTrack(time);
    if (demo.name==="lattice") brush.drawCursor(run);
    if (demo.moves) statActions(demo.moves(run.frame),move);
    if (demo.params.compute) {
      const field = $("#stat-compute-label");
      const status = demo.computed ? demo.computed(run.frame,drawnBy()) : run.frame.backend ? "Last sweep · "+run.frame.backend
        : run.frame.step ? "Computation · restored sweep" : "Computation";
      if (field.textContent !== status) field.textContent = status;
    }
    playback();
    return;
  }
  const kept = keepable(demo.name,plot) && keptRuns.get(demo.name), f = kept ? { ...run.frame, kept:kept.path, keptParams:kept.params } : run.frame, s = f.gas;
  const { name } = units(s.dim);
  delete $("#device").dataset.transfer;
  const shared = sharedPlot(demo.name,plot) && plot !== "ts";
  if (hasGas()) renderGas(s,shared);
  if (!hasGas() || shared) {
    $("#state").hidden = true;
    const mathOf = f => shared ? energyMath(demo.name, {...f, potential}, run.params, plot) : demo.system ? systemMath(demo, {...f, potential}, run.params, plot) : machineMath(f, plot === "flywheel");
    const math = mathOf(f);
    showMath($("#equation"), math.equation);
    showMath($("#substitution"), math.substitution);
    updateValues($("#readings"), math.readings, f.going ? widths.of(demo.name,math.readings,f.going,() => math.readings) : steady(math.readings, f.path, t => mathOf({...f, t, gas:f.path.at(t), leg:Math.min(f.path.kinds.length-1,Math.floor(t))}).readings));
  }
  drawStage(f);
  handHint.show(!!f.hand && !f.hand.end,f.hand?.loop ? "Press Add heat, then drag the piston. Can you come back to where you started?" : "Drag the piston, or press Add heat. Can you reach the circle on the plot?");
  wheelButton();
  showActions(f.going && playing ? demo.running.hintOf(f.going) : "");
  if (hasGas()) drawDots();
  $("#across-choice").hidden = !f.live || plot !== "map";
  $("#potential-choice").hidden = plot !== "potential";
  press($("#potential"),potential);
  $("#span-choice").hidden = !(f.live && plot === "flywheel" || f.going && plot === "history");
  $('#span [value="turns"]').hidden = !!f.going;
  press($("#span"),f.going && span === "turns" ? "all" : span);
  const field = $("#span-seconds");
  field.parentElement.classList.toggle("chosen",span === "recent");
  if (document.activeElement !== field) field.value = seconds;
  const chartNow = demo.system ? demo.pictures.chart(f.live ? {...f, during:during(f), potential, overlay, params:f.live.bulb.melted && plot === "torque" ? { ...run.params, load:0 } : run.params, map:plot === "map" ? runningMap() : null, stood:stoodFor(f.live), span, seconds, shown, pointer} : sharedPlot(demo.name,plot) ? {...f, potential, params:run.params} : plot === "potential" ? {...f, during:during(f), potential} : demo.name === "stirling" ? {...f, during:during(f)} : f.going ? {...f, span, seconds} : f, plot)
    : sharedPlot(demo.name,plot) ? demo.pictures.chart({...f, potential, params:run.params}, plot)
    : plot === "flywheel" ? flywheelChart(f)
    : plot === "energy" ? demo.pictures.energy({ ...f, pointer })
    : plot === "spectrum" ? spectrumChart(s)
    : plot === "speeds" ? speedChart(s) : plot === "corrections" ? correctionChart(s)
    : demo.pictures.chart(f, plot === "ts");
  if (demo.name === "stirling") patch($("#chart"),tree(chartNow)); else $("#chart").innerHTML = chartNow;
  showRanges();
  const title = { slope:"Molar entropy change against molar energy with inverse temperature tangents",
    equilibrium:"Total entropy relative to its maximum per mole against the fraction of energy in argon",
    atoms:(s.dim===2 ? "Rayleigh" : "Maxwell") + " speed distributions of helium and argon with root mean square speeds",
    timing: "Cylinder pressure and valve lift against crank angle", pv: demo.system && !fourStroke() ? "Pressure–specific volume" : "Pressure–" + name.toLowerCase(),
    ts: "Temperature–entropy", ph: "Pressure–enthalpy", products: "Exhaust products by mass",
    outlet: "Outlet temperature against air ratio",
    energy: demo === first ? "Heat, work and change in internal energy along the path" : "Enthalpy and kinetic energy along a ramjet", pressure: "Static and total pressure along a ramjet",
    routing: "Propellant flow through the rocket", release: "Chemical heat release by combustion stage",
    strokes: "Displacer and power piston travel against shaft angle",
    potential: energies[potential][2] + (demo.name === "stirling" ? " of the air against its entropy, with the energy and entropy that pass from the hot to the cold side" : " against entropy"),
    lost: "Work that goes in, work that comes out and the work lost in each step",
    torque: "Torque of the air and of the load against speed", map: "Hot side temperature against a setting, with where the engine starts, keeps running and stops",
    flywheel: "Shaft speed against " + (demo.name === "stirling" ? "shaft" : "crank") + " angle",
    split: "Work, lost work and waste of each engine", sweep: "Efficiency against hot temperature", size: "Efficiency against work from each kilogram",
    outlets: "Vortex tube outlet temperatures by cold fraction", cooling: "Cooling per kilogram of supplied air",
    speeds: "Particle speeds and " + (s.dim === 2 ? "Rayleigh" : "Maxwell–Boltzmann") + " density",
    spectrum: plot === "spectrum" ? "Blackbody spectrum at " + num(s.T) + " K" : "",
    corrections: "Pressure corrections relative to an ideal gas", ...demo.running?.titles }[plot];
  $("#chart").setAttribute("aria-label", title + " diagram");
  if (demo.system) {
    const info = balance(demo, f);
    $("#internal").setAttribute("aria-label", "Current reading");
    $("#energy").setAttribute("aria-label", info.heading);
    if (info.switches) {
      showSwitches($("#internal"),info.switches);
      showSwitches($("#energy"),info.rows);
    } else {
      $("#internal").innerHTML = info.detail;
      $("#energy").innerHTML = info.rows;
    }
    $(".balance h2").textContent = info.heading;
    $(".balance span").innerHTML = info.law;
    $(".numbers p").textContent = info.note;
  } else {
    $("#internal").setAttribute("aria-label", "Internal energy");
    $("#energy").setAttribute("aria-label", "Energy balance");
    const symbol = demo === machine ? "U = 5nRT/2" : s.model !== "ideal" ? "U" : s.dim === 2 ? "U = nRT" : "U = 3nRT/2";
    const helped = name => demo === first ? "reading:"+name : "";
    $("#internal").innerHTML = readingRow("Internal energy", symbol, num(s.U), "J", helped("U"));
    $("#energy").innerHTML = readingRow(demo === gas ? "Heat" : "Total heat", "Q", num(s.Q), "J", helped("Q")) + readingRow("Work", "W", num(s.W), "J", helped("W")) + readingRow("Change in energy", "ΔU", num(s.dU), "J", helped("dU"));
  }
  if (hasPath()) {
    time.value = run.t;
    fillTrack(time);
    blurControls(f);
    $("#previous").disabled = run.t === 0 || noTransfer();
    $("#next").disabled = run.t === run.end || noTransfer();
    if (demo === temperature) {
      const status = noTransfer() || run.t===1 ? "Thermal equilibrium" :
        run.t===0 ? "Before contact" : num(run.t*100,1)+"% of heat transferred";
      $("#leg").textContent = status;
      time.setAttribute("aria-valuetext",status);
    } else {
      const complete = demo === first || demo.name === "race" || demo.propulsion || demo.name === "vortex" ? "Path complete" : "Cycle complete";
      const prefix = demo.name === "race" ? "Part" : fourStroke() ? "Stroke" : cranked(f.path.drive) ? "Quarter" : demo.propulsion || demo.name === "vortex" ? "Stage" : "Leg";
      $("#leg").textContent = f.going ? demo.running.statusOf(f.going) : f.live ? f.live.standing ? (f.path.number === 1 && !f.path.seconds ? "At rest" : "Stopped in turn "+f.path.number) : `Turn ${f.path.number} · ${rpmText(f.gas.rpm)}` : f.hand && !run.end ? "No steps yet" : f.hand && run.t === run.end ? `${run.end} step${run.end>1 ? "s" : ""} by hand` : run.t === run.end ? complete : `${prefix} ${f.leg + 1} of ${run.end} · ${demo.name === "stirling" && f.path.drive !== "pistons" ? rpmText(f.gas.rpm) : upper(f.kind)}`;
    }
  }
  // Preserve button focus and table text while a stroke is playing.
  if (!playing || (demo === temperature && run.t===0) || (demo.system && f.gas.phase !== lastPhase) || f.leg !== lastLeg || (f.going ? stale(f.going) : lastPath !== f.path) || lastPlot !== plot) {
    details(f);
    playback();
    lastPath = f.path;
    lastPlot = plot;
    lastLeg = f.leg;
    lastPhase = s.phase;
  }
}

function drawDots() {
  moveParticles($("#particles"), run.frame, distance, traversals, !depth, depth, scene);
}

onPick($("#dim"),dim => change({ dim }));
onPick($("#cycles"),cycle => change({ cycle }));
document.querySelectorAll("#phases button").forEach((button, i) => {
  button.onclick = () => seek(i + 0.5);
});
const sliderKey = el => el.id === "thermal-key" ? temperatureKey(run) : el.dataset.temperature;
function adjustTemperature(key, value) {
  const { min, max } = temperatureRange(run, key);
  playing = false;
  change(temperatureChange(run.params, key, Math.min(max, Math.max(min, setting(key, value)))));
}
$("#controls").addEventListener("click",event => {
  if (event.target.id === "kick") return kickWheel();
  const picked = event.target.closest(".choices button");
  if (picked) pickSetting(picked.parentElement.id,picked.value);
});
function pickSetting(key, value) {
  if (key !== "route" || value === run.params.route) return change({ [key]:value });
  // The two ready-made paths have the same corners in time, so switching between them compares them there.
  const handed = [value,run.params.route].includes("hand");
  if (handed) playing = false;
  change({ route:value });
  if (!handed) return;
  run.seek(value === "hand" ? run.end : 0);
  projection();
  sync();
  render();
}
$("#controls").oninput = ({ target }) => {
  if (demo.stats) return target.dataset.stat && change({[target.dataset.stat]:target.valueAsNumber});
  const key = sliderKey(target);
  if (key) adjustTemperature(key, temperatureAt(target.valueAsNumber, temperatureRange(run, key)));
  else if (target.type === "number") {
    if (target.value && target.validity.valid && demo !== engine) adjustTemperature(target.id, target.value);
  } else change({ [target.id]: target.value });
};
$("#controls").addEventListener("focusout", ({ target }) => {
  if (target.type !== "number" || !Object.hasOwn(demo.params, target.id)) return;
  if (!target.value) target.value = run.params[target.id];
  else if (target.valueAsNumber !== run.params[target.id]) adjustTemperature(target.id, target.value);
});
$("#controls").onkeydown = event => {
  if (event.target.type === "number" && event.key === "Enter") event.target.blur();
  const key = sliderKey(event.target);
  const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[event.key];
  if (!key || !step) return;
  event.preventDefault();
  adjustTemperature(key, run.params[key] + step);
};
for (const svg of [stage,$("#chart")]) bindInspection(svg, () => ({demo,plot,params:run.params}),change);
touch = touchInput(stage,()=>({run,frame:()=>demo.touches({...run.frame,params:run.params,camera:solid() ? projectionCamera(depth,camera) : undefined})}),render,()=>{ if (demo) projection(); });
const brush = latticeInput(stage,$("#chart"),()=>({run,plot}),change,render);
// A move of a game, or a shake, which is a fresh sample that plays at once.
function move(key) {
  if (key==="shake") {
    playing = true;
    $("#resample").click();
    return;
  }
  run.frame.act(key);
  run.seek(run.t);
  render();
}
$("#resample").onclick = () => {
  run.close();
  run = galleryRun(demo,run.params,{seed:(run.sample+1)>>>0});
  render();
};
// The settings go back to their first values. The gas model or the engine stays.
$("#reset").onclick = () => {
  run.close();
  panels.clear();
  if (turnable() && camera) camera = cameraState(0,0,camera.perspective,camera.free);
  run = demo.stats ? galleryRun(demo, {}, {seed:42}) : galleryRun(run.demo, run.demo.opens ? { ...run.demo.opens, drive:run.params.drive, physics:run.params.physics } : run.demo.running ? { mode:run.params.mode } : { dim: run.params.dim, model: run.params.model, colour: run.params.colour, ...(run.frame.hand && { route: "hand" }) });
  handSteps = "";
  if (demo === gas) run.seek(1);
  newSample();
  playing = false;
  plot = defaultPlot();
  motion = withParticles() && !reduced.matches;
  view(false);
  syncModel();
  sync();
  render();
};
function setProjection(next) {
  camera = next;
  projection();
  view(false);
  render();
}
onPick($("#projection"),mode => {
  depth = mode !== "flat";
  const perspective = mode === "3d";
  setProjection(depth && (camera || perspective) ? cameraState(camera?.yaw,camera?.pitch,perspective,camera ? camera.free : rotating()) : undefined);
});
const showSpeed = paceControl($("#pace"),timing);
const showLabelling = () => setTicks($("#labels"),labelSet(demo.name,labelling));
onTick($("#labels"),names => {
  labelling = names.join() || "off";
  render();
});
$("#rotate").onclick = () => {
  const turn = !rotating();
  if (touch.tool) touch.drop();
  setProjection(cameraState(camera?.yaw,camera?.pitch,!!camera?.perspective,turn));
};
function rotate(yaw=0,pitch=0) {
  camera = cameraState(yaw,pitch,!!camera?.perspective,true);
  render();
}
$("#recenter").onclick = () => rotate();
stage.onkeydown = event => {
  const { hand } = run.frame, lift = { ArrowUp:.5, ArrowDown:-.5 }[event.key];
  if (hand && lift && !rotating()) {
    // Without a mouse or a finger, the arrow keys move the piston.
    event.preventDefault();
    return byHand(() => hand.move(run.frame.gas.V+lift));
  }
  if (!rotating()) return;
  const step = { ArrowRight:[5,0], ArrowLeft:[-5,0], ArrowUp:[0,5], ArrowDown:[0,-5] }[event.key];
  if (step) rotate((camera?.yaw ?? 0)+step[0], (camera?.pitch ?? 0)+step[1]);
  else if (event.key === "Home") rotate();
  else return;
  event.preventDefault();
};
onPick($("#drive"),drive => {
  view(false);
  change({ drive });
});
$("#loop").onclick = () => { loop = !loop; playback(); };
$("#motion").onclick = () => { motion = !motion; playback(); };
$("#play").onclick = () => {
  const { live } = run.frame;
  if (live && broken?.live === live) return kickWheel(); // a new part first
  if (run.t === run.end && !live) run.seek(0);
  if (run.frame.hand) run.frame.hand.asleep = false;
  playing = !playing;
  playback();
  render();
};
function seek(t) {
  playing = false;
  run.seek(t);
  render();
}
// Freeze the recorded interval at pointer-down, before the thumb moves.
time.addEventListener("pointerdown",()=>{
  if (run.recording && playing) { playing = false; playback(); }
});
time.oninput = () => seek(Number(time.value));
$("#live").onclick = () => {
  if (!run.recording) return;
  if (run.recording.cursor < run.recording.head) run.seek(run.recording.head);
  playing = true;
  render();
};
const moment = $("#moment");
moment.onfocus = () => { playing = false; playback(); moment.select(); };
moment.onkeydown = event => {
  if (event.key==="Escape") moment.value = "";
  if (event.key==="Enter" || event.key==="Escape") moment.blur();
};
moment.onblur = () => {
  if (!run.recording) return;
  const value = moment.valueAsNumber;
  const {step,unit} = demo.clock;
  const shift = unit==="batches" ? 1 : 0;
  if (value===run.recording.cursor+shift) return;
  const t = Math.round((value-shift)/step)*step;
  if (Number.isFinite(t) && value>=+moment.min && value<=+moment.max)
    seek(+t.toFixed(6));
  else render();
};
$("#fire").onclick = () => {
  view(false);
  seek(run.frame.path.trigger/180);
};
function stepBy(direction) {
  const step = demo.stats ? demo.clock.step : 1;
  // A fractional clock still shows the last completed sample.
  if (run.recording) return seek(+(run.recording.cursor + direction*step).toFixed(6));
  const index = direction>0 ? Math.floor(run.t/step+1e-9) : Math.ceil(run.t/step-1e-9);
  seek(+((index+direction)*step).toFixed(8));
}
$("#previous").onclick = () => stepBy(-1);
$("#next").onclick = () => stepBy(1);

// Keep the buttons outside the redrawn SVG so a hold retains pointer
// capture. The temporary reading measures this gesture from its own start.
let feedback;
function transferHeat(sign, initialQ) {
  const { hand } = run.frame;
  if (hand) {
    if (!byHand(() => hand.heat(sign,run.params.heating === "free"))) return;
  } else {
    const next = nextHeat(run, sign);
    if (!next) return;
    playing = false;
    if (next.settings) change(next.settings);
    else seek(next.t);
  }
  const amount = Math.abs(run.frame.gas.Q - initialQ);
  $("#device").dataset.transfer = sign > 0 ? "in" : "out";
  $("#transfer").textContent = `${sign > 0 ? "Added" : "Removed"} ${joules(amount)}`;
  clearTimeout(feedback);
  feedback = setTimeout(() => { delete $("#device").dataset.transfer; }, 1400);
}
for (const [button, sign] of [[$("#remove-heat"), -1], [$("#add-heat"), 1]]) repeatWhileHeld(button,() => {
  const initialQ = run.frame.gas.Q;
  return () => transferHeat(sign, initialQ);
});
stopRepeatingElsewhere();
for (const [id,factor] of loads) $(id).onclick = () => {
  if (!byHand(() => run.frame.hand.load(factor,run.params.load === "once"))) return;
  // Watch the piston go, unless the page is to keep still.
  if (reduced.matches || $("main").classList.contains("still")) return;
  run.seek(run.end-1);
  render();
  playing = true;
  playback();
};

// One step of a path by hand, with the piston or with heat.
function byHand(step) {
  if (!step()) return false;
  playing = false;
  handSteps = run.frame.hand.text;
  run.seek(run.end);
  time.max = run.end;
  render();
  return true;
}
// The piston that a hand can move: where it is, how far it goes and what to do with it.
const pistonNow = () => {
  const { hand } = run.frame;
  return hand ? { at:run.frame.gas.V, lo:handRoom[0], hi:handRoom[1], capacity:run.frame.capacity, move:V => byHand(() => hand.move(V)) }
    : { at:run.params.volume, lo:8, hi:36, capacity:36, move:volume => change({ volume }) };
};
let drag;
const yAt = event => new DOMPoint(event.clientX, event.clientY).matrixTransform(stage.getScreenCTM().inverse()).y;
// A press leaves the focus here, and only the keyboard needs to see where it is.
stage.addEventListener("pointerdown",() => stage.classList.add("pressed"),true);
window.addEventListener("keydown",() => { if (stage.classList.contains("pressed")) stage.classList.remove("pressed"); },true);
const onPiston = target => stage.classList.contains("free") && target.closest("#piston");
// Reserve piston, wheel and valve drags. Scrolling can start anywhere else on
// the SVG, and a fast drag won't consume the next tap on the model switch.
stage.addEventListener("touchstart", event => {
  if (event.touches.length === 1 && (rotating() || onPiston(event.target) || event.target.closest(".valve-handle,.wheel-handle"))) event.preventDefault();
}, { passive: false });
const help = hoverHelp($('[aria-label="Settings and results"]'),$("#tip"),name => (helps[demo.name] ?? (name === "labels" ? explain : null))?.(name,run.params) ?? "");

// Playback replaces the SVG children every frame. Capture the gesture
// on the persistent stage so even a slow tap reaches the intended unit.
let unitTap;
stage.onpointerup = event => {
  if (unitTap?.id !== event.pointerId) return;
  const { lab, leg, pick, x, y, connect } = unitTap;
  unitTap = null;
  if (lab === demo && !drag?.valve && Math.hypot(event.clientX - x, event.clientY - y) < 12) {
    if (pick) change({ pick });
    else if (!connect) seek(leg + 0.5);
    else if (!playing && run.t===0) $("#play").click();
  }
};
stage.onpointerdown = event => {
  if (event.target.closest(".thermal-switch") && event.isPrimary && event.button===0) {
    stage.setPointerCapture(event.pointerId);
    unitTap = {id:event.pointerId, lab:demo, connect:true, x:event.clientX, y:event.clientY};
    return;
  }
  if (event.target.closest(".wheel-handle") && event.isPrimary && event.button === 0) {
    const wheel = stage.querySelector(".wheel-plane") ?? stage;
    const matrix = wheel.getScreenCTM().inverse(), plane = scene;
    const angleAt = event => {
      const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix);
      const [,near,high] = plane?.wheel ?? [0,0,0], q = plane ? plane.hit(point.x,point.y,1,near) : [point.x,0,-point.y];
      return !q || Math.hypot(q[0],q[2]-high) < 10 ? null : Math.atan2(high-q[2],q[0]);
    };
    const angle = angleAt(event);
    if (angle == null) return;
    stage.setPointerCapture(event.pointerId);
    drag = { wheel:true, angleAt, angle, id:event.pointerId };
    // Keep the target attached until touchstart has suppressed page scrolling.
    playing = false;
    playback();
    return;
  }
  if (rotating() && event.isPrimary && event.button === 0 && !onPiston(event.target) && !event.target.closest(".valve-handle")) {
    const area = event.target.closest(".plant-unit, [data-entrant]");
    if (area) unitTap = { id:event.pointerId, lab:demo, leg:+area.dataset.leg, pick:area.dataset.entrant,
      x:event.clientX, y:event.clientY };
    stage.setPointerCapture(event.pointerId);
    drag = { camera:camera ?? cameraState(0,0,false), x:event.clientX, y:event.clientY, id:event.pointerId };
    return;
  }
  const entrant = event.target.closest("[data-entrant]");
  if (entrant) { change({ pick:entrant.dataset.entrant }); return; }
  const unit = event.target.closest(".plant-unit");
  if (unit && event.isPrimary && event.button === 0) {
    stage.setPointerCapture(event.pointerId);
    unitTap = { id: event.pointerId, lab: demo, leg: Number(unit.dataset.leg), x: event.clientX, y: event.clientY };
    if (demo.name === "vortex" && event.target.closest(".valve-handle")) {
      unitTap.split = run.params.split;
    }
    return;
  }
  if (!onPiston(event.target) || event.button !== 0) return;
  stage.setPointerCapture(event.pointerId);
  drag = { y: yAt(event), volume: pistonNow().at, id: event.pointerId };
};
stage.onpointermove = event => {
  if (drag?.camera && drag.id === event.pointerId) {
    if (unitTap && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<6) return;
    unitTap=null;
    rotate(drag.camera.yaw+(event.clientX-drag.x)*.55,drag.camera.pitch+(drag.y-event.clientY)*.4);
    return;
  }
  if (drag?.wheel && drag.id === event.pointerId) {
    const angle = drag.angleAt(event);
    if (angle == null) return;
    if (demo === machine) {
      // The crank waits while the gas takes in or gives off heat, so go by its angle.
      const by = Math.atan2(Math.sin(angle-drag.angle),Math.cos(angle-drag.angle));
      drag.turned = (drag.turned ?? run.frame.gas.angle)+by;
      seek(timeOfAngle(run.frame.path,drag.turned));
    } else seek((run.t+(run.frame.path.swapped ? -1 : 1)*(angle-drag.angle)*2/Math.PI+4)%4);
    drag.angle = angle;
    return;
  }
  if (unitTap?.id === event.pointerId && unitTap.split !== undefined && unitTap.lab === demo) {
    const dx = event.clientX - unitTap.x;
    if (!drag && Math.abs(dx) < 4) return;
    // Use a longer hand travel than the valve cone for fine adjustment.
    if (!drag) {
      drag = { valve: true, id: event.pointerId };
      seek(2.5);
    }
    change({ split: Math.round(unitTap.split - dx / 1.5) });
    return;
  }
  if (drag?.id !== event.pointerId || !stage.classList.contains("free")) return;
  if (scene?.volumeY) {
    // Invert the monotone pinhole projection of the vertical grip.
    const target=scene.volumeY(drag.volume)+yAt(event)-drag.y;
    let { lo, hi, move } = pistonNow();
    if (Math.abs(scene.volumeY(lo)-scene.volumeY(hi))<4) return;
    const rising=scene.volumeY(lo)<scene.volumeY(hi);
    for(let i=0;i<14;i++) {
      const mid=(lo+hi)/2;
      if ((scene.volumeY(mid)<target)===rising) lo=mid;
      else hi=mid;
    }
    move(Math.round(5*(lo+hi))/10);
    return;
  }
  const project = depth ? isoHeight : y => y;
  const { capacity, move } = pistonNow();
  const scale = project(heightFor(0, capacity)) - project(heightFor(1, capacity));
  move(Math.round((drag.volume + (drag.y - yAt(event)) / scale) * 10) / 10);
};
stage.onlostpointercapture = () => { drag = unitTap = null; };

function show(title, content) {
  $("#dialog-title").textContent = title;
  $("article").innerHTML = content;
  modal.showModal();
  modal.scrollTop = 0;
}
function currentGuide() {
  if (demo.stats) {
    const playbackGuide = run.recording ? `<h3>Rolling history</h3>
      <p>The run continues as long as you let it play. The slider records the last ${demo.clock.end} ${demo.clock.unit} of progress. Drag to pause and rewind. Play replays those steps before continuing. Go live jumps to the newest step and resumes.</p>
      <p>Enter a position beside the recorded range to jump within it or simulate up to one window ahead. In Export options, choose Share this view to save the current position and recorded interval. Copy lab URL starts a fresh run. New sample keeps your settings, including whether the run is paused.</p>` : "";
    return $("#equation").innerHTML + playbackGuide + demo.guide;
  }
  const body = demo === temperature ? systemGuides.temperature(run.frame.gas.dim)
    : demo.system ? systemGuides[demo.name] : demo === machine ? machineGuide : guide(demo.name, run.frame.gas.dim, run.params.model, run.frame.gas);
  return body + designNote(demo.name);
}
$("#guide").onclick = () => show(demo.title, currentGuide());
$("#credits").onclick = () => {
  show("Physics, references and credits", currentGuide() + credits + "<pre></pre>");
  $("pre").textContent = $("#notices").textContent;
};
$("#close").onclick = () => modal.close();
modal.onclick = event => { if (event.target === modal) modal.close(); };
const plotCode = () => plot === "pv" && run.params.dim === "2" ? "pa" : plot;
// What a link and a file of this view hold.
function viewParams() {
  const params = new URLSearchParams({ ...run.params, t: run.t,
    plot: plotCode(), view: $(".stage").classList.contains("show-plot") ? "plot" : "chamber", motion: motion ? "on" : "off" });
  workbench.write(params);
  if (run.recording) run.recording.write(params);
  else if (hasPath() || demo === burner) params.set("loop", loop ? "on" : "off");
  if (demo === burner) {
    params.set("detail", "burner");
    if (panels.get(brayton)?.showPlot) params.set("cycleView", "plot");
    params.set("cyclePlot", panels.get(brayton)?.plot ?? "ts");
  }
  if (!withParticles()) params.delete("motion");
  if (demo.stats && !demo.static) params.set("seed", run.sample);
  if (demo.name === "lattice" && run.frame.snapshot) {
    for (const [key,value] of Object.entries(run.frame.snapshot)) params.set(key,value);
  }
  if (turnable()) params.set("depth", camera?.perspective ? "3d" : depth ? "on" : "flat");
  if (labelModes(demo.name).length && labelling !== labelsAtFirst(demo.name)) params.set("labels", labelling);
  if (turnable() && camera) {
    params.set("rotate",camera.free?"on":"off");
    params.set("yaw", camera.yaw);
    params.set("pitch", camera.pitch);
  }
  if (run.frame.going) {
    params.delete("t");
    params.set("span",span);
    params.set("seconds",seconds);
  }
  if (run.frame.live) {
    // The engine starts its run again, so it has no position to keep.
    params.delete("t");
    params.set("curves",shown.join(","));
    params.set("span",span);
    params.set("seconds",seconds);
    params.set("across",across);
    params.set("up",upward);
    if (overlay) params.set("overlay","on");
  }
  if (run.frame.hand?.end) params.set("steps",run.frame.hand.text);
  if (plot === "potential") params.set("energy",potential);
  if (keptRuns.has(demo.name)) params.set("keep",keptText(keptRuns.get(demo.name).params));
  return params;
}
$("#share").onclick = () => {
  const url = new URL(location.href), params = viewParams();
  workbench.closeExport();
  url.hash = `${run.demo.name}?${params}`;
  show("Share this experiment", `<p>${url.protocol === "file:" ? "This file link works on this computer. To share offline, send the HTML file and the part of the link starting with #." : "The link opens this experiment with the same settings and position."}</p>
    ${run.frame.touched && !params.has("edited") ? "<p>This gas has too many particles for a link to hold what you did by hand. The link opens it as it was before.</p>" : ""}
    ${plot === "speeds" ? "<p>The particle sample restarts. Use Plot SVG to keep this exact histogram.</p>" : ""}
    <input aria-label="Experiment link" readonly><button id="copy">Copy link</button><h3>Embed in a page</h3><p>Append <code>&amp;embed=1</code> to the link for a compact view.</p>`);
  const field = $("article input");
  field.value = url.href;
  field.select();
  $("#copy").onclick = async () => {
    field.select();
    try {
      await navigator.clipboard.writeText(field.value);
      $("#copy").textContent = "Copied";
    } catch {
      $("#copy").textContent = "Select and copy the link above";
    }
  };
};

$("#save").onclick = () => savePicture($("#chart"),plotCode());
$("#save-stage").onclick = () => savePicture(stage,"apparatus");
function pictureOf(picture) {
  // Save the displayed frame, including the current angle, particle
  // locations, heat arrows and palette. Strip invisible drag targets.
  const style = getComputedStyle(picture);
  const copy = picture.cloneNode(true);
  if (picture === stage && demo.stats) copy.insertAdjacentHTML("beforeend",cloudImage());
  if (picture === stage && !writing.hasAttribute("hidden")) copy.insertAdjacentHTML("beforeend",writing.innerHTML);
  if (picture === stage && lamp.place) { const { u, v, R, pale } = lamp.place; copy.insertAdjacentHTML("beforeend",glareSvg([u,v],R,lamp.level,pale)); }
  if (picture === stage) {
    const dependent = ".direction,.reference,.flow-in,.flow-out,.stream";
    const live = picture.querySelectorAll(dependent);
    copy.querySelectorAll(dependent).forEach((el,i) => {
      const paint = getComputedStyle(live[i]);
      if (paint.display==="none") el.remove();
      else if (el.matches(".stream")) {
        el.setAttribute("stroke-dasharray",paint.strokeDasharray);
        el.setAttribute("stroke-dashoffset",paint.strokeDashoffset);
      }
    });
    copy.querySelectorAll('[fill="transparent"],[stroke="transparent"],[pointer-events="all"]').forEach(el=>el.remove());
    if (stage.matches(".blackbody") && stage.dataset.theme==="light") {
      copy.querySelector("#particles")?.setAttribute("style","paint-order:stroke;stroke:var(--soft);stroke-width:1.4");
    }
  }
  const model = demo.stats ? demo.stageLabel : fourStroke() ? upper(run.params.cycle) : demo === temperature ? run.params.dim + "D" : demo.system ? demo.fluid : demo === machine ? cycleName(run.frame.path) + " · Ideal air"
    : demo.params.model.text(run.params.model) + " · " + run.params.dim + "D";
  const title = [demo.title,model,picture.getAttribute("aria-label")].join(" · ")
    .replaceAll("&","&amp;").replaceAll("<","&lt;");
  const [x,y,w,least] = (copy.getAttribute("viewBox") ?? "0 0 510 314").split(" ").map(Number), h = Math.max(314,least);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1020" height="${Math.round(1020*h/w)}" viewBox="${[x,y,w,h].join(" ")}" color="var(--soft)" font-family="sans-serif">
    <title>${title}</title>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="var(--paper)"/>${copy.innerHTML}</svg>`.replace(/var\((--[\w-]+)\)/g, (_, k) => style.getPropertyValue(k));
  return { svg, box:[x,y,w,h] };
}
const substance = () => demo.stats ? "statistics" : run.params.cycle || (demo.system && demo !== temperature ? demo.fluid.toLowerCase().replaceAll(" ", "-") : run.params.dim + "d");
function savePicture(picture,code) {
  workbench.closeExport();
  keep(`${demo.name}-${substance()}-${code}.svg`,() => new Blob([pictureOf(picture).svg],{type:"image/svg+xml"}));
}
// A line at the foot of the page says what became of a file, with one button at most.
const tell = newsLine($("#keep-news"),() => !!filmed);
async function keep(name, make) {
  try { tell(await give(name,await make()) === false ? "Nothing was saved." : "Saved "+name); }
  catch { tell("That could not be saved."); }
}
const picked = () => {
  // The curves of an engine that has stopped fade on the page alone, so draw them again.
  if (filmed && run.frame.live && standing(run.frame.live)) render();
  return ({ both:[stage,$("#chart")], stage:[stage], chart:[$("#chart")] })[$("#keep-what").value].map(pictureOf);
};
const paperOf = () => getComputedStyle(stage).getPropertyValue("--paper").trim() || "#000";
$("#save-png").onclick = () => {
  workbench.closeExport();
  keep(fileName(demo.name,"png"),async () => {
    const list = picked(), canvas = canvasFor(list,4);
    await paint(canvas,list,paperOf());
    return pngOf(canvas);
  });
};
let filmed = null;
$("#record-video").onclick = () => {
  workbench.closeExport();
  if (filmed) return;
  const name = demo.name;
  try { filmed = filming(picked,paperOf); } catch (error) { return tell(error.message); }
  const show = () => tell(`Recording · ${Math.floor(filmed.seconds)} s`,"Stop and save",() => filmed?.stop()), clock = setInterval(show,500);
  show();
  const finish = () => { clearInterval(clock); filmed = null; };
  filmed.done.then(({blob,ending}) => { finish(); return keep(fileName(name,ending),() => blob); },() => { finish(); tell("The video could not be recorded."); });
};
$("#save-csv").onclick = () => {
  workbench.closeExport();
  const f = run.frame, table = (f.going && demo.running.table(plot,f.going)) || (f.live && liveTable(plot,{...f,params:run.params,map})) || tableOf(demo,{...f,params:run.params},run.end,plot);
  keep(fileName(demo.name+"-"+plotCode(),"csv"),() => new Blob([csvOf(table)],{type:"text/csv"}));
};
function setup() {
  const view = Object.fromEntries(viewParams());
  for (const key of Object.keys(run.params)) delete view[key];
  return setupText(run.demo.name,run.params,view);
}
$("#save-json").onclick = () => {
  workbench.closeExport();
  keep(fileName(demo.name,"json"),() => new Blob([setup()],{type:"application/json"}));
};
// Opens as its link would, so every value goes through the same checks.
function openSetup(text) {
  const link = "#"+setupLink(text,labs.map(d => d.name));
  try { history.pushState(null,"",link); } catch { location.hash = link; }
  openLab();
}
async function openFile(file) {
  if (!file) return;
  const was = setup();
  try {
    openSetup(file.size>1e5 ? "" : await file.text());
    tell("Opened "+file.name,"Go back",() => { openSetup(was); tell("Back to what was here."); });
  } catch (error) { tell(/^This /.test(error.message) ? error.message : "This file cannot be opened."); }
}
$("#open-json").onclick = () => $("#json-file").click();
$("#json-file").onchange = ({target}) => {
  workbench.closeExport();
  openFile(target.files[0]);
  target.value = "";
};
const carries = event => [...(event.dataTransfer?.types ?? [])].includes("Files");
apparatus.addEventListener("dragover",event => { if (carries(event)) event.preventDefault(); });
apparatus.addEventListener("drop",event => {
  if (!carries(event)) return;
  event.preventDefault();
  openFile(event.dataTransfer.files[0]);
});

// How many times as fast as usual a Stirling engine is played.
const paceOf = () => timing()?.now ?? 1;
let settled = null; // the machine whose last picture shows it at rest
let last = 0, lastPath, lastLeg, lastPlot, lastPhase;
// The shortest time between two pictures in seconds. Auto follows the screen where
// motion is continuous, but leaves a fifth of the time free for everything else.
let cost = 0;
function pause() {
  const {rate} = root.dataset;
  if (rate==="full") return 0;
  if (rate==="60") return 1/66;
  // Fast playback takes every picture that the screen has, or the wheel would jump.
  if (rate==="auto" && (playing && (run.frame.live || run.frame.going || demo === first || paceOf() > 2))) return 1/125;
  return rate==="auto" && demo.waits ? Math.min(1.25*cost,1/32) : 1/32;
}
const meter = frameMeter($("#meter"));
function tick(now) {
  const elapsed = Math.min((now - last) / 1000, 0.08);
  meter.refresh(now,playing);
  if (elapsed >= pause()) {
    last = now;
    const begin = performance.now();
    let moved = begin, drew = false;
    if (!modal.open && !gallery.open && !document.hidden) {
      let changed = false;
      if (motion && demo === temperature) {
        const {va,vb} = run.frame.gas;
        flights[0] += flightStep(va,elapsed,run.frame.gas.dim);
        flights[1] += flightStep(vb,elapsed,run.frame.gas.dim);
      } else if (motion) {
        const step = elapsed * 34 * Math.sqrt(run.frame.gas.T / 300);
        distance += step;
        traversals += step / travelHeight(run.frame);
        changed = refresh(run.frame.gas, distance, traversals, elapsed);
      }
      // Between walls that leak, time passes while nobody does anything.
      const { hand } = run.frame, aged = hand?.leaky && !playing && run.t === run.end && hand.wait(elapsed*paceOf());
      if (aged) {
        handSteps = hand.text;
        run.seek(run.end);
        time.max = run.end;
      }
      const touched = useHands(elapsed,now);
      playGame(now);
      keepRecords(elapsed,now);
      let resting = false;
      if ((touched || aged) && !playing) render();
      if (playing && hasPath() && !brush.holding(run) && !touch.holding(run)) {
        const previous = run.t;
        const passed = elapsed * paceOf(), open = (root.dataset.blur === "long" ? .1 : Math.min(elapsed,1/40))/elapsed;
        const { live, going } = run.frame;
        if (going) {
          resting = going.idle;
          if (!resting) going.run(passed,1.2*elapsed*Math.min(1,paceOf()));
          run.seek(going.t);
          gone = 0;
        } else if (live) {
          // An engine at rest whose air has settled has nothing new to show.
          resting = live.idle && !touched;
          if (resting) live.coolPad(passed);
          if (!resting && (!kicked?.still || now-kicked.at > landing)) live.run(passed);
          run.seek(live.t);
          // A wheel that is followed in time has one state, so it has no blur.
          keepUp(elapsed);
          gone = live.loose ? 0 : live.path.at(live.t).rpm/15*passed*open;
        } else if (run.frame.crankTime) run.seek(run.frame.crankTime(run.t, passed, loop && demo.name === "stirling"));
        else if (loop && demo.name === "stirling") run.seek((run.t + run.pace * passed) % run.end);
        else if (run.frame.hand) {
          run.frame.hand.play(passed);
          run.seek(run.t);
        } else run.advance(run.pace * passed);
        if (!live && !going) gone = ((run.t-previous+4) % 4)*open;
        moved = performance.now();
        if (run.t >= run.end && !live && !going) {
          if (loop) run.seek(0);
          else playing = false;
        }
        // A fresh sample may arrive only twice per second. Keep the
        // labels steady between samples, except for continuous motion.
        const animated = !demo.stats || demo.clock.smooth || demo.name==="mixing" || run.params.speed==="slow";
        const index = t => Math.floor(t/demo.clock.step+1e-9);
        if (resting && !going) wheelButton();
        else if (resting && settled === going) showActions(demo.running.hintOf(going));
        else if (animated || !playing || index(previous)!==index(run.t)) { render(); drew = true; settled = resting ? going : null; }
      } else if (motion && demo === temperature) drawStage(run.frame);
      else if (motion) {
        drawDots();
        if (changed && plot === "speeds") $("#chart").innerHTML = speedChart(run.frame.gas);
      }
    }
    if (drew) {
      const end = performance.now();
      cost += .15*((end-begin)/1000-cost);
      meter.picture(moved-begin,end-moved);
    }
  }
  requestAnimationFrame(tick);
}

reduced.addEventListener("change", () => {
  if (reduced.matches) {
    playing = motion = false;
    playback();
  }
});
window.addEventListener("hashchange", openLab);
openLab();
requestAnimationFrame(tick);
