import test from "node:test";
import assert from "node:assert/strict";
import { race, entrant, raceDefaults, cp } from "../js/race.js";
import { engineCycle } from "../js/engine.js";
import { brayton } from "../js/brayton.js";
import { rankine } from "../js/fluids.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { tableOf } from "../labs/keep.js";
import { racePrompts } from "../labs/race-ui.js";

const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} is not ${b}`);
let seed = 7;
const random = () => (seed = (seed*48271)%2147483647)/2147483647, between = (a, b) => a+(b-a)*random();
const settings = () => ({ hot:between(600,1800), cold:between(304,332), quality:between(70,100), regenerator:between(0,100), compression:between(4,20), squeeze:between(12,24), pressure:between(2,40), boiler:between(160,300) });

test("no engine does more work than the Carnot limit, and all heat is accounted for", () => {
  for (let i=0;i<3000;i++) {
    const at = settings(), { entrants, limit, heat } = race(at);
    for (const it of entrants) {
      close(it.work+it.waste,heat);
      assert.ok(it.efficiency>=0 && it.efficiency<=limit+1e-9,`${it.id} ${JSON.stringify(at)}`);
      assert.ok(it.top<=at.hot+1e-9);
      // The work that is missing is the cold temperature times the entropy that was made.
      close(it.lost,at.cold*(it.waste/at.cold-heat/at.hot),1e-7);
    }
  }
});

test("the engines agree with their own labs", () => {
  // The piston lab starts at 300 K. Give this one the same cold side and hottest gas.
  for (const [cycle,id,key] of [["otto","otto","compression"],["diesel","diesel","squeeze"]]) for (const ratio of [12,15,18]) {
    const lab = engineCycle({ cycle, compression:ratio, heat:900 }), T = lab.states.map(s => s.T);
    close(entrant(id,{ cold:T[0], hot:T[2], [key]:ratio }).efficiency,lab.efficiency,1e-9);
  }
  for (const pressure of [5,10,20]) {
    const lab = brayton({ ratio:pressure, compressor:85, turbine:85 }), it = entrant("brayton",{ cold:lab.states[0].T, hot:lab.states[2].T, quality:85, pressure });
    close(it.efficiency,lab.efficiency,1e-9); close(it.q,cp*(lab.states[2].T-lab.states[1].T));
  }
  const steam = rankine({ boiler:250, condenser:40, superheat:100, turbine:90 }), it = entrant("rankine",{ hot:623.15, cold:313.15, quality:90 });
  close(it.efficiency,steam.efficiency); close(it.top,623.15);
});

test("a perfect regenerator reaches the limit, and squeezing to the hot temperature stalls", () => {
  const { limit } = race();
  close(entrant("stirling",{ regenerator:100 }).efficiency,limit);
  close(entrant("stirling",{ regenerator:100 }).lost,0,1e-6);
  // Just before it stalls the Otto engine is nearly perfect, and needs endless air.
  const hot = 800, { cold } = raceDefaults, edge = (hot/cold)**2.5;
  const before = entrant("otto",{ hot, compression:edge-1e-3 }), after = entrant("otto",{ hot, compression:edge+1e-3 });
  assert.ok(before.runs && 1-cold/hot-before.efficiency<1e-4 && before.mass>1000);
  assert.ok(!after.runs && after.work===0 && after.mass===Infinity);
  assert.throws(() => race({ hot:300, cold:310 }),RangeError);
});

test("the weights rise together, stop one by one and never pass the line", () => {
  const { at, entrants, most, heat } = race();
  assert.deepEqual(at(1).heights,entrants.map(() => 0));
  close(at(1).Q,heat);
  at(2).heights.forEach((h,i) => close(h,entrants[i].work));
  at(3).gone.forEach((h,i) => close(h,entrants[i].waste));
  for (let t=0;t<=4;t+=.05) for (const h of at(t).heights) assert.ok(h<=most+1e-9);
  const early = at(1.2).heights;
  assert.ok(early.every(h => h===early[0]) && early[0]>0);
});

test("the picture and the plots hold at any setting, and each engine can be pressed", () => {
  const lab = labs.find(({ name }) => name==="race");
  for (let i=0;i<60;i++) {
    const run = new Run(lab,{ ...settings(), pick:race().entrants[i%5].id });
    run.seek(4*random());
    const frame = { ...run.frame, params:run.params }, stage = lab.pictures.stage(frame);
    assert.equal(stage.match(/data-entrant=/g).length,5);
    for (const svg of [stage,...lab.plots.map(plot => lab.pictures.chart(frame,plot))]) assert.doesNotMatch(svg,/NaN|Infinity|undefined|null/);
  }
});

test("a kept run keeps its own engine, and the size plot saves its whole curves", () => {
  const lab = labs.find(({ name }) => name==="race"), otto = new Run(lab,{ pick:"otto" }), brayton = new Run(lab,{ pick:"brayton" });
  const own = (svg) => svg.match(/<g class="kept-curve">(.*?)<\/g>/s)[1];
  for (const plot of ["sweep","size"]) {
    const kept = otto.frame.path, now = lab.pictures.chart({ ...brayton.frame, kept, params:brayton.params },plot), then = lab.pictures.chart({ ...otto.frame, kept, params:otto.params },plot);
    assert.equal(own(now),own(then));
  }
  const { columns, rows } = tableOf(lab,{ ...otto.frame, params:otto.params },4,"size");
  assert.ok(rows.length>200 && rows.every(row => row.length===columns.length));
  assert.equal(rows.filter(row => row.at(-1)===1).length,5);
  for (const [name,setting,work,efficiency] of rows.filter(([name]) => name==="Otto")) { const it = entrant("otto",{ compression:setting }); close(work,it.w); close(efficiency,100*it.efficiency); }
  assert.notEqual(racePrompts({ quality:100 }).sweep,racePrompts({ quality:85 }).sweep);
});
