import assert from "node:assert/strict";
import { test } from "node:test";
import { engineCycle } from "../js/engine.js";
import { fourStroke } from "../js/four-stroke.js";
import { gammaStirling } from "../js/gamma.js";
import { stirlingDrive } from "../js/stirling.js";
import { crank } from "../labs/crank.js";
import { fourStrokeStage } from "../labs/four-stroke.js";
import { gammaSpace } from "../labs/gamma.js";
import { stirlingStage } from "../labs/stirling.js";
import { pistonSpace, stirlingSpace } from "../labs/space-engines.js";
import { cameraState } from "../labs/space.js";
import { thermalRGB } from "../labs/colour.js";
import { mechanism } from "../labs/slider-crank.js";
import { matrixCell } from "../labs/piston-response.js";

// Only the Stirling engine with cams still has a raised drawing without a camera.
const views = [false,true,cameraState(0,0,false),cameraState(13,-14,true)];
const close = (a,b,tolerance=.001) => assert.ok(Math.abs(a-b)<tolerance,a+" versus "+b);

function render(path,t,view) {
  const leg=Math.min(3,Math.floor(t)), gas=path.at(t);
  const frame={path,t,gas,leg,kind:path.kinds[leg],depth:!!view};
  const stirling=path.cycle==="stirling", four=path.trigger!=null;
  // The gamma engine has one drawing for every view.
  if (path.drive==="gamma") {
    const {c,model,notes}=gammaSpace({...frame,camera:typeof view==="object" ? view : view ? cameraState(0,0,false) : undefined});
    return {svg:model+notes,c};
  }
  if (typeof view==="object") {
    frame.camera=view;
    const {c,model,notes}=stirling ? stirlingSpace(frame) : pistonSpace(frame,four);
    return {svg:model+notes,c};
  }
  const stage=stirling ? stirlingStage : four ? fourStrokeStage : crank;
  return {svg:stage(frame)};
}

test("rim inertia changes the inner circle only, with fixed cranks and cam tracks",()=>{
  for (const solve of [engineCycle,gammaStirling,stirlingDrive]) for (const view of views) {
    const cam=solve===stirlingDrive, piston=solve===engineCycle;
    const radius=cam?82:piston?mechanism.wheelRadius:77;
    let previous=radius, tracks;
    for (const inertia of [.04,.08,.2]) {
      const {svg,c}=render(solve({inertia}),.55,view);
      let inner;
      if (c && piston) {
        // The near face of the solid rim is a ring between the two circles.
        const body=svg.split('class="wheel-rim"')[1].split("</g>")[0], near=c.eye[1]>0?7:-7;
        inner=+body.match(/data-inner="([^"]+)"/)[1];
        const faces=[...body.matchAll(/<path d="M([^"Z]+)Z"/g)].map(([,d])=>d.split(/[ML]/).filter(Boolean).map(pair=>{
          const [x,,z]=c.hit(...pair.split(" ").map(Number),1,-52+near);
          return Math.hypot(x,z+mechanism.axis);
        })).filter(radii=>radii.every(r=>Math.abs(r-radius)<.4 || Math.abs(r-inner)<.4));
        assert.ok(faces.some(radii=>radii.some(r=>Math.abs(r-radius)<.4) && radii.some(r=>Math.abs(r-inner)<.4)));
      } else if (c) {
        // Undo the fitted projection on the front shaft plane.
        const points=svg.match(/<path d="M([^"]+)"[^>]*class="wheel-rim"/)[1].split("L");
        const radii=points.map(pair=>{
          const [x,,z]=c.hit(...pair.split(" ").map(Number),1,0);
          return Math.hypot(x,z);
        });
        inner=radii[points.length/2];
        radii.forEach((r,i)=>close(r,i<points.length/2?radius:inner,.1));
      } else if (cam) {
        inner=+svg.match(/class="wheel-rim" r="([^"]+)"/)[1];
        const grooves=svg.match(/class="cam-groove" d="[^"]+"/g);
        if (tracks) assert.deepEqual(grooves,tracks);
        tracks=grooves;
      } else {
        const [,mid,width]=svg.match(/class="wheel-rim" r="([^"]+)"[^>]+stroke-width="([^"]+)"/).map(Number);
        close(mid+width/2,77);
        inner=(mid-width/2)*radius/77;
      }
      assert.ok(inner<previous);
      previous=inner;
      // A uniform annulus has mass ∝ R²−r² and I = m(R²+r²)/2.
      const fraction=(radius**2-inner**2)*(radius**2+inner**2)/radius**4;
      close(fraction/(1-.7**4),inertia/.2,.005);
    }
  }
});

test("input bars distinguish scheduled and delivered heat, including late burns and rejection",()=>{
  for (const view of views) for (const path of [engineCycle(),engineCycle({cycle:"diesel"}),
    fourStroke({advance:0,duration:80}),fourStroke({cycle:"diesel"}),fourStroke({heat:0})]) {
    for (const t of [0,1.68,2,2.1,2.8,3.6,4]) {
      const {svg}=render(path,t,view);
      const bar=svg.match(/class="heat-input"[^>]*>(.*?)<\/g>/s)[1];
      const [scale,scheduled,delivered]=[...bar.matchAll(/width="([\d.]+)"/g)].map(m=>+m[1]);
      close(scheduled/scale,path.heat/900);
      close(delivered/scale,(t>=3?path.heat:path.at(t).Q)/900);
      if (!path.heat) assert.doesNotMatch(svg,/class="burn"|class="ignition"/);
    }
  }
});

test("the arrows compare leg heat and the charge uses the gas lab temperature scale",()=>{
  for (const view of views) for (const cycle of ["otto","diesel"]) {
    const path=engineCycle({cycle,heat:900});
    const width=(p,t)=>{
      const {svg}=render(p,t,view);
      assert.ok(svg.includes("rgb("+thermalRGB(p.at(t).T)+")"));
      const arrows=svg.match(/<[^>]+class="heat-arrows"[^>]*>/)[0];
      return +arrows.match(/stroke-width="([^"]+)"/)[1];
    };
    close(width(path,1.1),width(path,1.9));
    assert.ok(width(path,1.5)>width(path,3.5));
    assert.ok(width(path,1.5)>width(engineCycle({cycle,heat:300}),1.5));
  }
});

test("combustion responds to heat while the clearance remains the true top-dead-centre gap",()=>{
  for (const view of views) for (const compression of [8,20]) {
    const draw=heat=>render(fourStroke({compression,heat,advance:0,duration:72}),2.1,view);
    const burn=svg=>svg.match(/class="burn"[^>]+r="([^"]+)"[^>]+fill-opacity="([^"]+)"/).slice(1).map(Number);
    const {svg,c}=draw(900), weak=draw(150).svg;
    const [r,alpha]=burn(svg), [small,dim]=burn(weak);
    close(small,r);
    close(r,6+18*(1-Math.cos(Math.PI/4))/2,.006);
    assert.ok(alpha>dim);
    const gap=svg.match(/class="clearance" d="([^"]+)"/)[1];
    assert.ok(weak.includes(gap));
    const clearance=2*mechanism.radius/(compression-1);
    if (!c) {
      const [,roof,top]=gap.match(/M[\d.]+ ([\d.]+).*V([\d.]+)/).map(Number);
      close(top-roof,clearance);
    } else {
      const [,x0,y0,x1,y1]=gap.match(/M([\d.]+) ([\d.]+).*L([\d.]+) ([\d.]+)/).map(Number);
      const top=mechanism.axis-mechanism.radius-mechanism.rod-mechanism.crownDepth;
      const head=c.hit(x0+4.5,y0,2,clearance-top), crown=c.hit(x1,y1,2,-top);
      close(head[0],crown[0],.08);
      close(head[1],crown[1],.08);
    }
  }
});

test("Stirling matrix cells encode recovery and the solved inventory independently",()=>{
  for (const solve of [gammaStirling,stirlingDrive]) for (const regeneration of [0,45,100]) {
    const path=solve({regeneration}), count=solve===gammaStirling?6:8;
    for (const t of [0,.5,1.4,2.5,3.7,4]) {
      const gas=path.at(t), cells=Array.from({length:count},(_,i)=>matrixCell(path,gas,count,i));
      const average=key=>cells.reduce((v,cell)=>v+cell[key]/count,0);
      close(average("active"),regeneration/100);
      close(average("full"),(gas.inventory??gas.stored)/path.capacity);
    }
  }
  for (const solve of [gammaStirling,stirlingDrive,p=>stirlingDrive({...p,drive:"pistons"})]) {
    for (const view of views) {
      const draw=params=>render(solve(params),1.5,view).svg.replace(/<text.*?<\/text>|<desc.*?<\/desc>/gs,"");
      const base=draw({});
      for (const change of [{hot:1500},{cold:450},{regeneration:0}]) assert.notEqual(draw(change),base);
    }
  }
});
