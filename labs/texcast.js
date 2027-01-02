// TeXCast calls svg() in Node for a PDF page and mount() in the live deck.
// Every mount has its own clock. A slide's time is the lab's path position
// (one per leg), so reversing a transition reproduces the same picture.
import { labs, gas, first, engine, machine } from "./models.js";
import { Run } from "./kit/run.js";
import { settle } from "./kit/define.js";
import { particleProjection, travelHeight } from "./chamber.js";
import { particleRGB } from "./colour.js";
import { speedChart, correctionChart } from "./distributions.js";
import { spectrumChart } from "./spectrum.js";
import { flywheelChart } from "./flywheel.js";
import { cameraState, projectionCamera } from "./space.js";
import { energyColours } from "./energy-bands.js";
import { spatial, isSolid } from "./spatial.js";
import { sharedPlot } from "./energy-ui.js";

const off = value => ["off", "false", "0", "no", "flat"].includes(String(value));
const start = demo => demo === gas ? 1 : demo.steady ? 2 : 0;

function settings(demo, values) {
  const { time:at, play, depth, yaw, pitch, picture, plot, theme = "light", ...given } = values;
  let time = at, params = given;
  if (time != null && !Number.isFinite(+time)) throw new RangeError("Expected a finite lab time");
  if (theme !== "dark" && theme !== "light") throw new RangeError("Expected a light or dark theme");
  // TeXCast interpolates numeric keys unless the author sets types={dim=discrete}.
  if (params.dim > 2 && params.dim < 3) params.dim = Math.round(params.dim);
  // A lab can read a slide from before its clock changed.
  if (demo.slide) ({ params, time } = demo.slide(params,time == null ? null : +time));
  const name = picture === "chart" || picture === "plot" ? plot ?? demo.plots?.[0] ?? "pv"
    : picture ?? plot ?? "stage";
  const plots = demo.plots ?? (demo === machine ? ["pv", "ts", "potential", "lost", "flywheel"]
    : ["pv", ...(demo === first ? ["energy"] : []), "speeds", "spectrum", "corrections", ...(demo === engine ? ["ts", "potential", "lost"] : [])]);
  if (name !== "stage" && !(name === "card" && demo.pictures.card) && !plots.includes(name)) throw new RangeError(`Unknown picture for ${demo.name}: ${name}`);
  return {
    params: settle(demo, params), theme, picture: name, time: time == null ? null : +time,
    play: !demo.static && time == null && !off(play) && (name === "stage" || name === "card" || !(demo === gas || demo.steady || demo.name === "vortex")),
    depth: !off(depth), plot: plots.includes(plot) ? plot : undefined,
    camera: !off(depth) && (depth==="3d" || depth==="perspective" || yaw!=null || pitch!=null)
      ? cameraState(yaw,pitch,depth==="3d" || depth==="perspective") : undefined,
  };
}

// Integrate the illustrative particle speeds from a fixed starting point.
// Unlike a live random bath, this permits seeking in either direction. The
// tracks and temperature scale are the same as in the standalone chamber.
function populate(svg, frame, seconds) {
  const { t, path } = frame;
  let distance = 0, traversals = 0, index = 0;
  function move(gas, elapsed) {
    const step = elapsed * 34 * Math.sqrt(gas.T / 300);
    distance += step;
    traversals += step / travelHeight({ ...frame, gas });
  }
  for (let u = 0; u < t; u += .125) {
    const span = Math.min(.125, t - u);
    move(path.at(u + span / 2), 3 * span);
  }
  move(frame.gas, seconds);
  const heat = svg.match(/data-heat="(\w+)"/)?.[1];
  return svg.replace(/<g id="particles"[^>]*>[\s\S]*?<\/g>/, dots =>
    dots.replace(/<circle r="([^"]+)"\/>/g, (_, r) => {
      const p = frame.scene ? frame.scene.particle(index++,distance,traversals) : particleProjection(index++, frame, distance, traversals, frame.front, frame.depth);
      return `<circle r="${r}" transform="${p.transform}" opacity="${p.opacity}"/>`;
    }))
    .replace(/<text class="reference"[^>]*>.*?<\/text>/g, "")
    .replace(/<path class="flow-(in|out)"[^>]*\/>/g, (arrow, dir) => dir === heat ? arrow : "");
}

function pictureOf(run, options, seconds) {
  const { demo } = run;
  const { picture } = options;
  if (demo.stats) {
    const frame = {...run.frame,params:run.params,light:options.theme==="light",plot:picture==="stage" ? options.plot ?? demo.plots[0] : picture,...(options.camera && demo.solid?.(run.params) && {camera:options.camera})};
    return picture==="stage" ? demo.pictures.stage(frame) : demo.pictures.chart(frame,picture);
  }
  const { depth } = options;
  const frame = { ...run.frame, params:run.params, depth, light:options.theme==="light", camera:projectionCamera(depth,options.camera,isSolid(demo.name)), plot:options.plot, front: !depth };
  if (picture === "card") return populate(demo.pictures.card({ ...frame, front: true, depth: false }), { ...frame, front: true, depth: false }, seconds);
  if (picture === "energy" && demo === first) return demo.pictures.energy(frame);
  if (picture === "stage") {
    const projected = frame.camera && spatial(demo,frame);
    const body = projected?.svg ?? demo.pictures.stage(frame, false);
    frame.scene = projected?.c;
    if (demo === gas || demo === first || demo === engine) return populate(body, frame, seconds);
    if (demo.steady) return body.replaceAll('class="stream"', `stroke-dasharray="8 8" stroke-dashoffset="${-32 * seconds / .65}"`);
    return body;
  }
  if (picture === "speeds") return speedChart(frame.gas);
  if (picture === "spectrum") return spectrumChart(frame.gas);
  if (picture === "corrections") return correctionChart(frame.gas);
  if (picture === "flywheel") return flywheelChart(frame);
  return demo.pictures.chart(frame, demo.system || sharedPlot(demo.name,picture) ? picture : picture === "ts");
}

// Resolve the page palette before handing SVG to librsvg. A unique prefix
// on live paint servers lets two differently themed figures share a slide.
function draw(run, settings, box, themes, prefix, seconds = 0) {
  const { width, height } = box;
  if (!(Number.isFinite(+width) && +width > 0 && Number.isFinite(+height) && +height > 0)) {
    throw new RangeError("Expected positive component dimensions in mm");
  }
  const palette = { ...energyColours[settings.theme], ...themes[settings.theme] };
  // A lab with more to draw around its apparatus has a taller picture.
  const view = settings.picture === "stage" && run.demo.box || "0 0 510 314", tall = view.split(" ")[3];
  const light = settings.theme === "light";
  const colour = run.params.colour;
  const outline = light && colour === "blackbody"
    ? ' stroke="var(--soft)" stroke-width="1.4" paint-order="stroke"' : "";
  const body = pictureOf(run, settings, seconds)
    .replace('id="particles"', 'id="particles"' + outline)
    .replace(/var\(--([\w-]+)\)/g, (_, name) => {
      if (name === "particle") return `rgb(${particleRGB(run.frame.gas.T, colour, light)})`;
      return palette[name];
    })
    .replace(/(id="|url\(#)([\w-]+)/g, `$1${prefix}$2`)
    .replace(/ style="cursor:[^"]*"/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${+width}mm" height="${+height}mm" viewBox="${view}" color="${palette.soft}" font-family="Arial, sans-serif">
    <title>${run.demo.title.replaceAll("&", "&amp;")}</title>
    <rect width="510" height="${tall}" fill="${palette.paper}"/>${body}</svg>`;
}

let serial = 0;
function mount(demo, el, values, box, themes) {
  const prefix = `thermo-${++serial}-`;
  const run = new Run(demo, {}, {seed:42});
  const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  let options, id, last, seconds = 0, closed = false;
  const render = () => { el.innerHTML = draw(run, options, box, themes, prefix, seconds); };
  function tick(now) {
    if (closed) return;
    const elapsed = Math.min(.08, (now - (last ?? now)) / 1000);
    last = now;
    if (demo === gas || demo.steady) seconds += elapsed;
    else {
      if (run.frame.crankTime) run.seek(run.frame.crankTime(run.t, elapsed));
      else run.advance(elapsed * run.pace);
      if (run.t >= Math.min(run.end,demo.clock.end ?? Infinity)) run.seek(0);
    }
    render();
    id = requestAnimationFrame(tick);
  }
  function schedule() {
    if (id != null) cancelAnimationFrame(id);
    id = last = null;
    if (options.play && !reduced?.matches) id = requestAnimationFrame(tick);
  }
  function update(next) {
    if (closed) return;
    const previous = options, t = previous ? run.t : start(demo);
    options = settings(demo, next);
    // Slide settings hold from time zero. Only the live gallery retains an
    // evolved grid when the bath is changed, or two bodies when they are joined.
    const outcome = run.set(options.params);
    if (["lattice","temperature"].includes(demo.name) && outcome==="kept") run.reset();
    run.seek(options.time ?? t);
    if (options.time !== null) seconds = 0;
    render();
    if (previous?.play !== options.play) schedule();
  }
  update(values);
  reduced?.addEventListener("change", schedule);
  return { update, destroy() {
    closed = true;
    if (id != null) cancelAnimationFrame(id);
    reduced?.removeEventListener("change", schedule);
    run.close();
    el.innerHTML = "";
  } };
}

export function components(themes) {
  return Object.fromEntries(labs.map(demo => [`thermokit-${demo.name}`, {
    svg(values, box) {
      const options = settings(demo, values);
      const run = new Run(demo, options.params, {seed:42});
      run.seek(options.time ?? start(demo));
      try { return draw(run, options, box, themes, `thermo-${demo.name}-`); }
      finally { run.close(); }
    },
    mount: (el, values, box) => mount(demo, el, values, box, themes),
  }]));
}
