import test from "node:test";
import assert from "node:assert/strict";
import { goals, Goals } from "../labs/goals.js";
import { comesTo } from "../labs/outcomes.js";
import { keepable, compared, keptText, keptFrom } from "../labs/keep-curve.js";
import { energies } from "../labs/energy-plot.js";
import { knock } from "../js/knock.js";
import { fourStroke } from "../js/four-stroke.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";

const lab = name => labs.find(d => d.name===name), open = (name, settings = {}) => new Run(lab(name),{ ...lab(name).opens, ...settings });
function* many(name, count) {
  let seed = 11; const random = () => (seed = seed*16807%2147483647)/2147483647;
  for (let k=0;k<count;k++) {
    const settings = {};
    for (const [key,p] of Object.entries(lab(name).params)) {
      if (p.options) settings[key] = p.options[Math.floor(random()*p.options.length)][0];
      else if (Number.isFinite(p.min)) settings[key] = random()<.25 ? (random()<.5 ? p.min : p.max) : p.min+random()*(p.max-p.min);
    }
    yield open(name,settings);
  }
}

test("no goal is reached when a lab opens, and each can be reached", () => {
  assert.equal(Object.keys(goals).length,11);
  for (const [name,list] of Object.entries(goals)) {
    const first = open(name), left = new Set(list.map(({id}) => id));
    assert.equal(left.size,3);
    for (const goal of list) assert.ok(!goal.got(comesTo(name,first.frame.path,first.params)),`${name} ${goal.id} is there at once`);
    for (const run of many(name,4000)) {
      const out = comesTo(name,run.frame.path,run.params);
      assert.ok(Number.isFinite(out.value) && !/NaN|undefined/.test(out.text));
      for (const goal of list) if (goal.got(out)) left.delete(goal.id);
      if (!left.size) break;
    }
    assert.deepEqual([...left],[],name);
  }
});

test("goals are remembered, and nonsense in the store is not", () => {
  const some = new Goals(), cold = open("vortex",{ pressure:10, separation:100 });
  const fresh = some.update("vortex",comesTo("vortex",cold.frame.path,cold.params));
  assert.ok(fresh.length && some.count("vortex")===fresh.length);
  assert.deepEqual(some.update("vortex",comesTo("vortex",cold.frame.path,cold.params)),[]);
  assert.equal(new Goals(some.text).count("vortex"),fresh.length);
  for (const text of ["","null","[1]",'{"vortex/cold":3,"x/y":true}',"{"]) assert.deepEqual(new Goals(text).done,{});
  some.forget("vortex");
  assert.equal(some.count("vortex"),0);
});

test("petrol knocks when it is squeezed harder or lit sooner, and never without fuel", () => {
  const sum = settings => knock(fourStroke({ cycle:"petrol", ...settings })).sum;
  assert.ok(sum({ compression:8 })<sum({ compression:10 }) && sum({ compression:10 })<sum({ compression:13 }));
  assert.ok(sum({ advance:0 })<sum({ advance:15 }) && sum({ advance:15 })<sum({ advance:30 }));
  assert.equal(knock(fourStroke({ cycle:"petrol" })).at,null);
  const hard = fourStroke({ cycle:"petrol", compression:14 }), { at } = knock(hard);
  assert.ok(at>hard.start && at<hard.finish);
  assert.deepEqual(knock(fourStroke({ cycle:"petrol", heat:0 })),{ sum:0, at:null });
  assert.deepEqual(knock(fourStroke({ cycle:"diesel" })),{ sum:0, at:null });
});

test("a kept run shares the axes, and goes again when it is let go", () => {
  for (const name of Object.keys(goals)) {
    const runs = [...many(name,6)], plots = [...(lab(name).plots ?? ["pv","ts","potential","lost"])];
    for (const now of runs) for (const was of runs.filter(r => r.params.dim===now.params.dim)) for (const plot of plots.filter(p => keepable(name,p))) for (const potential of plot==="potential" ? Object.keys(energies) : ["f"]) {
      const frame = { ...now.frame, potential, params:now.params }, draw = more => lab(name).pictures.chart({ ...frame, ...more },lab(name).system || ["potential","lost"].includes(plot) ? plot : plot==="ts");
      const plain = draw({}), both = draw({ kept:was.frame.path, keptParams:was.params });
      assert.ok(both.includes("kept-curve") && !plain.includes("kept-curve"),`${name} ${plot}`);
      assert.doesNotMatch(both,/NaN|Infinity|undefined|null/);
      // Everything stays inside the picture.
      const curve = both.match(/class="kept-curve"[^>]*? d="M([^"Z]*)/)?.[1];
      if (curve) for (const pair of curve.split("L")) { const [x,y] = pair.split(/[ ,]/).map(Number); assert.ok(x>=60 && x<=500 && y>=10 && y<=270,`${name} ${plot} ${pair}`); }
      assert.equal(draw({}),plain);
    }
  }
});

test("a link carries the kept run, and the words name what has changed", () => {
  for (const name of Object.keys(goals)) for (const run of many(name,5)) {
    const again = keptFrom(keptText(run.params),lab(name)), other = open(name);
    assert.deepEqual(new Run(lab(name),again).params,run.params,name);
    const kept = { params:run.params, path:run.frame.path }, it = compared(lab(name),name,kept,other.params,other.frame.path);
    assert.doesNotMatch(JSON.stringify(it),/NaN|undefined/);
    assert.ok(compared(lab(name),name,kept,run.params,run.frame.path).same);
  }
  // The turbine and its burner can share one path.
  const turbine = open("brayton"), { path } = turbine.frame;
  assert.equal(comesTo("brayton",path,turbine.params).name,"Efficiency");
  assert.equal(comesTo("combustion",path,turbine.params).name,"Outlet");
  assert.equal(keptFrom("nonsense,__proto__:1,x:",lab("engines")),null);
  assert.deepEqual(keptFrom("compression:12,cycle:steam,heat:abc",lab("engines")),{ compression:12 });
});
