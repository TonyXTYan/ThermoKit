import test from "node:test";
import assert from "node:assert/strict";
import { TurbineRun, built, steady, balance, headOf, workOf, pressed, surgeFlow, peakFlow, given, airflow, hottest, top, designSpin, loadOf, frictionOf } from "../js/turbine-run.js";
import { brayton } from "../js/brayton.js";
import { lostWork } from "../js/lost-work.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { systemMath, systemSummary, balance as energy } from "../labs/system-ui.js";
import { explainTurbine, turbineRunning } from "../labs/turbine-run.js";
import { spatial } from "../labs/spatial.js";
import { projectionCamera } from "../labs/space.js";

const demo = labs.find(({ name }) => name==="brayton"), close = (a, b, tol = 1e-9, what = "") => assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${what} ${a} is not ${b}`);
const open = more => { const run = new Run(demo,{ mode:"run", ...more }); return { run, it:run.frame.going }; };
// What a patient hand does: hold the starter, light the flame at 20%, let go at half speed.
function start(more, seconds = 60, light = .2) {
  const made = open(more), { it } = made;
  it.act("start",true);
  for (let i=0;i<seconds*20;i++) { it.run(.05); if (it.n>=light && !it.lit && !it.tripped && !it.melted) it.act("fuel",true); if (it.n>.5) it.act("start",false); }
  return made;
}

test("at full speed the machine is the gas turbine of the one loop", () => {
  for (const at of [{},{ ratio:4, compressor:78, turbine:95 },{ ratio:22, fuel:"hydrogen" }]) {
    const it = built(at), full = steady(it,1,it.feed,at.fuel ?? "methane");
    close(full.flow,airflow,1e-9); close(full.T,hottest,1e-9); close(full.P/1e5,at.ratio ?? 10,1e-9);
    // The loop with the air ratio that gives the same hot gas.
    const loop = brayton({ ...at, excess:3 }), excess = 3*loop.heat/((hottest-loop.states[1].T)*1.0045);
    if (excess<2.5 || excess>4.5) continue;
    const same = brayton({ ...at, excess });
    close((full.gives-full.takes)/airflow/1000,same.W,1e-9); close(full.heat/1000,same.heat,1e-9);
  }
});

test("the compressor is best at its design point, and its head peaks where it surges", () => {
  close(headOf(1),1); close(workOf(1),1);
  for (let phi=0;phi<=1.6;phi+=.01) assert.ok(headOf(phi)<=workOf(phi)+1e-12,`better than perfect at ${phi}`);
  assert.ok(headOf(peakFlow)>headOf(peakFlow-.01) && headOf(peakFlow)>headOf(peakFlow+.01));
  // Blades give their best at half the speed of the gas, and nothing when they stand.
  const it = built(), P = 1e6;
  close(given(it,1,P,hottest).work,it.gross,1e-9); close(given(it,0,P,hottest).work,0);
  assert.ok(given(it,.8,P,hottest).work<it.gross && given(it,1.2,P,hottest).work<it.gross);
});

test("a gentle start runs up to the speed that the balance gives", () => {
  for (const more of [{},{ throttle:20 },{ throttle:40, load:20 },{ fuel:"hydrogen" }]) {
    const { it } = start(more,120), list = balance(it.params), settles = list.findLast(b => b.steady);
    assert.ok(!it.melted && !it.tripped && settles,JSON.stringify(more));
    close(it.n,settles.n,2e-3,JSON.stringify(more));
    assert.equal(turbineRunning.stateOf(it),"steady");
  }
});

test("open vanes surge at a start, full fuel melts the blades, and a lost load trips", () => {
  const surge = start({ vane:"open" },15).it;
  assert.ok(surge.surges.length>=3);
  // The flow turns back and forth, but the pressure never falls below that outside by much.
  assert.ok(surge.history.some(r => r[5]<0) && surge.history.every(r => r[6]>.6));
  assert.ok(start({ throttle:110, load:90 }).it.melted);
  const { run, it } = open({ begin:"running", throttle:100, load:100 });
  it.run(5); assert.ok(it.n>.95 && it.n<1.02);
  run.set({ load:0 }); it.run(20);
  assert.ok(it.tripped && Math.max(...it.history.map(r => r[1]))>top-.01 && Math.max(...it.history.map(r => r[1]))<top+.03);
  it.act("fuel"); assert.ok(it.lit && !it.tripped);
  // Nozzles that are too narrow hold no speed, so a running start begins at full speed and surges.
  const narrow = open({ begin:"running", throttle:100, load:100, opening:70 }).it;
  close(narrow.n,1); narrow.run(4); assert.ok(narrow.surges.length>=2);
});

test("the energy of the shaft changes by what the powers leave over", () => {
  const { it } = open({ begin:"running", throttle:60, load:40 });
  it.params = { ...it.params, load:10 };
  const J = it.params.inertia, energyOf = () => .5*J*(it.n*designSpin)**2, before = energyOf();
  let sum = 0;
  for (let i=0;i<4000;i++) { const p = () => it.now.gives-it.now.takes-frictionOf(it.it,it.n)-it.now.load, a = p(); it.run(.0025); sum += .0025*(a+p())/2; }
  close(energyOf()-before,sum,2e-3);
});

test("the steps are short enough: halving them changes nothing", () => {
  const one = start({},20).it, { it } = open({});
  it.act("start",true);
  for (let i=0;i<20*20;i++) { for (let k=0;k<50;k++) it.run(.001); if (it.n>=.2 && !it.lit) it.act("fuel",true); if (it.n>.5) it.act("start",false); }
  close(one.n,it.n,1e-4); close(one.now.T,it.now.T,1e-3); close(one.P,it.P,1e-3);
});

let seed = 11;
const random = () => (seed = (seed*48271)%2147483647)/2147483647;
test("random settings and hands never break it, its plots or its words", () => {
  const keys = ["ratio","compressor","turbine","throttle","load","opening","inertia","blades"];
  for (let k=0;k<40;k++) {
    const at = Object.fromEntries(keys.map(key => { const { min, max } = demo.params[key]; return [key,min+(max-min)*random()]; }));
    const { run, it } = open({ ...at, vane:random()<.5 ? "auto" : "open", guard:random()<.5 ? "on" : "off", begin:random()<.3 ? "running" : "rest", fuel:random()<.5 ? "methane" : "hydrogen" });
    for (let i=0;i<60;i++) {
      if (random()<.2) it.act(["start","fuel","fuel","again"][Math.floor(4*random())],random()<.7);
      if (random()<.05) run.set({ load:120*random(), throttle:120*random() });
      it.run(random()*.8);
      assert.ok([it.n,it.flow,it.P,it.now.T,it.blades,it.now.torque].every(Number.isFinite) && it.n>=0 && it.n<1.6,JSON.stringify(run.params));
    }
    run.seek(it.t);
    const frame = { ...run.frame, params:run.params, span:random()<.5 ? "all" : "recent", seconds:10 };
    const words = JSON.stringify([systemMath(demo,frame,run.params,"history"),energy(demo,frame),systemSummary(demo,frame),turbineRunning.captionOf(it),turbineRunning.hintOf(it),turbineRunning.statusOf(it)]);
    for (const svg of [words,spatial(demo,{ ...frame, camera:projectionCamera(false,undefined,true) }).svg,...[...turbineRunning.plots,"ts","pv"].map(plot => demo.pictures.chart(frame,plot))]) assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
    const lost = lostWork(run.frame.path); assert.ok(Number.isFinite(lost.lost) && lost.parts.every(p => p.lost>=-1e-6),JSON.stringify(lost));
    for (const plot of turbineRunning.plots) { const { columns, rows } = turbineRunning.table(plot,it); assert.ok(rows.every(row => row.length===columns.length && row.every(Number.isFinite))); }
  }
});

test("every setting and reading explains itself, and one loop stays the first thing", () => {
  const { run, it } = open({});
  for (const key of ["mode","throttle","load","vane","guard","opening","inertia","blades","begin"]) assert.ok(explainTurbine(key,run.params).length>20,key);
  const html = JSON.stringify(energy(demo,run.frame))+systemSummary(demo,run.frame);
  for (const [,key] of html.matchAll(/data-help=\\?"(reading:\w+)/g)) assert.ok(explainTurbine(key,run.params).length>10,key);
  assert.equal(new Run(demo).frame.going,undefined);
  assert.ok(it.idle && turbineRunning.statusOf(it)==="At rest");
});
