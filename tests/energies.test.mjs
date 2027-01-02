import test from "node:test";
import assert from "node:assert/strict";
import { energiesOf, counted, outletsOf } from "../js/energies.js";
import { potentials } from "../js/potentials.js";
import { lostWork } from "../js/lost-work.js";
import { energies } from "../labs/energy-plot.js";
import { sharedPlot, energyMath, energyKeys, lostQuestion, energyQuestion } from "../labs/energy-ui.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

const names = ["carnot","engines","four-stroke","brayton","combustion","ramjet","staged-combustion","rankine","refrigeration","vortex"];
const lab = name => labs.find(d => d.name===name), close = (a,b,tolerance,why) => assert.ok(Math.abs(a-b)<=tolerance,`${why ?? ""} ${a} and ${b}`);
const open = (name, settings = {}) => new Run(lab(name),{ ...lab(name).opens, ...settings });
// Every lab at its first settings and at many random ones, always the same.
function* many(name, count) {
  let seed = 7; const random = () => (seed = seed*16807%2147483647)/2147483647;
  for (let k=0;k<count;k++) {
    const settings = {};
    if (k) for (const [key,p] of Object.entries(lab(name).params)) {
      if (p.options) settings[key] = p.options[Math.floor(random()*p.options.length)][0];
      else if (Number.isFinite(p.min)) settings[key] = p.min+random()*(p.max-p.min);
    }
    yield open(name,settings);
  }
}

test("each energy has the slope that its differential gives it", () => {
  for (const name of names.filter(n => !["vortex","staged-combustion"].includes(n))) {
    const { path } = open(name).frame;
    for (const t of [.3,1.4,2.3,3.6]) {
      const d = 1e-5, [a,b] = [t-d,t+d].map(at => energiesOf(path.at(at),path,at)), it = energiesOf(path.at(t),path,t), slope = key => (b[key]-a[key])/(2*d);
      const size = 1e-3*Math.max(1,Math.abs(slope("u")),Math.abs(slope("h")),Math.abs(slope("ts")));
      // dH = T dS + V dP and dF = -S dT - P dV hold along any path, so their sum with the
      // products gives back the other two.
      close(slope("h"),slope("u")+slope("pv"),size,`${name} H at ${t}`);
      close(slope("f"),slope("u")-slope("ts"),size,`${name} F at ${t}`);
      close(slope("g"),slope("h")-slope("ts"),size,`${name} G at ${t}`);
      const P = s => s.P, V = s => s.v ?? s.V, s = path.at(t), [p,q] = [t-d,t+d].map(at => path.at(at));
      if (name==="four-stroke") continue; // Its volume is that of a changing mass.
      close(slope("u"),it.T*slope("s")-P(s)*(V(q)-V(p))/(2*d),name==="rankine" || name==="refrigeration" ? 2e-2*Math.max(1,Math.abs(slope("h"))) : 20*size,`${name} U at ${t}`);
    }
  }
});

test("Gibbs energy stays level where a fluid boils or condenses", () => {
  const { path } = open("rankine").frame, at = t => energiesOf(path.at(t),path,t).g;
  for (const t of [3.2,3.5,3.9]) close(at(t),at(3.05),.05);
  const cold = open("refrigeration").frame.path, g = t => energiesOf(cold.at(t),cold,t).g;
  for (const t of [3.2,3.5,3.9]) close(g(t),g(3.05),.05);
});

test("the rocket's gases burn with the enthalpy and entropy of the tables", () => {
  for (const run of many("staged-combustion",30)) {
    const { path } = run.frame, at = t => energiesOf(path.at(t),path,t), a = at(0), b = at(4);
    close(path.feed*(a.h-b.h)/1e3,path.total,1e-6*path.total,"heat of the whole reaction in MW");
    close(path.feed*(at(1).h-at(2).h)/1e3,path.early,1e-6*path.total,"heat before the turbines");
    // CH₄ + 2O₂ → CO₂ + 2H₂O from separate tanks to one mixed stream, per 80 g.
    const mixed = -3*8.31446261815324*(Math.log(1/3)+2*Math.log(2/3))/3;
    close(80*(b.s-a.s),213.79+2*188.84-186.25-2*205.15+mixed,1e-6);
    // As many molecules leave as enter, so U changes as much as H does.
    close(b.h-a.h,b.u-a.u,1e-6);
    assert.ok((a.g-b.g)/(a.h-b.h)>.999);
  }
});

test("lost work and what comes out add up to what goes in, and no step makes work out of nothing", () => {
  for (const name of names.filter(n => n!=="staged-combustion")) for (const run of many(name,150)) {
    for (const heating of name==="refrigeration" ? [false,true] : [false]) {
      const it = lostWork(run.frame.path,{ heating }), all = it.given[1];
      close(it.got[1]+it.parts.reduce((sum,{lost}) => sum+lost,0),all,1e-7*Math.max(1,all),name);
      assert.ok(it.parts.every(({lost}) => lost>=-1e-7) && it.got[1]>=0 && it.parts.length===4,`${name} ${JSON.stringify(run.params)}`);
      close(it.T0*it.made,it.lost,1e-9*Math.max(1,it.lost));
    }
  }
});

test("lost work agrees with the labs' own numbers", () => {
  const perfect = open("brayton",{ compressor:100, turbine:100 }).frame.path, [a,,b] = lostWork(perfect).parts;
  close(a.lost,0,1e-9); close(b.lost,0,1e-9);
  for (const run of many("carnot",40)) assert.equal(lostWork(run.frame.path).lost,0);
  const tube = open("vortex").frame.path;
  close(lostWork(tube).made,tube.entropy,1e-12);
  // The part of the heat of a cooler that Carnot would need as work.
  const cold = open("refrigeration").frame.path;
  close(lostWork(cold).got[1],cold.heat*(298.15/cold.states[0].T-1),1e-9);
  // Flat out with no heat and no loss, a ramjet gives and takes nothing.
  assert.equal(lostWork(open("ramjet",{ heat:0, recovery:100 }).frame.path).given[1],0);
  assert.equal(lostWork(open("ramjet",{ heat:0, recovery:90 }).frame.path).given[0],"Drag");
});

test("the air of the labs is the air of the Stirling lab", () => {
  const { path } = open("brayton").frame, s = path.at(1.5), it = energiesOf(s,path,1.5), own = potentials({ T:s.T, P:s.P, v:s.v });
  for (const key of ["s","u","h","f","g"]) close(it[key],own[key],1e-9);
  close(it.s,s.s,1e-9); close(it.h,s.h,1e-9);
  const tube = open("vortex").frame.path, { inlet, hot, cold } = outletsOf(tube);
  close(tube.fraction*cold.h+(1-tube.fraction)*hot.h,inlet.h,1e-9);
  close(tube.fraction*cold.s+(1-tube.fraction)*hot.s-inlet.s,tube.entropy,1e-9);
  assert.equal(counted(open("engines").frame.path).energy,"J");
});

test("every engine lab draws each energy and its lost work, everywhere and at random settings", () => {
  for (const name of names) for (const run of many(name,12)) for (const t of [0,.5,1,1.7,2.4,3,3.9,4]) {
    run.seek(Math.min(t,run.end));
    const plots = lab(name).plots ?? ["pv","ts","potential","lost"];
    assert.ok(plots.includes("potential") && (name==="staged-combustion" || plots.includes("lost") && plots.includes("ts")));
    for (const potential of Object.keys(energies)) for (const plot of plots.filter(p => sharedPlot(name,p))) {
      const frame = { ...run.frame, potential, params:run.params }, math = plot==="ts" ? "" : JSON.stringify(energyMath(name,frame,run.params,plot));
      const svg = lab(name).pictures.chart(frame,plot);
      assert.doesNotMatch(svg+math+energyKeys(name,run.frame.path,plot,(a,b) => a+b),/NaN|Infinity|undefined|null/,`${name} ${plot} ${potential} ${t}`);
      assert.ok(svg.length<6e4);
    }
  }
  for (const name of names) assert.ok(name==="staged-combustion" || lostQuestion[name]);
  // The readings of lost work have the units of its account, which is for a whole cylinder.
  const run = open("four-stroke"), readings = energyMath("four-stroke",run.frame,run.params,"lost").readings;
  assert.deepEqual(readings.map(r => r[3]),["K","J/K","J","J","J"]);
  assert.equal(readings[2][2],"650.0");
  for (const which of Object.keys(energies)) assert.ok(energyQuestion(which));
});

test("a turbine that lives on its shaft counts the shaft as what goes in", () => {
  const run = open("brayton",{ mode:"run", begin:"running", throttle:0, load:100 }), it = lostWork(run.frame.path);
  assert.ok(run.frame.path.W<0);
  assert.equal(it.given[0],"Shaft"); assert.equal(it.got[1],0);
});
