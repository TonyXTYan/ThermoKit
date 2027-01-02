import assert from "node:assert/strict";
import { test } from "node:test";
import { labs } from "../labs/models.js";
import { galleryRun } from "../labs/recording.js";
import { contactStage, bodyAt, probeHome } from "../labs/contact.js";
import { contactChart, shortfall } from "../labs/contact-plot.js";
import { heatHelp } from "../labs/contact-ui.js";
import { plotted } from "../labs/stat-axes.js";
import { cameraState } from "../labs/space.js";
import { onward } from "../js/heat-flow.js";
import { R } from "../js/thermo.js";

const demo = labs.find(d => d.name==="temperature"), near = (a, b, by) => assert.ok(Math.abs(a-b)<=by,`${a} vs ${b}`);
const at = (params, t=0) => { const run = galleryRun(demo,params,{ seed:42 }); run.advance(t); return run; };
const frame = (run, more={}) => ({ ...run.frame, params:run.params, ...more });
const words = svg => svg.replace(/<[^>]*>/g," ");

test("every setting draws every plot and reading", () => {
  const every = [{},{ joined:"on" },{ joined:"on",link:"glass" },{ ma:"copper",mb:"nitrogen",joined:"on",link:"steel" },{ how:"atoms",joined:"on" },{ how:"atoms" },{ show:"hidden" },{ show:"hidden",joined:"on",guess:"ab",probe:"b" },
    { ta:150,tb:900,na:4,nb:.5,joined:"on" },{ ma:"copper",mb:"copper",ta:150,tb:150 },
    { mb:"magnets",joined:"on" },{ ma:"magnets",mb:"magnets",ta:200,tb:900 },{ ma:"magnets",mb:"copper",show:"hidden" },{ pass:"ab",packet:"20",hits:"1000",ta:300,tb:450 },{ how:"atoms",joined:"on",one:"wall",hits:"10",pass:"ba" }];
  for (const more of every) for (const dim of ["2","3"]) for (const t of [0,.05,3]) {
    const run = at({ ...more, dim },t);
    for (const plot of demo.plots) {
      const f = frame(run,{ plot, camera:dim==="3" ? cameraState(40,-20,true) : undefined, held:t ? undefined : [100,100], tool:{ kind:t ? "torch" : "ice", x:120, y:150, on:t>1 } }), info = demo.info(f,plot);
      const all = demo.pictures.stage(f)+demo.pictures.chart(f,plot)+JSON.stringify(info);
      assert.doesNotMatch(all,/NaN|Infinity|undefined|\[object/,JSON.stringify(more)+plot);
      assert.equal(info.variables.length,5);
      assert.match(info.equation,/contact-tex/);
      assert.ok(plotted(() => contactChart(f,plot)) || more.show==="hidden" || ["copper","magnets"].includes(more.ma) && plot==="atoms" || plot==="one" && !f.small || plot==="one" && !f.joined || plot==="back" && !["argon",undefined].includes(more.mb),plot);
    }
    assert.match(demo.pictures.stage(frame(run)),/id="heat-description"/);
    run.close();
  }
});

test("hidden temperatures are told by nothing but the thermometer", () => {
  for (let seed=1;seed<12;seed++) {
    const run = galleryRun(demo,{ show:"hidden" },{ seed });
    run.advance(2);
    const show = () => { const f = frame(run); return [demo.pictures.stage(f),...demo.plots.map(plot => demo.pictures.chart(f,plot)+JSON.stringify(demo.info(f,plot)))].join(" "); };
    const { a, b } = run.frame, first = show();
    for (const { T, U } of [a,b]) for (const secret of [T===300 ? "-" : T.toFixed(1),(U/1000).toFixed(2)]) assert.ok(!words(first).includes(" "+secret+" "),secret);
    // The dots of two bodies with other temperatures move in the same way.
    const other = galleryRun(demo,{ show:"hidden" },{ seed:seed+50 });
    other.advance(2);
    assert.equal(demo.pictures.stage(frame(other)),demo.pictures.stage(frame(run)));
    assert.deepEqual(demo.moves(frame(run)).map(m => m[0]),["probe-a","probe-b"]);
    run.set(demo.act("probe-a")); run.advance(.5);
    assert.doesNotMatch(contactChart(frame(run),"time"),/stroke-dasharray="6 5"/,"the plot shows where the reading will end");
    run.advance(9);
    run.set(demo.act("probe-b")); run.advance(9);
    const moves = demo.moves(frame(run)).map(m => m[0]);
    assert.deepEqual(moves,["guess-ab","guess-none","guess-ba"]);
    // The thermometer took a little heat from two equal bodies, so a guess at that little flow is right as well.
    const now = frame(run), right = [a.T===b.T ? "none" : "",now.a.T>now.b.T+.5 ? "ab" : now.a.T<now.b.T-.5 ? "ba" : "none"];
    for (const guess of ["ab","none","ba"]) {
      run.set(demo.act("guess-"+guess));
      assert.equal(/^Right\./.test(demo.info(frame(run),"time").caption),right.includes(guess),guess);
    }
    run.set(demo.act("reveal"));
    assert.equal(run.params.ta,a.start); assert.equal(run.params.tb,b.start);
    assert.match(demo.pictures.stage(frame(run)),new RegExp(run.frame.a.T.toFixed(1)));
    run.close(); other.close();
  }
});

test("colours and names keep to their body when the materials and temperatures change", () => {
  for (const more of [{},{ ta:300,tb:750 },{ ma:"argon",mb:"helium" }]) {
    const svg = contactStage(frame(at(more)));
    assert.match(svg,/fill="var\(--accent\)"[^>]*>A · /); assert.match(svg,/fill="var\(--blue\)"[^>]*>B · /);
    assert.doesNotMatch(svg,/rgb\(/);
  }
});

test("no thermometer beside temperatures that are shown", () => {
  const drawn = run => { const f = frame(run); return demo.pictures.stage(f)+demo.plots.map(plot => demo.pictures.chart(f,plot)+JSON.stringify(demo.info(f,plot))).join(""); };
  const run = galleryRun(demo,{ joined:"on" },{ seed:3 });
  run.advance(1);
  assert.doesNotMatch(drawn(run),/class="probe"|hermometer/);
  assert.ok(!demo.params.probe.when(run.params));
  run.set({ show:"hidden" }); run.advance(.1);
  assert.match(drawn(run),/class="probe"/); assert.ok(demo.params.probe.when(run.params));
  run.set(demo.act("probe-a")); run.advance(5);
  run.set(demo.act("reveal")); run.advance(.1);
  assert.equal(run.params.probe,"off"); assert.doesNotMatch(demo.pictures.stage(frame(run)),/class="probe"/);
  assert.equal(demo.opening(new URLSearchParams("link=glass&probe=a")).has("probe"),false);
  assert.equal(demo.opening(new URLSearchParams("show=hidden&probe=a")).get("probe"),"a");
  run.close();
});

test("the thermometer goes where it is let go", () => {
  assert.equal(bodyAt(115,140),"a"); assert.equal(bodyAt(395,200),"b"); assert.equal(bodyAt(...probeHome),"off"); assert.equal(bodyAt(255,140),"off");
  assert.deepEqual(demo.grab[".probe"](115,140),{ probe:"a" });
  assert.equal(demo.grab[".link"]({ joined:"off" }).joined,"on");
});

test("the slopes and the top of the entropy curve are where the physics puts them", () => {
  for (const dim of ["2","3"]) for (const [ta,tb,na,nb] of [[600,300,1,2],[150,900,4,.5],[420,410,.5,.5]]) {
    const run = at({ dim,ta,tb,na,nb,joined:"on" },2), f = frame(run), C = +dim/2*R;
    const { rows } = plotted(() => contactChart(f,"slope")), ends = rows.slice(-2);
    for (const [i,T] of [f.a.T,f.b.T].entries()) { near(ends[i][2],C*T/1000,1e-9); near(ends[i][3],C*Math.log(T/300),1e-9); }
    const { best, T, of } = shortfall(f);
    near(best,nb/(na+nb),1e-9); near(T,(na*f.a.T+nb*f.b.T)/(na+nb),1e-6);
    near(of(best).s,0,1e-9);
    assert.ok(of(best+.02).s<0 && of(best-.02).s<0);
    // Entropy made so far is what the point has climbed.
    const climbed = of(f.b.U/(f.a.U+f.b.U)).s-of((f.b.U-f.b.gained)/(f.a.U+f.b.U)).s;
    near(climbed*(na+nb),f.made,1e-4);
  }
});

test("the drawn speed densities hold all particles and their root mean square", () => {
  for (const dim of ["2","3"]) {
    const { rows } = plotted(() => contactChart(frame(at({ dim,ta:150,tb:150,mb:"nitrogen" })),"atoms"));
    for (const [n,mass] of [[1,.004002602],[2,.0280134]]) {
      const curve = rows.filter(row => row[0]===n), dv = curve[1][1]-curve[0][1];
      let area = 0, square = 0;
      for (const [,v,p] of curve) { area += p*dv; square += v*v*p*dv; }
      near(area,1,.002); near(Math.sqrt(square),Math.sqrt(+dim*R*150/mass)/1000,.001);
    }
  }
  assert.match(contactChart(frame(at({ mb:"copper" })),"atoms"),/stay in place/);
});

test("old addresses open at the same temperatures", () => {
  const open = text => { const options = demo.opening(new URLSearchParams(text)), run = galleryRun(demo,{},{ seed:42 });
    for (const key of Object.keys(demo.params)) if (options.has(key)) { try { run.set({ [key]:options.get(key) }); } catch (e) { assert.ok(e instanceof RangeError); } }
    run.recording.open(options); run.seek(run.t); return run; };
  const half = open("dim=2&ta=300&tb=750&na=3&nb=1&t=0.5&plot=equilibrium");
  near(half.frame.a.T,356.25,1e-9); near(half.frame.b.T,581.25,1e-9); assert.equal(half.params.joined,"on");
  const next = onward(half.frame,1); near(next[0][1],356.25,1e-9); near(next[1][1],356.25,25);
  near(open("t=1").frame.a.T,400,1e-9);
  near(open("t=1").frame.made,2.119,1e-3);
  const first = open("ta=450&t=0");
  assert.equal(first.params.joined,"off"); near(first.frame.a.T,450,1e-9); assert.equal(first.params.probe,"off");
  for (const bad of ["t=junk","t=-4","t=99","t=.5&ta=junk&na=","t=.5&ta=1e9"]) assert.ok(Number.isFinite(open(bad).frame.a.T),bad);
  // A new address is left alone.
  const now = new URLSearchParams("t=12&joined=on"); assert.equal(demo.opening(now),now);
});

test("every setting in the panel says what it does", () => {
  for (const [key,spec] of Object.entries(demo.params)) {
    if (spec.when && !spec.when(at({}).params)) continue;
    for (const value of spec.options?.map(o => o[0]) ?? [spec.value]) assert.ok(heatHelp[key]?.(at({ [key]:value }).params).length>30,key);
  }
});

test("a guess is judged by the temperatures when the link goes in", () => {
  for (const how of ["law","atoms"]) for (let seed=1;seed<8;seed++) {
    const run = galleryRun(demo,{ show:"hidden", ma:"helium", mb:"helium", how },{ seed }), says = guess => {
      run.set(demo.act("guess-"+guess));
      const { caption } = demo.info(frame(run),"time");
      run.set(demo.act("apart"));
      return caption;
    };
    const who = [...Array(200).keys()].filter(i => i>=run.frame.count?.[0] && i<run.frame.count[0]+run.frame.count[1]);
    for (let k=0;k<1500;k++) run.recording.touch({ tool:"torch", dt:.1, ...(how==="atoms" ? { who } : { side:1 }) });
    run.seek(run.t);
    assert.ok(run.frame.b.T>run.frame.a.T+20);
    assert.match(says("ba"),/^Right. B was hotter/);
    assert.match(says("ab"),/^Not this time. B was hotter/);
    // What came after the link went in changes nothing.
    run.set(demo.act("guess-ba"));
    for (let k=0;k<1500;k++) run.recording.touch({ tool:"ice", dt:.1, ...(how==="atoms" ? { who } : { side:1 }) });
    run.seek(run.t);
    assert.match(demo.info(frame(run),"time").caption,/^Right. B was hotter/);
    run.close();
  }
  // Spins below zero kelvin are the hotter ones.
  const run = at({ ma:"helium", mb:"magnets" });
  run.recording.touch({ pulse:1 });
  run.seek(run.t);
  run.set({ ...demo.act("guess-ba") });
  assert.match(demo.info(frame(run),"time").caption,/^Right. B was hotter/);
  run.close();
});
