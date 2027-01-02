import { test } from "node:test";
import assert from "node:assert/strict";
import { fourStroke } from "../js/four-stroke.js";
import { sliderCrank } from "../labs/slider-crank.js";
import { labs } from "../labs/models.js";
import { fourStrokePlot } from "../labs/four-stroke-plot.js";

const close = (a,b,tol=1e-8) => assert.ok(Math.abs(a-b)<tol,a+" versus "+b);
const options = [
  {cycle:"petrol"}, {cycle:"diesel"}, {heat:0},
  {cycle:"diesel",compression:20,advance:0,duration:80,heat:900},
  {cycle:"petrol",compression:8,advance:30,duration:30,heat:900},
];

test("two turns of the physical crank drive four strokes with valve clearance", () => {
  for (const config of options) {
    const path = fourStroke(config);
    for (let i=0; i<=2880; ++i) {
      const s=path.at(i/720);
      const {crown,roof} = sliderCrank(s.angle+Math.PI,path.compression);
      close(s.deg,i/4);
      close(path.full*(crown-roof)/(70+70/(path.compression-1)),s.V);
      assert.ok(9*(s.inletLift+s.exhaustLift)+1 < crown-roof);
      assert.ok(s.inletLift===0 || s.deg<180);
      assert.ok(s.exhaustLift===0 || s.deg>=540);
      if (i%720===360) close(s.inletLift+s.exhaustLift,i<720 || i>2160 ? 1 : 0);
      if (i%720===0) close(s.inletLift+s.exhaustLift,0);
      assert.ok(s.P>=100-1e-8 && s.T>=300-1e-8);
      close(s.dU, s.Q+s.H-s.W);
    }
    close(path.at(4).angle,4*Math.PI);
    close(path.peak.P,Math.max(...Array.from({length:721},(_,i)=>path.at(i/180).P)));
    for (const key of ["V","T","U","P"]) close(path.at(0)[key],path.at(4)[key]);
  }
});

test("independent integration of the pressure loop gives work after intake and exhaust cancel", () => {
  for (const config of options) {
    const p = fourStroke(config);
    let s=p.at(0), work=0;
    // Integrate directly in P,V, splitting the vertical blowdown step.
    for (let i=1;i<=36000;i++) {
      const next = p.at(i===27000 ? 3-1e-10 : i/9000);
      work += (s.P+next.P)/2*(next.V-s.V);
      s = i===27000 ? p.at(3) : next;
      if (i%9000===0) close(s.W,work,.0003);
    }
    close(work,p.W,.0003);
    close(p.at(1).W,p.at(3).W-p.at(4).W);
    close(p.W,p.heat-p.rejected);
    if (p.heat) assert.ok(p.W>0 && p.W/p.heat<1-p.compression**(-.4));
    else close(p.W,0);
  }
});

test("open strokes conserve mass and flow enthalpy including the gas left at top dead centre", () => {
  for (const config of options) {
    const p=fourStroke(config);
    const gas = t => p.at(t);
    const mR = t => gas(t).P*gas(t).V/gas(t).T;
    const incoming = mR(1)-mR(0), before = gas(3-1e-10);
    close(incoming,100*(.5-p.clearance)/300);
    close(gas(1).H,3.5*incoming*300);
    close(mR(1),mR(2.6));
    close(gas(1.5).P,100*(.5/gas(1.5).V)**1.4);
    close(gas(3).T/before.T,(100/before.P)**(2/7));
    close(gas(3).W,before.W);
    close(mR(0),mR(4));
    close(gas(3).H-gas(4).H,3.5*(mR(3)-mR(4))*p.residual);
    close(gas(4).H,-p.rejected);
  }
});

test("spark and delayed diesel ignition follow the chosen advance on the stage and chart", () => {
  for (const cycle of ["petrol","diesel"]) for(let advance=0;advance<=30;advance++) {
    const p = fourStroke({cycle,advance}), t = (360-advance)/180;
    const start = p.at(t);
    assert.equal(start.spark,cycle==="petrol");
    assert.equal(start.injecting,cycle==="diesel");
    assert.equal(start.burning,cycle==="petrol");
    assert.equal(p.at((p.trigger+10)/180).spark,false);
    assert.equal(p.at(p.injectionEnd/180).injecting,false);
    assert.equal(p.at(3).exhaustLift,0);
    close(start.Q,0);
    close(p.at((p.start+p.duration/2)/180).Q,p.heat/2);
    close(p.at(p.finish/180).Q,p.heat);
    assert.ok(p.at(p.start/180).burning && !p.at(p.finish/180).burning);
    const frame={path:p, gas:start};
    const svg=labs.find(d => d.name==="four-stroke").pictures.stage({...frame,t,leg:1});
    assert.match(svg, /class="ignition"/);
    assert.ok(svg.includes(cycle==="petrol" ? 'class="spark-plug"' : 'class="injector"'));
    assert.ok(fourStrokePlot(frame,"timing").includes("at "+(360-advance)+"°"));
    assert.match(fourStrokePlot(frame,"pv"),/Cylinder volume/);
  }
});

test("invalid settings and positions are rejected", () => {
  for (const config of [{cycle:"rocket"},{heat:-1},{compression:22},{advance:31},{duration:0},{heat:NaN}]) {
    assert.throws(()=>fourStroke(config),RangeError);
  }
  for (const t of [-1,4.1,NaN]) assert.throws(()=>fourStroke().at(t),RangeError);
});
