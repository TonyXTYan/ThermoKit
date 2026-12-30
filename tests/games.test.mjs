import { test } from "node:test";
import assert from "node:assert/strict";
import { demon, pageLength, wipingCost } from "../js/demon.js";
import { crowd, strangers } from "../js/crowd.js";
import { bosons } from "../js/bosons.js";
import { feedback } from "../js/feedback.js";
import { randomFrom } from "../labs/kit/run.js";

const near = (a,b,tolerance=1e-12)=>assert.ok(Math.abs(a-b)<=tolerance,a+" differs from "+b);

test("over many pages the best rule earns the mean work, and wiping costs more",()=>{
  for (const settings of [{x:1,error:0},{x:1,error:.15},{x:2.5,error:.05},{x:1,error:.4}]) {
    const {work,information,swap} = feedback({...settings,act:"read"});
    const game = demon(settings,randomFrom(5)), pages = 1500;
    let earned = 0, alternative = 0;
    for (let n=0;n<pages;n++) {
      for (let k=0;k<pageLength;k++) {
        const {report} = game.state();
        assert.ok(game.act(report && swap ? "swap" : "keep"));
      }
      const full = game.state();
      assert.equal(full.phase,"full");
      near(full.purse,full.rule,1e-9);
      earned += full.purse;
      alternative += full.atoms.reduce((sum,a)=>sum+(a.report ? a.excited ? settings.x : -settings.x : 0),0);
      assert.ok(game.act("wipe") && game.act("new"));
    }
    // Four standard errors of a mean over 30,000 atoms.
    near(earned/pages/pageLength,work,4*settings.x/Math.sqrt(pages*pageLength));
    if (!swap) assert.ok(alternative<0);
    const cost = wipingCost(settings)/pageLength;
    assert.ok(work<=information && information<=cost && work<cost);
  }
});

test("without noise the demon falls short by the free energy of each atom",()=>{
  for (const x of [.1,1,3]) near(feedback({x,error:0,act:"read"}).work-wipingCost({x,error:0},1),-Math.log1p(Math.exp(-x)));
});

test("a page takes only the moves that fit, and keeps a hidden error to itself",()=>{
  const game = demon({x:1,error:.1,hidden:true},randomFrom(9));
  assert.equal(game.act("wipe"),false);
  assert.equal(game.act("new"),false);
  for (let k=0;k<pageLength;k++) {
    const s = game.state();
    assert.equal(s.error,null);
    assert.equal(s.law,null);
    assert.ok(game.act(k%2 ? "swap" : "keep"));
  }
  assert.equal(game.act("swap"),false);
  assert.equal(game.state().error,null);
  assert.ok(game.act("wipe"));
  const {error,paid,law} = game.state();
  assert.ok(error>=0 && error<=.5);
  near(paid,wipingCost({x:1,error}));
  near(law.error,error);
  assert.ok(game.act("new"));
  assert.throws(()=>demon({x:0}),RangeError);
});

// The spread of a mean over correlated samples, from twenty blocks.
function check(settings,seed) {
  const law = bosons(settings), run = crowd(settings,{random:randomFrom(seed)});
  run.advance(20);
  const blocks = Array.from({length:20},()=>{
    const f0 = run.frame();
    run.advance(150);
    const f1 = run.frame(), n = f1.counted-f0.counted;
    return [f1.countA.map((c,i)=>(c-f0.countA[i])/n),f1.countB.map((c,i)=>(c-f0.countB[i])/n)];
  });
  const other = settings.other==="sealed" ? law.fixed.prob : strangers(settings.N,settings.theta).prob;
  [law.canonical.prob,other].forEach((prob,k)=>prob.forEach((p,i)=>{
    const values = blocks.map(b=>b[k][i]), mean = values.reduce((a,b)=>a+b,0)/20;
    const error = Math.sqrt(values.reduce((a,b)=>a+(b-mean)**2,0)/380);
    assert.ok(Math.abs(mean-p)<4.5*error+.002,`${JSON.stringify(settings)} crowd ${k}, ${i} at home: ${mean} for ${p} ± ${error}`);
  }));
}
test("both crowds settle to their exact laws",()=>{
  check({N:4,theta:1.5,q:4,other:"strangers"},11);
  check({N:12,theta:1,q:4,other:"strangers"},12);
});
test("a sealed crowd visits every arrangement of its energy equally often",()=>{
  check({N:4,theta:1,q:6,other:"sealed"},13);
  const law = bosons({N:3,theta:1,q:5}), seen = new Map(), run = crowd({N:3,theta:1,q:5,other:"sealed"},{random:randomFrom(3)});
  for (let n=0;n<20000;n++) {
    run.advance(.1);
    const key = run.frame().b.toSorted().join("");
    seen.set(key,(seen.get(key) ?? 0)+1);
  }
  assert.equal(seen.size,law.examples.length);
  for (const n of seen.values()) assert.ok(Math.abs(n/20000*seen.size-1)<.1);
});

test("strangers follow a binomial law, and a new temperature leaves everybody in place",()=>{
  const {prob,mean,variance} = strangers(12,1);
  near(prob.reduce((a,b)=>a+b,0),1);
  near(prob.reduce((sum,p,n)=>sum+n*p,0),mean);
  near(prob.reduce((sum,p,n)=>sum+p*(n-mean)**2,0),variance);
  const run = crowd({N:12,theta:1,q:4},{random:randomFrom(1)});
  run.advance(7);
  const {a,b} = run.frame();
  assert.equal(run.set({N:12,theta:3,q:4},["theta"]),true);
  const f = run.frame();
  assert.deepEqual([f.a,f.b,f.time,f.counted],[a,b,0,0]);
  assert.equal(run.set({N:11,theta:3,q:4},["N"]),false);
});
