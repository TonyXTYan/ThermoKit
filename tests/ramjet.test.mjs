import assert from "node:assert/strict";
import { test } from "node:test";
import { ramjet } from "../js/ramjet.js";
import { ramjetChart } from "../labs/ramjet.js";
import { labs } from "../labs/models.js";

const ramjetStage = labs.find(d => d.name === "ramjet").pictures.stage;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + " vs " + b);

test("every ramjet setting conserves stagnation enthalpy plus heat, with pressure matched at the exit", () => {
  for (let m = 10; m <= 40; ++m) for (let heat = 0; heat <= 1200; heat += 25) {
    for (let recovery = 80; recovery <= 100; ++recovery) {
      const path = ramjet({ mach: m / 10, heat, recovery });
      const [a, b, c, d, e] = path.states;
      near(a.speed, m / 10 * Math.sqrt(1.4 * 287 * 300));
      assert.equal(a, b);
      near(c.Pt / a.Pt, recovery / 100);
      // Heating costs total pressure. The step that causes it is tested below.
      near(d.Pt / c.Pt, (d.Tt / c.Tt) ** -.028);
      near(d.P / c.P, d.Pt / c.Pt);
      near(d.Pt, e.Pt);
      near(c.mach, .2);
      near(c.mach, d.mach);
      near(e.P, 100);
      near(e.s, d.s);
      near(path.ratio, d.Pt / a.P);
      // Independently derive the nozzle speed from the static enthalpy
      // drop for isentropic expansion to ambient pressure.
      const drop = d.h * (1 - (a.P / d.P) ** (2 / 7));
      near(path.thrust, Math.sqrt(d.speed ** 2 + 2000 * drop) - a.speed);
      for (const s of [path.at(1.5), c, path.at(2.5), d, path.at(3.5), e]) {
        near(s.h + s.ke, a.h + a.ke + s.Q);
        near(s.ke, s.speed ** 2 / 2000);
        near(s.h + s.ke, 1.0045 * s.Tt);
        near(s.P * s.v, .287 * s.T);
        assert.ok(s.s >= -1e-10 && s.Pt >= s.P && s.Tt >= s.T);
      }
      near(path.at(2.5).Q, heat / 2);
      near(e.Q, heat);
      if (!heat) assert.ok(recovery === 100 ? path.thrust === 0 : path.thrust < 0);
      if (recovery === 100 && !heat) near(e.mach, a.mach);
      // Without that loss the exit would be faster, by the square root of Tt alone.
      if (recovery === 100) assert.ok(e.speed / a.speed <= Math.sqrt(1 + heat / (a.h + a.ke)) + 1e-12);
    }
  }
});

test("the burner obeys dP = −ρu du, and the thrust is that of issue 9", () => {
  for (const mach of [1, 2, 4]) for (const heat of [25, 800, 1200]) {
    const path = ramjet({ mach, heat });
    for (let i = 0; i < 50; i++) {
      const a = path.at(2 + i / 50 + 1e-9), b = path.at(2 + i / 50 + 1e-4), push = (1 / a.v + 1 / b.v) / 2 * (b.speed ** 2 - a.speed ** 2) / 2;
      assert.ok(Math.abs(1000 * (a.P - b.P) / push - 1) < 1e-6);
    }
  }
  for (const [mach, heat, recovery, thrust] of [[2,800,95,382.8], [1.5,1200,95,458.2], [1,800,95,236.1], [1,1200,80,215.4]]) {
    assert.ok(Math.abs(ramjet({ mach, heat, recovery }).thrust - thrust) < .05);
  }
});

test("ramjet states vary continuously and the diffuser slows the air as static pressure rises", () => {
  for (const mach of [1, 2, 4]) for (const recovery of [80, 95, 100]) {
    const path = ramjet({ mach, recovery });
    for (let i = 1; i <= 400; i++) {
      const a = path.at((i - 1) / 100), b = path.at(i / 100);
      assert.ok(b.s >= a.s - 1e-10 && b.Pt <= a.Pt + 1e-10);
      if (i <= 100) assert.equal(a, b);
      else if (i <= 200) assert.ok(b.P > a.P && b.speed < a.speed && b.T > a.T);
      else if (i <= 300) assert.ok(b.P < a.P && b.P > .999 * a.P && b.Q > a.Q);
      else assert.ok(b.P < a.P && b.speed > a.speed && b.T < a.T);
    }
  }
  for (const input of [{ mach: .99 }, { mach: 4.1 }, { heat: -1 }, { heat: 1201 },
    { recovery: 79 }, { recovery: 101 }, { heat: NaN }, { mach: "2" }]) {
    assert.throws(() => ramjet(input), RangeError);
  }
  for (const t of [-.1, 4.1, NaN]) assert.throws(() => ramjet().at(t), RangeError);
});

test("ramjet view follows each component and a cold burner produces no flame", () => {
  for (const path of [ramjet(), ramjet({ mach: 1, recovery: 80, heat: 0 }), ramjet({ mach: 4, heat: 1200, recovery: 100 })]) {
    for (const t of [0, .5, 1.3, 2.5, 3.2, 4]) {
      const f = { path, t, leg: Math.min(3, Math.floor(t)), gas: path.at(t) };
      const svg = ramjetStage(f);
      assert.equal(svg.includes("plant-flame"), path.heat > 0);
      assert.match(svg, /id="heat-description"/);
      assert.ok(svg.includes(f.gas.speed.toFixed(1) + " m/s"));
      assert.deepEqual([...new Set([...svg.matchAll(/data-leg="(\d)"/g)].map(m => +m[1]))].sort(), [0, 1, 2, 3]);
      const active = svg.match(/class="plant-unit active" data-leg="(\d)"/);
      assert.equal(active?.[1], t < 4 ? String(f.leg) : undefined);
      const energy = ramjetChart(f, "energy"), pressure = ramjetChart(f, "pressure");
      assert.ok(energy.includes("Kinetic " + Math.round(f.gas.ke) + " kJ/kg"));
      assert.ok(pressure.includes("Total " + Math.round(f.gas.Pt) + " kPa"));
      assert.doesNotMatch(svg + energy + pressure, /NaN|undefined|Infinity|null/);
    }
  }
});

test("ramjet meters use the chart scale and match both selected quantities in each region", () => {
  for (const path of [ramjet(), ramjet({mach:4, heat:1200}), ramjet({mach:1,heat:0,recovery:80})]) {
    for (const plot of ["energy", "pressure"]) for (const t of [0,.75,1.25,2.1,3.45,4]) {
      const gas = path.at(t), leg = Math.min(Math.floor(t),3);
      const frame = { path, gas, leg, t, plot };
      const chart = ramjetChart(frame,plot);
      const max = Math.max(...[...chart.matchAll(/>(\d+)<\/text>/g)].map(m => +m[1]));
      {
        const svg = ramjetStage(frame);
        const meters = svg.split('class="jet-readings"')[1].split("</g>")[0];
        const labels = [...meters.matchAll(/>([^<>]+)<\/text>/g)].map(m => m[1]);
        assert.equal(labels.length,2);
        for (const label of labels) assert.ok(chart.includes(">"+label+"</text>"));
        // The name of the active part has the colour of its band in the plot.
        const tone = svg.match(/class="plant-unit active"[^>]*color="([^"]+)"/)?.[1];
        assert.equal(!!tone, t < 4);
        const band = chart.match(/class="jet-zone" x="(\d+)"[^>]+fill="([^"]+)"/);
        assert.equal(band?.[2],tone);
        if (t < 4) assert.equal(+band[1],66+106*leg);
        // Energy shares one stacked bar. The two pressures are compared
        // side by side at the same scale, never added together.
        const [a,b] = [...meters.matchAll(/<rect x="([.\d]+)"[^>]+width="([.\d]+)"/g)].slice(-2);
        const pressure = plot === "pressure";
        const unit = (pressure ? 224 : 480) / max;
        assert.ok(Math.abs(+a[2] - (pressure ? gas.P : gas.h)*unit) < .006);
        assert.ok(Math.abs(+b[2] - (pressure ? gas.Pt : gas.ke)*unit) < .006);
        near(+b[1],pressure ? 270 : +a[1]+ +a[2]);
      }
    }
  }
});

test("the tracked parcel clears the inlet spike and reaches Mach 1 at the nozzle throat", () => {
  for (const mach of [1.2,2,4]) {
    const path = ramjet({mach});
    const marker = t => {
      const svg = ramjetStage({path, t, gas:path.at(t), leg:Math.min(3,Math.floor(t))});
      const [,x,y] = svg.match(/class="jet-tracer" cx="([-\d.]+)" cy="([-\d.]+)"/);
      return [+x,+y];
    };
    // Flat looks along the axis of y, so that the engine's own lengths can be read off it.
    const [start] = marker(0), [lip] = marker(1), [burner,level] = marker(2), unit = (burner-start)/162;
    near(Math.round((lip-start)/unit), 50);
    const axis = level+33*unit, [s,r] = marker(1+44/112);
    assert.ok(Math.abs((s-start)/unit-94) < .2 && (axis-r)/unit > 20+5); // the spike is 20 wide there
    const t = 3 + .8/(path.states[4].mach-.2);
    near(path.at(t).mach,1);
    const [throat,offset] = marker(t);
    assert.ok(Math.abs((throat-start)/unit-335) < .2);
    assert.ok((axis-offset)/unit > 0 && (axis-offset)/unit < 22);
  }
});
