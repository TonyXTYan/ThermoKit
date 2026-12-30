import { test } from "node:test";
import assert from "node:assert/strict";
import { feedback } from "../js/feedback.js";
import { bosons } from "../js/bosons.js";

const near = (a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+" differs from "+b);
const relative = (a,b)=>assert.ok(Math.abs(a/b-1)<1e-12,a+" differs from "+b);

test("the copy carries no new information but can trigger all the work",()=>{
  for (const x of [.1,.8,1,2,5,30]) for (const error of [0,.01,.2,.499,.5-2**-50,.5]) {
    const a = feedback({x,error,act:"read"});
    const b = feedback({x,error,act:"copy"});
    const c = feedback({x,error,act:"never"});
    near(a.work,b.work);
    near(a.rounds[0].work,b.rounds[1].work);
    assert.equal(a.rounds[1].work,0);
    assert.equal(b.rounds[0].work,0);
    assert.equal(b.rounds[1].gain,0);
    assert.equal(c.work,0);
    for (const r of [a,b,c]) {
      near(r.information,r.work+r.residual);
      assert.ok(r.residual>=0);
      assert.ok(r.work>=0 && r.work<=r.information+1e-14);
      near((1-r.report)*r.posterior[0]+r.report*r.posterior[1],r.p);
      near(r.final,(1-r.report)*r.posterior[0]+r.report*(r.swap ? 1-r.posterior[1] : r.posterior[1]));
    }
  }
  const perfect = feedback();
  near(perfect.work,1/(1+Math.E));
  near(perfect.information,perfect.work+Math.log1p(Math.exp(-1)));
  near(feedback({error:.5}).information,0);
  const idle = feedback({x:2,error:.3});
  assert.ok(idle.information>0 && idle.work===0);
});

test("weak signals retain both the information and the independent work balance",()=>{
  // SymPy joint probabilities at the exact binary inputs, evaluated to 50 digits.
  for (const [x,error,info,work] of [
    [2**-32,.5-2**-30,1.7347234759768071e-18,2.0328790734103208e-19],
    [2**-54,.5-2**-54,6.1629758220391547e-33,2.311115933264683e-33],
    [30,.49,7.487096761144375e-17,0],
    [30,.5-2**-54,2.3068321643483783e-45,0],
  ]) {
    const r = feedback({x,error});
    relative(r.information,info);
    if (work) relative(r.work,work);
    else assert.equal(r.work,0);
    relative(r.residual,info-work);
    relative(feedback({x,error,act:"never"}).residual,info);
    assert.ok(r.information>=r.work);
  }
});

test("a tie at the swap threshold leaves the levels alone",()=>{
  for (const x of [2**-32,.8,1,30]) {
    const {p} = feedback({x});
    for (const direction of [-1,0,1]) {
      const error = p*(1+direction*Number.EPSILON);
      const r = feedback({x,error});
      assert.equal(r.swap,direction<0);
      assert.equal(r.work>0,r.swap);
      relative(r.work+r.residual,r.information);
    }
  }
});

test("at energy 2Δ the two-boson ground count is a fair coin",()=>{
  for (const theta of [Number.MIN_VALUE,.5,8]) {
    const {fixed,examples} = bosons({N:2,theta,q:2});
    assert.deepEqual(examples,[[0,2,0,0,0],[1,0,1,0,0]]);
    assert.deepEqual(fixed.prob,[.5,.5,0]);
    near(fixed.variance,.25);
  }
  assert.ok(bosons({N:2,theta:.2,q:2}).canonical.variance<.25);
});

test("the first excitation controls the cold variance even when the mean rounds to N",()=>{
  // There is one state at q=1 and its ground count differs from N by one.
  for (const N of [2,20]) {
    const {canonical,within,between,fixed} = bosons({N,theta:.002,q:2});
    assert.equal(canonical.mean,N);
    relative(canonical.variance,Math.exp(-500));
    relative(within+between,canonical.variance);
    assert.equal(fixed.variance,.25);
  }
});

test("stars and bars and total variance for every accessible shell",()=>{
  for (const N of [1,2,5,12]) {
    let count = 0;
    const mixture = Array(N+1).fill(0);
    const {canonical,within,between} = bosons({N,q:0});
    for (let q=0;q<=4*N;q++) {
      const {energy,fixed,examples} = bosons({N,q});
      count+=examples.length;
      for (const ns of examples) {
        assert.equal(ns.reduce((sum,n)=>sum+n,0),N);
        assert.equal(ns.reduce((sum,n,i)=>sum+i*n,0),q);
      }
      fixed.prob.forEach((p,n)=>{ mixture[n]+=p*energy.prob[q]; });
    }
    assert.equal(count,(N+1)*(N+2)*(N+3)*(N+4)/24);
    mixture.forEach((p,n)=>near(p,canonical.prob[n]));
    near(canonical.variance,within+between);
  }
});

test("reject impossible measurement or shell settings",()=>{
  for (const params of [{x:0},{x:Infinity},{error:-.1},{error:.51},{act:"again"}])
    assert.throws(()=>feedback(params),RangeError);
  for (const params of [{N:2.5},{N:21},{theta:0},{q:.5},{N:1,q:5}])
    assert.throws(()=>bosons(params),RangeError);
});
