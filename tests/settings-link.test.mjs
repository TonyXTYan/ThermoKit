import { test } from "node:test";
import assert from "node:assert/strict";
import { labs, gas, engine } from "../labs/models.js";
import { temperatureKeys } from "../labs/temperature.js";
import { settingsLink } from "../labs/settings-link.js";
import { galleryRun } from "../labs/recording.js";

const address = "https://example.org/labs/Thermo%20Kit/index.html?embed=1&state=1#lattice?seed=99&t=123&theme=dark";
const find = name => labs.find(d => d.name === name);

// Open the link through real Run.set calls in gallery order, including
// slider rounding and the final, simultaneous gas-temperature change.
function open(url) {
  const [name, query] = url.hash.slice(1).split("?");
  const demo = find(name === "combustion" ? "brayton" : name);
  const options = new URLSearchParams(query);
  const run = galleryRun(demo, {}, {seed:42});
  const temperatures = {};
  for (const [key,spec] of Object.entries(demo.params)) {
    if (!options.has(key)) continue;
    const raw = options.get(key);
    const value = spec.kind === "range"
      ? +(Math.round(Number(raw)/spec.step)*spec.step).toFixed(2) : raw;
    if (!demo.stats && !demo.system && temperatureKeys.includes(key)) temperatures[key] = value;
    else run.set({[key]:value});
  }
  run.set(temperatures);
  const result = run.params;
  run.close();
  return result;
}

// The close-up of the burner opens the whole turbine, which has settings of its own too.
const own = (params, demo) => demo.name==="combustion" ? Object.fromEntries(Object.entries(params).filter(([key]) => key in demo.params)) : params;

test("settings links open every lab from defaults, control limits and presets", () => {
  for (const demo of labs) {
    const run = galleryRun(demo, {}, {seed:99});
    // A lab that opens with settings of its own needs one in the link to say otherwise.
    const first = demo.opens ? "?"+Object.keys(demo.opens)[0]+"="+run.params[Object.keys(demo.opens)[0]] : "";
    assert.equal(settingsLink(address,run,demo).href,
      "https://example.org/labs/Thermo%20Kit/index.html#"+demo.name+first);
    for (const end of ["min","max"]) {
      const settings = Object.fromEntries(Object.entries(demo.params).map(([key,spec]) => [
        key, spec.options ? spec.options.at(end==="min" ? 0 : -1)[0] : spec[end],
      ]));
      run.set(settings);
      const url = settingsLink(address,run,demo);
      assert.deepEqual(own(open(url),demo),run.params,url.hash);
      for (const key of new URLSearchParams(url.hash.split("?")[1]).keys()) {
        assert.ok(Object.hasOwn(demo.params,key),url.hash);
      }
    }
    for (const [,preset] of demo.presets ?? []) {
      run.set(preset);
      const url = settingsLink(address,run,demo);
      assert.deepEqual(own(open(url),demo),run.params,url.hash);
    }
    run.close();
  }
});

test("a Diesel choice supplies timing defaults but retains explicit petrol values", () => {
  const run = galleryRun(find("four-stroke"),{cycle:"diesel"});
  assert.equal(settingsLink(address,run).hash,"#four-stroke?cycle=diesel");
  run.set({compression:10,advance:15,duration:36});
  const url = settingsLink(address,run);
  assert.equal(url.hash,"#four-stroke?cycle=diesel&compression=10&advance=15&duration=36");
  assert.deepEqual(open(url),run.params);
});

test("gas temperature limits follow the model and amount, including coupled reservoirs", () => {
  const run = galleryRun(gas,{model:"vdw",a:1200,amount:.5,kind:"isochoric",startT:10,finalT:10});
  assert.equal(run.params.startT,10);
  assert.deepEqual(open(settingsLink(address,run)),run.params);
  const cycle = galleryRun(engine,{model:"virial",hot:40000,cold:10});
  const url = settingsLink(address,cycle);
  assert.equal(url.hash,"#carnot?model=virial&hot=40000");
  assert.deepEqual(open(url),cycle.params);
  cycle.set({cold:39995});
  assert.deepEqual(open(settingsLink(address,cycle)),cycle.params);
});

test("the burner opens on the shared Brayton settings without its saved view or time", () => {
  const run = galleryRun(find("brayton"),{fuel:"hydrogen",turbine:98});
  run.seek(2.5);
  const url = settingsLink("file:///course/kit.html#brayton?detail=burner&cyclePlot=pv&t=2.5",run,find("combustion"));
  assert.equal(url.href,"file:///course/kit.html#combustion?fuel=hydrogen&turbine=98");
  assert.deepEqual(open(url),run.params);
  assert.equal(run.t,2.5);
});

test("sharing settings leaves a painted, rewound recording intact and starts afresh", () => {
  const run = galleryRun(find("lattice"),{size:16,start:"vapour",radius:0},{seed:87});
  run.frame.paint(5,5,0,1);
  run.seek(0);
  run.seek(600);
  run.seek(612);
  run.seek(555);
  const before = run.frame;
  const href = "https://example.org/path/?seed=9#lattice?grid=abc&origin=7&epoch=4&checkpoint=x&latest=11&t=9&plot=trace";
  const url = settingsLink(href,run);
  assert.equal(url.href,"https://example.org/path/#lattice?radius=0&size=16&start=vapour");
  assert.deepEqual(open(url),run.params);
  assert.equal(run.frame,before);
  assert.equal(run.recording.head,612);
  assert.equal(run.t,555);
  run.close();
});
