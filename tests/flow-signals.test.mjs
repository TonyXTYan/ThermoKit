import test from "node:test";
import assert from "node:assert/strict";
import { ramjet } from "../js/ramjet.js";
import { staged } from "../js/staged.js";
import { vortex } from "../js/vortex.js";
import { labs } from "../labs/models.js";
import { cameraState } from "../labs/space.js";
import { jetSignals } from "../labs/flow-signals.js";
import { spatial } from "../labs/spatial.js";

const [ramjetStage,rocketStage,vortexStage] = ["ramjet","staged-combustion","vortex"].map(name => labs.find(d => d.name===name).pictures.stage);
// Freeze the same instant in the flat view and both camera projections.
function views(path, draw) {
  const frame = {path, t:1.5, leg:1, gas:path.at(1.5)};
  const orbit = camera => spatial({name:path.cycle,title:path.cycle},{...frame,depth:true,camera}).svg;
  const images = [draw(frame), orbit(cameraState(0,0,false)), orbit(cameraState(162,-28,true))];
  for (const svg of images) assert.doesNotMatch(svg,/NaN|Infinity|undefined|null/);
  return images;
}

function weights(svg) {
  return [...svg.matchAll(/stroke-width="([.\d]+)"\s+stroke-dasharray="(?:1 15|3 12|9 21)"/g)]
    .map(match => +match[1]).sort((a,b) => a-b);
}

test("ramjet streaks compare flight and exit speeds even before the burner is selected", () => {
  const path = (heat,recovery) => views(ramjet({mach:2,heat,recovery}),ramjetStage);
  const drag = path(0,80), matched = path(0,100), heated = path(1200,100);
  const fast = views(ramjet({mach:4,heat:1200,recovery:100}),ramjetStage);
  matched.forEach((svg,i) => {
    const speeds = weights(svg), inlet = speeds[0];
    assert.ok(inlet>0 && speeds.every(n=>n===inlet));
    assert.equal(weights(drag[i]).at(-1),inlet);
    assert.ok(weights(drag[i])[0]<inlet);
    assert.equal(weights(heated[i])[0],inlet);
    assert.ok(weights(heated[i]).at(-1)>inlet);
    assert.ok(weights(fast[i])[0]>inlet && weights(fast[i]).at(-1)<=6);
  });
  // The arrows of the exhaust reach further for a faster one, and stay in the picture.
  const reach = (mach,heat,recovery) => jetSignals(ramjet({mach,heat,recovery})).reach;
  assert.ok(reach(2,0,80)<reach(2,0,100) && reach(2,0,100)<reach(2,1200,100));
  const tips = [...fast[0].matchAll(/transform="translate\(([.\d]+) [.\d]+\)/g)].map(m => +m[1]);
  assert.ok(tips.length>=4 && tips.every(x => x<510));
});

test("rocket stroke weights account for each branch before and after mixing", () => {
  for (const variant of ["fuel","oxidiser","full"]) for (const feed of [1,10]) for (const crossfeed of [5,30]) {
    const p = staged({variant,feed,crossfeed});
    const flow = [p.fuel,p.oxygen,p.upper.mass,p.lower.mass]; // pumps and chamber feeds
    if (variant!=="fuel") flow.push(p.fuel,p.lower.fuel,p.lower.oxygen,p.lower.mass);
    if (variant!=="oxidiser") flow.push(p.oxygen,p.upper.oxygen,p.upper.fuel,p.upper.mass);
    const sorted = flow.sort((a,b)=>a-b);
    for (const [i,svg] of views(p,rocketStage).entries()) {
      if (i>=1) assert.equal(svg.includes('class="pump-drive"'),variant!=="full");
      const strokes = weights(svg);
      assert.equal(strokes.length,sorted.length);
      // Maximum turbine flow is 8 kg/s of O₂ plus 0.3 × 2 kg/s of CH₄.
      strokes.forEach((width,i)=>{
        assert.ok(width>1 && width<=6);
        assert.ok(Math.abs((width-1)/5 - Math.sqrt(sorted[i]/8.6))<.00101);
      });
    }
  }
});

test("the rocket plume tracks total flow while each flame responds to its own release", () => {
  const render = (feed,crossfeed) => views(staged({feed,crossfeed}),rocketStage);
  const low = render(1,5), large = render(10,5), split = render(10,30);
  const shapes = (svg,kind) => svg.split('class="'+kind+'"').slice(1).map(part => part.split("/>")[0]);
  low.forEach((svg,i)=>{
    const [a,b,c] = [svg,large[i],split[i]].map(view=>shapes(view,"plant-flame"));
    assert.equal(a.length,3);
    for (let j=0;j<3;j++) {
      assert.notEqual(a[j],b[j]);
      assert.notEqual(b[j],c[j]);
    }
    const plume = view => shapes(view,"rocket-plume")[0];
    assert.notEqual(plume(svg),plume(large[i]));
    assert.equal(plume(large[i]),plume(split[i]));
  });
});

test("vortex outlet gauges share the plot scale and follow each stream when the camera turns", () => {
  for (const inlet of [260,360]) for (const split of [10,90]) for (const separation of [0,100]) {
    const p = vortex({inlet,split,separation,pressure:10});
    for (const svg of views(p,vortexStage)) {
      const gauges = svg.split('class="outlet-temperature"').slice(1);
      assert.equal(gauges.length,2);
      const values = new Set();
      for (const gauge of gauges) {
        const [,start,end,tone] = gauge.match(/d="M([.\d]+) 0H([.\d]+)" stroke="var\(--(blue|accent)\)"/);
        const temperature = x => 120+420*x/112;
        assert.ok(Math.abs(temperature(start)-inlet)<.02);
        assert.ok(Math.abs(temperature(end)-(tone==="blue"?p.cold:p.hot))<.02);
        assert.ok(+end>0 && +end<112);
        values.add(tone);
      }
      assert.equal(values.size,2);
      for (const width of [2.5,6.5]) assert.ok(svg.includes('stroke-width="'+width+'"'));
    }
  }
});
