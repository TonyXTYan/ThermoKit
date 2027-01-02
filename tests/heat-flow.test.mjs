import assert from "node:assert/strict";
import { test } from "node:test";
import { R } from "../js/thermo.js";
import { substances, energy, capacity, entropy, temperatureOf, debye, rms, down } from "../js/bodies.js";
import { heatFlow, conductance, settling, difference, common, making, thermometer, links, onward, tools, flips } from "../js/heat-flow.js";
import { atoms, wallAtoms } from "../js/atoms.js";
import { contact } from "../js/contact.js";
import { randomFrom } from "../labs/kit/run.js";

const near = (a, b, tolerance, words="") => assert.ok(Math.abs(a-b)<=tolerance,`${a} vs ${b} ${words}`);
const start = { ta:600, tb:300, na:1, nb:2, ma:"helium", mb:"argon", dim:"3", how:"law", joined:"on", link:"copper", probe:"off", show:"shown" };
const sim = (more={}, seed=42) => heatFlow({ ...start, ...more },{ random:randomFrom(seed) });
const keys = Object.keys(substances);

test("the energy, heat capacity and entropy of every body belong together", () => {
  for (const key of keys) for (const d of [2,3]) for (const T of [100,160,300,600,900,1000]) {
    const h = T*1e-4, C = (energy(key,T+h,d)-energy(key,T-h,d))/(2*h), S = (entropy(key,T+h,d)-entropy(key,T-h,d))/(2*h);
    near(C,capacity(key,T,d),2e-5*C,key); near(T*S,capacity(key,T,d),2e-5*C,key);
    near(temperatureOf(key,energy(key,T,d),d,T>400 ? 150 : 900),T,1e-8*T,key);
  }
});

test("the bodies have the heat capacities of their models and tables", () => {
  for (const T of [100,900]) for (const d of [2,3]) for (const key of ["helium","argon"]) near(capacity(key,T,d),d*R/2,1e-12);
  // Nitrogen at constant volume: 20.8 J/(mol K) at 300 K, and 32.7 − R = 24.4 at 1000 K.
  near(capacity("nitrogen",300,3),20.8,.1);
  near(capacity("nitrogen",1000,3),24.4,.15);
  // Debye's function D₃(1) in tables is 0.674416. Hot solids reach Dulong and Petit's 3R.
  near(debye(3,1),.674416,1e-6);
  near(capacity("copper",298.15,3),23.4,.1);
  near(capacity("copper",50000,3),3*R,1e-3);
  near(rms("helium",400,3),1579,1); near(rms("argon",400,2),408,1);
});

test("the difference falls as the exact exponential, for every link and split of the time", () => {
  for (const link of Object.keys(links)) for (const dim of ["2","3"]) {
    const s = sim({ link, dim }), C = +dim/2*R, G = conductance(link), t = 20;
    for (const by of [.03,.47,1.2,6.3,12]) s.advance(by);
    const f = s.frame(), long = t*links[link].lapse;
    near(f.real,long,1e-9*long);
    near(f.a.T-f.b.T,difference(G,C,2*C,300,long),2e-7*300,link);
    near(f.q,contact({ dim:+dim },1).q*(1-Math.exp(-long/settling(G,C,2*C))),1e-3);
  }
});

test("no energy is lost and entropy is only made, with all three bodies in contact", () => {
  for (const ma of keys) for (const mb of ["argon","copper"]) for (const probe of ["a","b"]) for (const [ta,tb] of [[600,300],[250,800],[400,400]]) {
    const s = sim({ ma, mb, probe, ta, tb }), before = s.frame(), total = f => f.a.U+f.b.U+thermometer.C*f.probe.T;
    let made = 0;
    for (let k=0;k<8;k++) { s.advance(1.5); const f = s.frame(); assert.ok(f.made>=made-1e-12); made = f.made; }
    const f = s.frame(), Q = thermometer.C*(f.probe.T-thermometer.start);
    near(total(f),total(before),1e-7*total(f));
    near(f.taken,Q,1e-6);
    near(f.made,f.a.dS+f.b.dS+thermometer.C*Math.log(f.probe.T/thermometer.start),3e-4,`${ma} ${mb}`);
    assert.ok(Math.sign(f.a.T-f.b.T)===Math.sign(ta-tb) || Math.abs(f.a.T-f.b.T)<15);
  }
});

test("the bodies end at the temperature that conserves energy", () => {
  for (const more of [{},{ ma:"copper" },{ mb:"nitrogen",probe:"a" },{ ma:"nitrogen",mb:"copper",probe:"b",ta:200,tb:900 }]) {
    const s = sim(more), { eq } = s.frame();
    s.advance(400);
    const f = s.frame();
    near(f.a.T,eq,1e-3); near(f.b.T,eq,1e-3);
    if (f.probe.at!=="off") near(f.probe.T,eq,1e-3);
  }
  near(common([{ key:"helium",n:1,U:energy("helium",600,3) },{ key:"argon",n:2,U:2*energy("argon",300,3) }],3),400,1e-9);
  near(making(.5,400,400),0,0);
  assert.ok(making(.5,300,600)>0);
});

test("nothing flows between bodies at one temperature, whatever their energies", () => {
  for (const ma of keys) for (const mb of keys) {
    const s = sim({ ma, mb, ta:450, tb:450, na:.5, nb:4 });
    s.advance(20);
    const f = s.frame();
    near(f.q,0,1e-6); near(f.a.T,450,1e-6); assert.ok(f.still && (f.b.U>f.a.U || mb==="magnets"));
  }
});

test("a thermometer changes what it measures by its own heat, and reads the same in equal bodies", () => {
  const s = sim({ joined:"off", probe:"a", ta:600, tb:600 });
  assert.equal(s.frame().a.seen,null);
  s.advance(12);
  const f = s.frame(), C = 1.5*R, meet = (C*600+thermometer.C*300)/(C+thermometer.C);
  near(f.a.T,meet,3e-3); near(f.probe.T,meet,3e-3); near(f.b.T,600,1e-9);
  assert.ok(Math.abs(f.a.seen-f.probe.T)<1);
  assert.ok(s.set({ ...start, joined:"off", probe:"b" },["probe"]));
  s.advance(12);
  assert.ok(Math.abs(s.frame().b.seen-600)<2);
});

test("a torch and dry ice pull a body to their own temperature and never past it", () => {
  for (const [tool,{ T:Tt, G }] of Object.entries(tools)) for (const na of [.5,3]) {
    // One monatomic gas alone: the difference falls by e in n d R / 2G, until the flame is held back.
    const s = sim({ na, joined:"off" }), C = na*1.5*R;
    for (let k=0;k<50;k++) s.touch({ tool, side:0, dt:.02 });
    const f = s.frame(), T = Tt+(600-Tt)*Math.exp(-G/C);
    near(f.a.T,Math.min(1000,T),1e-6); near(f.a.hand,C*(f.a.T-600),1e-6); near(f.a.U-C*600,f.a.hand,1e-6);
    near(f.gone,tool==="ice" ? -f.a.hand/572.6 : 0,1e-9);
  }
  for (const ma of keys) {
    const s = sim({ ma, joined:"off" }), cold = sim({ ma, ta:150, joined:"off" });
    for (let k=0;k<4000;k++) { s.touch({ tool:"ice", side:0, dt:.1 }); cold.touch({ tool:"ice", side:0, dt:.1 }); assert.ok(s.frame().a.T>=194.7-1e-9 && cold.frame().a.T<=194.7+1e-9,ma); }
    near(s.frame().a.T,194.7,.01,ma); near(cold.frame().a.T,194.7,.01,ma);
    for (let k=0;k<4000;k++) s.touch({ tool:"torch", side:0, dt:.1 });
    near(s.frame().a.T,ma==="magnets" ? 2200 : 1000,ma==="magnets" ? .5 : 1e-6,ma);
    assert.ok(!s.touch({ tool:"torch", side:2, dt:.1 }));
  }
});

test("atoms under a tool take its temperature, and the others do not", () => {
  for (const dim of ["2","3"]) {
    const s = sim({ how:"atoms", dim, joined:"off", na:4, nb:4 }), who = Array.from({ length:120 },(_,i) => i), was = s.frame().b.T;
    let sum = 0;
    for (let k=0;k<400;k++) { s.touch({ tool:"ice", who, dt:.1 }); if (k>=50) sum += s.frame().a.T/350; }
    // The mean of 350 samples of 120 atoms, each of them new about once in 8 samples.
    near(sum,194.7,8); near(s.frame().b.T,was,1e-9);
    for (let k=0;k<400;k++) s.touch({ tool:"torch", who, dt:.1 });
    assert.ok(s.frame().a.T>=1000 && s.frame().a.T<1350,String(s.frame().a.T));
    assert.ok(!s.touch({ tool:"torch", who:[], dt:.1 }));
  }
});

test("a kept run opens where it was, also with magnets and after a tool", () => {
  for (const more of [{ how:"law" },{ how:"atoms" },{ mb:"magnets" }]) {
    const s = sim(more);
    s.advance(4.3);
    assert.ok(s.touch(more.how==="atoms" ? { tool:"ice", who:[3,4,50], dt:2 } : { tool:"ice", side:0, dt:.3 }));
    if (more.mb) assert.ok(s.touch({ pulse:1 }));
    s.advance(.25);
    const text = JSON.stringify(s.keep()), other = sim(more,7);
    assert.ok(text.length<32768 && other.revive(JSON.parse(text)));
    near(other.t,s.t,1e-9); near(other.frame().b.T,s.frame().b.T,1e-3); near(other.frame().gone,s.frame().gone,1e-12);
    for (const bad of [null,{},{ t:1 },{ t:-1,s:{} },{ t:1,s:{ U:[1,"2"] } },{ ...JSON.parse(text), t:1e12 }]) assert.ok(!other.revive(bad));
  }
});

test("magnets follow the count of their arrangements, above and below half", () => {
  // N magnets of which k point the wrong way: N!/(k!(N − k)!) arrangements, energy k gap.
  const gap = substances.magnets.gap, N = 200000, lnf = n => n<2 ? 0 : n*Math.log(n)-n+.5*Math.log(2*Math.PI*n)+1/(12*n);
  const ways = k => lnf(N)-lnf(k)-lnf(N-k);
  for (const k of [2000,30000,99000,150000,196000]) {
    const T = temperatureOf("magnets",R*gap*k/N), slope = (ways(k+1)-ways(k-1))/2;
    near(gap/T,slope,1/k+1/(N-k)); near(entropy("magnets",T)/R,ways(k)/N,1e-4); near(energy("magnets",T)/R,gap*k/N,1e-9);
    assert.equal(T<0,k>N/2);
  }
  near(temperatureOf("magnets",energy("magnets",-300)),-300,1e-9);
  near(entropy("magnets",Infinity),R*Math.log(2),1e-12); near(capacity("magnets",Infinity),0,1e-12);
});

test("magnets that were turned over are hotter than anything, and entropy still grows", () => {
  for (const ma of keys.filter(k => k!=="magnets")) for (const link of ["copper","glass"]) {
    const s = sim({ ma, mb:"magnets", ta:900, tb:300, nb:1, link, joined:"off" });
    const before = s.frame();
    assert.ok(!s.touch({ pulse:0 }) && s.touch({ pulse:1 }));
    const f = s.frame();
    near(f.b.T,-300,1e-9); near(entropy("magnets",f.b.T),entropy("magnets",300),1e-9); near(f.pulsed,f.b.U-before.b.U,1e-9);
    s.set({ ...start, ma, mb:"magnets", ta:900, tb:300, nb:1, link },["joined"]);
    let last = s.frame(), total = last.a.U+last.b.U;
    for (let k=0;k<400;k++) {
      s.advance(.5);
      const g = s.frame();
      near(g.a.U+g.b.U,total,1e-8*total); assert.ok(g.a.U>=last.a.U-1e-9 && g.made>=last.made-1e-12);
      // The entropy of each body, counted from the turned magnets, which have that of 300 K.
      if (ma==="helium") near(g.made,(entropy(ma,g.a.T)-entropy(ma,900))+(entropy("magnets",g.b.T)-entropy("magnets",300)),2e-3);
      last = g;
    }
    near(last.a.T,last.eq,.5,ma); near(last.b.T,last.eq,.5,ma); assert.ok(last.eq>900);
  }
  // Magnets on both sides can meet below zero.
  const list = [1,2].map(n => ({ key:"magnets", n, U:n*energy("magnets",-400) }));
  near(common(list,3),-400,1e-3);
});

test("spins that flip one by one are down as often as the temperature says", () => {
  for (const T of [150,300,900,-300]) {
    const s = sim({ ma:"magnets", mb:"argon", ta:Math.abs(T), na:4, joined:"off" }), p = down("magnets",T), N = 120, grid = .1;
    if (T<0) s.touch({ pulse:0 });
    s.advance(1);
    let sum = 0, up = 0, fell = 0, last = s.frame().a.spins.down;
    const ticks = 6000;
    for (let k=0;k<ticks;k++) {
      s.advance(grid);
      const now = s.frame().a.spins.down;
      for (let i=0;i<N;i++) { sum += now[i]; if (now[i]>last[i]) fell++; if (now[i]<last[i]) up++; }
      last = now;
    }
    // Each remembers for about 1/flips seconds, so this many are independent.
    const free = N*ticks*grid*flips/2;
    near(sum/N/ticks,p,5*Math.sqrt(p*(1-p)/free),`${T} K`);
    // As many go down as come up, and how many is the pace times both chances.
    const expect = N*ticks*-Math.expm1(-flips*grid)*p*(1-p);
    assert.ok(Math.abs(up-fell)<=N); near(up,expect,6*Math.sqrt(expect)+N,`${T} K`);
    near(s.frame().a.T,T,1e-9);
  }
});

test("spins do the same however time is cut, and a pulse flips every one", () => {
  const run = (...cuts) => { const s = sim({ mb:"magnets", tb:600 }); s.advance(.35); s.touch({ pulse:1 }); for (const by of cuts) s.advance(by); return s; };
  const one = run(2), other = run(.01,.3,.05,.64,1);
  assert.deepEqual(one.frame().b.spins,other.frame().b.spins);
  const before = one.frame().b.spins.down;
  one.touch({ pulse:1 });
  assert.ok(one.frame().b.spins.down.every((v,i) => v===1-before[i]));
  // A kept run opens with the same spins.
  const again = sim({ mb:"magnets", tb:600 },9);
  assert.ok(again.revive(JSON.parse(JSON.stringify(one.keep()))));
  assert.deepEqual(again.frame().b.spins.down,one.frame().b.spins.down);
});

test("the clock starts with the first thing that one does", () => {
  for (const how of ["law","atoms"]) {
    const s = sim({ how, joined:"off" });
    s.advance(7);
    s.set({ ...start, how },["joined"]);
    assert.equal(s.t,0); assert.equal(s.frame().trace.length,1); assert.equal(s.frame().real,0);
    s.advance(1);
    s.set({ ...start, how, joined:"off" },["joined"]);
    near(s.t,1,1e-9);
  }
});

test("hidden temperatures come from the seed, and are sometimes equal", () => {
  const at = seed => { const { a, b } = sim({ show:"hidden", joined:"off" },seed).frame(); return [a.T,b.T]; };
  const all = Array.from({ length:200 },(_,i) => at(i));
  assert.deepEqual(at(5),at(5));
  const same = all.filter(([a,b]) => Math.abs(a-b)<1e-6).length;
  assert.ok(same>45 && same<95,String(same));
  assert.ok(all.flat().every(T => T>=200-1e-6 && T<=850+1e-6));
});

test("the dashed curves are the way that the bodies then go", () => {
  for (const more of [{},{ probe:"b" },{ mb:"copper",link:"steel" }]) {
    const s = sim(more);
    s.advance(3);
    const f = s.frame(), rows = onward(f,f.real+20*f.lapse), last = rows.at(-1);
    s.advance((last[0]-f.real)/f.lapse);
    const g = s.frame();
    near(g.a.T,last[1],.02); near(g.b.T,last[2],.02); near(g.probe.T,last[3],.05);
  }
});

for (const dims of [2,3]) test(`${dims}D atoms keep their energy and pass heat from hot to cold through the wall`, () => {
  const box = atoms([{ mass:1, count:30, T:600 },{ mass:39.948/4.002602, count:60, T:300 }],dims,randomFrom(3));
  near(box.temperature(0),600,1e-9); near(box.temperature(1),300,1e-9);
  const before = box.energy, [hot,cold] = [0,1].map(i => box.temperature(i));
  box.run(Math.round(4/box.step));
  near(box.energy,before,.01*before);
  near(box.temperature(0),hot,.06*hot); near(box.temperature(1),cold,.06*cold); // the wall is held still
  box.join(true);
  const e = box.energy;
  let a = 0, b = 0;
  box.run(Math.round(40/box.step));
  for (let k=1;k<=400;k++) { box.run(Math.round((40+k/10)/box.step)); a += box.temperature(0)/400; b += box.temperature(1)/400; }
  near(box.energy,e,.01*e);
  assert.ok(a<520 && b>320 && Math.abs(a-b)<110,`${a} ${b}`);
  assert.equal(box.places().length,dims*(90+wallAtoms(dims)));
  for (const side of [0,1]) for (let i=0;i<box.count[side];i++) { const x = box.places()[dims*(side ? 30+i : i)]; assert.ok(side ? x>.9 && x<2.05 : x>-.05 && x<1.1); }
});

test("the energies of the moving atoms, their changes and the heat out of A add up", () => {
  const s = sim({ how:"atoms", joined:"off" }), before = s.frame();
  s.touch({ tool:"torch", who:[...Array(20).keys()], dt:.5 });
  s.set({ ...start, how:"atoms", joined:"on" },["joined"]);
  for (let k=0;k<20;k++) {
    s.advance(.35);
    const f = s.frame();
    for (const side of ["a","b"]) near(f[side].U-before[side].U,f[side].gained,1e-6);
    near(f.q,f.a.hand-f.a.gained,1e-6);
  }
});

test("amounts between whole atoms leave no energy in a wall that is held", () => {
  for (const [na,nb] of [[.55,2],[1.01,.777],[3.987,2.02]]) for (const dim of ["2","3"]) {
    const f = sim({ how:"atoms", joined:"off", na, nb, dim }).frame();
    near(f.total,f.a.U+f.b.U,1e-9*f.total);
    near(f.a.n,na,1/60); near(f.b.n,nb,1/60);
  }
});
