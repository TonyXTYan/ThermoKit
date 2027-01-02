import test from "node:test";
import assert from "node:assert/strict";
import { csvOf, tableOf, setupText, setupLink, fileName } from "../labs/keep.js";
import { liveTable } from "../labs/live-plots.js";
import { labs } from "../labs/models.js";
import { galleryRun } from "../labs/recording.js";
import { RunningMap } from "../js/live-engine.js";

const names = labs.map(d => d.name);

test("every lab has a table to save", () => {
  for (const demo of labs) {
    const run = galleryRun(demo,{},{seed:42}), { columns, rows } = tableOf(demo,run.frame,run.end);
    assert.ok(columns.length>1 && rows.length>0,demo.name);
    assert.ok(rows.every(row => row.length===columns.length),demo.name);
    assert.ok(rows.some(row => row.slice(1).some(Number.isFinite)),demo.name);
    const text = csvOf({columns,rows});
    assert.equal(text.trimEnd().split("\n").length,rows.length+1);
    assert.doesNotMatch(text,/NaN|undefined|object/,demo.name);
    run.close?.();
  }
});

test("a lab of chances saves the curves of the plot that shows", () => {
  for (const demo of labs.filter(d => d.stats)) for (const plot of demo.plots) {
    const run = galleryRun(demo,{},{seed:42});
    run.advance(2);
    const frame = {...run.frame,params:run.params};
    const before = demo.pictures.chart(frame,plot), { columns, rows } = tableOf(demo,frame,run.end,plot);
    assert.equal(demo.pictures.chart(frame,plot),before);
    assert.ok(rows.length>1 && rows.every(row => row.length===columns.length),`${demo.name} ${plot}`);
    assert.doesNotMatch(csvOf({columns,rows}),/NaN|undefined|object|</,`${demo.name} ${plot}`);
    assert.ok(!columns.includes("window"));
    if (demo.name==="brownian" && plot==="msd") {
      const { trace } = run.frame, measured = rows.filter(row => trace.some(p => p.time===row[1] && p.msd===row[2]));
      assert.ok(measured.length>=trace.length);
    }
    run.close?.();
  }
});

test("a plot that does not follow the path saves its own numbers", () => {
  const save = (name,plot,more={}) => { const demo = labs.find(d => d.name===name), run = galleryRun(demo,more,{seed:42}), it = tableOf(demo,{...run.frame,params:run.params},run.end,plot);
    assert.ok(it.rows.every(row => row.length===it.columns.length),`${name} ${plot}`);
    assert.doesNotMatch(csvOf(it),/NaN|undefined|object|</,`${name} ${plot}`);
    return {...it, frame:run.frame}; };
  const speeds = save("ideal-gas","speeds"), bars = speeds.rows.filter(row => row[0]==="particles"), law = speeds.rows.filter(row => row[0]==="law");
  assert.ok(Math.abs(bars.reduce((sum,row) => sum+row[2]*(bars[1][1]-bars[0][1]),0)-1)<1e-9);
  assert.ok(Math.abs(law.reduce((sum,row) => sum+row[2]*(law[1][1]-law[0][1]),0)-1)<.01);
  const spectrum = save("ideal-gas","spectrum"), top = spectrum.rows.reduce((a,b) => b[1]>a[1] ? b : a);
  assert.ok(Math.abs(top[0]*spectrum.frame.gas.T-2898)<2 && Math.abs(top[1]-1)<1e-6);
  assert.equal(save("ideal-gas","corrections").rows[0][0],"Ideal");
  for (const [plot,column] of [["time","Temperature (K)"],["slope","Entropy change (J/(mol K))"],["equilibrium","Share of the energy in B (%)"],["atoms","Speed (km/s)"]]) assert.ok(save("temperature",plot).columns.includes(column),plot);
  const gases = save("combustion","products"), { burn } = gases.frame.path;
  assert.equal(gases.rows.find(row => /CO/.test(row[0]))[1],burn.products.CO2);
  const outlet = save("combustion","outlet").rows, last = outlet.at(-1);
  assert.ok(Math.abs(last[2]-gases.frame.path.states[2].T)<1e-9);
  const [feed,...streams] = save("staged-combustion","routing").rows;
  for (const i of [1,2,3]) assert.ok(Math.abs(feed[i]-streams[0][i]-streams[1][i])<1e-9);
  assert.equal(save("vortex","outlets").columns.length,3);
  assert.equal(save("vortex","cooling").rows.length,81);
  // The others still follow the path.
  for (const [name,plot] of [["ideal-gas","pv"],["brayton","ts"],["ramjet","pressure"],["four-stroke","timing"],["staged-combustion","release"],["stirling","pv"]]) assert.equal(save(name,plot).columns[0],"position");
});

test("a table quotes what needs it", () => {
  assert.equal(csvOf({columns:["a,b",'say "x"'],rows:[[1/3,NaN]]}),'"a,b","say ""x"""\n0.333333333,\n');
});

test("the plots of a running engine save what they show", () => {
  const stirling = labs.find(d => d.name==="stirling"), run = galleryRun(stirling,{drive:"syringes",physics:"real"}), { live } = run.frame;
  live.settle();
  live.run(1);
  const all = liveTable("flywheel",{...run.frame,params:run.params});
  assert.equal(all.columns[1],"turn");
  assert.equal(all.rows.length,live.history.length);
  assert.equal(all.rows[0][1],1);
  assert.equal(all.rows.at(-1)[1],live.number);
  assert.ok(all.rows.every((row,i) => !i || row[1]>=all.rows[i-1][1]));
  assert.ok(liveTable("torque",{...run.frame,params:run.params}).rows.length>10);
  const map = new RunningMap(run.params,"load",[0,50],[500,600,700]);
  map.work(1e5);
  assert.equal(liveTable("map",{...run.frame,params:run.params,map}).rows.length,6);
  assert.equal(liveTable("pv",run.frame),null);
});

test("a setup opens as its link would", () => {
  const settings = { drive:"syringes", physics:"real", lead:75 }, view = { plot:"flywheel", view:"plot", curves:"speed,heatIn" };
  const [lab,query] = setupLink(setupText("stirling",settings,view),names).split("?"), given = Object.fromEntries(new URLSearchParams(query));
  assert.equal(lab,"stirling");
  assert.deepEqual(given,{ drive:"syringes", physics:"real", lead:"75", plot:"flywheel", view:"plot", curves:"speed,heatIn" });
});

test("a file that is no setup says so", () => {
  const good = JSON.parse(setupText("stirling",{},{})), refused = (it,why) => assert.throws(() => setupLink(typeof it==="string" ? it : JSON.stringify(it),names),why);
  for (const bad of ["","{","null","[]","3",{},{...good,settings:null},{...good,settings:[1]},{...good,view:"x"},{...good,format:"other"}]) refused(bad,/This file is not a setup/);
  refused({...good,version:2},/newer version/);
  refused({...good,lab:"elsewhere"},/not in ThermoKit/);
  refused({...good,kit:"QMKit"},/not in ThermoKit/);
  refused(" ".repeat(1e5)+JSON.stringify(good),/not a setup/);
  // Only plain values get into the address, and they stay values there.
  const link = setupLink(JSON.stringify({...good,settings:{lead:{a:1},drive:"x&plot=map#y",load:null}}),names);
  assert.deepEqual([...new URLSearchParams(link.split("?")[1])],[["drive","x&plot=map#y"]]);
});

test("files are named by lab and time", () => {
  assert.equal(fileName("stirling","csv",new Date(2027,0,2,4,5)),"thermokit-stirling-2027-01-02-0405.csv");
});
