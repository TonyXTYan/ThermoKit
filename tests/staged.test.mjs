import { test } from "node:test";
import assert from "node:assert/strict";
import { staged } from "../js/staged.js";
import { labs } from "../labs/models.js";
import { rocketChart } from "../labs/routing.js";

const variants = ["fuel", "oxidiser", "full"];
const rocketStage = labs.find(d => d.name === "staged-combustion").pictures.stage;
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-10, a + " vs " + b);

test("each propellant reaches the chamber through a turbine or a direct feed", () => {
  for (const variant of variants) for (let feed = 1; feed <= 10; feed++) {
    for (let crossfeed = 5; crossfeed <= 30; crossfeed++) {
      const p = staged({ variant, feed, crossfeed });
      const x = crossfeed / 100;
      const { upper, lower } = p;
      close(p.fuel + p.oxygen, feed);
      close(p.oxygen, 4 * p.fuel);
      close(upper.fuel + lower.fuel, p.fuel);
      close(upper.oxygen + lower.oxygen, p.oxygen);
      close(upper.oxygen / p.oxygen, variant === "oxidiser" ? 0 : x);
      close(lower.fuel / p.fuel, variant === "fuel" ? 0 : x);
      for (const b of [upper, lower]) close(b.mass, b.fuel + b.oxygen);
      close(p.direct + p.through, feed);
      close(p.through, variant === "fuel" ? upper.mass : variant === "oxidiser" ? lower.mass : feed);
      close(p.direct, variant === "fuel" ? p.oxygen * (1 - x) : variant === "oxidiser" ? p.fuel * (1 - x) : 0);
    }
  }
});

test("the limiting reactant fixes preburner heat and the chamber releases the balance", () => {
  // CH₄ + 2 O₂ gives 802.292 kJ/mol with water vapour. With rounded
  // molar masses, 1 kg of methane consumes 4 kg of oxygen.
  const heatPerKg = 802.292 / 16; // MJ per kg of methane
  for (const variant of variants) for (const crossfeed of [5, 8, 15, 30]) {
    const p = staged({ variant, crossfeed, feed: 3.7 });
    close(p.upper.released, p.upper.oxygen / 4 * heatPerKg);
    close(p.lower.released, p.lower.fuel * heatPerKg);
    close(p.total, p.fuel * heatPerKg);
    close(p.early / p.total, (variant === "full" ? 2 : 1) * crossfeed / 100);
    close(p.main + p.early, p.total);
    const corners = [0, 0, p.early, p.early, p.total];
    for (let leg = 0; leg < 4; leg++) {
      for (let i = 0; i <= 16; i++) {
        const f = i / 16;
        const s = p.at(leg + f);
        close(s.released, (1 - f) * corners[leg] + f * corners[leg + 1]);
        close(s.released + s.remaining, p.total);
      }
    }
    close(p.at(4).remaining, 0);
  }
});

test("the rocket schematic and charts follow the selected flow paths and stage", () => {
  for (const variant of variants) for (const crossfeed of [5, 30]) {
    const path = staged({ variant, crossfeed });
    const count = variant === "full" ? 2 : 1;
    for (const t of [0, 1.5, 2.5, 3.5, 4]) {
      const frame = { path, t, leg: Math.min(3, Math.floor(t)), gas: path.at(t) };
      const svg = rocketStage(frame);
      const flow = rocketChart(frame, "routing"), heat = rocketChart(frame, "release");
      assert.doesNotMatch(svg + flow + heat, /NaN|Infinity|undefined|null/);
      assert.match(svg, /id="heat-description"/);
      assert.deepEqual([...new Set([...svg.matchAll(/data-leg="(\d)"/g)].map(m => +m[1]))].sort(), [0, 1, 2, 3]);
      const active = svg.match(/class="plant-unit active" data-leg="(\d)"/);
      assert.equal(active?.[1], t === 4 ? undefined : String(frame.leg));
      for (const part of ["preburner", "turbine", "crossfeed"]) {
        assert.equal(svg.split(part === "crossfeed" ? 'class="crossfeed"' : 'class="plant-unit ' + part + '"').length - 1, count, part);
      }
      assert.ok(svg.includes(">Crossfeed " + crossfeed + "%<"));
      for (const b of [path.upper, path.lower]) assert.ok(flow.includes(b.name + " · " + b.mass.toFixed(2)));
      assert.ok(heat.includes(">" + frame.gas.released.toFixed(2) + " MW<"));
    }
  }
});

test("ribbons begin inside each source and conserve its full width", () => {
  for (const variant of variants) {
    const path = staged({ variant, crossfeed: 30 });
    const svg = rocketChart({ path, t: 1 }, "routing");
    // Follow each stacked feed before the branches cross. Each ribbon
    // must start where the previous one ends, including the narrow crossfeed.
    const ribbons = [...svg.matchAll(/<path d="M108 ([.\d]+) C[^"]+? v([.\d]+)[^"]+" fill="var\(--(accent|blue)\)"/g)];
    const next = { accent: 76, blue: 149 };
    for (const [, y, width, colour] of ribbons) {
      close(Number(y), next[colour]);
      next[colour] += Number(width);
    }
    close(next.accent, 106);
    close(next.blue, 269);
  }
});

test("invalid staged cycle settings and positions are rejected", () => {
  for (const variant of ["unknown", "constructor", null]) assert.throws(() => staged({ variant }), RangeError);
  for (const feed of [0, 10.1, NaN, Infinity]) assert.throws(() => staged({ feed }), RangeError);
  for (const crossfeed of [4.9, 30.1, NaN, Infinity]) assert.throws(() => staged({ crossfeed }), RangeError);
  const p = staged();
  for (const t of [-.01, 4.01, NaN, Infinity]) assert.throws(() => p.at(t), RangeError);
});

test("the rocket charts identify each stage and leave bypass streams unmarked", () => {
  for (const variant of variants) for (const depth of [false,true]) {
    const path = staged({variant});
    for (const leg of [0,1,2,3]) {
      const t = leg+.5;
      const frame = { path, t, gas:path.at(t), leg, depth };
      const heat = rocketStage({...frame,plot:"release"});
      const heading = heat.split('class="plant-unit active"')[1].match(/<text[^>]*>([^<]+)</)[1].toLowerCase();
      const routing = rocketChart(frame,"routing");
      const release = rocketChart(frame,"release");
      for (const chart of [routing,release]) assert.ok(chart.match(/<text[^>]*>([^<]*)<\/text>/)[1].toLowerCase().includes(heading));
      const dots = [...routing.matchAll(/class="branch-marker" cx="(\d+)" cy="([.\d]+)"/g)];
      assert.equal(dots.length,leg===0 ? 2 : leg===3 || variant!=="full" ? 1 : 2);
      if (leg===1 || leg===2) {
        for (const [,x,y] of dots) {
          assert.equal(+x,leg===1 ? 243 : 267);
          if (variant==="fuel") assert.ok(+y<130);
          if (variant==="oxidiser") assert.ok(+y>130);
        }
      }
      const colour = heat.match(/class="plant-unit active"[^>]*color="([^"]+)"/)[1];
      assert.equal(colour,leg===1 ? "var(--blue)" : "var(--accent)");
      assert.equal(release.includes("no reaction"),leg===0 || leg===2);
    }
  }
});
