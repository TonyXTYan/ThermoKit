import test from "node:test";
import assert from "node:assert/strict";
import * as r from "../js/rubber.js";
import { Chain, bins, pointing } from "../js/chain.js";
import { rubberRun, wheelStretch, inBox, wheel } from "../js/rubber-run.js";
import { rubber as lab } from "../labs/rubber.js";
import { defaults, settle } from "../labs/kit/define.js";
import { randomFrom as rng } from "../labs/kit/run.js";

const near = (a,b,tol=1e-9,what="") => assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${what} ${a} is not ${b}`);
const base = defaults(lab);
const run = (settings,seed=1) => rubberRun({ ...base, auto:"off", ...settings },{ random:rng(seed) });
const kinds = [[25,false],[25,true],[12,false],[100,true]].map(([links,expands])=>r.band({ links, expands }));

test("the inverse Langevin function undoes the Langevin function", () => {
  for (const x of [0,1e-6,.003,.1,.3,.5,.8,.95,.999]) near(r.langevin(r.inverseLangevin(x)),x,1e-13);
  for (const x of [-.1,1,2,NaN]) assert.throws(()=>r.inverseLangevin(x),RangeError);
  near(r.inverseLangevin(.01),.03,2e-4); // 3x for a short pull
});

test("the pull is the slope of one free energy, and so is the entropy", () => {
  for (const b of kinds) for (const T of [270,300,350]) for (const l of [1.1,2,4]) {
    const free = (l,T) => r.energy(b,l,T)-T*r.entropy(b,l,T), d = 1e-5;
    near((free(l+d,T)-free(l-d,T))/(2*d)/b.length,r.pull(b,l,T),1e-6,"pull");
    near(-(free(l,T+.01)-free(l,T-.01))/.02,r.entropy(b,l,T),1e-6,"entropy");
  }
});

test("an ideal band keeps its energy at any length, and its pull grows as T", () => {
  for (const b of kinds.filter(b=>!b.a)) for (const l of [1.5,3,5]) {
    near(r.energy(b,l,320),r.energy(b,1,320),1e-14);
    near(r.pull(b,l,390)/r.pull(b,l,300),1.3,1e-12);
  }
});

test("a quick stretch keeps the entropy and warms, and the way back undoes it", () => {
  for (const b of kinds) {
    const T = r.isentrope(b,1.5,300,5);
    assert.ok(T>300);
    near(r.entropy(b,5,T),r.entropy(b,1.5,300),1e-10);
    near(r.isentrope(b,5,T,1.5),300,1e-11);
  }
});

test("few links in use are the Gaussian network, and a chain never passes its full length", () => {
  const b = r.band({ links:1e5 });
  for (const l of [1.2,2,5]) near(r.pull(b,l,300),b.nk*300*r.springSlope(l)/b.length,2e-3);
  const short = r.band({ links:25 });
  near(r.pull(short,1.001,300)*short.length/(short.nk*300*r.springSlope(1.001)),r.inverseLangevin(.2)/.6,1e-3);
  assert.ok(r.pull(short,r.reach(25,.99),300)>20*r.pull(short,4,300));
  near(r.share(r.reach(25,.92),25),.92,1e-12);
});

test("with ordinary expansion a band that is barely pulled slackens when it is heated", () => {
  const b = r.band({ links:25, expands:true }), turn = r.inversion(b);
  assert.ok(turn>1.05 && turn<1.1,"at "+turn);
  assert.ok(r.pull(b,1.03,310)<r.pull(b,1.03,300));
  assert.ok(r.pull(b,1.2,310)>r.pull(b,1.2,300));
  assert.ok(r.isentrope(b,1,300,1.03)<300); // and it cools a little when it is pulled
  near(r.pull(b,r.balance(b,3,320),320),3,1e-9);
});

test("the chain keeps its links and its ends, and points where the theory says", () => {
  const share = .5, n = 40, chain = new Chain(n,share,{ random:rng(5) }), sum = new Float64Array(bins);
  for (let i=0;i<4000;i++) {
    chain.wander(.05,300);
    for (let k=2;k<3*n;k+=3) sum[Math.min(bins-1,Math.floor((chain.u[k]+1)/2*bins))]++;
  }
  const end = chain.joints().at(-1);
  near(end[0],0,1e-7); near(end[1],0,1e-7); near(end[2],share*n,1e-7);
  for (let i=0;i<n;i++) near(Math.hypot(chain.u[3*i],chain.u[3*i+1],chain.u[3*i+2]),1,1e-12);
  let apart = 0;
  sum.forEach((v,b)=>{ apart += Math.abs(v/(4000*n)-2/bins*pointing(-1+(b+.5)*2/bins,share)); });
  assert.ok(apart<.05,"histogram off by "+apart);
});

test("work and heat account for the energy, and the entropy of all never falls", () => {
  for (const settings of [{ stretch:5 }, { stretch:5, expands:"on", air:"water", room:340 }, { hold:"weight", load:900, room:360 }, { stretch:3, air:"none" },
    { scene:"fridge" }, { scene:"fridge", rpm:-4, expands:"on" }, { scene:"fridge", rpm:6, lag:40, air:"water", room:330 }]) {
    const sim = run({ stretch:1, ...settings });
    sim.advance(.5);
    if (!settings.scene) sim.set({ ...base, auto:"off", ...settings, stretch:settings.hold ? 1 : 1.2 },["stretch"]);
    let last = -1e-12;
    for (let t=0;t<30;t++) {
      sim.advance(1);
      const f = sim.frame(), c = f.count, made = c.dS+c.room;
      near(c.dU,c.W+c.Q,1e-9,JSON.stringify(settings));
      assert.ok(made>=last-1e-12,JSON.stringify(settings)+" lost entropy at "+t);
      last = made;
    }
  }
});

test("a quick pull warms the band, waiting lets it out, and letting go cools it", () => {
  const sim = run({ stretch:1 }), to = stretch => sim.set({ ...base, auto:"off", stretch },["stretch"]);
  sim.advance(.1); to(6); sim.advance(.5);
  const warm = sim.frame().T;
  assert.ok(warm>302.5 && warm<304.2,"warmed to "+warm);
  sim.advance(20);
  near(sim.frame().T,300,5e-4);
  to(1); sim.advance(.5);
  assert.ok(sim.frame().T<297.5);
});

test("heat lifts a weight", () => {
  const at = room => { const sim = run({ hold:"weight", load:600, room }); sim.advance(60); return sim.frame(); };
  const cool = at(290), hot = at(370);
  assert.ok(hot.l<cool.l-.05);
  for (const f of [cool,hot]) { near(f.F,f.load,1e-3); near(f.l,f.rest,1e-3); }
});

test("the wheel cools its box, backwards warms it, and no turn beats Carnot", () => {
  const box = settings => { const sim = run({ scene:"fridge", ...settings }); sim.advance(400); return sim.frame(); };
  const f = box({ rpm:2 });
  assert.ok(f.box<299.2 && f.box>297,"box at "+f.box);
  assert.ok(f.last.cold/f.last.W<f.last.box/(300-f.last.box));
  assert.ok(box({ rpm:-2 }).box>301);
  near(box({ rpm:0 }).box,300,1e-3);
  near(wheelStretch({ low:2, high:6 },Math.PI/2),6); near(wheelStretch({ low:2, high:6 },-Math.PI/2),2);
  // Turning onwards, the bands get shorter all through the box.
  for (let a=0;a<2*Math.PI;a+=.05) if (Math.abs(Math.cos(a))>.01) assert.equal(wheelStretch({ low:2, high:6 },a+1e-4)<wheelStretch({ low:2, high:6 },a),inBox(a));
  assert.equal(f.Ts.length,wheel.bands);
});

test("any settings run, can be changed on the way, and are kept in a link", () => {
  const random = rng(77), pick = list => list[Math.floor(random()*list.length)];
  const some = () => Object.fromEntries(Object.entries(lab.params).filter(([key])=>key!=="pulled").map(([key,p])=>[key,p.options ? pick(p.options)[0] : p.min+Math.round(random()*(p.max-p.min)/p.step)*p.step]));
  for (let i=0;i<40;i++) {
    const first = settle(lab,some());
    const sim = rubberRun(first,{ random:rng(i) });
    sim.advance(3);
    const then = settle(lab,{ ...some(), scene:first.scene });
    assert.ok(sim.set(then,Object.keys(then).filter(k=>then[k]!==first[k] && k!=="scene")));
    sim.advance(4);
    const f = sim.frame();
    for (const v of [f.l,f.T,f.F,f.S,f.share,f.count.dU,f.count.W,...f.joints.flat()]) assert.ok(Number.isFinite(v),JSON.stringify(then));
    near(f.count.dU,f.count.W+f.count.Q,1e-9,JSON.stringify(then));
    const kept = JSON.parse(JSON.stringify(sim.keep())), other = rubberRun(then,{ random:rng(1) });
    assert.ok(other.revive(kept));
    assert.equal(other.frame().l,f.l); assert.equal(other.frame().T,f.T);
    for (const plot of lab.plots) { const info = lab.info({ ...f, params:then },plot); assert.doesNotMatch(JSON.stringify(info),/NaN|undefined|Infinity/); }
    for (const key of lab.plots) assert.doesNotMatch(lab.pictures.stage({ ...f, params:then })+lab.pictures.chart({ ...f, params:then },key),/NaN|undefined|Infinity/);
  }
  const sim = run({});
  for (const wrong of [null,{},{ t:1 },{ t:0, s:{ n:0, l:50, T:300 }, sum:{} }]) assert.equal(sim.revive(wrong),false);
});
