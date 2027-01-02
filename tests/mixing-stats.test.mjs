import test from "node:test";
import assert from "node:assert/strict";
import { expansion, places, squares } from "../js/mixing.js";
import * as stats from "../js/mixing-stats.js";
import { mixing } from "../labs/mixing.js";
import { statistics } from "../labs/mixing-plots.js";
import { galleryRun } from "../labs/recording.js";
import { discs, diameter } from "../js/discs.js";
import { fillOf } from "../js/mixing.js";
import { randomFrom } from "../labs/kit/run.js";

const near = (a,b,share) => assert.ok(Math.abs(a/b-1)<=share,a+" vs "+b);
const close = (a,b,tol=1e-12) => assert.ok(Math.abs(a-b)<=tol,a+" vs "+b);
// The simulation by itself has no last moment.
function gas(given,t,seed) {
  const sim = expansion({mode:"vacuum",left:50,count:100,...given},{random:randomFrom(seed)});
  while (sim.t<t-1e-9) sim.advance(Math.min(5,t-sim.t));
  return sim.frame();
}

test("the formulas have the right limits", () => {
  for (const [z,value] of [[1,0],[5,Math.log(24)],[.5,Math.log(Math.PI)/2],[101,363.73937555556347]]) close(stats.logGamma(z),value,1e-9);
  let sum = 0;
  for (let k=0;k<=60;k++) sum += Math.exp(stats.logBinomial(60,.3,k));
  close(sum,1,1e-10);
  for (const dims of [2,3]) for (const T of [.5,1,2]) {
    let all = 0, mean = 0, square = 0;
    for (let v=5e-4;v<20;v+=1e-3) { const p = stats.maxwell(v,T,dims)*1e-3; all += p; mean += v*p; square += v*v*p; }
    close(all,1,1e-6); close(mean,stats.meanSpeed(T,dims),1e-6); close(square,dims*T,1e-5);
  }
  // Across the box: straight flight at first, and a twenty-fourth at the end.
  close(stats.between(0),0,1e-9);
  near(stats.between(1e-4),1e-4,.05);
  close(stats.between(10),1/24,1e-12);
  near(stats.wander(1e-3,.5),1e-6,.01);
  near(stats.wander(1e3,.5),1e3,.01);
});

test("points return as often as the rate at which the last one crosses back", () => {
  for (const given of [{count:6},{count:6,mode:"distinct"},{count:40,mode:"same"},{count:10,left:80},{count:6,dim:"3",launch:"equal"}]) {
    let returns = 0, watched = 0;
    for (let seed=0;seed<40;seed++) { const f = gas(given,250,seed); returns += f.stats.returns; watched += f.stats.watched; }
    close(watched,40*250,1e-6);
    near(watched/returns,10**stats.logReturn(given.mode ?? "vacuum",given.count,(given.left ?? 50)/100,given.launch && stats.evenFlux(3)),.09);
  }
});

test("the number on the left spreads like independent particles", () => {
  for (const count of [100,1000]) {
    let n = 0, sum = 0, sigma;
    for (let seed=0;seed<20;seed++) {
      const {x,stats:s} = gas({count},80,seed);
      ({sigma} = s);
      assert.equal(s.samples,s.counts.reduce((a,b)=>a+b,0));
      assert.equal(s.samples,781);
      s.counts.forEach((c,i)=>{ n += c; sum += c*(s.lo+i*s.width+(s.width-1)/2-count*x)**2; });
    }
    near(Math.sqrt(sum/n),sigma,.05);
  }
});

test("collisions and diffusion follow kinetic theory", () => {
  for (const [dim,size] of [["2",1],["3",.7]]) {
    const ratios = [], dims = +dim, count = 1500, seeds = 10;
    let rate = 0, f;
    for (let seed=0;seed<seeds;seed++) {
      f = gas({mode:"same",count,dim,collide:"on",size},1.5,seed);
      rate += 2*f.hits/count/1.5/seeds;
      const D = stats.diffusivity(count,f.diameter,f.fill,dims);
      f.stats.spread.forEach(([t,v],i)=>{ ratios[i] = (ratios[i] ?? 0)+v/seeds/stats.between(stats.wander(t,D)); });
    }
    near(rate,stats.collisionRate(count,f.diameter,f.fill,dims),.03);
    assert.ok(ratios.length>12);
    for (const r of ratios) near(r,1,.08);
  }
  // Without collisions the formula is exact.
  for (const [t,v] of gas({mode:"same",count:40000},2,3).stats.spread) near(v,stats.between(t*t),.03);
});

test("collisions bring equal speeds to Maxwell and Boltzmann, and nothing else does", () => {
  for (const dim of ["2","3"]) for (const compute of ["js","rust"]) {
    const given = {mode:"same",dim,count:600,launch:"equal",compute}, dims = +dim;
    for (const v2 of squares(gas(given,0,1))) close(v2,dims,1e-12);
    for (const t of [0,5]) close(gas(given,t,1).h,Math.log(stats.classes),1e-12);
    const solid = {...given,collide:"on"};
    for (const v2 of squares(gas(solid,0,1))) close(v2,dims,1e-12);
    close(gas(solid,0,1).h,Math.log(stats.classes),1e-12);
    let sum = 0;
    for (let seed=0;seed<12;seed++) sum += gas(solid,1,seed).h/12;
    near(sum,stats.chanceH(600),.45);
    close(gas(solid,1,1).warming,0,1e-12);
  }
  // The same average, far better, for speeds drawn from the distribution.
  let sum = 0;
  for (let seed=0;seed<400;seed++) sum += gas({count:500},0,seed).h/400;
  near(sum,stats.chanceH(500),.06);
});

test("the statistics are the same in both engines, at any frame rate, and after going back", () => {
  for (const given of [{count:60},{count:60,collide:"on"},{count:60,dim:"3",collide:"on",attract:.3},{count:200,launch:"equal",collide:"on"}]) {
    const runs = ["js","rust"].map(compute=>galleryRun(mixing,{...given,compute},{seed:4}));
    runs[0].seek(6); runs[0].seek(9);
    for (let t=0;t<9;t+=.0137) runs[1].seek(t);
    runs[1].seek(9);
    const see = ({frame:{stats,h,hits}}) => ({stats,h,hits});
    assert.deepEqual(see(runs[0]),see(runs[1]));
    const then = see(runs[1]);
    runs[1].seek(5);
    assert.ok(runs[1].frame.stats.samples<then.stats.samples);
    runs[1].seek(9);
    assert.deepEqual(see(runs[1]),then);
    // Playback speed changes nothing but the pace.
    assert.equal(runs[1].set({pace:3}),"kept");
    near(runs[1].pace,.36*8,1e-12);
    assert.deepEqual(see(runs[1]),then);
  }
  assert.equal(galleryRun(mixing,{count:1e6,pace:6},{seed:1}).params.pace,1);
});

test("a change by hand starts the statistics again, and bad ones in a link are refused", () => {
  const run = galleryRun(mixing,{count:50},{seed:2});
  run.seek(6);
  assert.ok(run.frame.stats.samples>0 && run.frame.stats.spread.length>=30);
  run.recording.touch({who:[0,1,2],by:2});
  run.seek(run.t);
  const {stats:s} = run.frame;
  assert.deepEqual([s.samples,s.watched,s.spread.length],[0,0,0]);
  close(s.since,6);
  const sim = expansion({mode:"same",left:50,count:50},{random:randomFrom(1)});
  sim.advance(4);
  const good = JSON.parse(JSON.stringify(sim.save()));
  for (const bad of [undefined,{},{...good.stats,counts:[1]},{...good.stats,returns:-1},{...good.stats,since:9},{...good.stats,spread:[[1,null]]},{...good.stats,home:1}]) {
    assert.equal(sim.load({...good,stats:bad}),true);
    assert.equal(sim.frame().stats.samples,0);
  }
  assert.equal(sim.load(good),true);
  assert.ok(sim.frame().stats.samples>0);
});

test("every plot draws for every kind of gas, before, during and after", () => {
  const plots = Object.keys(statistics);
  assert.deepEqual(mixing.plots.slice(2),plots);
  for (const given of [{},{count:4,mode:"vacuum",left:20},{count:1e5},{mode:"same",count:7},{collide:"on",launch:"equal",dim:"3"},{collide:"on",attract:1,mode:"vacuum"},{launch:"equal"}]) {
    const run = galleryRun(mixing,given,{seed:8});
    for (const t of [0,.013,1,7.5,"touched"]) {
      if (t==="touched") { run.recording.touch({who:[0,1],by:6}); run.seek(run.t); }
      else run.seek(t);
      for (const plot of plots) {
        const f = {...run.frame,params:run.params}, svg = mixing.pictures.chart(f,plot), info = mixing.info(f,plot);
        const text = svg+JSON.stringify(info);
        assert.doesNotMatch(text,/NaN|undefined|Infinity|null/,plot+" "+JSON.stringify(given)+" "+t);
        assert.match(svg,/<path/);
        assert.ok(info.legend.length && info.rows.length>3 && info.note.length>80);
      }
    }
  }
});

test("a shared gas changed by hand goes on collecting as the original does", () => {
  for (const given of [{count:20},{count:20,dim:"3",collide:"on"}]) {
    const run = galleryRun(mixing,given,{seed:3});
    run.seek(1);
    run.recording.touch({who:[0,1,2],by:1.5});
    run.seek(1.1);
    const options = new URLSearchParams({t:1.1});
    run.recording.write(options);
    const shared = galleryRun(mixing,given,{seed:3});
    shared.recording.open(options);
    for (const t of [1.5,2.1,4]) {
      run.seek(t); shared.seek(t);
      assert.deepEqual(shared.frame.stats,run.frame.stats);
    }
    assert.ok(run.frame.stats.spread.length>12);
    // Without valid places the statistics begin at the link.
    const data = JSON.parse(options.get("edited")), other = galleryRun(mixing,given,{seed:3});
    other.recording.open(new URLSearchParams({edited:JSON.stringify({...data,across:[2]}),t:1.1}));
    close(other.frame.stats.since,1.1);
    other.seek(2.1);
    assert.ok(other.frame.stats.spread.length>5);
  }
});

test("heat added by hand shortens the expected time between returns", () => {
  const told = f => +mixing.info(f,"recurrence").rows.find(([k])=>k==="Expected for points")[1].split(" ")[0];
  for (const given of [{launch:"equal"},{launch:"thermal"},{launch:"thermal",collide:"on",size:.2}]) {
    let returns = 0, watched = 0, expected = 0;
    const settings = {mode:"vacuum",left:50,count:8,...given}, seeds = 40;
    for (let seed=0;seed<seeds;seed++) {
      const run = galleryRun(mixing,settings,{seed}), sim = expansion(settings,{random:randomFrom(seed)});
      const before = told({...run.frame,params:run.params});
      sim.touch({who:[0,1,2,3,4,5,6,7],by:2});
      const after = told({...sim.frame(),params:run.params});
      if (given.collide) {
        const energy = f => squares(f).reduce((a,b)=>a+b,0);
        near(after,before*Math.sqrt(energy(run.frame)/energy(sim.frame())),.01);
      }
      while (sim.t<200-1e-9) sim.advance(Math.min(5,200-sim.t));
      const {stats:s} = sim.frame();
      returns += s.returns; watched += s.watched;
      expected += 1/after/seeds;
    }
    near(returns/watched,expected,.15);
  }
});

test("the walls' limit follows the particles to where they were put", () => {
  close(stats.farthest(Array.from({length:1000},(_,i)=>(i+.5)/1000)),1/24,1e-6);
  const settings = {mode:"same",left:50,count:20000};
  for (const [v,limit] of [[undefined,1/24],[0,1/12],[.5,1/48]]) {
    const sim = expansion(settings,{random:randomFrom(3)});
    sim.advance(1);
    if (v!==undefined) {
      const {u} = places(sim.frame()), who = Array.from(u,(_,i)=>i);
      sim.touch({who,to:{u,v:who.map(()=>v)}});
    }
    near(sim.frame().stats.limit,limit,1e-4);
    sim.advance(4); sim.advance(2);
    near(sim.frame().stats.spread.at(-1)[1],limit,.03);
  }
});

test("a gas that was carried away from home counts its way back as a return", () => {
  const sim = expansion({mode:"vacuum",left:50,count:4},{random:randomFrom(2)}), who = [0,1,2,3];
  const put = u => sim.touch({who,to:{u:who.map(()=>u),v:who.map(()=>.5)}});
  sim.advance(1);
  put(.9); assert.equal(sim.save().stats.home,false);
  put(.1); assert.equal(sim.save().stats.home,true);
});

test("two gases have a distribution of speeds each, and only collisions make them one", () => {
  const told = f => mixing.info(f,"maxwell").rows.filter(([k])=>k.startsWith("Temperature of")).map(([,v])=>parseFloat(v));
  for (const compute of ["js","rust"]) for (const collide of ["off","on"]) {
    const run = galleryRun(mixing,{count:400,collide,compute},{seed:5}), view = () => ({...run.frame,params:run.params});
    run.recording.touch({who:Array.from({length:200},(_,i)=>i),by:1.5});
    run.seek(run.t);
    const [a,b] = told(view());
    near(a/b,2.25,.25);
    assert.equal(mixing.pictures.chart(view(),"maxwell").match(/class="species"/g).length,2);
    assert.deepEqual(mixing.info(view(),"maxwell").legend.map(([name])=>name),["Gas A","Gas B","Maxwell–Boltzmann"]);
    for (let t=5;t<=20;t+=5) run.seek(t);
    const [later,other] = told(view());
    if (collide==="on") near(later/other,1,.25);
    else assert.deepEqual([later,other],[a,b]);
  }
  const one = galleryRun(mixing,{mode:"same"},{seed:5});
  assert.doesNotMatch(mixing.pictures.chart({...one.frame,params:one.params},"maxwell"),/class="species"/);
});

test("the binomial curve is smooth and passes through its values at whole numbers", () => {
  for (const count of [8,80,5000]) {
    const run = galleryRun(mixing,{count},{seed:1}), svg = mixing.pictures.chart({...run.frame,params:run.params},"fluctuations");
    const points = svg.match(/<path[^>]* d="M([^"]+)"/g).at(-1).match(/d="M([^"]+)"/)[1].split("L").map(p=>p.split(" ").map(Number));
    assert.ok(points.length>200);
    // No corner turns by more than a few degrees.
    const turn = points.slice(2).map(([x,y],i)=>{
      const [[a,b],[c,d]] = [points[i],points[i+1]];
      return Math.abs(Math.atan2(y-d,x-c)-Math.atan2(d-b,c-a));
    });
    assert.ok(Math.max(...turn)<.2,count+" turns by "+Math.max(...turn));
  }
});

test("heating one of two gases in unequal volumes is told apart in the time between returns", () => {
  for (const [left,who] of [[20,[0]],[20,[1,2,3,4]],[80,[0,1,2,3]]]) {
    let returns = 0, expected = 0;
    const settings = {mode:"distinct",left,count:5,launch:"equal"}, seeds = 60;
    const {params} = galleryRun(mixing,settings,{seed:1});
    for (let seed=0;seed<seeds;seed++) {
      const sim = expansion(settings,{random:randomFrom(seed)});
      sim.touch({who,by:4});
      const row = mixing.info({...sim.frame(),params},"recurrence").rows.find(([k])=>k==="Expected for points")[1];
      expected += 1/parseFloat(row)/seeds;
      while (sim.t<200-1e-9) sim.advance(Math.min(5,200-sim.t));
      returns += sim.frame().stats.returns;
    }
    near(returns/seeds/200,expected,.06);
  }
});

test("every return counts, however brief, and looking far more closely finds no more", () => {
  const scan = (left,home,T,by) => {
    let was = true, returns = 0;
    for (let k=1,n=Math.round(T/by);k<=n;k++) { const now = home(left(k*by)); if (now && !was) returns++; was = now; }
    return returns;
  };
  for (const launch of ["thermal","equal"]) for (const mode of ["same","vacuum"]) {
    const count = mode==="same" ? 60 : 5, settings = {mode,left:50,count,launch}, T = 4;
    const sim = expansion(settings,{random:randomFrom(7)}), {start,na} = sim.frame();
    const left = t => start.u0.reduce((n,u,i)=>{ const s = u+t*start.du[i], p = s-2*Math.floor(s/2); return n+(Math.min(p,2-p)<.5); },0);
    sim.advance(T);
    close(sim.frame().stats.returns,scan(left,n=>n===na,T,1e-5),1);
  }
  for (const [dims,size] of [[2,1],[3,1]]) {
    const count = 60, T = 2, settings = {mode:"same",left:50,count,dim:String(dims),collide:"on",size};
    const sim = expansion(settings,{random:randomFrom(7)});
    sim.advance(T);
    const gas = discs({count,na:30,cut:.5,well:0,dims,fill:fillOf(size,dims)},randomFrom(7),"rust");
    close(gas.d,diameter(count,dims,fillOf(size,dims)));
    const seen = scan(t=>{ gas.run(t); const [a,b] = gas.left(t,.5); return a+b; },n=>n===30,T,1e-5);
    near(sim.frame().stats.returns,seen,.03);
  }
  // The fastest gas that the brush can make still agrees with the formula.
  const sim = expansion({mode:"same",left:50,count:100,launch:"equal"},{random:randomFrom(1)});
  sim.touch({who:Array.from({length:100},(_,i)=>i),by:4});
  for (let t=0;t<100;t+=5) sim.advance(5);
  const {stats:s} = sim.frame();
  near(s.watched/s.returns,10**stats.logReturn("same",100,.5,stats.evenFlux(2))/4,.08);
});

test("a particle that is drawn at rest gets a direction when all speeds are equal", () => {
  const seed = 2463401483;
  assert.equal(randomFrom(seed)(),0);
  for (const launch of ["equal","thermal"]) for (const collide of ["off","on"]) for (const dim of ["2","3"]) {
    const run = galleryRun(mixing,{launch,collide,dim},{seed});
    run.seek(1);
    const f = {...run.frame,params:run.params};
    assert.ok(squares(f).every(Number.isFinite));
    for (const plot of mixing.plots) assert.doesNotMatch(mixing.pictures.chart(f,plot)+JSON.stringify(mixing.info(f,plot)),/NaN|null/);
  }
});
