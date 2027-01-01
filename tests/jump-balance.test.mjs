import {test} from "node:test";
import assert from "node:assert/strict";
import {jumpBalance} from "../js/jump-balance.js";

const row = (target, proposal = 1, acceptance = 1) => ({target, proposal, acceptance});
const near = (x,y) => assert.ok(Math.abs(x-y) <= 4*Number.EPSILON, [x,y]);
test("unequal clipping moves the invariant law", () => {
  const run = cap => jumpBalance({p:2/3,forward:row(.2,cap),reverse:row(.4,cap)});
  const full = run(.4), clipped = run(.3);
  near(full.current, 0);
  near(full.stationary, 2/3);
  near(clipped.current, 1/30);
  near(clipped.stationary, .6);
  near(clipped.missedForward, 0);
  near(clipped.missedReverse, .1);
  const proportional = jumpBalance({p:2/3,forward:row(.2,.2,.5),reverse:row(.4,.4,.5)});
  near(proportional.current, 0);
  near(proportional.stationary, 2/3);
});

test("current is the change of the second state under the transition matrix", () => {
  for (const p of [0,.25,.8,1]) for (const q of [0,.5,1]) for (const a of [0,.2,1]) {
    const out = jumpBalance({p,forward:row(.3,q,a),reverse:row(.4,a,q)});
    const {forward:f,reverse:r,current,stationary:s} = out;
    near(p*f+(1-p)*(1-r), (1-p)+current);
    if (s === null) assert.equal(f+r, 0);
    else near(s*(1-f)+(1-s)*r,s);
  }
  const run = (u,v) => jumpBalance({p:1,forward:row(u),reverse:row(v)});
  assert.equal(run(1,1).stationary, .5); // unique even for a periodic chain
  assert.equal(run(1,0).stationary, 0);
  assert.equal(run(0,1).stationary, 1);
  assert.equal(run(0,0).stationary, null);
});

test("probabilities must be finite, with any positive jump representable", () => {
  const valid = {p:.3,forward:row(.4),reverse:row(.2)};
  for (const x of [NaN, Infinity, -1, 1.01, "0.5", null]) {
    assert.throws(() => jumpBalance({...valid,p:x}), RangeError);
    for (const key of ["target","proposal","acceptance"])
      assert.throws(() => jumpBalance({...valid,reverse:{...row(.2),[key]:x}}), RangeError);
  }
  assert.throws(() => jumpBalance({...valid,forward:row(1,1e-200,1e-200)}),RangeError);
  assert.equal(jumpBalance({...valid,forward:row(0,1e-200,1e-200)}).forward,0);
});

test("round subnormal net current only after subtracting the two fluxes", () => {
  const jump = row(Number.MIN_VALUE);
  const run = p => jumpBalance({p, forward:jump, reverse:jump}).current;
  assert.equal(run(2/3),0);
  assert.equal(run(.875),Number.MIN_VALUE);
  assert.equal(run(.125),-Number.MIN_VALUE);
});
