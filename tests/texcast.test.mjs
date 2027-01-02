import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { labs } from "../labs/models.js";

const file = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const bundle = file("dist/thermokit-demos.js");
const box = { width: 88.14, height: 56.14 };

function player(extra = {}) {
  const components = {};
  // Like TeXCast's PDF build, no document or other browser APIs are present.
  const context = { TeXCast: { component(name, spec) { components[name] = spec; } }, ...extra };
  runInNewContext(bundle, context);
  return components;
}

test("a classic script registers all lab names, with or without a player at load time", () => {
  const expected = labs.map(lab => "thermokit-" + lab.name);
  assert.deepEqual(Object.keys(player()), expected);
  const alone = {};
  runInNewContext(bundle, alone);
  const names = [];
  alone.ThermoKitDemos.register({ component(name) { names.push(name); } });
  assert.deepEqual(names, expected);
  const deck = file("examples/texcast/thermokit-slides.tex");
  for (const [, name] of deck.matchAll(/\{(thermokit-[\w-]+)\}/g)) assert.ok(names.includes(name), name);
  assert.match(bundle, /Copyright \(c\) 2026 Tony Yan/);
  assert.match(bundle, /CoolProp developers/);
});

test("every stage and plot draws a deterministic SVG in a DOM-free TeXCast context", () => {
  const deck = player();
  for (const demo of labs) {
    const c = deck["thermokit-" + demo.name];
    const plots = demo.plots ?? (demo.name === "engines" ? ["pv","ts","flywheel"]
      : ["pv","speeds","spectrum","corrections", ...(demo.name === "carnot" ? ["ts"] : [])]);
    for (const picture of ["stage", "chart", ...plots]) {
      for (const [theme, depth] of [["light","on"],["dark","flat"],["light","3d"]]) {
        const values = { picture, time: .65, theme, depth };
        const svg = c.svg(values, box);
        assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="88.14mm" height="56.14mm"/);
        assert.match(svg, /<\/svg>$/);
        assert.doesNotMatch(svg, /NaN|Infinity|undefined|null|var\(|<script|<foreignObject|style="cursor:/);
        for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(svg.includes('id="' + id + '"'));
        assert.equal(svg, c.svg(values, box));
      }
    }
  }
});

test("seeking the gas chamber preserves particles and shows only the active heat direction", () => {
  const deck = player();
  for (const name of ["ideal-gas", "first-law", "carnot"]) {
    const c = deck["thermokit-" + name];
    const input = { time: .5, dim: 2 };
    const svg = c.svg(input, box);
    assert.match(svg, /class="flow-in"/);
    assert.doesNotMatch(svg, /class="flow-out"|class="reference"/);
    assert.equal(svg.match(/<circle r="[^"]+" transform="translate\(/g).length, 68);
    assert.notEqual(c.svg({ ...input, time: .75 }, box), svg);
    assert.equal(c.svg(input, box), svg);
  }
  const carnot = deck["thermokit-carnot"];
  assert.equal(carnot.svg({dim:2.35}, box), carnot.svg({dim:2}, box));
  assert.equal(carnot.svg({dim:2.65}, box), carnot.svg({dim:3}, box));
  assert.match(deck["thermokit-ideal-gas"].svg({startT:6500, colour:"blackbody"}, box), /paint-order="stroke"/);
  assert.match(carnot.svg({time:2.5}, box), /class="flow-out"/);
  assert.doesNotMatch(carnot.svg({time:1.5}, box), /class="flow-/);
  assert.notEqual(carnot.svg({time:2},box), carnot.svg({time:2,depth:"flat"},box));
});

test("temperature slides from before the lab had a clock show the same states", () => {
  const c = player()["thermokit-temperature"];
  const end = dim => c.svg({time:1, dim}, box), all = svg => svg.match(/>[\d.]+ K</g);
  assert.match(end(2), /U = 3\.33 kJ \(−1\.66\)/);
  assert.match(end(3), /U = 9\.98 kJ \(\+2\.49\)/);
  assert.deepEqual(all(end(3)).slice(0,2), [">400.0 K<",">400.0 K<"]);
  assert.deepEqual(all(c.svg({time:.5}, box)).slice(0,2), [">500.0 K<",">350.0 K<"]);
  assert.deepEqual(all(c.svg({time:0}, box)).slice(0,2), [">600.0 K<",">300.0 K<"]);
  assert.equal(end(2), c.svg({time:1, dim:2, depth:"3d", yaw:40}, box));
  assert.notEqual(end(3), c.svg({time:1, depth:"3d", yaw:40}, box));
  assert.match(c.svg({time:1, dim:2, picture:"atoms"}, box), /1289 m\/s/);
  // With a word on how the bodies are joined, time is in seconds.
  assert.deepEqual(all(c.svg({time:5,joined:"on"}, box)).slice(0,2), [">523.5 K<",">338.3 K<"]);
});

test("live slide steps seek, scrub backwards, update controls and isolate SVG identifiers", () => {
  const deck = player();
  const c = deck["thermokit-stirling"];
  const a = {}, b = {};
  const initial = { time: 0, drive: "wheel", hot: 900 };
  const view = c.mount(a, initial, box);
  const still = a.innerHTML;
  view.update({ ...initial, time: 1.5, hot: 1000 });
  assert.notEqual(a.innerHTML, still);
  assert.match(a.innerHTML, /1000 K/);
  view.update(initial);
  assert.equal(a.innerHTML, still);
  const other = c.mount(b, initial, box);
  assert.notEqual(a.innerHTML, b.innerHTML);
  view.destroy();
  assert.equal(a.innerHTML, "");
  assert.ok(b.innerHTML);
  other.destroy();
  const tube = deck["thermokit-vortex"].mount(a, {picture:"cooling",split:10,play:"off"}, box);
  assert.match(a.innerHTML, /5.43 kJ\/kg/);
  tube.update({ picture:"cooling", split:50, play:"off" });
  assert.match(a.innerHTML, /15.09 kJ\/kg/);
  tube.destroy();
});

test("autoplay yields to the slide clock and reduced motion, and stops on leaving", () => {
  const pending = new Map();
  let token = 0, change;
  const reduced = {
    matches: false,
    addEventListener(type, listener) { change = listener; },
    removeEventListener(type, listener) { assert.equal(listener, change); change = null; },
  };
  const deck = player({
    requestAnimationFrame(fn) { pending.set(++token,fn); return token; },
    cancelAnimationFrame(id) { pending.delete(id); },
    matchMedia: () => reduced,
  });
  function tick(t) {
    assert.equal(pending.size, 1);
    const [id, callback] = pending.entries().next().value;
    pending.delete(id);
    callback(t);
  }
  const el = {};
  const view = deck["thermokit-stirling"].mount(el, {}, box);
  const start = el.innerHTML;
  tick(0);
  tick(65);
  assert.notEqual(start, el.innerHTML);
  view.update({ time:0 });
  assert.equal(el.innerHTML, start);
  assert.equal(pending.size,0);
  view.update({});
  assert.equal(pending.size,1);
  reduced.matches = true;
  change();
  assert.equal(pending.size,0);
  reduced.matches = false;
  change();
  assert.equal(pending.size,1);
  view.destroy();
  assert.equal(change,null);
  assert.equal(pending.size,0);
});

test("3D slide views use the same camera for each Stirling drive", () => {
  const stirling = player()["thermokit-stirling"];
  for (const drive of ["gamma", "wheel", "pistons"]) {
    const options = { drive, time: 1.33, depth:"3d", yaw:-32, pitch:47 };
    const a = stirling.svg(options, box);
    assert.match(a, /class="orbit-model"/);
    assert.doesNotMatch(a, /NaN|Infinity|undefined|null|var\(/);
    assert.notEqual(a, stirling.svg({...options, yaw:25}, box));
    assert.notEqual(a, stirling.svg({...options, pitch:30}, box));
    assert.equal(a, stirling.svg(options, box));
  }
});

test("each projected lab keeps its apparatus and readings when the camera changes", () => {
  const deck = player();
  const labels = svg => Array.from(svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g), m => m[1]);
  for (const { name } of labs.filter(d => !d.stats)) {
    const render = opts => deck["thermokit-" + name].svg({ time:1.3, ...opts }, box);
    const home = render({});
    assert.match(home, /class="orbit-model"/, name);
    assert.equal(home, render({ depth:"on", yaw:0, pitch:0 }), name);
    for (const depth of ["on","perspective"]) {
      const other = render({ depth, yaw:50, pitch:-11 });
      assert.notEqual(home, other, name);
      assert.deepEqual(labels(other).sort(), labels(home).sort(), name);
      if (name === "vortex") {
        for (const part of ["valve-handle","near-turns","far-turns","plant vortex"]) {
          assert.ok(other.includes('class="' + part + '"'), part);
        }
      }
      if (["brayton","rankine","refrigeration"].includes(name)) {
        assert.equal(other.match(/class="plant-unit active"/g)?.length, 1, name);
      }
    }
  }
});


test("vortex outlet keys follow the camera through a half-turn", () => {
  const tube = player()["thermokit-vortex"];
  for (const depth of ["on","3d"]) {
    const front=tube.svg({depth, time:1.5},box), back=tube.svg({depth, time:1.5,yaw:180},box);
    assert.match(front, /Far · 270.0 K[\s\S]*Near · 330.0 K[\s\S]*Cold · 50%[\s\S]*Hot · 50%/);
    assert.match(back, /Far · 330.0 K[\s\S]*Near · 270.0 K[\s\S]*Hot · 50%[\s\S]*Cold · 50%/);
  }
});

test("flow keys follow their components when viewed from behind", () => {
  const deck=player();
  for(const [name,keys] of Object.entries({
    brayton:["Compressor","Turbine"],
    combustion:["Inlet","Outlet"],
    "staged-combustion":["Fuel","Oxygen"],
    // The names stand in one row over the machine and one under it.
    rankine:["Boiler","Turbine","Work out"],
    refrigeration:["Evaporator","Valve","Condenser"],
  })) {
    for (const depth of ["on","3d"]) {
      for (const yaw of [0,180]) {
        const svg=deck["thermokit-"+name].svg({depth,yaw,time:1.5},box);
        const text=Array.from(svg.matchAll(/<text [^>]*>([^<]*)<\/text>/g),m=>m[1]);
        const order=text.flatMap(label=>keys.filter(key=>label.startsWith(key)));
        assert.deepEqual(order,yaw?[...keys].reverse():keys,name);
      }
    }
  }
});

test("a temperature slide with a changed link matches its still in both directions", () => {
  const component = player()["thermokit-temperature"], el = {}, plain = svg => svg.replace(/thermo-(\d+|temperature)-/g,"");
  const initial = { time:5, joined:"on" };
  const mounted = component.mount(el,initial,box);
  for (const next of [{ ...initial, joined:"off" },{ ...initial, link:"steel", time:9 },{ ...initial, link:"glass" },initial]) {
    mounted.update(next);
    assert.equal(plain(el.innerHTML),plain(component.svg(next,box)));
  }
  mounted.destroy();
});

test("a lattice slide with a changed bath matches its still in both directions", () => {
  const component = player()["thermokit-lattice"], el = {};
  const initial = {size:16,start:"slab",time:12,temp:.48,mu:-2};
  const mounted = component.mount(el,initial,box);
  for (const next of [{...initial,temp:.55,time:28},{...initial,mu:-1.8,time:3},initial]) {
    mounted.update(next);
    assert.equal(el.innerHTML,component.svg(next,box));
  }
  mounted.destroy();
});
