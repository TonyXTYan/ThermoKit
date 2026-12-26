import { Run } from "./kit/run.js";
import { labs, gas, first, engine } from "./models.js";
import { moveParticles, heightFor } from "./chamber.js";
import { pressureMax } from "./chart.js";
import { guide, credits } from "./guide.js";

const $ = selector => document.querySelector(selector);
const icons = {
  reset: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
  share: "M10 14l4-4M8 11l-3 3a4.25 4.25 0 0 0 6 6l3-3M16 13l3-3a4.25 4.25 0 0 0-6-6l-3 3",
  play: "M6 4l13 8-13 8Z", pause: "M8 5v14M16 5v14",
  previous: "M6 5v14M19 5L9 12l10 7Z", next: "M18 5v14M5 5l10 7-10 7Z",
  moon: "M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z",
  sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0",
  book: "M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  close: "M5 5l14 14M19 5 5 19", bulb: "M9 17v-2a7 7 0 1 1 6 0v2ZM10 21h4",
  "ideal-gas": "M4 4v16h16V4M4 9h16M12 9V2M9 2h6M9 15h.2M15 13h.2M14 17h.2",
  "first-law": "M3 3v18h18M7 15V6h12v9ZM7 6l4 3m8 6-4-3",
  carnot: "M21 11a9 9 0 0 0-16-5L3 9m0-5v5h5M3 13a9 9 0 0 0 16 5l2-3m0 5v-5h-5",
};
const icon = name => `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="${name === "pause" ? 3 : 1.8}"><path d="${icons[name]}"/></svg>`;
for (const i of document.querySelectorAll("[data-icon]")) i.outerHTML = icon(i.dataset.icon);
$("nav").innerHTML = labs.map(d => `<a href="#${d.name}">${icon(d.name)}${d.tab}</a>`).join("");
const root = document.documentElement;
const time = $("#time");
const stage = $("#stage");
const modal = $("dialog");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
let demo, run, ts, playing, motion, distance;
const num = (n, digits = 1) => Number(n.toFixed(digits)).toFixed(digits).replace("-", "−");
const upper = s => s[0].toUpperCase() + s.slice(1);

function setting(key, value) {
  const p = demo.params[key];
  if (p.kind !== "range" || !Number.isFinite(Number(value)) || value === "") return value;
  return Number((Math.round(Number(value) / p.step) * p.step).toFixed(2));
}

function openLab() {
  const [name, query] = location.hash.slice(1).split("?");
  const options = new URLSearchParams(query);
  demo = labs.find(d => d.name === name) || gas;
  run?.close();
  run = new Run(demo);
  for (const key of Object.keys(demo.params)) {
    if (!options.has(key)) continue;
    try { run.set({ [key]: setting(key, options.get(key)) }); }
    catch (e) { if (!(e instanceof RangeError)) throw e; }
  }
  const t = Number(options.get("t"));
  run.seek(demo === gas ? 1 : Number.isFinite(t) ? t : 0);
  ts = demo === engine && options.get("plot") === "ts";
  motion = !reduced.matches && options.get("motion") !== "off";
  playing = false;
  distance = 0;
  root.classList.toggle("embed", options.get("embed") === "1");
  if (options.has("theme")) root.dataset.theme = options.get("theme") === "light" ? "light" : "dark";
  $("#theme").innerHTML = icon(root.dataset.theme === "light" ? "moon" : "sun");
  document.title = demo.title + " · ThermoKit";
  $("h1").textContent = demo.title;
  $("#line").textContent = demo.line;
  for (const a of document.querySelectorAll("nav a")) {
    if (a.hash === "#" + demo.name) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  $("#timeline").hidden = demo === gas;
  $("#switch").hidden = demo !== engine;
  time.max = run.end;
  controls();
  render();
}

function track(el) {
  el.style.setProperty("--value", `${100 * (el.value - el.min) / (el.max - el.min)}%`);
}

function controls() {
  $("#controls").innerHTML = Object.entries(demo.params).map(([key, p]) => {
    const field = p.kind === "choice" ?
      `<select id="${key}">${p.options.map(([v, title]) => `<option value="${v}">${title}</option>`).join("")}</select>` :
      `<input id="${key}" type="range" min="${p.min}" max="${p.max}" step="${p.step}">`;
    return `<div class="control" id="${key}-control"><div><label for="${key}">${p.label}</label><output for="${key}"></output></div>${field}</div>`;
  }).join("");
  sync();
}

function sync() {
  const p = run.params;
  for (const [key, spec] of Object.entries(demo.params)) {
    const el = $("#" + key);
    const wrapper = el.closest(".control");
    wrapper.hidden = spec.when && !spec.when(p);
    el.value = p[key];
    if (spec.kind !== "range") continue;
    const value = num(p[key], spec.step === 0.05 ? 2 : spec.step === 0.1 ? 1 : 0) + " " + spec.unit;
    wrapper.querySelector("output").textContent = value;
    el.setAttribute("aria-valuetext", value);
    track(el);
  }
  stage.classList.toggle("free", demo === gas && p.kind !== "isochoric");
}

function change(settings) {
  const t = run.t;
  run.set(settings);
  run.seek(t);
  sync();
  render();
}

const stat = (name, symbol, value, unit) => `<div class="stat">${name} <em>${symbol}</em><b>${value} <small>${unit}</small></b></div>`;
const joules = value => `${num(value)} J`;
const key = (type, label) => `<span><i class="${type}"></i>${label}</span>`;
function details({ kind, path, other }) {
  const { params: p } = run;
  $("#compare").hidden = demo === gas;
  if (demo === gas) {
    const law = { isothermal: "T fixed", isochoric: "V fixed", isobaric: "P fixed", adiabatic: "No heat transfer" }[kind];
    $("#caption").innerHTML = `<b>PV = nRT</b><span>${law}</span>`;
    $("#legend").innerHTML = key("", upper(kind)) + key("dot", "Initial state") + (kind === "isochoric" ? "" : key("area", "Work"));
    $("#try p").textContent = {
      isothermal: "Set the volume to 8 L, half the initial 16 L. What happens to the pressure? Expand back to 16 L and check the energy balance.",
      isochoric: "With the piston locked at 16 L, double the initial temperature using the temperature slider. Where does the heat go?",
      isobaric: "Expand from 16 L to 32 L. The pressure stays fixed. How much of the heat supplied goes into work?",
      adiabatic: "Compress to 8 L, then switch to isothermal. Why does insulation make the same compression take more work?",
    }[kind];
  } else if (demo === first) {
    $("#caption").textContent = `${run.t === 2 ? "Final state" : upper(kind)} · ${p.route === "heat" ? "Raise pressure first" : "Expand first"}`;
    $("#legend").innerHTML = key("", "Selected path") + key("alternate", "Other path") + key("area", "Work so far");
    const both = p.route === "heat" ? [path, other] : [other, path];
    $("#compare").innerHTML = `<h2>Complete paths</h2><table><thead><tr><th>Path</th><th>Q (J)</th><th>W (J)</th><th>ΔU (J)</th></tr></thead>
      <tbody>${both.map((r, i) => `<tr class="${r === path ? "active" : ""}"><td>${i ? "Expand first" : "Raise pressure first"}</td><td>${num(r.Q)}</td><td>${num(r.W)}</td><td>${num(r.dU)}</td></tr>`).join("")}</tbody></table>
      <p>The difference in work is ${joules(both[0].W - both[1].W)}, the area between the two paths.</p>`;
    $("#try p").textContent = "Stop at the first corner, then switch paths. Compare the work so far. Step to the end to check that the final internal energy is the same.";
  } else {
    const reversed = p.mode !== "engine";
    const result = reversed ? `COP ${(p.mode === "fridge" ? path.copCooling : path.copHeating).toFixed(2)}` : `Efficiency ${num(100 * path.efficiency)}%`;
    $("#caption").innerHTML = `<span>${p.hot} K ↔ ${p.cold} K</span><strong>${result}</strong>`;
    $("#legend").innerHTML = key("", "Hot") + key("cold", "Cold") + key("grey", "Adiabatic") + key("area", ts ? "Net heat" : "Net work");
    $("#compare").innerHTML = `<h2>One full cycle · ${result}</h2><table><thead><tr><th>Hot reservoir</th><th>Cold reservoir</th><th>Work ${reversed ? "in" : "out"}</th></tr></thead>
      <tbody><tr><td>${joules(Math.abs(path.Qhot))} ${reversed ? "to" : "from"} hot</td><td>${joules(Math.abs(path.Qcold))} ${reversed ? "from" : "to"} cold</td><td>${joules(Math.abs(path.W))}</td></tr></tbody></table>
      <p>${reversed ? "The coefficient of performance divides heat " + (p.mode === "fridge" ? "removed from the cold reservoir" : "delivered to the hot reservoir") + " by work supplied." : "Efficiency is work output divided by heat taken from the hot reservoir."}</p>`;
    $("#try p").textContent = "Change the expansion ratio. Compare the area inside the loop with the machine’s performance. What changes when you bring the two temperatures closer?";
  }
}

function playback() {
  $("#motion").innerHTML = icon(motion ? "pause" : "play") + (motion ? "Pause particles" : "Animate particles");
  $("#play").innerHTML = icon(playing ? "pause" : "play") + (playing ? "Pause" : run.t === run.end ? "Replay" : "Play");
}

function render() {
  const f = run.frame, s = f.gas;
  stage.innerHTML = demo.pictures.stage(f, stage.classList.contains("free"), pressureMax(f));
  drawDots();
  $("#chart").innerHTML = demo.pictures.chart(f, ts);
  $("#chart-title").textContent = ts ? "Temperature–entropy" : "Pressure–volume";
  $("#chart").setAttribute("aria-label", $("#chart-title").textContent + " diagram");
  $("#switch").textContent = ts ? "Show P–V" : "Show T–S";
  $("#readings").innerHTML = stat("Pressure", "P", num(s.P), "kPa") + stat("Volume", "V", num(s.V), "L") +
    stat("Temperature", "T", num(s.T), "K") + stat("Amount", "n", num(s.n, 2), "mol");
  $("#energy").innerHTML = stat("Heat", "Q", num(s.Q), "J") + stat("Work", "W", num(s.W), "J") + stat("Change in energy", "ΔU", num(s.dU), "J");
  if (demo !== gas) {
    time.value = run.t;
    track(time);
    $("#previous").disabled = run.t === 0;
    $("#next").disabled = run.t === run.end;
    $("#leg").textContent = run.t === run.end ? (demo === engine ? "Cycle complete" : "Path complete") : `Leg ${f.leg + 1} of ${run.end} · ${upper(f.kind)}`;
  }
  // Preserve button focus and table text while a stroke is playing.
  if (!playing || f.leg !== lastLeg || lastPath !== f.path) {
    details(f);
    playback();
    lastPath = f.path;
    lastLeg = f.leg;
  }
}

function drawDots() {
  const { gas: s, capacity } = run.frame;
  moveParticles($("#particles"), distance, heightFor(0, capacity) - heightFor(s.V, capacity));
}

$("#controls").oninput = ({ target }) => change({ [target.id]: target.value });
$("#reset").onclick = () => {
  run.close();
  run = new Run(demo);
  if (demo === gas) run.seek(1);
  distance = 0;
  playing = ts = false;
  motion = !reduced.matches;
  sync();
  render();
};
$("#switch").onclick = () => { ts = !ts; render(); };
$("#theme").onclick = () => {
  const light = root.dataset.theme !== "light";
  root.dataset.theme = light ? "light" : "dark";
  $("#theme").innerHTML = icon(light ? "moon" : "sun");
};
$("#motion").onclick = () => { motion = !motion; playback(); };
$("#play").onclick = () => {
  if (run.t === run.end) run.seek(0);
  playing = !playing;
  playback();
  render();
};
function seek(t) {
  playing = false;
  run.seek(t);
  render();
}
time.oninput = () => seek(Number(time.value));
$("#previous").onclick = () => seek(Math.ceil(run.t) - 1);
$("#next").onclick = () => seek(Math.floor(run.t) + 1);

let drag;
const yAt = event => new DOMPoint(event.clientX, event.clientY).matrixTransform(stage.getScreenCTM().inverse()).y;
stage.onpointerdown = event => {
  if (!stage.classList.contains("free") || !event.target.closest("#piston") || event.button !== 0) return;
  stage.setPointerCapture(event.pointerId);
  drag = { y: yAt(event), volume: run.params.volume, id: event.pointerId };
};
stage.onpointermove = event => {
  if (drag?.id !== event.pointerId || demo !== gas) return;
  const scale = heightFor(0, 36) - heightFor(1, 36);
  change({ volume: Math.round((drag.volume + (drag.y - yAt(event)) / scale) * 10) / 10 });
};
stage.onlostpointercapture = () => { drag = null; };

function show(title, content) {
  $("#dialog-title").textContent = title;
  $("article").innerHTML = content;
  modal.showModal();
  modal.scrollTop = 0;
}
$("#guide").onclick = () => show(demo.title, guide(demo.name));
$("#credits").onclick = () => {
  show("Physics, references and credits", guide(demo.name) + credits + "<pre></pre>");
  $("pre").textContent = $("#notices").textContent;
};
$("#close").onclick = () => modal.close();
modal.onclick = event => { if (event.target === modal) modal.close(); };
$("#share").onclick = () => {
  const url = new URL(location.href);
  const params = new URLSearchParams({ ...run.params, t: run.t, theme: root.dataset.theme,
    plot: ts ? "ts" : "pv", motion: motion ? "on" : "off" });
  url.hash = `${demo.name}?${params}`;
  show("Share this experiment", `<p>${url.protocol === "file:" ? "This file link works on this computer. To share offline, send the HTML file and the part of the link starting with #." : "The link opens this experiment with the same settings and position."}</p>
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

$("#save").onclick = () => {
  const style = getComputedStyle(root);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1020" height="628" viewBox="0 0 510 314" color="var(--soft)" font-family="sans-serif">
    <title>${demo.title} · ${$("#chart-title").textContent}</title>
    <rect width="510" height="314" fill="var(--panel)"/>${$("#chart").innerHTML}</svg>`.replace(/var\((--\w+)\)/g, (_, k) => style.getPropertyValue(k));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  a.download = `${demo.name}-${ts ? "ts" : "pv"}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

let last = 0, lastPath, lastLeg;
function tick(now) {
  const elapsed = Math.min((now - last) / 1000, 0.08);
  if (elapsed >= 1 / 32) {
    last = now;
    if (!modal.open) {
      if (motion) distance += elapsed * 38 * Math.sqrt(run.frame.gas.T / 300);
      if (playing) {
        run.advance(run.pace * elapsed);
        if (run.t >= run.end) playing = false;
        render();
      } else if (motion) drawDots();
    }
  }
  requestAnimationFrame(tick);
}

window.addEventListener("hashchange", openLab);
openLab();
requestAnimationFrame(tick);
