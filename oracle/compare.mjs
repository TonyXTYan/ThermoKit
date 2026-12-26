// Exercise the actual lab implementations against the independent reference
// columns. The same rows also drive the native and WebAssembly Rust builds.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { R, state, paths, carnot } from "../js/thermo.js";
import { engineCycle } from "../js/engine.js";
import { fourStroke } from "../js/four-stroke.js";
import { stirling } from "../js/stirling.js";
import { gammaStirling } from "../js/gamma.js";
import { brayton, combustion } from "../js/brayton.js";
import { ramjet } from "../js/ramjet.js";
import { staged } from "../js/staged.js";
import { rankine, refrigeration } from "../js/fluids.js";
import { vortex } from "../js/vortex.js";
import { contact } from "../js/contact.js";

const steam = [[250,40,100,85], [160,60,200,70], [300,30,0,100], [207,44,65,90]];
const refrigerant = [[-10,40,80], [-30,55,60], [10,25,100], [2,37,93]];

// The fluid rows provide corner enthalpies to the other implementations.
// The JS side must still compute them from actual controls and property tables.
export const fluidCases = [
  ...steam.map(([boiler,condenser,superheat,turbine]) => ({
    id:11, inputs:[boiler,condenser,superheat,turbine],
    run:() => rankine({boiler,condenser,superheat,turbine}),
  })),
  ...refrigerant.map(([evaporator,condenser,compressor]) => ({
    id:12, inputs:[evaporator,condenser,0,compressor],
    run:() => refrigeration({evaporator,condenser,compressor}),
  })),
];

export const models = ["ideal-gas","first-law","carnot","engines","four-stroke",
  "stirling","brayton","combustion","ramjet","staged-combustion","rankine",
  "refrigeration","vortex","stirling","temperature"];

export function fluidMatch({id,inputs}, controls) {
  if (controls.id !== id) return false;
  const path = controls.run();
  return inputs.slice(0,id === 11 ? 4 : 3).every((h,i) => Math.abs(h-path.states[i].h) < 1e-9);
}

const arity = [7,6,7,3,5,4,5,2,3,3,4,3,4,4,6];

// Zero-based columns for the flags and three-way selectors.
const flags = {3:5, 4:0, 5:0, 7:3, 8:0};
const choices = {1:4, 10:0};
const dimensions = {1:3, 2:3, 3:6, 15:5};

export function references(csv = readFileSync(new URL("models.csv", import.meta.url),"utf8")) {
  const [header,...rows] = csv.trim().split(/\r?\n/);
  assert.equal(header,"id,a,b,c,d,e,f,g,x,y,z");
  return rows.map((line,i) => {
    const row = line.split(",");
    assert.ok(row.length === 11 && row.every(x => x.trim() && Number.isFinite(+x)), "Invalid row "+(i+2));
    const [id,...values] = row.map(Number);
    assert.ok(Number.isInteger(id) && models[id-1], "Unknown calculation "+id);
    if (id in dimensions) assert.ok([2,3].includes(values[dimensions[id]]),"Invalid dimension on line "+(i+2));
    if (id in flags) assert.ok([0,1].includes(values[flags[id]]),"Invalid flag on line "+(i+2));
    if (id in choices) assert.ok([0,1,2].includes(values[choices[id]]),"Invalid selector on line "+(i+2));
    assert.ok(values.slice(arity[id-1],7).every(x => x === 0),"Nonzero padding on line "+(i+2));
    return {id, inputs:values.slice(0,7), expected:values.slice(7), label:models[id-1]+" line "+(i+2)};
  });
}

export function compare({label,expected}, actual, tolerance = 2e-11) {
  assert.equal(actual.length,3,label);
  const errors = actual.map((value,i) => {
    const error = Math.abs(value-expected[i])/Math.max(1,Math.abs(expected[i]));
    assert.ok(Number.isFinite(value) && error <= tolerance,
      label+" output "+(i+1)+" was "+value+", expected "+expected[i]+", scaled error "+error);
    return error;
  });
  return Math.max(...errors);
}

export function javascript({id,inputs}) {
  const [a,b,c,d,e,f,g] = inputs;
  const fuel = x => x ? "hydrogen" : "methane";
  switch (id) {
    case 1: {
      const {P,U} = state(a,b,c,d,["ideal","vdw","virial"][e],{a:f,b:g});
      return [P,U,P*c/(a*R*b)];
    }
    case 2: {
      const [first,last] = paths(state(a,b,c,d),e,f);
      return [first.Q,last.Q,first.dU];
    }
    case 3: {
      const {Qhot,Qcold,W} = carnot(a,b,c,d,e,!!f,g);
      return [Qhot,Qcold,W];
    }
    case 4: {
      const {states,W,efficiency} = engineCycle({cycle:a?"diesel":"otto",compression:b,heat:c});
      return [states[2].T,W,efficiency];
    }
    case 5: {
      const {W,rejected,residual} = fourStroke({cycle:a?"diesel":"petrol",compression:b,heat:c,advance:d,duration:e});
      return [W,rejected,residual];
    }
    case 6: {
      const {heat,W,efficiency} = stirling({hot:a,cold:b,ratio:c,regeneration:d});
      return [heat,W,efficiency];
    }
    case 7: {
      const {heat,W,efficiency} = brayton({ratio:a,compressor:b,turbine:c,fuel:fuel(d),excess:e});
      return [heat,W,efficiency];
    }
    case 8: {
      const {fuelMass,products,heat} = combustion(fuel(a),b);
      return [fuelMass,products.H2O,heat];
    }
    case 9: {
      const {states,thrust} = ramjet({mach:a,heat:b,recovery:c});
      return [states[4].mach,states[4].T,thrust];
    }
    case 10: {
      const {through,early,main} = staged({variant:["fuel","oxidiser","full"][a],crossfeed:b,feed:c});
      return [through,early,main];
    }
    case 11:
    case 12: {
      const matches = fluidCases.filter(c => fluidMatch({id,inputs},c));
      assert.equal(matches.length,1,"Unknown or ambiguous fluid case");
      const path = matches[0].run();
      return [path.heat,path.W,id === 11 ? path.efficiency : path.cop];
    }
    case 13: {
      const {cold,hot,cooling} = vortex({inlet:a,pressure:b,split:c,separation:d});
      return [cold,hot,cooling];
    }
    case 14: {
      const {P,v,T} = gammaStirling({hot:a,cold:b,lead:c}).at(d/90);
      return [P,v,T];
    }
    case 15: {
      const {ta,tb,ds} = contact({ta:a,tb:b,na:c,nb:d,dim:f},e);
      return [ta,tb,ds];
    }
    default: throw new RangeError("Unknown lab calculation");
  }
}
