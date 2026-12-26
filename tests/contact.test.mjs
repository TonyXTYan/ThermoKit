import assert from "node:assert/strict";
import { test } from "node:test";
import { contact, entropyAt } from "../js/contact.js";
import { entropyChange, state } from "../js/thermo.js";
import { temperature } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { systemMath } from "../labs/system-ui.js";
import { spatial } from "../labs/spatial.js";
import { cameraState } from "../labs/space.js";

const near = (a, b, tolerance = 1e-10) => assert.ok(Math.abs(a-b) <= tolerance, a + " vs " + b);

test("equal initial energies can drive heat flow and equal temperatures allow different speeds", () => {
  const start = contact(), end = contact({}, 1);
  assert.equal(start.ua, start.ub);
  assert.equal(start.ta, 2 * start.tb);
  assert.ok(end.q > 0);
  assert.equal(end.ta, 400);
  assert.equal(end.tb, 400);
  assert.equal(end.ub, 2 * end.ua);
  assert.equal(end.ka, end.kb);
  near(end.ka, 8.283894);
  near(end.va / end.vb, Math.sqrt(39.948 / 4.002602));
  for (const { va, vb, ka, kb, ua, ub, na, nb } of [start, end]) {
    // Convert zJ per atom to J per sample, then compare with ½ m v².
    near(ka * 602.214076 * na, ua);
    near(kb * 602.214076 * nb, ub);
    near(.5 * na * .004002602 * va**2, ua);
    near(.5 * nb * .039948 * vb**2, ub);
  }
});

test("both directions conserve energy, agree with fixed-volume gas entropies and increase total entropy", () => {
  for (const ta of [150,300,900]) for (const tb of [150,300,900]) {
    for (const na of [.5,1.3,4]) for (const nb of [.5,2,4]) {
      const p = { ta, tb, na, nb }, start = contact(p);
      const a = state(na, ta, 10), b = state(nb, tb, 10);
      let previous = 0;
      for (const f of [0,.01,.25,.5,.9,1]) {
        const s = contact(p, f);
        near(s.ua + s.ub, a.U + b.U);
        near(a.U - s.ua, s.q);
        near(s.ub - b.U, s.q);
        near(s.ta - s.tb, (1-f) * (ta-tb));
        near(s.dsa, entropyChange(a, state(na, s.ta, 10)));
        near(s.dsb, entropyChange(b, state(nb, s.tb, 10)));
        near(s.ds, s.dsa + s.dsb);
        near(s.ds, entropyAt(p, s.q));
        if (ta === tb || !f) {
          assert.equal(s.ds, 0);
          assert.equal(s.q, 0);
        } else {
          assert.equal(Math.sign(s.q), Math.sign(ta - tb));
          assert.ok(s.ds > previous);
        }
        if (f === 1) {
          assert.equal(s.ta, s.tb);
          assert.equal(s.ta, start.eq);
          assert.equal(s.q, start.qEq);
        }
        previous = s.ds;
      }
    }
  }
});

test("the entropy slope is 1/Tb − 1/Ta and the maximum occurs at thermal equilibrium", () => {
  for (const p of [{}, { ta:150, tb:900, na:4, nb:.5 }, { ta:300, tb:300 }]) {
    const h = .01, end = contact(p, 1);
    for (const f of [0,.1,.5,.9,1]) {
      const { q, ta, tb } = contact(p, f);
      const slope = (entropyAt(p, q+h) - entropyAt(p, q-h)) / (2*h);
      near(slope, 1/tb - 1/ta, 1e-11);
    }
    for (const shift of [-100,100]) assert.ok(entropyAt(p, end.q + shift) < end.ds);
  }
});

test("nearly equal starting temperatures retain the small positive entropy gain", () => {
  const ta = 300 + 1e-12, tb = 300;
  const { ca, cb, ds } = contact({ ta, tb }, 1);
  const leading = .5 * ((ta-tb)/tb)**2 / (1/ca + 1/cb);
  near(ds / leading, 1, 1e-13);
});

test("contact limits the physical path while the entropy plot permits all positive temperatures", () => {
  for (const [key, lo, hi] of [["ta",150,900],["tb",150,900],["na",.5,4],["nb",.5,4]]) {
    for (const value of [lo-.01,hi+.01,NaN,Infinity,String(lo)]) {
      assert.throws(() => contact({ [key]:value }), RangeError);
      assert.throws(() => entropyAt({ [key]:value }, 0), RangeError);
    }
  }
  for (const f of [-.1,1.1,Infinity,NaN,"0"]) assert.throws(() => contact({}, f), RangeError);
  const { ua, ub } = contact();
  for (const q of [-ub,ua,NaN,Infinity,"0"]) assert.throws(() => entropyAt({}, q), RangeError);
  for (const q of [-ub + 1e-10,ua - 1e-10]) assert.ok(Number.isFinite(entropyAt({}, q)));
});

test("an open switch precedes signed heat transfer and vanishing net flux", () => {
  const run = new Run(temperature);
  const svg = () => temperature.pictures.stage(run.frame);
  assert.match(svg(), /Separated/);
  run.seek(.5);
  assert.match(svg(), /A → B/);
  run.set({ta:300,tb:600});
  run.seek(.5);
  assert.match(svg(), /B → A/);
  run.seek(1);
  assert.match(svg(), /No net heat/);
  const state = run.frame.gas;
  for (const yaw of [0,45,70,90,190]) for (const pitch of [-124,-35,0,35,54]) {
    const view = spatial(temperature,{...run.frame,camera:cameraState(yaw,pitch,true)});
    assert.doesNotMatch(view.svg,/NaN|Infinity|undefined/);
    assert.equal(state,run.frame.gas);
  }
});

test("the full heat path fits the entropy graph even at extreme amounts", () => {
  for (const na of [.5,4]) for (const nb of [.5,4]) for (const ta of [150,900]) {
    const run = new Run(temperature,{na,nb,ta,tb:1050-ta});
    for (const f of [0,.5,1]) {
      run.seek(f);
      const svg = temperature.pictures.chart(run.frame,"equilibrium");
      assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
      const [,peak,marker] = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)];
      near(+peak[1],70+410*nb/(na+nb),.006);
      near(+peak[2],54);
      const {ua,ub} = run.frame.gas;
      near(+marker[1],70+410*ub/(ua+ub),.006);
      assert.ok(+marker[2]>=54 && +marker[2]<=250);
    }
  }
});

test("a small nonzero temperature difference stays visible near equilibrium", () => {
  const run = new Run(temperature,{ta:900,tb:895,na:.5,nb:.5});
  run.seek(.99);
  const math = systemMath(temperature,run.frame,run.params,"equilibrium");
  const svg = temperature.pictures.chart(run.frame,"equilibrium");
  assert.notEqual(math.readings[0][2],math.readings[1][2]);
  assert.ok(Number(math.readings[4][2])>0);
  assert.ok(svg.includes(math.readings[4][2]+" J/K"));
  assert.doesNotMatch(math.substitution,/≈ 0\.000000 K/);
});
