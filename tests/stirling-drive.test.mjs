import assert from "node:assert/strict";
import { test } from "node:test";
import { stirling, stirlingDrive } from "../js/stirling.js";
import { stirlingStage } from "../labs/stirling.js";
import { flywheelChart } from "../labs/flywheel.js";

const close = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) < tol, a + " versus " + b);
const turn = 2 * Math.PI;
const frame = (path, t, depth = false) => ({ path, gas: path.at(t), t, leg: Math.min(3, Math.floor(t)), depth });

test("the 1 g Stirling charge drives a constant load and stores the surplus in the flywheel", () => {
  for (const hot of [500, 900, 1500]) for (const cold of [250, 450]) for (const ratio of [1.2, 2, 4]) {
    const cycle = stirling({ hot, cold, ratio });
    let swing = Infinity;
    for (const inertia of [.04, .08, .2]) {
      const path = stirlingDrive({ hot, cold, ratio, inertia });
      const initial = .5 * inertia * (900 * turn / 60) ** 2;
      close(path.W, cycle.W);
      close(path.torque * turn, cycle.W);
      close(path.states[4].kinetic, initial);
      close(path.states[4].loadWork, cycle.W);
      assert.ok(path.maxRpm - path.minRpm < swing);
      swing = path.maxRpm - path.minRpm;
      for (let i = 0; i <= 256; i++) {
        const gas = path.at(i / 64);
        close(gas.angle, turn * i / 256);
        close(gas.loadWork, path.torque * gas.angle);
        close(gas.kinetic, .5 * inertia * (gas.rpm * turn / 60) ** 2);
        close(gas.kinetic - initial + gas.loadWork, gas.W);
        close(gas.Q - gas.W, gas.u - path.states[0].u + gas.stored);
        assert.ok(gas.kinetic > 0 && gas.rpm >= path.minRpm && gas.rpm <= path.maxRpm);
      }
      // For the expansion cam v/vMin = 1 + (r − 1) sin²θ. Substituting
      // y = tan θ into RT d(ln v)/dθ = τ gives r y² − 2 b y + 1 = 0.
      const b = .287 * hot * (ratio - 1) / path.torque;
      const root = b + Math.sqrt(b * b - ratio);
      for (const [y, rpm] of [[1 / root, path.minRpm], [root / ratio, path.maxRpm]]) {
        const theta = Math.atan(y);
        const w = .287 * hot * Math.log(1 + (ratio - 1) * Math.sin(theta) ** 2);
        close(rpm, Math.sqrt(2 * (initial + w - theta * path.torque) / inertia) * 60 / turn);
      }
    }
  }
});

test("both Stirling followers stay on the rotating grooves and conserve the total gas volume", () => {
  for (const depth of [false, true]) for (const ratio of [1.2, 4]) {
    const path = stirlingDrive({ drive: "wheel", ratio });
    const first = stirlingStage(frame(path, 0, depth));
    const tracks = [...first.matchAll(/class="cam-groove" d="M([^"]+)Z"/g)]
      .map(m => m[1].split("L").map(p => p.split(" ").map(Number)));
    assert.equal(tracks.length, 2);
    assert.equal(first.includes('class="rim-depth"'), depth);
    for (let i = 0; i <= 240; i += 3) {
      const f = frame(path, i / 60, depth), svg = stirlingStage(f);
      assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
      const lifts = [...svg.matchAll(/class="air"[^>]*height="([.\d]+)"/g)].map(m => +m[1]);
      const rollers = [...svg.matchAll(/class="follower" cy="(-?[.\d]+)"/g)].map(m => +m[1]);
      const angles = [...svg.matchAll(/class="flywheel" transform="rotate\(([^)]+)\)"/g)].map(m => +m[1] * turn / 360);
      assert.deepEqual([lifts.length, rollers.length, angles.length], [2,2,1]);
      close((lifts[0] + lifts[1]) / 25, f.gas.v / path.vMax, .00003);
      for (let side = 0; side < 2; side++) {
        const a = angles[0], points = tracks[side];
        const [x,y] = points[Math.round(points.length * i / 240) % points.length];
        close(a, f.gas.angle, .00001);
        close(x * Math.cos(a) - y * Math.sin(a), 0, .002);
        close(x * Math.sin(a) + y * Math.cos(a), rollers[side], .002);
        close(rollers[side] - lifts[side], side ? 13 : -72, .002);
      }
    }
    const pistons = stirlingStage(frame(stirlingDrive({ drive: "pistons", ratio }), 1.5, depth));
    assert.doesNotMatch(pistons, /cam-assembly|flywheel|cam-groove/);
    assert.match(pistons, /regenerator/);
  }
});

test("the Stirling speed chart includes both fixed-volume transfers and the light wheel", () => {
  for (const params of [{ratio: 4, hot: 1500, cold: 250}, {ratio: 1.2, hot: 500, cold: 450}]) {
    const heavy = stirlingDrive({ ...params, inertia: .2 }), light = stirlingDrive({ ...params, inertia: .04 });
    const comparison = flywheelChart(frame(heavy, 0));
    const reference = flywheelChart(frame(light, 0));
    assert.match(comparison, /Shaft angle/);
    assert.equal(comparison.match(/class="light-wheel" d="([^"]+)"/)[1], reference.match(/class="wheel-speed" d="([^"]+)"/)[1]);
    assert.doesNotMatch(reference, /light-wheel/);
    let previousY;
    for (const t of [0, 1, 1.5, 2, 3, 3.5, 4]) {
      const svg = flywheelChart(frame(heavy, t));
      const [, x, y] = svg.match(/class="wheel-marker" cx="([.\d]+)" cy="([.\d]+)"/);
      close(+x, 82 + (484 - 82) * t / 4, .006);
      assert.ok(+y > 48 && +y < 254);
      if (t > 1) assert.ok(+y > previousY);
      previousY = +y;
    }
  }
});

test("Stirling drive bounds reject invalid wheel settings and angles", () => {
  for (const settings of [{drive: "other"}, {inertia: NaN}, {inertia: .03}, {inertia: .21}]) {
    assert.throws(() => stirlingDrive(settings), RangeError);
  }
  const path = stirlingDrive();
  for (const t of [-.1, 4.01, NaN]) assert.throws(() => path.at(t), RangeError);
});

test("the ideal Stirling views share one set of projected bores and rigid follower arms", () => {
  const drive = stirlingDrive(), plain = stirlingDrive({ drive:"pistons" });
  for (const depth of [false,true]) {
    const axes = svg => [...svg.matchAll(/class="cylinder"[^>]+>\s*<g transform="matrix\(([^)]+)\)"/g)]
      .map(m => m[1].split(" ").map(Number));
    const bores = axes(stirlingStage(frame(plain,1,depth)));
    assert.equal(bores.length,2);
    const [a,b] = bores[0];
    assert.equal(b===0,!depth);
    for (let i=0;i<=80;++i) {
      const svg = stirlingStage(frame(drive,i/20,depth));
      assert.deepEqual(axes(svg),bores);
      const arms = [...svg.matchAll(/class="yoke">\s*<path d="M([^"]+)"/g)]
        .map(m => m[1].split("L").map(p => p.split(" ").map(Number)));
      assert.equal(arms.length,2);
      for (const [side,[[x,y],[u,v],[endX,endY]]] of arms.entries()) {
        // Each yoke has a horizontal leg parallel to the bore and a
        // vertical leg that reaches the horizontal diameter of the cam.
        close((u-x)/a,side ? 251 : 166,.02);
        close(v-y,(u-x)*b/a,.02);
        close(endX,u);
        close(endY-v,side ? 48 : -48,.02);
      }
    }
  }
});
