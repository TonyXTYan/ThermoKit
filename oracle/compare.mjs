// Exercise the actual lab implementations against the independent reference
// columns. The same rows also drive the native and WebAssembly Rust builds.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { R, state, paths, trail, process, suddenEnd, carnot } from "../js/thermo.js";
import { engineCycle } from "../js/engine.js";
import { fourStroke } from "../js/four-stroke.js";
import { stirling } from "../js/stirling.js";
import { gammaStirling } from "../js/gamma.js";
import { pancakeStirling } from "../js/pancake.js";
import { syringeStirling } from "../js/syringes.js";
import { opening } from "../js/engine-dynamics.js";
import { brayton, combustion } from "../js/brayton.js";
import { ramjet } from "../js/ramjet.js";
import { engine, dragOf } from "../js/ramjet-flight.js";
import { built, pressed, squeezed, given } from "../js/turbine-run.js";
import { staged } from "../js/staged.js";
import { rankine, refrigeration } from "../js/fluids.js";
import { vortex } from "../js/vortex.js";
import { contact } from "../js/contact.js";
import { settling } from "../js/heat-flow.js";
import { energy, capacity, entropy, substances } from "../js/bodies.js";
import { gain, tails, backwards } from "../js/chances.js";

import { einstein } from "../js/entropy.js";
import { mixingEntropy, volumeGain } from "../js/mixing.js";
import { secondVirial, bondEnergy } from "../js/discs.js";
import { boltzmann } from "../js/boltzmann.js";
import { diffusion } from "../js/brownian.js";
import { flipCost, acceptance, spontaneous } from "../js/ising.js";
import { quantum } from "../js/quantum.js";
import { radiation } from "../js/radiation.js";
import { pressure } from "../js/phases.js";
import { latticeLaw } from "../js/lattice.js";

import { feedback } from "../js/feedback.js";
import { bosons } from "../js/bosons.js";
import { entrant } from "../js/race.js";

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
  "refrigeration","vortex","stirling","temperature",
  "entropy","mixing","boltzmann","brownian","ising","quantum","radiation","phases","lattice","feedback","bosons","mixing","stirling","stirling",
  "stirling","stirling","stirling","first-law","first-law","first-law","temperature","temperature","temperature","temperature","race","ramjet","brayton"];

export function fluidMatch({id,inputs}, controls) {
  if (controls.id !== id) return false;
  const path = controls.run();
  return inputs.slice(0,id === 11 ? 4 : 3).every((h,i) => Math.abs(h-path.states[i].h) < 1e-9);
}

const arity = [7,6,7,3,5,4,5,2,3,3,4,3,4,4,6,3,2,3,4,4,1,2,3,3,2,3,6,5,5,7,7,7,7,6,7,7,3,2,6,5,4,6];

// Relative error allowed in the JavaScript results. Calculation 5 is a finite
// Simpson sum. The engines that run by themselves take fixed Runge–Kutta steps
// across the angles where the air turns back. The rates have a kink there, which
// costs about 1e-6 at 720 steps a turn and 2e-7 at the 2880 used here.
export const tolerance = id => id === 5 ? 2e-9 : id >= 30 && id <= 32 ? 1e-6 : 2e-11;
const driven = [["gamma",.08],["pancake",4e-4],["syringes",6e-4]]; // inertia in kg m²

// Zero-based columns for the flags and three-way selectors.
const flags = {3:5, 4:0, 5:0, 7:3, 8:0};
const choices = {1:4, 10:0, 37:0};
const dimensions = {1:3, 2:3, 3:6, 15:5, 27:5, 33:4, 34:3, 35:6, 36:6, 37:2};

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
    if (id === 40) assert.ok([0,1,2,3].includes(values[0]),"Invalid engine on line "+(i+2));
    if (id === 24) assert.ok([0,1,2,3,4].includes(values[2]),"Invalid neighbour count on line "+(i+2));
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
    case 16: {
      const {probability,entropy,temperature} = einstein(a,b,c);
      return [probability,entropy,temperature];
    }
    case 17: return ["vacuum","distinct","same"].map(mode=>mixingEntropy(mode,a,b));
    case 18: {
      const {Z,mean,C} = boltzmann({T:a,gap:b,g:c});
      return [Z,mean,C];
    }
    case 19: {
      const D = diffusion(a,b,c), msd = 4*D*d;
      return [D,msd,Math.sqrt(msd)];
    }
    case 20: {
      const delta = flipCost(b,c,d);
      return [delta,acceptance(delta,a),spontaneous(a)];
    }
    case 21: {
      const {be,mb,fd} = quantum({x:a});
      return [be,mb,fd];
    }
    case 22: {
      const {planck,rj,flux} = radiation({T:a,wavelength:b});
      return [planck,rj,flux];
    }
    case 23: return [pressure(a,b),pressure(a,c),8*a/3*Math.log((3*c-1)/(3*b-1))+3/c-3/b];
    case 24: {
      const {fill,field,critical} = latticeLaw(a,b,c);
      return [fill,field,critical];
    }
    case 25: {
      const {p,information,work} = feedback({x:a,error:b});
      return [p,information,work];
    }
    case 26: {
      const {canonical,fixed} = bosons({N:a,theta:b,q:c});
      return [canonical.mean,canonical.variance,fixed.variance];
    }
    case 27: return [volumeGain("vacuum",a,b,c,f),secondVirial(d,e,f),bondEnergy(c,d,e,f)];
    case 28:
    case 29: {
      const path = id === 28 ? pancakeStirling({warm:a,cool:b,lead:c,regeneration:e})
        : syringeStirling({flame:a,shade:b,lead:c,regeneration:e});
      return [path.at(d/90).P,1000*path.charge*path.W,path.efficiency];
    }
    case 30:
    case 31:
    case 32: {
      const [drive,inertia] = driven[id-30];
      return opening(drive,{hot:a,cold:b,lead:c,recovery:d,load:e,push:f,film:g,inertia},2880);
    }
    case 40: {
      const [name,setting] = [["stirling","regenerator"],["otto","compression"],["diesel","squeeze"],["brayton","pressure"]][a];
      const {q,w,efficiency} = entrant(name,{hot:b,cold:c,quality:d,[setting]:e});
      return [q,w,efficiency];
    }
    case 33: {
      const {Q,W,dU} = trail(state(1,a,b,e,"vdw",{a:f,b:g}),[["adiabatic",c],["isochoric",d]]);
      return [Q,W,dU];
    }
    case 34: {
      const start = state(1,a,b,d,"vdw",{a:e,b:f}), {load} = suddenEnd(start,c), {T,W} = process(start,"sudden",c);
      return [T,load,W];
    }
    case 35: {
      const {T,Q,W} = process(state(1,a,b,g),"leaky",c,{seconds:d,conductance:e,room:f});
      return [T,Q,W];
    }
    case 36: {
      const tau = settling(e,g/2*R*c,g/2*R*d), {ta,tb,ds} = contact({ta:a,tb:b,na:c,nb:d,dim:g},-Math.expm1(-f/tau));
      return [ta,tb,ds];
    }
    case 37: {
      const key = ["helium","nitrogen","copper"][a];
      return [energy(key,b,c),capacity(key,b,c),entropy(key,b,c)-entropy(key,300,c)];
    }
    case 38: {
      assert.equal(a,substances.magnets.gap);
      return [energy("magnets",b),capacity("magnets",b),entropy("magnets",b)];
    }
    case 39: {
      const {on,back} = tails(a,b,c,d);
      return [on-back,backwards(e,a,b,c,d),gain(f,b)/gain(f,a)];
    }
    case 41: {
      const {thrust,kept} = engine(a,{heat:b,recovery:c});
      return [thrust,dragOf(a,d),kept];
    }
    case 42: {
      const it = built({ratio:c,compressor:d,turbine:e,vane:"open"}), P = pressed(it,a,b);
      return [P/1e5,b*squeezed(it,a,b)/1e6,b*given(it,a,P,f).work/1e6];
    }
    default: throw new RangeError("Unknown lab calculation");
  }
}
