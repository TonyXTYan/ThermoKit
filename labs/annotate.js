import { label, round, ink, soft, hot, cold } from "./space.js";

// What is written on the picture of an engine. Parts is what each drawing
// writes itself. The other modes hide that and put up to four notes in the
// corners, in reading order. A dashed line joins a note to its point.
const names = { parts:"Parts", volumes:"Volumes", energy:"Heat and work", off:"Off" };
const cylinders = ["stirling","engines","four-stroke"], loops = ["brayton","rankine","refrigeration"];
const streams = ["combustion","ramjet","staged-combustion","vortex"]; // no cylinder, and no cycle of heat and work
export const labelModes = lab => (cylinders.includes(lab) ? ["parts","volumes","energy","off"] :
  loops.includes(lab) ? ["parts","energy","off"] : streams.includes(lab) ? ["parts","off"] : []).map(key => [key,names[key]]);
export const labelMode = (lab, wanted) => labelModes(lab).some(([key]) => key===wanted) ? wanted : "parts";

const figure = (x, digits) => x.toFixed(digits).replace(/^-(?=0(\.0*)?$)/,"").replace("-","−");
const millilitres = (name, litres, tone, point, digits=0) => [`${name} · ${figure(1000*litres,digits)} mL`,tone,point];

// Heat and work of a Stirling engine since the start of the turn, in joules.
// Specific energy in kJ/kg times the charge in grams gives joules. In the ideal
// cycle the hot reservoir supplies the first and the last of the four legs.
export function ledger(path, gas, leg) {
  const m = path.charge ?? 1;
  const supplied = gas.hotHeat ?? (leg===0 ? gas.Q : path.states[1].Q+(leg===3 ? gas.Q-path.states[3].Q : 0));
  return { heatIn:m*supplied, heatOut:m*(supplied-gas.Q), work:m*gas.W, held:m*(gas.inventory ?? gas.stored) };
}
// The air in each space, in litres. A gamma engine has a power cylinder beside
// the two spaces of its displacer. In an alpha engine the cold piston does both.
export function spaces(path, gas, leg) {
  const m = path.charge ?? 1, all = m*gas.v;
  if (gas.vHot===undefined) {
    const f = (gas.progress ?? leg)-leg, share = [0,f,1,1-f][leg];
    return { hot:all*(1-share), cold:all*share, power:0, all };
  }
  // The air that the model counts in the power cylinder has the cold temperature.
  const power = path.drive==="syringes" ? 0 : m*gas.powerMass*.287*path.cold/gas.P;
  return { hot:m*gas.vHot, cold:m*gas.vCold-power, power, all };
}

function stirlingNotes({path,gas,leg}, at) {
  const small = path.charge<.5, v = spaces(path,gas,leg), e = ledger(path,gas,leg), syringes = path.drive==="syringes";
  const air = (name,x,tone,point) => millilitres(name,x,tone,point,small ? 1 : 0);
  const energy = (name,x,tone,point) => [`${name} · ${small ? figure(1000*x,1)+" mJ" : figure(x,1)+" J"}`,tone,point];
  const volumes = {
    hot:air(syringes ? "Hot syringe" : "Hot space",v.hot,hot,at.hot), all:air("Total",v.all,ink),
    cold:air(syringes ? "Cold syringe and tube" : "Cold space",v.cold,cold,at.cold), power:air("Power cylinder",v.power,cold,at.power),
  };
  const turn = {
    in:energy("Heat in",e.heatIn,hot,at.source ?? at.hot), out:energy("Heat out",e.heatOut,cold,at.sink ?? at.cold),
    work:energy("Work done",e.work,ink,at.work), held:energy("Regenerator",e.held,ink,at.regenerator),
  };
  const order = path.drive==="gamma" || path.drive==="pancake" ? ["held","work","in","out"] : ["out","work","in","held"];
  // From the corner that is left, a line to the matrix would cross the engine.
  if (order.at(-1)==="held") turn.held.pop();
  const pick = (notes,order) => order.map(key => notes[key]);
  return {
    volumes:pick(volumes,{gamma:["power","all","hot","cold"],pancake:["cold","power","hot","all"]}[path.drive] ?? ["cold","all","hot"]),
    energy:pick(turn,order),
  };
}

function pistonNotes({path,gas,leg}, at) {
  const [least,most] = path.clearance ? [path.clearance,path.full] : [path.states[2].V<path.states[1].V ? path.states[2].V : path.states[1].V,path.states[0].V];
  const four = path.clearance!==undefined;
  // Otto and Diesel cycles take in all their heat on the second leg. The
  // four-stroke model loses energy when the exhaust valve opens at 540°.
  const given = four || leg<2 ? Math.max(0,gas.Q) : path.heat;
  const lost = four ? gas.deg<540 ? 0 : path.rejected : given-gas.Q;
  const joules = (name,x,tone,point) => [`${name} · ${figure(x,1)} J`,tone,point];
  return {
    volumes:[millilitres("Cylinder",gas.V,ink,at.gas),null,millilitres("Smallest",least,soft),millilitres("Largest",most,soft)],
    energy:[joules("Heat in",given,hot,at.source),joules(four ? "Lost in exhaust" : "Heat out",lost,cold,at.sink),null,joules("Work done",gas.W,ink,at.work)],
  };
}

// Totals round a steady loop, per kilogram. Add up the legs of each sign.
export function loopTotals({states}) {
  const sum = (key,sign) => states.slice(1).reduce((a,s,i) => a+Math.max(0,sign*(s[key]-states[i][key])),0);
  return { heatIn:sum("Q",1), heatOut:sum("Q",-1), workOut:sum("W",1), workIn:sum("W",-1) };
}
function loopNotes({path}) {
  const fridge = path.cycle==="refrigeration"; // takes in heat where it is cold
  const e = loopTotals(path), each = (name,x,tone) => [`${name} · ${figure(x,1)} kJ/kg`,tone];
  return { energy:[each("Work in",e.workIn,ink),e.workOut ? each("Work out",e.workOut,ink) : null,each("Heat in",e.heatIn,fridge ? cold : hot),each("Heat out",e.heatOut,fridge ? hot : cold)] };
}

// What goes with the writing: lines to the labels, gauges and bars. In a flat
// plant, which names each unit in a title, the band behind a unit and its name.
const hidden = ["text",".note",".clearance",".heat-input",".jet-readings",".outlet-temperature",".plant-unit>title~.stage-band"]
  .map(part => ".unlabelled "+part).join()+"{display:none}";

export function corners(notes, at) {
  return `<g class="corner-notes" pointer-events="none">${notes.map((note,i) => {
    if (!note) return "";
    const [text,tone,point] = note, right = i%2, top = i<2;
    let line = "";
    if (point) {
      const [u,v] = at(point).map(round), x = right ? 430 : 80;
      line = `<path d="M${x} ${top ? 30 : 286}L${u} ${v}" fill="none" stroke="${soft}" stroke-width="1.5" stroke-dasharray="3 4"/>
        <circle cx="${u}" cy="${v}" r="3.5" fill="${tone}" stroke="${ink}" stroke-width="1.4"/>`;
    }
    return line+label(right ? 497 : 13,top ? 22 : 304,text,tone,19,right ? "end" : "start");
  }).join("")}</g>`;
}

// `spots` are the points of this drawing and `at` takes one to the page. The
// style goes with the picture, so that a saved SVG looks the same.
export function annotate(svg, lab, frame, wanted, spots = {}, at = p => p) {
  const mode = labelMode(lab,wanted);
  if (mode==="parts") return svg;
  const bare = `<g class="unlabelled"><style>${hidden}</style>${svg}</g>`;
  if (mode==="off") return bare;
  const notes = lab==="stirling" ? stirlingNotes(frame,spots) : cylinders.includes(lab) ? pistonNotes(frame,spots) : loopNotes(frame);
  // The flat plants fill the picture, so leave room for the corners.
  const room = loops.includes(lab) && !frame.camera ? `<g transform="translate(36 22) scale(.86)">${bare}</g>` : bare;
  return room+corners(notes[mode],at);
}
