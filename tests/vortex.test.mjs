import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { vortex } from "../js/vortex.js";
import { vortexStage } from "../labs/vortex.js";
import { separationChart } from "../labs/separation.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + " vs " + b);
const R = .287, cv = 2.5 * R, cp = cv + R;

test("vortex outlets conserve stagnation enthalpy and generate entropy", () => {
  for (const inlet of [260,300,360]) for (const pressure of [2,3.5,6,10]) {
    // Independent ideal air entropy calculation in T and specific volume.
    // The pressure ratio converts temperature ratio to volume ratio.
    const ds = T => cv * Math.log(T / inlet) + R * Math.log(pressure * T / inlet);
    const isentropic = inlet * pressure ** (-2 / 7);
    for (const separation of [0,1,50,99,100]) for (let split = 10; split <= 90; split++) {
      const p = vortex({ inlet, pressure, split, separation });
      const f = split / 100;
      near(p.fraction, f);
      near(p.input, cp * inlet);
      near(p.coldEnergy, f * cp * p.cold);
      near(p.hotEnergy, (1 - f) * cp * p.hot);
      near(p.input, p.coldEnergy + p.hotEnergy);
      near(p.cooling, f * cp * (inlet - p.cold));
      near(p.cooling, (1 - f) * cp * (p.hot - inlet));
      near(p.hot - p.cold, (inlet - isentropic) * separation / 100);
      near(p.entropy, f * ds(p.cold) + (1 - f) * ds(p.hot));
      assert.ok(p.entropy > 0 && p.entropy <= R * Math.log(pressure) + 1e-12);
      assert.ok(isentropic <= p.cold && p.cold <= inlet && inlet <= p.hot);
    }
  }
});

test("zero separation gives equal outlets and the assumed fixed span maximises cooling at an equal split", () => {
  const off = vortex({ separation: 0, split: 10 });
  assert.equal(off.cold, off.inlet);
  assert.equal(off.hot, off.inlet);
  assert.equal(off.cooling, 0);
  near(off.entropy, R * Math.log(off.pressure));
  const path = vortex({ separation: 100 });
  near(path.span, path.idealDrop);
  for (let split = 10; split < 50; ++split) {
    const low = path.outlets(split / 100), high = path.outlets(1 - split / 100);
    near(low.cooling, high.cooling);
    assert.ok(low.cold < path.cold && low.cooling < path.cooling);
    assert.ok(high.hot > path.hot && high.cooling < path.cooling);
  }
});

test("vortex tube rejects invalid settings and inspection positions", () => {
  for (const [param, min, max] of [["inlet",260,360],["pressure",2,10],["split",10,90],["separation",0,100]]) {
    for (const n of [min - 1, max + 1, NaN, Infinity, String(min)]) {
      assert.throws(() => vortex({ [param]: n }), RangeError);
    }
  }
  const p = vortex();
  for (const t of [-.01,4.01,NaN,Infinity]) assert.throws(() => p.at(t), RangeError);
});

// The standalone SVG relies on the same theme tokens as the rest of the kit.
const theme = readFileSync(new URL("../labs/theme.css", import.meta.url), "utf8");
const style = readFileSync(new URL("../labs/style.css", import.meta.url), "utf8");
const root = style.match(/:root\s*\{([^}]+)/)[1];
function checkSvg(svg) {
  assert.doesNotMatch(svg, /NaN|Infinity|undefined|null/);
  for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(svg.includes('id="' + id + '"'));
  const tokens = new Set([...svg.matchAll(/var\((--[\w-]+)\)/g)].map(m => m[1]));
  for (const name of ["light","dark"]) {
    const colours = root + theme.split('[data-theme="' + name + '"]')[1].split("}")[0];
    for (const token of tokens) assert.ok(colours.includes(token + ":"), name + " " + token);
  }
}

test("flat and cutaway vortex views preserve four selectable regions, split and temperatures", () => {
  const phases = ["inlet","swirl","hot","cold","outlets"];
  for (const depth of [false,true]) for (const split of [10,50,90]) {
    const path = vortex({ split, inlet: 360, pressure: 10, separation: 100 });
    for (const t of [0,.5,1.5,2.5,3.5,4]) {
      const leg = Math.min(Math.floor(t),3);
      const svg = vortexStage({ path, t, leg, depth });
      checkSvg(svg);
      assert.equal(path.at(t).phase, phases[Math.floor(t)]);
      assert.equal(svg.includes('id="tube-bore"'), depth);
      assert.match(svg, /id="heat-description"/);
      assert.deepEqual([...svg.matchAll(/data-leg="(\d)"/g)].map(m => +m[1]), [0,1,2,3]);
      assert.equal(svg.match(/plant-unit active" data-leg="(\d)"/)?.[1], t === 4 ? undefined : String(leg));
      for (const T of [path.inlet,path.hot,path.cold]) assert.ok(svg.includes(T.toFixed(1) + " K"));
      assert.ok(svg.includes("Cold · " + split + "%") && svg.includes("Hot · " + (100-split) + "%"));
    }
  }
});

test("the isometric cutaway puts the cold nozzle behind the two halves of the hot rim", () => {
  const path = vortex();
  const stage = depth => vortexStage({ path, t:1.5, leg:1, depth });
  const svg = stage(true);
  assert.match(svg, />Far end<.*>Near end</);
  assert.doesNotMatch(stage(false), /far-nozzle|front-rim|back-rim|Near end|Far end/);
  // A broken far turn runs behind the blue core. A solid near turn
  // crosses over it. The valve passes through the foreground annulus.
  const layers = ["far-nozzle","outer-vortex","far-turns","cold-core",
    "near-turns","back-rim","throttle","front-rim"];
  let position = -1;
  for (const layer of layers) {
    const next = svg.indexOf('class="'+layer+'"',position+1);
    assert.ok(next > position,layer);
    position = next;
  }
  assert.match(svg, /class="far-turns"[^>]*>[\s\S]*?stroke-dasharray="5 7"/);
  assert.match(svg, /class="near-turns" stroke="var\(--accent\)"[^>]*>\s*<path [^>]*stroke="var\(--well\)"/);
});

test("the projected valve sides meet the face tangentially and the hot opening narrows with the cold split", () => {
  let lastGap = Infinity;
  for (let split=10; split<=90; ++split) {
    const path = vortex({ split });
    const svg = vortexStage({ path, t:2.5, leg:2, depth:true });
    const valve = svg.split('class="throttle">')[1];
    const [tip,x,y] = valve.match(/d="M([.\d]+) 162L([.\d]+) ([.\d]+)V/).slice(1).map(Number);
    const [base,rx,r] = valve.match(/<ellipse cx="([.\d]+)" cy="162" rx="([.\d]+)" ry="([.\d]+)"/).slice(1).map(Number);
    assert.ok(Math.abs(rx - r/Math.sqrt(3)) < .005);
    // The side meets the ellipse where its direction is perpendicular
    // to the ellipse normal. Allow for rounding to two decimal places.
    assert.ok(Math.abs(((x-base)/rx)**2 + ((y-162)/r)**2 - 1) < .001);
    assert.ok(Math.abs((x-base)*(x-tip)/rx**2 + ((y-162)/r)**2) < .002);
    const [mouth,bore] = svg.match(/id="tube-bore" d="M([.\d]+) [.\d]+a[.\d]+ ([.\d]+)/).slice(1).map(Number);
    assert.ok(tip < mouth && mouth < base);
    const gap = bore - r*(mouth-tip)/(base-tip);
    assert.ok(gap > 0 && gap < lastGap);
    lastGap = gap;
  }
});

test("both vortex plots keep the selected split on each plotted curve, even with no separation", () => {
  for (const split of [10,50,90]) for (const separation of [0,100]) for (const pressure of [2,10]) {
    for (const inlet of [260,360]) for (const plot of ["outlets","cooling"]) {
      const path = vortex({ inlet, pressure, split, separation });
      const svg = separationChart({ path }, plot);
      checkSvg(svg);
      const markers = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)];
      assert.equal(markers.length, plot === "cooling" ? 1 : 2);
      for (const [, x, y] of markers) {
        assert.ok(+x >= 65 && +x <= 485 && +y >= 59 && +y <= 250);
        assert.ok(svg.includes("M"+x+" "+y) || svg.includes("L"+x+" "+y));
      }
      if (plot === "cooling") assert.ok(svg.includes(path.cooling.toFixed(2) + " kJ/kg"));
      else assert.ok(+markers[0][2] <= +markers[1][2]);
    }
  }
});

test("the vortex axes stay fixed while the outlet and cooling curves respond to each slider", () => {
  for (const plot of ["outlets","cooling"]) {
    const energy = plot === "cooling";
    const render = settings => {
      const svg = separationChart({ path:vortex(settings) }, plot);
      const axes = [...svg.matchAll(/<text [^>]*>\d+<\/text>|<path [^>]*stroke="var\(--grid\)"\/>/g)].map(m => m[0]);
      const curves = [...svg.matchAll(/<path d="M([^"]+L[^"]+)"/g)].map(m => m[1]);
      return { axes, curves };
    };
    const base = render({});
    assert.equal(base.curves.length, energy ? 1 : 2);
    const ticks = energy ? [0,10,20,30,40,50] : [120,180,240,300,360,420,480,540];
    assert.deepEqual(base.axes.filter(s => s.startsWith("<text")).map(s => +s.match(/>(\d+)</)[1]),
      [...ticks,10,30,50,70,90]);
    for (const settings of [{pressure:2},{pressure:5.7},{pressure:10},{inlet:260},{inlet:360},
      {separation:0},{separation:100},{split:10},{split:90}]) {
      const { axes, curves } = render(settings);
      assert.deepEqual(axes, base.axes);
      assert.equal(curves.length, base.curves.length);
      // Changing the selected fraction moves only the marker along the same curves.
      if ("split" in settings) assert.deepEqual(curves, base.curves);
      else curves.forEach((curve,i) => assert.notEqual(curve, base.curves[i]));
    }
  }
});

test("overlapping outlet temperatures retain both colours at their true positions", () => {
  const svg = separationChart({ path:vortex({separation:0}) }, "outlets");
  assert.match(svg, /stroke="var\(--blue\)"[^>]*stroke-dasharray=/);
  const markers = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"[^>]* r="(\d+)"/g)];
  assert.deepEqual(markers[0].slice(1,3),markers[1].slice(1,3));
  assert.ok(+markers[0][3] > +markers[1][3]);
});
