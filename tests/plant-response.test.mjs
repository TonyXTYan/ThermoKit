import test from "node:test";
import assert from "node:assert/strict";
import { brayton } from "../js/brayton.js";
import { rankine, refrigeration } from "../js/fluids.js";
import { burnerSignals, heatSignal, outletLiquid, throatRadius } from "../labs/plant-response.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { cameraState } from "../labs/space.js";
import { spatial } from "../labs/spatial.js";

test("equivalent passages follow the volume ratio and keep a clear shaft", () => {
  for (const ratio of [2,10,25]) for (const turbine of [80,100]) {
    const {states:[a,b,c,d]} = brayton({ratio,turbine});
    for (const [wide,narrow] of [[a,b],[d,c]]) {
      const tip = throatRadius(48,wide,narrow);
      assert.ok(tip>8 && tip<48);
      const areaFraction = (tip**2 - 8**2)/(48**2 - 8**2);
      assert.ok(Math.abs(areaFraction - narrow.v/wide.v)<1e-12);
    }
  }
  const steam = rankine().states;
  const narrow = throatRadius(48,steam[2],steam[3],true);
  const area = (narrow**2-64)/(48**2-64);
  assert.ok(Math.abs(area**2 - steam[2].v/steam[3].v)<1e-12);
});

test("burner streams follow density, fuel mass and heat per kilogram of air", () => {
  for (const fuel of ["methane","hydrogen"]) {
    const lean = burnerSignals(brayton({fuel,excess:4.5}));
    const rich = burnerSignals(brayton({fuel,excess:2.5}));
    assert.ok(rich.flame > lean.flame && rich.flame < 1);
    assert.ok(rich.fuelWidth > lean.fuelWidth && rich.intake === lean.intake);
    assert.ok(rich.exhaust < lean.exhaust);
    const pressure = ratio => burnerSignals(brayton({fuel,ratio}));
    assert.ok(pressure(25).intake > pressure(2).intake);
  }
});

test("liquid mass and heat directions include dry steam and both heat-pump uses", () => {
  const dry = rankine({boiler:160,condenser:60,superheat:200,turbine:70});
  const wet = rankine({boiler:300,condenser:30,superheat:0,turbine:100});
  assert.equal(dry.states[3].quality,null);
  assert.equal(outletLiquid(dry),0);
  assert.ok(outletLiquid(wet)>.3);
  const pump = refrigeration();
  for (const cycle of [dry,wet,pump]) {
    const top = heatSignal(cycle,1), bottom = heatSignal(cycle,3);
    assert.equal(top.enters,cycle!==pump);
    assert.equal(bottom.enters,cycle===pump);
    assert.ok(Math.abs(top.width/bottom.width - (top.enters
      ? cycle.heat/cycle.rejected : cycle.rejected/cycle.heat))<1e-12);
  }
  assert.equal(heatSignal(pump,1,"heating").useful,true);
  assert.equal(heatSignal(pump,3,"heating").useful,false);
  assert.equal(heatSignal(pump,3,"cooling").useful,true);
});

// A changed number or tooltip alone must never pass the visual check.
function shape(demo,settings,camera) {
  const run = new Run(demo,settings);
  try {
    run.seek(1.5);
    const frame = {...run.frame,params:run.params,camera,depth:!!camera};
    const svg = camera ? spatial(demo,frame).svg : demo.pictures.stage(frame);
    assert.doesNotMatch(svg,/NaN|undefined|Infinity|null/);
    return svg.replace(/<(text|title|desc)\b[^>]*>[\s\S]*?<\/\1>/g,"");
  } finally { run.close(); }
}

for (const demo of labs.filter(d=>["combustion","brayton","rankine","refrigeration"].includes(d.name))) {
  test(demo.name + " responds to each visible control while paused in all projections", () => {
    for (const camera of [null,cameraState(0,0,false),cameraState(-22,17,true)]) {
      for (const [key,param] of Object.entries(demo.params)) {
        // Burner fuel is selected with dedicated buttons beside the cutaway.
        if (param.when && !param.when({}) && key !== "fuel") continue;
        const values = param.options?.map(([id])=>id) ?? [param.min,param.max];
        const [low,high] = values.map(value=>shape(demo,{[key]:value},camera));
        assert.ok(low !== high, key + " should change more than a label");
      }
    }
  });
}
