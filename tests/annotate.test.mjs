import test from "node:test";
import assert from "node:assert/strict";
import { annotate, labelSet, frameOf, labelModes, labelsAtFirst, ledger, spaces, loopTotals } from "../labs/annotate.js";
import { labs } from "../labs/models.js";
import { Run } from "../labs/kit/run.js";
import { spatial } from "../labs/spatial.js";
import { cameraState } from "../labs/space.js";

const close = (a,b,tolerance=1e-9) => assert.ok(Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(b)), `${a} and ${b}`);
// First law draws its own labels, and has tests of its own for them.
const engines = labs.filter(d => labelModes(d.name).length && d.name!=="first-law"), drives = ["gamma","pancake","syringes","wheel","pistons"];
const cases = engines.flatMap(demo => (demo.name==="stirling" ? drives.map(drive => ({drive})) : [{}]).map(params => [demo,params]));
function draw(demo, run, mode, camera) {
  let spots, at;
  const frame = {...run.frame,params:run.params,depth:!!camera,camera,report:(points,place) => { spots=points; at=place; }};
  const svg = camera ? spatial(demo,frame).svg : demo.pictures.stage(frame);
  return annotate(svg,demo.name,frame,mode,spots,at);
}

test("the heat and work on a Stirling engine balance at every moment", () => {
  const stirling = labs.find(d => d.name==="stirling");
  for (const drive of drives) for (const regeneration of [0,60,100]) {
    const run = new Run(stirling,{drive,regeneration});
    for (let i=0;i<=48;++i) {
      run.seek(i/12);
      const {path,gas,leg} = run.frame, m = path.charge ?? 1, e = ledger(path,gas,leg), start = path.at(0);
      close(e.heatIn-e.heatOut,m*(gas.u-start.u+gas.stored+gas.W),1e-9);
      assert.ok(e.held>=-1e-12);
      const v = spaces(path,gas,leg);
      close(v.hot+v.cold+v.power,v.all,1e-12);
      assert.ok(v.hot>=-1e-12 && v.cold>=-1e-12 && v.power>=0);
    }
    run.seek(4);
    const e = ledger(run.frame.path,run.frame.gas,run.frame.leg), m = run.frame.path.charge ?? 1;
    close(e.heatIn,m*run.frame.path.heat,1e-6);
    close(e.heatOut,m*run.frame.path.rejected,1e-6);
  }
});

test("a loop's totals agree with its cycle", () => {
  for (const name of ["brayton","rankine","refrigeration"]) {
    const {path} = new Run(labs.find(d => d.name===name)).frame, e = loopTotals(path);
    close(e.heatIn,path.heat);
    close(e.heatOut,path.rejected);
    close(e.workOut-e.workIn,path.W);
  }
});

test("the piston engines balance over their cycle", () => {
  for (const [name,lost] of [["engines","Heat out"],["four-stroke","Lost in exhaust"]]) {
    const demo = labs.find(d => d.name===name), run = new Run(demo);
    run.seek(4);
    const svg = draw(demo,run,"energy"), read = title => Number(svg.match(new RegExp(title+" · \u2007*(−?[\\d.]+) J"))[1].replace("−","-"));
    close(read("Heat in"),read("Work done")+read(lost),1e-3);
  }
});

test("every engine draws each of its label modes, from any side", () => {
  for (const [demo,params] of cases) {
    const run = new Run(demo,params);
    for (const t of [0,.6,1.5,2.5,3.5,4]) {
      run.seek(t);
      for (const camera of [undefined,cameraState(0,0,false),cameraState(130,-70,true)]) {
        const modes = labelModes(demo.name).map(([mode]) => mode);
        const sets = Array.from({length:2**modes.length},(_,i) => modes.filter((_,j) => i>>j & 1).join() || "off");
        for (const mode of sets) {
          const svg = draw(demo,run,mode,camera), corner = svg.split('class="corner-notes"').slice(1).join(""), shown = labelSet(demo.name,mode);
          assert.doesNotMatch(svg,/NaN|undefined|Infinity/,`${demo.name} ${params.drive ?? ""} ${mode} at ${t}`);
          assert.equal(svg.includes("unlabelled"),!shown.includes("parts"));
          assert.equal(svg.split('class="corner-notes"').length-1,shown.filter(key => key!=="parts").length);
          // Nothing is written outside the box, or twice in one place.
          const [x0,y0,w,h] = frameOf(demo.name,mode).box.split(" ").map(Number), places = [...corner.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"/g)].map(([,x,y]) => x+" "+y);
          assert.equal(new Set(places).size,places.length);
          for (const place of places) { const [x,y] = place.split(" ").map(Number); assert.ok(x>=x0 && x<=x0+w && y-14>=y0 && y<=y0+h,`${mode} ${place}`); }
          // Every line ends on the page.
          for (const [,x,y] of corner.matchAll(/<circle cx="([-\d.]+)" cy="([-\d.]+)"/g)) assert.ok(x>0 && x<510 && y>0 && y<312,`${demo.name} ${x} ${y}`);
        }
      }
    }
  }
});

test("a mode that an engine lacks falls back to its parts", () => {
  assert.deepEqual(labelSet("vortex","volumes"),["parts"]);
  assert.deepEqual(labelSet("vortex","off"),[]);
  assert.deepEqual(labelSet("stirling","nonsense"),["parts"]);
  assert.deepEqual(labelSet("stirling","energy,parts"),["parts","energy"]);
  assert.deepEqual(labelModes("ideal-gas"),[]);
});

test("every lab opens with all its labels", () => {
  for (const { name } of labs) assert.deepEqual(labelSet(name,labelsAtFirst(name)),labelModes(name).map(([key]) => key),name);
});
