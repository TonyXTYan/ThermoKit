import test from "node:test";
import assert from "node:assert/strict";
import { cameraState, scene } from "../labs/space.js";
import { spatial } from "../labs/spatial.js";
import { Run } from "../labs/kit/run.js";
import { labs } from "../labs/models.js";
import { flywheelChart } from "../labs/flywheel.js";

test("the same camera gives parallel rays or a finite projection centre", () => {
  const width=(c,y)=>c.pt([10,y,0])[0]-c.pt([-10,y,0])[0];
  for (const perspective of [true,false]) {
    const c=scene(cameraState(0,0,perspective),[0,0,0],300,0);
    assert.equal(width(c,0),20);
    if (perspective) assert.ok(width(c,80)>20 && width(c,-80)<20);
    else assert.equal(width(c,80),width(c,-80));
  }
});

test("flywheel picking inverts the projected rim after fitting and rotating", () => {
  for (const perspective of [true,false]) for (const yaw of [-156,0,78]) {
    const c=scene(cameraState(yaw,-12,perspective),[-120,-50,0],705,-23);
    c.fit([[-300,10,-80],[0,0,75],[0,-120,0],[70,0,0]]);
    for (let i=0;i<32;i++) {
      const pin=[70*Math.cos(i),0,70*Math.sin(i)];
      const hit=c.hit(...c.pt(pin),1,0);
      assert.ok(pin.every((x,k)=>Math.abs(x-hit[k])<.05));
    }
  }
});

test("all models project finite, distinct views at fixed simulation states", () => {
  for (const demo of labs.filter(d => !d.stats)) {
    const cases = demo.name==="stirling" ? [{},{drive:"wheel"},{drive:"pistons"}] :
      demo.name==="ideal-gas" ? [{},{dim:"2"}] : [{}];
    for (const params of cases) {
      const run=new Run(demo,params);
      for (const t of [0,1.36,2.42,3.77,4]) {
        run.seek(t);
        const state=JSON.stringify(run.frame.gas);
        const draw=camera=>spatial(demo,{...run.frame,depth:true,camera}).svg;
        const views=new Set();
        for (const [yaw,pitch] of [[0,0],[65,54],[172,-50],[-94,-124]]) {
          for (const perspective of [true,false]) {
            const svg=draw(cameraState(yaw,pitch,perspective));
            if (/NaN|Infinity|undefined|null/.test(svg)) assert.fail(demo.name+" at "+t);
            views.add(svg);
            if (demo.name==="stirling" && !params.drive) {
              assert.equal(svg.match(/class="crank-link"/g)?.length,2);
              assert.equal(svg.match(/class="common-shaft"/g)?.length,1);
              assert.equal(svg.match(/class="flywheel"/g)?.length,1);
            }
          }
        }
        assert.equal(views.size,8,demo.name);
        assert.equal(JSON.stringify(run.frame.gas),state);
      }
    }
  }
});

test("the name of the active component stands out in every machine with solid parts", () => {
  for (const name of ["rankine","brayton","refrigeration","ramjet","staged-combustion"]) {
    const demo=labs.find(d=>d.name===name), run=new Run(demo);
    for (let i=0;i<=4;i++) {
      run.seek(i+.5);
      const svg=demo.pictures.stage({...run.frame,params:run.params});
      assert.deepEqual([...svg.matchAll(/class="plant-unit active" data-leg="(\d)"/g)].map(m=>+m[1]),i===4 ? [] : [i],name+" "+i);
    }
  }
});

test("stage bands follow crank angles", () => {
  for (const [name,plot] of [["four-stroke","timing"],["stirling","strokes"],["stirling","flywheel"],
    ["engines","flywheel"]]) {
    const demo=labs.find(d=>d.name===name), run=new Run(demo);
    for (let i=0;i<=4;i++) {
      run.seek(i+.5);
      const frame={...run.frame,depth:true};
      const svg=name==="engines" ? flywheelChart(frame) :
        demo.pictures.chart(frame,plot);
      const count=svg.match(/class="stage-band"/g)?.length ?? 0;
      const dwell=name==="engines" && i%2===1;
      assert.equal(count,i===4 || dwell ? 0 : 1,name+" "+plot+" "+i);
    }
  }
});
