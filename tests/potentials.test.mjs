import test from "node:test";
import assert from "node:assert/strict";
import { potentials, textbook } from "../js/potentials.js";
import { stirling } from "../js/stirling.js";
import { energies, energyPlot, flows } from "../labs/energy-plot.js";
import { processPlot, axis } from "../labs/process-plot.js";
import { systemMath, balance } from "../labs/system-ui.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

const R = .287, cv = 2.5*R, lab = labs.find(d => d.name==="stirling");
const close = (a,b,tolerance=1e-9) => assert.ok(Math.abs(a-b)<=tolerance*Math.max(1e-9,Math.abs(b)),`${a} and ${b}`);
const gas = (T,v) => ({ T, v, P:R*T/v });

test("the energies have the slopes of their differentials", () => {
  for (const [T,v] of [[300,.8],[550,1.2],[900,.5]]) {
    const at = (a,b) => potentials(gas(a,b)), d = 1e-4, { s } = at(T,v), P = R*T/v;
    // dU = T dS - P dV and dF = -S dT - P dV, in kJ, kPa and m³.
    close((at(T,v+d).f-at(T,v-d).f)/(2*d),-P,1e-6);
    close((at(T+d,v).f-at(T-d,v).f)/(2*d),-s,1e-5);
    close((at(T+d,v).u-at(T-d,v).u)/(at(T+d,v).s-at(T-d,v).s),T,1e-6);
    // dH = T dS + V dP and dG = -S dT + V dP, at a fixed temperature.
    const p = potentials({ T, P:P+d, v:R*T/(P+d) }), q = potentials({ T, P:P-d, v:R*T/(P-d) });
    close((p.g-q.g)/(2*d),v,1e-6);
    close(at(T,v).h,at(T,v).u+P*v);
    close(at(T,v).g,at(T,v).f+P*v);
  }
  assert.ok(Math.abs(potentials(gas(300,R*3)).s)<1e-12);
});

test("air at two temperatures is the sum of two bodies of air", () => {
  const P = 120, hot = { T:600, v:.7 }, cold = { T:310, v:.4 }, both = potentials({ P, vHot:hot.v, vCold:cold.v, hotT:hot.T, coldT:cold.T });
  const m = [hot,cold].map(({T,v}) => P*v/(R*T)), each = [hot,cold].map(({T}) => potentials({ P, T, v:R*T/P }));
  for (const key of ["s","u","h","f","g"]) close(both[key],(m[0]*each[0][key]+m[1]*each[1][key])/(m[0]+m[1]));
  const same = potentials({ P, vHot:.3, vCold:.5, hotT:400, coldT:400 });
  close(same.f,potentials({ P, T:400, v:R*400/P }).f);
});

test("the textbook cycle agrees with the lab's own ideal cams", () => {
  for (const regeneration of [0,80,100]) {
    const own = stirling({hot:900,cold:300,ratio:2,regeneration});
    close(textbook({...own,regeneration}).efficiency,own.efficiency);
  }
  close(textbook({hot:550,cold:305,vMin:.6,vMax:1.8,regeneration:100}).efficiency,1-305/550);
});

test("every drive draws every energy, running and at rest", () => {
  for (const drive of ["gamma","pancake","syringes","wheel","pistons"]) for (const physics of ["ideal","real"]) for (const push of [0,120]) {
    const run = new Run(lab,{...lab.opens,drive,physics,push}), { live } = run.frame;
    live?.run(3);
    for (const which of Object.keys(energies)) {
      const frame = { ...(live ? live.frame() : run.frame), potential:which, overlay:true, params:run.params };
      assert.doesNotMatch(energyPlot(frame)+processPlot(frame,"pv")+JSON.stringify(systemMath(lab,frame,run.params,"potential")),/NaN|Infinity|undefined/,`${drive} ${physics} ${push} ${which}`);
    }
    for (const plot of ["pv","flywheel","torque","map"]) assert.ok(systemMath(lab,run.frame,run.params,plot).equation);
  }
});

test("at a steady speed work is the heat that is missing, and entropy only grows", () => {
  for (const drive of ["gamma","pancake","syringes"]) {
    const run = new Run(lab,{...lab.opens,drive}), { live } = run.frame;
    live.kick(150);
    live.settle();
    live.settle();
    assert.ok(!live.stalled);
    const it = flows(live.path), row = balance(lab,live.frame()).rows.find(([key]) => key==="ideal");
    assert.ok(Math.abs(it.heat-it.out-it.work)<.03*it.heat,`${drive} ${JSON.stringify(it)}`);
    assert.ok(it.entropyOut>it.entropyIn,drive);
    // Nothing beats the walls.
    assert.ok(parseFloat(row[2])<=100*(1-live.path.cold/live.path.hot)+.1 && parseFloat(row[2])>100*it.work/it.heat);
  }
});

test("a constant energy has an axis, and the plot is small", () => {
  for (const values of [[287-6e-14,287+6e-14],[0,0],[-5,-5],[1e-12,2e-12]]) for (const log of [false,true]) {
    const { ticks, position } = axis(values,84,484,log);
    assert.ok(ticks.length<30 && values.every(v => Number.isFinite(position(v)) && position(v)>=84 && position(v)<=484),String(values));
  }
  for (const T of [150,400,1100]) for (const potential of Object.keys(energies)) for (const physics of ["ideal","real"]) {
    const run = new Run(lab,{...lab.opens,physics,flame:T,shade:T});
    for (const plot of ["potential","pv"]) { const svg = lab.pictures.chart({...run.frame,potential,overlay:true,params:run.params},plot); assert.ok(svg.length<1e5 && !/NaN|Infinity/.test(svg),`${T} ${potential} ${physics} ${plot}`); }
  }
});
