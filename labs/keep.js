import { plotted } from "./stat-axes.js";
import { speedChart, correctionChart } from "./distributions.js";
import { spectrumChart } from "./spectrum.js";

// Files that leave a lab and come back: tables, setups, pictures and films. All are
// made in the page and nothing is sent anywhere.

const format = "physics-kits-setup", most = 1e5; // letters: a setup has a few hundred

// A table as CSV: names first, then a row for each point.
export function csvOf({ columns, rows }) {
  const cell = v => typeof v === "number" ? (Number.isFinite(v) ? String(Number(v.toPrecision(9))) : "") : /[",\n]/.test(String(v ?? "")) ? `"${String(v).replaceAll('"','""')}"` : String(v ?? "");
  return [columns,...rows].map(row => row.map(cell).join(",")).join("\n")+"\n";
}

const units = { T:"K", hotT:"K", coldT:"K", Tt:"K", ta:"K", tb:"K", eq:"K", angle:"rad", deg:"deg", rpm:"rpm", seconds:"s" };
const perKilogram = { P:"kPa", Pt:"kPa", v:"m3/kg", vHot:"m3/kg", vCold:"m3/kg", u:"kJ/kg", h:"kJ/kg", Q:"kJ/kg", W:"kJ/kg", hotHeat:"kJ/kg", coldHeat:"kJ/kg", stored:"kJ/kg", s:"kJ/(kg K)" };
const numbers = list => (Array.isArray(list) || ArrayBuffer.isView(list)) && list.length>1 && Array.from(list).every(v => typeof v === "number");
// The numbers behind a lab, whichever it is. A lab with a path gives the whole path.
// A lab of chances gives its history, or the longest lists that it shows, side by side.
const gasCharts = { speeds:speedChart, corrections:correctionChart, spectrum:spectrumChart };
export function tableOf(demo, frame, end, plot) {
  const { path } = frame;
  // What the plot draws, where the plot says so. The others follow the path.
  const drawn = plot && (gasCharts[plot] || demo.plots) ? plotted(() => gasCharts[plot] ? gasCharts[plot](frame.gas) : demo.pictures.chart(frame,plot)) : null;
  if (drawn) return drawn;
  if (path?.at) {
    const names = Object.entries(path.at(0)).filter(([,v]) => typeof v === "number").map(([k]) => k);
    if (names.length) {
      const named = k => { const unit = units[k] ?? (demo.system && names.includes("v") ? perKilogram[k] : undefined); return unit ? `${k} (${unit})` : k; };
      const last = path.end ?? end, points = Array.from({length:481},(_,i) => last*i/480);
      return { columns:["position",...names.map(named)], rows:points.map(t => { const at = path.at(t); return [t,...names.map(k => at[k])]; }) };
    }
  }
  const records = ["history","trace","splits","trials"].map(name => frame[name]).find(list => list?.length>1);
  if (records) {
    const list = Array.from(records), names = typeof list[0] === "object" ? Object.keys(list.at(-1)).filter(k => list.some(row => typeof row[k] === "number")) : [];
    return names.length ? { columns:["index",...names], rows:list.map((row,i) => [i,...names.map(k => row[k])]) } : { columns:["index","value"], rows:list.map((v,i) => [i,v]) };
  }
  // Lists of one length belong together. Take the largest such family.
  const lists = Object.entries(frame).filter(([k,v]) => k !== "window" && numbers(v)), families = Object.values(lists.reduce((all,it) => ((all[it[1].length] ??= []).push(it),all),{}));
  const kept = families.sort((a,b) => b.length-a.length || b[0][1].length-a[0][1].length)[0];
  if (kept) return { columns:["index",...kept.map(([k]) => k)], rows:Array.from({length:kept[0][1].length},(_,i) => [i,...kept.map(([,v]) => v[i])]) };
  const single = Object.entries({...frame,...path,...frame.gas}).filter(([,v]) => typeof v === "number");
  return { columns:["name","value"], rows:single };
}

// A setup is what a link holds: every setting, and the view.
export function setupText(lab, settings, view) {
  return JSON.stringify({ format, version:1, kit:"ThermoKit", lab, settings, view },null,2)+"\n";
}
// What follows # in the address of such a setup. A file can come from anyone, so it goes
// through the same checks as an address, and nothing in it is run. An error says why in
// words for the reader, and begins with "This ".
export function setupLink(text, names) {
  let it = null;
  try { if (text.length<=most) it = JSON.parse(text); } catch { /* It is not one of ours. */ }
  const plain = v => v === undefined || (v !== null && typeof v === "object" && !Array.isArray(v));
  if (it?.format !== format || !it.settings || !plain(it.settings) || !plain(it.view)) throw new Error("This file is not a setup of a lab.");
  if (it.version !== 1) throw new Error("This setup is from a newer version of the labs.");
  if (it.kit !== "ThermoKit" || !names.includes(it.lab)) throw new Error("This setup is for a lab that is not in ThermoKit.");
  const query = new URLSearchParams();
  for (const [key,value] of Object.entries({...it.view,...it.settings})) if (["string","number","boolean"].includes(typeof value)) query.set(key,String(value));
  return `${it.lab}?${query}`;
}

const two = n => String(n).padStart(2,"0");
export const fileName = (name, ending, at = new Date()) => `thermokit-${name}-${at.getFullYear()}-${two(at.getMonth()+1)}-${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}.${ending}`;
// Gives the reader a file. A page inside another one may have a way of its own,
// `labSave`, which says whether the file was kept.
export const give = async (name, blob) => {
  if (globalThis.labSave) return globalThis.labSave(name,blob);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),60000);
  return true;
};

// SVG pictures side by side on a canvas, each 510 by `tall` units.
const wide = 510;
async function drawn(svg) {
  const image = new Image();
  image.src = "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
  await image.decode();
  return image;
}
export const paint = async (canvas, pictures, paper) => {
  const images = await Promise.all(pictures.map(({svg}) => drawn(svg))), c = canvas.getContext("2d"), each = canvas.width/pictures.length;
  c.fillStyle = paper;
  c.fillRect(0,0,canvas.width,canvas.height);
  images.forEach((image,i) => {
    const { box:[,,w,h] } = pictures[i], k = Math.min(each/w,canvas.height/h);
    c.drawImage(image,i*each+(each-w*k)/2,(canvas.height-h*k)/2,w*k,h*k);
  });
};
export function canvasFor(pictures, scale) {
  const canvas = document.createElement("canvas"), tall = Math.max(...pictures.map(p => p.box[3]*wide/p.box[2]));
  canvas.width = 2*Math.round(wide*pictures.length*scale/2);
  canvas.height = 2*Math.round(tall*scale/2);
  return canvas;
}
export const pngOf = canvas => new Promise((done,fail) => canvas.toBlob(blob => blob ? done(blob) : fail(new Error("no picture")),"image/png"));

// A film of what the lab shows from now on, until stop(). `look` gives the pictures.
export function filming(look, paper, { longest = 120 } = {}) {
  const kinds = ["video/mp4;codecs=avc1.640028","video/mp4","video/webm;codecs=vp9","video/webm"];
  const type = typeof MediaRecorder !== "undefined" && HTMLCanvasElement.prototype.captureStream && kinds.find(kind => MediaRecorder.isTypeSupported(kind));
  if (!type) throw new Error("This browser cannot record videos.");
  const canvas = canvasFor(look(),2), parts = [], stream = canvas.captureStream(60), began = performance.now();
  canvas.getContext("2d").fillRect(0,0,canvas.width,canvas.height);
  const tape = new MediaRecorder(stream,{ mimeType:type, videoBitsPerSecond:12e6 });
  tape.ondataavailable = event => { if (event.data.size) parts.push(event.data); };
  let going = true, wrong = null, frames = 0;
  const ended = new Promise(done => {
    tape.onstop = done;
    tape.onerror = event => { wrong = event.error ?? new Error("stopped"); going = false; done(); };
  });
  const film = { get seconds() { return (performance.now()-began)/1000; }, stop() { going = false; } };
  film.done = (async () => {
    try {
      await paint(canvas,look(),paper());
      tape.start(1000);
      while (going && film.seconds<longest) {
        await new Promise(done => setTimeout(done,12));
        await paint(canvas,look(),paper());
        ++frames;
      }
    } catch (error) { wrong = error; }
    if (tape.state !== "inactive") { tape.stop(); await ended; }
    stream.getTracks().forEach(track => track.stop());
    if (wrong) throw wrong;
    return { blob:new Blob(parts,{type:type.split(";")[0]}), ending:type.includes("mp4") ? "mp4" : "webm", frames };
  })();
  return film;
}
