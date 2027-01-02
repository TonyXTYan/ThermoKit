/*
MIT License

Copyright (c) 2026 Tony Yan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

# Third-party notices

## QMKit

The settings and headless runner in `labs/kit/define.js` and `labs/kit/run.js`
are adapted from [QMKit by Tony Yan](https://github.com/TonyXTYan/QMKit/tree/adba4ab1d2e9a4741fa63ff2a57715703d11b267/demos/kit).
ThermoKit keeps the slider and choice controls, validation, seeded random
numbers and simulation clock. It removes the quantum simulation settings
and worker code and uses JavaScript throughout.

The page uses a local snapshot in `labs/theme.css` of the same revision’s
`demos/kit/style.js` variables generated with `tools/look.mjs`, with the two
diagram colours taken from QMKit’s `apart` palette. The typography, sticky
layout, tabs and controls in `labs/style.css` adapt `demos/style.css` to a
paired chamber and diagram with a single view on small screens.

The [manifest](labs/qmkit.json) records the two JavaScript files’ revision, source paths and local
checksums. Run `node tools/from-qmkit.mjs --sums` to check these files offline.
The [importer](tools/from-qmkit.mjs) records the edits and can reproduce them
from the original revision.

MIT License

Copyright (c) 2026 Tony Yan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Lattice gas inspiration

[Vilas Winstein’s liquid–vapour simulation](https://vilas.us/simulations/liquidvapor/)
inspired this experiment. ThermoKit implements the square lattice gas from
the statistical mechanics described in [the model notes](docs/lattice.md).
No code, text, graphics or other assets from that simulation are included.

## Temperature and statistical mechanics equations

[The generator](tools/contact-equations.py) uses pdfLaTeX with amsmath and
Poppler’s pdftocairo to typeset fifteen equations as inline SVG. The Computer
Modern Type 1 fonts by Blue Sky Research and Y&Y are copyright © 1997
American Mathematical Society. All rights reserved. Their distribution
terms permit electronic publication of typeset documents and use in
applications. This gallery includes the rendered equations as paths.

## TeXCast

The slide adapter follows the component API described in
[TeXCast’s figure guide](https://github.com/TonyXTYan/TeXCast/blob/b253f0e6ea4f94a457e3460a4bcb55aa1086287d/docs/FIGURES.md)
and the conventions of [QMKit’s adapter](https://github.com/TonyXTYan/QMKit/blob/adba4ab1d2e9a4741fa63ff2a57715703d11b267/demos/texcast.js).
ThermoKit supplies its own renderer and example deck. TeXCast is a separate
build tool licensed under the LaTeX Project Public License 1.3c or later.
Neither the lab page nor the components script includes TeXCast.

## CoolProp

The offline water and R134a property tables in `js/fluid-data.js` were
generated with [CoolProp](https://coolprop.org/) 7.2.0 (HEOS backend).
The optional generator is in `oracle/fluids.py`. ThermoKit uses its own
interpolation and cycle code. The library is only needed for regenerating
the tables. See Bell et al., [Pure and Pseudo-pure Fluid Thermophysical
Property Evaluation and the Open-Source Thermophysical Property Library
CoolProp](https://doi.org/10.1021/ie4033999).

MIT License

Copyright (c) 2012-2018 Ian H. Bell and other CoolProp developers

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
(() => {
"use strict";
// js/gamma.js
const module0 = (() => {
// Isothermal gamma Stirling engine. Both gas spaces share one pressure,
// with all cold connecting volume lumped into the power cylinder clearance.
// Dimensions in drawing units. The bores and stroke set all volume ratios.
const linkage = {
  radius: 23, powerRod: 144, displacerRod: 102,
  powerBore: 20, displacerBore: 26, hotGap: 7, coldGap: 7, powerGap: 8,
  // Equivalent length of the connecting duct at the power cylinder bore.
  duct: 4,
};
const R = .287, cv = 2.5*R, cp = cv+R; // kJ/(kg K)
const turn = 2*Math.PI, steps = 512;
const { radius, powerRod, displacerRod, powerBore, displacerBore, hotGap, coldGap, powerGap, duct } = linkage;
const swept = .6; // m³/kg in the displacer tube (600 mL for 1 g)
const powerSweep = swept*(powerBore/displacerBore)**2;
// What one gamma engine has of its own. Volumes are in m³/kg, the charge in
// grams and the pressure outside the power piston in kPa.
const horizontal = { drive:"gamma", radius, powerRod, displacerRod, swept, powerSweep,
  hotDead:swept*hotGap/(2*radius), coldDead:swept*coldGap/(2*radius),
  powerHead:powerSweep*powerGap/(2*radius), duct:powerSweep*duct/(2*radius),
  charge:1, rpm:900, outside:0, light:.04 };
// Three drives have two sliders on one crankshaft. Two of them are small
// engines that run in the open, with the air of the room behind the pistons.
const tabletop = drive => drive === "pancake" || drive === "syringes";
const cranked = drive => drive === "gamma" || tabletop(drive);

function slider(theta, length, r) {
  // Positive travel is towards the wheel. x = pin x minus the
  // axial projection of the rod. Return travel and d(travel)/dθ.
  const c = Math.cos(theta), s = Math.sin(theta);
  const dx = Math.sqrt(length**2 - (r*s)**2);
  return [(length + r - r*c - dx)/(2*r), .5*s*(1 + r*c/dx)];
}

// Refine the largest and smallest sampled values, including near wraparound.
function extrema(values, valueAt) {
  function refine(i,sign) {
    let lo = (i-1)*turn/steps, hi = (i+1)*turn/steps;
    for (let j = 0; j < 36; ++j) {
      const a = lo+(hi-lo)/3, b = hi-(hi-lo)/3;
      if (sign*valueAt(a) < sign*valueAt(b)) lo=a;
      else hi=b;
    }
    return valueAt((lo+hi)/2);
  }
  return [refine(values.indexOf(Math.min(...values)),-1), refine(values.indexOf(Math.max(...values)),1)];
}

// Either reservoir can be the hot one. `swapped` says that it is the one at the power
// cylinder. The wheel then turns the other way, and every angle counts that way.
const gammaLimits = { hot:[250,1500], cold:[250,1500], inertia:[.04,.2] };
function eitherWay(engine, { hot, cold, ...more }, limits, cycle = gammaCycle) {
  const swapped = cold>hot;
  return { ...cycle({ ...engine, near:swapped && !engine.alpha },{ hot:Math.max(hot,cold), cold:Math.min(hot,cold), ...more },limits), swapped };
}
function gammaStirling({hot=900, cold=300, lead=90, inertia=.08, regeneration=80} = {}) {
  return eitherWay(horizontal,{hot,cold,lead,inertia,regeneration},gammaLimits);
}

// The cycle of any isothermal engine with these two sliders. A displacer only
// moves air from one space to the other. In an alpha engine both pistons are
// sealed, so each changes the total. Its shaft angle starts at the smallest
// volume, halfway between the two cranks.
function gammaCycle(engine, {hot,cold,lead,inertia,regeneration}, limits) {
  const { radius:r, powerRod, displacerRod, swept, powerSweep, hotDead, coldDead, powerHead, charge, rpm:rpm0, outside, alpha=false, near=false } = engine;
  for (const [value,lo,hi,name] of [[hot,...limits.hot,"Hot reservoir"],[cold,...limits.cold,"Cold reservoir"],
    [lead,60,120,"Crank lead"],[inertia,...limits.inertia,"Inertia"],[regeneration,0,100,"Regeneration"]]) {
    if (!Number.isFinite(value) || value<lo || value>hi) throw new RangeError(name+" out of range");
  }
  const phase = lead*turn/360, epsilon = regeneration/100;
  const lag = alpha ? phase/2 : 0;
  const volumeAt = (power,displacer) => (alpha ? swept*displacer : swept)+hotDead+coldDead+powerHead+engine.duct+powerSweep*power;
  function state(theta) {
    const [power,dp] = slider(theta-lag,powerRod,r);
    // The space beyond the displacer, and the one that it shares with the power piston.
    const [displacer,dd] = slider(near ? theta-phase : theta+phase-lag,displacerRod,r);
    const v = volumeAt(power,displacer), beyond = swept*displacer+hotDead, vHot = near ? v-beyond : beyond, vCold = v-vHot;
    const P = R/(vHot/hot + vCold/cold);
    const hotMass = P*vHot/(R*hot);
    // The cold port carries the change in gas mass inside the power bore.
    const beside = near ? hot : cold, powerMass = P*(powerSweep*power+powerHead)/(R*beside);
    const T = cold+(hot-cold)*hotMass; // mass-weighted mean
    const dv = powerSweep*dp+(alpha ? swept*dd : 0), dh = near ? dv-swept*dd : swept*dd;
    const flow = hot*cold*(dh*v-vHot*dv)/(cold*vHot+hot*vCold)**2;
    // That mass changes with the pressure too, so it can turn before the piston does.
    const pressureRate = -P*P/R*(dh/hot+(dv-dh)/cold), powerFlow = (P*powerSweep*dp+(powerSweep*power+powerHead)*pressureRate)/(R*beside);
    return {power,displacer,v,powerFlow,vHot,vCold,P,T,hotMass,powerMass,flow,u:cv*T,h:cp*T,
      workRate:P*dv, hotRate:P*dh, quality:null, phase:"Air"};
  }
  // Composite Simpson quadrature of P dv and P dvHot. Cache the prefix
  // integrals so that seeking to any crank angle only needs one short panel.
  const step = turn/steps, first = state(0);
  const work = [0], expansion = [0], mass = [first.hotMass];
  function integral(i, theta) {
    const a = step*i, b = theta-a;
    if (!b) return [work[i],expansion[i]];
    const start = state(a), mid = state(a+b/2), end = state(theta);
    return [work[i]+b/6*(start.workRate+4*mid.workRate+end.workRate),
      expansion[i]+b/6*(start.hotRate+4*mid.hotRate+end.hotRate)];
  }
  for (let i=0; i<steps; ++i) {
    const theta = (i+1)*step;
    const [w,e] = integral(i,theta);
    work.push(w);
    expansion.push(e);
    mass.push(state(theta).hotMass);
  }
  const [low,high] = extrema(mass, a => state(a).hotMass);
  const W = work[steps], carnot = 1-cold/hot;
  const transfer = cp*(hot-cold);
  // Enthalpy carried across the temperature gap by gas passing through
  // the regenerator. There is one forward transfer per revolution.
  const loss = (1-epsilon)*transfer*(high-low);
  const heat = expansion[steps]+loss, torque = charge*W/turn;
  // For a charge in grams, kJ/kg of specific work times the charge gives joules.
  // Air outside pushes back on the piston with a steady pressure, which adds
  // nothing over a turn. Neglect friction and reciprocating inertia.
  const shaft = (w,v) => charge*(w-outside*(v-first.v));
  const initial = .5*inertia*(turn*rpm0/60)**2;
  const speed = k => rpm0*Math.sqrt(k/initial);
  const [minRpm,maxRpm] = extrema(work.map((w,i) => speed(initial+shaft(w,state(i*step).v)-charge*W*i/steps)), a => {
    const angle = (a+turn)%turn;
    const [w] = integral(Math.floor(angle/step),angle);
    return speed(initial+shaft(w,state(angle).v)-torque*angle);
  });

  // The hot mass rises first. Locate the two reversals for the cumulative
  // unrecovered heating term. A sign change, rather than crank position,
  // determines which way air moves through the regenerator.
  function reversal(lo,hi) {
    const rising = state(lo).flow>0;
    for (let i=0; i<48; ++i) {
      const m = (lo+hi)/2;
      if ((state(m).flow>0) === rising) lo=m;
      else hi=m;
    }
    return (lo+hi)/2;
  }
  const peak = reversal(0,Math.PI), trough = reversal(Math.PI,turn);
  function at(t) {
    if (!Number.isFinite(t) || t<0 || t>4) throw new RangeError("Position outside the cycle");
    const angle = t*turn/4, s = state(t===4 ? 0 : angle);
    const [workDone,wh] = integral(Math.floor(t*steps/4),angle);
    const loadWork = charge*W*t/4, kinetic = initial+(shaft(workDone,s.v)-loadWork);
    const dm = s.hotMass-first.hotMass;
    const stored = -epsilon*transfer*dm;
    const Q = s.u-first.u+stored+workDone;
    const forward = angle<=peak ? dm : high-first.hotMass + (angle<=trough ? 0 : s.hotMass-low);
    const hotHeat = wh-(s.P*s.vHot-first.P*first.vHot)+(1-epsilon)*transfer*forward;
    const entropy = cp*dm*Math.log(hot/cold)-R*Math.log(s.P/first.P);
    return { ...s, s:entropy, stored, inventory:epsilon*transfer*(high-s.hotMass),
      angle, loadWork, kinetic, rpm:speed(kinetic), W:workDone, Q, hotHeat, coldHeat:Q-hotHeat };
  }
  return { cycle:"stirling", drive:engine.drive, light:engine.light, charge, hot, cold, lead, inertia, regeneration, torque, at,
    states:[0,1,2,3,4].map(at), kinds:["expansion","expansion","compression","compression"],
    minRpm,maxRpm, vMin:first.v, vMax:state(Math.PI).v, capacity:transfer*(high-low),
    W, Q:W, heat, rejected:heat-W, efficiency:W/heat, carnot };
}

return {linkage, tabletop, cranked, slider, gammaLimits, eitherWay, gammaStirling, gammaCycle};
})();
// js/open-engine.js
const module1 = (() => {
const { eitherWay } = module0;

// A small engine in the room, from its sizes in mm³. A little air leaks past
// the piston of a real one, until the mean pressure over a turn is that of the
// room. Find the charge in grams for which it is, then work out the cycle.
const room = 101.325, R = .287; // kPa behind the pistons, and kJ/(kg K)
function openEngine(engine, volumes, {hot,cold,lead,inertia,regeneration}, limits) {
  for (const [value,[least,most]] of [[hot,limits.hot],[cold,limits.cold],[lead,[60,120]],[inertia,limits.inertia]]) {
    if (!Number.isFinite(value) || value<least || value>most) throw new RangeError("Setting of the engine out of range");
  }
  const { radius:r, powerRod, displacerRod, alpha } = engine;
  const { swept, powerSweep, hotDead, coldDead, powerHead, duct } = volumes;
  const phase = lead*Math.PI/180, lag = alpha ? phase/2 : 0, n = 360;
  const travel = (a, length) => (length+r-r*Math.cos(a)-Math.sqrt(length**2-(r*Math.sin(a))**2))/(2*r);
  // Two equal pistons are the same engine from both sides.
  const [first,second] = alpha ? [Math.max(hot,cold),Math.min(hot,cold)] : [hot,cold];
  let mean = 0;
  for (let i=0;i<n;++i) {
    const a = 2*Math.PI*i/n-lag, d = travel(a+phase,displacerRod);
    const warm = swept*d+hotDead, cool = (alpha ? 0 : swept*(1-d))+coldDead+powerSweep*travel(a,powerRod)+powerHead+duct;
    mean += R/(warm/first+cool/second)/n;
  }
  const charge = room/mean/1e6;
  const perKilogram = Object.fromEntries(Object.entries(volumes).map(([name,v]) => [name,v/1e6/charge]));
  const scale = ([lo,hi]) => [lo/1e4,hi/1e4]; // from kg·cm²
  return eitherWay({ ...engine, ...perKilogram, charge, outside:room, light:limits.inertia[0]/1e4 },
    { hot, cold, lead, inertia:inertia/1e4, regeneration }, { ...limits, inertia:scale(limits.inertia) });
}
const disc = (radius, height, unit) => Math.PI*radius*radius*height*unit**3; // mm³

return {openEngine, disc};
})();
// js/pancake.js
const module2 = (() => {
const { openEngine, disc } = module1;

// A pancake Stirling engine, which runs on a small difference in temperature.
// It is a gamma engine like the horizontal one: a wide, flat displacer lifts
// and drops between a hot plate below and a cold plate above, and a small
// power cylinder stands on the cold plate, right under the shaft, and is
// open to the cold air below. Both rods turn one crankshaft.
// Lengths are in drawing units of 0.6 mm, measured from the shaft.
const pancake = {
  unit: .6, radius: 12, displacerRod: 34, powerRod: 43,
  chamber: 95, displacer: 90, thickness: 10, gap: 3, plate: 6, top: -64,
  bore: 14, powerGap: 4, hole: 8,
};
const { unit, radius, displacerRod, powerRod, chamber, displacer, thickness, gap, bore, powerGap, plate, hole } = pancake;
const size = (r,height) => disc(r,height,unit);
const pancakeVolumes = {
  swept: size(chamber, 2*radius), powerSweep: size(bore, 2*radius),
  hotDead: size(chamber, gap),
  // The gas beside the displacer counts as cold.
  coldDead: size(chamber, gap) + size(chamber, thickness) - size(displacer, thickness),
  powerHead: size(bore, powerGap), duct: size(hole, plate),
};
// Plate temperatures in kelvin, and the inertia of the wheel in kg·cm².
const pancakeLimits = { hot: [265,400], cold: [265,400], inertia: [2,8] };
function pancakeStirling({ warm=360, cool=293, lead=90, disc:wheel=4, regeneration=80 } = {}) {
  return openEngine({ drive:"pancake", radius, powerRod, displacerRod, rpm:300 }, pancakeVolumes,
    { hot:warm, cold:cool, lead, inertia:wheel, regeneration }, pancakeLimits);
}

return {pancake, pancakeVolumes, pancakeLimits, pancakeStirling};
})();
// js/syringes.js
const module3 = (() => {
const { openEngine, disc } = module1;

// The engine that students build from two glass syringes. It is an alpha
// engine: a hot and a cold cylinder, each with a sealed piston, joined by a
// tube with steel wool in it. Both plungers turn one flywheel, and the hot one
// is ahead. Lengths are in drawing units of 0.5 mm, measured from the shaft.
const syringes = {
  unit: .5, radius: 20, rod: 90, bore: 15, plunger: 100, gap: 4, barrel: 92,
  // The tip, the tube and the air left in the steel wool.
  tip: 14, tube: 3, tubeLength: 70, wool: 6, woolLength: 26, pores: .9,
};
const { unit, radius, rod, bore, gap, tip, tube, tubeLength, wool, woolLength, pores } = syringes;
const size = (r, height) => disc(r,height,unit);
const syringeVolumes = {
  swept: size(bore,2*radius), powerSweep: size(bore,2*radius),
  hotDead: size(bore,gap)+size(tube,tip), coldDead: size(bore,gap)+size(tube,tip),
  powerHead: size(wool,woolLength)*pores, duct: size(tube,tubeLength),
};
// Temperatures of the two syringes in kelvin, and the wheel in kg·cm².
const syringeLimits = { hot: [150,1100], cold: [150,1100], inertia: [4,12] };
// `flame` is the syringe in front and `shade` the one behind. The engine is the same from
// both sides. When the one behind is hotter they swap roles, and the wheel turns the other
// way: `swapped` says so, and every angle of the model then counts backwards.
function syringeStirling({ flame=550, shade=305, lead=90, lid=6, regeneration=80 } = {}) {
  return openEngine({ drive:"syringes", alpha:true, radius, powerRod:rod, displacerRod:rod, rpm:400 }, syringeVolumes,
    { hot:flame, cold:shade, lead, inertia:lid, regeneration }, syringeLimits);
}

return {syringes, syringeVolumes, syringeLimits, syringeStirling};
})();
// js/engine-dynamics.js
const module4 = (() => {
const { linkage, slider } = module0;
const { pancake, pancakeVolumes } = module2;
const { syringes, syringeVolumes } = module3;

// A Stirling engine that runs by itself. The air takes time to take in and give
// out heat, friction and a generator hold the wheel back, and its speed follows.
// SI units throughout, and every rate is per radian of the shaft. Two spaces
// share one pressure. Each has one temperature and trades heat with its wall at
// h A (wall − air), where h is `film`, or `hotFilm` and `coldFilm` for each side. Air that changes sides passes the regenerator.
const R = 287, cv = 2.5*R, cp = cv+R, g = cp/cv, turn = 2*Math.PI;
const room = 101325, samples = 360;
const cubic = volumes => Object.fromEntries(Object.entries(volumes).map(([name,v]) => [name,v/1e9])); // from mm³

// The gamma crank has no size of its own in the ideal model, only 600 mL for
// a gram. Its drawing then has this unit in metres.
const unit = Math.cbrt(6e-4/(Math.PI*linkage.displacerBore**2*2*linkage.radius));
const tube = 6e-4, power = tube*(linkage.powerBore/linkage.displacerBore)**2, stroke = 2*linkage.radius;
const rigs = {
  gamma: {
    radius:linkage.radius, powerRod:linkage.powerRod, displacerRod:linkage.displacerRod, outside:0,
    swept:tube, powerSweep:power, hotDead:tube*linkage.hotGap/stroke, coldDead:tube*linkage.coldGap/stroke,
    powerHead:power*linkage.powerGap/stroke, duct:power*linkage.duct/stroke,
    bore:linkage.displacerBore*unit, powerBore:linkage.powerBore*unit, charge:1e-3,
    rated:900, push:90, leak:0,
  },
  pancake: {
    ...cubic(pancakeVolumes), radius:pancake.radius, powerRod:pancake.powerRod, displacerRod:pancake.displacerRod, outside:room,
    bore:pancake.chamber*pancake.unit/1e3, powerBore:pancake.bore*pancake.unit/1e3, flat:true,
    rated:200, push:60, leak:20,
  },
  syringes: {
    ...cubic(syringeVolumes), alpha:true, radius:syringes.radius, powerRod:syringes.rod, displacerRod:syringes.rod, outside:room,
    bore:syringes.bore*syringes.unit/1e3, powerBore:syringes.bore*syringes.unit/1e3,
    rated:400, push:60, leak:20,
  },
};

// Either end of the displacer can be the hot one. `near` in a rig says that it is the end
// with the power cylinder. The engine then turns the other way. Count its angle that way
// too: both sliders are even in the angle, so all that changes is that the displacer
// trails by the lead, and that the two spaces trade names.
//
// Volumes, their rates and the areas that trade heat at a shaft angle.
function geometry(rig, lead, theta) {
  const phase = (rig.near ? -lead : lead)*Math.PI/180, lag = rig.alpha ? phase/2 : 0;
  const [p,dp] = slider(theta-lag,rig.powerRod,rig.radius), [d,dd] = slider(theta+phase-lag,rig.displacerRod,rig.radius);
  const hot = rig.hotDead+rig.swept*d, head = rig.powerHead+rig.powerSweep*p;
  const cold = (rig.alpha ? 0 : rig.swept*(1-d))+rig.coldDead+rig.duct+head;
  const end = Math.PI*rig.bore**2, side = 2/rig.bore; // the side of a bore is 2 V / r
  // The plates of the flat chamber do all its work. Round bores have a side too.
  const hotArea = rig.flat ? end : end+side*hot;
  const coldArea = rig.flat ? end : rig.alpha ? end+2/rig.powerBore*head : end+side*rig.swept*(1-d)+Math.PI*rig.powerBore**2+2/rig.powerBore*head;
  if (rig.near) return { hot:cold, cold:hot, dHot:rig.powerSweep*dp-rig.swept*dd, dCold:rig.swept*dd, hotArea:coldArea, coldArea:hotArea, power:p, displacer:d, dPower:rig.powerSweep*dp };
  return { hot, cold, dHot:rig.swept*dd, dCold:rig.powerSweep*dp-(rig.alpha ? 0 : rig.swept*dd), hotArea, coldArea, power:p, displacer:d, dPower:rig.powerSweep*dp };
}

// Friction is high where the parts hardly move, falls once they slide, and then
// grows slowly with the speed. `friction` is its torque at the rated speed.
//
// Generator: a magnet coupling k and a coil of resistance r on a load. With
// s = r/(r + load), its torque is k²ω s/r, and a share 1 − s of the power reaches
// the load. Only k²/r matters. It is set so that a short circuit at the rated
// speed would take the torque `grip`, in N·m.
// `brake` is the torque of a pad that a hand presses on the rim.
const machines = {
  gamma:{ grip:6, friction:.5, film:120, brake:12 }, pancake:{ grip:4e-3, friction:1e-3, film:10, brake:.014 }, syringes:{ grip:2e-2, friction:3.5e-3, film:60, brake:.05 },
};
const sticking = 1.5, sliding = .15; // the extra at rest, and the share of the rated speed over which it goes
function resistance(rig, { friction, grip, load, brake=0, braked=false }, omega) {
  const u = omega/(rig.rated*turn/60), s = load/100;
  return { friction:friction*(.7+.3*u+sticking*Math.exp(-u/sliding))+(braked ? brake : 0), electric:grip*u*s*(1-s), coil:grip*u*s*s };
}

const least = 1.2; // rad/s. A wheel slower than this stops

// State: pressure, air in the hot space, air in the cold space, temperature of
// the middle of the regenerator and half the difference between its ends, energy
// of the wheel, and totals of this turn.
//
// The regenerator has a straight profile of temperature between its ends, at
// M − D and M + D. A share of the air passes through it and leaves at the
// temperature of the end it leaves by. The rest goes round it unchanged. Air that
// enters at another temperature than that of its end heats or cools that end.
// Weigh the heat equation of the matrix, C ∂T/∂t = −ṁ cₚ ∂T/∂x + that heat, with 1
// and with 2x − 1. The first gives C M′ and with it the exact energy. The second
// gives C D′/3. Nothing holds the ends at the temperatures of the walls.
const names = ["P","hotAir","coldAir","matrix","slope","kinetic","time","gasWork","heatIn","heatOut","rubbed","electric","coil","leaked"];
const at = Object.fromEntries(names.map((name,i) => [name,i]));
function rates(rig, set, theta, y, fixedSpeed, out, spin) {
  const { hot, cold, lead, recovery, film, hotFilm=film, coldFilm=film } = set, q = geometry(rig,lead,theta);
  // With `spin`, the signed speed of a wheel that hardly turns, the rates are for each
  // second instead of each radian.
  if (spin!==undefined) { q.dHot *= spin; q.dCold *= spin; }
  const P = y[0], mh = y[1], mc = y[2], warmEnd = y[3]+y[4], coolEnd = y[3]-y[4];
  const omega = spin!==undefined ? 1 : fixedSpeed ?? Math.sqrt(Math.max(2*y[5]/set.inertia,least*least)); // it stops below that
  const Th = P*q.hot/(mh*R), Tc = P*q.cold/(mc*R), e = recovery/100;
  const Qh = hotFilm*q.hotArea*(hot-Th)/omega, Qc = coldFilm*q.coldArea*(cold-Tc)/omega;
  // Air leaks past the power piston, in at the cold temperature or out.
  // Grease seals it while nothing moves.
  const lost = rig.leak && spin!==0 ? set.charge/(room*rig.leak)*(P-rig.outside)/omega : 0;
  const carried = lost*cp*(lost>0 ? rig.near ? Th : Tc : cold), fromHot = rig.near ? carried : 0;
  // First law of each space: V P′/(γ−1) + γ P V′/(γ−1) = heat + enthalpy in.
  // Both have the same P′, which gives the flow between them.
  const k = g/(g-1), h = (Qh-fromHot-k*P*q.dHot)/q.hot, c = (Qc-(carried-fromHot)-k*P*q.dCold)/q.cold;
  const inward = c>h; // towards the hot space
  const intoHot = inward ? Tc+e*(warmEnd-Tc) : Th, intoCold = inward ? Tc : Th-e*(Th-coolEnd);
  const flow = (c-h)/(cp*(intoHot/q.hot+intoCold/q.cold));
  const dV = q.dHot+q.dCold;
  out[0] = (g-1)*(h+flow*cp*intoHot/q.hot);
  out[1] = rig.near ? flow-lost : flow;
  out[2] = rig.near ? -flow : -flow-lost;
  out[3] = -flow*cp*(intoHot-intoCold)/set.capacity;
  out[4] = 3*Math.abs(flow)*cp*e*(inward ? coolEnd-Tc : Th-warmEnd)/set.capacity;
  out[6] = 1/omega;
  out[7] = P*dV;
  out[8] = Qh;
  out[9] = -Qc;
  const pace = spin===undefined ? omega : Math.abs(spin), by = spin===undefined ? 1 : pace, torque = resistance(rig,set,pace);
  out[5] = (P-rig.outside)*dV-(torque.friction+torque.electric+torque.coil)*by;
  out[10] = torque.friction*by;
  out[11] = torque.electric*by;
  out[12] = torque.coil*by;
  out[13] = carried;
  // How fast the air of the quicker space follows its wall, for the step size.
  return Math.max(hotFilm*q.hotArea/mh,coldFilm*q.coldArea/mc)/(cv*omega);
}
const size = names.length, k1 = new Float64Array(size), k2 = new Float64Array(size), k3 = new Float64Array(size), k4 = new Float64Array(size), mid = new Float64Array(size);
function step(rig, set, theta, y, width, speed) {
  const quick = rates(rig,set,theta,y,speed,k1), parts = Math.min(600,Math.max(1,Math.ceil(quick*width/.8))), d = width/parts;
  for (let j=0;j<parts;++j) {
    const a = theta+j*d;
    if (j) rates(rig,set,a,y,speed,k1);
    for (let i=0;i<size;++i) mid[i] = y[i]+d/2*k1[i];
    rates(rig,set,a+d/2,mid,speed,k2);
    for (let i=0;i<size;++i) mid[i] = y[i]+d/2*k2[i];
    rates(rig,set,a+d/2,mid,speed,k3);
    for (let i=0;i<size;++i) mid[i] = y[i]+d*k3[i];
    rates(rig,set,a+d,mid,speed,k4);
    for (let i=0;i<size;++i) y[i] += d/6*(k1[i]+2*k2[i]+2*k3[i]+k4[i]);
  }
}

// A wheel that hardly turns, over some seconds. It can stand, give way to the air and
// swing back, so this follows time and not the angle. `w` has the angle since the start
// of the turn and the speed in rad/s. It ends early when the wheel has come round.
function rock({ rig, set }, y, w, seconds) {
  let left = seconds;
  while (left>1e-9) {
    const q = geometry(rig,set.lead,w.angle), air = (y[0]-rig.outside)*(q.dHot+q.dCold);
    if (!w.speed && Math.abs(air)>resistance(rig,set,0).friction) w.speed = Math.sign(air)*1e-6;
    const pace = Math.abs(w.speed), drag = resistance(rig,set,pace), slow = drag.friction+drag.electric+drag.coil;
    const quick = rates(rig,set,w.angle,y,undefined,k1,w.speed);
    const d = Math.min(left,pace ? 2e-3 : .02,.5/quick,pace ? .01/pace : 1);
    // Half a step of the wheel, a step of the air at the speed between, and the other half.
    const turnBy = (time, pressure) => {
      if (!w.speed) return;
      const p = geometry(rig,set.lead,w.angle), pull = (pressure-rig.outside)*(p.dHot+p.dCold), next = w.speed+time*(pull-Math.sign(w.speed)*slow)/set.inertia;
      w.speed = next*w.speed>0 ? next : 0;
    };
    turnBy(d/2,y[0]);
    const was = w.angle;
    rates(rig,set,was,y,undefined,k1,w.speed);
    for (let i=0;i<size;++i) mid[i] = y[i]+d/2*k1[i];
    rates(rig,set,was+w.speed*d/2,mid,undefined,k2,w.speed);
    for (let i=0;i<size;++i) y[i] += d*k2[i];
    w.angle = was+w.speed*d;
    turnBy(d/2,y[0]);
    y[5] = set.inertia*w.speed**2/2;
    left -= d;
    if (w.angle<0) w.angle += turn;
    if (w.angle>=turn && w.speed>0) { w.angle -= turn; w.round = true; break; }
  }
  return seconds-left;
}

// The air at rest: both spaces at the temperature of their walls.
function atRest(rig, set, speed, theta=0) {
  const q = geometry(rig,set.lead,theta), y = new Float64Array(size);
  y[0] = set.charge*R/(q.hot/set.hot+q.cold/set.cold);
  y[1] = y[0]*q.hot/(R*set.hot);
  y[2] = y[0]*q.cold/(R*set.cold);
  y[3] = (set.hot+set.cold)/2;
  y[4] = (set.hot-set.cold)/2;
  y[5] = set.inertia*(speed*turn/60)**2/2;
  return y;
}
// The charge in kg with which isothermal air has the pressure of the room on average.
function charge(rig, set) {
  if (rig.charge) return rig.charge;
  let mean = 0;
  for (let i=0;i<180;++i) { const q = geometry(rig,set.lead,i*turn/180); mean += R/(q.hot/set.hot+q.cold/set.cold)/180; }
  return room/mean;
}
// `near` says that the space at the power piston is the hot one.
function prepare(drive, { near=false, ...given }) {
  const rig = near && !rigs[drive].alpha ? { ...rigs[drive], near } : rigs[drive], set = { ...machines[drive], ...given };
  set.charge ??= charge(rig,set);
  set.capacity = 12*set.charge*cp; // of the regenerator, in J/K
  return { rig, set };
}

// One turn from a state, which moves on. Returns the samples, and where the wheel
// stopped if it did: once it has less than `least` of speed left.
// `from` takes it on from a part of a turn, whose totals then count too.
function revolve({rig,set}, y, { speed, keep=true, n=samples, from=0 } = {}) {
  if (!from) for (let i=6;i<size;++i) y[i] = 0;
  const rows = keep ? [Float64Array.from(y)] : null, width = turn/n;
  let stopped = null;
  if (speed===undefined && y[5]<set.inertia*least*least/2) return { rows, stopped:from*width, totals:null };
  for (let i=from;i<n;++i) {
    const before = speed===undefined ? Float64Array.from(y) : null;
    step(rig,set,i*width,y,width,speed);
    if (speed===undefined && !(y[5]>=set.inertia*least*least/2)) {
      // It has not the energy for this step, so it stands at the last one.
      // What is left of its energy goes into the friction that stops it.
      y.set(before);
      y[10] += y[5];
      y[5] = 0;
      if (rows) rows[rows.length-1] = Float64Array.from(y);
      stopped = i*width;
      break;
    }
    rows?.push(Float64Array.from(y));
  }
  return { rows, stopped, totals:Object.fromEntries(names.slice(6).map(name => [name,y[at[name]]])) };
}

// The turn that repeats when the shaft is held at a speed. Trust it while the air
// drives the wheel. Where the air brakes it hard, only the sign is right. Newton's method on the
// state at the start of a turn. A sealed engine keeps its charge.
function held(engine, rpm, { n=120 } = {}) {
  const speed = rpm*turn/60, { rig, set } = engine, y = atRest(rig,set,rpm);
  const free = rig.leak ? [0,1,2,3,4] : [0,1,3,4], scale = [y[0],y[1],y[2],y[3],y[3]];
  const after = x => { const z = Float64Array.from(y); free.forEach((i,j) => { z[i] = x[j]*scale[i]; }); if (!rig.leak) z[2] = set.charge-z[1]; 
    const { totals } = revolve(engine,z,{speed,keep:false,n}); return { x:free.map(i => z[i]/scale[i]), totals }; };
  const miss = (x, end) => x.map((v,i) => end.x[i]-v), worst = m => Math.max(...m.map(Math.abs));
  // Let it run for some turns, then jump to where the turn repeats. Where a jump
  // does not bring it nearer, run on instead.
  const few = 6;
  for (let i=0;i<few;++i) revolve(engine,y,{speed,keep:false,n});
  let x = free.map(i => y[i]/scale[i]), end = after(x);
  for (let round=0;round<60;++round) {
    const gap = miss(x,end), size = worst(gap);
    if (size<1e-8) break;
    const tilt = 1e-5, columns = x.map((_,j) => { const t = after(x.map((v,i) => v+(i===j ? tilt : 0))); return t.x.map((v,i) => (v-end.x[i])/tilt-(i===j ? 1 : 0)); });
    const move = solve(x.map((_,i) => columns.map(c => c[i])),gap.map(v => -v)), next = x.map((v,i) => v+move[i]);
    // Too far a jump can find a turn that repeats but that the engine never comes to.
    const near = move.every((v,i) => Math.abs(v)<.25*Math.max(.2,Math.abs(x[i])));
    const trial = near && next[0]>0 && next[1]>0 ? after(next) : null;
    if (trial && worst(miss(next,trial))<size) { x = next; end = trial; }
    else for (let i=0;i<few;++i) { x = end.x; end = after(x); }
  }
  return end.totals;
}
function solve(a, b) {
  const m = a.map((row,i) => [...row,b[i]]), n = b.length;
  for (let i=0;i<n;++i) {
    let p = i;
    for (let j=i+1;j<n;++j) if (Math.abs(m[j][i])>Math.abs(m[p][i])) p = j;
    [m[i],m[p]] = [m[p],m[i]];
    for (let j=0;j<n;++j) if (j!==i) { const f = m[j][i]/m[i][i]; for (let k=i;k<=n;++k) m[j][k] -= f*m[i][k]; }
  }
  return m.map((row,i) => row[n]/row[i]);
}

// The first two turns after a push, in mJ: energy of the wheel at their end, work
// of the air and heat in. The checks in other languages work these out again.
function opening(drive, given, n=720) {
  // With the first wall colder than the second, the engine turns the other way.
  const { hot, cold } = given, engine = prepare(drive,{ ...given, hot:Math.max(hot,cold), cold:Math.min(hot,cold), near:cold>hot }), y = atRest(engine.rig,engine.set,given.push);
  let work = 0, heat = 0;
  for (let i=0;i<2;++i) {
    const { totals, stopped } = revolve(engine,y,{keep:false,n});
    if (stopped) throw new RangeError("The engine stops");
    work += totals.gasWork;
    heat += totals.heatIn;
  }
  return [1e3*y[at.kinetic],1e3*work,1e3*heat];
}

return {rigs, geometry, machines, sticking, resistance, least, names, rock, atRest, charge, prepare, revolve, held, opening};
})();
// js/live-engine.js
const module5 = (() => {
const { slider } = module0;
const { prepare, atRest, revolve, held, resistance, names, geometry, rock, least } = module4;

// A hand gives the wheel an impulse, torque times time, and not a speed: a heavy wheel
// gains less from the same push. The strength counts in rpm of the wheel that each
// engine has at first. A kick has this strength while the starting push is off.
const flick = 60;
const usual = { gamma:.08, pancake:4e-4, syringes:6e-4 }; // kg·m²
const impulseOf = (p, strength = p.push || flick) => (usual[p.drive] ?? 0)*strength*turn/60; // N·m·s
const gainOf = (p, strength = p.push || flick) => { if (!keys[p.drive]) return strength; const [,,inertia,unit] = keys[p.drive]; return impulseOf(p,strength)/(p[inertia]*unit)*60/turn; }; // rpm

// A run of the engine, one turn after another, in the form that the lab draws.
// Specific values are per kilogram of the charge, as in the ideal engine.
const R = .287, cv = 2.5*R, cp = cv+R, turn = 2*Math.PI, n = 360;
const col = Object.fromEntries(names.map((name,i) => [name,i]));

// The settings of the lab, in the units of the model. Heat transfer and friction
// are in percent of what the design starts with.
const keys = { gamma:["hot","cold","inertia",1], pancake:["warm","cool","disc",1e-4], syringes:["flame","shade","lid",1e-4] };
const settingKeys = drive => keys[drive];
// The hot wall, the cold wall, the inertia and its unit. Either side can be the hot one.
const isSwapped = p => !!keys[p.drive] && p[keys[p.drive][1]]>p[keys[p.drive][0]];
const rolesOf = p => { const [hot,cold,...more] = keys[p.drive]; return isSwapped(p) ? [cold,hot,...more] : keys[p.drive]; };
function engineOf(p) {
  const [hot,cold,inertia,unit] = rolesOf(p);
  const engine = prepare(p.drive,{ hot:p[hot], cold:p[cold], inertia:p[inertia]*unit, lead:p.lead, recovery:p.regeneration, load:p.load, near:isSwapped(p) });
  engine.set.hotFilm = engine.set.film*p.hotFilm/100;
  engine.set.coldFilm = engine.set.film*p.coldFilm/100;
  engine.set.friction *= p.friction/100;
  // The sealed gamma engine has its crankcase at the mean pressure of its air, as such
  // engines do. Over a whole turn that does no work.
  if (!engine.rig.outside) {
    let mean = 0;
    for (let i=0;i<180;++i) { const q = geometry(engine.rig,p.lead,i*turn/180); mean += engine.set.charge*287/(q.hot/p[hot]+q.cold/p[cold])/180; }
    engine.rig = { ...engine.rig, outside:mean };
  }
  return engine;
}

function pathOf(engine, rows, stopped, number, ideal, kicked, pressed = 0) {
  const { rig, set } = engine, m = rows[0][col.hotAir]+rows[0][col.coldAir], last = rows.length-1, end = stopped===null ? 4*last/n : 4*stopped/turn;
  const lag = rig.alpha ? set.lead*Math.PI/360 : 0;
  const low = Math.min(...rows.map(y => y[col.matrix])), entropy = (y,q) => {
    // Of both spaces, by the temperature of each and the one pressure.
    const part = (air,V) => air/m*(cp*Math.log(y[col.P]*V/(air*287)/300)-R*Math.log(y[col.P]/1e5));
    return part(y[col.hotAir],q.hot)+part(y[col.coldAir],q.cold);
  };
  const s0 = entropy(rows[0],geometry(rig,set.lead,0));
  const row = t => {
    const x = Math.min(t*n/4,last), i = Math.min(last-1,Math.floor(x)), f = x-i;
    return rows[i].map((v,j) => v+f*(rows[i+1][j]-v));
  };
  const inner = (y,q) => cv*y[col.P]*(q.hot+q.cold)/(287*m); // u = c_v T̄ in kJ/kg
  const u0 = inner(rows[0],geometry(rig,set.lead,0));
  function at(t) {
    if (!Number.isFinite(t) || t<0 || t>4) throw new RangeError("Position outside the cycle");
    const y = row(t), angle = Math.min(t,end)*turn/4, q = geometry(rig,set.lead,angle), P = y[col.P];
    const v = (q.hot+q.cold)/m, x = Math.min(last-1,Math.floor(Math.min(t*n/4,last)));
    const per = 1/(1e3*m), W = y[col.gasWork]*per, hotHeat = y[col.heatIn]*per, coldHeat = -(y[col.heatOut]+y[col.leaked])*per;
    const power = slider(angle-lag,rig.powerRod,rig.radius)[0];
    const headroom = rig.powerHead+rig.powerSweep*power, coldest = P*q.cold/(287*y[col.coldAir]), side = rig.near ? col.hotAir : col.coldAir;
    // The air of that side in the power bore. It turns before the piston does.
    const inBore = i => { const g = geometry(rig,set.lead,i*turn/n), part = rig.powerHead+rig.powerSweep*slider(i*turn/n-lag,rig.powerRod,rig.radius)[0]; return rows[i][side]*part/(rig.near ? g.hot : g.cold); };
    return { P:P/1e3, v, T:P*(q.hot+q.cold)/(287*m), hotT:P*q.hot/(287*y[col.hotAir]), coldT:coldest,
      vHot:q.hot/m, vCold:q.cold/m, hotMass:y[col.hotAir]/m, powerMass:P/1e3*headroom/m/(R*(rig.near ? set.hot : set.cold)), power, displacer:q.displacer,
      flow:(rows[x+1][col.hotAir]-rows[x][col.hotAir])/m*n/turn, powerFlow:(inBore(x+1)-inBore(x))/m*n/turn, u:inner(y,q), h:inner(y,q)*cp/cv, s:entropy(y,q)-s0,
      W, hotHeat, coldHeat, Q:hotHeat+coldHeat, stored:set.capacity*(y[col.matrix]-rows[0][col.matrix])*per, inventory:set.capacity*(y[col.matrix]-low)*per,
      angle, kinetic:y[col.kinetic], rpm:stopped!==null && t>=end ? 0 : Math.sqrt(2*y[col.kinetic]/set.inertia)*60/turn, loadWork:y[col.rubbed]+y[col.electric]+y[col.coil],
      seconds:y[col.time], quality:null, phase:"Air" };
  }
  const e = rows[last], per = 1/(1e3*m), speeds = rows.map(y => Math.sqrt(2*y[col.kinetic]/set.inertia)*60/turn);
  // The room behind the piston gets back what it gives over a whole turn, but not
  // over a part of one.
  const volume = a => { const q = geometry(rig,set.lead,a); return q.hot+q.cold; };
  const seconds = e[col.time], work = e[col.gasWork]-rig.outside*(volume(end*turn/4)-volume(0))+pressed;
  return { cycle:"stirling", real:true, drive:engine.drive, swapped:engine.swapped, number, stopped:stopped!==null, end, ideal, charge:1e3*m, hot:set.hot, cold:set.cold, lead:set.lead, inertia:set.inertia,
    regeneration:set.recovery, light:set.inertia, at, states:[0,1,2,3,4].map(at), kinds:["expansion","expansion","compression","compression"],
    minRpm:Math.min(...speeds), maxRpm:Math.max(...speeds), meanRpm:stopped!==null ? 0 : 60/seconds, seconds, capacity:Math.max(1e-9,set.capacity*(Math.max(...rows.map(y => y[col.matrix]))-low)*per),
    vMin:ideal.vMin, vMax:ideal.vMax, W:e[col.gasWork]*per, Q:e[col.gasWork]*per, heat:e[col.heatIn]*per, rejected:e[col.heatOut]*per, efficiency:e[col.gasWork]/e[col.heatIn], carnot:1-set.cold/set.hot,
    // In joules, of this turn.
    budget:{ work, friction:e[col.rubbed], electric:e[col.electric], coil:e[col.coil], wheel:e[col.kinetic]-rows[0][col.kinetic]-kicked, heatIn:e[col.heatIn], heatOut:e[col.heatOut] } };
}

// Whether a state can be that of an engine: finite, with air in both spaces.
// The hottest and the coldest wall, in K, that each engine stands before it breaks.
// No two parts are the same: each breaks up to `scatter` kelvin from there.
const scatter = 10;
const limits = { gamma:[1600,200], pancake:[1000,200], syringes:[1000,200] };
// Where the wheel stands at first: just past dead centre, in degrees. The air has a
// short lever there, so its pressure can rise before the wheel gives way.
const sprung = { key:"", good:[] };
const parked = { gamma:7, pancake:5, syringes:2.3 };
// The bulb on the generator. Its glass warms with the power it gets, towards `bulbLimit` at
// the power here, and melts there. Each is about 85% of the most that its engine can make
// with every setting at its best, which is hundreds of times what it makes at first.
const bulbLimit = 1000, bulbMelts = { gamma:1420, pancake:.74, syringes:9.5 };
// The brake pad: a thin one, which warms by so many joules a kelvin. It grips less as it
// gets hot, cools within some tens of seconds, and cracks near `padLimit`.
const padLimit = 1000;
const ambient = 295, padCapacity = { gamma:5.7, pancake:.007, syringes:.028 };
const padGrip = T => Math.max(.35,Math.min(1,1-.65*(T-450)/550));
const carry = 120; // rpm at which a hand turns a wheel that the air holds back
const totals = ["time","gasWork","heatIn","heatOut","rubbed","electric","coil","leaked"].map(name => names.indexOf(name));
// Whether two turns start alike: the air, the regenerator and the wheel.
const same = (a,b) => a.every((v,i) => i>=totals[0] || Math.abs(v-b[i])<=1e-10*Math.abs(v));
const sound = y => y.every(Number.isFinite) && y[col.P]>0 && y[col.hotAir]>0 && y[col.coldAir]>0;

const traced = ["seconds","speed","heatIn","heatOut","work","friction","coil","electric","wheel","efficiency"];
// The points of each group at which any column is lowest or highest.
function thinned(points, groups) {
  const size = Math.ceil(points.length/groups), out = [];
  for (let i=0;i<points.length;i+=size) {
    const last = Math.min(points.length,i+size), keep = new Set();
    for (let k=1;k<traced.length;++k) {
      let low = i, high = i;
      for (let j=i+1;j<last;++j) { if (points[j][k]<points[low][k]) low = j; if (points[j][k]>points[high][k]) high = j; }
      keep.add(low).add(high);
    }
    for (const j of [...keep].sort((a,b) => a-b)) out.push(points[j]);
  }
  return out;
}
// The lowest and the highest of each group of neighbours, in the order in which they come.
function swings(points, groups) {
  const size = Math.ceil(points.length/groups);
  if (size<3) return points;
  const out = [];
  for (let i=0;i<points.length;i+=size) {
    let low = points[i], high = points[i];
    for (let j=i+1;j<Math.min(points.length,i+size);++j) { if (points[j][1]<low[1]) low = points[j]; if (points[j][1]>high[1]) high = points[j]; }
    out.push(...(low===high ? [low] : low[0]<high[0] ? [low,high] : [high,low]));
  }
  return out;
}

// The engine with a memory. `params` are those of the lab and `ideal(params)` gives
// the ideal cycle that its loop is drawn against.
class LiveEngine {
  constructor(params, ideal) {
    this.ideal = ideal;
    this.t = 0;
    this.end = 4;
    this.params = params;
    this.heat = { hot:0, cold:0 }; // what hands have added to the walls, in K
    this.braked = false;
    this.padHeat = 0; // J, since the brake went on
    this.newPad();
    this.bulb = { T:ambient, melted:0 };
    this.push();
  }
  get path() { return this.turn.path; }
  // The wheel stands, or will at the end of this turn. One that rocks does neither.
  get stalled() { return this.loose ? !this.loose.speed : this.turn.stopped; }
  get standing() { return this.stalled && this.t>=this.path.end; }
  // Near standstill the wheel can stand, give way and swing back. `loose` is then its
  // angle and speed with the state of the air, followed in time by `rock`.
  // `from` is where the balance of this turn starts: the energy of the wheel and the angle.
  #loosen(y, angle, from = { kinetic:y[col.kinetic], angle }) {
    this.loose = { y, angle, speed:0, calm:0, track:[], from };
    this.#show();
  }
  // What the plots and the drawing see of it: a turn that has come this far.
  #show() {
    const { y, angle, speed } = this.loose, last = Math.max(1,Math.round(angle*n/turn));
    this.turn = { rows:Array(last+1).fill(y.slice()), path:null, stopped:false, after:y };
    const path = this.turn.path = pathOf(this.engine,this.turn.rows,angle,this.number,this.reference,this.kicked), at = path.at;
    path.stopped = !speed;
    path.loose = true; // its samples are all the state of this moment
    path.meanRpm = path.minRpm = path.maxRpm = Math.abs(speed)*60/turn;
    path.at = t => ({ ...at(t), rpm:path.meanRpm });
    const { rig, set } = this.engine, { from } = this.loose, room = a => { const q = geometry(rig,set.lead,a); return q.hot+q.cold; };
    path.budget.work = y[col.gasWork]-rig.outside*(room(angle)-room(from.angle))+this.pressed;
    path.budget.wheel = y[col.kinetic]-from.kinetic-this.kicked;
    this.t = path.end;
  }
  #rock(seconds) {
    const w = this.loose, { y } = w;
    for (let left=seconds;left>1e-9;) {
      const was = y.slice(), { hand } = w, pace = carry*turn/60;
      if (hand) w.speed = hand.way*pace;
      const from = w.angle;
      const by = rock(this.engine,y,w,hand ? Math.min(left,.004,Math.max(1e-6,hand.left/pace)) : Math.min(left,1/60));
      left -= by;
      if (!y.every(Number.isFinite)) { this.push(); return; }
      const power = name => (y[col[name]]-was[col[name]])/by, { heatIn, electric } = this.path.budget;
      const work = (y[col.kinetic]-was[col.kinetic])/by+power("rubbed")+power("electric")+power("coil");
      if (w.speed || was[col.kinetic]) this.past.push([this.before+y[col.time],Math.abs(w.speed)*60/turn,power("heatIn"),power("heatOut"),work,power("rubbed"),power("coil"),power("electric"),work-power("rubbed")-power("coil")-power("electric"),heatIn>0 ? Math.min(1,Math.max(0,electric/heatIn)) : 0]);
      // Time stands still with the wheel, so that a long rest leaves no gap in the plots.
      if (!w.speed && !was[col.kinetic]) { y[col.time] = was[col.time]; w.calm = Math.abs(y[col.P]/was[col.P]-1)<1e-7 ? w.calm+1 : 0; } else w.calm = 0;
      if (hand) {
        // The hand makes up for what the air takes, and lets go past dead centre.
        const gone = Math.abs(w.angle-from);
        hand.left -= Math.min(gone,turn-gone);
        const done = hand.left<1e-4, before = y[col.kinetic];
        w.speed = hand.way*(done ? hand.rpm*turn/60 : pace);
        y[col.kinetic] = this.engine.set.inertia*w.speed**2/2;
        this.kicked += y[col.kinetic]-before;
        if (done) w.hand = null;
      }
      if (w.round) {
        w.round = false;
        this.before += y[col.time];
        this.marks.push([this.before,++this.number]);
        this.#fresh();
        this.recent = [];
        for (const i of totals) y[i] = 0;
        w.from = { kinetic:y[col.kinetic], angle:0 };
        if (!hand && w.speed>1.5*least) {
          // It has come round with some speed. From here it goes turn by turn.
          const start = y;
          this.previous = this.path;
          this.loose = null;
          this.start = Float64Array.from(start);
          this.#compute();
          this.t = 0;
          this.#mark();
          this.#go(left);
          return;
        }
      }
      if (w.calm>3) break;
    }
    this.#show();
    w.track.push(this.path.at(this.path.end));
    if (w.track.length>600) w.track.splice(0,100);
  }
  // Nothing moves and the air has settled, so there is nothing new to draw.
  get idle() { return !!this.loose && !this.loose.speed && this.loose.calm>3; }
  get seconds() { return this.before+this.path.at(this.t).seconds; }
  // The turn from sample `from` on, after the samples that are there already.
  #compute(from = 0, past = [], y = Float64Array.from(this.start)) {
    const { rows, stopped } = revolve(this.engine,y,{from}), all = [...past,...rows];
    if (all.length===1) all.push(Float64Array.from(all[0]));
    // Never go on from numbers that make no sense. Start again from rest instead.
    if (!sound(all.at(-1)) && !this.mending) {
      this.mending = true;
      this.push();
      this.mending = false;
      return;
    }
    // While the wheel stands there is no turn to draw, so keep the last whole one.
    if (this.turn && !this.turn.stopped) this.whole = from ? this.previous ?? this.turn.path : this.turn.path;
    this.turn = { rows:all, path:pathOf(this.engine,all,stopped,this.number,this.reference,this.kicked,this.pressed), stopped:stopped!==null, after:y, engine:this.engine, whole:!from && stopped===null };
  }
  #tune(params) {
    this.params = params;
    this.engine = engineOf(params);
    this.engine.drive = params.drive;
    this.engine.swapped = isSwapped(params);
    this.engine.set.brake *= this.gripped = padGrip(this.pad.T);
    Object.assign(this.engine.set,{ hot:this.engine.set.hot+this.heat.hot, cold:this.engine.set.cold+this.heat.cold, braked:this.braked });
    if (this.bulb.melted) this.engine.set.load = 0; // its circuit is open
    this.reference = this.ideal(params);
  }
  // Where the engine is now: the sample, those before it and its state.
  #here() {
    const from = Math.min(n,Math.round(this.t*n/4),this.turn.rows.length-1), y = Float64Array.from(this.turn.rows[from]);
    return { from, past:this.turn.rows.slice(0,from), y };
  }
  // Energy that a hand gives or takes at once is not the air's work. At the very start
  // of a turn it is simply what the turn starts with.
  // The turn goes on from sample `from`. What hands did later in it, before the position
  // was moved back, never happens then, so the list ends here.
  #jump(from, y, was) {
    const { given } = this;
    this.presses = this.presses.filter(([at]) => at<=from);
    this.given = Array.from({length:from+1},(_,i) => given[Math.min(i,given.length-1)]);
    if (from) this.given[from] += y[col.kinetic]-was;
    else this.start = Float64Array.from(y);
  }
  // The energy that hands gave the wheel in this turn: in all, and up to each sample.
  get kicked() { return this.given.at(-1); }
  set kicked(energy) { this.given = [energy]; }
  // A balance starts here.
  #fresh() { this.given = [0]; this.presses = []; }
  // New walls give the sealed engine another pressure in its crankcase. What the piston did
  // against the old one, up to sample `from`, stays as it was.
  #press(was, from, moved) { const by = this.engine.rig.outside-was; if (by) this.presses.push([from,by*moved]); }
  get pressed() { return this.presses.reduce((sum,[,work]) => sum+work,0); }
  #speed(y) { return Math.sqrt(Math.max(0,2*y[col.kinetic]/this.engine.set.inertia))*60/turn; }
  // From rest, with the air at the temperatures of the walls. With no push it stands still.
  push() {
    this.#tune(this.params);
    this.start = atRest(this.engine.rig,this.engine.set,gainOf(this.params,this.params.push));
    this.loose = null;
    this.number = 1;
    this.before = 0;
    this.#fresh();
    this.whole = this.previous = null;
    this.t = 0;
    this.past = [];
    this.marks = [[0,1]]; // when each turn began
    this.recent = []; // the budgets of the last whole turns
    if (this.params.push) this.#compute();
    else this.#park();
    this.#mark();
  }
  // A hand turns the crank to where it stands at first, with fresh air in the engine.
  #park(angle = parked[this.params.drive]*turn/360) {
    this.#loosen(atRest(this.engine.rig,this.engine.set,0,angle),angle);
  }
  // Stand there, with air that has taken on the temperatures of the walls.
  standAt(angle) { this.#leave(); this.#park(angle); this.#mark(); }
  // The turn that ends here, if the wheel has moved in it, goes into the record.
  #leave() {
    const moved = this.number>1 || this.path.seconds>0;
    if (!this.loose) this.#record();
    this.before += this.loose ? this.loose.y[col.time] : this.path.seconds;
    if (moved) this.marks.push([this.before,++this.number]);
    this.t = 0;
    this.#fresh();
    this.loose = null;
  }
  // A flick of the hand, by its impulse, or to gain so many revolutions a minute.
  // A wheel that stands goes on from where it has come to rest.
  // A hand flicks the wheel the same way round every time. With the sides swapped that is
  // against the way in which the engine turns: it slows, comes to rest and goes back.
  #against(rpm) {
    if (!this.loose) {
      if (this.standing) this.#settleDown();
      else {
        const { y } = this.#here(), it = Float64Array.from(y), speed = this.#speed(y), angle = this.t*turn/4;
        this.#record(Math.min(this.turn.rows.length-1,Math.round(this.t*n/4)));
        this.before += y[col.time];
        for (const i of totals) it[i] = 0;
        this.marks.push([this.before,++this.number]);
        this.#fresh();
        this.recent = [];
        this.#loosen(it,angle);
        this.loose.speed = speed*turn/60;
      }
    }
    const { loose:w } = this, was = w.y[col.kinetic], flicked = (w.hand?.rpm ?? 0)+rpm;
    w.calm = 0;
    // From rest the air has to throw the wheel back with enough speed to go on by itself.
    // Where it would not, the hand first turns it on to where it will.
    const way = w.hand || !w.speed ? this.#springs(flicked) : 0;
    w.hand = way ? { left:way, rpm:flicked, way:-1 } : null;
    w.speed = way ? -carry*turn/60 : (w.speed && !(w.speed<0 && flicked>rpm) ? w.speed : 0)-flicked*turn/60;
    w.y[col.kinetic] = this.engine.set.inertia*w.speed**2/2;
    this.kicked += w.y[col.kinetic]-was;
    this.#show();
    this.#mark();
  }
  // How far the hand turns the wheel, in radians, before a flick from which it springs back
  // and then runs. 0 if it does so from here, or from nowhere.
  #springs(rpm) {
    const places = 24, { rig, set } = this.engine, key = JSON.stringify([this.params,this.heat,rpm]);
    const runs = angle => {
      const y = atRest(rig,set,0,angle), w = { angle, speed:-rpm*turn/60 };
      for (let i=0,rounds=0,calm=0;i<150 && calm<3;++i) {
        rock(this.engine,y,w,1/25);
        calm = w.speed ? 0 : calm+1;
        if (w.round) { w.round = false; if (++rounds>1 && w.speed>1.5*least) return true; }
      }
      return false;
    };
    if (sprung.key!==key) Object.assign(sprung,{ key, good:Array.from({length:places},(_,i) => runs(i*turn/places)) });
    const { good } = sprung, here = Math.round(this.loose.angle/turn*places), is = i => good[((i%places)+places)%places];
    if (!good.includes(true) || (is(here) && is(here-1) && is(here+1))) return 0;
    // The first place on the way with room on both sides, or else the first of all.
    const on = Array.from({length:places},(_,i) => i+1), stop = on.find(i => is(here-i) && is(here-i-1) && is(here-i+1)) ?? on.find(i => is(here-i));
    return ((this.loose.angle-(here-stop)*turn/places)%turn+turn)%turn;
  }
  kick(rpm = gainOf(this.params)) {
    if (this.engine.swapped) return this.#against(rpm);
    if (this.standing) {
      if (!this.loose) this.#settleDown();
      this.loose.calm = 0;
      this.loose.track = [this.path.at(this.path.end)];
      // Where the air would only throw the wheel back, a hand first turns it on to
      // just past dead centre, against the air, and flicks it there.
      const { angle } = this.loose, easy = parked[this.params.drive]*turn/360;
      if (Math.abs(angle-easy)>.02 && !this.#passes(rpm)) this.loose.hand = { left:(angle<easy ? easy : easy+turn)-angle, rpm:0, way:1 };
    }
    if (this.loose?.hand) {
      // More kicks on the way add to the flick.
      const { loose:w } = this, was = w.y[col.kinetic];
      w.hand.rpm += rpm;
      w.speed = carry*turn/60;
      w.y[col.kinetic] = this.engine.set.inertia*w.speed**2/2;
      this.kicked += w.y[col.kinetic]-was;
      return this.#show();
    }
    if (this.loose) {
      const was = this.loose.y[col.kinetic];
      this.loose.speed += rpm*turn/60;
      this.loose.y[col.kinetic] = this.engine.set.inertia*this.loose.speed**2/2;
      this.kicked += this.loose.y[col.kinetic]-was;
      return this.#show();
    }
    const { from, past, y } = this.#here(), { set } = this.engine;
    if (from>=n) { this.#next(); this.t = 0; return this.kick(rpm); }
    const was = y[col.kinetic], speed = this.#speed(y);
    y[col.kinetic] = set.inertia*((speed+rpm)*turn/60)**2/2;
    this.#jump(from,y,was);
    this.#compute(from,past,y);
    this.t = from*4/n;
    this.#mark();
  }
  // Whether a flick from here takes the wheel round to the start of the next turn.
  #passes(rpm) {
    const w = { angle:this.loose.angle, speed:rpm*turn/60 }, y = this.loose.y.slice();
    y[col.kinetic] = this.engine.set.inertia*w.speed**2/2;
    for (let i=0;i<90 && !w.round && w.speed>0;++i) rock(this.engine,y,w,1/30);
    return !!w.round;
  }
  // A hand on the wheel.
  stop() {
    if (this.loose) {
      this.loose.hand = null;
      this.kicked -= this.loose.y[col.kinetic];
      this.loose.speed = this.loose.y[col.kinetic] = 0;
      return this.#show();
    }
    const { from, past, y } = this.#here(), was = y[col.kinetic];
    y[col.kinetic] = 0;
    this.#jump(from,y,was);
    this.#compute(from,past,y);
    this.t = this.path.end;
  }
  // New settings act on the engine from here on. One that stands stays where it is,
  // unless it is the push that is new.
  set(params, changed) {
    if (changed.includes("drive") || changed.includes("physics")) return false;
    // At the very end of a turn it is the next one that changes.
    if (!this.loose && !this.turn.stopped && Math.round(this.t*n/4)>=n) { this.#next(); this.t = 0; }
    const { from, y } = this.#here(), resting = this.standing, speed = this.#speed(y), { inertia } = this.engine.set;
    let { past } = this.#here();
    const before = this.engine.swapped, here = this.loose ?? { y, angle:this.t*turn/4, speed:resting ? 0 : speed*turn/60 }, temperatures = this.path.at(this.t), { outside } = this.engine.rig;
    const room = (lead, angle) => { const q = geometry(this.engine.rig,lead,angle); return q.hot+q.cold; }, { lead } = this.engine.set;
    const moved = this.loose ? room(lead,this.loose.angle)-room(lead,this.loose.from.angle) : room(lead,from*turn/n)-room(lead,0);
    this.#tune(params);
    if (before!==this.engine.swapped) { this.#mirror(here,temperatures); return true; }
    if (changed.includes("push")) { this.push(); return true; }
    if (this.loose) {
      const { y, angle, speed } = this.loose;
      if (resting && (this.number===1 && !this.path.seconds)) {
        // It has not moved yet, so it starts with these settings. What hands do counts on top.
        if (changed.length) { this.#park(); this.#mark(); return true; }
      } else if (changed.includes("lead")) {
        // The cranks turn on the shaft. The air keeps its mass and its temperatures.
        const old = this.path.at(this.path.end), air = y[col.hotAir]+y[col.coldAir], q = geometry(this.engine.rig,this.engine.set.lead,angle);
        y[col.P] = 287*air/(q.hot/old.hotT+q.cold/old.coldT);
        y[col.hotAir] = y[col.P]*q.hot/(287*old.hotT);
        y[col.coldAir] = air-y[col.hotAir];
      }
      if (!changed.includes("lead")) this.#press(outside,0,moved);
      // Another wheel takes over at the same speed. A hand brings its energy, not the air.
      const was = y[col.kinetic];
      y[col.kinetic] = this.engine.set.inertia*speed**2/2;
      this.kicked += y[col.kinetic]-was;
      this.loose.calm = 0;
      this.#show();
      return true;
    }
    if (changed.includes("lead")) { this.#turnCranks(resting,y[col.kinetic]); this.#mark(); return true; }
    if (from>=n) return true;
    // Another wheel takes over at the same speed.
    const kinetic = resting ? 0 : this.engine.set.inertia*(speed*turn/60)**2/2;
    const was = y[col.kinetic], ratio = this.engine.set.inertia/inertia;
    y[col.kinetic] = kinetic;
    this.#jump(from,y,was);
    this.#press(outside,from,moved);
    // What the turn did so far keeps its speeds, so the energies there become those
    // of the new wheel. That moves the start of the turn's balance too.
    if (ratio!==1 && from) {
      const first = past[0][col.kinetic];
      this.given = this.given.map((v,i) => v+(i<from ? (ratio-1)*(past[i][col.kinetic]-first) : (1-ratio)*first));
      past = past.map(row => { const it = Float64Array.from(row); it[col.kinetic] *= ratio; return it; });
    }
    this.#compute(from,past,y);
    if (resting) this.t = this.path.end;
    this.#mark();
    return true;
  }
  // The other side is the hot one now. Nothing moves, but the two spaces swap names and
  // the angle counts the other way, so a wheel that turned on goes backwards for the model.
  #mirror({ y, angle, speed }, { hotT, coldT }) {
    const it = Float64Array.from(y), turned = (turn-angle)%turn, air = y[col.hotAir]+y[col.coldAir], q = geometry(this.engine.rig,this.engine.set.lead,turned);
    if (!this.loose) this.#record(Math.min(this.turn.rows.length-1,Math.round(this.t*n/4)));
    this.before += y[col.time];
    for (const i of totals) it[i] = 0;
    it[col.P] = 287*air/(q.hot/coldT+q.cold/hotT);
    it[col.hotAir] = it[col.P]*q.hot/(287*coldT);
    it[col.coldAir] = air-it[col.hotAir];
    it[col.slope] = -y[col.slope];
    it[col.kinetic] = this.engine.set.inertia*speed**2/2;
    this.marks.push([this.before,++this.number]);
    this.#fresh();
    this.recent = [];
    this.#loosen(it,turned);
    this.loose.speed = -speed;
    this.#show();
    this.#mark();
  }
  // Another lead moves the pistons at once. The air keeps its temperatures and spreads
  // out between the two spaces at one pressure, and the turn is worked out again from
  // its start, since its earlier part belongs to the old lead.
  // A flame or ice held to a wall, and a pad on the rim. The engine goes on from there.
  touch({ hot=this.heat.hot, cold=this.heat.cold, braked=this.braked }) {
    if (this.pad.cracked) braked = false;
    const [most,least] = limits[this.params.drive], [hotKey,coldKey] = rolesOf(this.params);
    hot = Math.round(Math.min(Math.max(0,most+scatter-this.params[hotKey]),Math.max(0,hot)));
    cold = Math.round(Math.max(Math.min(0,least-scatter-this.params[coldKey]),Math.min(0,cold)));
    if (hot===this.heat.hot && cold===this.heat.cold && braked===this.braked) return false;
    this.heat = { hot, cold };
    if (braked && !this.braked) this.padHeat = 0;
    this.braked = braked;
    return this.set(this.params,[]);
  }
  #turnCranks(resting, kinetic) {
    const { rig, set } = this.engine;
    if (resting) {
      this.start = atRest(rig,set,0);
      this.t = 0;
      this.#fresh();
      this.#compute();
      return;
    }
    const y = Float64Array.from(this.start), old = this.turn.path, air = y[col.hotAir]+y[col.coldAir], q = geometry(rig,set.lead,0), first = old.at(0);
    y[col.P] = 287*air/(q.hot/first.hotT+q.cold/first.coldT);
    y[col.hotAir] = y[col.P]*q.hot/(287*first.hotT);
    y[col.coldAir] = air-y[col.hotAir];
    y[col.kinetic] = kinetic;
    this.start = y;
    this.#fresh();
    this.#compute();
    this.t = Math.min(this.t,this.path.end);
  }
  #next() {
    this.previous = this.path;
    this.recent = [...this.recent.slice(-23),this.path.budget];
    this.#record();
    this.before += this.path.seconds;
    this.start = this.turn.after;
    this.marks.push([this.before,++this.number]);
    this.#fresh();
    // At a steady speed each turn is the one before, so there is nothing to work out.
    const { engine, whole, rows, after } = this.turn;
    if (whole && engine===this.engine && same(rows[0],after)) this.turn = {...this.turn, path:{...this.path, number:this.number}};
    else this.#compute();
  }
  // The speed through a turn, not only its mean: the wheel gains on the way out and
  // gives back on the way in. 24 points a turn follow that closely. Each point has the
  // columns of `traced`: the powers in watts at that moment, and the share of the heat
  // of the whole turn that left as electricity.
  #through(last) {
    const { rows } = this.turn, { rig, set } = this.engine, out = [], { heatIn, electric } = this.path.budget;
    const volume = i => { const q = geometry(rig,set.lead,i*turn/n); return q.hot+q.cold; };
    const share = heatIn>0 ? Math.min(1,Math.max(0,electric/heatIn)) : 0;
    const point = i => {
      const a = Math.max(0,i-1), b = Math.min(rows.length-1,i+1), time = rows[b][col.time]-rows[a][col.time];
      const power = name => time>0 ? (rows[b][col[name]]-rows[a][col[name]])/time : 0;
      const work = time>0 ? power("gasWork")-rig.outside*(volume(b)-volume(a))/time : 0, friction = power("rubbed"), coil = power("coil"), electricity = power("electric");
      out.push([this.before+rows[i][col.time],this.#speed(rows[i]),power("heatIn"),power("heatOut"),work,friction,coil,electricity,work-friction-coil-electricity,share]);
    };
    for (let i=0;i<last;i+=n/24) point(i);
    point(last);
    return out;
  }
  #record(last = this.turn.rows.length-1) {
    this.past.push(...this.#through(last));
    // After very many turns keep only the ends of every swing in the older half,
    // so that each stays as wide as it was.
    if (this.past.length>80000) this.past = [...thinned(this.past.slice(0,40000),1000),...this.past.slice(40000)];
  }
  // The columns of `traced` since the push, up to now.
  get history() {
    if (this.loose) return [...this.past,[this.before+this.loose.y[col.time],Math.abs(this.loose.speed)*60/turn,...(this.loose.speed ? this.past.at(-1)?.slice(2) ?? traced.slice(2).map(() => 0) : traced.slice(2).map(() => 0))]];
    const last = this.turn.rows.length-1, now = Math.min(last,Math.round(this.t*n/4)), still = this.standing;
    const list = [...this.past,...this.#through(still ? last : now)];
    if (still) list.push([list.at(-1)[0],...traced.slice(1).map(() => 0)]);
    return list;
  }
  // A change starts a new curve. The piston draws it until it has been round once.
  #mark() { this.changed = { number:this.number, t:this.t }; }
  trace() {
    if (this.loose) {
      const { track } = this.loose, last = track.length-1;
      return last>0 && this.loose.calm<=3 ? [{ path:{ at:t => track[Math.round(last*t/4)] }, from:0, to:4 }] : null;
    }
    const { number, t } = this.changed, turns = this.number-number;
    if (this.stalled ? turns>1 : turns>1 || (turns===1 && this.t>=t)) return null;
    if (!turns) return [{ path:this.path, from:Math.min(t,this.t), to:this.t }];
    return [{ path:this.previous, from:t, to:4 },{ path:this.path, from:0, to:this.t }];
  }
  // So many seconds of the engine's own time.
  get turns() { return this.number-1+(this.loose ? this.loose.angle/turn : this.t/4); }
  run(seconds) {
    // In short steps too while the bulb takes power, as that can change quickly.
    for (;seconds>.1 && this.power>.2*bulbMelts[this.params.drive];seconds-=.1) this.run(.1);
    this.#light(seconds);
    // With the brake on, in short steps, since its grip changes as it warms.
    for (;this.braked && seconds>1e-9;) {
      const by = Math.min(seconds,.04);
      this.#rub(by);
      this.coolPad(by);
      seconds -= by;
      if (this.pad.T>=this.pad.limit) { this.pad.cracked = this.pad.T; this.braked = false; this.set(this.params,[]); }
      else if (Math.abs(padGrip(this.pad.T)-this.gripped)>.01) this.set(this.params,[]);
    }
    if (!(seconds>1e-9)) return;
    this.#go(seconds);
    this.coolPad(seconds);
  }
  // Without a load the wheel has run away in the meantime, and would melt the next bulb at
  // once. So it goes back to the speed that it had.
  newBulb() {
    const { rpm } = this.bulb;
    this.bulb = { T:ambient, melted:0 };
    this.set(this.params,[]);
    const { from, past, y } = this.#here(), was = y[col.kinetic], now = this.#speed(y); // rpm
    if (this.loose || this.standing || !(rpm<now)) return;
    y[col.kinetic] *= (rpm/now)**2;
    this.#jump(from,y,was);
    this.#compute(from,past,y);
  }
  // The electric power of this turn, in watts.
  get power() { const { seconds, budget } = this.path; return this.loose || this.standing || !(seconds>0) ? 0 : budget.electric/seconds; }
  #light(seconds) {
    const { bulb } = this, end = bulb.melted ? ambient : ambient+(bulbLimit-ambient)*this.power/bulbMelts[this.params.drive];
    bulb.T = end+(bulb.T-end)*Math.exp(-seconds/4);
    if (bulb.T>=bulbLimit && !bulb.melted) { bulb.melted = bulb.T = bulbLimit; bulb.rpm = this.path.meanRpm; this.set(this.params,[]); }
  }
  newPad() { this.pad = { T:ambient, limit:padLimit+scatter*(2*Math.random()-1), cracked:0 }; }
  coolPad(seconds) { this.pad.T = ambient+(this.pad.T-ambient)*Math.exp(-seconds/15); }
  #rub(seconds) {
    const from = this.turns;
    this.#go(seconds);
    // The pad has the same torque at any speed, so its heat is that times the angle.
    let by = Math.abs(this.turns-from);
    if (this.loose && by>.5) by = Math.abs(1-by); // it swung back over the start of a turn
    const heat = this.engine.set.brake*turn*by;
    this.padHeat += heat;
    this.pad.T += heat/padCapacity[this.params.drive];
  }
  // What the pad turns to heat now, in watts.
  get padPower() { return this.braked ? this.engine.set.brake*this.path.at(this.t).rpm*turn/60 : 0; }
  // From a turn in which the wheel has stopped to a wheel that stands there.
  #settleDown() {
    const { rows } = this.turn, y = Float64Array.from(rows.at(-1)), angle = this.path.end*turn/4;
    this.#record();
    y[col.kinetic] = 0;
    this.#loosen(y,angle,{ kinetic:rows[0][col.kinetic], angle:0 });
  }
  #go(seconds) {
    if (this.loose) return this.#rock(seconds);
    // All of the time passes, however many turns that takes.
    while (true) {
      const now = this.path.at(this.t).seconds, left = this.path.seconds-now;
      if (seconds<left) {
        let low = this.t, high = this.path.end;
        const goal = now+seconds;
        for (let j=0;j<24;++j) { const mid = (low+high)/2; if (this.path.at(mid).seconds<goal) low = mid; else high = mid; }
        this.t = (low+high)/2;
        return;
      }
      seconds -= left;
      if (this.stalled) {
        // The wheel has come to a stop there. Now the air may push it on or back.
        this.#settleDown();
        return this.#rock(seconds);
      }
      this.#next();
      this.t = 0;
    }
  }
  // On to the speed that it keeps, or to where it stops.
  settle(most=4000) {
    let steady = 0; // turns in a row
    for (let i=0;i<600 && this.loose && !this.idle;++i) this.run(.1);
    for (let i=0;i<most && !this.stalled && !this.loose;++i) {
      const before = this.path.meanRpm, { seconds } = this.path;
      // The bulb and the pad have that time too. Stop shortly before a bulb melts, which
      // is not to be missed.
      this.#light(seconds);
      this.coolPad(seconds);
      if (this.bulb.T>.9*bulbLimit && this.power>bulbMelts[this.params.drive]) break;
      this.#next();
      steady = Math.abs(this.path.meanRpm-before)<4e-6*before ? steady+1 : 0;
      if (steady>12) break;
    }
    this.changed = { number:-1, t:0 };
    this.t = this.loose || this.stalled ? this.path.end : 0;
  }
  // An engine that never left rest has no turn to be a part of.
  seek(t) { this.t = this.loose ? this.path.end : Math.min(t,this.path.end); }
  advance(by) { this.seek(this.t+by); }
  frame() {
    const leg = Math.min(3,Math.floor(this.t));
    return { path:this.path, gas:this.path.at(this.t), t:this.t, leg, kind:this.path.kinds[leg], live:this, whole:this.stalled || this.loose ? this.whole : null, trace:this.trace() };
  }
}

// Torque of the air at a few steady speeds, for the plot of the balance.
// `hands` is what they do to it now: the heat on each wall in K, and the torque of a pad.
function torques(p, speeds, { hot = 0, cold = 0, brake = 0 } = {}) {
  const engine = engineOf(p), { set } = engine;
  Object.assign(set,{ hot:set.hot+hot, cold:set.cold+cold, brake, braked:brake>0 });
  // Once the air brakes the wheel it does so at every higher speed too.
  let braking = false;
  return speeds.map(rpm => { const drag = resistance(engine.rig,engine.set,rpm*turn/60);
    const air = braking ? 0 : held(engine,rpm,{n:90}).gasWork/turn;
    braking ||= air<0;
    return { rpm, air:Math.max(0,air), friction:drag.friction, generator:drag.electric+drag.coil }; });
}

// Where an engine runs. For each value across, cool a running engine step by step
// until it stops: that is the coolest it runs at. Then look for the coolest wall at
// which the push gets it going from rest. Work is cut up, so that the page stays quick.
// How many kicks in quick succession start this engine from rest, at the angle where it
// stands at first or at another one: 1 to 6, or 0 if
// none of these do. Between two kicks there is a fifth of a second.
function kicksNeeded(p, makeIdeal, angle) {
  const rpm = gainOf(p);
  for (const count of [1,2,3,4,5,6]) {
    const live = new LiveEngine({...p,push:0},makeIdeal);
    if (angle!==undefined) live.standAt(angle);
    live.kick(rpm);
    for (let i=1;i<count;++i) { live.run(.2); live.kick(rpm); }
    // Long enough to tell a wheel that runs down from one that settles.
    const turns = live.number+400;
    let before = 0, same = 0;
    // Its first turn is followed in time, until it comes round or comes to rest.
    for (let i=0;i<100 && live.loose && !live.idle;++i) live.run(.1);
    while (!live.loose && !live.stalled && live.number<turns && same<12) {
      live.run(live.path.seconds);
      same = Math.abs(live.path.meanRpm-before)<4e-4*before ? same+1 : 0;
      before = live.path.meanRpm;
    }
    if (!live.loose && !live.stalled) return count;
  }
  return 0;
}
function outcome(engine, y, turns=800) {
  // At its peak the speed stands still for a moment too, so look back a few turns.
  const back = 12, past = [];
  for (let i=0;i<turns;++i) {
    const { totals, stopped } = revolve(engine,y,{keep:false,n:90});
    if (stopped!==null) return 0;
    const now = 60/totals.time;
    if (i>=back && Math.abs(now-past[i-back])<8e-4*now && Math.abs(now-past[i-back/2])<4e-4*now) return now;
    past.push(now);
  }
  return past.at(-1);
}
// Which setting an axis of the map stands for: one of the lab, or the hotter or colder side.
const mapKeyOf = (p, name) => name==="hotT" ? rolesOf(p)[0] : name==="coldT" ? rolesOf(p)[1] : name;
// Whether more of it helps the engine, 1, or less of it, −1. A lead has no such order.
const mapSense = name => ["load","friction","coldT"].includes(name) ? -1 : 1;
// For each of `values` of the setting `across`, the speeds at `levels` of the setting `up`,
// and the limits of `up` at which the engine starts and keeps going. Where it never does,
// these are infinitely far away.
class RunningMap {
  constructor(p, across, values, levels, up = "hotT") {
    Object.assign(this,{ across, values, levels, up, sense:mapSense(up), columns:[] });
    this.job = this.#work(p);
  }
  get done() { return this.columns.length===this.values.length; }
  get share() { return this.columns.length/this.values.length; }
  *#work(p) {
    const { up, across, levels, sense } = this, [hot,cold] = rolesOf(p), best = sense>0 ? levels.toReversed() : levels, never = sense*Infinity;
    for (const value of this.values) {
      const speeds = [], given = level => { const it = { ...p, [mapKeyOf(p,across)]:value, [mapKeyOf(p,up)]:level }; it[hot] = Math.max(it[hot],it[cold]); return it; }, at = level => engineOf(given(level));
      const first = at(best[0]), y = atRest(first.rig,first.set,first.rig.rated);
      let keep = never, dead = false;
      for (const level of best) {
        if (!dead) {
          // The air that has leaked stays out. Only the setting changes.
          const before = Float64Array.from(y), rpm = outcome(at(level),y);
          speeds.push(rpm);
          if (rpm) keep = level;
          else {
            dead = true;
            for (let i=0,low=level;i<5 && Number.isFinite(keep);++i) {
              const mid = (low+keep)/2, z = Float64Array.from(before);
              if (outcome(at(mid),z)) { keep = mid; before.set(z); } else low = mid;
            }
          }
          yield;
        } else speeds.push(0);
      }
      if (sense>0) speeds.reverse();
      let low = best.at(-1), high = best[0], start = never;
      const goes = level => { const q = given(level), e = engineOf(q); return outcome(e,atRest(e.rig,e.set,gainOf(q)))>0; };
      if (goes(low)) start = low;
      else if (goes(high)) {
        for (let i=0;i<7;++i) { const mid = (low+high)/2; if (goes(mid)) high = mid; else low = mid; yield; }
        start = high;
      }
      this.columns.push({ value, speeds, keep:sense>0 ? Math.min(keep,start) : Math.max(keep,start), start });
      yield;
    }
  }
  work(milliseconds) {
    const until = performance.now()+milliseconds;
    while (!this.done && performance.now()<until) this.job.next();
  }
}

return {flick, impulseOf, gainOf, settingKeys, isSwapped, rolesOf, engineOf, scatter, limits, parked, bulbLimit, padLimit, padGrip, traced, swings, LiveEngine, torques, kicksNeeded, mapKeyOf, mapSense, RunningMap};
})();
// labs/kit/define.js
const module6 = (() => {
// Adapted from QMKit demos/kit/define.js, MIT © 2026 Tony Yan. See THIRD_PARTY_NOTICES.md and tools/from-qmkit.mjs.
/**
 * A setting on a slider: `[least, most, step]`, then its starting value.
 *   text(value, params)   how its value reads, "4.5" by default
 *   off(params)           true while it means nothing, so that a control for it is greyed out
 *   when(params)          false while it does not apply, so that there is no control for it
 *   look: true            it changes only what is drawn, never the simulation
 *   limits(params)        [least, most] for now, where another setting leaves only a part of the range
 */
const range = (label, [min, max, step], value, more = {}) => ({ kind: "range", label, min, max, step, value, text: String, ...more });

/**
 * A setting picked from a few: `[[value, words], …]`, then its starting value. Takes `off`, `when` and `look` as a slider does, and
 * `brings(value)`: other settings that start anew with each pick, by name.
 */
const choice = (label, options, value, more = {}) => ({
  kind: "choice", label, options, value, ...more, text: (v) => options.find(([o]) => o === v)?.[1] ?? String(v),
});

/** Checks a demo's parts when it is written rather than when it is first drawn, and fills in what may be left out. */
function define(demo) {
  for (const need of ["name", "title", "params", "clock", "simulate", "pictures"]) {
    if (!demo[need]) throw new TypeError(`lab ${demo.name ?? "with no name"}: it needs ${need}`);
  }
  if (!demo.pictures.stage) throw new TypeError(`lab ${demo.name}: one of its pictures must be called stage`);
  for (const [name, p] of Object.entries(demo.params)) {
    if (settleOne(demo, name, p.value) !== p.value) throw new TypeError(`lab ${demo.name}: ${name} cannot start at ${p.value}`);
  }
  return Object.freeze({ readings: frame => frame, ...demo, backends: ["js"] });
}

function settleOne(demo, name, given) {
  const p = Object.hasOwn(demo.params, name) && demo.params[name];
  const wrong = (why) => new RangeError(`lab ${demo.name}: ${name} ${why}`);
  if (!p) throw wrong(`is not one of its settings, which are ${Object.keys(demo.params).join(", ")}`);
  if (p.kind === "range") {
    const v = Number(given);
    if (given === "" || !Number.isFinite(v)) throw wrong(`must be a number, not "${given}"`);
    return Math.min(Math.max(p.whole ? Math.round(v) : v, p.min), p.max);
  }
  const found = p.options.find(([o]) => String(o) === String(given));
  if (found) return found[0];
  // Between numbers, as when a slide moves from one to the next, anything within their range will do, but for sizes of a grid and the like.
  const all = p.options.map(([o]) => o);
  const v = Number(given);
  if (p.whole && given !== "" && Number.isFinite(v)) return all.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
  if (all.every((o) => typeof o === "number") && given !== "" && Number.isFinite(v)) return Math.min(Math.max(v, Math.min(...all)), Math.max(...all));
  throw wrong(`can be ${all.join(", ")}, not "${given}"`);
}

const defaults = (demo) => Object.fromEntries(Object.entries(demo.params).map(([k, p]) => [k, p.value]));

/** `given` on top of `from`: names checked, text turned into numbers, and numbers kept in range. */
function settle(demo, given = {}, from = defaults(demo)) {
  const all = Object.entries(given).filter(([, value]) => value !== undefined).map(([name, value]) => [name, settleOne(demo, name, value)]);
  // What a new pick brings goes first, so that a setting given with it stands.
  const brought = all.map(([name, value]) => (value === from[name] ? {} : demo.params[name].brings?.(value)));
  const out = Object.assign({ ...from }, ...brought, Object.fromEntries(all));
  if (Object.keys(demo.params).some((name) => !(name in out))) return out; // one by itself, whose limits nobody knows yet
  for (const [name, { limits }] of Object.entries(demo.params)) {
    if (!limits) continue;
    const [min, max] = limits(out);
    out[name] = Math.min(Math.max(out[name], min), max);
  }
  return out;
}

return {range, choice, define, defaults, settle};
})();
// js/entropy.js
const module7 = (() => {
// Stars and bars. Keep integer multiplicities exact until taking logs or ratios.
function multiplicity(n,q) {
  if (!Number.isSafeInteger(n) || n<1 || !Number.isSafeInteger(q) || q<0) throw new RangeError("Invalid oscillator or quantum count");
  let count = 1n;
  for (let i=1;i<=Math.min(n-1,q);i++) count = count*BigInt(n+q-i)/BigInt(i);
  return count;
}

// Two identical Einstein solids, energy measured above the zero-point level.
// Temperature is kB T/ε from the *forward* entropy difference for solid A.
function einstein(n,total,a) {
  if (n<2 || n>128 || total>512) throw new RangeError("Outside the Einstein solid settings");
  const omega = multiplicity(n,a)*multiplicity(n,total-a);
  const probability = Number(omega)/Number(multiplicity(2*n,total));
  return {probability, entropy:Math.log(Number(omega)), temperature:1/Math.log1p((n-1)/(a+1))};
}

// Leading entropy per oscillator S/(N kB) in the thermodynamic limit at q/N = u.
function largeSolid(u) {
  return (1+u)*Math.log1p(u) - (u===0 ? 0 : u*Math.log(u));
}

// Uniformly shuffled bars and stars at a given total, including empty sites.
function prepare(n,q,random) {
  const sites = Array(n).fill(0);
  for (let i=0; q;) {
    if (random() < q/(q+n-1-i)) {
      sites[i]++;
      q--;
    } else i++;
  }
  return sites;
}

const sum = xs => xs.reduce((a,b)=>a+b,0);
const integers = (xs,length,max) => Array.isArray(xs) && xs.length===length
  && xs.every(x=>Number.isSafeInteger(x) && x>=0 && x<=max);
const copyMove = move => move && {donor:move.donor, indices:[...move.indices], step:move.step};

// Pick an ordered cross-solid pair uniformly. If the donor is empty, retain
// the state and count that attempt too. This makes each move and its reverse
// equally likely, so the walk samples the uniform microcanonical ensemble.
function exchange({n,share},{random}) {
  const total = 2*n, initial = Math.round(total*share/100);
  const splits = Array.from({length:total+1},(_,a)=>einstein(n,total,a));
  let counts = splits.map(()=>0);
  let sites = [prepare(n,initial,random), prepare(n,total-initial,random)];
  let a = initial, steps = 0, last = null;
  function attempt() {
    const donor = +(random()<.5), i = Math.floor(random()*n), j = Math.floor(random()*n);
    if (sites[donor][i]) {
      sites[donor][i]--;
      sites[1-donor][j]++;
      a += donor ? 1 : -1;
      last = { donor, indices:donor ? [j,i]:[i,j], step:steps+1 };
    }
    counts[a]++;
    steps++;
  }
  return {
    t:0,
    save() {
      return {t:this.t,sites:sites.map(row=>[...row]),counts:[...counts],last:copyMove(last)};
    },
    load(data) {
      if (!data) return false;
      const {t,sites:rows,counts:visits,last:move} = data;
      if (!Number.isSafeInteger(t) || t<0 || !Array.isArray(rows) || rows.length!==2
          || !rows.every(row=>integers(row,n,total)) || !integers(visits,total+1,t)
          || sum(visits)!==t) return false;
      const q = sum(rows[0]);
      if (q+sum(rows[1])!==total) return false;
      // Rejected attempts since the last transfer all count at the current split.
      if (move===null) {
        if (q!==initial || visits[q]!==t) return false;
      } else {
        if (!move) return false;
        const {donor,indices,step} = move;
        if ((donor!==0 && donor!==1) || !integers(indices,2,n-1)
            || !Number.isSafeInteger(step) || step<1 || step>t
            || !rows[1-donor][indices[1-donor]] || visits[q]<t-step+1) return false;
        const prior = q+(donor ? -1:1);
        if (Math.abs(prior-initial)>step-1 || (step>1 && !visits[prior])) return false;
      }
      sites = rows.map(row=>[...row]);
      counts = [...visits];
      a = q;
      last = copyMove(move);
      this.t = steps = t;
      return true;
    },
    advance(by) {
      this.t += by;
      while (steps<Math.floor(this.t+1e-8)) attempt();
    },
    frame() {
      return {t:this.t,n,total,initial,a,b:total-a,splits,counts:[...counts],
        steps, sites:sites.map(row=>[...row]), last};
    },
  };
}

return {multiplicity, einstein, largeSolid, exchange};
})();
// labs/space.js
const module8 = (() => {
// The camera looks towards the centre of a bounding sphere. Screen y
// points down. The two projections share the same axes and target.
const rad = Math.PI/180;
const isoPitch = Math.atan(1/Math.SQRT2)/rad;
const round = x => Math.round(100*x)/100; // much quicker than toFixed
const ink="var(--ink)";
const soft="var(--soft)";
const paper="var(--paper)";
const wall="var(--trough)";
const hot="var(--accent)";
const cold="var(--blue)";
const repeat = (n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join("");
const samples = (n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
// A number that keeps its room while it changes: figure spaces, as wide as a digit
// of a font with equal digits, stand where it has none.
const room = (value, places) => String(value).padStart(places,"\u2007");
const rpmText = (rpm, places=4) => room(Math.round(rpm),places)+" rpm";
const label = (x,y,value,colour=ink,size=19,anchor="middle") =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}" text-anchor="${anchor}">${value}</text>`;
const stroke = (d,colour,width=2,fill="none",attr="") =>
  `<path d="${d}" fill="${fill}" stroke="${colour}" stroke-width="${width}" ${attr}/>`;
const add = (p,q) => p.map((x,i)=>x+q[i]);
const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function cameraState(yaw=0,pitch=0,perspective=true,free=false) {
  const angle = n=>Number.isFinite(+n) ? Math.round(+n) : 0;
  return {yaw:angle(yaw)%360, pitch:Math.min(54,Math.max(-124,angle(pitch))),perspective,free};
}
// Straight from the side, in parallel. The Flat view of a machine with solid parts.
const sideOn = { yaw:0, pitch:0, perspective:false, free:false, flat:true };
// All non-flat views, including the zero-angle pose, use one scene.
// `solid` says that Flat is drawn with the same parts.
function projectionCamera(depth,camera,solid=false) {
  return depth ? camera ?? cameraState(0,0,false) : solid ? sideOn : undefined;
}
function basis(camera, azimuth=45) {
  const a=camera.flat ? 0 : (azimuth+camera.yaw)*rad, b=camera.flat ? 0 : (isoPitch+camera.pitch)*rad;
  const c=Math.cos(a), s=Math.sin(a), v=Math.sin(b), u=Math.cos(b);
  return [[c,-s,0],[s*v,c*v,-u],[s*u,c*u,v]];
}

// Project the actual circles, including a tapered bore viewed end-on.
// The silhouette is the convex hull of its two projected rims.
function hull(points) {
  const cross = (a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  function half(list) {
    const out=[];
    for (const p of list) {
      while (out.length>1 && cross(out.at(-2),out.at(-1),p)<=0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  }
  points.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  return half(points).concat(half(points.reverse()));
}
function circle(p,axis,r,start=0,end=2*Math.PI) {
  return samples(36,f=>{
    const a=start+(end-start)*f, u=r*Math.cos(a), v=r*Math.sin(a);
    return add(p,axis===0 ? [0,u,v] : axis===1 ? [u,0,v] : [u,v,0]);
  });
}
const path = pts=>"M"+pts.map(([x,y])=>round(x)+" "+round(y)).join("L");

function scene(camera,centre,distance,azimuth=45) {
  const [right,down,eye]=basis(camera,azimuth);
  function local(p) {
    const q=p.map((x,i)=>x-centre[i]);
    return [dot(right,q),dot(down,q),dot(eye,q)];
  }
  function raw(p) {
    const [x,y,z]=local(p);
    const k=camera.perspective ? distance/(distance-z) : 1;
    return [x*k,y*k];
  }
  let ox=255,oy=156,zoom=1;
  // Fit fixed bounds, never the current moving pose.
  function fit(points, width=476,height=226, cx=255,cy=156) {
    const pts=points.map(raw), x=pts.map(p=>p[0]), y=pts.map(p=>p[1]);
    const l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y);
    // From the side everything stands level, so leave more room for the words above and below.
    zoom=Math.min(width/(r-l),(camera.flat ? .9 : 1)*height/(b-t));
    ox=cx-zoom*(l+r)/2;
    oy=cy-zoom*(t+b)/2;
  }
  const pt=p=>raw(p).map((u,i)=>round((i ? oy : ox)+zoom*u));
  const line=(pts,colour,width,fill,attr)=>stroke(path(pts.map(pt)),colour,width,fill,attr);
  const ring=(p,axis,r,colour=soft,width=1.6,fill,attr)=>line(circle(p,axis,r),colour,width,fill,attr);
  function tube(a,b,axis,r,R=r,tone=soft,fill=wall,opacity=.38) {
    const points=[...circle(a,axis,r),...circle(b,axis,R)].map(pt);
    return stroke(path(hull(points))+"Z",tone,1.7,fill,`fill-opacity="${opacity}"`)+
      ring(a,axis,r,tone,1.2)+ring(b,axis,R,tone,1.2);
  }
  // The same between any two points, for a cylinder that lies at an angle.
  function barrel(a,b,r,tone=soft,fill=wall,opacity=.38,near) {
    const d=b.map((x,i)=>x-a[i]), n=Math.hypot(...d), u=d.map(x=>x/n);
    const v=Math.abs(u[1])<.9 ? [0,1,0] : [1,0,0];
    const e=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], m=Math.hypot(...e), p=e.map(x=>x/m);
    const q=[u[1]*p[2]-u[2]*p[1],u[2]*p[0]-u[0]*p[2],u[0]*p[1]-u[1]*p[0]];
    const loop=o=>samples(36,f=>o.map((x,i)=>x+r*(Math.cos(2*Math.PI*f)*p[i]+Math.sin(2*Math.PI*f)*q[i])));
    const A=loop(a), B=loop(b), front=dot(eye,u)>0;
    return stroke(path(hull([...A,...B].map(pt)))+"Z",tone,1.7,fill,`fill-opacity="${opacity}"`)+
      line(front ? A : B,tone,1.2,near && opacity===1 ? "none" : undefined,near ? 'opacity="0"' : "")+line(front ? B : A,tone,1.4,near);
  }
  function pin(p,r=4,tone=paper) {
    const [x,y]=pt(p);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${tone}" stroke="${ink}" stroke-width="1.6"/>`;
  }
  function flow(points,tone,t,width=3) {
    return line(points,tone,width+3,"none",'opacity=".22"')+
      line(points,tone,width,"none",`stroke-dasharray="3 12" stroke-dashoffset="${round(-60*t)}"`);
  }
  // Screen-space arrowheads stay legible when a flow is foreshortened.
  function arrow(from,to,tone,size=8) {
    const [x,y]=pt(from), [u,v]=pt(to);
    const len=Math.hypot(u-x,v-y);
    if (len<3) return "";
    const a=round(Math.atan2(v-y,u-x)/rad);
    return `<path d="M-${size} -${size*.65}L0 0L-${size} ${size*.65}" transform="translate(${u} ${v}) rotate(${a})" fill="none" stroke="${tone}" stroke-width="3"/>`;
  }
  function order(parts) {
    return parts.sort(([p],[q])=>local(p)[2]-local(q)[2]).map(([,svg])=>svg).join("");
  }
  function band(points) {
    const projected=points.map(pt), xs=projected.map(p=>p[0]), ys=projected.map(p=>p[1]);
    const x=round(Math.min(...xs)-7), y=round(Math.min(...ys)-7);
    return `<rect class="stage-band" x="${x}" y="${y}" width="${round(Math.max(...xs)-x+7)}" height="${round(Math.max(...ys)-y+7)}"
      rx="9" fill="currentColor" fill-opacity=".09" stroke="currentColor" stroke-opacity=".45" stroke-width="1.5" pointer-events="none"/>`;
  }
  function unit(i,active,body,tone=hot,bounds) {
    return `<g class="plant-unit${i===active?" active":""}" data-leg="${i}" style="cursor:pointer" color="${i===active?tone:soft}">${i===active && bounds ? band(bounds):""}${body}</g>`;
  }
  // Invert the ray through a screen point on a coordinate plane. Wheel
  // and piston gestures therefore use the displayed perspective geometry.
  function hit(x,y,axis,value) {
    const start=centre.map((n,i)=>n+((x-ox)*right[i]+(y-oy)*down[i])/zoom);
    const ray=eye.map((n,i)=>n-(camera.perspective ? (start[i]-centre[i])/distance : 0));
    if (Math.abs(ray[axis])<.025) return null;
    return start.map((n,i)=>n+ray[i]*(value-start[axis])/ray[axis]);
  }
  // Towards the camera from a point. The rays are parallel unless the view has perspective.
  const toward=p=>camera.perspective ? eye.map((n,i)=>n*distance+centre[i]-p[i]) : eye;
  const depth=p=>local(p)[2];
  return { fit,pt,line,ring,tube,barrel,pin,order,unit,flow,arrow,hit,eye,right,down,toward,depth,zoom:()=>zoom,parallel:!camera.perspective };
}

return {isoPitch, round, ink, soft, paper, wall, hot, cold, repeat, samples, room, rpmText, label, stroke, add, cameraState, sideOn, projectionCamera, basis, hull, circle, scene};
})();
// labs/stat-axes.js
const module9 = (() => {
// Common coordinates for the statistical mechanics plots, in SVG units.
const { label, stroke, hot, ink, soft, round } = module8;

const ticks = ([a,b]) => Array.from({length:5},(_,i)=>a+(b-a)*i/4);
const tick = v => String(+v.toPrecision(4)).replace("-", "−");
// The numbers that a plot draws, in its own units: run `draw` and note every curve and
// point that goes through these axes. Null if it draws no curve.
let noted = null;
// A plot without these axes says its numbers itself: `table` gives { columns, rows }.
const noteTable = table => { noted?.push({ curves:[], table:table() }); };
function plotted(draw) {
  noted = [];
  const all = noted;
  try { draw(); } finally { noted = null; }
  const drawn = all.find(plot => plot.table || plot.curves.length);
  if (!drawn) return null;
  if (drawn.table) return drawn.table;
  const plain = label => label.replace(/<[^>]*>/g,"").replace(" · 0 = latest","");
  return { columns:["curve",plain(drawn.xlabel),plain(drawn.ylabel)], rows:[...drawn.curves.flatMap((points,i) => points.map(([x,y]) => [i+1,x,y])),...drawn.dots.map(([x,y]) => ["point",x,y])] };
}
function axes({x:xs,y:ys,xlabel,ylabel,xticks=ticks(xs),yticks=ticks(ys),title="",value="",xtickLabel=tick,ytickLabel=tick}) {
  const x = v => round(79+410*(v-xs[0])/(xs[1]-xs[0]));
  const y = v => round(258-218*(v-ys[0])/(ys[1]-ys[0]));
  const grid = label(8,22,title,ink,18,"start")+label(502,22,value,soft,18,"end")
    + xticks.map(v=>stroke("M"+x(v)+" 40V258","var(--grid)",1)+label(x(v),279,xtickLabel(v),soft,16)).join("")
    + yticks.map(v=>stroke("M79 "+y(v)+"H489","var(--grid)",1)+label(70,y(v)+5,ytickLabel(v),soft,16,"end")).join("")
    + stroke("M79 40V258H489","var(--edge)",1.4)
    + label(284,307,xlabel,ink,18)
    + '<g transform="translate(16 149) rotate(-90)">'+label(0,0,ylabel,ink,18)+'</g>';
  const note = noted && { xlabel:String(xlabel), ylabel:String(ylabel), curves:[], dots:[] };
  if (note) noted.push(note);
  const curve = (points,colour=hot,width=3,attr="") => points.length
    ? (note?.curves.push(points),stroke)("M"+points.map(([a,b])=>x(a)+" "+y(b)).join("L"),colour,width,"none",attr) : "";
  const dot = (a,b,colour=hot,r=5) =>
    (note?.dots.push([a,b]),"")+`<circle cx="${x(a)}" cy="${y(b)}" r="${r}" fill="${colour}" stroke="var(--paper)" stroke-width="1.5"/>`;
  return {x,y,grid,curve,dot};
}

// Once the plot starts scrolling, keep tick labels stationary and put
// the newest recorded sample at zero. Scrubbing leaves that origin fixed.
function timeAxis([lo,hi],xlabel) {
  const xticks = Array.from({length:7},(_,i)=>lo+(hi-lo)*i/6);
  return { x:[lo,hi], xticks, xlabel:lo>0 ? xlabel+" · 0 = latest" : xlabel,
    xtickLabel:v=>tick(round(lo>0 ? v-hi : v)) };
}

return {noteTable, plotted, axes, timeAxis};
})();
// labs/entropy.js
const module10 = (() => {
const { define, range, choice } = module6;
const { exchange, largeSolid, multiplicity } = module7;
const { axes } = module9;
const { ink, soft, hot, cold, paper, label, stroke, round } = module8;

function circle(x,y,r,fill,colour,width=2,opacity=1) {
  return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${fill}" stroke="${colour}" stroke-width="${width}" fill-opacity="${opacity}"/>`;
}

const temp = s => s.temperature.toFixed(2);
function stage({n,a,b,sites,splits,last,t,params}) {
  const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n/cols);
  const gap = Math.min(60,182/cols);
  const marks = [];
  const cells = sites.map((lattice,side)=>{
    const x = side ? 402:108, colour = side ? cold:hot, q = side ? b:a;
    let body = "";
    for (let i=0;i<n;i++) {
      const row = Math.floor(i/cols), length = Math.min(cols,n-row*cols);
      const u = x+(i%cols-(length-1)/2)*gap, v = 136+(row-(rows-1)/2)*gap;
      const count = lattice[i];
      if (last && i===last.indices[side]) {
        marks[side] = [u,v];
        body += circle(u,v,gap*.48,"none",ink,2);
      }
      const r = gap*.36;
      body += count ? circle(u,v,r,colour,colour,1.5,Math.min(.8,.14+count*.12))
        +label(u,v+Math.min(7,gap*.19),count,ink,Math.min(22,gap*(count>9?.52:.62)))
        : circle(u,v,r*.72,paper,"var(--edge)",1.5);
    }
    return label(x,24,(side ? "B":"A")+" · "+q+(q===1 ? " quantum":" quanta"),colour,22)
      +`<rect x="${x-99}" y="37" width="198" height="198" rx="7" stroke="${colour}" stroke-width="1.7" fill="${colour}" fill-opacity=".035"/>`
      +body+label(x,264,"S/kB = "+Math.log(Number(multiplicity(n,q))).toFixed(2),ink,21)
      +label(x,295,"kBT/ε = "+temp(splits[q]),soft,20);
  });
  let bridge = label(255,142,"Start",soft,18);
  if (last) {
    const {donor} = last, colour = donor ? cold:hot;
    bridge = label(255,109,"Last",soft,18)
      +stroke(donor ? "M284 136H226l9 -8m-9 8 9 8" : "M226 136H284l-9 -8m9 8 -9 8",colour,3)
      +label(255,175,"1 ε",ink,19);
    const f = (t-last.step)*1.5;
    if (params?.speed==="slow" && f>=0 && f<1) {
      const pos = k => (1-f)*marks[donor][k]+f*marks[1-donor][k];
      bridge += circle(pos(0),pos(1),7,colour,paper,2);
    }
  }
  return cells.join("")+bridge;
}

const scale = (q,total) => 100*q/total;

function probability({a,n,total,splits,counts,steps}) {
  // The calibration stays fixed as observations arrive. Arrows mark early
  // bars above the displayed range, whose height would hide the exact curve.
  const top = 5*Math.ceil(30*splits[n].probability);
  const {x,y,grid,curve,dot} = axes({x:[0,100], y:[0,top], xlabel:"Share of energy in A (%)",
    ylabel:"Probability (%)",title:"A · "+a+" of "+total+" quanta",value:steps+" attempts"});
  let bars = "";
  const width = 410/total*.78;
  for (let i=0;i<=total;i++) {
    if (!counts[i]) continue;
    const h = counts[i]/steps*100, u = x(scale(i,total));
    const edge = i===0 || i===total, v = y(Math.min(top,h));
    bars += stroke("M"+(u+(edge ? (i ? -1:1)*width/4:0))+" 258V"+v,cold,edge ? width/2 : width,"none",'opacity=".65"');
    if (h>top) bars += stroke("M"+(u-5)+" 40l5 -7 5 7Z",cold,1,cold);
  }
  const exact = splits.map((s,i)=>[scale(i,total),100*s.probability]);
  return grid+bars+curve(exact,hot,2.7)
    +(n<=16 ? exact.map(p=>dot(...p,hot,3.2)).join(""):"")+dot(...exact[a],ink,6);
}

function entropyPlot({a,n,total,splits}) {
  const {grid,curve,dot} = axes({x:[0,100],y:[0,1.5],xlabel:"Share of energy in A (%)",
    ylabel:"S / (2N kB)",yticks:[0,.3,.6,.9,1.2,1.5],title:"Entropy per oscillator",value:"N = "+n+" per solid"});
  const exact = splits.map((s,i)=>[scale(i,total),s.entropy/(2*n)]);
  const limit = Array.from({length:201},(_,i)=>[i/2,(largeSolid(i/100)+largeSolid(2-i/100))/2]);
  return grid+curve(limit,cold,2.7,'stroke-dasharray="7 5"')+curve(exact,hot)+dot(...exact[a],ink,6);
}

// Keep small numbers as integers, including the 1+1 and 2+0 examples.
function scientific(value,places) {
  const [mantissa,exponent] = Number(value).toExponential(places).split("e");
  const digits = String(+exponent).replace(/[-0-9]/g,d=>d==="-" ? "⁻":"⁰¹²³⁴⁵⁶⁷⁸⁹"[+d]);
  return mantissa+" × 10"+digits;
}

function compact(value) {
  return value<10000000n ? String(value):scientific(value,3);
}

const entropy = define({
  name:"entropy",tab:"Entropy",title:"Entropy and microstates",stats:true,
  line:"Each circle is an oscillator. Its number counts energy quanta. How often does more energy move into the hotter solid?",
  params:{
    n:range("Oscillators per solid",[2,64,1],16,{whole:true}),
    share:range("Initial share in A",[0,100,1],85,{unit:"%",whole:true}),
    speed:choice("Sampling rate",[["slow","Slow"],["steady","Steady"],["fast","Fast"]],"steady",{look:true}),
  },
  clock:{end:60000,step:1,pace:p=>({slow:2,steady:100,fast:3000})[p.speed],unit:"attempts"},
  simulate:exchange,
  plots:["probability","entropy"],plotLabels:["Splits","Entropy"],stageLabel:"Solids",
  pictures:{stage,chart:(f,key)=>key==="entropy" ? entropyPlot(f):probability(f)},
  resultTitle:"Counting states",
  info({n,total,a,b,splits,counts,steps,last},plot) {
    const oa = multiplicity(n,a), ob = multiplicity(n,b);
    const s = splits[a], likelihood = (100*s.probability);
    const prior = last ? a+(last.donor ? -1:1):a;
    const caption = last ? "Last · "+(last.donor ? "B → A":"A → B")+
      (s.entropy>splits[prior].entropy ? " · Entropy rose":" · Entropy fell") : "One quantum per successful move";
    return {
      variables:[["N","Each solid",String(n)],["qA","In A",String(a)],["qB","In B",String(b)],["S","Combined",s.entropy.toFixed(2)+" kB"]],
      substitution:"S/kB = ln("+compact(oa*ob)+") ≈ "+s.entropy.toFixed(3),
      rows:[["Microstates in A",compact(oa)],["Microstates in B",compact(ob)],["Joint microstates",compact(oa*ob)],
        ["Exact chance of this split",(likelihood<.01 ? scientific(likelihood,2):likelihood.toFixed(2))+"%"],
        ["Observed frequency",steps ? (100*counts[a]/steps).toFixed(2)+"%":"No samples"],
        ["Most likely split",n+" + "+n]],
      legend:plot==="entropy" ? [["Exact",hot],["Large N",cold]] : [["Exact",hot],["Sample",cold]],
      caption,description:`Solids A and B each have ${n} oscillators and hold ${a} and ${b} quanta respectively. ${caption}.`,
      note:plot==="entropy" ? "A dot marks the current split. At fixed energy per oscillator, the exact entropy per oscillator approaches the dashed curve as N grows."
        : "A dot marks the current split. Blue bars count all attempts, including ones with an empty donor. A triangle marks a bar above the scale.",
    };
  },
  presets:[["Tiny",{n:3,share:100,speed:"slow"}],["Balanced",{n:16,share:50,speed:"steady"}],["Large",{n:64,share:85,speed:"fast"}]],
  tryIt:"Start with Tiny and watch entropy fall on some moves. Then choose Large and compare how far the energy share strays from 50%.",
  guide:`<h2>Which split wins?</h2><p>Each Einstein solid has N distinguishable oscillators of the same frequency. The isolated pair shares 2N identical energy quanta of size ε. The starting percentage is rounded to a whole quantum. Zero-point energies are constant and omitted.</p>
    <h3>Counting and sampling</h3><p>Placing N − 1 dividers among q quanta gives Ω(N,q) = (q + N − 1)! / [q! (N − 1)!]. The two counts multiply at a given split. Divide their product by Ω(2N,2N) for its exact microcanonical probability. The lines join discrete points.</p>
    <p>Each attempt chooses a direction and a random site on each side. Transfer one quantum if the donor has any. The two rings mark the last successful pair. Every move has an equally likely reverse. This Monte Carlo clock counts attempts, not seconds. Samples are correlated and include the initial relaxation.</p>
    <h3>Temperature and entropy</h3><p>In the graph S is the Boltzmann entropy of the current split. It can fall during a fluctuation. For discrete levels the displayed temperature uses the forward difference ε/T = S(q + 1) − S(q) for each solid. This convention gives a positive estimate even at zero quanta.</p>
    <p>At fixed u = q/N, Stirling’s approximation gives S/(NkB) → (1 + u) ln(1 + u) − u ln u. The dashed curve averages that expression over A and B.</p><p>Reference · D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 2.</p>`,
  tex:String.raw`S=k_{\rm B}\ln(\Omega_A\Omega_B),\quad\Omega_i=\binom{q_i+N-1}{q_i}`,
  formula:"S = kB ln(ΩA ΩB), with Ωi = (qi + N − 1) choose qi",
});

return {entropy};
})();
// js/motion-wasm.js
const module11 = (() => {
// Built from rust/motion by tools/motion-wasm.mjs. Don't edit this file.
const wasm = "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IAE2AhQgASACNgIYDwsLoAQBAn8gACABaiECAkACQCAAKAIEIgNBAXENACADQQJxRQ0BIAAoAgAiAyABaiEBAkAgACADayIAQQAoAridwIAARw0AIAIoAgRBA3FBA0cNAUEAIAE2ArCdwIAAIAIgAigCBEF+cTYCBCAAIAFBAXI2AgQgAiABNgIADAILIAAgAxC1gICAAAsCQAJAAkACQCACKAIEIgNBAnENACACQQAoArydwIAARg0CIAJBACgCuJ3AgABGDQMgAiADQXhxIgMQtYCAgAAgACADIAFqIgFBAXI2AgQgACABaiABNgIAIABBACgCuJ3AgABHDQFBACABNgKwncCAAA8LIAIgA0F+cTYCBCAAIAFBAXI2AgQgACABaiABNgIACwJAIAFBgAJJDQAgACABELeAgIAADwsgAUH4AXFBoJvAgABqIQICQAJAQQAoAqidwIAAIgNBASABQQN2dCIBcQ0AQQAgAyABcjYCqJ3AgAAgAiEBDAELIAIoAgghAQsgAiAANgIIIAEgADYCDCAAIAI2AgwgACABNgIIDwtBACAANgK8ncCAAEEAQQAoArSdwIAAIAFqIgE2ArSdwIAAIAAgAUEBcjYCBCAAQQAoAridwIAARw0BQQBBADYCsJ3AgABBAEEANgK4ncCAAA8LQQAgADYCuJ3AgABBAEEAKAKwncCAACABaiIBNgKwncCAACAAIAFBAXI2AgQgACABaiABNgIADwsLzwIBBH9BACECAkAgAUGAAkkNAEEfIQIgAUH///8HSw0AIAFBBiABQQh2ZyICa3ZBAXEgAkEBdGtBPmohAgsgAEIANwIQIAAgAjYCHCACQQJ0QZCawIAAaiEDAkBBACgCrJ3AgABBASACdCIEcQ0AIAMgADYCACAAIAM2AhggACAANgIMIAAgADYCCEEAQQAoAqydwIAAIARyNgKsncCAAA8LAkACQAJAIAMoAgAiBCgCBEF4cSABRw0AIAQhAgwBCyABQQBBGSACQQF2ayACQR9GG3QhAwNAIAQgA0EddkEEcWpBEGoiBSgCACICRQ0CIANBAXQhAyACIQQgAigCBEF4cSABRw0ACwsgAigCCCIDIAA2AgwgAiAANgIIIABBADYCGCAAIAI2AgwgACADNgIIDwsgBSAANgIAIAAgBDYCGCAAIAA2AgwgACAANgIIC74GAQV/IABBeGoiASAAQXxqKAIAIgJBeHEiAGohAwJAAkAgAkEBcQ0AIAJBAnFFDQEgASgCACICIABqIQACQCABIAJrIgFBACgCuJ3AgABHDQAgAygCBEEDcUEDRw0BQQAgADYCsJ3AgAAgAyADKAIEQX5xNgIEIAEgAEEBcjYCBCADIAA2AgAPCyABIAIQtYCAgAALAkACQAJAAkACQAJAIAMoAgQiAkECcQ0AIANBACgCvJ3AgABGDQIgA0EAKAK4ncCAAEYNAyADIAJBeHEiAhC1gICAACABIAIgAGoiAEEBcjYCBCABIABqIAA2AgAgAUEAKAK4ncCAAEcNAUEAIAA2ArCdwIAADwsgAyACQX5xNgIEIAEgAEEBcjYCBCABIABqIAA2AgALIABBgAJJDQIgASAAELeAgIAAQQAhAUEAQQAoAtCdwIAAQX9qIgA2AtCdwIAAIAANBAJAQQAoApibwIAAIgBFDQBBACEBA0AgAUEBaiEBIAAoAggiAA0ACwtBACABQf8fIAFB/x9LGzYC0J3AgAAPC0EAIAE2ArydwIAAQQBBACgCtJ3AgAAgAGoiADYCtJ3AgAAgASAAQQFyNgIEAkAgAUEAKAK4ncCAAEcNAEEAQQA2ArCdwIAAQQBBADYCuJ3AgAALIABBACgCyJ3AgAAiBE0NA0EAKAK8ncCAACIARQ0DQQAhAkEAKAK0ncCAACIFQSlJDQJBkJvAgAAhAQNAAkAgASgCACIDIABLDQAgACADIAEoAgRqSQ0ECyABKAIIIQEMAAsLQQAgATYCuJ3AgABBAEEAKAKwncCAACAAaiIANgKwncCAACABIABBAXI2AgQgASAAaiAANgIADwsgAEH4AXFBoJvAgABqIQMCQAJAQQAoAqidwIAAIgJBASAAQQN2dCIAcQ0AQQAgAiAAcjYCqJ3AgAAgAyEADAELIAMoAgghAAsgAyABNgIIIAAgATYCDCABIAM2AgwgASAANgIIDwsCQEEAKAKYm8CAACIBRQ0AQQAhAgNAIAJBAWohAiABKAIIIgENAAsLQQAgAkH/HyACQf8fSxs2AtCdwIAAIAUgBE0NAEEAQX82AsidwIAACwvgJgIJfwF+I4CAgIAAQRBrIgEkgICAgAACQAJAAkACQAJAAkACQAJAIABB9QFJDQACQCAAQc3/e0kNAEEAIQAMCAsgAEELaiICQXhxIQNBACgCrJ3AgAAiBEUNBEEfIQUCQCAAQfT//wdLDQAgA0EGIAJBCHZnIgBrdkEBcSAAQQF0a0E+aiEFC0EAIANrIQICQCAFQQJ0QZCawIAAaigCACIGDQBBACEAQQAhBwwCC0EAIQAgA0EAQRkgBUEBdmsgBUEfRht0IQhBACEHA0ACQCAGIgYoAgRBeHEiCSADSQ0AIAkgA2siCSACTw0AIAkhAiAGIQcgCQ0AQQAhAiAGIQcgBiEADAQLIAYoAhQiCSAAIAkgBiAIQR12QQRxakEQaigCACIGRxsgACAJGyEAIAhBAXQhCCAGRQ0CDAALCwJAQQAoAqidwIAAIgZBECAAQQtqQfgDcSAAQQtJGyIDQQN2IgJ2IgBBA3FFDQACQAJAIABBf3NBAXEgAmoiCEEDdCIDQaCbwIAAaiIAIANBqJvAgABqKAIAIgIoAggiB0YNACAHIAA2AgwgACAHNgIIDAELQQAgBkF+IAh3cTYCqJ3AgAALIAJBCGohACACIANBA3I2AgQgAiADaiIDIAMoAgRBAXI2AgQMBwsgA0EAKAKwncCAAE0NAwJAAkACQCAADQBBACgCrJ3AgAAiAEUNBiAAaEECdEGQmsCAAGooAgAiBygCBEF4cSADayECIAchBgNAAkAgBygCECIADQAgBygCFCIADQAgBigCGCEFAkACQAJAIAYoAgwiACAGRw0AIAZBFEEQIAYoAhQiABtqKAIAIgcNAUEAIQAMAgsgBigCCCIHIAA2AgwgACAHNgIIDAELIAZBFGogBkEQaiAAGyEIA0AgCCEJIAciAEEUaiAAQRBqIAAoAhQiBxshCCAAQRRBECAHG2ooAgAiBw0ACyAJQQA2AgALIAVFDQQCQCAGKAIcQQJ0QZCawIAAaiIHKAIAIAZGDQAgBUEQQRQgBSgCECAGRhtqIAA2AgAgAEUNBQwECyAHIAA2AgAgAA0DQQBBACgCrJ3AgABBfiAGKAIcd3E2AqydwIAADAQLIAAoAgRBeHEgA2siByACIAcgAkkiBxshAiAAIAYgBxshBiAAIQcMAAsLAkACQCAAIAJ0QQIgAnQiAEEAIABrcnFoIglBA3QiAkGgm8CAAGoiByACQaibwIAAaigCACIAKAIIIghGDQAgCCAHNgIMIAcgCDYCCAwBC0EAIAZBfiAJd3E2AqidwIAACyAAIANBA3I2AgQgACADaiIIIAIgA2siB0EBcjYCBCAAIAJqIAc2AgACQEEAKAKwncCAACIGRQ0AIAZBeHFBoJvAgABqIQJBACgCuJ3AgAAhAwJAAkBBACgCqJ3AgAAiCUEBIAZBA3Z0IgZxDQBBACAJIAZyNgKoncCAACACIQYMAQsgAigCCCEGCyACIAM2AgggBiADNgIMIAMgAjYCDCADIAY2AggLIABBCGohAEEAIAg2AridwIAAQQAgBzYCsJ3AgAAMCAsgACAFNgIYAkAgBigCECIHRQ0AIAAgBzYCECAHIAA2AhgLIAYoAhQiB0UNACAAIAc2AhQgByAANgIYCwJAAkACQCACQRBJDQAgBiADQQNyNgIEIAYgA2oiAyACQQFyNgIEIAMgAmogAjYCAEEAKAKwncCAACIIRQ0BIAhBeHFBoJvAgABqIQdBACgCuJ3AgAAhAAJAAkBBACgCqJ3AgAAiCUEBIAhBA3Z0IghxDQBBACAJIAhyNgKoncCAACAHIQgMAQsgBygCCCEICyAHIAA2AgggCCAANgIMIAAgBzYCDCAAIAg2AggMAQsgBiACIANqIgBBA3I2AgQgBiAAaiIAIAAoAgRBAXI2AgQMAQtBACADNgK4ncCAAEEAIAI2ArCdwIAACyAGQQhqIQAMBgsCQCAAIAdyDQBBACEHQQIgBXQiAEEAIABrciAEcSIARQ0DIABoQQJ0QZCawIAAaigCACEACyAARQ0BCwNAIAAgByAAKAIEQXhxIgYgA2siCSACSSIFGyEEIAYgA0khCCAJIAIgBRshCQJAIAAoAhAiBg0AIAAoAhQhBgsgByAEIAgbIQcgAiAJIAgbIQIgBiEAIAYNAAsLIAdFDQACQEEAKAKwncCAACIAIANJDQAgAiAAIANrTw0BCyAHKAIYIQUCQAJAAkAgBygCDCIAIAdHDQAgB0EUQRAgBygCFCIAG2ooAgAiBg0BQQAhAAwCCyAHKAIIIgYgADYCDCAAIAY2AggMAQsgB0EUaiAHQRBqIAAbIQgDQCAIIQkgBiIAQRRqIABBEGogACgCFCIGGyEIIABBFEEQIAYbaigCACIGDQALIAlBADYCAAsgBUUNAgJAIAcoAhxBAnRBkJrAgABqIgYoAgAgB0YNACAFQRBBFCAFKAIQIAdGG2ogADYCACAARQ0DDAILIAYgADYCACAADQFBAEEAKAKsncCAAEF+IAcoAhx3cTYCrJ3AgAAMAgsCQAJAAkACQAJAAkBBACgCsJ3AgAAiACADTw0AAkBBACgCtJ3AgAAiACADSw0AIAFBBGpB1J3AgAAgA0GvgARqQYCAfHEQz4CAgAACQCABKAIEIgYNAEEAIQAMCgsgASgCDCEFQQBBACgCwJ3AgAAgASgCCCIJaiIANgLAncCAAEEAQQAoAsSdwIAAIgIgACACIABLGzYCxJ3AgAACQAJAAkBBACgCvJ3AgAAiAkUNAEGQm8CAACEAA0AgBiAAKAIAIgcgACgCBCIIakYNAiAAKAIIIgANAAwDCwsCQAJAQQAoAsydwIAAIgBFDQAgBiAATw0BC0EAIAY2AsydwIAAC0EAQf8fNgLQncCAAEEAIAU2ApybwIAAQQAgCTYClJvAgABBACAGNgKQm8CAAEEAQaCbwIAANgKsm8CAAEEAQaibwIAANgK0m8CAAEEAQaCbwIAANgKom8CAAEEAQbCbwIAANgK8m8CAAEEAQaibwIAANgKwm8CAAEEAQbibwIAANgLEm8CAAEEAQbCbwIAANgK4m8CAAEEAQcCbwIAANgLMm8CAAEEAQbibwIAANgLAm8CAAEEAQcibwIAANgLUm8CAAEEAQcCbwIAANgLIm8CAAEEAQdCbwIAANgLcm8CAAEEAQcibwIAANgLQm8CAAEEAQdibwIAANgLkm8CAAEEAQdCbwIAANgLYm8CAAEEAQeCbwIAANgLsm8CAAEEAQdibwIAANgLgm8CAAEEAQeCbwIAANgLom8CAAEEAQeibwIAANgL0m8CAAEEAQeibwIAANgLwm8CAAEEAQfCbwIAANgL8m8CAAEEAQfCbwIAANgL4m8CAAEEAQfibwIAANgKEnMCAAEEAQfibwIAANgKAnMCAAEEAQYCcwIAANgKMnMCAAEEAQYCcwIAANgKInMCAAEEAQYicwIAANgKUnMCAAEEAQYicwIAANgKQnMCAAEEAQZCcwIAANgKcnMCAAEEAQZCcwIAANgKYnMCAAEEAQZicwIAANgKknMCAAEEAQZicwIAANgKgnMCAAEEAQaCcwIAANgKsnMCAAEEAQaicwIAANgK0nMCAAEEAQaCcwIAANgKonMCAAEEAQbCcwIAANgK8nMCAAEEAQaicwIAANgKwnMCAAEEAQbicwIAANgLEnMCAAEEAQbCcwIAANgK4nMCAAEEAQcCcwIAANgLMnMCAAEEAQbicwIAANgLAnMCAAEEAQcicwIAANgLUnMCAAEEAQcCcwIAANgLInMCAAEEAQdCcwIAANgLcnMCAAEEAQcicwIAANgLQnMCAAEEAQdicwIAANgLknMCAAEEAQdCcwIAANgLYnMCAAEEAQeCcwIAANgLsnMCAAEEAQdicwIAANgLgnMCAAEEAQeicwIAANgL0nMCAAEEAQeCcwIAANgLonMCAAEEAQfCcwIAANgL8nMCAAEEAQeicwIAANgLwnMCAAEEAQficwIAANgKEncCAAEEAQfCcwIAANgL4nMCAAEEAQYCdwIAANgKMncCAAEEAQficwIAANgKAncCAAEEAQYidwIAANgKUncCAAEEAQYCdwIAANgKIncCAAEEAQZCdwIAANgKcncCAAEEAQYidwIAANgKQncCAAEEAQZidwIAANgKkncCAAEEAQZCdwIAANgKYncCAAEEAIAZBD2pBeHEiAEF4aiICNgK8ncCAAEEAQZidwIAANgKgncCAAEEAIAYgAGsgCUFYaiIAakEIaiIHNgK0ncCAACACIAdBAXI2AgQgBiAAakEoNgIEQQBBgICAATYCyJ3AgAAMCAsgAiAGTw0AIAcgAksNACAAKAIMIgdBAXENACAHQQF2IAVGDQMLQQBBACgCzJ3AgAAiACAGIAYgAEsbNgLMncCAACAGIAlqIQdBkJvAgAAhAAJAAkACQANAIAAoAgAiCCAHRg0BIAAoAggiAA0ADAILCyAAKAIMIgdBAXENACAHQQF2IAVGDQELQZCbwIAAIQACQANAAkAgACgCACIHIAJLDQAgAiAHIAAoAgRqIgdJDQILIAAoAgghAAwACwtBACAGQQ9qQXhxIgBBeGoiCDYCvJ3AgABBACAGIABrIAlBWGoiAGpBCGoiBDYCtJ3AgAAgCCAEQQFyNgIEIAYgAGpBKDYCBEEAQYCAgAE2AsidwIAAIAIgB0FgakF4cUF4aiIAIAAgAkEQakkbIghBGzYCBEEAKQKQm8CAACEKIAhBEGpBACkCmJvAgAA3AgAgCCAKNwIIQQAgBTYCnJvAgABBACAJNgKUm8CAAEEAIAY2ApCbwIAAQQAgCEEIajYCmJvAgAAgCEEcaiEAA0AgAEEHNgIAIABBBGoiACAHSQ0ACyAIIAJGDQcgCCAIKAIEQX5xNgIEIAIgCCACayIAQQFyNgIEIAggADYCAAJAIABBgAJJDQAgAiAAELeAgIAADAgLIABB+AFxQaCbwIAAaiEHAkACQEEAKAKoncCAACIGQQEgAEEDdnQiAHENAEEAIAYgAHI2AqidwIAAIAchAAwBCyAHKAIIIQALIAcgAjYCCCAAIAI2AgwgAiAHNgIMIAIgADYCCAwHCyAAIAY2AgAgACAAKAIEIAlqNgIEIAZBD2pBeHFBeGoiByADQQNyNgIEIAhBD2pBeHFBeGoiAiAHIANqIgBrIQMgAkEAKAK8ncCAAEYNAyACQQAoAridwIAARg0EAkAgAigCBCIGQQNxQQFHDQAgAiAGQXhxIgYQtYCAgAAgBiADaiEDIAIgBmoiAigCBCEGCyACIAZBfnE2AgQgACADQQFyNgIEIAAgA2ogAzYCAAJAIANBgAJJDQAgACADELeAgIAADAYLIANB+AFxQaCbwIAAaiECAkACQEEAKAKoncCAACIGQQEgA0EDdnQiA3ENAEEAIAYgA3I2AqidwIAAIAIhAwwBCyACKAIIIQMLIAIgADYCCCADIAA2AgwgACACNgIMIAAgAzYCCAwFC0EAIAAgA2siAjYCtJ3AgABBAEEAKAK8ncCAACIAIANqIgc2ArydwIAAIAcgAkEBcjYCBCAAIANBA3I2AgQgAEEIaiEADAgLQQAoAridwIAAIQICQAJAIAAgA2siB0EPSw0AQQBBADYCuJ3AgABBAEEANgKwncCAACACIABBA3I2AgQgAiAAaiIAIAAoAgRBAXI2AgQMAQtBACAHNgKwncCAAEEAIAIgA2oiBjYCuJ3AgAAgBiAHQQFyNgIEIAIgAGogBzYCACACIANBA3I2AgQLIAJBCGohAAwHCyAAIAggCWo2AgRBAEEAKAK8ncCAACIAQQ9qQXhxIgJBeGoiBzYCvJ3AgABBACAAIAJrQQAoArSdwIAAIAlqIgJqQQhqIgY2ArSdwIAAIAcgBkEBcjYCBCAAIAJqQSg2AgRBAEGAgIABNgLIncCAAAwDC0EAIAA2ArydwIAAQQBBACgCtJ3AgAAgA2oiAzYCtJ3AgAAgACADQQFyNgIEDAELQQAgADYCuJ3AgABBAEEAKAKwncCAACADaiIDNgKwncCAACAAIANBAXI2AgQgACADaiADNgIACyAHQQhqIQAMAwtBACEAQQAoArSdwIAAIgIgA00NAkEAIAIgA2siAjYCtJ3AgABBAEEAKAK8ncCAACIAIANqIgc2ArydwIAAIAcgAkEBcjYCBCAAIANBA3I2AgQgAEEIaiEADAILIAAgBTYCGAJAIAcoAhAiBkUNACAAIAY2AhAgBiAANgIYCyAHKAIUIgZFDQAgACAGNgIUIAYgADYCGAsCQAJAIAJBEEkNACAHIANBA3I2AgQgByADaiIAIAJBAXI2AgQgACACaiACNgIAAkAgAkGAAkkNACAAIAIQt4CAgAAMAgsgAkH4AXFBoJvAgABqIQMCQAJAQQAoAqidwIAAIgZBASACQQN2dCICcQ0AQQAgBiACcjYCqJ3AgAAgAyECDAELIAMoAgghAgsgAyAANgIIIAIgADYCDCAAIAM2AgwgACACNgIIDAELIAcgAiADaiIAQQNyNgIEIAcgAGoiACAAKAIEQQFyNgIECyAHQQhqIQALIAFBEGokgICAgAAgAAv7AgEFf0EAIQICQEHN/3sgAEEQIABBEEsbIgBrIAFNDQAgAEEQIAFBC2pBeHEgAUELSRsiA2pBDGoQuYCAgAAiAUUNACABQXhqIQICQAJAIABBf2oiBCABcQ0AIAIhAAwBCyABQXxqIgUoAgAiBkF4cSAEIAFqQQAgAGtxQXhqIgFBACAAIAEgAmtBEEsbaiIAIAJrIgFrIQQCQCAGQQNxRQ0AIAAgBCAAKAIEQQFxckECcjYCBCAAIARqIgQgBCgCBEEBcjYCBCAFIAEgBSgCAEEBcXJBAnI2AgAgAiABaiIEIAQoAgRBAXI2AgQgAiABELaAgIAADAELIAIoAgAhAiAAIAQ2AgQgACACIAFqNgIACwJAIAAoAgQiAUEDcUUNACABQXhxIgIgA0EQak0NACAAIAMgAUEBcXJBAnI2AgQgACADaiIBIAIgA2siA0EDcjYCBCAAIAJqIgIgAigCBEEBcjYCBCABIAMQtoCAgAALIABBCGohAgsgAgsLACAAELyAgIAAAAvEAQEDfyOAgICAAEEQayIBJICAgIAAIAAoAgAiAigCDCEDAkACQAJAAkAgAigCBA4CAAECCyADDQFBASECQQAhAwwCCyADDQAgAigCACICKAIEIQMgAigCACECDAELIAFBgICAgHg2AgAgASAANgIMIAFB2JHAgAAgACgCBCAAKAIIIgAtAAggAC0ACRDLgICAAAALIAEgAzYCBCABIAI2AgAgAUG8kcCAACAAKAIEIAAoAggiAC0ACCAALQAJEMuAgIAAAAuBAQEBfyOAgICAAEEwayICJICAgIAAAkBBAC0A+JnAgABFDQAgAkECNgIMIAJB5JDAgAA2AgggAkIBNwIUIAIgATYCLCACQYGAgIAArUIghiACQSxqrYQ3AyAgAiACQSBqNgIQIAJBCGpBjJHAgAAQ2ICAgAAACyACQTBqJICAgIAACx8AAkAgAUEJSQ0AIAEgABC6gICAAA8LIAAQuYCAgAALcAECfwJAAkAgAEF8aigCACIDQXhxIgRBBEEIIANBA3EiAxsgAWpJDQACQCADRQ0AIAQgAUEnaksNAgsgABC4gICAAA8LQcGPwIAAQS5B8I/AgAAQ14CAgAAAC0GAkMCAAEEuQbCQwIAAENeAgIAAAAuuBwEGfwJAAkACQAJAAkAgAEF8aiIEKAIAIgVBeHEiBkEEQQggBUEDcSIHGyABakkNACABQSdqIQgCQCAHRQ0AIAYgCEsNAgsCQAJAAkAgAkEJSQ0AIAIgAxC6gICAACICDQFBAA8LQQAhAiADQcz/e0sNAUEQIANBC2pBeHEgA0ELSRshAQJAAkAgBw0AIAFBgAJJDQEgBiABQQRySQ0BIAYgAWtBgYAITw0BIAAPCyAAQXhqIgggBmohBwJAAkACQAJAAkAgBiABTw0AIAdBACgCvJ3AgABGDQQgB0EAKAK4ncCAAEYNAiAHKAIEIgVBAnENBSAFQXhxIgkgBmoiBSABSQ0FIAcgCRC1gICAACAFIAFrIgNBEEkNASAEIAEgBCgCAEEBcXJBAnI2AgAgCCABaiIBIANBA3I2AgQgCCAFaiICIAIoAgRBAXI2AgQgASADELaAgIAAIAAPCyAGIAFrIgNBD0sNAiAADwsgBCAFIAQoAgBBAXFyQQJyNgIAIAggBWoiASABKAIEQQFyNgIEIAAPC0EAKAKwncCAACAGaiIHIAFJDQICQAJAIAcgAWsiA0EPSw0AIAQgBUEBcSAHckECcjYCACAIIAdqIgEgASgCBEEBcjYCBEEAIQNBACEBDAELIAQgASAFQQFxckECcjYCACAIIAFqIgEgA0EBcjYCBCAIIAdqIgIgAzYCACACIAIoAgRBfnE2AgQLQQAgATYCuJ3AgABBACADNgKwncCAACAADwsgBCABIAVBAXFyQQJyNgIAIAggAWoiASADQQNyNgIEIAcgBygCBEEBcjYCBCABIAMQtoCAgAAgAA8LQQAoArSdwIAAIAZqIgcgAUsNBwsgAxC5gICAACIBRQ0BIAEgAEF8QXggBCgCACICQQNxGyACQXhxaiICIAMgAiADSRsQ6YCAgAAhASAAELiAgIAAIAEPCyACIAAgASADIAEgA0kbEOmAgIAAGiAEKAIAIgNBeHEiB0EEQQggA0EDcSIDGyABakkNAwJAIANFDQAgByAISw0FCyAAELiAgIAACyACDwtBwY/AgABBLkHwj8CAABDXgICAAAALQYCQwIAAQS5BsJDAgAAQ14CAgAAAC0HBj8CAAEEuQfCPwIAAENeAgIAAAAtBgJDAgABBLkGwkMCAABDXgICAAAALIAQgASAFQQFxckECcjYCACAIIAFqIgMgByABayIBQQFyNgIEQQAgATYCtJ3AgABBACADNgK8ncCAACAAC0wAAkACQCABQQlJDQAgASAAELqAgIAAIQEMAQsgABC5gICAACEBCwJAIAFFDQAgAUF8ai0AAEEDcUUNACABQQAgABDogICAABoLIAELXgECf0EAIQFBAEEAKAKMmsCAACICQQFqNgKMmsCAAAJAIAJBAEgNAEEBIQFBAC0A2J3AgAANAEEAIAA6ANidwIAAQQBBACgC1J3AgABBAWo2AtSdwIAAQQIhAQsgAQs4AgF/AX4jgICAgABBEGsiASSAgICAACAAKQIAIQIgASAANgIMIAEgAjcCBCABQQRqELuAgIAAAAvUAgIDfwF+I4CAgIAAQcAAayICJICAgIAAAkAgASgCAEGAgICAeEcNACABKAIMIQMgAkEcakEIaiIEQQA2AgAgAkKAgICAEDcCHCACQShqQQhqIAMoAgAiA0EIaikCADcDACACQShqQRBqIANBEGopAgA3AwAgAiADKQIANwMoIAJBHGpBgI/AgAAgAkEoahDZgICAABogAkEQakEIaiAEKAIAIgM2AgAgAiACKQIcIgU3AxAgAUEIaiADNgIAIAEgBTcCAAsgASkCACEFIAFCgICAgBA3AgAgAkEIaiIDIAFBCGoiASgCADYCACABQQA2AgBBAC0A+ZnAgAAaIAIgBTcDAAJAQQxBBBCmgICAACIBDQBBBEEMENSAgIAAAAsgASACKQMANwIAIAFBCGogAygCADYCACAAQZyRwIAANgIEIAAgATYCACACQcAAaiSAgICAAAveAQIDfwF+I4CAgIAAQTBrIgIkgICAgAACQCABKAIAQYCAgIB4Rw0AIAEoAgwhAyACQQxqQQhqIgRBADYCACACQoCAgIAQNwIMIAJBGGpBCGogAygCACIDQQhqKQIANwMAIAJBGGpBEGogA0EQaikCADcDACACIAMpAgA3AxggAkEMakGAj8CAACACQRhqENmAgIAAGiACQQhqIAQoAgAiAzYCACACIAIpAgwiBTcDACABQQhqIAM2AgAgASAFNwIACyAAQZyRwIAANgIEIAAgATYCACACQTBqJICAgIAAC5sBAQF/I4CAgIAAQSBrIgIkgICAgAACQAJAIAAoAgBBgICAgHhGDQAgASAAKAIEIAAoAggQ4YCAgAAhAAwBCyACQQhqQQhqIAAoAgwoAgAiAEEIaikCADcDACACQQhqQRBqIABBEGopAgA3AwAgAiAAKQIANwMIIAEoAhwgASgCICACQQhqENmAgIAAIQALIAJBIGokgICAgAAgAAtYAQJ/QQAtAPmZwIAAGiABKAIEIQIgASgCACEDAkBBCEEEEKaAgIAAIgENAEEEQQgQ1ICAgAAACyABIAI2AgQgASADNgIAIABBrJHAgAA2AgQgACABNgIACxQAIABBrJHAgAA2AgQgACABNgIACwwAIAAgASkCADcDAAsUACABIAAoAgAgACgCBBDhgICAAAuHAgECfyOAgICAAEEgayIFJICAgIAAAkACQEEBEMKAgIAAQf8BcSIGQQJGDQAgBkEBcUUNASAFQQhqIAAgASgCGBGAgICAAICAgIAAAAtBACgCgJrAgAAiBkF/TA0AQQAgBkEBajYCgJrAgAACQEEAKAKEmsCAAEUNACAFIAAgASgCFBGAgICAAICAgIAAIAUgBDoAHSAFIAM6ABwgBSACNgIYIAUgBSkDADcCEEEAKAKEmsCAACAFQRBqQQAoAoiawIAAKAIUEYCAgIAAgICAgABBACgCgJrAgABBf2ohBgtBACAGNgKAmsCAAEEAQQA6ANidwIAAIANFDQAgACABEMyAgIAACwALDgAgACABEM6AgIAAGgALKAEBfyABIABBACgC/JnAgAAiAkGCgICAACACGxGAgICAAICAgIAAAAsDAAALOQEBfyACQRB2QAAhAyAAQQA2AgggAEEAIAJBgIB8cSADQX9GIgIbNgIEIABBACADQRB0IAIbNgIAC0MBAX8jgICAgABBIGsiASSAgICAACABQQA2AhggAUEBNgIMIAFBiJLAgAA2AgggAUIENwIQIAFBCGogABDYgICAAAAL4gEBBH8jgICAgABBIGsiAiSAgICAAAJAIAAoAgAiA0F/Rw0AQQBBACABENKAgIAAAAsCQCADQQF0IgQgA0EBaiIFIAQgBUsbIgRBCCAEQQhLGyIEQQBODQBBAEEAIAEQ0oCAgAAAC0EAIQUCQCADRQ0AIAIgAzYCHCACIAAoAgQ2AhRBASEFCyACIAU2AhggAkEIakEBIAQgAkEUahDTgICAAAJAIAIoAghBAUcNACACKAIMIAIoAhAgARDSgICAAAALIAIoAgwhAyAAIAQ2AgAgACADNgIEIAJBIGokgICAgAALHQACQCAADQAgAhDQgICAAAALIAAgARDUgICAAAALuwEBAX8CQAJAIAJBAEgNAAJAAkACQCADKAIERQ0AAkAgAygCCCIEDQACQCACDQAgASEDDAQLQQAtAPmZwIAAGgwCCyADKAIAIAQgASACEKiAgIAAIQMMAgsCQCACDQAgASEDDAILQQAtAPmZwIAAGgsgAiABEKaAgIAAIQMLAkAgA0UNACAAIAI2AgggACADNgIEIABBADYCAA8LIAAgAjYCCCAAIAE2AgQMAQsgAEEANgIECyAAQQE2AgALDQAgASAAEKqAgIAAAAt5AgF/AX4jgICAgABBMGsiAySAgICAACADIAE2AgQgAyAANgIAIANBAjYCDCADQfCSwIAANgIIIANCAjcCFCADQYGAgIAArUIghiIEIAOthDcDKCADIAQgA0EEaq2ENwMgIAMgA0EgajYCECADQQhqIAIQ2ICAgAAACw8AIAAgASACEOOAgIAAAAtNAQF/I4CAgIAAQSBrIgMkgICAgAAgA0EANgIQIANBATYCBCADQgQ3AgggAyABNgIcIAMgADYCGCADIANBGGo2AgAgAyACENiAgIAAAAs2AQF/I4CAgIAAQRBrIgIkgICAgAAgAkEBOwEMIAIgATYCCCACIAA2AgQgAkEEahDDgICAAAALuwUBCn8jgICAgABBMGsiAySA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";

return {wasm};
})();
// js/motion.js
const module12 = (() => {
// The particles of the mixing lab in Rust (rust/motion/), as WebAssembly with SIMD.
// Each simulation has an instance of its own. Both functions give null where
// WebAssembly or its SIMD is missing, and the lab then uses JavaScript.
const { wasm } = module11;

let code;
function instance() {
  if (code===undefined) {
    try { code = new WebAssembly.Module(Uint8Array.from(atob(wasm),c=>c.charCodeAt(0))); } catch { code = null; }
  }
  try { return code && new WebAssembly.Instance(code).exports; } catch { return null; }
}
const columns = (run,at,count,many) => Array.from({length:many},(_,k)=>new Float64Array(run.memory.buffer,at+8*count*k,count));

/** The same as jsDiscs in discs.js, bit for bit. */
function rustDiscs({count,na,cut,well,d,dims,cells},start) {
  const run = instance();
  if (!run) return null;
  const at = run.discs_new(count,na,cut,well,d,dims,...cells);
  // Rust keeps the seven numbers of a disc side by side.
  const memory = () => new Float64Array(run.memory.buffer,at,7*count);
  const write = state => { const m = memory(); state.forEach((a,k)=>{ for (let i=0;i<count;i++) m[7*i+k] = a[i]; }); };
  const read = () => { const m = memory(); return Array.from({length:dims===3 ? 7 : 5},(_,k)=>Array.from({length:count},(_,i)=>m[7*i+k])); };
  write(start);
  const pairs = () => {
    const length = run.discs_pairs(), from = run.discs_pair_list(length);
    return Array.from(new Uint32Array(run.memory.buffer,from,length));
  };
  return {
    engine:"Rust",
    settle:run.discs_settle,
    run:run.discs_run,
    kinetic:run.discs_kinetic,
    hits:() => run.discs_hits()>>>0,
    lines() {
      const m = memory(), all = new Float64Array(3*count);
      for (let i=0,k=0,n=0;i<count;i++,k+=7) { all[n++] = m[k]; all[n++] = m[k+2]; all[n++] = m[k+4]; }
      return all;
    },
    squares() {
      const m = memory(), v2 = new Float64Array(count);
      for (let i=0,k=0;i<count;i++,k+=7) v2[i] = m[k+2]*m[k+2]+m[k+3]*m[k+3]+m[k+6]*m[k+6];
      return v2;
    },
    left:run.discs_left,
    places(t) {
      const from = run.discs_places(t);
      const [u,v,w] = columns(run,from,count,dims).map(a=>a.slice());
      return {u,v,w};
    },
    save:() => ({state:read(),pairs:pairs()}),
    load({state,pairs},t) {
      const from = run.discs_pair_list(pairs.length);
      new Uint32Array(run.memory.buffer,from,pairs.length).set(pairs);
      write(state);
      return !!run.discs_load(t);
    },
  };
}

/** Free flight: how many are left of x, and how many lie in each pixel. */
function rustFlight({u0,v0,du,dv,w0,dw}) {
  const run = instance(), count = u0.length, all = w0 ? [u0,v0,du,dv,w0,dw] : [u0,v0,du,dv];
  if (!run) return null;
  const at = run.flight_new(count,all.length);
  const refresh = () => columns(run,at,count,all.length).forEach((a,k)=>a.set(all[k]));
  refresh();
  return {
    refresh,
    left:run.flight_left,
    cloud(t,na,width,height,lens) {
      if (lens) new Float64Array(run.memory.buffer,run.flight_lens(),12).set(lens);
      const from = run.flight_cloud(t,na,width,height,!!lens), n = width*height;
      return [new Uint32Array(run.memory.buffer,from,n),new Uint32Array(run.memory.buffer,from+4*n,n)];
    },
  };
}

return {rustDiscs, rustFlight};
})();
// js/touch.js
const module13 = (() => {
// Changes to a gas by hand: some particles get faster or slower, or are put
// somewhere else. Speeds are in units of the thermal speed along one axis.
const fastest = 6, slowest = .02;

/** The factor for one particle, so that heating and cooling stop at those speeds. */
function factor(by,...v) {
  const speed = Math.hypot(...v);
  if (!speed) return 1;
  return by>1 ? Math.max(1,Math.min(by,fastest/speed)) : Math.min(1,Math.max(by,slowest/speed));
}

/** Put solid particles at new places, those in front first. One that would overlap another goes half the way or stays.
 * `at` has the coordinates of every particle and is changed. The particles in `who` want to go to the same places in `to`. */
function shift(at,d,who,to) {
  const dims = at.length, side = 1.001*d, key = p => p.reduce((k,v)=>k*4096+Math.floor(v/side)+1,0);
  const where = i => at.map(a=>a[i]), cells = new Map();
  const put = i => { const k = key(where(i)); cells.has(k) ? cells.get(k).push(i) : cells.set(k,[i]); };
  const take = i => { const list = cells.get(key(where(i))); list.splice(list.indexOf(i),1); };
  for (let i=0;i<at[0].length;i++) put(i);
  const free = (p,self) => {
    for (let n=0;n<3**dims;n++) {
      const beside = cells.get(key(p.map((v,k)=>v+(Math.floor(n/3**k)%3-1)*side)));
      if (beside?.some(j=>j!==self && p.reduce((s,v,k)=>s+(v-at[k][j])**2,0)<d*d*(1+1e-9))) return false;
    }
    return true;
  };
  const way = to.map((a,k)=>a.reduce((s,v,n)=>s+v-at[k][who[n]],0));
  const ahead = n => way.reduce((s,w,k)=>s+w*at[k][who[n]],0);
  for (const n of [...who.keys()].sort((a,b)=>ahead(b)-ahead(a))) {
    const i = who[n], from = where(i), goal = to.map(a=>a[n]);
    take(i);
    for (const p of [goal,goal.map((v,k)=>(v+from[k])/2)]) if (free(p,i)) { p.forEach((v,k)=>{ at[k][i] = v; }); break; }
    put(i);
  }
}

return {fastest, factor, shift};
})();
// js/flight.js
const module14 = (() => {
const { rustFlight } = module12;
const { factor } = module13;

// Straight paths with elastic bounces. Places run from 0 to 1 in every direction.
// rust/motion/src/flight.rs has the same arithmetic and gives the same bits.
const bounce = x => 1-Math.abs(x-2*Math.floor(x/2)-1);

/** `start` has the places u0, v0 and the velocities du, dv of every particle, and in three dimensions w0 and dw. */
function flight(start,na,engine) {
  const {u0,v0,du,dv,w0,dw} = start, count = u0.length;
  let rust = engine==="rust" ? rustFlight(start) : null;
  const jsLeft = (t,x,from,to) => {
    let n = 0;
    for (let i=from;i<to;i++) if (bounce(u0[i]+t*du[i])<x) n++;
    return n;
  };
  return {
    get engine() { return rust ? "Rust" : "JavaScript"; },
    use(name) { rust = name==="rust" ? rust ?? rustFlight(start) : null; },
    /** Take up changes that somebody else has made to `start`. */
    refresh() { rust?.refresh(); },
    /** Change the particles in `who` by hand at time t: their speeds by the factor `by`, or their places to `to`. */
    touch({who,by,to},t) {
      who.forEach((i,n)=>{
        const f = by ? factor(by,du[i],dv[i]/2,w0 ? dw[i]/2 : 0) : 1;
        // Start the straight path anew from where the particle is, in the way that it goes.
        for (const [a,b,goal] of [[u0,du,to?.u],[v0,dv,to?.v],...(w0 ? [[w0,dw,to?.w]] : [])]) {
          const along = a[i]+t*b[i], phase = along-2*Math.floor(along/2);
          b[i] *= phase<1 ? f : -f;
          a[i] = (goal ? goal[n] : bounce(along))-t*b[i];
        }
      });
      start.edit = (start.edit ?? 0)+1;
      rust?.refresh();
      return true;
    },
    left(t,x) {
      const left = rust?.left ?? jsLeft;
      return [left(t,x,0,na),left(t,x,na,count)];
    },
    places(t) {
      const [u,v,w] = Array.from({length:w0 ? 3 : 2},()=>new Float64Array(count));
      for (let i=0;i<count;i++) {
        u[i] = bounce(u0[i]+t*du[i]);
        v[i] = bounce(v0[i]+t*dv[i]);
        if (w) w[i] = bounce(w0[i]+t*dw[i]);
      }
      return {u,v,w};
    },
    /** How many of the first na, and of the others, lie in each pixel. A lens looks at the box from elsewhere: see `see`. */
    cloud(t,width,height,lens) {
      if (rust) return rust.cloud(t,na,width,height,lens);
      const a = new Uint32Array(width*height), b = new Uint32Array(width*height);
      for (let i=0;i<count;i++) {
        const u = bounce(u0[i]+t*du[i]), v = bounce(v0[i]+t*dv[i]);
        let p = u*width, q = v*height;
        if (lens) {
          [p,q] = see(lens,u,v,bounce(w0[i]+t*dw[i]));
          if (!(p>=0 && p<width && q>=0 && q<height)) continue;
        }
        const k = Math.min(height-1,Math.floor(q))*width+Math.min(width-1,Math.floor(p));
        if (i<na) a[k]++;
        else b[k]++;
      }
      return [a,b];
    },
  };
}

/** Where a place shows in the picture, and how much nearer things look larger there. A lens has the middle of the picture, then
 * the share of u, v and w in its directions across, down and towards the eye, then one over the distance of the eye, or 0. */
function see([x,y,xu,xv,xw,yu,yv,yw,zu,zv,zw,near],u,v,w) {
  const a = u-.5, b = v-.5, c = w-.5;
  const k = 1/(1-(zu*a+zv*b+zw*c)*near);
  return [x+(xu*a+xv*b+xw*c)*k,y+(yu*a+yv*b+yw*c)*k,k];
}

return {flight, see};
})();
// js/discs.js
const module15 = (() => {
const { rustDiscs } = module12;
const { factor, shift } = module13;

// Hard discs with an optional square-well attraction, moved from one event to
// the next. Nothing is integrated in small steps, so the energy is exact up to
// rounding. The box is one wide and half as high. In three dimensions it is also
// half as deep and the discs are spheres. Each has unit mass, and energies are in
// units of kB times the initial temperature.
//
// Predictions use only the state stored at the last collision of each disc.
// Replaying from a saved state therefore gives the same collisions bit for bit.
//
// The engine below is also in Rust, in rust/motion/src/discs.rs. Both use only
// operations with one correct rounding, in the same order, so their results are
// identical. Change them together. In two dimensions z and its velocity stay 0.

const filled = .05;   // the usual fraction of the box that the discs or spheres fill
const reach = 1.5;    // the width of the well in disc diameters
const height = .5;
const diameter = (count,dims=2,fill=filled) => dims===3 ? Math.cbrt(6*fill*height*height/(Math.PI*count)) : Math.sqrt(4*fill*height/(Math.PI*count));

// Free energy of hard discs above the ideal gas, per disc in kB T. It integrates
// Z = (1+η²/8)/(1−η)² (Henderson, Mol. Phys. 30, 971, 1975) from zero density.
// For spheres, from Z = (1+η+η²−η³)/(1−η)³ (Carnahan and Starling, J. Chem. Phys. 51, 635, 1969).
const excess = (eta,dims=2) => dims===3 ? eta*(4-3*eta)/(1-eta)**2 : 9/8*eta/(1-eta)-7/8*Math.log1p(-eta);

// Second virial coefficient of the pair potential over the disc diameter squared, or the
// sphere diameter cubed.
const secondVirial = (well,range=reach,dims=2) => (dims===3 ? 2/3 : 1/2)*Math.PI*(1-(range**dims-1)*Math.expm1(well));
// Mean potential energy per disc in kB T to second virial order, at area fraction
// eta and a well of depth `well` in kB T.
const bondEnergy = (eta,well,range=reach,dims=2) => -(dims===3 ? 4 : 2)*eta*(range**dims-1)*well*Math.exp(well);
/** How much more often discs meet than at low density, from the same equations of state. */
const contact = (eta,dims=2) => dims===3 ? (1-eta/2)/(1-eta)**3 : (1-7*eta/16)/(1-eta)**2;
/** Collisions of one disc in a crossing time at low density. */
const meetings = (count,d,dims=2) => dims===3 ? 4*Math.sqrt(Math.PI)*count/(height*height)*d*d : 2*Math.sqrt(Math.PI)*count/height*d;

const clampCell = (v,n) => Math.max(0,Math.min(n-1,Math.floor(v*n)));
// Cells of about two discs each, and no narrower than the reach of a pair. A gas
// that starts in a share of the box is crowded at first and sparse later.
function grid(count,least,dims,share=1) {
  const side = Math.max(1.01*least,dims===3 ? Math.cbrt(2*share*height*height/count) : Math.sqrt(2*share*height/count));
  const across = Math.max(1,Math.floor(height/side));
  return [Math.max(1,Math.floor(1/side)),across,dims===3 ? across : 1];
}
function* near(at,n) { for (let k=Math.max(0,at-1);k<=Math.min(n-1,at+1);k++) yield k; }

// The surface of a disc stops at the partition, so that no two overlap when it is
// lifted. Nothing is behind it in an expansion into vacuum, and there, as at the
// outer walls, it stops the centres.
const wall = ({count,na,d}) => na>0 && na<count ? d/2 : 0;

// Place the discs at random without overlap, each on its own side. A crowded start
// can leave no room for the last ones, and then the whole of it is drawn again.
function place({count,na,cut,d,dims},random) {
  const gap = wall({count,na,d});
  const [x,y,vx,vy,,z,vz] = Array.from({length:7},()=>new Float64Array(count));
  const [nx,ny,nz] = grid(count,d,dims), d2 = d*d;
  let cells = Array.from({length:nx*ny*nz},()=>[]), tries = 0;
  const free = (i,column,row,layer) => {
    for (const l of near(layer,nz)) for (const r of near(row,ny)) for (const c of near(column,nx)) {
      for (const j of cells[(l*ny+r)*nx+c]) if ((x[i]-x[j])**2+(y[i]-y[j])**2+(z[i]-z[j])**2<d2) return false;
    }
    return true;
  };
  for (let i=0;i<count;i++) {
    const speed = Math.sqrt(-2*Math.log1p(-random())), angle = 2*Math.PI*random();
    vx[i] = speed*Math.cos(angle); vy[i] = speed*Math.sin(angle);
    if (dims===3) vz[i] = Math.sqrt(-2*Math.log1p(-random()))*Math.cos(2*Math.PI*random());
    for (;;) {
      x[i] = i<na ? random()*(cut-gap) : cut+gap+random()*(1-cut-gap);
      y[i] = random()*height;
      if (dims===3) z[i] = random()*height;
      const column = clampCell(x[i],nx), row = clampCell(y[i]/height,ny), layer = clampCell(z[i]/height,nz);
      if (!free(i,column,row,layer)) {
        if (++tries<5000) continue;
        cells = cells.map(()=>[]);
        i = -1;
        tries = 0;
        break;
      }
      tries = 0;
      cells[(layer*ny+row)*nx+column].push(i);
      break;
    }
  }
  return [x,y,vx,vy,,z,vz];
}

/** u runs along the box from 0 to 1, v down it and w into it. `cut` confines the first `na` discs to its left and the others to its right until time 0. */
function discs(settings,random,engine="js") {
  const {count,na,cut,well,dims=2,fill=filled} = settings, d = diameter(count,dims,fill);
  const all = {...settings,dims,d,cells:grid(count,well>0 ? reach*d : d,dims,na===count ? cut : 1)}, columns = dims===3 ? 7 : 5;
  const start = place(all,random);
  let gas = engine==="rust" && rustDiscs(all,start) || jsDiscs(all,start);
  let energy0 = gas.kinetic(), past = 0;
  // Let each side settle behind its wall, for some ten collisions a disc. Bonds
  // release energy, so bring the temperature back to where it began each time.
  const rest = 10/meetings(count,d,dims)*(na===count ? cut : 1);
  gas.settle(rest,well>0 ? 4 : 1);
  // Every disc as fast as every other, in the direction that it has.
  if (settings.equal) {
    const saved = gas.save(), [,,vx,vy,,,vz] = saved.state;
    for (let i=0;i<count;i++) {
      const v2 = vx[i]*vx[i]+vy[i]*vy[i]+(vz ? vz[i]*vz[i] : 0), f = v2>0 ? Math.sqrt(dims/v2) : 0;
      if (!f) { vx[i] = Math.sqrt(dims); continue; } // at rest it has no direction
      vx[i] *= f; vy[i] *= f;
      if (vz) vz[i] *= f;
    }
    gas.load(saved,0);
    energy0 = gas.kinetic();
  }

  return {
    d,
    get engine() { return gas.engine; },
    get warming() { return gas.kinetic()/energy0-1; },
    get energy() { return dims/2*gas.kinetic()-well*gas.save().pairs.length/2/count; },
    get hits() { return past+gas.hits(); },
    squares:() => gas.squares(),
    lines:() => gas.lines(),
    run:t => gas.run(t),
    left:(t,x) => [gas.left(t,x,0,na),gas.left(t,x,na,count)],
    places:t => gas.places(t),
    save:() => ({...gas.save(),hits:past+gas.hits()}),
    /** Change the particles in `who` by hand at time t: their speeds by the factor `by`, or their places to `to`, from 0 to 1. */
    touch({who,by,to},t) {
      const {state,pairs} = gas.save(), [x,y,vx,vy,since,z,vz] = state;
      for (const i of who) {
        x[i] += vx[i]*(t-since[i]); y[i] += vy[i]*(t-since[i]);
        if (z) z[i] += vz[i]*(t-since[i]);
        since[i] = t;
        if (!by) continue;
        const f = factor(by,vx[i],vy[i],z ? vz[i] : 0);
        vx[i] *= f; vy[i] *= f;
        if (z) vz[i] *= f;
      }
      let bonds = pairs;
      if (to) {
        const at = gas.places(t), all = [at.u,at.v.map(v=>v*height),...(z ? [at.w.map(w=>w*height)] : [])], moved = new Set(who);
        shift(all,d,who,[to.u,to.v.map(v=>v*height),...(z ? [to.w.map(w=>w*height)] : [])]);
        for (const i of who) { x[i] = all[0][i]; y[i] = all[1][i]; if (z) z[i] = all[2][i]; }
        if (well>0) {
          bonds = [];
          for (let k=0;k<pairs.length;k+=2) if (!moved.has(pairs[k]) && !moved.has(pairs[k+1])) bonds.push(pairs[k],pairs[k+1]);
          for (const i of moved) for (let j=0;j<count;j++) {
            if (j===i || moved.has(j) && j<i || all.reduce((s,a)=>s+(a[i]-a[j])**2,0)>=(reach*d)**2) continue;
            bonds.push(Math.min(i,j),Math.max(i,j));
          }
        }
      }
      past += gas.hits();
      return gas.load({state,pairs:bonds},t);
    },
    /** Carry on with the other engine from where this one is, at time t. */
    use(name,t) {
      if (gas.engine===(name==="rust" ? "Rust" : "JavaScript")) return;
      const other = name==="rust" ? rustDiscs(all,[]) : jsDiscs(all,[]);
      const so = past+gas.hits();
      if (other?.load(gas.save(),t)) { gas = other; past = so; }
    },
    load(data,t) {
      const {state,pairs,hits=0} = data ?? {};
      if (!Number.isSafeInteger(hits) || hits<0) return false;
      if (!Array.isArray(state) || state.length!==columns || !Array.isArray(pairs) || pairs.length%2 || pairs.length>count*most) return false;
      if (!state.every(a=>Array.isArray(a) && a.length===count && a.every(Number.isFinite))) return false;
      if (!state[0].every(v=>v>-1e-6 && v<1+1e-6) || !state[1].every(v=>v>-1e-6 && v<height+1e-6)
        || !state[2].every(v=>Math.abs(v)<1e3) || !state[3].every(v=>Math.abs(v)<1e3)
        || !state[4].every(v=>v>=0 && v<=t+1e-6)) return false;
      if (dims===3 && (!state[5].every(v=>v>-1e-6 && v<height+1e-6) || !state[6].every(v=>Math.abs(v)<1e3))) return false;
      const bonds = new Uint8Array(count);
      for (let k=0;k<pairs.length;k+=2) {
        const [i,j] = [pairs[k],pairs[k+1]];
        if (!Number.isInteger(i) || !Number.isInteger(j) || i<0 || i>=j || j>=count || ++bonds[i]>most || ++bonds[j]>most) return false;
      }
      if (!gas.load(data,t)) return false;
      past = hits;
      return true;
    },
  };
}

const most = 32; // bonds to a disc: more than can lie between one and one and a half diameters
function jsDiscs({count,na,cut,well,d,dims,cells},start) {
  const d2 = d*d, R = well>0 ? reach*d : d, R2 = R*R, jump = 4*well;
  const [x,y,vx,vy,since,z,vz] = Array.from({length:7},(_,k)=>start[k] ?? new Float64Array(count));
  const stamp = new Uint32Array(count), [nx,ny,nz] = cells;
  const column = new Int32Array(count), row = new Int32Array(count), layer = new Int32Array(count);
  const head = new Int32Array(nx*ny*nz), next = new Int32Array(count), prev = new Int32Array(count);
  const bonds = new Set(), gap = wall({count,na,d});
  let walls = cut, hits = 0;
  // Nothing acts through the partition while it is closed.
  const apart = (i,j) => walls!==null && (i<na)!==(j<na);

  // A binary heap with the next event of each disc. An event is out of date
  // once either disc has collided since.
  let size = 0, room = 4*count+64;
  let when = new Float64Array(room), one = new Int32Array(room), two = new Int32Array(room), s1 = new Uint32Array(room), s2 = new Uint32Array(room);
  function push(t,i,j) {
    if (size===room) {
      room *= 2;
      const grow = old => { const a = new old.constructor(room); a.set(old); return a; };
      when = grow(when); one = grow(one); two = grow(two); s1 = grow(s1); s2 = grow(s2);
    }
    let k = size++;
    while (k) {
      const up = (k-1)>>1;
      if (when[up]<=t) break;
      when[k] = when[up]; one[k] = one[up]; two[k] = two[up]; s1[k] = s1[up]; s2[k] = s2[up];
      k = up;
    }
    when[k] = t; one[k] = i; two[k] = j; s1[k] = stamp[i]; s2[k] = j<0 ? 0 : stamp[j];
  }
  function pop() {
    const last = --size, t = when[last];
    let k = 0;
    for (;;) {
      let c = 2*k+1;
      if (c>=last) break;
      if (c+1<last && when[c+1]<when[c]) c++;
      if (when[c]>=t) break;
      when[k] = when[c]; one[k] = one[c]; two[k] = two[c]; s1[k] = s1[c]; s2[k] = s2[c];
      k = c;
    }
    when[k] = t; one[k] = one[last]; two[k] = two[last]; s1[k] = s1[last]; s2[k] = s2[last];
  }

  const key = (i,j) => i<j ? i*count+j : j*count+i;
  function enter(i) {
    const c = (layer[i]*ny+row[i])*nx+column[i], h = head[c];
    prev[i] = -1; next[i] = h;
    if (h>=0) prev[h] = i;
    head[c] = i;
  }
  function leave(i) {
    if (prev[i]>=0) next[prev[i]] = next[i];
    else head[(layer[i]*ny+row[i])*nx+column[i]] = next[i];
    if (next[i]>=0) prev[next[i]] = prev[i];
  }

  function meeting(a,b) {
    const i = a<b ? a : b, j = a<b ? b : a;
    const t = Math.max(since[i],since[j]);
    const wx = vx[j]-vx[i], wy = vy[j]-vy[i], wz = vz[j]-vz[i];
    const dx = x[j]+vx[j]*(t-since[j])-x[i]-vx[i]*(t-since[i]), dy = y[j]+vy[j]*(t-since[j])-y[i]-vy[i]*(t-since[i]);
    const dz = z[j]+vz[j]*(t-since[j])-z[i]-vz[i]*(t-since[i]);
    const rv = dx*wx+dy*wy+dz*wz, rr = dx*dx+dy*dy+dz*dz;
    // Only right at the edge does the distance leave any doubt.
    const inside = well>0 && (rr<R2*(1-1e-9) || rr<R2*(1+1e-9) && bonds.has(i*count+j));
    if (rv>=0 && !inside) return Infinity;
    const vv = wx*wx+wy*wy+wz*wz;
    if (rv<0) {
      const hit = rv*rv-vv*(rr-(inside ? d2 : R2));
      if (hit>=0) return t+Math.max(0,(-rv-Math.sqrt(hit))/vv);
      if (!inside) return Infinity;
    }
    return t+Math.max(0,(-rv+Math.sqrt(Math.max(0,rv*rv-vv*(rr-R2))))/vv);
  }
  // The next event of disc i: another disc, a wall or the edge of its cell.
  // Stored states do not change at a cell edge.
  function find(i) {
    const lo = walls!==null && i>=na ? walls+gap : 0, hi = walls!==null && i<na ? walls-gap : 1;
    let tx = Infinity, ty = Infinity, tz = Infinity;
    if (vx[i]>0) tx = Math.min((hi-x[i])/vx[i],column[i]<nx-1 ? ((column[i]+1)/nx-x[i])/vx[i] : Infinity);
    else if (vx[i]<0) tx = Math.min((lo-x[i])/vx[i],column[i]>0 ? (column[i]/nx-x[i])/vx[i] : Infinity);
    if (vy[i]>0) ty = ((row[i]+1)*height/ny-y[i])/vy[i];
    else if (vy[i]<0) ty = (row[i]*height/ny-y[i])/vy[i];
    if (vz[i]>0) tz = ((layer[i]+1)*height/nz-z[i])/vz[i];
    else if (vz[i]<0) tz = (layer[i]*height/nz-z[i])/vz[i];
    let best = Math.min(tx,ty), what = -1;
    if (tx<=ty) {
      const wall = vx[i]>0 ? hi : lo, edge = (column[i]+(vx[i]>0 ? 1 : 0))/nx;
      const hit = vx[i]>0 ? wall<=edge || column[i]===nx-1 : wall>=edge || column[i]===0;
      what = hit ? -1 : -2;
    } else what = (vy[i]>0 ? row[i]===ny-1 : row[i]===0) ? -3 : -4;
    if (tz<best) { best = tz; what = (vz[i]>0 ? layer[i]===nz-1 : layer[i]===0) ? -5 : -6; }
    best += since[i];
    const l1 = Math.min(nz-1,layer[i]+1), r1 = Math.min(ny-1,row[i]+1), c1 = Math.min(nx-1,column[i]+1);
    for (let l=Math.max(0,layer[i]-1);l<=l1;l++) for (let r=Math.max(0,row[i]-1);r<=r1;r++) for (let c=Math.max(0,column[i]-1);c<=c1;c++) {
      for (let j=head[(l*ny+r)*nx+c];j>=0;j=next[j]) if (j!==i && !apart(i,j)) {
        const t = meeting(i,j);
        if (t<best) { best = t; what = j; }
      }
    }
    push(best,i,what);
  }
  function move(i,t) {
    x[i] += vx[i]*(t-since[i]);
    y[i] += vy[i]*(t-since[i]);
    z[i] += vz[i]*(t-since[i]);
    since[i] = t;
    stamp[i]++;
  }
  function collide(i,j,t) {
    move(i,t); move(j,t);
    let dx = x[j]-x[i], dy = y[j]-y[i], dz = z[j]-z[i];
    const r = Math.sqrt(dx*dx+dy*dy+dz*dz);
    dx /= r; dy /= r; dz /= r;
    const v = (vx[j]-vx[i])*dx+(vy[j]-vy[i])*dy+(vz[j]-vz[i])*dz;
    let after = -v;
    if (well>0) {
      const k = key(i,j);
      if (!bonds.has(k)) { bonds.add(k); after = -Math.sqrt(v*v+jump); }
      // Within the well, a pair is at the core or at the outer edge.
      else if (v>0 && v*v>jump) { bonds.delete(k); after = Math.sqrt(v*v-jump); }
      else if (v<0) hits++;
    } else hits++;
    const half = (after-v)/2;
    vx[j] += half*dx; vy[j] += half*dy; vx[i] -= half*dx; vy[i] -= half*dy;
    vz[j] += half*dz; vz[i] -= half*dz;
    find(i); find(j);
  }
  function sort(t) {
    head.fill(-1);
    for (let i=0;i<count;i++) {
      column[i] = clampCell(x[i]+vx[i]*(t-since[i]),nx);
      row[i] = clampCell((y[i]+vy[i]*(t-since[i]))/height,ny);
      layer[i] = clampCell((z[i]+vz[i]*(t-since[i]))/height,nz);
      enter(i);
    }
  }
  function plan(t) {
    size = 0;
    sort(t);
    for (let i=0;i<count;i++) find(i);
  }
  function run(end) {
    while (size && when[0]<=end) {
      const t = when[0], i = one[0], j = two[0];
      const mine = s1[0]===stamp[i], current = mine && (j<0 || s2[0]===stamp[j]);
      pop();
      if (!current) { if (mine) find(i); }
      else if (j>=0) collide(i,j,t);
      else if (j===-1 || j===-3 || j===-5) {
        move(i,t);
        if (j===-1) vx[i] = -vx[i];
        else if (j===-3) vy[i] = -vy[i];
        else vz[i] = -vz[i];
        find(i);
      } else {
        leave(i);
        if (j===-2) column[i] += vx[i]>0 ? 1 : -1;
        else if (j===-4) row[i] += vy[i]>0 ? 1 : -1;
        else layer[i] += vz[i]>0 ? 1 : -1;
        enter(i);
        find(i);
      }
    }
  }
  const kinetic = (from=0,to=count) => { let e = 0; for (let i=from;i<to;i++) e += vx[i]*vx[i]+vy[i]*vy[i]+vz[i]*vz[i]; return e/(dims*(to-from)); };
  // At time 0, every pair in reach is bound unless the partition is between them.
  function bind() {
    sort(0);
    for (let i=0;i<count;i++) for (const l of near(layer[i],nz)) for (const r of near(row[i],ny)) for (const c of near(column[i],nx)) {
      for (let j=head[(l*ny+r)*nx+c];j>=0;j=next[j]) if (j>i && !apart(i,j) && (x[i]-x[j])**2+(y[i]-y[j])**2+(z[i]-z[j])**2<R2) bonds.add(key(i,j));
    }
  }
  const along = (i,t) => Math.max(0,Math.min(1,x[i]+vx[i]*(t-since[i])));

  return {
    engine:"JavaScript",
    run, kinetic:() => kinetic(),
    /** Meetings of two hard cores since time 0 or the last load. */
    hits:() => hits,
    /** The straight path of each disc along the box: its place, its velocity and when it was there. */
    lines() {
      const all = new Float64Array(3*count);
      for (let i=0,n=0;i<count;i++) { all[n++] = x[i]; all[n++] = vx[i]; all[n++] = since[i]; }
      return all;
    },
    /** The square of every speed. */
    squares:() => Float64Array.from(vx,(v,i)=>v*v+vy[i]*vy[i]+vz[i]*vz[i]),
    settle(rest,rounds) {
      if (well>0) bind();
      const sides = [[0,na],[na,count]].filter(([a,b])=>b>a), begin = sides.map(s=>kinetic(...s));
      for (let k=0;k<rounds;k++) {
        plan(0);
        run(rest);
        for (let i=0;i<count;i++) {
          x[i] += vx[i]*(rest-since[i]); y[i] += vy[i]*(rest-since[i]); z[i] += vz[i]*(rest-since[i]);
          since[i] = 0;
        }
        if (well>0) {
          sides.forEach(([a,b],n)=>{
            const scale = Math.sqrt(begin[n]/kinetic(a,b));
            for (let i=a;i<b;i++) { vx[i] *= scale; vy[i] *= scale; vz[i] *= scale; }
          });
        }
      }
      // Lift it. Pairs across it that are in reach now attract each other.
      walls = null;
      if (well>0) bind();
      hits = 0;
      plan(0);
    },
    left(t,cut,from,to) {
      let n = 0;
      for (let i=from;i<to;i++) if (along(i,t)<cut) n++;
      return n;
    },
    places(t) {
      const [u,v,w] = Array.from({length:dims},()=>new Float64Array(count));
      for (let i=0;i<count;i++) {
        u[i] = along(i,t);
        v[i] = Math.max(0,Math.min(1,(y[i]+vy[i]*(t-since[i]))/height));
        if (w) w[i] = Math.max(0,Math.min(1,(z[i]+vz[i]*(t-since[i]))/height));
      }
      return {u,v,w};
    },
    save:() => ({state:[x,y,vx,vy,since,...(dims===3 ? [z,vz] : [])].map(a=>Array.from(a)),
      pairs:[...bonds].sort((a,b)=>a-b).flatMap(k=>[Math.floor(k/count),k%count])}),
    load({state,pairs},t) {
      state.forEach((a,k)=>[x,y,vx,vy,since,z,vz][k].set(a));
      bonds.clear();
      for (let k=0;k<pairs.length;k+=2) bonds.add(key(pairs[k],pairs[k+1]));
      walls = null;
      stamp.fill(0);
      hits = 0;
      plan(t);
      return true;
    },
  };
}

return {filled, reach, diameter, excess, secondVirial, bondEnergy, contact, meetings, place, discs};
})();
// js/mixing-stats.js
const module16 = (() => {
const { meetings, contact } = module15;

// What statistical mechanics expects of the gas in the mixing lab, and the
// statistics that the lab collects to compare. The box is one wide, half as high
// and in three dimensions half as deep. At the start the velocity along each axis
// has variance one, so that kB T = 1 for particles of unit mass.

/** ln Γ(z) for z > 0 (Lanczos). */
function logGamma(z) {
  const c = [676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
  if (z<.5) return Math.log(Math.PI/Math.sin(Math.PI*z))-logGamma(1-z);
  const a = c.reduce((s,v,k)=>s+v/(z+k),.99999999999980993), t = z+6.5;
  return .5*Math.log(2*Math.PI)+(z-.5)*Math.log(t)-t+Math.log(a);
}
/** ln of the chance that k of n independent particles are in a share x of the box. */
const logBinomial = (n,x,k) => logGamma(n+1)-logGamma(k+1)-logGamma(n-k+1)+k*Math.log(x)+(n-k)*Math.log1p(-x);

/** Half the mean speed along one axis where all have the same speed and any direction. */
const evenFlux = dims => dims===3 ? Math.sqrt(3)/4 : Math.SQRT2/Math.PI;

/** Maxwell-Boltzmann distribution of speed, per unit speed. */
const maxwell = (v,T,dims) => dims===3 ? Math.sqrt(2/Math.PI)*v*v*Math.exp(-v*v/(2*T))/T**1.5 : v*Math.exp(-v*v/(2*T))/T;
const meanSpeed = (T,dims) => Math.sqrt((dims===3 ? 8/Math.PI : Math.PI/2)*T);

// Classes of speed that a gas in equilibrium fills equally. Each has an upper edge
// in v²/T. In three dimensions the edges follow from the integral of the distribution.
const classes = 20;
function edgesOf(dims) {
  if (dims===2) return Array.from({length:classes-1},(_,k)=>-2*Math.log1p(-(k+1)/classes));
  const edges = [], h = 1e-4;
  let sum = 0;
  for (let v=0;edges.length<classes-1;v+=h) {
    sum += h*maxwell(v+h/2,1,3);
    while (edges.length<classes-1 && sum>=(edges.length+1)/classes) edges.push((v+h)**2);
  }
  return edges;
}
const edges = {};
/** Boltzmann's H per particle above its equilibrium value, from the speeds in those classes: Σ p ln(p/q), with equal shares q.
 * `squares` has the square of every speed. */
function speedH(squares,dims) {
  const limits = edges[dims] ??= edgesOf(dims), n = squares.length, counts = new Uint32Array(classes);
  let T = 0;
  for (let i=0;i<n;i++) T += squares[i];
  T /= dims*n;
  for (let i=0;i<n;i++) {
    const e = squares[i]/T;
    let k = 0;
    while (k<classes-1 && e>=limits[k]) k++;
    counts[k]++;
  }
  return counts.reduce((s,c)=>c ? s+c/n*Math.log(c*classes/n) : s,0);
}
/** What chance leaves of it on average with n particles. The total and the temperature take one freedom each. */
const chanceH = n => (classes-2)/(2*n);

// Centres reach the walls. Within one diameter of a wall some directions have no
// partner, which is a share 1/π of them in two dimensions and 1/4 in three.
const walled = (d,dims) => 1-(dims===3 ? 10/4 : 6/Math.PI)*d;
/** Enskog's rate of collisions of one particle in a crossing time. */
const collisionRate = (count,d,eta,dims,T=1) => Math.sqrt(T)*meetings(count,d,dims)*contact(eta,dims)*walled(d,dims);
/** Enskog's coefficient of self-diffusion, in box widths squared per crossing time. */
const diffusivity = (count,d,eta,dims) => (dims===3 ? 3*.25/(8*count*d*d) : .5/(2*count*d))/(Math.sqrt(Math.PI)*contact(eta,dims));

/** Mean squared displacement across the box without its walls: straight flight at first, then diffusion. */
const wander = (t,D=Infinity) => D===Infinity ? t*t : 2*D*(t+D*Math.expm1(-t/D));
/** The same between walls a height L apart, for a Gaussian displacement of variance `free` and an even start. */
function between(free,L=.5) {
  let sum = 0;
  for (let k=1;k<400;k+=2) sum += Math.exp(-k*k*Math.PI**2*free/(2*L*L))/k**4;
  return L*L*(1/6-16/Math.PI**4*sum);
}

/** When points that bounce between 0 and 1 pass x after time a and up to b: [time, particle, 1 into the left or −1 out of it]. */
function passages(x,u0,du,a,b) {
  const list = [];
  for (let i=0;i<u0.length;i++) {
    const v = du[i], s = u0[i]+a*v, e = u0[i]+b*v, lo = Math.min(s,e), hi = Math.max(s,e);
    // Unfolded, the path is straight and passes x at 2k+x on its way right and at 2k−x on its way left.
    for (const [c,way] of [[x,-1],[-x,1]]) for (let k=Math.ceil((lo-c)/2);2*k+c<=hi;k++) if (v) list.push([(2*k+c-u0[i])/v,i,v>0 ? way : -way]);
  }
  return list.sort((p,q)=>p[0]-q[0]);
}
/** The same for solid particles from their straight paths at a and at b: place, velocity and time for each. One that has
 * turned in between was on its old path until then. */
function turnings(x,before,after,a,b) {
  const list = [];
  const leg = (i,at,v,since,from,to) => {
    const s = at+v*(from-since), e = at+v*(to-since);
    if (to>from && (s<x)!==(e<x)) list.push([Math.max(from,Math.min(to,since+(x-at)/v)),i/3,e<x ? 1 : -1]);
  };
  for (let i=0;i<after.length;i+=3) {
    const turn = Math.max(a,after[i+2]);
    leg(i,before[i],before[i+1],before[i+2],a,turn);
    leg(i,after[i],after[i+1],after[i+2],turn,b);
  }
  return list.sort((p,q)=>p[0]-q[0]);
}

/** What the mean squared displacement comes to between those walls, from these places between 0 and 1. An even start gives L²/6. */
const farthest = (places,L=.5) => L*L*(1/12+places.reduce((s,v)=>s+(v-.5)**2,0)/places.length);

/** log10 of the mean time between returns to the numbers on each side at the start, in crossing times, for points.
 * It is one over the rate at which the last particle crosses back. `flux` is half the mean speed along the box. */
function logReturn(mode,count,x,flux=1/Math.sqrt(2*Math.PI)) {
  let log;
  if (mode==="vacuum") log = Math.log(count*flux)+(count-1)*Math.log(x);
  else if (mode==="distinct") log = Math.log(flux*count*2)+(x*count)*Math.log(x)+(1-x)*count*Math.log1p(-x);
  else {
    // One species only has to restore its number. From one fewer a particle comes
    // in from the right, and from one more one goes out. Both are as likely.
    log = Math.log(2*flux*count)+logBinomial(count,x,x*count);
  }
  return -log/Math.LN10;
}

// Ticks for the displacement, evenly spread on a log scale up to six crossings.
const moments = [...new Set(Array.from({length:45},(_,k)=>Math.round(300**(k/44))))];
/** Everything that the lab collects while the clock runs. It is part of a saved state, so going back in time undoes it. */
function collect({count,x,rate,wait}) {
  const sigma = Math.sqrt(count*x*(1-x)), width = Math.max(1,Math.round(sigma/5));
  const lo = Math.max(0,Math.floor(count*x-4.5*sigma)), many = Math.ceil((Math.min(count,Math.ceil(count*x+4.5*sigma))-lo+1)/width);
  let since, counts, samples, returns, watched, home, spread;
  const whole = n => Number.isSafeInteger(n) && n>=0;
  const restart = (t,at=true) => {
    since = t; counts = Array(many).fill(0); samples = returns = watched = 0; home = at; spread = [];
  };
  restart(0);
  return {
    restart,
    get since() { return since; },
    /** Whether the displacement is due at tick n. */
    due:n => moments.includes(n-Math.floor(since*rate+1e-8)),
    displaced(t,value) { spread.push([t-since,value]); },
    /** The number on the left at a tick. Neighbouring ticks are much alike, so take every fifth. */
    count(n,t,left) {
      if (n%5 || t<since+wait) return;
      counts[Math.max(0,Math.min(many-1,Math.floor((left-lo)/width)))]++;
      samples++;
    },
    /** Whether the gas is as at the start. */
    look(now) {
      if (now && !home) returns++;
      home = now;
    },
    watch(by) { watched += by; },
    save:() => ({since,counts:[...counts],returns,watched,home,spread:spread.map(p=>[...p])}),
    load(data,t) {
      const ok = data && Number.isFinite(data.since) && data.since>=0 && data.since<=t && Array.isArray(data.counts) && data.counts.length===many
        && data.counts.every(whole) && whole(data.returns) && Number.isFinite(data.watched) && data.watched>=0 && typeof data.home==="boolean"
        && Array.isArray(data.spread) && data.spread.length<=moments.length && data.spread.every(p=>Array.isArray(p) && p.length===2 && p.every(v=>Number.isFinite(v) && v>=0));
      if (!ok) return restart(t);
      ({since,returns,watched,home} = data);
      counts = [...data.counts]; spread = data.spread.map(p=>[...p]);
      samples = counts.reduce((a,b)=>a+b,0);
    },
    frame:() => ({since,counts:[...counts],samples,returns,watched,spread:spread.map(p=>[...p]),lo,width,sigma,from:since+wait}),
  };
}

return {logGamma, logBinomial, evenFlux, maxwell, meanSpeed, classes, speedH, chanceH, collisionRate, diffusivity, wander, between, passages, turnings, farthest, logReturn, collect};
})();
// js/mixing.js
const module17 = (() => {
const { flight } = module14;
const { discs, diameter, excess, filled } = module15;
const { collect, speedH, diffusivity, farthest, passages, turnings } = module16;

// Thermodynamic entropy difference in kB, ideal gas in an insulated rigid
// container. For two filled chambers equal density makes x both the volume
// fraction on the left and its mole fraction. The vacuum starts on the right.
function mixingEntropy(mode,n,x) {
  if (!(Number.isSafeInteger(n) && n>0 && Number.isFinite(x) && x>0 && x<1)) throw new RangeError("Invalid expansion settings");
  if (mode==="same") return 0;
  if (mode==="vacuum") return -n*Math.log(x);
  if (mode==="distinct") return -n*(x*Math.log(x)+(1-x)*Math.log1p(-x));
  throw new RangeError("Unknown mixing mode");
}

// What the volume of the discs adds to the gain in kB when the gas thins out.
// Two gases of equal discs at equal density gain nothing extra by mixing.
const volumeGain = (mode,n,x,eta=filled,dims=2) => mode==="vacuum" ? n*(excess(eta/x,dims)-excess(eta,dims)) : 0;

// The fraction of the box that particles fill at `size` times the usual radius,
// and the largest such size. The crowded side starts no fuller than 40% in two
// dimensions or 30% in three, where discs placed at random still find room.
const fillOf = (size,dims) => filled*size**dims;
function largest({mode,left,count,dim}) {
  const share = mode==="vacuum" ? Math.round(count*left/100)/count : 1;
  return Math.floor(((dim==="3" ? .3 : .4)*share/filled)**(1/dim)*20+1e-9)/20;
}

// Rust moves the particles unless JavaScript is asked for. Both give the same bits.
const engine = compute => compute==="js" ? "js" : "rust";

// Straight paths and elastic bounces in a rectangular box of two or three dimensions.
// Time is measured in box widths travelled at the one-axis thermal speed.
// Initial Cartesian velocities are independent unit normal variates.
// With `collide` on, the particles are hard discs and `attract` is the depth of
// a well around each, in units of kB times the initial temperature.
function expansion({mode,count,left,collide="off",attract=0,size=1,dim="2",launch="thermal",compute="auto"},{random}) {
  // A jump of more than 50 crossings leaves out the statistics of all but its end.
  const rate = 50, intervals = 6*rate, long = 50*rate;
  const tick = t => Math.floor(t*rate+Math.max(1e-8,Number.EPSILON*t*rate));
  const x = Math.round(count*left/100)/count;
  const na = mode==="vacuum" ? count : Math.round(x*count), nb = count-na;
  const ds = mixingEntropy(mode,count,x);
  const interacting = collide==="on", dims = +dim, fill = fillOf(size,dims);
  let start, gas;
  if (interacting) gas = discs({count,na,cut:x,well:attract,dims,fill,equal:launch==="equal"},random,engine(compute));
  else {
    const [u0,v0,du,dv,w0,dw] = Array.from({length:2*dims},()=>new Float64Array(count));
    for (let i=0;i<count;i++) {
      const speed = Math.sqrt(-2*Math.log1p(-random())), angle = 2*Math.PI*random();
      u0[i] = i<na ? random()*x : x+random()*(1-x);
      v0[i] = random();
      du[i] = speed*Math.cos(angle);
      dv[i] = 2*speed*Math.sin(angle);
      if (w0) {
        w0[i] = random();
        dw[i] = 2*Math.sqrt(-2*Math.log1p(-random()))*Math.cos(2*Math.PI*random());
      }
    }
    // All equally fast, each in the direction that it has.
    if (launch==="equal") for (let i=0;i<count;i++) {
      const v2 = du[i]**2+dv[i]**2/4+(dw ? dw[i]**2/4 : 0), f = v2>0 ? Math.sqrt(dims/v2) : 0;
      if (!f) { du[i] = Math.sqrt(dims); continue; } // at rest it has no direction
      du[i] *= f; dv[i] *= f;
      if (dw) dw[i] *= f;
    }
    start = w0 ? {u0,v0,du,dv,w0,dw} : {u0,v0,du,dv};
    gas = flight(start,na,engine(compute));
  }
  // A coarse partition only sees how many of each species occupy each side.
  // Stirling's leading entropy reduces to minus a sum of binary divergences
  // from uniform density. Combining counts first erases artificial labels.
  function deficit(l,r) {
    if (!l && !r) return 0;
    return (l ? l*Math.log(l/((l+r)*x)) : 0) + (r ? r*Math.log(r/((l+r)*(1-x))) : 0);
  }
  // What somebody has changed by hand: the energy put in, in kB times the
  // temperature at the start, and for free particles the energy before that.
  let touched = false, added = 0, warming = 0, energy0;
  function energy() {
    if (interacting) return count*gas.energy;
    let e = 0;
    for (let i=0;i<count;i++) e += start.du[i]**2+start.dv[i]**2/4+(start.dw ? start.dw[i]**2/4 : 0);
    return e/2;
  }
  // The speeds of free particles only change by hand.
  let freeH;
  const unevenness = () => interacting ? speedH(gas.squares(),dims) : freeH ??= speedH(squares({start}),dims);
  // Statistics over time. They begin once the gas has had time to spread, which
  // takes longest where many collisions leave only diffusion.
  const wait = interacting ? Math.max(2,Math.ceil(3/(Math.PI**2*diffusivity(count,diameter(count,dims,fill),fill,dims)))) : 2;
  const stats = collect({count,x,rate,wait});
  // A few particles return to one side often, and briefly. Every passage of the
  // old partition counts. Solid ones turn between ticks, so follow their paths closely.
  const watching = count<=100, looks = watching && interacting ? 8 : 1;
  const home = ([la,lb]) => mode==="same" ? la+lb===na : la===na && lb===0;
  let paths = watching && interacting && gas.lines();
  function watch(k) {
    const a = Math.max(stats.since,(k-1)/(rate*looks)), b = k/(rate*looks), was = sides(a);
    let list;
    if (interacting) { const now = gas.lines(); list = turnings(x,paths,now,a,b); paths = now; }
    else list = passages(x,start.u0,start.du,a,b);
    for (const [,i,way] of list) { was[i<na ? 0 : 1] += way; stats.look(home(was)); }
    stats.look(home(gas.left(b,x)));
    stats.watch(b-a);
  }
  // How many are on the left at a, from the paths that held then.
  function sides(a) {
    if (!interacting) return gas.left(a,x);
    const n = [0,0];
    for (let i=0;i<count;i++) if (paths[3*i]+paths[3*i+1]*(a-paths[3*i+2])<x) n[i<na ? 0 : 1]++;
    return n;
  }
  // Displacements are measured across the box, where the gas is even from the start.
  let across = gas.places(0).v, from = 0, limit = 1/24;
  function displacement(t) {
    const {v} = gas.places(t);
    let sum = 0;
    for (let i=0;i<count;i++) sum += (v[i]-across[i])**2;
    return sum/4/count;
  }
  function observe(n) {
    const t = n/rate, now = measure(t);
    stats.count(n,t,now.la+now.lb);
    if (stats.since===from && stats.due(n)) stats.displaced(t,displacement(t));
    trace.push(now);
  }
  function anew(t) {
    stats.restart(t,home(t===0 ? [na,0] : gas.left(t,x)));
    // A link to a gas changed by hand has these places too, so keep them short.
    across = gas.places(t).v.map(v=>Math.round(v*1e6)/1e6);
    limit = farthest(across);
    from = t;
    freeH = undefined;
    if (paths) paths = gas.lines();
  }
  let last;
  function measure(t) {
    if (last?.t===t) return last;
    const [la,lb] = t===0 ? [na,0] : gas.left(t,x);
    const gap = mode==="same" ? deficit(la+lb,count-la-lb) : deficit(la,na-la)+deficit(lb,nb-lb);
    return last = {t,la,lb,change:t===0 ? 0 : ds-gap,h:unevenness(),hits:interacting ? gas.hits : 0};
  }
  const trace = [measure(0)];
  return {
    t:0,
    advance(by) {
      const t = this.t+by, end = tick(t);
      if (!(by>0 && Number.isSafeInteger(end))) return;
      // The initial velocities give the exact positions at any time.
      const fine = t => Math.floor(t*rate*looks+Math.max(1e-7,Number.EPSILON*t*rate*looks));
      for (let k=Math.max(fine(this.t)+1,(end-long)*looks),stop=fine(t);k<=stop;k++) {
        const at = k/(rate*looks);
        gas.run?.(at);
        if (watching) watch(k);
        if (k%looks===0) observe(k/looks);
      }
      if (trace.length>intervals+1) trace.splice(0,trace.length-intervals-1);
      this.t = Math.abs(t-end/rate)<1e-10 ? end/rate : t;
      gas.run?.(this.t);
    },
    set(next,keys) {
      if (keys.some(k=>k!=="compute" && k!=="pace")) return false;
      if (keys.includes("compute")) gas.use(engine(next.compute),this.t);
      return true;
    },
    /** Change the gas by hand now. `who` lists particles, and `by` or `to` says what happens to them. */
    touch({who,by,to}) {
      const {t} = this;
      // A closed partition keeps each particle on its own side.
      const gap = interacting && nb ? diameter(count,dims,fill)/2 : 1e-9;
      if (to && t===0) to = {...to,u:to.u.map((u,n)=>who[n]<na ? Math.min(u,x-gap) : Math.max(u,x+gap))};
      const before = energy();
      energy0 ??= before;
      if (!who.length || !gas.touch({who,by,to},t)) return false;
      const after = energy();
      anew(t);
      touched = true;
      added += after-before;
      if (!interacting) warming = after/energy0-1;
      last = undefined;
      return true;
    },
    /** A gas changed by hand cannot be had from its seed. This is all of it, and `revive` takes it back. */
    keep() {
      if (!touched) return;
      return {t:this.t,added,stats:stats.save(),across:Array.from(across),...(interacting ? gas.save() : {energy0,start:Object.values(start).filter(ArrayBuffer.isView).map(a=>Array.from(a))})};
    },
    revive(data) {
      if (!Number.isFinite(data?.t) || data.t<0 || data.t>1e9 || !Number.isFinite(data.added)) return false;
      if (interacting) { if (!gas.load(data,data.t)) return false; }
      else {
        const own = Object.values(start), {start:given,energy0:e} = data;
        if (!(e>0 && e<1e12) || !Array.isArray(given) || given.length!==own.length) return false;
        if (!given.every((a,k)=>Array.isArray(a) && a.length===count && a.every(v=>Number.isFinite(v) && Math.abs(v)<(k===2 || k===3 || k===5 ? 100 : 1e12)))) return false;
        own.forEach((a,k)=>a.set(given[k]));
        start.edit = 1;
        gas.refresh();
        energy0 = e;
        warming = energy()/e-1;
      }
      ({added} = data);
      touched = true;
      last = undefined;
      this.t = data.t;
      anew(data.t);
      const {across:places} = data;
      // Without the places that displacements are measured from, count anew.
      if (Array.isArray(places) && places.length===count && places.every(v=>Number.isFinite(v) && v>=0 && v<=1)) {
        stats.load(data.stats,data.t);
        if (stats.since===data.stats?.since) { across = Float64Array.from(places); from = stats.since; limit = farthest(across); }
      }
      trace.length = 0;
      trace.push(measure(data.t));
      return true;
    },
    save() {
      return {t:this.t,...gas.save?.(),stats:stats.save()};
    },
    load(data) {
      if (!Number.isFinite(data?.t) || data.t<0 || !Number.isSafeInteger(tick(data.t))) return false;
      if (interacting && !gas.load(data,data.t)) return false;
      stats.load(data.stats,data.t);
      if (paths) paths = gas.lines();
      last = undefined;
      this.t = data.t;
      trace.length = 0;
      trace.push(measure(tick(data.t)/rate));
      return true;
    },
    frame() {
      const {t} = this;
      // The first na particles began on the left. Places are worked out only
      // where they are needed, which for a large free gas is never.
      return {mode,dims,x,count,na,nb,ds,start,...(interacting && gas.places(t)),engine:gas.engine,
        diameter:interacting ? diameter(count,dims,fill) : 0,warming:interacting ? gas.warming : warming,touched,added,
        extra:interacting ? volumeGain(mode,count,x,fill,dims) : 0,fill,...(interacting && {squares:gas.squares()}),stats:{...stats.frame(),limit,looked:watching},trace:[...trace],...measure(t)};
    },
  };
}

/** Where every particle of a frame is, from 0 to 1 along the box, down it and, in three dimensions, into it. */
function places(f) {
  return f.u ? {u:f.u,v:f.v,w:f.w} : flight(f.start,f.na).places(f.t);
}

/** The square of the speed of every particle of a frame. Free ones are worked out once for each change by hand. */
function squares({start,squares:given}) {
  if (given) return given;
  const kept = known.get(start);
  if (kept && kept.edit===start.edit) return kept.all;
  const {du,dv,dw,edit} = start, all = Float64Array.from(du,(v,i)=>v*v+dv[i]**2/4+(dw ? dw[i]**2/4 : 0));
  known.set(start,{edit,all});
  return all;
}
const known = new WeakMap();

return {mixingEntropy, volumeGain, fillOf, largest, expansion, places, squares};
})();
// labs/mixing-plots.js
const module18 = (() => {
const { maxwell, meanSpeed, chanceH, collisionRate, diffusivity, wander, between, logReturn, logBinomial, evenFlux } = module16;
const { squares } = module17;
const { axes, timeAxis } = module9;
const { ink, soft, hot, cold, label, stroke } = module8;

// The statistics of the mixing lab. Each has a plot, and for the page its own
// readings, key and note.
const whole = n => n.toLocaleString("en-GB");
const figures = (v,n=3) => Number.isFinite(v) ? String(+v.toPrecision(n)) : "–";
const samples = (lo,hi,n,f) => Array.from({length:n+1},(_,i)=>{ const v = lo+(hi-lo)*i/n; return [v,f(v)]; });
const bars = ({x,y},list,colour) => list.map(([a,b,v])=>v>0 ? `<rect x="${x(a)}" y="${y(v)}" width="${Math.max(.5,x(b)-x(a)-.6).toFixed(2)}" height="${(y(0)-y(v)).toFixed(2)}" fill="${colour}" opacity=".7"/>` : "").join("");
const dashed = 'stroke-dasharray="6 5"';
const middle = (text,y=127) => label(284,y,text,soft,17);
// A round number a little above v for the top of an axis.
function above(v,steps=[1,2,4,8,10]) {
  const p = 10**Math.floor(Math.log10(v)), k = steps.find(k=>k*p>=v*(1-1e-9));
  return k*p;
}
// Round numbers between two ends, about five of them.
function round(lo,hi) {
  const p = 10**Math.floor(Math.log10((hi-lo)/4)), step = p*[1,2,5,10].find(k=>k*p>=(hi-lo)/5.5), list = [];
  for (let k=Math.ceil(lo/step-1e-9);k*step<=hi*(1+1e-12);k++) list.push(+(k*step).toPrecision(8));
  return list;
}
// The same for a vertical axis in four parts, closer to v.
const top4 = v => above(v,[1,1.2,1.6,2,2.4,3.2,4,6,8,10]);
const solid = f => f.diameter>0, attracted = f => solid(f) && f.params.attract>0;
const temperatureOf = (all,dims) => all.reduce((a,b)=>a+b,0)/all.length/dims;
// The temperature that this gas has now. Points at the start are a sample at 1.
const heat = f => f.touched || solid(f) ? temperatureOf(squares(f),f.dims) : 1;
const even = f => f.params.launch==="equal";

// Counts on the left over time, against independent particles.
const counts = {
  label:"Fluctuations",
  chart(f) {
    const {count,x,stats:{counts,samples:taken,lo,width,sigma,from}} = f;
    // The binomial distribution, drawn smoothly through its values at whole numbers.
    const last = Math.min(count,lo+counts.length*width-1);
    const law = samples(lo,last,240,k=>width*Math.exp(logBinomial(count,x,k)));
    const top = top4(1.15*Math.max(...law.map(([,p])=>p),...counts.map(c=>taken>20 ? c/taken : 0)));
    const unit = 100/count, left = (lo-.5)*unit, right = (lo+counts.length*width-.5)*unit;
    const frame = axes({x:[left,right],y:[0,top],xlabel:"On the left (% of all)",ylabel:"Share of the time",title:"Fluctuations",
      value:taken ? "Spread "+figures(100*spreadOf(f)/count,2)+"% · expected "+figures(100*sigma/count,2)+"%":"Counting starts at "+figures(from),
      xticks:round(Math.max(0,left),Math.min(100,right))});
    return frame.grid+(taken ? bars(frame,counts.map((c,i)=>[(lo+i*width-.5)*unit,(lo+(i+1)*width-.5)*unit,c/taken]),hot):"")
      +frame.curve(law.map(([k,p])=>[k*unit,p]),ink,2.4);
  },
  info(f) {
    const {count,stats:{samples:taken,sigma}} = f;
    return {rows:[["Counts taken",whole(taken)],["Spread measured",taken>1 ? figures(spreadOf(f))+" particles":"–"],["Spread expected",figures(sigma)+" particles"],["Spread / total",figures(100*sigma/count,2)+"%"]],
      legend:[["This gas",hot],["Independent particles",ink]],
      note:"Each particle is on the left with chance x, whatever the others do, so the number there follows the binomial distribution. Its spread √(Nx(1−x)) grows more slowly than N. With 100 times more particles the percentage varies 10 times less, and for a real gas nobody would notice. "
        +(solid(f) ? "Solid particles get in each other's way, so their numbers vary a little less. ":"")+"Neighbouring counts are alike, so give it time or raise the playback speed."};
  },
};
function spreadOf({stats:{counts,samples:taken,lo,width}}) {
  const at = i => lo+i*width+(width-1)/2, mean = counts.reduce((s,c,i)=>s+c*at(i),0)/taken;
  return Math.sqrt(counts.reduce((s,c,i)=>s+c*(at(i)-mean)**2,0)/taken);
}

// Two gases have a distribution each. They are equal only once the gases share their energy.
const kinds = f => f.mode==="distinct" ? [["Gas A",hot,0,f.na],["Gas B",cold,f.na,f.count]] : [["This gas",hot,0,f.count]];
const speeds = {
  label:"Speeds",
  chart(f) {
    const {dims} = f, all = squares(f), T = temperatureOf(all,dims), list = kinds(f), split = list.length>1;
    const fewest = Math.min(...list.map(([,,from,to])=>to-from));
    const end = Math.max(4,above(4*Math.sqrt(T),[1,2,4,6,8,10]));
    // As many bars for the width of the curve in a hot gas as in a usual one.
    const n = Math.round(Math.max(12,Math.min(60,3*Math.cbrt(fewest)))*Math.min(2,end/4/Math.max(1,Math.sqrt(T)))), step = end/n;
    const shares = list.map(([,,from,to])=>{
      const tally = Array(n).fill(0);
      for (let i=from;i<to;i++) { const k = Math.floor(Math.sqrt(all[i])/step); if (k<n) tally[k]++; }
      return tally.map(c=>c/(to-from)/step);
    });
    const peak = maxwell(Math.sqrt((dims-1)*T),T,dims);
    const frame = axes({x:[0,end],y:[0,top4(Math.max(1.15*peak,Math.min(1.05*Math.max(...shares.flat()),3*peak)))],xlabel:"Speed",ylabel:"Share per unit speed",title:"Speeds now",value:"T = "+T.toFixed(3)+" T₀"});
    const cap = frame.y(0)-218;
    // Outlines keep both gases visible where their bars overlap.
    const outline = (values,colour) => frame.curve([[0,0],...values.flatMap((v,k)=>[[k*step,v],[(k+1)*step,v]]),[end,0]],colour,2,'class="species"');
    return frame.grid+`<defs><clipPath id="speed-plot"><rect x="79" y="${cap}" width="410" height="218"/></clipPath></defs><g clip-path="url(#speed-plot)">`
      +list.map(([,colour],g)=>split ? `<g opacity=".45">${bars(frame,shares[g].map((v,k)=>[k*step,(k+1)*step,v]),colour)}</g>`+outline(shares[g],colour)
        :bars(frame,shares[g].map((v,k)=>[k*step,(k+1)*step,v]),colour)).join("")
      +frame.curve(samples(0,end,200,v=>maxwell(v,T,dims)),ink,2.4)+"</g>";
  },
  info(f) {
    const all = squares(f), T = temperatureOf(all,f.dims), list = kinds(f);
    const mean = (from,to) => { let sum = 0; for (let i=from;i<to;i++) sum += Math.sqrt(all[i]); return figures(sum/(to-from)); };
    return {rows:[...(list.length>1 ? list.map(([name,,from,to])=>["Temperature of "+name.replace("Gas","gas"),temperatureOf(all.subarray(from,to),f.dims).toFixed(3)+" T₀"]):[]),
        ...list.map(([name,,from,to])=>[list.length>1 ? "Mean speed of "+name.replace("Gas","gas"):"Mean speed",mean(from,to)]),["Mean speed expected",figures(meanSpeed(T,f.dims))]],
      legend:[...list.map(([name,colour])=>[name,colour]),["Maxwell–Boltzmann",ink]],
      note:(list.length>1 ? "Each gas has its own bars. Their particles have equal masses, so at one temperature they have the same distribution. Heat one gas while the partition is closed, then press Play. ":"")
        +"The curve is the Maxwell–Boltzmann distribution with the energy that "+(list.length>1 ? "both gases have together. ":"this gas has. ")
        +(solid(f) ? "Collisions share the energy out and bring any gas to it. Start with all speeds equal, or heat a few particles, and watch."
          :"Points never meet, so each keeps its speed for ever. Start with all speeds equal, or heat a few particles: nothing brings them back to the curve until collisions are on.")
        +" Speeds are in units of the root-mean-square speed along one axis at the start, and T₀ is the usual temperature there."};
  },
};

// Boltzmann's H above its value in equilibrium, in two parts.

const entropy = {
  label:"H-theorem",
  chart(f) {
    const {trace,ds,count,t,window,h,change} = f, bounds = window ?? [0,Math.max(6,t)];
    const list = [...trace.filter(s=>s.t>=bounds[0]-1e-9 && s.t<t),{t:Math.min(t,bounds[1]),h,change}].map(s=>({...s,gap:Math.max(0,(ds-s.change)/count)}));
    const top = top4(1.1*Math.max(.35,...list.map(s=>Math.max(s.h,s.gap))));
    const frame = axes({...timeAxis(bounds,"Time (box crossings)"),y:[0,top],ylabel:"H above equilibrium",title:"Boltzmann's H",value:"Per particle · "+figures(list.at(-1).h+list.at(-1).gap)});
    const end = list.at(-1);
    return frame.grid+frame.curve(bounds.map(v=>[v,Math.min(top,chanceH(count))]),soft,2,dashed)
      +frame.curve(list.map(s=>[s.t,s.gap]),cold,2.6)+frame.dot(end.t,end.gap,cold)
      +frame.curve(list.map(s=>[s.t,s.h]),hot,2.6)+frame.dot(end.t,end.h,hot);
  },
  info(f) {
    const gap = Math.max(0,(f.ds-f.change)/f.count);
    return {rows:[["H from places",figures(gap)],["H from speeds",figures(f.h)],["Left by chance in speeds","≈ "+figures(chanceH(f.count),2)]],
      legend:[["Places",cold],["Speeds",hot],["Chance in speeds",soft]],
      note:"H is the average of ln f, where f is how crowded a place or a speed is. It is lowest in equilibrium, and minus NkB times its fall is the entropy gained. The places even out with or without collisions. The speeds "
        +(solid(f) ? "reach the Maxwell–Boltzmann distribution after a few collisions each. Start with all speeds equal to see it.":"cannot change without collisions. Turn them on, and start with all speeds equal.")
        +" It wobbles by chance, more so for few particles. Places count as two regions and speeds as 20 classes, which is why H can fall although the motion is reversible."
        +(attracted(f) ? " With attraction the energy moves between motion and bonds, and H leaves out the bonds.":"")};
  },
};

const pace = f => solid(f) ? collisionRate(f.count,f.diameter,f.fill,f.dims,heat(f)) : 0;
// Over the last half crossing, or longer where collisions are rare.
function measured(list,i,count) {
  const end = list[i];
  let j = i;
  while (j>0 && (end.t-list[j].t<.1 || (end.hits-list[j].hits<400 && end.t-list[j].t<.5))) j--;
  return end.t-list[j].t<.099 ? undefined : 2*(end.hits-list[j].hits)/count/(end.t-list[j].t);
}
const collisions = {
  label:"Collisions",
  chart(f) {
    const {trace,t,window,count,hits} = f, bounds = window ?? [0,Math.max(6,t)], theory = pace(f);
    const list = [...trace.filter(s=>s.t<t-1e-9),{t,hits}], rates = [];
    list.forEach((s,i)=>{ const r = measured(list,i,count); if (r!==undefined && s.t>=bounds[0]-1e-9) rates.push([s.t,r]); });
    const top = solid(f) ? top4(1.15*Math.max(theory,...rates.map(([,r])=>r))) : 1;
    const now = rates.at(-1)?.[1];
    const frame = axes({...timeAxis(bounds,"Time (box crossings)"),y:[0,top],ylabel:"Collisions per crossing",title:"Collisions of one particle",value:solid(f) && now!==undefined ? "Now "+figures(now):""});
    return frame.grid+(solid(f) ? (attracted(f) ? "":frame.curve(bounds.map(v=>[v,theory]),ink,2,dashed))+frame.curve(rates,hot,2.6)+(rates.length ? frame.dot(...rates.at(-1),hot):"")
      :middle("Points never meet. Turn on Particle collisions."));
  },
  info(f) {
    const list = [...f.trace.filter(s=>s.t<f.t-1e-9),{t:f.t,hits:f.hits}], now = measured(list,list.length-1,f.count), theory = pace(f);
    const path = rate => rate>0 ? figures(100*meanSpeed(heat(f),f.dims)/rate)+"% of the box":"–";
    return {rows:solid(f) ? [["Collisions so far",whole(f.hits)],["Collisions per crossing",now===undefined ? "–":figures(now)],...(attracted(f) ? []:[["Expected once even",figures(theory)]]),
        ["Mean free path",path(now)],...(attracted(f) ? []:[["Mean free path expected",path(theory)]])]:[["Mean free path","No limit"]],
      legend:solid(f) ? [["This gas",hot],...(attracted(f) ? []:[["Kinetic theory",ink]])]:[["This gas",hot]],
      note:solid(f) ? "The mean free path is the mean speed over the collision rate, and a crossing is the time to go one box length. A gas that expands into a vacuum starts crowded, so its rate falls. "
        +(attracted(f) ? "Attraction pulls particles together and raises the rate. The dashed line of kinetic theory is for hard particles alone, so it is left out.":"The dashed line is Enskog's rate for an even gas. Larger particles meet more often.")
        :"Points have no size, so they never meet and their free path ends only at the walls. Turn on Particle collisions."};
  },
};

const tens = v => v===0 ? "1" : v<0 ? String(+(10**v).toFixed(6)) : String(10**v);
const diffusion = {
  label:"Diffusion",
  chart(f) {
    const {count,dims,stats:{spread,limit}} = f, usable = !f.touched && !(even(f) && !solid(f)), D = solid(f) ? diffusivity(count,f.diameter,f.fill,dims):Infinity;
    const clip = v => Math.log10(Math.max(1.0001e-4,v)), x = [Math.log10(.02),Math.log10(6)], y = [-4,-1];
    const frame = axes({x,y,xticks:[.03,.1,.3,1,3].map(Math.log10),yticks:[-4,-3,-2,-1],xtickLabel:v=>figures(10**v,1),ytickLabel:tens,
      xlabel:"Time (box crossings)",ylabel:"Mean square distance",title:"Distance from the start",value:spread.length ? "Now "+figures(spread.at(-1)[1]):"Play to begin"});
    const line = (g,colour,attr,hi=x[1]) => frame.curve(samples(x[0],hi,120,v=>clip(g(10**v))),colour,2.2,attr);
    const edge = Math.log10(limit), reached = Math.log10(Math.sqrt(.1));
    return frame.grid+frame.curve([[x[0],edge],[x[1],edge]],soft,2,dashed)+(f.touched ? "":line(t=>t*t,cold,dashed,reached))
      +(usable && !attracted(f) ? line(t=>between(wander(t,D)),ink):"")
      +spread.filter(([t,v])=>t>=.0199 && v>1e-4).map(([t,v])=>frame.dot(Math.min(x[1],Math.log10(t)),Math.min(y[1],Math.log10(v)),hot,4)).join("");
  },
  info(f) {
    const {count,dims,stats:{spread,limit}} = f, D = solid(f) ? Math.sqrt(heat(f))*diffusivity(count,f.diameter,f.fill,dims):0;
    return {rows:[["Mean square distance",spread.length ? figures(spread.at(-1)[1]):"–"],["Limit set by the walls",figures(limit)],...(solid(f) && !attracted(f) ? [["Diffusion coefficient expected",figures(D)]]:[])],
      legend:[["This gas",hot],...(f.touched ? []:[["Straight flight",cold]]),...(f.touched || attracted(f) || even(f) && !solid(f) ? []:[["Expected",ink]]),["Walls",soft]],
      note:"How far the particles have gone up or down, squared and averaged, in box lengths. "+(f.touched ? "The limit set by the walls is for the places where they were at your last change. ":"That is across the direction of mixing, where the gas is even from the start. ")+"It grows as t² while they fly straight"
        +(solid(f) ? ", and as t once collisions turn them many times: that is diffusion. Use many particles to see both slopes. The walls end the growth. The curve joins Enskog's diffusion coefficient to straight flight, and is approximate."
          :". Without collisions it goes on until the walls end the growth. Turn on collisions with many particles and the slope changes to t, which is diffusion.")
        +(solid(f) && f.mode==="vacuum" ? " A gas that expands into a vacuum starts crowded, so it lags behind the curve at first.":"")};
  },
};

// Nitrogen at 300 K crosses 10 cm in this many seconds at its speed along one axis.
const crossing = .1/Math.sqrt(1.380649e-23*300/(28.0134*1.66053907e-27));
const age = 4.35e17, year = 3.156e7;
const power = log => Math.abs(log)<4 ? figures(10**log) : "10"+[...String(Math.round(log))].map(c=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[c] ?? "⁻").join("");
function lasting(log) {
  const s = log+Math.log10(crossing);
  if (s>Math.log10(age)) return power(s-Math.log10(age))+" ages of the universe";
  const v = 10**s;
  return v<1e-3 ? figures(v*1e6,2)+" µs" : v<1 ? figures(v*1e3,2)+" ms" : v<3600 ? figures(v,2)+" s" : v<86400 ? figures(v/3600,2)+" hours" : v<year ? figures(v/86400,2)+" days" : whole(+(v/year).toPrecision(2))+" years";
}
// Half the mean speed along the box sets how often particles cross back. Collisions
// share out any heat added by hand, and points keep the speeds that they were given.
// At equal density each of two gases has N crossings to offer, N_A/x = N_B/(1−x), so
// their own means count equally, however many particles each has.
function expected(f) {
  const own = solid(f) || !f.touched ? [] : kinds(f).map(([,,from,to])=>{ let sum = 0; for (let i=from;i<to;i++) sum += Math.abs(f.start.du[i]); return sum/(to-from); });
  const thermal = Math.sqrt(heat(f)/(2*Math.PI));
  const flux = solid(f) ? thermal : f.touched ? own.reduce((a,b)=>a+b)/own.length/2 : even(f) ? evenFlux(f.dims) : thermal;
  return n => logReturn(f.mode,n,f.x,flux);
}
const recurrence = {
  label:"Return",
  chart(f) {
    const {count,stats:{returns,watched}} = f, end = count<=20 ? 20 : count<=40 ? 40 : above(1.05*count), law = expected(f), log = law(count);
    const high = Math.max(law(end),1), low = Math.min(-1,Math.floor(law(4))), step = Math.max(1,above((high-low)/5)), yticks = [];
    for (let v=Math.ceil(low/step)*step;v<=high*1.02+step;v+=step) yticks.push(v);
    const y = [low,yticks.at(-1)];
    const frame = axes({x:[0,end],y,yticks,xlabel:"Number of particles",ylabel:"log₁₀ of the time",title:"Time between returns",value:"Expected "+power(log)+" crossings",
      xtickLabel:v=>v>=1e5 ? v/1e6+"M" : v>=1e3 ? +(v/1e3).toPrecision(3)+"k" : String(Math.round(v)),ytickLabel:v=>v>=1e5 ? v/1e3+"k" : String(v).replace("-","−")});
    const place = frame.x(count), seen = returns ? Math.log10(watched/returns) : undefined;
    return frame.grid+frame.curve(samples(4,end,160,law),ink,2.4)
      +`<circle class="target" cx="${place}" cy="${frame.y(log)}" r="9" fill="none" stroke="${ink}" stroke-width="2"/>`
      +(seen===undefined ? "":frame.dot(count,Math.max(y[0],seen),hot,5.5));
  },
  info(f) {
    const {count,mode,stats:{returns,watched,looked}} = f, log = expected(f)(count);
    return {rows:[["Returns seen",looked ? whole(returns)+" in "+figures(watched)+" crossings":"Only watched up to 100 particles"],["Mean time between them",returns ? figures(watched/returns)+" crossings":"–"],
        ["Expected for points",power(log)+" crossings"],["In 10 cm of nitrogen",lasting(log)]],
      legend:[["This gas",hot],["Expected",ink]],
      note:(mode==="vacuum" ? "A return means that every particle is back on the left. ":mode==="distinct" ? "A return means that every particle is back on its own side. ":"With one gas a return only needs the same number on the left, whoever they are, so it happens all the time. ")
        +"Nothing forbids it. "+(mode==="same" ? "Compare Two gases, where the same motion almost never counts as a return.":"Each extra particle makes it rarer by the same factor, and that alone makes the expansion look one-way. Try Vacuum with 4 to 10 particles at a high playback speed.")
        +(solid(f) ? " The expected time is for points. Large solid particles take longer, because they have less room to gather in.":"")};
  },
};

const statistics = {fluctuations:counts,maxwell:speeds,boltzmann:entropy,collisions,diffusion,recurrence};

return {statistics};
})();
// labs/cloud-gl.js
const module19 = (() => {
// Draw a large free gas with WebGL 2. The graphics card works out where every
// particle is, counts the particles in each pixel and turns the counts into
// colour. The counts that the lab shows never come from here: the card works in
// single precision, which is plenty for a picture and too little for a boundary.
const vertex = `#version 300 es
precision highp float;
in vec4 start;
in vec2 deep;
uniform float t;
uniform int na;
uniform vec2 size;
uniform bool turned;
uniform float lens[12];
out vec2 kind;
void main() {
  vec2 p = start.xy + t * start.zw;
  p = 1.0 - abs(p - 2.0 * floor(p / 2.0) - 1.0);
  if (turned) {
    float w = deep.x + t * deep.y;
    vec3 q = vec3(p, 1.0 - abs(w - 2.0 * floor(w / 2.0) - 1.0)) - 0.5;
    float k = 1.0 / (1.0 - dot(vec3(lens[8], lens[9], lens[10]), q) * lens[11]);
    p = vec2(lens[0] + dot(vec3(lens[2], lens[3], lens[4]), q) * k, lens[1] + dot(vec3(lens[5], lens[6], lens[7]), q) * k) / size;
  }
  // Aim at the middle of the pixel. Cards round places to a fraction of one.
  p = (min(floor(p * size), size - 1.0) + 0.5) / size;
  kind = gl_VertexID < na ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  gl_PointSize = 1.0;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - 2.0 * p.y, 0.0, 1.0);
}`;
const count = `#version 300 es
precision highp float;
in vec2 kind;
out vec4 colour;
void main() { colour = vec4(kind, 0.0, 0.0); }`;
const screen = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;
const shade = `#version 300 es
precision highp float;
uniform highp sampler2D counts;
uniform vec3 first, second;
uniform float strength;
out vec4 colour;
void main() {
  vec2 n = texelFetch(counts, ivec2(gl_FragCoord.xy), 0).xy;
  float all = n.x + n.y;
  if (all == 0.0) { colour = vec4(0.0); return; }
  float alpha = 1.0 - exp(-strength * all);
  colour = vec4((n.x * first + n.y * second) / all * alpha, alpha);
}`;

/** Single precision blurs the picture after this long. */
const longest = 2000;

/** `force` takes a slow software renderer too. Gives null where there is none that serves. */
function cloudGL(force=false) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2",{antialias:false,depth:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:!force});
  if (!gl) return null;
  const close = () => { if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext(); };
  try {
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw Error("No float target");
    const link = (...sources) => {
      const program = gl.createProgram();
      for (const [k,source] of sources.entries()) {
        const shader = gl.createShader(k ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        gl.attachShader(program,shader);
      }
      gl.bindAttribLocation(program,0,"start");
      gl.bindAttribLocation(program,1,"deep");
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      return Object.assign(name=>gl.getUniformLocation(program,name),{program});
    };
    const points = link(vertex,count), paint = link(screen,shade);
    const filled = gl.createVertexArray(), empty = gl.createVertexArray(), buffer = gl.createBuffer(), third = gl.createBuffer(), frame = gl.createFramebuffer();
    gl.bindVertexArray(filled);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,third);
    gl.vertexAttribPointer(1,2,gl.FLOAT,false,0,0);
    let texture, held, edit, W = 0, H = 0;
    return {
      canvas, close,
      name() {
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "";
      },
      /** True if the canvas now has the picture. */
      draw({start,na,t,width,height,lens,first,second,strength,finish}) {
        if (gl.isContextLost() || t>longest) return false;
        const n = start.u0.length;
        if (held!==start || edit!==start.edit) {
          const data = new Float32Array(4*n);
          for (let i=0;i<n;i++) { data[4*i] = start.u0[i]; data[4*i+1] = start.v0[i]; data[4*i+2] = start.du[i]; data[4*i+3] = start.dv[i]; }
          gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
          gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
          // In two dimensions the second attribute stays off and reads as 0.
          gl.bindVertexArray(filled);
          if (start.w0) {
            const more = new Float32Array(2*n);
            for (let i=0;i<n;i++) { more[2*i] = start.w0[i]; more[2*i+1] = start.dw[i]; }
            gl.bindBuffer(gl.ARRAY_BUFFER,third);
            gl.bufferData(gl.ARRAY_BUFFER,more,gl.STATIC_DRAW);
            gl.enableVertexAttribArray(1);
          } else gl.disableVertexAttribArray(1);
          held = start;
          edit = start.edit;
        }
        gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
        if (W!==width || H!==height) {
          gl.deleteTexture(texture);
          texture = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D,texture);
          // Half floats count up to 2048 in a pixel without an error.
          gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,width,height);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
          if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) return false;
          canvas.width = W = width; canvas.height = H = height;
        }
        gl.viewport(0,0,W,H);
        gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE,gl.ONE);
        gl.useProgram(points.program);
        gl.bindVertexArray(filled);
        gl.uniform1f(points("t"),t);
        gl.uniform1i(points("na"),na);
        gl.uniform1i(points("turned"),+!!lens);
        if (lens) gl.uniform1fv(points("lens"),lens);
        gl.uniform2f(points("size"),W,H);
        gl.drawArrays(gl.POINTS,0,n);
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        gl.useProgram(paint.program);
        gl.bindVertexArray(empty);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.uniform3f(paint("first"),...first.map(v=>v/255));
        gl.uniform3f(paint("second"),...second.map(v=>v/255));
        gl.uniform1f(paint("strength"),strength);
        gl.drawArrays(gl.TRIANGLES,0,3);
        if (finish) gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        return gl.getError()===gl.NO_ERROR && !gl.isContextLost();
      },
    };
  } catch {
    close();
    return null;
  }
}

return {longest, cloudGL};
})();
// labs/box.js
const module20 = (() => {
// The box of the mixing lab in three dimensions. u runs along it, v down it and w
// into it, each from 0 to 1. It is half as high and half as deep as it is long.
const { basis, ink, soft, hot, cold, stroke, round } = module8;
const { places } = module17;
const { see } = module14;

const azimuth = 15, tilt = -12, distance = 3.4;
/** The part of the diagram that holds the box, whichever way it is turned. */
const area = {x:14,y:34,w:482,h:248};
const corners = Array.from({length:8},(_,k)=>[k&1,k>>1&1,k>>2]);

/** A lens as `see` takes it, in the units of the diagram, and its scale. */
function lensFor(camera) {
  const [right,down,eye] = basis({...camera,pitch:camera.pitch+tilt},azimuth);
  const share = ([x,y,z]) => [x,-z/2,-y/2]; // of u, v and w
  const look = [0,0,...share(right),...share(down),...share(eye),camera.perspective ? 1/distance : 0];
  const at = corners.map(c=>see(look,...c)), range = k => { const a = at.map(p=>p[k]); return [Math.min(...a),Math.max(...a)]; };
  const [l,r] = range(0), [t,b] = range(1), zoom = Math.min((area.w-16)/(r-l),(area.h-12)/(b-t));
  const lens = look.map((v,k)=>k>1 && k<8 ? v*zoom : v);
  lens[0] = area.x+area.w/2-zoom*(l+r)/2;
  lens[1] = area.y+area.h/2-zoom*(t+b)/2;
  return {lens,zoom};
}
const line = (lens,points) => "M"+points.map(p=>see(lens,...p).slice(0,2).map(round).join(" ")).join("L");
/** The four corners of the partition at x. */
const pane = (lens,x) => [[x,0,0],[x,1,0],[x,1,1],[x,0,1]].map(p=>see(lens,...p));
const depth = ([,,,,,,,,zu,zv,zw],u,v,w) => zu*(u-.5)+zv*(v-.5)+zw*(w-.5);

/** The order from back to front, and how near each particle is: 0 at the back of the box and 1 at its front. */
function layers(lens,{u,v,w}) {
  const n = u.length, all = corners.map(c=>depth(lens,...c)), back = Math.min(...all), span = Math.max(...all)-back;
  const near = new Float32Array(n), bins = 1024, count = new Uint32Array(bins+1), order = new Uint32Array(n);
  const bin = i => Math.min(bins-1,Math.floor(near[i]*bins));
  for (let i=0;i<n;i++) { near[i] = Math.max(0,(depth(lens,u[i],v[i],w[i])-back)/span); count[bin(i)+1]++; }
  for (let k=0;k<bins;k++) count[k+1] += count[k];
  for (let i=0;i<n;i++) order[count[bin(i)]++] = i;
  return {order,near};
}

/** The box as SVG. With `bare` the particles are left to the canvas. */
function solidBox(frame,bare) {
  const {lens,x,t,radius,na,mode} = frame;
  // The edges that meet at the far corner are behind everything.
  const far = corners.reduce((a,b)=>depth(lens,...a)<depth(lens,...b) ? a : b);
  let behind = "", before = "";
  for (const a of corners) for (let k=0;k<3;k++) if (!a[k]) {
    const b = a.with(k,1);
    if ([0,1,2].every(j=>j===k || a[j]===far[j])) behind += line(lens,[a,b]);
    else before += line(lens,[a,b]);
  }
  const partition = stroke(line(lens,[[x,0,0],[x,1,0],[x,1,1],[x,0,1]])+"Z",t ? soft:ink,t ? 1.3:2.4,t ? "none":ink,
    t ? 'stroke-dasharray="6 5"':'fill-opacity=".14"');
  const shell = body => `<g class="solid-box">`+stroke(behind,soft,1.2,"none",'opacity=".5"')+body+stroke(before,soft,1.8)+"</g>";
  if (bare) return shell(partition);
  const at = places(frame), {order,near} = layers(lens,at);
  const sides = ["",""], eye = lens[11] ? .5+lens[8]/lens[11]>x : lens[8]>0; // is the eye to the right of the partition?
  for (const i of order) {
    const [cx,cy,k] = see(lens,at.u[i],at.v[i],at.w[i]), right = t ? at.u[i]>=x : i>=na;
    sides[+(right===eye)] += `<circle cx="${round(cx)}" cy="${round(cy)}" r="${round(radius*k)}" fill="url(#ball-${i<na || mode!=="distinct" ? "a":"b"})" opacity="${round(.5+.5*near[i])}"/>`;
  }
  const ball = (id,colour) => `<radialGradient id="ball-${id}" cx=".36" cy=".32" r=".72"><stop offset=".15" stop-color="${colour}"/><stop offset="1" stop-color="color-mix(in srgb, ${colour} 45%, black)"/></radialGradient>`;
  return `<defs>${ball("a",hot)}${ball("b",cold)}</defs>`+shell(sides[0]+partition+sides[1]);
}

return {area, lensFor, pane, layers, solidBox};
})();
// labs/cloud.js
const module21 = (() => {
// Above a few hundred particles the box is drawn on a canvas over the diagram.
// Dots shrink so that together they cover a fixed part of the box. Once they
// are finer than the screen, each pixel shows how many particles lie in it.
const { hot, cold, ink, soft } = module8;
const { cloudGL } = module19;
const { flight, see } = module14;
const { places } = module17;
const { area, layers, pane } = module20;

const box = {x:33,y:45,w:444,h:222}; // in the flat view. The turned box has an area of its own
const region = frame => frame.lens ? area : box;
const most = 500;

/** The radius of a symbol in the units of the diagram. */
const symbol = (count,share=1) => Math.min(5.6,.3*Math.sqrt(box.w*box.h*share/count),.226*Math.sqrt(box.w*box.h/count));

let last, sprites, drawn = "";
const element = () => document.querySelector("#cloud");

function cloud(stage,frame) {
  const canvas = element();
  if (!canvas) return;
  last = frame && frame.count>most ? {stage,frame} : undefined;
  canvas.hidden = !last;
  if (last) draw(canvas,stage,frame);
}
/** What drew the picture, or nothing when the diagram itself has the particles. */
const drawnBy = () => last ? drawn : "";
/** The same picture for a saved SVG. */
const cloudImage = () => last
  ? (({x,y,w,h})=>`<image x="${x}" y="${y}" width="${w}" height="${h}" href="${element().toDataURL()}"/>`)(region(last.frame)) : "";

if (typeof ResizeObserver!=="undefined" && typeof document!=="undefined") {
  const watch = new ResizeObserver(()=>{ if (last) draw(element(),last.stage,last.frame); });
  const stage = document.querySelector("#stage");
  if (stage) watch.observe(stage);
}

function colour(ctx,stage,value) {
  const name = value.match(/--[\w-]+/)[0];
  ctx.fillStyle = getComputedStyle(stage).getPropertyValue(name).trim();
  const hex = ctx.fillStyle;
  return {hex,rgb:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))};
}

function draw(canvas,stage,frame) {
  const {start,na,count,radius,t,x,mode,params} = frame, {compute} = params, box = region(frame);
  const m = stage.getScreenCTM(), parent = canvas.parentNode.getBoundingClientRect();
  if (!m || !m.a) return;
  const dpr = Math.min(3,window.devicePixelRatio || 1);
  const W = Math.round(box.w*m.a*dpr), H = Math.round(box.h*m.d*dpr);
  if (canvas.width!==W || canvas.height!==H) { canvas.width = W; canvas.height = H; }
  // Keep to the pixels of the screen, or the browser would smear each dot over two.
  const exact = [(m.e+box.x*m.a)*dpr,(m.f+box.y*m.d)*dpr], [left,top] = exact.map(Math.round);
  Object.assign(canvas.style,{left:left/dpr-parent.left+"px",top:top/dpr-parent.top+"px",width:W/dpr+"px",height:H/dpr+"px"});
  const ctx = canvas.getContext("2d");
  const first = colour(ctx,stage,hot), second = mode==="distinct" ? colour(ctx,stage,cold) : first;
  const r = radius*m.a*dpr;
  ctx.clearRect(0,0,W,H);
  // The same lens in the pixels of the canvas.
  const lens = frame.lens?.map((v,k)=>k>7 ? v : k===0 ? (v-box.x)*m.a*dpr+exact[0]-left : k===1 ? (v-box.y)*m.a*dpr+exact[1]-top : v*m.a*dpr);
  if (lens && r>=.7) {
    drawn = "JavaScript";
    spheres(ctx,frame,lens,r,[first.hex,second.hex]);
    return outline(ctx,lens,frame,stage,m.a*dpr);
  }
  if (r>=1.2) {
    const {u,v} = places(frame);
    drawn = "JavaScript";
    const size = Math.ceil(2*r+2), name = [r,first.hex,second.hex].join();
    if (sprites?.name!==name) sprites = {name,dots:[first,second].map(({hex})=>{
      const dot = document.createElement("canvas");
      dot.width = dot.height = size;
      const c = dot.getContext("2d");
      c.fillStyle = hex;
      c.arc(size/2,size/2,r,0,2*Math.PI);
      c.fill();
      return dot;
    })};
    // Before the partition opens, clip the symbols of each side to that side.
    for (const [from,to,lo,hi] of t ? [[0,count,0,W]] : [[0,na,0,x*W],[na,count,x*W,W]]) {
      ctx.save();
      ctx.beginPath(); ctx.rect(lo,0,hi-lo,H); ctx.clip();
      for (let i=from;i<to;i++) ctx.drawImage(sprites.dots[i<na ? 0 : 1],u[i]*W-size/2,v[i]*H-size/2);
      ctx.restore();
    }
    return;
  }
  // One particle is plainly visible when they are sparse. When each pixel has
  // many, the strength is set so that a uniform gas is neither faint nor solid.
  const look = {first:first.rgb,second:second.rgb,strength:Math.min(1.6,(lens ? .5 : .9)*W*H/count)};
  const scene = {start,na,t,width:W,height:H,lens,...look};
  if (start && (compute==="gpu" || compute==="auto" && count>=enough && faster(scene))) {
    const gl = renderer(compute==="gpu");
    if (gl?.draw(scene)) {
      ctx.drawImage(gl.canvas,0,0);
      drawn = "WebGL 2";
      if (lens) outline(ctx,lens,frame,stage,m.a*dpr);
      return;
    }
  }
  const engine = start && compute!=="js" ? rust(start,na) : undefined;
  const [a,b] = engine ? engine.cloud(t,W,H,lens) : histogram(frame,W,H,lens);
  shade(ctx,a,b,W,H,look);
  drawn = engine?.engine ?? "JavaScript";
  if (lens) outline(ctx,lens,frame,stage,m.a*dpr);
}

// Spheres from back to front, fainter further away.
let balls;
function spheres(ctx,frame,lens,r,colours) {
  const at = places(frame), {order,near} = layers(lens,at), size = 64, name = colours.join();
  if (balls?.name!==name) balls = {name,dots:colours.map(colour=>{
    const dot = Object.assign(document.createElement("canvas"),{width:size,height:size}), c = dot.getContext("2d");
    c.arc(size/2,size/2,size/2-1,0,2*Math.PI);
    c.fillStyle = colour;
    c.fill();
    const shade = c.createRadialGradient(.38*size,.34*size,.1*size,size/2,size/2,.6*size);
    shade.addColorStop(0,"rgb(0 0 0 / 0)");
    shade.addColorStop(1,"rgb(0 0 0 / .6)");
    c.fillStyle = shade;
    c.fill();
    return dot;
  })};
  for (const i of order) {
    const [x,y,k] = see(lens,at.u[i],at.v[i],at.w[i]), R = r*k;
    ctx.globalAlpha = .45+.55*near[i];
    ctx.drawImage(balls.dots[i<frame.na ? 0 : 1],x-R,y-R,2*R,2*R);
  }
  ctx.globalAlpha = 1;
}
// The partition again, over a cloud that would hide it.
function outline(ctx,lens,{x,t},stage,scale) {
  ctx.beginPath();
  for (const [p,q] of pane(lens,x)) ctx.lineTo(p,q);
  ctx.closePath();
  ctx.strokeStyle = ctx.fillStyle = colour(ctx,stage,t ? soft : ink).hex;
  ctx.globalAlpha = .18;
  if (!t) ctx.fill();
  ctx.globalAlpha = .85;
  ctx.lineWidth = (t ? 1.2 : 2.2)*scale;
  ctx.setLineDash(t ? [6*scale,5*scale] : []);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

// Auto times both ways to draw on this device and keeps the quicker, once for each
// size of gas. A software renderer can take ten times as long as Rust. Below this
// number Rust needs only a few milliseconds, so there is nothing to gain.
const enough = 50000, quicker = new Map();
function faster(scene) {
  const size = Math.round(2*Math.log10(scene.start.u0.length));
  if (!quicker.has(size)) {
    const gl = renderer(false), engine = rust(scene.start,scene.na);
    const time = f => { const begin = performance.now(); return f() ? performance.now()-begin : Infinity; };
    // The first picture includes sending the particles to the card.
    const card = () => gl?.draw({...scene,finish:true});
    quicker.set(size,!!card() && time(card)<time(()=>(engine ?? flight(scene.start,scene.na,"js")).cloud(scene.t,scene.width,scene.height,scene.lens)));
  }
  return quicker.get(size);
}

// One WebGL context for the page, made when it is first wanted.
let gl, forced;
function renderer(force) {
  if (gl===undefined || (gl===null && force && !forced)) {
    forced = force;
    try { gl = cloudGL(force); } catch { gl = null; }
  }
  return gl;
}
let held;
function rust(start,na) {
  if (held?.start!==start) held = {start,engine:flight(start,na,"rust")};
  else if (held.edit!==start.edit) held.engine.refresh();
  held.edit = start.edit;
  return held.engine.engine==="Rust" ? held.engine : undefined;
}
function histogram(frame,W,H,lens) {
  if (frame.start) return flight(frame.start,frame.na,"js").cloud(frame.t,W,H,lens);
  const {u,v,w,na,count} = frame, a = new Uint32Array(W*H), b = new Uint32Array(W*H);
  for (let i=0;i<count;i++) {
    const [p,q] = lens ? see(lens,u[i],v[i],w[i]) : [u[i]*W,v[i]*H];
    const k = Math.min(H-1,Math.floor(q))*W+Math.min(W-1,Math.floor(p));
    if (i<na) a[k]++;
    else b[k]++;
  }
  return [a,b];
}
function shade(ctx,a,b,W,H,{first,second,strength}) {
  const image = ctx.createImageData(W,H), out = image.data;
  const alpha = Uint8ClampedArray.from({length:256},(_,n)=>255*(1-Math.exp(-strength*n)));
  for (let k=0;k<a.length;k++) {
    const n = a[k]+b[k];
    if (!n) continue;
    for (let c=0;c<3;c++) out[4*k+c] = (a[k]*first[c]+b[k]*second[c])/n;
    out[4*k+3] = alpha[Math.min(n,255)];
  }
  ctx.putImageData(image,0,0);
}

return {most, symbol, cloud, drawnBy, cloudImage, shade};
})();
// labs/mixing.js
const module22 = (() => {
const { define, range, choice } = module6;
const { expansion, mixingEntropy, places, largest, fillOf } = module17;
const { diameter } = module15;
const { axes, timeAxis } = module9;
const { statistics } = module18;
const { meetings } = module15;
const { symbol, most } = module21;
const { lensFor, solidBox } = module20;
const { ink, soft, hot, cold, label, stroke, round } = module8;

const modes = [["vacuum","Vacuum"],["distinct","Two gases"],["same","Same gas"]];
const duration = 6;
const amount = x => +(100*x).toFixed(2)+"%";
const gain = (n,share) => whole(n)+" ln(1/"+share.toFixed(2)+")";
const whole = n => n.toLocaleString("en-GB");
const hundredths = v => v.toLocaleString("en-GB",{minimumFractionDigits:2,maximumFractionDigits:2});
const signed = v => (v<-.005 ? "−":v>.005 ? "+":"")+hundredths(Math.abs(v));
const warmth = v => (v<-.0005 ? "−":v>.0005 ? "+":"")+Math.abs(100*v).toFixed(1)+"%";
// Following each collision takes far longer than free flight.
// Larger ones collide more often.
const ceiling = p => p.collide!=="on" ? 1e6 : p.attract>0 ? 1000 : +(10000/Math.max(1,Math.min(p.size,largest(p)))).toPrecision(2);
// How far the clock can be speeded up, in powers of two, before this is more than a browser can follow.
function fastest(p) {
  const fill = fillOf(Math.min(p.size,largest(p)),+p.dim), d = diameter(p.count,+p.dim,fill);
  const work = p.collide==="on" ? p.count*(10+meetings(p.count,d,+p.dim))*(p.attract>0 ? 8 : 1)/2e6 : p.count/2e6;
  return Math.max(0,Math.min(6,Math.floor(-Math.log2(work))));
}
const percent = v => +(100*v).toPrecision(2)+"%";

function stage(frame) {
  const {t,x,start,radius,mode,na,nb,la,lb,count,canvas,lens} = frame;
  let {u,v} = frame;
  const cut = round(33+444*x), left = la+lb, distinct = mode==="distinct";
  const wall = "M33 45H477V267H33Z";
  const partition = stroke("M"+cut+" 45V267",t ? soft:ink,t ? 1.5:4,"none",t ? 'stroke-dasharray="6 5"':"")
    +stroke("M"+(cut-7)+" 36l7 9 7 -9Zm0 240 7 -9 7 9Z",ink,1,ink);
  // The count is determined by the centre of a point particle. Clip
  // enlarged symbols at walls instead of shifting the centres inwards.
  const bounds = t ? [[33,477]] : [[33,cut],[cut,477]];
  if (!lens && !(canvas && count>most)) ({u,v} = places({t,start,na,u,v}));
  const at = i => [33+444*u[i],round(45+222*v[i])];
  const span = i => t ? [0,count] : i ? [na,count] : [0,na];
  const paint = (from,to,colour) => {
    if (to<=from) return "";
    if (count<=most) return Array.from({length:to-from},(_,k)=>{
      const [cx,cy] = at(from+k);
      return `<circle cx="${cx}" cy="${cy}" r="${round(radius)}" fill="${colour}" opacity=".92"/>`;
    }).join("");
    let d = "";
    for (let i=from;i<to;i++) { const [cx,cy] = at(i); d += "M"+round(cx)+" "+cy+"h0"; }
    return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${(2*radius).toFixed(3)}" stroke-linecap="round"/>`;
  };
  // The live page draws a large number on a canvas instead.
  const dots = lens || canvas && count>most ? "" : bounds.map(([left,right],i)=>{
    const clip = `<defs><clipPath id="mixing-${i}"><rect x="${left}" y="45" width="${right-left}" height="222"/></clipPath></defs>`;
    const [from,to] = span(i), swap = Math.min(to,Math.max(from,na));
    const symbols = paint(from,swap,hot)+paint(swap,to,distinct ? cold : hot);
    return clip+`<g clip-path="url(#mixing-${i})">${symbols}</g>`;
  }).join("");
  const details = distinct
    ? label(123,304,"Gas A · "+whole(na),hot,21)+label(387,304,"Gas B · "+whole(nb),cold,21)
    : label(255,304,(mode==="same" ? "One species · ":"Free expansion · ")+whole(count)+" particles",hot,20);
  return label(33,24,"Left · "+whole(left),ink,21,"start")+label(255,24,t ? "Open":"Partition",soft,19)
    +label(477,24,"Right · "+whole(count-left),ink,21,"end")
    +(lens ? solidBox(frame,canvas && count>most) : stroke(wall,soft,2,"var(--well)")+partition+dots)+details;
}

// Discs are drawn to scale. Symbols for points have a size that suits their number.
// Without a camera a box in three dimensions is seen from the front.
function sized(f) {
  const {lens,zoom=444} = f.dims===3 && f.camera ? lensFor(f.camera) : {};
  return {...f,lens,radius:f.diameter ? zoom*f.diameter/2 : symbol(f.count,f.mode==="vacuum" ? f.x : 1)};
}

const tones = {vacuum:hot,distinct:cold,same:soft};
function limit({mode,x,ds,count,change}) {
  const now = change/count, {x:across,y:up,grid,curve,dot} = axes({x:[20,80],y:[0,1.8],xlabel:"Initial left volume (%)",ylabel:"ΔS / (N kB)",
    title:"Entropy gain",value:"Now "+(now<-.0005 ? "−":"")+Math.abs(now).toFixed(3)+" · equilibrium "+(ds/count).toFixed(3),yticks:[0,.4,.8,1.2,1.6]});
  const lines = modes.map(([m])=>{
    const values = Array.from({length:121},(_,j)=>[20+j/2,mixingEntropy(m,1,.2+j/200)]);
    return curve(values,tones[m],mode===m ? 4:2,mode===m ? "":'stroke-dasharray="6 5"');
  }).join("");
  // The gas as it is now climbs from 0 to the ring on the curve. A crowd pushed
  // together by hand can lie below the plot, and then an arrow points to it.
  const place = across(100*x), low = now<-.02;
  const climb = low ? "":stroke("M"+place+" "+up(0)+"V"+up(now),tones[mode],5,"none",'opacity=".55" stroke-linecap="round"');
  const ring = `<circle class="target" cx="${place}" cy="${up(ds/count)}" r="9" fill="none" stroke="${ink}" stroke-width="2"/>`;
  const marker = low ? stroke("M"+(place-7)+" "+(up(0)-24)+"h14l-7 11Z",ink,1,ink,'class="now"')
    :dot(100*x,now,ink,5.5).replace("<circle","<circle class=\"now\"");
  return grid+lines+climb+ring+marker;
}

function occupancy({mode,trace,x,t,la,lb,na,nb,count,window}) {
  const distinct = mode==="distinct";
  const end = Math.max(duration,trace.at(-1).t), bounds = window ?? [end-duration,end];
  const {grid,curve,dot} = axes({...timeAxis(bounds,"Time (box crossings)"),y:[0,100],ylabel:"On the left (%)",
    title:"Fraction on the left",value:"Uniform · "+amount(x)});
  const fraction = ({la,lb}) => distinct ? 100*la/na:100*(la+lb)/count;
  // Particles move between recorded samples. At the live edge show the
  // current counts on the last tick until the next full step is recorded.
  const last = {t:Math.min(t,bounds[1]),la,lb};
  const frames = trace.filter(s=>s.t>=bounds[0]-1e-9 && s.t<last.t);
  frames.push(last);
  return grid+curve(bounds.map(v=>[v,x*100]),soft,2,'stroke-dasharray="6 5"')
    +curve(frames.map(s=>[s.t,fraction(s)]),hot,2.6)+dot(last.t,fraction(last),hot)
    +(distinct ? curve(frames.map(s=>[s.t,100*s.lb/nb]),cold,2.6)+dot(last.t,100*last.lb/nb,cold):"");
}

const mixing = define({
  name:"mixing",tab:"Mixing",title:"Free expansion and mixing",stats:true,
  line:"Lift a partition in an insulated box. Does removing it change the entropy if both sides hold the same gas?",
  params:{
    mode:choice("Preparation",modes,"distinct"),
    left:range("Initial left volume",[20,80,5],50,{unit:"%",whole:true}),
    count:range("Particles",[4,1e6,1],80,{whole:true,log:true,limits:p=>[4,ceiling(p)],
      hint:p=>"4 to "+whole(ceiling(p))+(p.collide==="on" ? " with collisions":"")}),
    dim:choice("Space",[["2","2D"],["3","3D"]],"2"),
    collide:choice("Particle collisions",[["off","Off · points"],["on","On · solid"]],"off"),
    size:range("Particle size",[.2,2.8,.05],1,{text:v=>v.toFixed(2)+"×",off:p=>p.collide!=="on",limits:p=>[.2,largest(p)],
      hint:p=>p.collide==="on" ? "Collision radius "+percent(diameter(p.count,+p.dim,fillOf(p.size,+p.dim))/2)+" of the box length, filling "+percent(fillOf(p.size,+p.dim))+" of the box"
        :"Needs collisions. Points have no size"}),
    // A well holds more neighbours in three dimensions, so a shallower one already binds.
    attract:range("Attraction",[0,1,.1],0,{text:v=>v ? v.toFixed(1)+" kT":"Off",off:p=>p.collide!=="on",limits:p=>[0,p.dim==="3" ? .5 : 1],
      hint:p=>p.collide==="on" ? "Depth of the well around each "+(p.dim==="3" ? "sphere":"disc"):"Needs collisions, or points would clump together"}),
    launch:choice("Starting speeds",[["thermal","Thermal"],["equal","All equal"]],"thermal"),
    pace:range("Playback speed",[0,6,1],0,{whole:true,text:v=>2**v+"×",limits:p=>[0,fastest(p)],
      hint:p=>fastest(p) ? "Up to "+2**fastest(p)+"× for this gas":"Fewer particles can run faster"}),
    compute:choice("Computation",[["auto","Auto"],["js","JavaScript"],["rust","Rust"],["gpu","WebGL 2"]],"auto"),
  },
  // The closed box is half of the comparison, so wait for Play.
  waits:true,
  solid:params=>params.dim==="3",
  touches:sized,
  computed:(frame,drawn)=>"Computation · "+frame.engine+" moves"+(drawn ? ", "+drawn+" draws":""),
  clock:{end:duration,step:.02,pace:p=>.36*2**p.pace,unit:"crossings"},
  simulate:expansion,
  plots:["entropy","occupancy",...Object.keys(statistics)],plotLabels:["Entropy","Occupancy",...Object.values(statistics).map(s=>s.label)],stageLabel:"Box",
  pictures:{stage:f=>stage(sized(f)),cloud:sized,chart:(f,key)=>key==="occupancy" ? occupancy(f):statistics[key]?.chart(f) ?? limit(f)},
  resultTitle:"From partition to equilibrium",
  info(frame,plot) {
    const {mode,count,x,na,nb,la,lb,ds,change,t,diameter,warming,extra,touched,added,params} = frame, own = statistics[plot]?.info(frame);
    const body = params.dim==="3" ? "sphere":"disc", interacting = diameter>0, attracted = interacting && params.attract>0;
    const distinct = mode==="distinct", vacuum = mode==="vacuum";
    const rows = distinct ? [["Gas A on left",whole(la)+" / "+whole(na)],["Gas B on left",whole(lb)+" / "+whole(nb)]]
      : [["Particles on left",whole(la+lb)],["Particles on right",whole(count-la-lb)]];
    const formula = vacuum ? gain(count,x):distinct ? gain(na,x)+" + "+gain(nb,1-x):"0";
    return {
      variables:[["N","Total",whole(count)],["x","Left volume",amount(x)],["L","On left",whole(la+lb)],["R","On right",whole(count-la-lb)]],
      substitution:"ΔS/kB = "+formula+(mode==="same" ? "":" ≈ "+hundredths(ds)),
      rows:[...own?.rows ?? [],...rows,["Measured ΔS (two regions)",signed(change)+" kB"],[interacting ? "Equilibrium ΔS (ideal)":"Equilibrium ΔS",hundredths(ds)+" kB"],
        ...(extra && !attracted ? [["Added by "+body+" volume",signed(extra)+" kB"]]:[]),
        touched ? ["Energy added by hand",signed(added)+" kT"]:["Heat and work","0 J"],
        ["Temperature change",interacting || touched ? warmth(warming):"0 K"]],
      caption:t ? "Dashed line marks the old partition":"Play to remove the partition",
      legend:own?.legend ?? (plot==="occupancy" ? [[distinct ? "Gas A":"Gas",hot],...(distinct ? [["Gas B",cold]]:[]),["Uniform",soft]]
        : [["Vacuum",hot],["Two gases",cold],["Same gas",soft],["This gas now",ink]]),
      note:own ? (touched ? "You have changed this gas by hand, and counting starts again from there. ":"")+own.note : (touched ? "You have changed this gas by hand. The equilibrium value is for the gas before that. ":"")+(interacting ? "The equation and the two-region estimate are for an ideal gas. "+
        (distinct ? body[0].toUpperCase()+body.slice(1)+"s of one size gain the same by mixing.":mode==="same" ? "One gas at one density gains nothing, with or without collisions.":
          "As the "+body+"s spread out, each one blocks a smaller share of the space.")+
        (attracted ? " Attraction turns motion into bonds and back, so the temperature moves."+(vacuum ? " Free expansion breaks bonds and cools the gas. The entropy rows leave out both effects.":""):"")
        :"The equation gives the equilibrium gain. The two-region estimate never rises above it. "+
        (distinct ? "Each gas spreads into the whole box. Once mixed, chance unevenness keeps the estimate about 1 kB lower on average.":
          vacuum ? "Free expansion adds accessible volume. Once spread out, chance unevenness keeps the estimate about ½ kB lower on average.":
          "Particles of one species carry no label of origin, so mixing adds no bulk entropy. A negative estimate is only chance unevenness, about ½ kB on average for any number of particles and negligible in a real gas.")),
      description:`${params.dim==="3" ? "Three-dimensional box. ":""}Partition ${t ? "removed":"in place"}. ${modes.find(([key])=>key===mode)[1]} experiment. ${la+lb} particles on the left and ${count-la-lb} on the right.`,
    };
  },
  presets:[["Left 20%",{left:20}],["Half",{left:50}],["Left 80%",{left:80}]],
  tryIt:"Set the left volume to half. Compare two different gases with one gas next to a vacuum. Why are the equilibrium gains equal? Now choose Same gas. Then open Occupancy, pick Move and push a crowd to one side. What happens when you let go? For the arrow of time, open Return and choose Vacuum with 8 particles at 64× playback.",
  guide:`<h2>Gibbs paradox</h2><p>Think of equal-temperature ideal gases with equal molecular mass. If both chambers are filled they start at equal pressure and number density. Left volume fraction x then equals the fraction of all particles initially on the left. At fixed temperature each distinct species gains NᵢkB ln(V/Vᵢ) when it spreads from Vᵢ into the full volume V.</p>
    <p>In a vacuum experiment only the left gas expands. With identical gases the one species has occupied the entire box from the start. Assigning colours according to origin would predict a spurious mixing entropy. The bulk formula neglects finite-size corrections from initially fixed counts.</p>
    <h3>Following the particles</h3><p>The box has unit width and half that height. In 3D it is also half as deep. Point particles have independent Gaussian velocity components and bounce elastically. A crossing is the time to travel one width at the root-mean-square speed along one axis. By default the particles do not interact, and their individual speeds stay constant.</p>
    <h3>Collisions and attraction</h3><p>With collisions on, the particles are hard discs, or spheres in 3D, drawn to scale. At the usual size they fill 5% of the box together. Particle size changes their radius, up to what still finds room on the crowded side at the start. Their volume plays the part of b in the van der Waals equation. In free expansion it adds to the entropy gain, since they leave each other more room. Energy is conserved, and without attraction the temperature cannot change.</p>
    <p>Attraction adds a square well out to 1.5 diameters, with a depth in units of kB times the initial temperature. It plays the part of a. Spreading out breaks bonds, which takes energy from the motion, so a free expansion now cools the gas. Each side settles behind the partition before the clock starts. Collisions also slow the mixing, and more so for many small particles.</p>
    <p>The entropy of an ideal gas depends only on the volume ratio, so 2D and 3D have the same gain. The corrections for volume and attraction differ. In 3D turn the box by dragging it, or with the arrow keys.</p>
    <h3>By hand</h3><p>Heat and Cool make the particles under the brush faster or slower for as long as you press. Move carries them, and time stands still until you let go. Solid particles cannot pass into each other, and a closed partition cannot be crossed. The energy that you add is counted in units of kB times the temperature at the start, written kT. Free particles keep the speed that you give them. With collisions they share it, and the whole gas warms. Pushing a crowd to one side lowers the two-region estimate, and it recovers as the gas spreads again.</p>
    <p>Above 500 particles the box is drawn as a fine cloud. When the particles outnumber the pixels, brightness shows their density.</p>
    <p>The dashed line still divides the measured regions. Estimate their entropy by summing −n ln[n/(Nᵢ f)] over each species and region, where n is the local count, f is its volume fraction and Nᵢ the species total. Empty terms vanish. Subtract the initial value. This coarse estimate in units of kB is largest when every species is spread evenly, where it equals the equilibrium gain. Chance unevenness can only lower it, by about ½ kB per species on average once mixed, whatever the number of particles. Same gas starts exactly even, so its estimate can only be zero or negative. Fine-grained dynamics remain reversible.</p>
    <h3>Statistics over time</h3><p>Fluctuations counts the particles on the left again and again. Speeds and H-theorem show what collisions do to the speeds: choose All equal under Starting speeds and compare collisions on and off. Collisions gives the mean free path, and Diffusion how far particles get from where they began. Playback speed runs the clock faster.</p>
    <p>Return is about Poincaré's objection to Boltzmann. Nothing stops the gas from going back to one side, and a few particles do so within minutes. Each further particle multiplies the wait, so for any real gas it exceeds the age of the universe. The return here is of the numbers on each side. Getting every place and speed back takes far longer still.</p>
    <p>Reference · D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 2, mixing ideal gases.</p>`,
  tex:String.raw`\Delta S_{\rm eq}= k_{\rm B}\sum_i N_i\ln\frac{V}{V_i}`,
  formula:"Equilibrium entropy gain equals kB times the sum over species of Ni ln(V/Vi).",
});

return {mixing};
})();
// js/boltzmann.js
const module23 = (() => {
// An exactly six-level canonical system. Each of the g distinct states at
// the first excited energy has the same weight. Other levels are singlets.
// T and gap = Δ/k_B are in kelvin. mean is in units of Δ, S and C in k_B.
function boltzmann({ T=400, gap=250, g=3 }={}) {
  if (!(Number.isFinite(T) && T>0 && Number.isFinite(gap) && gap>0 && Number.isSafeInteger(g) && g>=1))
    throw new RangeError("Expected positive temperature, spacing and integer degeneracy");
  const x = gap/T;
  const weights = Array.from({length:6},(_,i)=>i===0 ? 1 : (i===1 ? g : 1)*Math.exp(-i*x));
  const excited = weights.slice(1).reduce((a,b)=>a+b,0);
  const Z = 1+excited;
  const prob = weights.map(w=>w/Z);
  const mean = prob.reduce((a,p,i)=>a+i*p,0);
  const variance = prob.reduce((a,p,i)=>a+(i-mean)**2*p,0);
  // βF = −log Z. Fluctuations give d⟨E⟩/dT at fixed level spacing.
  return {T,gap,g,Z,mean,S:Math.log1p(excited)+(mean ? x*mean : 0),
    C:variance ? x*(x*variance) : 0,prob};
}

// Independent preparations in the same heat bath, including the case where
// round-off leaves the last cumulative probability a little below one.
function drawLevel(prob, random) {
  let u = random();
  for (let i=0; i<prob.length-1; i++) {
    u -= prob[i];
    if (u<0) return i;
  }
  return prob.length-1;
}

return {boltzmann, drawLevel};
})();
// labs/boltzmann.js
const module24 = (() => {
const { define, range } = module6;
const { ink, soft, hot, cold, paper, label, stroke, samples, repeat } = module8;
const { axes } = module9;
const { boltzmann, drawLevel } = module23;

const atoms = 42;
const levels = ["0","Δ","2Δ","3Δ","4Δ","5Δ"];
const fmt = n => n<.001 && n>0 ? n.toPrecision(2) : n.toFixed(3);
const pct = n => (100*n).toFixed(1)+"%";
const tick = t => Math.floor(t+1e-9);

function simulate(params,{random}) {
  const law = boltzmann(params);
  let totals = levels.map(()=>0);
  let batch, counts;
  function prepare() {
    counts = levels.map(()=>0);
    batch = Array.from({length:atoms},()=>{
      const i = drawLevel(law.prob,random);
      counts[i]++;
      totals[i]++;
      return i;
    });
  }
  prepare();
  return {
    t:0,
    save() {
      return {t:this.t,batch:[...batch],totals:[...totals]};
    },
    load(data) {
      if (!data) return false;
      const {t,batch:sample,totals:all} = data;
      if (!Number.isSafeInteger(t) || t<0 || !Number.isSafeInteger((t+1)*atoms)
          || !Array.isArray(sample) || sample.length!==atoms
          || !Array.isArray(all) || all.length!==levels.length) return false;
      const current = levels.map(()=>0);
      for (const i of sample) {
        if (!Number.isInteger(i) || i<0 || i>=levels.length) return false;
        current[i]++;
      }
      if (!all.every((n,i)=>Number.isSafeInteger(n) && n>=current[i])
          || all.reduce((a,b)=>a+b,0)!==(t+1)*atoms) return false;
      this.t = t;
      counts = current;
      batch = [...sample];
      totals = [...all];
      return true;
    },
    advance(by) {
      const end = this.t+by;
      for (let n=tick(this.t); n<tick(end); n++) prepare();
      this.t = end;
    },
    frame() {
      const draws = (tick(this.t)+1)*atoms;
      return {...law,batch,counts,draws,measured:totals.map(n=>n/draws)};
    },
  };
}

function stage({batch,counts,T,g}) {
  const y = i => 235-38*i;
  return label(12,21,"Energy",soft,18,"start")
    +label(255,21,atoms+" atoms",ink,20)
    +label(498,21,"Count",soft,18,"end")
    +repeat(6,i=>{
      const colour = i===0 ? cold : hot;
      return label(45,y(i)+6,levels[i],ink,19,"end")
        +stroke("M64 "+y(i)+"H441","var(--edge)",1.5)
        +label(484,y(i)+6,counts[i],colour,20)
        + (i===1 ? label(253,y(i)-14,"g₁ = "+g,soft,16) : "");
    })
    +batch.map((i,j)=>`<circle cx="${68+9*j}" cy="${y(i)}" r="4.6" fill="${i===0 ? cold : hot}" stroke="${paper}" stroke-width="1"/>`).join("")
    +stroke("M64 255H441V304H64Z",soft,1.5,"var(--trough)")
    +repeat(2,i=>repeat(3,k=>stroke("M"+(99+244*i+22*k)+" 296q-9 -7 0 -14t0 -14",hot,2)))
    +label(252,286,"Bath · "+T+" K",ink,20);
}

function population({prob,draws,measured}) {
  const {x,y,grid,dot} = axes({x:[-.5,5.5],y:[0,1],xticks:[0,1,2,3,4,5],
    xlabel:"Energy in units of Δ",ylabel:"Probability",title:"Level populations",value:draws+" samples"});
  return grid+repeat(6,i=>{
    const h = y(prob[i]), a = x(i-.33), b = x(i+.33);
    return stroke(`M${a} 258V${h}H${b}V258`,hot,2.2,hot,'fill-opacity=".22"')
      +dot(i,measured[i],cold,6);
  });
}

function capacity({T,gap,g,C}) {
  const {grid,curve,dot} = axes({x:[0,10],y:[0,2.25],xticks:[0,2,4,6,8,10],yticks:[0,.5,1,1.5,2],
    xlabel:"Gap / thermal energy   Δ / (k T)",ylabel:"C / k",title:"Heat capacity",value:"g₁ = "+g});
  return grid+curve(samples(250,f=>[10*f,f===0 ? 0 : boltzmann({T:1,gap:10*f,g}).C]))
    +curve([[gap/T,0],[gap/T,C]],soft,1.7,'stroke-dasharray="4 4"')+dot(gap/T,C,cold,6);
}

const boltzmannLab = define({
  name:"boltzmann",tab:"Boltzmann",title:"Boltzmann distribution",stats:true,
  line:"Each dot is an atom in a heat bath. Raise the temperature or give the first excited level more states.",
  tex:String.raw`p_i=\frac{g_i e^{-E_i/(k_\mathrm{B}T)}}{Z},\qquad Z=\sum_j g_j e^{-E_j/(k_\mathrm{B}T)}`,
  formula:"pᵢ = gᵢ exp(−Eᵢ/(k T)) / Z, where Z is the sum of all level weights",
  params:{
    T:range("Bath temperature",[50,1000,10],400,{unit:"K"}),
    gap:range("Level spacing Δ / k",[100,500,10],250,{unit:"K"}),
    g:range("First excited states g₁",[1,9,1],3,{whole:true}),
  },
  presets:[["Cold",{T:80,gap:250,g:1}],["Hot",{T:1000,gap:250,g:1}],["Triplet",{T:400,gap:250,g:3}]],
  plots:["population","capacity"],plotLabels:["Population","Heat capacity"],stageLabel:"Levels",
  clock:{end:999,step:1,pace:()=>3,unit:"batches"},
  simulate,
  pictures:{stage,chart:(s,plot)=>plot==="capacity" ? capacity(s) : population(s)},
  info({T,gap,g,Z,mean,S,C,prob,measured,counts},plot) {
    return {
      variables:[["T","Bath",T+" K"],["Δ","Gap",(gap/T).toFixed(2)+" k T"],["Z","Sum",fmt(Z)],["⟨E⟩","Mean",fmt(mean)+" Δ"]],
      substitution:"p₁ / p₀ = "+g+" × exp(−"+gap+"/"+T+") ≈ "+fmt(prob[1]/prob[0]),
      rows:[["Ground level",pct(prob[0])],["First excited level",pct(prob[1])],["Sampled first level",pct(measured[1])],
        ["Entropy per atom",fmt(S)+" k"],["Heat capacity per atom",fmt(C)+" k"]],
      caption:"One column per atom · fresh draws",
      legend:plot==="capacity" ? [["Canonical",hot],["Current",cold]] : [["Exact",hot],["Running sample",cold]],
      note:"Every "+(g===1 ? "level has one state." : "level except the first excited level has one state.")+" "+
        (prob[1]>prob[0] ? "The first excited level wins in total even though each of its states is less likely than the ground state." :
          "The ground state is the most likely. Raise g₁ to favour the first excited level."),
      description:"Six levels from the ground up hold "+counts.join(", ")+" atoms in this batch. The bath is at "+T+" K.",
    };
  },
  resultTitle:"Canonical ensemble",
  tryIt:"Choose Hot, then increase g₁. When does the first excited level overtake the ground level? Check the ratio under the plot.",
  guide:`<h2>Which level wins?</h2><p>Each atom has six equally spaced energy levels from zero to 5Δ. The spacing is given in kelvin after division by the Boltzmann constant k. The first excited level has g₁ distinct states of equal energy. All other levels have one state each. Each state has weight exp(−E/(k T)). Sum these weights over all states to get the partition function Z.</p>
    <h2>Taking a sample</h2><p>Each batch is an independent preparation of 42 non-interacting atoms in canonical equilibrium. The dots on the plot pool every batch, including the initial one. Playback counts new batches. It does not model transition rates.</p>
    <h2>Energy fluctuations</h2><p>Per atom, S / k = ln Z + ⟨E⟩/(k T) and C / k = Var(E)/(k T)². Towards the left of the heat capacity plot the bath is hot compared with the spacing. The finite set of levels eventually saturates. At the right nearly every atom is in its ground state.</p>
    <p>See D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 6, for the canonical ensemble.</p>`,
});

return {boltzmannLab};
})();
// js/brownian.js
const module25 = (() => {
// Stokes–Einstein diffusion of a spherical tracer with no slip in bulk fluid.
// Radius in μm, viscosity in mPa s. Return D in μm²/s from SI base units.
function diffusion(T,radius,viscosity) {
  if (![T,radius,viscosity].every(x=>Number.isFinite(x) && x>0)) throw new RangeError("Invalid diffusion settings");
  return 1.380649e-23*T*1e12/(6*Math.PI*radius*1e-6*viscosity*1e-3);
}

// A microscope sees two coordinates of each independent 3D Brownian motion.
// Exact Gaussian increments on a 20 ms time grid. All tracers start at zero.
function suspension({bath,radius,viscosity,tracers},{random}) {
  const rate = 50, intervals = 6*rate;
  const tick = t => Math.floor(t*rate+Math.max(1e-8,Number.EPSILON*t*rate));
  const D = diffusion(bath,radius,viscosity), sigma = Math.sqrt(2*D/rate);
  const xy = new Float64Array(2*tracers);
  function step() {
    for (let i=0;i<xy.length;i+=2) {
      const r = sigma*Math.sqrt(-2*Math.log1p(-random())), a = 2*Math.PI*random();
      xy[i] += r*Math.cos(a);
      xy[i+1] += r*Math.sin(a);
    }
  }
  function measure(n) {
    let sum = 0;
    for (let i=0;i<xy.length;i+=2) sum += xy[i]**2+xy[i+1]**2;
    return {time:n/rate,x:xy[0],y:xy[1],msd:sum/tracers};
  }
  const trace = [measure(0)];
  return {
    t:0,
    advance(by) {
      const t = this.t+by, end = tick(t);
      if (!(by>0 && Number.isSafeInteger(end))) return;
      // Keep integrating from the original release even after its trace expires.
      for (let n=tick(this.t)+1;n<=end;n++) {
        step();
        if (n>=end-intervals) trace.push(measure(n));
      }
      if (trace.length>intervals+1) trace.splice(0,trace.length-intervals-1);
      this.t = Math.abs(t-end/rate)<1e-10 ? end/rate : t;
    },
    save() {
      return {t:this.t,xy:[...xy]};
    },
    load(data) {
      if (!Number.isFinite(data?.t) || data.t<0 || !Number.isSafeInteger(tick(data.t))
        || !Array.isArray(data.xy) || data.xy.length!==xy.length) return false;
      const n = tick(data.t);
      // For a JS number below 1, Box–Muller gives r ≤ σ√(106 ln 2) < 9σ.
      for (const v of data.xy) if (!Number.isFinite(v) || Math.abs(v)>9*sigma*n) return false;
      this.t = data.t;
      xy.set(data.xy);
      trace.length = 0;
      trace.push(measure(n));
      return true;
    },
    frame() {
      const {time,msd} = trace.at(-1);
      return {t:this.t,D,tracers,time,msd,theory:4*D*time,xy:[...xy],trace:[...trace]};
    },
  };
}

return {diffusion, suspension};
})();
// labs/brownian.js
const module26 = (() => {
const { define, range, choice } = module6;
const { suspension } = module25;
const { axes, timeAxis } = module9;
const { ink, soft, hot, cold, paper, label, stroke, round } = module8;

const duration = 6;
const fixed = v => v.toFixed(3);
const radii = ({xy,tracers}) => Array.from({length:tracers},(_,i)=>Math.hypot(xy[2*i],xy[2*i+1]));

const visibleTrack = ({trace,window}) => window
  ? trace.filter(p=>p.time>=window[0]-1e-9 && p.time<=window[1]+1e-9) : trace;

// Keep the scale fixed. Pan only as far as needed to show the trail.
// If it spans more than the field, keep its moving tip in view.
function stage(frame) {
  const {tracers,xy,theory,params} = frame, trace = visibleTrack(frame);
  const magnification = Number(params?.zoom ?? 1.5), scale = 20*magnification;
  const bar = magnification===1 ? 5 : magnification===1.5 ? 3 : 2;
  function pan(key,half) {
    const points = trace.map(p=>scale*p[key]), tip = points.at(-1);
    const lo = Math.max(...points)-half, hi = Math.min(...points)+half;
    const centre = lo>hi ? (lo+hi)/2 : Math.max(lo,Math.min(hi,0));
    return Math.max(tip-half,Math.min(tip+half,centre));
  }
  const dx = pan("x",215), dy = pan("y",96);
  const x = u => round(255+scale*u-dx), y = v => round(153-scale*v+dy);
  const window = '<rect x="15" y="37" width="480" height="232" rx="4"/>';
  const clip = '<defs><clipPath id="microscope">'+window+'</clipPath></defs>';
  const panel = '<g fill="var(--well)" stroke="var(--edge)" stroke-width="1.5">'+window+'</g>';
  const path = "M"+trace.map(p=>x(p.x)+" "+y(p.y)).join("L");
  const dot = (u,v,r,colour,opacity=1)=>
    `<circle cx="${x(u)}" cy="${y(v)}" r="${r}" fill="${colour}" opacity="${opacity}"/>`;
  let cloud = "", visible = 0;
  for (let i=0;i<tracers;i++) {
    const u = xy[2*i], v = xy[2*i+1];
    if (Math.abs(u*scale-dx)<=240 && Math.abs(v*scale-dy)<=116) visible++;
    if (i) cloud += dot(u,v,3.3,soft,.78);
  }
  const ring = `<circle cx="${x(0)}" cy="${y(0)}" r="${round(scale*Math.sqrt(theory))}" fill="none" stroke="${cold}" stroke-width="2.3" stroke-dasharray="6 5"/>`;
  const cross = stroke("M"+round(x(0)-8)+" "+y(0)+"h16m-8 -8v16",ink,2);
  return label(15,23,"One track",hot,20,"start")+label(495,23,visible+" / "+tracers+" in view",soft,19,"end")
    +clip+panel+'<g clip-path="url(#microscope)" stroke-linejoin="round">'
    +cloud+ring+stroke(path,paper,5)+stroke(path,hot,2.4)
    +cross+dot(xy[0],xy[1],7.5,paper)+dot(xy[0],xy[1],5.5,hot)+"</g>"
    +stroke("M18 289v10m0 -5h"+(scale*bar)+"m0 -5v10",ink,2)+label(29+scale*bar,301,bar+" μm",ink,19,"start")
    +label(495,301,"RMS radius · "+Math.sqrt(theory).toFixed(2)+" μm",cold,19,"end");
}

// Retain the initial scale until the cloud outgrows it, then enlarge in
// discrete steps with simple tick values.
function upper(base,value) {
  if (value<=base) return base;
  const step = 2*10**(Math.ceil(Math.log10(value))-1);
  return Math.ceil(value/step)*step;
}

function msdPlot(frame) {
  const {D,time,msd,theory,window} = frame, trace = visibleTrack(frame);
  const end = Math.max(duration,time), bounds = window ?? [end-duration,end];
  const top = upper(24,Math.max(4*D*bounds[1],...trace.map(p=>p.msd)));
  const {grid,curve,dot} = axes({...timeAxis(bounds,"Time (s)"),y:[0,top],ylabel:"Mean r² (μm²)",
    ytickLabel:v=>v>=1e6 ? v/1e6+"M" : v>=1e4 ? v/1e3+"k" : String(v),
    title:"Ensemble mean",value:msd.toFixed(2)+" μm²"});
  const measured = curve(trace.map(p=>[p.time,p.msd]),hot,2.5);
  return grid+curve(bounds.map(t=>[t,4*D*t]),cold)
    +'<g stroke-linejoin="round">'+measured+'</g>'+dot(time,theory,cold)+dot(time,msd,hot);
}

function distribution(f) {
  const {theory,tracers} = f, distances = radii(f).sort((a,b)=>a-b);
  const radius = Math.sqrt(theory), range = upper(10,Math.max(2*radius,distances.at(-1)));
  const {grid,curve} = axes({x:[0,range],y:[0,100],xlabel:"Distance from start (μm)",ylabel:"Within radius (%)",
    title:"Cumulative fraction",value:"t = "+f.time.toFixed(2)+" s",xticks:Array.from({length:6},(_,i)=>i*range/5)});
  // Integrating the isotropic planar Gaussian gives 1 − exp(−r²/(4Dt)).
  const exact = Array.from({length:201},(_,i)=>{
    const r = range*i/200;
    return [r,theory ? -100*Math.expm1(-r*r/theory):100];
  });
  if (theory===0) return grid+curve(exact,cold,5)+curve([[0,100],[range,100]],hot,2);
  const steps = [[0,0]];
  let percentage = 0;
  for (let i=0;i<tracers;i++) {
    steps.push([distances[i],percentage]);
    percentage = 100*(i+1)/tracers;
    steps.push([distances[i],percentage]);
  }
  steps.push([range,percentage]);
  return grid+curve(exact,cold,3.5)+curve(steps,hot,2)
    +curve([[radius,0],[radius,100]],cold,1.8,'stroke-dasharray="6 5"');
}

const brownian = define({
  name:"brownian",keepTime:true,tab:"Brownian",title:"Brownian motion",stats:true,
  line:"Follow one suspended particle. Can you predict how far a cloud of them will spread in six seconds?",
  params:{
    bath:range("Bath temperature",[250,350,5],300,{unit:"K"}),
    radius:range("Particle radius",[.4,1,.05],.5,{unit:"μm",text:v=>v.toFixed(2)}),
    viscosity:range("Dynamic viscosity",[.8,1.6,.05],1,{unit:"mPa s",text:v=>v.toFixed(2)}),
    tracers:range("Independent tracers",[16,256,16],64,{whole:true}),
    zoom:choice("Magnification",[["1","1×"],["1.5","1.5×"],["3","3×"]],"1.5",{look:true,when:()=>false}),
  },
  clock:{end:duration,step:.02,pace:()=>.5,unit:"s"},
  simulate:suspension,
  plots:["msd","radius"],plotLabels:["Spread","Distance"],stageLabel:"Paths",
  pictures:{stage,chart:(f,key)=>key==="radius" ? distribution(f):msdPlot(f)},
  info(f,plot) {
    const {time,D,msd,theory,tracers} = f;
    const inside = radii(f).filter(r=>r<=Math.sqrt(theory)).length;
    return {
      variables:[["t","Time",time.toFixed(2)+" s"],["D","Diffusion",fixed(D)+" μm²/s"],
        ["N","Tracers",String(tracers)],["⟨r²⟩","Sample",msd.toFixed(2)+" μm²"]],
      substitution:"4 × "+D.toFixed(4)+" × "+time.toFixed(2)+" ≈ "+theory.toFixed(2)+" μm²",
      rows:[["Predicted mean r²",fixed(theory)+" μm²"],["Measured mean r²",fixed(msd)+" μm²"],
        ["Inside RMS circle",inside+" / "+tracers],["Predicted fraction",time ? "63.2%":"100%"],
        ["Measured D",time ? fixed(msd/(4*time))+" μm²/s":"Awaiting first step"]],
      caption:"Cross · start     Ring · predicted RMS",
      legend:[["Measured",hot],["Predicted",cold]],
      description:`Microscope view of ${tracers} simulated tracers after ${time} seconds. ${inside} within the predicted root-mean-square radius.`,
      note:plot==="radius" ? "Read the fraction closer to the origin than a given distance. The dashed line marks the predicted root-mean-square radius."
        : "The formula predicts the mean squared distance in the viewing plane. The measured value includes every particle, even those outside the field.",
    };
  },
  resultTitle:"Projected motion",
  presets:[["1×",{zoom:"1"}],["1.5×",{zoom:"1.5"}],["3×",{zoom:"3"}]],
  tryIt:"Compare small and large beads at the same time. Then raise the number of tracers. Does the measured curve follow the prediction more closely?",
  guide:`<h2>A random walk in a fluid</h2><p>Observe a planar projection of dilute, independent spherical tracers in a bulk fluid. All tracks start at the origin. Each represents a separate run. Symbols are enlarged for visibility, and the edge of the field is not a wall.</p>
    <p>The microscope follows one tracer. Its trail shows up to six seconds of motion. The cross and ring can leave the field as it pans. All distances are measured from the original release. Magnification changes only the view. Once the first six seconds have passed, changing the fluid or the tracers starts a new run.</p>
    <h3>Drag and diffusion</h3><p>For a sphere with no slip, Stokes drag per unit speed is 6πηa, where η is the dynamic viscosity and a the particle radius. The Einstein relation divides kBT by this drag coefficient to obtain D. The sliders vary viscosity and temperature independently in a hypothetical liquid.</p>
    <h3>From one track to an ensemble</h3><p>At times long compared with momentum relaxation, each projected displacement component is Gaussian with variance 2Dt. We sample each coordinate at 20 ms intervals with that increment law. Lines join sampled points. A third, unobserved direction would add another 2Dt to the full mean squared distance.</p>
    <p>At t &gt; 0 the projected fraction within radius r is 1 − exp[−r²/(4Dt)]. At the root-mean-square radius this gives 1 − 1/e ≈ 63.2%. Divide the measured mean r² by 4t to estimate D.</p>
    <p>Reference · A. Einstein, <i>Annalen der Physik</i> 17, 549–560 (1905), sections 4 and 5.</p>`,
  tex:String.raw`\langle r^2\rangle=4Dt,\qquad D=\frac{k_{\rm B}T}{6\pi\eta a}`,
  formula:"Mean squared projected distance = 4 D t, with D = kB T / (6 π η a).",
});

return {brownian};
})();
// js/lattice-kernel.js
const module27 = (() => {
// Heat bath on an even periodic square. Within each colour no sites share a
// bond, so in-place updates have exactly the same inputs as a parallel pass.
// thresholds[k] is the probability of filling next to k occupied sites, in
// units of 2^-31. All randomness depends only on seed, sweep and site.
function mix(x) {
  x = Math.imul(x ^ (x >>> 16), 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 15), 0x85ebca77);
  return x ^ (x >>> 16);
}

function sweepKey(seed, step) {
  const low = step >>> 0, high = Math.floor(step / 2 ** 32);
  return (mix(low + mix(seed + 0x6a09e667)) ^ seed ^ mix(high)) >>> 0;
}

function cpuSweep(size, cells, thresholds, key) {
  for (let colour = 0; colour < 2; colour++) {
    for (let y = 0; y < size; y++) {
      const row = y * size;
      const above = y ? row - size : cells.length - size;
      const below = y + 1 < size ? row + size : 0;
      for (let x = (y & 1) ^ colour; x < size; x += 2) {
        const i = row + x;
        const k = cells[x ? i - 1 : row + size - 1] + cells[x + 1 < size ? i + 1 : row]
          + cells[above + x] + cells[below + x];
        const draw = mix(mix(i) ^ key) >>> 1;
        cells[i] = draw < thresholds[k] ? 1 : 0;
      }
    }
  }
}

const vertex = `#version 300 es
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const fragment = `#version 300 es
precision highp int;
uniform highp usampler2D grid;
uniform uint key, thresholds[5];
uniform int colour;
out uvec4 result;

uint scramble(uint x) {
  x = (x ^ (x >> 16u)) * 0x9e3779b1u;
  x = (x ^ (x >> 15u)) * 0x85ebca77u;
  return x ^ (x >> 16u);
}

uint cell(ivec2 p) {
  ivec2 n = textureSize(grid, 0);
  return texelFetch(grid, (p + n) % n, 0).r;
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  uint value = cell(p);
  if (((p.x + p.y) & 1) == colour) {
    uint k = cell(p + ivec2(1,0)) + cell(p - ivec2(1,0))
           + cell(p + ivec2(0,1)) + cell(p - ivec2(0,1));
    uint site = uint(p.y * textureSize(grid, 0).x + p.x);
    uint draw = scramble(scramble(site) ^ key) >> 1u;
    value = draw < thresholds[k] ? 1u : 0u;
  }
  result = uvec4(value, 0u, 0u, 1u);
}`;

// Two integer textures alternate as input and output after each colour.
// Keep the original cells until the entire batch has read back successfully,
// so a lost context can be handled by replaying the batch on the CPU.
function webGL(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) return null;
  const close = () => {
    if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  try {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const key = gl.getUniformLocation(program, "key");
    const colour = gl.getUniformLocation(program, "colour");
    const table = gl.getUniformLocation(program, "thresholds[0]");
    gl.viewport(0, 0, size, size);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const targets = [0, 1].map(() => {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8UI, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const buffer = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        throw Error("Integer framebuffer unavailable");
      }
      return { texture, buffer };
    });
    // RGBA_INTEGER with UNSIGNED_INT is portable for unsigned integer targets.
    const pixels = new Uint32Array(4 * size * size);
    return {
      close,
      available: () => !gl.isContextLost(),
      run(cells, thresholds, seed, step, count) {
        gl.bindTexture(gl.TEXTURE_2D, targets[0].texture);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, size, size, gl.RED_INTEGER, gl.UNSIGNED_BYTE, cells);
        gl.uniform1uiv(table, thresholds);
        for (let j = 0; j < count; j++) {
          gl.uniform1ui(key, sweepKey(seed, step + j));
          for (let pass = 0; pass < 2; pass++) {
            gl.uniform1i(colour, pass);
            gl.bindTexture(gl.TEXTURE_2D, targets[pass].texture);
            gl.bindFramebuffer(gl.FRAMEBUFFER, targets[1 - pass].buffer);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
        }
        gl.readPixels(0, 0, size, size, gl.RGBA_INTEGER, gl.UNSIGNED_INT, pixels);
        if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) return false;
        for (let i = 0; i < cells.length; i++) cells[i] = pixels[4 * i];
        return true;
      },
    };
  } catch {
    close();
    return null;
  }
}

function latticeKernel(size, accelerate = false) {
  if (!Number.isInteger(size) || size < 8 || size > 128 || size % 2) {
    throw new RangeError("Expected an even lattice width from 8 to 128");
  }
  let gpu = null;
  if (accelerate && typeof document !== "undefined") {
    try { gpu = webGL(size); } catch { /* Context creation may be blocked. */ }
  }
  function close() {
    gpu?.close();
    gpu = null;
  }
  return {
    close,
    get accelerated() { return gpu?.available() ?? false; },
    sweep(cells, thresholds, seed, step, count = 1) {
      if (!(cells instanceof Uint8Array) || cells.length !== size ** 2
          || !(thresholds instanceof Uint32Array) || thresholds.length !== 5
          || thresholds.some(t => t > 2 ** 31)
          || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff
          || !Number.isSafeInteger(step) || step < 0 || !Number.isSafeInteger(count)
          || count < 0 || !Number.isSafeInteger(step + count)) {
        throw new RangeError("Invalid lattice sweep settings");
      }
      for (let i = 0; i < cells.length; i++) {
        if (cells[i] > 1) throw new RangeError("Expected binary site occupancies");
      }
      if (!count) return;
      if (gpu) {
        try {
          if (gpu.available() && gpu.run(cells, thresholds, seed, step, count)) return;
        } catch { /* Retry on the CPU with the untouched input. */ }
        close();
      }
      for (let j = 0; j < count; j++) cpuSweep(size, cells, thresholds, sweepKey(seed, step + j));
    },
  };
}

return {latticeKernel};
})();
// js/ising.js
const module28 = (() => {
const { latticeKernel } = module27;

// Ferromagnetic square lattice. Energies and the uniform field are in units
// of the coupling J > 0, temperature in J/kB. Spins are +1 or −1.
const isingCritical = 2 / Math.asinh(1);

// Spontaneous magnetisation in one symmetry-broken phase, in the limit of
// infinite size then vanishing positive field (Yang, Phys. Rev. 85, 808).
function spontaneous(temp) {
  if (!(temp > 0)) throw new RangeError("Temperature must be positive");
  return temp < isingCritical ? Math.max(0, 1 - Math.sinh(2 / temp) ** -4) ** .125 : 0;
}

const flipCost = (spin, neighbours, field) => 2 * spin * (neighbours + field);
const acceptance = (delta, temp) => delta <= 0 ? 1 : Math.exp(-delta / temp);

// Both the magnet and lattice gas pack six sites per URL-safe character.
// A set bit denotes a positive spin or an occupied site.
const digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function packSites(cells) {
  let code = "";
  for (let i = 0; i < cells.length; i += 6) {
    let bits = 0;
    for (let k = 0; k < 6; k++) if (cells[i+k] > 0) bits |= 1 << k;
    code += digits[bits];
  }
  return code;
}

function unpackSites(code, n) {
  if (typeof code !== "string" || code.length !== Math.ceil(n/6)) return null;
  const cells = new Uint8Array(n);
  for (let i = 0; i < n; i += 6) {
    const bits = digits.indexOf(code[i/6]);
    if (bits < 0 || (i+6 > n && bits >> (n-i))) return null;
    for (let k = 0; k < 6 && i+k < n; k++) cells[i+k] = (bits >> k) & 1;
  }
  return cells;
}

// At fixed neighbours the two Boltzmann weights are exp(±(q+h)/T).
// In the binary grid k neighbours are positive, hence q = 2k − 4.
function spinThresholds(temp, field) {
  return Uint32Array.from({length:5}, (_, k) =>
    Math.round(2**31 / (1 + Math.exp(-2 * (2*k - 4 + field) / temp))));
}

// A Metropolis sweep means L² uniformly random proposals with replacement. Each
// proposal has a symmetric reverse, so Metropolis acceptance yields the
// Boltzmann weight ratio. Measure after a fixed number of *proposals*,
// including rejections, to avoid bias towards frequently flipping states.
function squareIsing({ size, temp, field, start, sampler = "metropolis", compute = "cpu" }, random) {
  if (!Number.isInteger(size) || size < 3 || size > 128 || !Number.isFinite(temp)
      || temp <= 0 || !Number.isFinite(field) || !["random", "up", "down"].includes(start)
      || !["metropolis","bath"].includes(sampler) || !["cpu","auto"].includes(compute)) {
    throw new RangeError("Invalid Ising lattice settings");
  }
  const n = size ** 2, spin = new Int8Array(n);
  const right = new Int32Array(n), left = new Int32Array(n);
  const above = new Int32Array(n), below = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    spin[i] = start === "random" ? (random() < .5 ? 1 : -1) : start === "up" ? 1 : -1;
    right[i] = (i + 1) % size ? i + 1 : i + 1 - size;
    left[right[i]] = i;
    below[i] = (i + size) % n;
    above[below[i]] = i;
  }
  // Store integer bond energy and signed spin count separately. Each
  // undirected bond appears once in the initial energy.
  let bonds, moment;
  function recount() {
    bonds = moment = 0;
    for (let i = 0; i < n; i++) {
      bonds -= spin[i] * (spin[right[i]] + spin[below[i]]);
      moment += spin[i];
    }
  }
  recount();
  // The optional heat bath redraws each site once per sweep, in two
  // independent sets. Draw the counter seed after preparing the spins so
  // both methods begin from exactly the same grid for a fixed lab seed.
  const bath = sampler === "bath";
  const cpu = bath && latticeKernel(size);
  const seed = bath && Math.floor(random() * 2**32);
  const thresholds = bath && spinThresholds(temp, field);
  const bits = bath && Uint8Array.from(spin, s => s > 0);
  let live, backend = null, sweepIndex = 0;
  function close() {
    live?.close();
    live = null;
  }
  const table = new Float64Array(18);
  for (const s of [-1, 1]) {
    for (let q = -4; q <= 4; q += 2) {
      table[(s === 1 ? 13 : 4) + q] = acceptance(flipCost(s, q, field), temp);
    }
  }
  const read = accepted => ({
    m: moment / n, up: (moment + n) / 2, energy: (bonds - field * moment) / n, accepted,
  });
  return {
    close,
    get backend() { return backend; },
    setCompute(value) {
      if (value === "cpu") close();
      compute = value;
    },
    initial: read(null),
    snapshot: () => spin.slice(),
    grid: () => packSites(spin),
    restore(grid, flips, step = 0) {
      const restored = unpackSites(grid, n);
      if (!restored) return null;
      if (bath) bits.set(restored);
      sweepIndex = step;
      backend = null;
      for (let i = 0; i < n; i++) spin[i] = 2 * restored[i] - 1;
      recount();
      return read(flips == null ? null : flips / n);
    },
    sweep(fastForward = false) {
      let accepted = 0;
      if (bath) {
        // Keep every observation on long seeks without per-sweep readback.
        const kernel = compute === "auto" && !fastForward ? (live ??= latticeKernel(size,true)) : cpu;
        kernel.sweep(bits, thresholds, seed, sweepIndex++);
        backend = kernel.accelerated ? "WebGL 2" : "CPU";
        for (let i = 0; i < n; i++) {
          const next = 2*bits[i] - 1;
          if (next !== spin[i]) accepted++;
          spin[i] = next;
        }
        recount();
        return read(accepted / n);
      }
      for (let j = 0; j < n; j++) {
        const i = Math.floor(random() * n), s = spin[i];
        const q = spin[right[i]] + spin[left[i]] + spin[above[i]] + spin[below[i]];
        if (random() < table[(s === 1 ? 13 : 4) + q]) {
          bonds += 2 * s * q;
          moment -= 2 * s;
          spin[i] = -s;
          accepted++;
        }
      }
      return read(accepted / n);
    },
  };
}

return {isingCritical, spontaneous, flipCost, acceptance, packSites, unpackSites, spinThresholds, squareIsing};
})();
// labs/ising.js
const module29 = (() => {
const { define, range, choice } = module6;
const { label, stroke, hot, cold, ink, soft, round, samples } = module8;
const { axes, timeAxis } = module9;
const { isingCritical, spontaneous, squareIsing } = module28;

const end = 600;
const fmt = x => x.toFixed(3).replace("-", "−");
const percent = x => (100*x).toFixed(1) + "%";
const signed = x => (x > 0 ? "+" : "") + fmt(x);

function simulate(params, { random }) {
  const model = squareIsing(params, random), n = params.size ** 2;
  let step = 0, sum = 0, abs = 0, history = [model.initial];
  const reading = s => step ? { ...s, mean: sum / step, order: abs / step } : s;
  return {
    t: 0,
    destroy: model.close,
    set(next, keys) {
      if (keys.some(k => k !== "compute")) return false;
      model.setCompute(next.compute);
      params = next;
      return true;
    },
    save() {
      const flips = step ? Math.round(n * history.at(-1).accepted) : null;
      return { t: step, grid: model.grid(), flips, sum, abs };
    },
    load(data) {
      if (!data) return false;
      const { t, grid, flips, sum: total, abs: magnitude } = data;
      if (!Number.isSafeInteger(t) || t < 0 || !Number.isFinite(total) || !Number.isFinite(magnitude)
          || Math.abs(total) > magnitude || magnitude > t
          || (t ? !Number.isInteger(flips) || flips < 0 || flips > n : flips !== null)) return false;
      const state = model.restore(grid, flips, t);
      if (!state) return false;
      this.t = step = t;
      sum = total;
      abs = magnitude;
      history = [reading(state)];
      return true;
    },
    advance(by) {
      this.t += by;
      const count = Math.floor(this.t + 1e-9);
      const fastForward = count - step >= 5;
      while (step < count) {
        const state = model.sweep(fastForward);
        step++;
        sum += state.m;
        abs += Math.abs(state.m);
        history.push(reading(state));
        if (history.length > end + 1) history.shift();
      }
    },
    frame() {
      return { ...params, ...history.at(-1), step, history: history.slice(), spins: model.snapshot(), backend:model.backend };
    },
  };
}

// Each tile and its arrow share a sign. Four paths suffice even for a
// thousand sites, and the arrowheads keep the signs legible without colour.
function stage({ size, spins, m, up }) {
  const w = 288 / size, cells = ["", ""], arrows = ["", ""];
  for (let i = 0; i < spins.length; i++) {
    const s = spins[i], k = s === 1 ? 0 : 1;
    const x = 14 + (i % size + .5) * w, y = 12 + (Math.floor(i / size) + .5) * w;
    const r = w * .32 * s;
    cells[k] += "M" + (x - w/2) + " " + (y - w/2) + "h" + w + "v" + w + "h-" + w + "Z";
    arrows[k] += `M${x} ${round(y+r)}V${round(y-r)}m${round(-.62*r)} ${round(.67*r)}L${x} ${round(y-r)}l${round(.62*r)} ${round(.67*r)}`;
  }
  const lattice = [hot, cold].map((colour,k) => cells[k] ?
    stroke(cells[k], "none", 0, colour, 'fill-opacity=".32"')
    + stroke(arrows[k], colour, round(w * .13), "none", 'stroke-linecap="round" stroke-linejoin="round"') : "").join("");
  const extent = round(134 * m);
  const colour = m > 0 ? hot : m < 0 ? cold : ink;
  return '<g class="ising-lattice">' + lattice + stroke("M14 12h288v288H14Z", soft, 1) + "</g>"
    + stroke("M340 22V290", "var(--trough)", 20)
    + stroke("M340 156v" + (-extent), colour, 20)
    + stroke("M324 156h32M329 22h22M329 290h22", soft, 1.6)
    + stroke("M326 " + round(156-extent) + "h28", ink, 3)
    + label(428, 38, "↑ Up", hot, 21) + label(428, 68, up, ink, 26)
    + label(428, 143, "Net spin / site", soft, 19) + label(428, 178, signed(m), colour, 30)
    + label(428, 261, "↓ Down", cold, 21) + label(428, 291, spins.length-up, ink, 26);
}

function orderPlot({ temp, m, order }) {
  const { grid, curve, dot, x } = axes({ x: [.5, 4], y: [0, 1], xticks: [.5,1,1.5,2,2.5,3,3.5,4],
    xlabel: "Temperature  kBT/J", ylabel: "Order  |m|", title: "Zero-field limit",
    value: "Tc = 2.269 J/kB" });
  // Approach the critical point with a shrinking spacing. The slope
  // diverges there, although the order parameter itself is continuous.
  const bulk = samples(140, u => {
    const t = isingCritical - (isingCritical - .5) * (1-u) ** 5;
    return [t, spontaneous(t)];
  });
  bulk.push([4, 0]);
  return grid + stroke("M" + x(isingCritical) + " 40V258", soft, 1.8, "none", 'stroke-dasharray="5 5"')
    + curve(bulk, hot) + (order == null ? "" : dot(temp, order, cold, 8)) + dot(temp, Math.abs(m), ink, 5);
}

function chart(f, key) {
  if (key === "order") return orderPlot(f);
  const { history, step, m, energy } = f;
  const bounds = f.window ?? [Math.max(0, step-end), Math.max(end, step)];
  const start = step + 1 - history.length, first = Math.max(start, bounds[0]);
  const visible = history.slice(first-start);
  const trace = field => visible.map((s,i) => [first+i, s[field]]);
  const energyView = key === "energytrace", now = energyView ? energy : m;
  const { grid, curve, dot } = axes({ ...timeAxis(bounds, "Monte Carlo sweeps"),
    y: energyView ? [-2.5, 2.5] : [-1, 1], yticks: energyView ? [-2,-1,0,1,2] : [-1,-.5,0,.5,1],
    ylabel: energyView ? "E / (N J)" : "Magnetisation  m",
    title: energyView ? "Energy per spin" : "Magnetisation", value: signed(now) + (energyView ? " J" : "") });
  return grid + curve([[bounds[0],0], [bounds[1],0]], soft, 1.3)
    + curve(trace(energyView ? "energy" : "m"), hot, 2)
    + (energyView ? "" : curve(trace("mean").slice(first ? 0 : 1), cold, 2.5))
    + dot(step, now, hot);
}

function info({ m, size, up, temp, field, energy, accepted, order, step, sampler }, key) {
  const n = size ** 2, down = n - up;
  return {
    variables: [["N","Spins",String(n)],["T","Bath",temp.toFixed(2)+" J/kB"],["h","Field",field.toFixed(2)+" J"],["m","Net spin",signed(m)]],
    rows: [["Energy per spin",fmt(energy)+" J"],["Mean |m|",order == null ? "—" : fmt(order)],
      [sampler==="bath" ? "Sites changed" : "Accepted proposals",accepted == null ? "—" : percent(accepted)],["Bulk |m| at zero field",fmt(spontaneous(temp))]],
    substitution: `m = (${up} − ${down}) / ${n} ≈ ${signed(m)}`,
    caption: size+" × "+size+" lattice · periodic edges",
    legend: key === "order" ? [["Bulk",hot],["Mean |m|",cold],["Now",ink]]
      : key === "energytrace" ? [["Energy per spin",hot]] : [["Now",hot],["Mean m",cold]],
    note: (field ? "The field favours " + (field > 0 ? "up" : "down") + " spins. The bulk reference assumes zero field."
      : "Below 2.269 J/kB the infinite lattice can order spontaneously. Small lattices can reverse their magnetisation.")
      + " Means include every completed sweep, even during relaxation.",
    description: `Square Ising lattice after ${step} ${step===1 ? "sweep" : "sweeps"}. ${up} spins up, ${down} down. Magnetisation ${signed(m)}.`,
  };
}

const ising = define({
  name: "ising", tab: "Ising", title: "Ising magnet", stats: true,
  line: "Neighbours prefer to align. Raise the temperature and watch thermal fluctuations break up the domains.",
  params: {
    temp: range("Temperature", [.5, 4, .01], 2.2, { unit: "J/kB" }),
    field: range("Magnetic field energy", [-.5, .5, .01], 0, { unit: "J" }),
    size: choice("Sites per side", [8,16,24,32].map(n => [n,String(n)]), 24, { whole: true }),
    start: choice("Initial spins", [["random","Random"],["up","All up"],["down","All down"]], "random"),
    sampler: choice("Update rule", [["metropolis","Metropolis"],["bath","Heat bath"]], "metropolis"),
    compute: choice("Computation", [["auto","Auto · WebGL 2"],["cpu","CPU"]], "auto", {when:p=>p.sampler==="bath"}),
  },
  clock: { end, step: 1, pace: () => 16, unit: "sweeps" }, simulate,
  plots: ["trace", "order", "energytrace"], plotLabels: ["History","Order","Energy"],
  stageLabel: "Spins", pictures: { stage, chart }, info,
  resultTitle: "Spin statistics",
  presets: [["Cold",{temp:1.5,field:0}],["Near critical",{temp:2.27,field:0}],["Hot",{temp:3.5,field:0}]],
  tryIt: "Start with all spins up. Compare a cold run with a hot one in Order. At which temperature does the lattice forget its initial direction?",
  tex: String.raw`E=-J\!\sum_{\langle i,j\rangle}s_i s_j-h\sum_i s_i`,
  formula: "Energy equals −J times the sum of neighbouring spin products minus h times the sum of spins.",
  guide: `<h2>From local flips to collective order</h2>
    <p>Each arrow is a spin s = ±1 on a periodic square lattice. Each neighbouring pair contributes −J for agreement or +J for disagreement. J is the positive coupling energy, used as the unit here. The field energy h favours up spins when positive.</p>
    <h2>Two ways to sample the same equilibrium</h2>
    <p>Temperature is in units of J/kB. Metropolis tries N flips per sweep at random sites, with replacement. A flip costing ΔE is accepted with probability min(1, exp(−ΔE/kBT)). The percentage counts successful proposals, even if a spin flips twice.</p>
    <p>Heat bath visits each site once. With neighbour sum q, the chance of an up spin is 1 / (1 + exp(−2(Jq + h)/kBT)). Sites of one checkerboard colour can be redrawn together, then the other colour. Auto tries WebGL 2 and falls back to the CPU. The percentage counts sites that changed sign.</p>
    <p>Both rules target the canonical ensemble. Their trajectories and relaxation rates differ. Sweeps measure computation, with no conversion to physical seconds.</p>
    <h2>Three measurements</h2>
    <p>History shows signed magnetisation m = Σsᵢ/N and its running mean. Order compares |m| and its running mean with the exact spontaneous magnetisation of one phase of an infinite square lattice at vanishing field. The dashed line marks kBTc/J = 2/ln(1 + √2). The bulk reference is [1 − sinh⁻⁴(2J/kBT)]¹⁄⁸ below this point and zero above. Energy counts each bond once.</p>
    <p>Changing a physical setting prepares a new run. A finite lattice has a smooth crossover. Its exact zero-field equilibrium mean m vanishes by symmetry. It may take many sweeps to reverse or equilibrate, especially near criticality.</p>
    <p>References include L. Onsager, Physical Review 65, 117 (1944), C. N. Yang, Physical Review 85, 808 (1952), and N. Metropolis et al., Journal of Chemical Physics 21, 1087 (1953).</p>`,
});

return {ising};
})();
// js/phases.js
const module30 = (() => {
// Van der Waals fluid. Reduced T/Tc, v/vc (molar volume), p/pc. At the
// critical point vc = 3b, pc = a/(27b²), Tc = 8a/(27Rb).
const pressure = (temp, volume) => 8 * temp / (3 * volume - 1) - 3 / volume ** 2;

// Put x = 3v−1 and choose the two coexisting phases xₗ = r exp(−u)
// and xᵥ = r exp(u). Equal pressures and ∫(p−p_sat)dv = 0 give r(u)
// explicitly, leaving one monotone temperature equation. See docs/matter.md.
function saturation(u) {
  const c = Math.cosh(u), s = Math.sinh(u), z = u * u;
  // At the critical point the numerator and denominator both vanish as
  // u³. Expand their ratio through u⁶ for a smooth limit.
  const r = u < .03
    ? 2 + z * (1/5 + z * (23/2100 + z * 11/63000))
    : (s * c - u) / (u * c - s);
  const d = (1 + 2 * r * c + r * r) ** 2;
  return {
    temp: 27 / 4 * r * r * (1 + r * c) / d,
    p: 27 * (r * r - 1) / d,
    liquid: (1 + r * Math.exp(-u)) / 3,
    vapour: (1 + r * Math.exp(u)) / 3,
  };
}

function coexistence(temp) {
  if (!Number.isFinite(temp) || temp < .8) throw new RangeError("Reduced temperature must be at least 0.8");
  if (temp > 1) return null;
  if (temp === 1) return { liquid: 1, vapour: 1, p: 1 };
  let lo = 0, hi = 4;
  for (let i = 0; i < 52; i++) {
    const mid = (lo + hi) / 2;
    if (saturation(mid).temp > temp) lo = mid;
    else hi = mid;
  }
  const { liquid, vapour, p } = saturation((lo + hi) / 2);
  return { liquid, vapour, p };
}

// In the two-phase region x is the vapour *mole* fraction, distinct
// from the volume fraction x vᵥ/v which sets the width of the vapour.
function equilibriumFluid(temp, volume) {
  if (!Number.isFinite(volume) || volume <= 1 / 3) throw new RangeError("Volume must exceed the excluded volume");
  const sat = coexistence(temp), raw = pressure(temp, volume);
  if (temp >= 1) return {
    temp, volume, sat, raw, p: raw, fraction: null,
    state: temp === 1 && volume === 1 ? "Critical point" : temp > 1 && raw > 1 ? "Supercritical" : "Single phase",
  };
  const fraction = Math.max(0, Math.min(1, (volume - sat.liquid) / (sat.vapour - sat.liquid)));
  return {
    temp, volume, sat, raw, fraction,
    p: fraction > 0 && fraction < 1 ? sat.p : raw,
    state: fraction === 0 ? "Liquid" : fraction === 1 ? "Vapour" : "Liquid + vapour",
  };
}

return {pressure, coexistence, equilibriumFluid};
})();
// js/lattice.js
const module31 = (() => {
const { isingCritical, packSites, unpackSites } = module28;
const { latticeKernel } = module27;

const latticeWindow = 600;
const word = 2**32;
// A restored stream must have room for the recorded interval and a replay.
const validOffset = n => Number.isSafeInteger(n) && n >= 0 && Number.isSafeInteger(n + 2*latticeWindow);

// Grand energy in units of the nearest-neighbour attraction ε.
// Adding a particle changes (E − μN)/ε by −(k + μ/ε).
function latticeLaw(temp, mu, neighbours) {
  if (!(temp > 0) || !Number.isFinite(temp) || !Number.isFinite(mu)
      || !Number.isInteger(neighbours) || neighbours < 0 || neighbours > 4) {
    throw new RangeError("Invalid temperature, chemical potential or neighbour count");
  }
  return { fill: 1 / (1 + Math.exp(-(neighbours + mu) / temp)),
    field: 2 * (mu + 2), critical: isingCritical / 4 };
}

function count(cells) {
  let total = 0;
  for (const value of cells) total += value;
  return total;
}

// Instantaneous connected correlations, averaged over the two lattice axes.
// The mean is measured on this same torus. The first crossing estimates a
// domain scale, with no assumption of an exponential decay or equilibrium.
function correlations(cells, size, rho = count(cells) / cells.length) {
  if (rho === 0 || rho === 1) return { values: [], length: null };
  const values = [1];
  let length = null;
  for (let r = 1; r <= size/2; r++) {
    let sum = 0;
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i]) continue;
      sum += cells[i + r - (i % size + r >= size ? size : 0)]
        + cells[(i + r * size) % cells.length];
    }
    const c = (sum / (2*cells.length) - rho*rho) / (rho*(1-rho));
    const prev = values.at(-1);
    if (length == null && c <= Math.exp(-1)) length = r - 1 + (prev - Math.exp(-1))/(prev - c);
    values.push(c);
  }
  return { values, length };
}

function prepare({size,start,density,extent}, random) {
  return Uint8Array.from({length:size*size}, (_,i) => {
    const x = i % size + .5, y = Math.floor(i / size) + .5;
    if (start === "random") return random() < density / 100;
    if (start === "slab") return x < size/2;
    if (start === "drop" || start === "bubble") {
      const inside = Math.hypot(x-size/2,y-size/2) <= size * extent / 100;
      return start === "drop" ? inside : !inside;
    }
    return start === "liquid";
  });
}

function latticeSimulation(params, {random}) {
  const size = params.size, seed = Math.floor(random() * 2**32);
  const cpu = latticeKernel(size);
  let live, backend = null, record;
  const cells = prepare(params, random);
  let step = 0, origin = null, history = [];
  const thresholds = new Uint32Array(5);
  function bath() {
    for (let k=0;k<5;k++) thresholds[k] = Math.round(latticeLaw(params.temp,params.mu,k).fill * 2**31);
  }
  bath();
  function measure() {
    record = null;
    history.push(count(cells)/cells.length);
    if (history.length > latticeWindow + 1) history.shift();
  }
  measure();
  const recent = () => history.slice(history.length - Math.min(step,60));
  const preparation = () => ({step, cells:cells.slice(), history:history.slice(), backend});
  const initial = preparation();
  let reset = initial;
  function rebase(offset = (origin ?? 0) + step) {
    origin = offset;
    backend = null;
    sim.t = step = 0;
    history = [];
    measure();
    reset = preparation();
  }
  function paint(x,y,radius,value) {
    for (let j = -radius; j <= radius; j++) {
      for (let i = -radius; i <= radius; i++) {
        if (i*i + j*j <= radius*radius) cells[((y+j+size)%size)*size + (x+i+size)%size] = value;
      }
    }
    rebase();
  }
  // Keep the original 32-bit URL field and add the high word only when needed.
  function snapshot() {
    if (origin === null) return null;
    const offset = origin + reset.step, epoch = Math.floor(offset / word);
    return {grid:packSites(reset.cells), origin:offset >>> 0, ...(epoch ? {epoch} : {})};
  }
  function restore(code, low, epoch = 0) {
    if (!Number.isInteger(low) || low < 0 || low >= word || !Number.isInteger(epoch) || epoch < 0) return false;
    const offset = epoch * word + low;
    const grid = unpackSites(code, cells.length);
    if (!grid || !validOffset(offset)) return false;
    cells.set(grid);
    rebase(offset);
    return true;
  }
  const sim = {
    t: 0,
    destroy() { live?.close(); },
    save() {
      const counts = recent().map(rho => Math.round(rho*cells.length));
      return { t:step, grid:packSites(cells), origin, counts, backend };
    },
    load(data) {
      if (!data) return false;
      const {t, origin:offset, counts, backend:last} = data;
      if (!Number.isSafeInteger(t) || t < 0 || (offset !== null && !validOffset(offset))
          || !validOffset(t + (offset ?? 0)) || ![null,"CPU","WebGL 2"].includes(last)
          || !Array.isArray(counts) || counts.length !== Math.min(t,60)
          || counts.some(v => !Number.isInteger(v) || v < 0 || v > cells.length)) return false;
      const grid = unpackSites(data.grid, cells.length);
      if (!grid || (t && counts.at(-1) !== count(grid))) return false;
      cells.set(grid);
      this.t = step = t;
      backend = last;
      record = null;
      history = t ? counts.map(v => v/cells.length) : [count(cells)/cells.length];
      // A shared checkpoint may omit the original painting. In that case
      // this grid is the earliest preparation available for replay.
      if (offset === null) reset = initial;
      else if (origin !== offset || t <= reset.step) reset = preparation();
      origin = offset;
      return true;
    },
    set(next,keys) {
      if (keys.some(k => !["temp","mu","compute"].includes(k))) return false;
      if (next.compute !== params.compute) {
        live?.close();
        live = backend = record = null;
      }
      params = next;
      if (keys.includes("temp") || keys.includes("mu")) {
        bath();
        if (this.t > 0) rebase();
      }
      return true;
    },
    seek(t) {
      if (t < this.t) {
        record = null;
        backend = reset.backend;
        cells.set(reset.cells);
        history = reset.history.slice();
        this.t = step = reset.step;
      }
      this.advance(Math.max(0,t - this.t));
    },
    advance(by) {
      this.t += by;
      const end = Math.floor(this.t+1e-9);
      if (end <= step) return;
      // Long jumps are cheaper on the CPU than reading back each pass.
      const fastForward = end - step >= 5;
      const kernel = params.compute === "auto" && !fastForward ? (live ??= latticeKernel(size,true)) : cpu;
      while (step < end) {
        kernel.sweep(cells, thresholds, seed, (origin ?? 0) + step);
        step++;
        measure();
      }
      backend = kernel.accelerated ? "WebGL 2" : "CPU";
    },
    frame() {
      if (!record) {
        const window = recent();
        const mean = window.length ? window.reduce((a,b) => a+b,0)/window.length : 0;
        const sigma = window.length < 2 ? null :
          Math.sqrt(window.reduce((a,b) => a+(b-mean)**2,0)/window.length);
        const rho = history.at(-1);
        record = { step, rho, sigma, n:window.length, history:history.slice(), cells:cells.slice(),
          correlation:correlations(cells,size,rho), backend, paint, restore, snapshot:snapshot() };
      }
      return { ...record, ...latticeLaw(params.temp,params.mu,2) };
    },
  };
  return sim;
}

return {latticeWindow, latticeLaw, correlations, latticeSimulation};
})();
// labs/lattice.js
const module32 = (() => {
const { define, range, choice } = module6;
const { label, stroke, hot, cold, ink, soft, wall, round, samples } = module8;
const { axes, timeAxis } = module9;
const { spontaneous, isingCritical } = module28;
const { coexistence } = module30;
const { latticeSimulation, latticeWindow } = module31;

const end = latticeWindow;
const fixed = (n,d=2) => n.toFixed(d).replace("-", "−");
// Resolve a single particle or vacancy even at the largest width.
const pct = n => fixed(n*100,n>0 && n<1 && Math.min(n,1-n)<.0005 ? 2 : 1)+"%";
const dash = 'stroke-dasharray="5 5"';
const target = "var(--paper)";
const credit = 'Inspired by <a href="https://vilas.us/simulations/liquidvapor/" target="_blank" rel="noopener noreferrer">Vilas Winstein’s liquid–vapour simulation</a>.';

// Integer view coordinates keep the two drawings aligned at every size.
// The thermodynamic state is independent of which representation we show.
function stage({params:{size,representation},cells,rho}) {
  const spins = representation === "spins";
  // On the larger grids a stroke would be narrower than a screen pixel.
  const signs = spins && size<=32;
  const paths = ["",""];
  for (let i=0;i<cells.length;i++) {
    const n = cells[i], x = (i%size)*10, y = Math.floor(i/size)*10;
    if (signs) {
      paths[n] += "M"+(x+1)+" "+(y+5)+"h8"+(n ? "m-4 -4v8" : "");
    } else if (n) {
      let width = 1;
      if (size > 32) while ((i+1)%size && cells[i+1]) { i++; width++; }
      paths[1] += size > 32 ? "M"+x+" "+y+"h"+(width*10)+"v10h-"+(width*10)+"Z"
        : "M"+(x+1)+" "+(y+1)+"h8v8h-8Z";
    }
  }
  const filled = Math.round(cells.length*rho), edge = round(280-248*rho);
  const field = signs ? paths.map((d,k) => d ? stroke(d,k ? cold : hot,2.1) : "").join("")
    : paths[1] ? stroke(paths[1],"none",0,cold,'shape-rendering="crispEdges"') : "";
  return '<g class="lattice-grid">'+stroke("M12 12h288v288H12Z",soft,1,spins && !signs ? hot : wall)
    + '<g transform="translate(12 12) scale('+288/(size*10)+')">'+field+'</g></g>'
    + stroke("M340 32V280",wall,19) + stroke("M340 280V"+edge,cold,19)
    + stroke("M326 32h28M326 156h28M326 280h28",soft,1.5) + stroke("M325 "+edge+"h30",ink,3)
    + label(428,47,spins ? "+1 spins" : "Occupied",cold,20) + label(428,78,filled,ink,26)
    + label(428,143,spins ? "Mean spin" : "Density",soft,19)
    + label(428,177,spins ? fixed(2*rho-1,3) : pct(rho),ink,30)
    + label(428,247,spins ? "−1 spins" : "Vacant",spins ? hot : soft,20) + label(428,278,cells.length-filled,ink,26);
}

function phase({params:{temp,mu},critical}) {
  const {x,y,grid,curve,dot} = axes({x:[.15,1.2],y:[-3,-1],xticks:[.15,.3,.45,.6,.75,.9,1.05,1.2],
    xlabel:"Temperature  kBT / ε",ylabel:"Potential  μ / ε",title:"Drag to set the bath",value:"Critical T ≈ "+fixed(critical,3)});
  const xc = x(critical);
  return '<g class="bath-map"><rect x="79" y="40" width="410" height="218" fill="transparent"/>'
    + stroke("M79 40H"+xc+"V149H79Z","none",0,cold,'opacity=".12"')
    + stroke("M79 149H"+xc+"V258H79Z","none",0,hot,'opacity=".1"')
    + grid + curve([[.15,-2],[critical,-2]],ink,3) + curve([[critical,-2],[1.2,-2]],soft,1.4,dash)
    + label(160,92,"Liquid",cold,20) + label(160,218,"Vapour",hot,20)
    + label(366,110,"One phase",soft,19)
    + dot(critical,-2,hot,6)
    + '<circle cx="'+x(temp)+'" cy="'+y(mu)+'" r="10" fill="none" stroke="'+target+'" stroke-width="6"/>'
    + '<circle cx="'+x(temp)+'" cy="'+y(mu)+'" r="10" fill="none" stroke="'+cold+'" stroke-width="3"/>'
    + dot(temp,mu,cold,3.5) + '</g>';
}

// Both materials have their own critical units. Calculate the equilibrium
// curves just once. A high-order spacing resolves the 1/8 power at Tc.
let branches;
function compare({params:{temp},critical,rho}) {
  const reduced = temp / critical;
  const {grid,curve,dot} = axes({x:[0,2],y:[.8,1],xlabel:"Density  ρ / ρc",ylabel:"Temperature  T / Tc",
    title:"Coexistence densities",value: reduced < .8 || reduced > 1 ? "Bath outside plot" : "T / Tc = "+fixed(reduced,3)});
  if (!branches) {
    const states = samples(90,u => {
      const t = 1 - .2*(1-u)**6, m = spontaneous(t*isingCritical);
      const {liquid,vapour} = coexistence(t);
      return {t,gas:[1-m,1+m],fluid:[1/vapour,1/liquid]};
    });
    branches = ["gas","fluid"].map(key => states.map(s => [s[key][0],s.t])
      .concat(states.slice().reverse().map(s => [s[key][1],s.t])));
  }
  return grid + curve(branches[0],cold,3) + curve(branches[1],hot,3)
    + label(284,226,"Two-phase mixtures",soft,18)
    + (reduced>=.8 && reduced<=1 ? dot(2*rho,reduced,ink,6) : "");
}

function chart(f,key) {
  if (key === "phase") return phase(f);
  if (key === "compare") return compare(f);
  if (key === "range") {
    const {values,length} = f.correlation, limit = f.params.size/2;
    const {grid,curve,dot} = axes({x:[0,limit],y:[-1,1],xlabel:"Separation  r  (sites)",ylabel:"C(r) / C(0)",
      title:"Spatial correlation",value: !values.length ? "Uniform grid" : length == null ? "No crossing" : "1/e at "+fixed(length)+" sites"});
    return grid + curve([[0,0],[limit,0]],soft,1) + curve([[0,1/Math.E],[limit,1/Math.E]],hot,2,dash)
      + curve(values.map((v,i)=>[i,v]),cold,2.5) + (length==null ? "" : dot(length,1/Math.E,ink));
  }
  const bounds = f.window ?? [Math.max(0,f.step-end),Math.max(end,f.step)];
  const start = f.step+1-f.history.length, first = Math.max(start,bounds[0]);
  const {grid,curve,dot} = axes({...timeAxis(bounds,"Monte Carlo sweeps"),y:[0,1],
    ylabel:"Occupied fraction  ρ",title:"Density history",value:"ρ = "+fixed(f.rho,4)});
  return grid + curve(f.history.slice(first-start).map((v,i)=>[first+i,v]),cold,2.5) + dot(f.step,f.rho,ink);
}

function info({params:{temp,mu,size,brush,radius},critical,field,rho,step,n,sigma,correlation},key) {
  const {length,values} = correlation;
  const scale = length == null ? (values.length ? "Beyond plot" : "Uniform grid") : fixed(length)+" sites";
  const lower = temp < critical;
  const state = temp === critical && mu === -2 ? "Critical point" : !lower ? "Single phase" : mu === -2 ? "Coexistence" : mu > -2 ? "Liquid" : "Vapour";
  const legends = {
    phase:[["Coexistence",ink],["Critical point",hot],["Bath",cold]],
    trace:[["Density",cold],["Now",ink]],range:[["Snapshot",cold],["1/e",hot]],
    compare:[["Lattice gas",cold],["van der Waals",hot],...(temp/critical>=.8 && temp/critical<=1 ? [["Now",ink]] : [])],
  };
  const notes = {
    phase:"The solid line marks bulk coexistence. Increasing μ favours filling sites. At the critical point liquid and vapour become indistinguishable.",
    trace:"The spread σρ uses up to 60 completed sweeps, including relaxation. Successive grids are correlated.",
    range:"The first crossing of 1/e estimates a domain size along the lattice axes. A uniform grid has zero variance, so the normalised curve cannot be drawn.",
    compare:"The two curves use each model’s own critical units. Within the plotted range the dot shows this finite grid, even away from coexistence. Try μ/ε = −2 and kBT/ε = 0.52.",
  };
  return {
    variables:[["T","Bath",fixed(temp)+" ε/kB"],["μ","Potential",fixed(mu)+" ε"],
      ["σρ","Spread",sigma==null ? "—" : fixed(sigma,4)],["ξ","1/e range",length==null ? "—" : fixed(length)+" sites"]],
    substitution:"m = 2ρ − 1 ≈ "+fixed(2*rho-1,3),
    rows:[["Bulk equilibrium",state],["Mean occupancy",pct(rho)],["Density spread · "+n+(n===1 ? " sweep" : " sweeps"),sigma==null ? "—" : fixed(sigma,4)],
      ["Correlation range",scale],["Ising field h/J",fixed(field)]],
    caption:"Paint "+(brush==="fill" ? "liquid" : "vapour")+" · "+(radius===0 ? "one site" : "radius "+radius)+" · "+size+" × "+size,
    legend:legends[key],note:notes[key],
    description:size+" by "+size+" periodic lattice after "+step+(step===1 ? " sweep. " : " sweeps. ")+pct(rho)+" occupied. Drag to paint.",
  };
}

const lattice = define({
  name:"lattice", tab:"Lattice gas", title:"Liquid–vapour lattice gas", stats:true,
  line:"Paint a droplet or a bubble on the grid. Drag the ring on the phase diagram to change the bath. Each edit starts a new trace from the current grid.",
  params:{
    temp:range("Temperature",[.15,1.2,.01],.48,{unit:"ε/kB",text:n=>fixed(n)}),
    mu:range("Chemical potential",[-3,-1,.01],-2,{unit:"ε",text:n=>fixed(n)}),
    brush:choice("Paint", [["fill","Liquid"],["empty","Vapour"]],"fill",{look:true}),
    radius:range("Brush radius",[0,12,1],4,{whole:true,unit:"sites",look:true}),
    representation:choice("Show sites as",[["sites","Occupancy"],["spins","Ising spins"]],"sites",{look:true}),
    size:choice("Sites per side",[16,32,64,96,128].map(n=>[n,String(n)]),64,{whole:true}),
    start:choice("Prepare a new grid",[["random","Mix"],["slab","Slab"],["drop","Drop"],["bubble","Bubble"],["liquid","Full"],["vapour","Empty"]],"random"),
    density:range("Initial filling probability",[0,100,1],50,{whole:true,unit:"%",when:p=>p.start==="random"}),
    extent:range("Initial radius / width",[5,45,1],24,{whole:true,unit:"%",when:p=>["drop","bubble"].includes(p.start)}),
    pace:range("Playback speed",[1,60,1],18,{whole:true,unit:"sweeps/s",look:true}),
    compute:choice("Computation",[["auto","Auto · WebGL 2"],["cpu","CPU"]],"auto"),
  },
  clock:{end,step:1,pace:p=>p.pace,unit:"sweeps"},simulate:latticeSimulation,
  plots:["phase","trace","range","compare"],plotLabels:["Phase","Trace","Range","Compare"],
  stageLabel:"Grid",pictures:{stage,chart},info,resultTitle:"Lattice statistics",
  presets:[["Separate",{start:"random",density:50,temp:.4,mu:-2}],["Evaporate",{start:"drop",extent:30,temp:.5,mu:-2.12}],
    ["Nucleate",{start:"vapour",temp:.44,mu:-1.92,brush:"fill"}],["Near critical",{start:"random",density:50,temp:.57,mu:-2}]],
  tryIt:"Start with Nucleate. Paint a few liquid seeds of different sizes. Which ones survive? Switch to Ising spins to see the same pattern as a magnet.",
  credit:'<p>'+credit+'</p><p>Compare with <a href="#ising">Ising</a> or <a href="#phases">van der Waals</a>.</p>',
  tex:String.raw`E-\mu N=-\varepsilon\!\sum_{\langle i,j\rangle} n_i n_j-\mu\sum_i n_i`,
  formula:"E − μN equals −ε times occupied neighbour pairs minus μ times the particle count.",
  guide:`<h2>A reservoir of particles</h2>
    <p>Each site is empty (n = 0) or occupied (n = 1). A pair of occupied nearest neighbours contributes −ε, with ε positive. Count each pair once. Opposite edges meet, including when you paint. With the grid focused, use the arrow keys to move and Space or Enter to paint.</p>
    <p>The grand canonical reservoir supplies heat and particles. A site with k occupied neighbours fills with probability 1 / [1 + exp(−(kε + μ)/(kBT))]. Each Monte Carlo sweep updates one checkerboard colour, then the other. These are sampling steps. Droplet lifetimes have no calibration in seconds and the model omits fluid flow.</p>
    <h2>Prepare and replay</h2>
    <p>Drag the phase marker or use the sliders. Painting or changing the bath keeps the grid and restarts the clock. The timeline replays from that preparation. Share saves it with the random seed. Choose a starting pattern to discard edits. Auto uses WebGL 2 when available for short advances and falls back to CPU for long seeks or unsupported devices.</p>
    <h2>One lattice, two languages</h2>
    <p>Blue sites have spin +1 and orange sites have spin −1. At widths of 16 and 32 you can read the signs directly. With s = 2n − 1 the Ising coupling is J = ε/4 and h = μ/2 + ε. The mean spin m = 2ρ − 1. On the infinite square lattice the coexistence line μ = −2ε ends at kBTc/ε = 1 / [2 ln(1 + √2)] ≈ 0.5673. The dashed continuation has a single phase. A finite grid may switch phases or remain metastable. At μ = −2ε its ensemble mean density is exactly ½ by particle–hole symmetry. A single run may spend most of its time in one phase.</p>
    <p>Compare shows the infinite lattice densities (1 ± |m|)/2 from Yang’s spontaneous magnetisation and the Maxwell construction for a van der Waals fluid. Each axis uses that model’s own critical value. Only the lattice gas is simulated.</p>
    <h2>Measurements</h2>
    <p>Density ρ is the occupied fraction. σρ is its population standard deviation over the last 60 completed sweeps or fewer. It includes transients. Range measures C(r) = mean[nᵢ nᵢ₊ᵣ] − ρ² across rows and columns of one snapshot. ξ interpolates the first crossing of C(r)/C(0) through 1/e. This finite-grid estimate can reflect domain sizes and cannot establish the equilibrium correlation length.</p>
    <p>See L. Onsager, Physical Review 65, 117 (1944) and C. N. Yang, Physical Review 85, 808 (1952). ${credit} ThermoKit’s implementation is independent.</p>`,
});

return {lattice};
})();
// js/quantum.js
const module33 = (() => {
// Grand canonical occupations of one ideal, non-degenerate orbital. Hold
// x = (E−μ)/(k_B T) positive so all three laws are defined at the same x.
function quantum({x=.8}={}) {
  if (!Number.isFinite(x) || x<=0) throw new RangeError("Expected (E−μ)/(k_B T) > 0");
  const mb = Math.exp(-x);
  return {x,be:mb/-Math.expm1(-x),mb,fd:mb/(1+mb)};
}

// Probabilities of exactly n particles in the orbital, in the three
// ensembles. The classical ideal gas has its Gibbs factor 1/n!.
function occupancyProb({x,mb,fd}, n) {
  if (!Number.isSafeInteger(n) || n<0) throw new RangeError("Expected a non-negative occupation number");
  let poisson = Math.exp(-mb);
  for (let i=1; i<=n && poisson>0; i++) poisson *= mb/i;
  return {be:-Math.expm1(-x)*Math.exp(-n*x),mb:poisson,fd:n===0 ? 1-fd : n===1 ? fd : 0};
}

// Invert the geometric CDF and sample a Poisson count by unit-rate
// exponential arrivals up to time mb. mb ≤ 1, so the loop stays short.
function drawOccupations({x,mb,fd}, random) {
  const be = Math.floor(-Math.log1p(-random())/x);
  let n = 0, product = 1;
  const limit = Math.exp(-mb);
  while ((product *= random())>limit) n++;
  return {be,mb:n,fd:Number(random()<fd)};
}

return {quantum, occupancyProb, drawOccupations};
})();
// labs/quantum.js
const module34 = (() => {
const { define, range } = module6;
const { ink, soft, hot, cold, stroke, label, samples, repeat } = module8;
const { axes } = module9;
const { quantum, drawOccupations, occupancyProb } = module33;

const laws = [
  ["be","Bose–Einstein","Bosons",hot],
  ["mb","Maxwell–Boltzmann","Classical",ink],
  ["fd","Fermi–Dirac","Fermions",cold],
];
const copies = 12;
const mean = n=>n.toFixed(3);
const tick = t=>Math.floor(t+1e-9);
const pack = ({be,mb,fd}) => [be,mb,fd];
const unpack = ([be,mb,fd]) => ({be,mb,fd});

function simulate({offset,T},{random}) {
  const law = quantum({x:offset/T});
  let totals = {be:0,mb:0,fd:0};
  let trials;
  function prepare() {
    trials = Array.from({length:copies},()=>{
      const ns = drawOccupations(law,random);
      for (const [key] of laws) totals[key] += ns[key];
      return ns;
    });
  }
  prepare();
  return {
    t:0,
    save() {
      return {t:this.t,trials:trials.map(pack),totals:pack(totals)};
    },
    load(data) {
      if (!data) return false;
      const {t,trials:rows,totals:all} = data;
      const triple = row => Array.isArray(row) && row.length===3
        && row.every(n=>Number.isSafeInteger(n) && n>=0);
      if (!Number.isSafeInteger(t) || t<0 || !Number.isSafeInteger((t+1)*copies)
          || !Array.isArray(rows) || rows.length!==copies || !rows.every(triple)
          || !triple(all)) return false;
      // For the inverse geometric CDF the smallest possible 1 − u is 2⁻⁵³.
      // The Poisson law has no upper cut-off. A fermion count is zero or one.
      const limits = [Math.floor(-Math.log(Number.EPSILON/2)/law.x),Number.MAX_SAFE_INTEGER,1];
      for (const [i,max] of limits.entries()) {
        if (rows.some(row=>row[i]>max)) return false;
        const prior = all[i]-rows.reduce((sum,row)=>sum+row[i],0);
        if (prior<0 || prior>t*copies*max) return false;
      }
      this.t = t;
      trials = rows.map(unpack);
      totals = unpack(all);
      return true;
    },
    advance(by) {
      const end = this.t+by;
      for (let i=tick(this.t); i<tick(end); i++) prepare();
      this.t = end;
    },
    frame() {
      const draws = (tick(this.t)+1)*copies;
      const observed = Object.fromEntries(laws.map(([key])=>[key,totals[key]/draws]));
      return {...law,T,offset,trials,observed,draws};
    },
  };
}

function cell(n,x,y,colour) {
  const side = Math.ceil(Math.sqrt(n));
  const gap = side===2 ? 12 : 8.5;
  return `<rect x="${x-17}" y="${y-19}" width="34" height="38" rx="5" stroke="${n ? colour : "var(--edge)"}" stroke-width="1.6" fill="${colour}" fill-opacity="${n ? .09 : 0}"/>`
    + (n>9 ? label(x,y+6,n,colour,Math.min(18,42/String(n).length)) : repeat(n,i=>{
      const row = Math.floor(i/side);
      const dx = i%side - (Math.min(side,n-row*side)-1)/2;
      const dy = row - (Math.ceil(n/side)-1)/2;
      return `<circle cx="${x+gap*dx}" cy="${y+gap*dy}" r="${side===1 ? 5.7 : side===2 ? 4.5 : 3.6}" fill="${colour}"/>`;
    }));
}

function stage({trials,observed,draws}) {
  return label(12,21,"One orbital · 12 trials",soft,18,"start")
    +label(498,21,"Mean of "+draws,soft,18,"end")
    +laws.map(([key,name,,colour],i)=>{
      const y = 54+91*i;
      return label(12,y,name,colour,21,"start")+label(498,y,mean(observed[key]),colour,21,"end")
        +trials.map((ns,j)=>cell(ns[key],29+41*j,y+35,colour)).join("");
    }).join("");
}

function means(s) {
  const {grid,curve,dot} = axes({x:[.1,5],y:[-2.5,1],xticks:[1,2,3,4,5],yticks:[-2,-1,0,1],
    xlabel:"Reduced energy   x = (E − μ) / (k T)",ylabel:"log₁₀ ⟨n⟩",title:"Mean occupation",value:"x = "+s.x.toFixed(2)});
  return grid+curve([[s.x,-2.5],[s.x,1]],soft,1.7,'stroke-dasharray="4 4"')
    +laws.map(([key,,,colour],i)=>curve(samples(240,t=>{
      const x = .1+4.9*t;
      return [x,Math.log10(quantum({x})[key])];
    }),colour,2.7,['','stroke-dasharray="7 5"','stroke-dasharray="3 4"'][i])).join("")
    +laws.map(([key,,,colour],i)=>dot(s.x,Math.log10(s[key]),colour,8-2.3*i)).join("");
}

function counts(s) {
  const {x,y,grid} = axes({x:[-.5,5.5],y:[0,1],xticks:[0,1,2,3,4],
    xlabel:"Particles in one orbital",ylabel:"Probability",title:"Exact count law",value:"x = "+s.x.toFixed(2)});
  return grid+label(x(5),279,"≥5",soft,16)
    +laws.map(([key,,,colour],i)=>{
      let tail = 1;
      return repeat(6,n=>{
        const p = n===5 ? Math.max(0,tail) : occupancyProb(s,n)[key];
        tail -= p;
        if (p<1e-13) return "";
        const a = x(n)+(i-1)*17;
        return stroke(`M${a-7} 258V${y(p)}H${a+7}V258`,colour,1.6,colour,'fill-opacity=".6"');
      });
    }).join("");
}

const quantumLab = define({
  name:"quantum",tab:"Quantum",title:"Quantum statistics",stats:true,
  line:"How many particles share one orbital? Compare three gases at the same temperature and energy above the chemical potential.",
  tex:String.raw`\langle n\rangle=\frac{1}{e^x+s},\qquad x=\frac{E-\mu}{k_\mathrm{B}T}`,
  formula:"Mean occupation = 1/(exp(x) + s), with x = (E − μ)/(k T)",
  params:{
    offset:range("Energy offset (E − μ) / k",[60,300,5],240,{unit:"K"}),
    T:range("Temperature",[60,600,5],300,{unit:"K"}),
  },
  presets:[["Crowded",{offset:60,T:600}],["x = 1",{offset:240,T:240}],["Dilute",{offset:300,T:60}]],
  plots:["means","counts"],plotLabels:["Means","Counts"],stageLabel:"Trials",
  clock:{end:1999,step:1,pace:()=>2,unit:"batches"},
  simulate,
  pictures:{stage,chart:(s,plot)=>plot==="counts" ? counts(s) : means(s)},
  info(s) {
    const p2 = key=>(100*(1-occupancyProb(s,0)[key]-occupancyProb(s,1)[key])).toPrecision(3)+"%";
    return {
      variables:[["x","Offset",s.x.toFixed(2)],["BE","Bosons",mean(s.be)],["MB","Classical",mean(s.mb)],["FD","Fermions",mean(s.fd)]],
      substitution:"x = "+s.offset+" K / "+s.T+" K ≈ "+s.x.toFixed(3),
      rows:[["Bose–Einstein · s = −1",p2("be")],["Maxwell–Boltzmann · s = 0",p2("mb")],
        ["Fermi–Dirac · s = +1","0%"]],
      caption:"One box per trial · dots count particles",
      legend:laws.map(([,,key,colour])=>[key,colour]),
      note:"Each percentage is the chance of two or more particles in one orbital. "+(s.x>=3 ?
        "In the dilute limit all three means approach exp(−x)." :
        "Bosons can share an orbital. Only one fermion can occupy a state with specified spin."),
      description:"Twelve fresh trials for each gas. Running means for bosons, classical particles and fermions are "+
        laws.map(([key])=>mean(s.observed[key])).join(", ")+".",
    };
  },
  resultTitle:"Probability of n ≥ 2",
  tryIt:"Choose Crowded and open Counts. Look at the probability of five or more particles in a single orbital. Then choose Dilute.",
  guide:`<h2>A single quantum state</h2><p>Each box is an independent trial of the same orbital, including its spin. The means below the equation are exact. Trial averages fluctuate around them. A numeral replaces the dots above nine particles. The orbitals exchange energy and particles with a reservoir. E is the orbital energy, μ the chemical potential and k the Boltzmann constant.</p>
    <h2>Three statistics</h2><p>At fixed x, take s = −1 for bosons, 0 for the classical gas and +1 for fermions. With z = exp(−x), the boson count is geometric with P(n) = (1 − z)zⁿ. The classical count is Poisson with mean z. The fermion count is Bernoulli with probability z/(1 + z) of one.</p>
    <h2>Where they agree</h2><p>The means plot shows the base-ten logarithm. High above μ all three occupations approach zero together. The classical law is an approximation for dilute gases. The comparison uses ideal gases at a common positive x. It does not fix their densities or include a Bose condensate. Each new batch adds twelve trials to the initial twelve.</p>
    <p>See D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 7.</p>`,
});

return {quantumLab};
})();
// js/blackbody.js
const module35 = (() => {
// Second radiation constant hc/k_B in nm·K, from the SI defining constants.
const c2 = 6.62607015e-34 * 299792458 / 1.380649e-23 * 1e9;
const xPeak = 4.965114231744276;

function check(T) {
  if (!Number.isFinite(T) || T <= 0) throw new RangeError("Expected a positive temperature in kelvin");
}

/** Peak of Planck radiance per unit wavelength, in micrometres.
 * Differentiating Bλ gives 5(1 − exp(−x)) = x with x = hc/(λ k_B T). */
function peakMicrons(T) {
  check(T);
  return c2 / (1000 * xPeak * T);
}

/** Bλ(T) divided by its peak at the same temperature. At fixed T,
 * Planck's law is proportional to x⁵/(exp(x) − 1) for x = hc/(λ k_B T). */
function relativeRadiance(T, microns) {
  check(T);
  if (!Number.isFinite(microns) || microns <= 0) throw new RangeError("Expected a positive wavelength");
  const x = c2 / (1000 * microns * T);
  // Use exp(−x) so cold, short-wavelength samples decay to zero safely.
  const tail = Math.exp(-x);
  if (x === 0 || tail === 0) return 0;
  return (x / xPeak) ** 5 * Math.expm1(xPeak) * tail / -Math.expm1(-x);
}

// Analytic fit to the CIE 1931 2° observer, with wavelength in nm.
// Wyman, Sloan & Shirley (2013), https://research.nvidia.com/labs/rtr/publication/wyman2013simple/
function observer(nm) {
  const g = (centre, left, right) => {
    const x = (nm - centre) * (nm < centre ? left : right);
    return Math.exp(-0.5 * x * x);
  };
  return [
    1.056 * g(599.8, .0264, .0323) + .362 * g(442, .0624, .0374) - .065 * g(501.1, .049, .0382),
    .821 * g(568.8, .0213, .0247) + .286 * g(530.9, .0613, .0322),
    1.217 * g(437, .0845, .0278) + .681 * g(459, .0385, .0725),
  ];
}

// In the far red the fitted x function decays too quickly relative to y,
// making cold spectra appear green. Hold x/y at its red maximum on our grid.
const [redX, redY] = observer(640);
const samples = Array.from({ length: 81 }, (_, i) => {
  const nm = 380 + 5 * i;
  const [x, y, z] = observer(nm);
  return [nm, nm > 640 ? y * redX / redY : x, y, z];
});

/** Illustrative blackbody hue at T kelvin. The brightest sRGB channel is
 * always 255, even when the visible part of the spectrum is negligible. */
function blackbodyRGB(T) {
  check(T);
  let X = 0, Y = 0, Z = 0;
  for (const [nm, x, y, z] of samples) {
    // Bλ ∝ λ⁻⁵/(exp(c₂/(λT)) − 1). Factor out the same exponential at
    // 780 nm from every sample so the coldest spectrum stays representable.
    const power = (780 / nm) ** 5 * Math.exp((c2 / 780 - c2 / nm) / T) / -Math.expm1(-c2 / nm / T);
    X += power * x;
    Y += power * y;
    Z += power * z;
  }
  // XYZ to linear sRGB, gamut clipping and the IEC 61966-2-1 transfer curve.
  const rgb = [
    3.2406 * X - 1.5372 * Y - .4986 * Z,
    -.9689 * X + 1.8758 * Y + .0415 * Z,
    .0557 * X - .204 * Y + 1.057 * Z,
  ];
  const peak = Math.max(...rgb);
  return rgb.map(channel => {
    const v = Math.max(0, channel / peak);
    return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055));
  });
}

return {peakMicrons, relativeRadiance, blackbodyRGB};
})();
// js/radiation.js
const module36 = (() => {
const { peakMicrons } = module35;

// Defining constants of the SI. Both polarisations are included in Bλ.
const h = 6.62607015e-34, c = 299792458, k = 1.380649e-23;
const sigma = 2*Math.PI**5*k**4/(15*h**3*c**2);

// Temperature in kelvin, wavelength in micrometres. Spectral radiance in
// W/(m² sr µm) and hemispherical radiant exitance in W/m².
function radiation({T=5800,wavelength=.5}={}) {
  const peak = peakMicrons(T);
  if (!(Number.isFinite(wavelength) && wavelength>0)) throw new RangeError("Expected a positive wavelength");
  const lambda = wavelength*1e-6, x = h*c/(lambda*k*T);
  const rj = 2*c*k*T/lambda**4*1e-6;
  const ratio = x*Math.exp(-x)/-Math.expm1(-x);
  return {T,wavelength,peak,rj,planck:rj*ratio,ratio,flux:sigma*T**4};
}

return {radiation};
})();
// labs/radiation.js
const module37 = (() => {
const { define, range } = module6;
const { label, stroke, round, samples, hot, cold, ink, soft } = module8;
const { axes } = module9;
const { radiation } = module36;
const { blackbodyRGB } = module35;

const log = Math.log2;
const wavelengths = [.125,.25,.5,1,2,4,8,16,32];
const pretty = x => String(+x.toPrecision(3));
const unit = x => pretty(x)+" µm";
const superscript = n=>[...String(n)].map(c=>c==="-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[+c]).join("");
function fmt(x) {
  if ((x>=.01 && x<10000) || x===0) return pretty(x);
  const [m,e] = x.toExponential(2).split("e");
  return m+" × 10"+superscript(+e);
}
const region = w=>w<.38 ? "Ultraviolet" : w>.78 ? "Infrared" : "Visible";

// The ray directions, hue bar and positions of wave crests are schematic.
// Only the ruler and the graph map wavelength to a calibrated position.
function wave(x,y,width,cycles,amplitude,colour) {
  return stroke("M"+samples(128,t=>round(x+t*width)+" "+round(y-amplitude*Math.sin(2*Math.PI*t*cycles))).join("L"),colour,2.5);
}

function stage({T,wavelength,planck}) {
  const rgb = "rgb("+blackbodyRGB(T)+")";
  const x = w=>round(32+446*(log(w)+3)/8);
  const u = x(wavelength);
  const band = [[.38,"#8e5cff"],[.45,"#426cff"],[.49,"#29cae6"],[.535,"#56df84"],
    [.58,"#ffe45a"],[.625,"#ff903c"],[.7,"#bd2648"]];
  return label(117,21,"Cavity · "+T+" K",ink,20)
    +label(363,21,"Probe · "+unit(wavelength),ink,20)
    +stroke("M205 115A89 89 0 1 0 205 145",soft,16,"var(--well)")
    +stroke("M205 115A89 89 0 1 0 205 145",rgb,11)
    +wave(67,89,100,2,10,hot)+wave(47,130,141,4,14,cold)+wave(68,171,100,3,12,soft)
    +stroke("M188 130H258m-9 -6 9 6 -9 6",ink,2.3)
    +stroke("M270 100H284V160H270Z",soft,2,"var(--trough)")
    +wave(284,130,171,7-(log(wavelength)+3)*.75,15,hot)
    +stroke("M455 102V158H474V102Z",ink,2,"var(--trough)")
    +label(370,79,region(wavelength),hot,20)
    +label(370,190,fmt(planck),ink,22)+label(370,213,"W / (m² sr µm)",soft,17)
    +stroke("M32 264H478","var(--edge)",9)
    +band.map(([w,c],i)=>stroke("M"+x(w)+" 264H"+x(band[i+1]?.[0]??.78),c,9)).join("")
    +wavelengths.map(w=>stroke("M"+x(w)+" 269V276",soft,1.5)+label(x(w),296,w,soft,16)).join("")
    +stroke(`M${u} 258l-7 -13h14Z`,hot,1.5,hot);
}

function spectrum(s,plot) {
  const ratio = plot==="ratio";
  const {x,y,grid,curve,dot} = axes({x:[-3,5],y:ratio ? [0,1] : [-2,12],xticks:[],
    yticks:ratio ? [0,.25,.5,.75,1] : [],xlabel:"Wavelength (µm, log scale)",
    ylabel:ratio ? "Planck / Rayleigh–Jeans" : "W / (m² sr µm)",
    title:ratio ? "Classical limit" : "Spectral radiance",value:"Peak · "+unit(s.peak)});
  const ticks = wavelengths.map(w=>stroke("M"+x(log(w))+" 40V258","var(--grid)",1)
      +label(x(log(w)),279,w,soft,16)).join("")
    + (ratio ? "" : [-2,0,2,4,6,8,10,12].map(v=>stroke("M79 "+y(v)+"H489","var(--grid)",1)
      +label(70,y(v)+5,"10"+superscript(v),soft,16,"end")).join(""));
  const visible = stroke("M"+x(log(.38))+" 40H"+x(log(.78))+"V258H"+x(log(.38))+"Z","none",0,soft,'fill-opacity=".15"');
  const guide = curve([[log(s.wavelength),ratio ? 0 : -2],[log(s.wavelength),ratio ? 1 : 12]],soft,1.6,'stroke-dasharray="5 4"');
  const points = samples(240,f=>radiation({T:s.T,wavelength:2**(8*f-3)}));
  let svg = grid+ticks+visible+guide;
  if (ratio) return svg+curve([[-3,1],[5,1]],cold,2.4,'stroke-dasharray="6 5"')
    +curve(points.map(p=>[log(p.wavelength),p.ratio]))+dot(log(s.wavelength),s.ratio);
  // Omit radiances below the fixed scale instead of drawing a false floor.
  const v = p=>Math.log10(p.planck);
  const planck = points.filter(p=>v(p)>=-2).map(p=>[log(p.wavelength),v(p)]);
  if (planck[0][0]>-3) {
    const prev = points[points.length-planck.length-1];
    const [u,b] = planck[0];
    planck.unshift([u-(8/240)*(b+2)/(b-v(prev)),-2]);
  }
  svg += curve(points.map(p=>[log(p.wavelength),Math.log10(p.rj)]),cold,2.8,'stroke-dasharray="7 5"')
    +curve(planck)+dot(log(s.wavelength),Math.log10(s.rj),cold);
  if (v(s)>=-2) return svg+dot(log(s.wavelength),v(s));
  const a = x(log(s.wavelength));
  return svg+stroke(`M${a-5} 249l5 8 5 -8`,hot,2.5);
}

const radiationLab = define({
  name:"radiation",tab:"Blackbody",title:"Blackbody radiation",stats:true,static:true,
  line:"Drag along the wavelength ruler or graph to tune the detector. Compare the light escaping a hot cavity with the classical prediction.",
  tex:String.raw`B_\lambda(T)=\frac{2hc^2}{\lambda^5}\,\frac{1}{e^{hc/(\lambda k_\mathrm{B}T)}-1}`,
  formula:"Planck spectral radiance Bλ = 2hc² / (λ⁵ (exp(hc/(λ k T)) − 1))",
  params:{
    T:range("Cavity temperature",[300,12000,50],5800,{unit:"K"}),
    probe:range("Probe wavelength",[-3,5,.02],-1,{text:v=>unit(2**v)}),
  },
  presets:[["Room",{T:300,probe:3}],["Sun",{T:5800,probe:-1}],["Blue star",{T:12000,probe:-2}]],
  plots:["radiance","ratio"],plotLabels:["Radiance","Ratio"],stageLabel:"Cavity",
  inspect(surface,plot,x,y) {
    if (surface==="stage") return y>=231 ? {key:"probe",at:u=>(u-32)*8/446-3} : null;
    return y>=38 && y<=264 ? {key:"probe",at:u=>(u-79)*8/410-3} : null;
  },
  clock:{end:1,step:1,pace:()=>0,unit:""},
  simulate({T,probe}) {
    const s = radiation({T,wavelength:2**probe});
    return {t:0,advance(by){this.t+=by;},frame:()=>s};
  },
  pictures:{stage,chart:spectrum},
  info({T,wavelength,peak,flux,planck,rj,ratio},plot) {
    return {
      variables:[["T","Cavity",T+" K"],["λ","Probe",unit(wavelength)],["λₘ","Peak",unit(peak)],["M","Flux",fmt(flux)+" W/m²"]],
      substitution:"λₘ T ≈ "+peak.toPrecision(4)+" × "+T+" ≈ 2898 µm K",
      rows:[["Planck",fmt(planck)],["Rayleigh–Jeans",fmt(rj)],["Planck / classical",fmt(ratio)],["Peak region",region(peak)]],
      caption:"Brightened hue · wavelength in µm",
      legend:plot==="ratio" ? [["Ratio",hot],["Agreement",cold],["Visible",soft]] :
        [["Planck",hot],["Rayleigh–Jeans",cold],["Visible",soft]],
      note:"Radiance is in W/(m² sr µm). "+(planck<.01 ? "The down arrow on Radiance marks a value below the plotted range." :
        "The shaded band spans visible wavelengths. The vertical line follows the probe."),
      description:"A cavity at "+T+" K with its displayed colour brightened. The "+unit(wavelength)+" probe reads "+fmt(planck)+" W per square metre per steradian per micrometre.",
    };
  },
  resultTitle:"At the probe",
  tryIt:"Choose Sun. Move the probe towards the ultraviolet. Which law predicts an increasing radiance? Then open Ratio and move towards the infrared.",
  guide:`<h2>What escapes the aperture?</h2><p>An ideal cavity in thermal equilibrium emits blackbody radiation through a small hole. The filtered detector reads radiance per unit wavelength and solid angle. The cavity hue is brightened to show colour even at room temperature. Rays and wave crests are schematic. The wavelength ruler and slider are logarithmic.</p>
    <h2>The ultraviolet catastrophe</h2><p>Classical equipartition predicts Bλ = 2ckT/λ⁴. Integrating this over all wavelengths would give infinite power. Planck's quantised modes of energy hc/λ suppress the shortest wavelengths. Their ratio to the classical prediction is x/(exp(x) − 1) with x = hc/(λkT). In the long-wavelength limit it approaches one. Both axes of Radiance are logarithmic.</p>
    <h2>Peak and total flux</h2><p>Wien's displacement law gives λₘ T ≈ 2898 µm K for the peak per wavelength. Integrating Planck's law over wavelength and the outgoing hemisphere gives M = σT⁴. Here c is the speed of light, h is Planck's constant and k is Boltzmann's constant.</p>
    <p>See D. V. Schroeder, <i>An Introduction to Thermal Physics</i>, chapter 7, and the SI defining constants in the BIPM <i>SI Brochure</i>.</p>`,
});

return {radiationLab};
})();
// labs/phases.js
const module38 = (() => {
const { define, range } = module6;
const { label, stroke, hot, cold, ink, soft, paper, round, samples, repeat } = module8;
const { axes } = module9;
const { pressure, coexistence, equilibriumFluid } = module30;

const fixed = x => x.toFixed(3).replace("-", "−");
const pct = x => (100*x).toFixed(1) + "%";
const vMin = .5, vMax = 4.5;

// A top view of a fixed cross-section cell. Length represents volume,
// particle count represents moles. Dot placement is schematic.
function region(start, length, count, colour) {
  if (length <= 0) return "";
  const r = Math.min(2.75, length / 2);
  return stroke("M" + start + " 52h" + length + "v148h-" + length + "Z", "none", 0, colour, 'fill-opacity=".11"')
    + '<g fill="' + colour + '">' + repeat(count, i => {
      const x = start + r + (length - 2*r) * (i+.5) / count;
      const y = 57 + 138 * ((i * .618033989 + .5) % 1);
      return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}"/>`;
    }) + "</g>";
}

function stage({ volume, p, fraction, sat, state }) {
  const left = 21, scale = 92, w = volume * scale, x = round(left + w);
  const liquid = fraction === null ? 0 : (fraction === 0 ? w : (1-fraction) * sat.liquid * scale);
  const vapour = Math.round(96 * fraction);
  const contents = fraction === null ? region(left, w, 96, ink)
    : region(left, liquid, 96-vapour, cold) + region(left+liquid, w-liquid, vapour, hot)
      + (fraction > 0 && fraction < 1 ? stroke("M"+round(left+liquid)+" 52v148", ink, 1.8) : "");
  const key = fraction === null ? label(255, 287, "No liquid–vapour boundary", soft, 20)
    : stroke("M21 266h468", "var(--trough)", 8)
      + stroke("M21 266h"+round(468*(1-fraction)),cold,8)
      + stroke("M489 266h-"+round(468*fraction),hot,8)
      + label(21,301,"Liquid  "+pct(1-fraction),cold,21,"start")
      + label(489,301,"Vapour  "+pct(fraction),hot,21,"end");
  return label(left, 27, state, ink, 23, "start")
    + label(489, 27, "p / pc = " + fixed(p), soft, 20, "end")
    + contents + stroke("M464 52H21V200H464", soft, 2.5)
    + stroke("M"+x+" 126h44",soft,10) + stroke("M"+x+" 126h44",paper,6)
    + stroke("M"+(x+44)+" 108v36", ink, 5)
    + stroke("M"+x+" 52h13v148h-13Z",ink,2,"var(--trough)")
    + repeat(10, i => stroke(`M${left+i*46} 200v${i%2 ? 6 : 11}`,soft,1.5)
      + (i%2 ? "" : label(left+i*46,233,i/2,soft,18)))
    + label(489,233,"v / vc",ink,18,"end") + key;
}

// The pressure plot keeps a fixed window so equal areas have the same
// scale as temperature changes. Show an arrow for strong compression.
function isotherm({ temp, volume, p, sat }) {
  const top = 2;
  const { x,y,grid,curve,dot } = axes({ x:[vMin,vMax], y:[-.5,top],
    xticks:[.5,1,2,3,4,4.5], yticks:[-.5,0,.5,1,1.5,2],
    xlabel:"Molar volume  v / vc", ylabel:"Pressure  p / pc",
    title:"Isotherm at T / Tc = "+temp.toFixed(2), value:"p / pc = "+fixed(p) });
  const raw = (a,b) => samples(140, u => {
    const v = a + (b-a)*u;
    return [v,pressure(temp,v)];
  });
  let low = vMin, high = 1;
  if (pressure(temp, vMin) > top) {
    for (let i = 0; i < 40; i++) {
      const v = (high+low)/2;
      if (pressure(temp,v) > top) low = v;
      else high = v;
    }
  }
  let svg = grid;
  if (temp < 1) {
    const { liquid:a, vapour:b, p:q } = sat;
    // The cubic at p_sat has root product 1/p_sat.
    const middle = 1/(q*a*b);
    const fill = (points,colour) => stroke("M"+points.map(([v,p])=>x(v)+" "+y(p)).join("L")+"Z",
      "none",0,colour,'fill-opacity=".27"');
    svg += fill(raw(a,middle),cold) + fill(raw(middle,b),hot)
      + curve(raw(a,b),soft,2,'stroke-dasharray="5 4"')
      + curve(raw(low,a),ink) + curve(raw(b,vMax),ink)
      + curve([[a,q],[b,q]],cold,3.5) + dot(a,q,cold,4.5) + dot(b,q,cold,4.5);
  } else {
    svg += curve(raw(low,vMax),ink);
    if (temp === 1) svg += dot(1,1,cold,6);
  }
  return svg + (p > top
    ? stroke("M"+x(volume)+" 61V41m-7 8 7-8 7 8",hot,3)
    : dot(volume,p,hot,6));
}

const dome = samples(100, u => {
  const temp = 1-.2*(1-u)**2;
  return { temp, ...coexistence(temp) };
});
const boundary = [...dome.map(s=>[1/s.vapour,s.temp]), ...dome.slice().reverse().map(s=>[1/s.liquid,s.temp])];

function phaseMap({ temp,volume,sat }) {
  const { grid,x,y,dot,curve } = axes({ x:[.2,2], y:[.8,1.15],
    xticks:[.2,.5,1,1.5,2], yticks:[.8,.9,1,1.1,1.15],
    xlabel:"Density  ρ / ρc", ylabel:"Temperature  T / Tc",
    title:"Coexistence curve", value:"ρ / ρc = "+fixed(1/volume) });
  const zone = (t,text) => Math.abs(t-temp)<.04 ? "" : label(x(1),y(t),text,soft,18);
  return grid + stroke("M"+boundary.map(([d,t])=>x(d)+" "+y(t)).join("L")+"Z","none",0,cold,'fill-opacity=".12"')
    + curve(boundary,cold) + zone(1.09,"One phase")
    + zone(.88,"Two phases")
    + (temp < 1 ? curve([[1/sat.vapour,temp],[1/sat.liquid,temp]],soft,2,'stroke-dasharray="6 4"') : "")
    + dot(1,1,ink,6) + dot(1/volume,temp,hot,6);
}

function info({ temp, volume, fraction, p, sat, state },key) {
  const mixed = fraction > 0 && fraction < 1;
  const note = mixed
    ? "Both phases have the same temperature and pressure. The ruler shows volume, while the bar counts moles. A small amount of vapour can fill most of the cell."
    : temp < 1 ? "Between the two saturation volumes the pressure stays constant as the liquid evaporates. The two shaded areas on the isotherm are equal."
    : temp === 1 ? "At the critical point the two phases have equal density. The isotherm has a horizontal inflection there."
    : "Above the critical temperature, compression increases the density continuously. There is no liquid–vapour interface.";
  return {
    variables: [["T","Temperature",temp.toFixed(2)+" Tc"],["v","Molar vol.",volume.toFixed(2)+" vc"],
      ["p","Pressure",fixed(p)+" pc"],["x","Vapour",fraction===null?"—":pct(fraction)]],
    caption: fraction === null ? "One phase · fixed amount" : "Mole fractions · fixed amount",
    substitution: mixed
      ? `x = (${volume.toFixed(2)} − ${fixed(sat.liquid)}) / ${fixed(sat.vapour-sat.liquid)}`
      : `ρ / ρc = 1 / ${volume.toFixed(2)} ≈ ${fixed(1/volume)}`,
    rows: [["State",state],["Density",fixed(1/volume)+" ρc"],["Saturation pressure",sat ? fixed(sat.p)+" pc":"—"],
      ["Liquid volume at saturation",sat ? fixed(sat.liquid)+" vc":"—"],
      ["Vapour volume at saturation",sat ? fixed(sat.vapour)+" vc":"—"]],
    legend: key==="map" ? [["Coexistence",cold],["Critical",ink],["State",hot]]
      : temp < 1 ? [["Raw loop",soft],["Plateau",cold],["State",hot]]
      : [["Isotherm",ink],...(temp===1 ? [["Critical",cold]]:[]),["State",hot]],
    note,
    description: `Van der Waals cell. ${state}. Reduced temperature ${temp}, volume ${volume}, equilibrium pressure ${fixed(p)}.`
      + (fraction === null ? "" : ` The vapour mole fraction is ${pct(fraction)}.`),
  };
}

const phases = define({
  name:"phases", title:"Liquid and vapour", tab:"Phases", stats:true, static:true,
  line:"Drag the piston to compress a van der Waals fluid at fixed temperature. Where does the liquid first appear?",
  params:{
    temp:range("Temperature", [.8,1.15,.01], .85, {unit:"Tc", text:t=>t.toFixed(2)}),
    volume:range("Molar volume", [vMin,vMax,.01], 1.5, {unit:"vc", text:v=>v.toFixed(2)}),
  },
  inspect(surface,plot,x,y,{volume}) {
    if (surface==="stage") {
      if (y<43 || y>234) return null;
      const dx = x-(21+volume*92);
      const grip = y<202 && dx>=-8 && (dx<=20 || (dx<=56 && Math.abs(y-126)<=36));
      return {key:"volume",at:u=>grip ? volume+(u-x)/92 : (u-21)/92};
    }
    if (y<38 || y>264) return null;
    return {key:"volume",at:u=>plot==="map" ? 1/(.2+1.8*Math.max(0,u-79)/410) : vMin+(vMax-vMin)*(u-79)/410};
  },
  clock:{end:1,step:1,pace:()=>0,unit:""},
  simulate({temp,volume}) {
    const s = equilibriumFluid(temp,volume);
    return {t:0,advance(by){this.t+=by;},frame:()=>s};
  },
  plots:["isotherm","map"], plotLabels:["Isotherm","Phase map"], stageLabel:"Cell",
  pictures:{stage,chart:(s,key)=>key==="map"?phaseMap(s):isotherm(s)}, info,
  resultTitle:"Phase equilibrium",
  presets:[["Two phases",{temp:.85,volume:1.5}],["Critical",{temp:1,volume:1}],["Above Tc",{temp:1.1,volume:1}]],
  tryIt:"Start with two phases. Expand the cell until the liquid disappears. Repeat above the critical temperature and compare the pressure curves.",
  tex:String.raw`p_r=\frac{8T_r}{3v_r-1}-\frac{3}{v_r^2},\qquad \int_{v_l}^{v_g}\!(p-p_{\rm sat})\,dv=0`,
  formula:"Reduced pressure equals 8 times reduced temperature divided by (3 times reduced volume minus 1), minus 3 divided by reduced volume squared. The equal-area integral of pressure minus saturation pressure vanishes.",
  guide:`<h2>A one-component fluid</h2>
    <p>Set the bath temperature and total volume for a fixed amount of fluid. Each setting shows an equilibrium state. The van der Waals equation is a mean-field model with attraction a and excluded molar volume b. Subscript r divides a quantity by its critical value. These are Tc = 8a/(27Rb), pc = a/(27b²) and vc = 3b.</p>
    <h2>Maxwell’s equal areas</h2>
    <p>Below Tc the dashed loop includes mechanically unstable states. A horizontal line replaces it between the coexisting liquid and vapour volumes. The positive and negative areas cancel, giving equal chemical potentials. An upward arrow marks pressure above the plot window.</p>
    <p>Both phases share a temperature. Blue and orange identify liquid and vapour in the cell. The vapour mole fraction x follows the lever rule v = (1 − x)vₗ + xvᵍ. The piston marks total volume in units of the critical volume for the sample. The 96 dots represent equal portions of matter rounded to the nearest whole dot.</p>
    <h2>Phase map</h2>
    <p>Inside the dome the dashed line connects the two equilibrium densities. Density is the reciprocal of molar volume in reduced units. The dome closes at the critical point. Surface tension, gravity, freezing and nucleation delays are neglected.</p>
    <p>See D. V. Schroeder, An Introduction to Thermal Physics, §5.3, and D. C. Johnston, Advances in Thermodynamics of the van der Waals Fluid (2014).</p>`,
});

return {phases};
})();
// js/feedback.js
const module39 = (() => {
// Two levels (0, Δ), thermal start, x = Δ/(k_B T). A symmetric bit
// error affects the report only. Its copy repeats even a wrong report.
// Work is positive out, in k_B T, and information uses natural logarithms.
const term = p => p===0 ? 0 : -p*Math.log(p);
const entropy = p => term(p)+term(1-p);
const divergence = (a,b) => a===0 ? 0 : a*Math.log(a/b);

function feedback({x=1,error=0,act="copy"}={}) {
  if (!(Number.isFinite(x) && x>0 && x<=30 && Number.isFinite(error)
        && error>=0 && error<=.5 && ["read","copy","never"].includes(act)))
    throw new RangeError("Expected 0 < Δ/kT ≤ 30, a bit error in [0, ½] and a feedback time");
  const p = 1/(1+Math.exp(x));
  const report = p*(1-error)+(1-p)*error;
  // An excited report warrants a swap only if its posterior favours
  // excitation. A ground report never warrants one for x > 0.
  const swap = act!=="never" && p>error;
  const final = swap ? error : p;
  const work = x*(p-final);
  const information = Math.max(0,entropy(report)-entropy(error));
  const posterior = [p*error/(1-report),p*(1-error)/report];
  const residual = posterior.reduce((sum,r,i)=>{
    const q = swap && i===1 ? 1-r : r;
    return sum+(i ? report : 1-report)*(divergence(q,p)+divergence(1-q,1-p));
  },0);
  return {x,error,act,p,report,posterior,swap,final,work,information,residual,
    rounds:[{gain:information,work:act==="read" ? work : 0},
      {gain:0,work:act==="copy" ? work : 0}]};
}

return {feedback};
})();
// js/demon.js
const module40 = (() => {
// The demon's page: atoms with levels 0 and Δ, prepared one after another at x = Δ/(k_B T).
// A sensor reports each one, wrong with probability `error`. A swap of the levels takes Δ out
// of an excited atom and puts Δ into one in its ground state. Work is positive out, in k_B T.
const { feedback } = module39;

const pageLength = 20;
const term = p => p===0 ? 0 : -p*Math.log(p);

/** The mean cost of wiping a page, in k_B T: at least the entropy of its reports, by Landauer's bound. */
function wipingCost({x,error},atoms=pageLength) {
  const {report} = feedback({x,error,act:"read"});
  return atoms*(term(report)+term(1-report));
}

/**
 * One page after another. With `hidden`, each page has an error of its own between 0 and ½, told only once the page is wiped.
 * `act("swap")` and `act("keep")` answer the atom that waits, `act("wipe")` pays for a full page, and `act("new")` starts another.
 */
function demon({x=1,error=.1,hidden=false}={},random=Math.random) {
  feedback({x,error,act:"read"}); // refuses settings that it can't use
  let page, pages = 0;
  const draw = () => {
    const excited = random()<page.law.p, wrong = random()<page.error;
    return {excited,report:excited!==wrong};
  };
  function turn() {
    const e = hidden ? random()/2 : error;
    page = {error:e,law:feedback({x,error:e,act:"read"}),atoms:[],purse:0,rule:0,paid:null};
    page.next = draw();
  }
  turn();
  return {
    act(move) {
      const {atoms,law} = page;
      if ((move==="swap" || move==="keep") && page.next) {
        const {excited,report} = page.next, worth = excited ? x : -x;
        const gain = move==="swap" ? worth : 0;
        page.purse += gain;
        // What the best rule for this error would have made of the same atom.
        if (law.swap && report) page.rule += worth;
        atoms.push({excited,report,swapped:move==="swap",gain,purse:page.purse,rule:page.rule});
        page.next = atoms.length<pageLength ? draw() : null;
      } else if (move==="wipe" && !page.next && page.paid===null) page.paid = wipingCost({x,error:page.error});
      else if (move==="new" && page.paid!==null) { pages++; turn(); }
      else return false;
      return true;
    },
    state() {
      const {law,atoms,purse,rule,paid,next} = page;
      const phase = next ? "play" : paid===null ? "full" : "wiped";
      return {x,hidden,phase,pages,atoms:atoms.slice(),purse,rule,paid,report:next?.report ?? null,
        // A hidden error stays out of the state until the page is wiped.
        error:hidden && phase!=="wiped" ? null : page.error,law:hidden && phase!=="wiped" ? null : law};
    },
  };
}

return {pageLength, wipingCost, demon};
})();
// labs/feedback.js
const module41 = (() => {
const { define, choice, range } = module6;
const { ink, soft, hot, cold, stroke, label, samples } = module8;
const { axes } = module9;
const { feedback } = module39;
const { demon, pageLength, wipingCost } = module40;

const minus = s=>s.replace("-","−");
const fmt = (v,n=2)=>minus((Math.abs(v)<.5*10**-n ? 0 : v).toFixed(n));
const signed = v=>(v>0 ? "+" : "")+fmt(v);
const percent = v=>(100*v).toFixed(0)+"%";
const choices = {
  play:[["swap","Swap the levels"],["keep","Leave it"]],
  full:[["wipe","Wipe the page"]],
  wiped:[["new","Next page"]],
};

// Two levels a distance apart that grows with the gap, and a dot on one of them.
function atom(x,{gap,at=null,ghost=false}) {
  const high = 178-Math.min(62,26+10*gap), low = 178;
  return stroke("M"+(x-46)+" "+low+"h92M"+(x-46)+" "+high+"h92",ink,3)
    + (ghost ? [low,high].map(y=>'<circle cx="'+x+'" cy="'+(y-11)+'" r="9" fill="none" stroke="var(--soft)" stroke-width="2" stroke-dasharray="3 4"/>').join("")
      : '<circle cx="'+x+'" cy="'+((at ? high : low)-11)+'" r="9.5" fill="'+(at ? hot : cold)+'"/>');
}
// The demon looks at what its sensor says, and smiles on a good page.
function face(x,y,mood) {
  const smile = 5*mood;
  return '<g transform="translate('+x+' '+y+')">'
    + stroke("M-17 -13Q-27 -22 -21 -34Q-17 -24 -7 -21M17 -13Q27 -22 21 -34Q17 -24 7 -21",hot,2,hot)
    + '<circle r="21" fill="'+hot+'"/>'
    + stroke("M-12 -9L-3 -5M12 -9L3 -5","var(--paper)",2.6,"none",'stroke-linecap="round"')
    + '<circle cx="-7" cy="-1" r="2.9" fill="var(--paper)"/><circle cx="7" cy="-1" r="2.9" fill="var(--paper)"/>'
    + stroke("M-8 "+(9-smile/2)+"Q0 "+(9+smile)+" 8 "+(9-smile/2),"var(--paper)",2.4,"none",'stroke-linecap="round"')+"</g>";
}
// One cell for each report on the page, marked by what the atom paid.
function notebook({atoms,phase}) {
  const wide = 24;
  return Array.from({length:pageLength},(_,i)=>{
    const a = atoms[i], x = 15+wide*i;
    const colour = !a || !a.swapped ? "var(--edge)" : a.gain>0 ? hot : cold;
    return '<rect x="'+x+'" y="252" width="21" height="27" rx="3" fill="'+(a?.swapped ? colour : "var(--well)")+'" fill-opacity="'+(a?.swapped ? .3 : 1)+'" stroke="'+colour+'" stroke-width="1.5"/>'
      + (a && phase!=="wiped" ? label(x+10.5,271,a.report ? "1" : "0",ink,16) : "");
  }).join("");
}

function stage(s) {
  const {atoms,phase,report,x,purse,paid} = s, last = atoms.at(-1);
  const net = purse-(paid ?? 0), mood = phase==="wiped" ? -1 : last?.swapped ? Math.sign(last.gain) : .4;
  let svg;
  if (phase==="play") {
    svg = label(15,25,"Atom "+(atoms.length+1)+" of "+pageLength,ink,20,"start")
      + atom(75,{gap:x,ghost:true})
      + face(168,163,mood)
      + '<rect x="142" y="52" width="106" height="60" rx="9" fill="var(--well)" stroke="var(--edge)" stroke-width="1.5"/>'
      + stroke("M160 111l5 12l9 -12","var(--edge)",1.5,"var(--well)")
      + label(195,76,"Sensor says",soft,15)+label(195,101,report ? "1 · excited" : "0 · ground",report ? hot : cold,18);
  } else if (phase==="full") {
    svg = label(15,25,"The page is full",ink,20,"start")+face(56,118,.4)
      + label(98,104,"Wipe it before",soft,17,"start")+label(98,126,"you go on.",soft,17,"start")
      + label(15,184,"What will that cost?",ink,18,"start");
  } else {
    svg = label(15,25,"The bill",ink,20,"start")+face(222,64,net>0 ? 1 : -1)
      + [["Earned",signed(purse),purse<0 ? cold : hot],["Wiping",signed(-paid),cold],["Left",signed(net),net<0 ? cold : hot]].map(([name,value,colour],i)=>
        label(15,77+42*i,name,soft,18,"start")+label(178,77+42*i,value+" kT",colour,20,"end")).join("")
      + stroke("M15 131H178","var(--edge)",1.5);
  }
  if (last && phase!=="wiped") svg += '<g class="reveal">'+label(385,25,"Atom "+atoms.length+" was "+(last.excited ? "excited" : "in its ground state"),ink,17)
    + atom(318,{gap:x,at:last.excited})
    + (last.swapped ? stroke("M372 132h36l-8 -7m8 7l-8 7",soft,2)+atom(462,{gap:x,at:!last.excited}) : "")
    + label(385,214,last.swapped ? signed(last.gain)+" kT" : "Left alone",last.swapped ? last.gain>0 ? hot : cold : soft,last.swapped ? 24 : 18)+"</g>";
  else if (phase==="play") svg += label(385,104,"An excited atom pays you",soft,17)+label(385,127,fmt(x,1)+" kT if you swap it.",soft,17)
    + label(385,163,"Any other costs you",soft,17)+label(385,186,"the same.",soft,17);
  else if (phase==="wiped") svg += label(385,92,"The sensor was wrong",soft,17)+label(385,115,percent(s.error)+" of the time.",ink,18)
    + label(385,163,"The best rule for that",soft,17)+label(385,186,"earned "+signed(s.rule)+" kT.",ink,18);
  return svg+stroke("M15 232H495","var(--edge)",1.5)+notebook(s)
    + label(15,304,phase==="wiped" ? "Wiped" : "Notebook",soft,17,"start")
    + label(495,304,"Purse "+signed(net)+" kT",net<0 ? cold : hot,20,"end");
}

function chart(s,plot) {
  if (plot==="purse") {
    const {atoms,purse,paid,law} = s;
    // The error stays off the plot as long as it is hidden.
    const budget = law ? pageLength*law.information : 0;
    const values = [0,budget,purse-(paid ?? 0),...atoms.flatMap(a=>[a.purse,paid===null ? 0 : a.rule])];
    const low = Math.min(-2,Math.floor(Math.min(...values)/2)*2), high = Math.max(4,Math.ceil(Math.max(...values)/2)*2);
    const {grid,curve,dot,x,y} = axes({x:[0,pageLength+2],y:[low,high],xticks:[0,5,10,15,20],yticks:[low,0,high/2,high],
      xlabel:"Atoms on this page",ylabel:"Work / kT",title:"Your purse",value:signed(purse-(paid ?? 0))+" kT"});
    const steps = key=>atoms.flatMap((a,i)=>[[i+1,i ? atoms[i-1][key] : 0],[i+1,a[key]]]);
    return grid+stroke("M"+x(0)+" "+y(0)+"H489",soft,1.4)
      + (law ? curve([[0,0],[pageLength,budget]],cold,2.5,'stroke-dasharray="7 4"') : "")
      + (paid===null ? "" : curve([[0,0],...steps("rule")],soft,2))
      + curve([[0,0],...steps("purse")],hot,3)
      + (paid===null ? "" : curve([[pageLength,purse],[pageLength+1,purse],[pageLength+1,purse-paid],[pageLength+2,purse-paid]],cold,3))
      + dot(paid===null ? atoms.length : pageLength+2,purse-(paid ?? 0),hot,6);
  }
  const top = Math.max(1,Math.ceil(5*wipingCost({x:s.x,error:.5},1))/5);
  const {grid,curve,dot} = axes({x:[0,.5],y:[0,top],xticks:[0,.1,.2,.3,.4,.5],
    xlabel:"Chance of a wrong report",ylabel:"kT for each atom",title:"On average",value:"Gap "+s.x.toFixed(1)+" kT"});
  const points = samples(100,t=>feedback({x:s.x,error:t/2,act:"read"}));
  const cost = e=>wipingCost({x:s.x,error:e},1);
  return grid+curve(points.map(r=>[r.error,cost(r.error)]),soft,2.5)
    + curve(points.map(r=>[r.error,r.information]),cold,3,'stroke-dasharray="7 4"')
    + curve(points.map(r=>[r.error,r.work]),hot)
    + (s.law ? dot(s.error,cost(s.error),soft,5)+dot(s.error,s.law.information,cold,6)+dot(s.error,s.law.work,hot,5) : "");
}

function advice({phase,atoms,purse,paid,law}) {
  if (phase==="full") return "Your notebook holds one bit for each atom, and the demon needs a clean page. Landauer’s bound sets the least that wiping can cost: the entropy of the reports, times kT.";
  if (phase==="wiped") return purse>paid ? "You came out ahead, by luck. On average the wiping costs more than anyone can earn, so the second law is safe."
    : "Wiping cost more than you earned. On average it always does, even with a perfect sensor, and that is how the second law survives a demon.";
  if (!atoms.length) return "Guess from the report whether the atom is excited. The hotter it was prepared, the more often it is.";
  return law===null ? "How far do you trust this sensor? Every atom that you see is a clue." :
    law.swap ? "The odds favour a swap whenever the sensor says 1." : "This sensor is so poor that even a 1 is more likely wrong than right.";
}

const feedbackLab = define({
  name:"feedback",tab:"Feedback",title:"Information and work",stats:true,static:true,
  line:"Play Maxwell’s demon. Bet on what each atom is doing, earn work, then pay to wipe your notebook.",
  tex:String.raw`\frac{W_{\rm out}}{k_{\rm B}T}=x(p-p_{\rm f})\leq I(X;Y)`,
  formula:"Work out / kT = x (p − final excitation) ≤ information from the readout",
  params:{
    x:range("Energy gap Δ / kT",[.1,3,.1],1),
    sensor:choice("The sensor’s error",[["known","Known"],["hidden","Hidden"]],"known"),
    error:range("Wrong reports",[0,.5,.01],.1,{text:percent,off:({sensor})=>sensor==="hidden"}),
  },
  presets:[["Perfect",{sensor:"known",error:0}],["Smudged",{sensor:"known",error:.2}],["Guess",{sensor:"hidden"}]],
  moves:({phase})=>choices[phase],
  plots:["purse","error"],plotLabels:["Purse","Error"],stageLabel:"Demon",
  clock:{end:1,step:1,pace:()=>0,unit:""},
  simulate({x,error,sensor},{random}) {
    const game = demon({x,error,hidden:sensor==="hidden"},random);
    return {t:0,advance(by){this.t+=by;},seek(t){this.t=t;},
      frame:()=>{ const s = game.state(); return {...s,act:game.act}; }};
  },
  pictures:{stage,chart},
  info(s,plot) {
    const {atoms,purse,paid,law,x,error,phase} = s, right = atoms.filter(a=>a.swapped ? a.excited : !a.excited).length;
    return {
      variables:[["x","Gap / kT",x.toFixed(1)],["p","Excited",percent(feedback({x}).p)],["e","Sensor error",error===null ? "?" : percent(error)],["W","Purse / kT",fmt(purse-(paid ?? 0))]],
      substitution:law ? "On average W / kT ≤ "+fmt(law.information,3)+" for each atom" : "On average W / kT ≤ I, whatever the sensor",
      rows:[["Right so far",right+" / "+atoms.length],["Your purse",signed(purse)+" kT"],
        ["Best on average",law ? signed(law.work*atoms.length)+" kT" : "Hidden"],["Wiping",paid===null ? phase==="full" ? "Due now" : "After "+pageLength+" atoms" : signed(-paid)+" kT"]],
      caption:"Each cell of the notebook keeps one report",
      legend:plot==="error" ? [["Work with the best rule",hot],["Information",cold],["Wiping",soft]]
        : [["Your purse",hot],["Limit set by information, on average",cold],...(paid===null ? [] : [["Best rule, same atoms",soft]])],
      note:advice(s),
      description:phase==="play" ? "Atom "+(atoms.length+1)+" of "+pageLength+". The sensor says "+(s.report ? "1, excited" : "0, ground state")+". "+(atoms.length ? "The last atom was "+(atoms.at(-1).excited ? "excited" : "in its ground state")+" and changed the purse by "+signed(atoms.at(-1).gain)+" kT. " : "")+"The purse holds "+signed(purse)+" kT."
        : phase==="full" ? "The page is full. The purse holds "+signed(purse)+" kT." : "Wiping cost "+fmt(paid)+" kT, which leaves "+signed(purse-paid)+" kT.",
    };
  },
  resultTitle:"This page",
  tryIt:"Play a page with a perfect sensor. Then press Guess: the error is hidden, and you have to find out from your wins and losses how far to trust it.",
  guide:`<h2>The demon’s trade</h2><p>Each atom has two levels, a gap Δ apart, and comes from a bath at temperature T. It is excited with probability p = 1/(1 + exp x), where x = Δ/(kT). Swapping the levels of an excited atom takes Δ out as work. Swapping one in its ground state puts Δ in. The sensor leaves the atom alone and is wrong equally often either way.</p>
    <h2>When to swap</h2><p>On a report of 1 the chance that the atom is excited is above a half only if the error is less than p. On a report of 0 it never is. So the best rule is to swap on every 1 from a good sensor, and never with a poor one. It earns Δ(p − e) for each atom on average.</p>
    <h2>The limit</h2><p>No rule earns more than kT times the information in the reports, measured in nats. This holds on average. A lucky page can beat it, which is why the dashed line isn’t a wall.</p>
    <h2>The bill</h2><p>The demon works in a cycle only if its notebook is clean again at the end. By Landauer’s principle, wiping it gives off at least kT times the entropy of the reports as heat, and that takes as much work. The lab charges exactly this least amount for a page of 20. The entropy of the reports is never less than the information in them, since a noisy report also carries its own noise. The demon therefore never gains on average.</p>`,
});

return {feedbackLab};
})();
// js/bosons.js
const module42 = (() => {
// N indistinguishable, non-interacting bosons in five non-degenerate
// orbitals of energies 0, Δ, 2Δ, 3Δ, 4Δ. Each occupation vector counts
// once. The energy shell q is in units of Δ and theta = k_B T/Δ.
function distribution(counts) {
  const total = counts.reduce((sum,c)=>sum+c,0);
  const prob = counts.map(c=>c/total);
  const mean = prob.reduce((sum,p,n)=>sum+n*p,0);
  const variance = prob.reduce((sum,p,n)=>sum+p*(n-mean)**2,0);
  return {prob,mean,variance};
}

function bosons({N=6,theta=2,q=4}={}) {
  if (!(Number.isInteger(N) && N>=1 && N<=20 && Number.isFinite(theta) && theta>0
        && Number.isInteger(q) && q>=0 && q<=4*N))
    throw new RangeError("Expected 1–20 bosons, positive reduced temperature and integer shell in [0, 4N]");
  const counts = Array.from({length:4*N+1},()=>Array(N+1).fill(0));
  const examples = [];
  function place(remaining,energy,ns) {
    const level = ns.length;
    if (level===4) {
      const shell = energy+4*remaining;
      counts[shell][ns[0]]++;
      if (shell===q) examples.push([...ns,remaining]);
      return;
    }
    for (let n=0;n<=remaining;n++) place(remaining-n,energy+level*n,[...ns,n]);
  }
  place(N,0,[]);
  const thermal = Array(N+1).fill(0);
  const weights = counts.map((row,k)=>{
    const w = Math.exp(-k/theta);
    row.forEach((c,n)=>{ thermal[n]+=c*w; });
    return w*row.reduce((sum,c)=>sum+c,0);
  });
  // Count directly on each shell, even if its Gibbs weight underflows.
  const fixed = distribution(counts[q]), canonical = distribution(thermal);
  const energy = distribution(weights);
  let within = 0, between = 0;
  counts.forEach((row,k)=>{
    const group = distribution(row);
    within += energy.prob[k]*group.variance;
    between += energy.prob[k]*(group.mean-canonical.mean)**2;
  });
  return {N,theta,q,examples,fixed,canonical,energy,within,between};
}

return {bosons};
})();
// js/crowd.js
const module43 = (() => {
// N particles on five floors with energies jΔ, theta = k_B T/Δ, hopping at random in contact with a bath.
// Particles that can be told apart hop from floor i to floor j at a rate proportional to a(i→j) = min(1, exp((i−j)/theta)).
// For identical bosons the rate also carries the factor 1 + n_j, the number already there plus one. Both chains
// obey detailed balance: the first settles to independent Boltzmann factors, the second gives every
// occupation vector the weight exp(−E/k_B T). A sealed crowd of bosons trades single quanta at a fixed energy instead.
const { bosons } = module42;

const floors = 5;
const tick = 10; // steps of the clock in a second
const tries = .12; // the chance that a particle tries to hop in one step
const memory = 60*tick;

/** The chance of n on the ground floor for particles that can be told apart. */
function strangers(N,theta) {
  const weight = Array.from({length:floors},(_,j)=>Math.exp(-j/theta));
  const p = 1/weight.reduce((a,b)=>a+b,0);
  let ways = 1;
  const prob = Array.from({length:N+1},(_,n)=>{
    if (n) ways *= (N-n+1)/n;
    return ways*p**n*(1-p)**(N-n);
  });
  return {prob,mean:N*p,variance:N*p*(1-p)};
}

const occupations = at => at.reduce((ns,j)=>(ns[j]++,ns),Array(floors).fill(0));

function crowd({N=12,theta=1,q=4,other="strangers"}={},{random}) {
  let law = bosons({N,theta,q}); // refuses settings that it can't use
  const sealed = other==="sealed";
  const top = () => Array(N).fill(floors-1);
  // The sealed crowd starts from the arrangement of its energy with the fewest on the ground floor.
  const shell = () => law.examples[0].flatMap((n,j)=>Array(n).fill(j));
  let a = top(), b = sealed ? shell() : top(), wasA = a, wasB = b;
  let step = 0, countA = Array(N+1).fill(0), countB = Array(N+1).fill(0);
  const ground = at => at.reduce((n,j)=>n+(j===0),0);
  let history = [];
  const mark = () => {
    history.push({a:ground(a),b:ground(b)});
    if (history.length>memory+1) history.shift();
  };
  mark();
  const downhill = (i,j) => j<=i ? 1 : Math.exp((i-j)/theta);
  const elsewhere = i => (i+1+Math.floor(random()*(floors-1)))%floors;

  function hop() {
    wasA = a.slice();
    wasB = b.slice();
    // N + 1 tries for each particle, each taken with (1 + n_j)/(N + 1), add up to the factor 1 + n_j.
    const ns = occupations(a);
    for (let k=0;k<N*(N+1);k++) {
      if (random()>=tries) continue;
      const who = Math.floor(random()*N), i = a[who], j = elsewhere(i);
      if (random()*(N+1)<(1+ns[j])*downhill(i,j)) { a[who] = j; ns[i]--; ns[j]++; }
    }
    if (sealed) {
      // One particle goes up a floor and another comes down one. The pairs of floors are drawn
      // evenly, whatever stands on them, so every arrangement of the energy is as likely as any other.
      for (let k=0;k<2*N;k++) {
        const up = Math.floor(random()*(floors-1)), down = 1+Math.floor(random()*(floors-1));
        const first = b.indexOf(up), second = b.findIndex((j,w)=>j===down && w!==first);
        if (first<0 || second<0) continue;
        b[first]++;
        b[second]--;
      }
    } else for (let k=0;k<N;k++) {
      if (random()>=tries) continue;
      const who = Math.floor(random()*N), i = b[who], j = elsewhere(i);
      if (random()<downhill(i,j)) b[who] = j;
    }
    step++;
    // Leave out the first three seconds, while the crowds come down.
    if (step>3*tick) { countA[ground(a)]++; countB[ground(b)]++; }
    mark();
  }
  const index = t => Math.floor(t*tick+1e-8);
  return {
    t:0,
    // The bath may change while the crowd stays where it is. The counts then start again.
    set(next,keys) {
      if (keys.some(k=>k!=="theta")) return false;
      theta = next.theta;
      law = bosons({N,theta,q});
      this.t = step = 0;
      countA = Array(N+1).fill(0);
      countB = Array(N+1).fill(0);
      history = [];
      mark();
      return true;
    },
    advance(by) {
      if (!(by>0)) return;
      this.t += by;
      while (step<index(this.t)) hop();
    },
    save() { return {t:this.t,theta,a:a.join(""),b:b.join(""),pa:wasA.join(""),pb:wasB.join(""),ca:countA.slice(),cb:countB.slice()}; },
    load(data) {
      const people = s => typeof s==="string" && s.length===N && /^[0-4]*$/.test(s) ? [...s].map(Number) : null;
      const tally = c => Array.isArray(c) && c.length===N+1 && c.every(n=>Number.isSafeInteger(n) && n>=0);
      const [na,nb,pa,pb] = [data?.a,data?.b,data?.pa,data?.pb].map(people);
      if (!(na && nb && pa && pb && Number.isFinite(data.t) && data.t>=0 && data.theta===theta && tally(data.ca) && tally(data.cb))) return false;
      if (sealed && nb.reduce((sum,j)=>sum+j,0)!==q) return false;
      [a,b,wasA,wasB] = [na,nb,pa,pb];
      countA = data.ca.slice();
      countB = data.cb.slice();
      this.t = data.t;
      step = index(this.t);
      history = [];
      mark();
      return true;
    },
    frame() {
      const part = Math.min(1,Math.max(0,this.t*tick-step));
      return {N,theta,q,other,law,strangers:strangers(N,theta),a:a.slice(),b:b.slice(),wasA,wasB,part,
        homeA:ground(a),homeB:ground(b),counted:Math.max(0,step-3*tick),countA:countA.slice(),countB:countB.slice(),
        time:step/tick,history:history.slice()};
    },
  };
}

return {floors, strangers, crowd};
})();
// labs/bosons.js
const module44 = (() => {
const { define, range, choice } = module6;
const { ink, soft, hot, cold, stroke, label, round } = module8;
const { axes, timeAxis } = module9;
const { crowd, floors } = module43;

const percent = p=>p>=.0995 ? (100*p).toFixed(0)+"%" : p>=.00095 ? (100*p).toFixed(1)+"%" : p>=5e-5 ? (100*p).toFixed(2)+"%" : "under 0.01%";
const ground = 262, storey = 45;
const other = s=>s.other==="sealed" ? "Sealed" : "Strangers";

// Where everybody stands: in a row on each floor, in the order of their numbers.
function places(at,middle) {
  const rows = Array.from({length:floors},()=>[]);
  at.forEach((j,who)=>rows[j].push(who));
  const out = [];
  rows.forEach((row,j)=>row.forEach((who,k)=>{
    out[who] = {x:middle+Math.min(19,212/row.length)*(k-(row.length-1)/2),y:ground-storey*j-10,j};
  }));
  return out;
}
function building(s,at,was,middle,named) {
  const {part,N} = s, now = places(at,middle), before = places(was,middle);
  const ease = part*part*(3-2*part);
  const lines = Array.from({length:floors},(_,j)=>stroke("M"+(middle-112)+" "+(ground-storey*j)+"h224",j ? "var(--edge)" : ink,j ? 1.6 : 3)).join("");
  return lines+now.map((to,who)=>{
    const from = before[who], hop = to.j===from.j ? 0 : 14*Math.sin(Math.PI*part);
    const x = round(from.x+(to.x-from.x)*ease), y = round(from.y+(to.y-from.y)*ease-hop);
    const size = N>14 ? 7 : 8.2;
    // A stranger has a name. A boson has none, and every one looks the same.
    return named ? '<rect x="'+round(x-size)+'" y="'+round(y-size)+'" width="'+2*size+'" height="'+2*size+'" rx="'+(who%3 ? who%3===1 ? 1 : 4 : size)+'" fill="'+hot+'" fill-opacity="'+(.62+.38*((who*5)%7)/6)+'"/>'
      + label(x,round(y+4.6),String.fromCharCode(65+who),"var(--paper)",13)
      : '<g transform="translate('+x+" "+y+')"><circle r="'+size+'" fill="'+cold+'"/><circle cx="-2.9" cy="-1.4" r="1.6" fill="var(--paper)"/><circle cx="2.9" cy="-1.4" r="1.6" fill="var(--paper)"/>'
        +(to.j ? "" : stroke("M-3 2.6Q0 5.6 3 2.6","var(--paper)",1.3))+"</g>";
  }).join("");
}

function stage(s) {
  const sealed = s.other==="sealed";
  return label(126,24,"Bosons",cold,20)+label(384,24,sealed ? "Bosons, sealed at "+s.q+"Δ" : "Strangers",sealed ? ink : hot,20)
    + Array.from({length:floors},(_,j)=>label(255,ground-storey*j-6,j ? (j>1 ? j : "")+"Δ" : "0",soft,16)).join("")
    + building(s,s.a,s.wasA,126,false)+building(s,s.b,s.wasB,384,!sealed)
    + label(126,297,s.homeA===s.N ? "All "+s.N+" home" : s.homeA+" of "+s.N+" home",s.homeA===s.N ? cold : ink,20)
    + label(384,297,s.homeB===s.N ? "All "+s.N+" home" : s.homeB+" of "+s.N+" home",s.homeB===s.N ? hot : ink,20);
}

function chart(s,plot) {
  const {N,q,law,history,time} = s, sealed = s.other==="sealed", theirs = sealed ? law.fixed.prob : s.strangers.prob;
  if (plot==="home") {
    const end = 60, bounds = s.window ?? [Math.max(0,time-end),Math.max(end,time)], start = time-(history.length-1)/10;
    const {grid,curve,dot} = axes({...timeAxis(bounds,"Time (s)"),y:[0,N],yticks:[0,N/2,N],ylabel:"On the ground floor",title:"Who is home",value:"kT = "+s.theta.toFixed(1)+" Δ"});
    const seen = history.map((h,i)=>[start+i/10,h]).filter(([t])=>t>=bounds[0]-1e-9);
    // Steps, since a count jumps.
    const line = key=>seen.flatMap(([t,h],i)=>i && seen[i-1][1][key]!==h[key] ? [[t,seen[i-1][1][key]],[t,h[key]]] : i && i<seen.length-1 ? [] : [[t,h[key]]]);
    return grid+curve(line("b"),hot,2)+curve(line("a"),cold,2.6)+dot(time,s.homeB,hot)+dot(time,s.homeA,cold);
  }
  const shells = plot==="energy", end = shells ? 4*N : N, step = shells ? N : Math.ceil(N/8);
  const highest = Math.max(...(shells ? law.energy.prob : [...law.canonical.prob,...theirs]));
  const top = [.1,.2,.4,.6,.8,1].find(v=>v>=highest*1.08) ?? 1;
  const {x,y,grid} = axes({x:[-.5,end+.5],y:[0,top],
    xticks:Array.from({length:Math.floor(end/step)+1},(_,i)=>i*step),
    xlabel:shells ? "Total energy E / Δ" : "Number on the ground floor",
    ylabel:"Chance",title:shells ? "Energy of the open crowd" : "How often",value:"kT = "+s.theta.toFixed(1)+" Δ"});
  const width = 410/(end+1)*.38;
  const bar = (centre,w,p,c)=>stroke("M"+(centre-w/2)+" 258V"+y(p)+"h"+w+"V258",c,1,c,'fill-opacity=".55"');
  if (shells) return grid+law.energy.prob.map((p,i)=>bar(x(i),width*1.8,p,cold)).join("")
    + (sealed ? stroke("M"+x(q)+" 40V258",hot,3,'none','stroke-dasharray="6 4"') : "");
  const seen = (count,i,shift,colour)=>s.counted ? '<circle cx="'+round(x(i)+shift)+'" cy="'+y(Math.min(top,count[i]/s.counted))+'" r="4.2" fill="'+colour+'" stroke="var(--paper)" stroke-width="1.5"/>' : "";
  return grid+law.canonical.prob.map((p,i)=>bar(x(i)-width*.55,width,p,cold)+bar(x(i)+width*.55,width,theirs[i],hot)
    +seen(s.countA,i,-width*.55,cold)+seen(s.countB,i,width*.55,hot)).join("");
}

const bosonsLab = define({
  name:"bosons",tab:"Bosons",title:"Bose fluctuations",stats:true,
  line:"Shake two buildings and see who gets home first: bosons, who follow the crowd, or strangers, who don’t.",
  tex:String.raw`{\rm rate}(i\to j)\propto n_i\,(1+n_j)\,{\rm min}(1,e^{(E_i-E_j)/k_{\rm B}T})`,
  formula:"Rate from floor i to floor j ∝ number on i × (1 + number on j) × min(1, exp((Eᵢ − Eⱼ) / kT))",
  params:{
    theta:range("Temperature kT / Δ",[.2,8,.1],1),
    N:range("People in each building",[2,16,1],12,{whole:true}),
    other:choice("Next door",[["strangers","Strangers"],["sealed","Sealed bosons"]],"strangers"),
    q:range("Energy sealed in, E / Δ",[0,64,1],12,{whole:true,limits:({N})=>[0,4*N],when:({other})=>other==="sealed"}),
  },
  presets:[["Cold",{theta:.5}],["Warm",{theta:1}],["Hot",{theta:3}]],
  moves:()=>[["shake","Shake"]],
  plots:["home","counts","energy"],plotLabels:["Home","How often","Energy"],stageLabel:"Buildings",
  clock:{end:60,step:.1,pace:()=>1,unit:"s",smooth:true},
  simulate:crowd,
  pictures:{stage,chart},
  info(s,plot) {
    const {N,law,counted,countA,countB,strangers:alone} = s, sealed = s.other==="sealed", name = other(s);
    const theirs = sealed ? law.fixed : alone, seen = count=>counted ? percent(count[N]/counted) : "Settling";
    return {
      variables:[["N","People",String(N)],["kT","In units of Δ",s.theta.toFixed(1)],["n₀","Bosons home",String(s.homeA)],["n₀","Next door",String(s.homeB)]],
      substitution:"Mean number home ≈ "+law.canonical.mean.toFixed(1)+" bosons, "+theirs.mean.toFixed(1)+" next door",
      rows:[["Bosons all home, in theory",percent(law.canonical.prob[N])],["Seen so far",seen(countA)],
        [name+" all home, in theory",theirs.prob[N] ? percent(theirs.prob[N]) : "Never"],["Seen so far",seen(countB)]],
      caption:sealed ? "Left · open to the bath     Right · fixed energy" : "Same floors, same temperature",
      legend:plot==="energy" ? [["Chance of each energy",cold],...(sealed ? [["Energy next door",hot]] : [])] : plot==="counts" ? [["Bosons",cold],[name,hot],["Dots · seen so far",soft]] : [["Bosons",cold],[name,hot]],
      note:sealed ? "The sealed crowd can only trade energy within itself. Every arrangement of its energy is equally likely, so the temperature outside makes no difference to it."
        : "Everybody hops at the same basic rate. A boson is drawn to a floor by the number already there, plus one, so a crowd on the ground floor pulls in the rest.",
      description:s.homeA+" of "+N+" bosons are on the ground floor, and "+s.homeB+" of "+N+" "+(sealed ? "in the sealed building" : "strangers")+", at kT = "+s.theta.toFixed(1)+" Δ.",
    };
  },
  resultTitle:"Everybody home",
  tryIt:"Press Shake. Who gets home first? Then warm the bosons until they are all home less than a tenth of the time, and see how few strangers are left downstairs.",
  guide:`<h2>Two buildings</h2><p>Each floor is one quantum state, with energy 0, Δ, 2Δ, 3Δ or 4Δ. People try to hop to another floor at random. A hop down always goes ahead, and a hop up only with chance exp(−energy/kT). Strangers have names and ignore one another. Bosons are identical, and the rate of a hop to a floor grows as one plus the number already there. Shake sends everybody to the top.</p>
    <h2>Why one plus the crowd</h2><p>Swapping two identical bosons gives the same state, so an arrangement is fixed by the number on each floor and counts once. For hops in both directions to balance at the thermal weight exp(−E/kT) of each arrangement, a hop from i to j needs the factors nᵢ and 1 + nⱼ. The 1 is spontaneous emission, and the nⱼ is stimulated emission, as in a laser.</p>
    <h2>What it does to the odds</h2><p>Twelve strangers have twelve ways to put one of them upstairs and leave the rest at home. Bosons have one. With more people upstairs the strangers’ lead in ways grows quickly, and that is why strangers are so rarely all at home together. The bars show the exact chances and the dots what this run has seen after its first three seconds.</p>
    <h2>Sealed bosons</h2><p>Choose Sealed bosons to cut the second building off from the bath. Its energy is then fixed and every arrangement of it is equally likely. The number at home still fluctuates, and the temperature drops out. An open crowd has the extra spread that comes from its changing energy. These five floors form a finite model with no phase transition.</p>`,
});

return {bosonsLab};
})();
// labs/statistics.js
const module45 = (() => {
// The order follows the route from counting states to collective behaviour.
const { entropy } = module10;
const { mixing } = module22;
const { boltzmannLab } = module24;
const { brownian } = module26;
const { ising } = module29;
const { lattice } = module32;
const { quantumLab } = module34;
const { radiationLab } = module37;
const { phases } = module38;
const { feedbackLab } = module41;
const { bosonsLab } = module44;

const statistics = [entropy,mixing,boltzmannLab,brownian,ising,lattice,quantumLab,radiationLab,phases,feedbackLab,bosonsLab];

return {statistics};
})();
// js/thermo.js
const module46 = (() => {
// Paths of a fixed amount of monatomic gas. All are reversible and quasistatic but
// two: a load that changes at once, and walls that leak heat while time passes.
// Q enters the gas and W is done by the gas. 1 kPa·L = 1 (N/m)·m² = 1 J.
// The molar gas constant R = N_A k_B in J/(mol K), from the defining SI constants
// https://www.bipm.org/en/measurement-units/si-defining-constants
const R = 6.02214076e23 * 1.380649e-23;

// Illustrative defaults for the single gas phase. If X denotes L in 3D or
// m² in 2D, a has units J X/mol² and b has units X/mol.
const defaultInteractions = Object.freeze({ a: 900, b: 0.8 });

function positive(value, name) {
  if (!(Number.isFinite(value) && value > 0)) throw new RangeError(name + " must be positive and finite");
  return value;
}

function interactions(parameters) {
  if (!parameters || typeof parameters !== "object") throw new RangeError("Expected gas parameters");
  const { a = defaultInteractions.a, b = defaultInteractions.b } = parameters;
  if (!Number.isFinite(a) || a < 0 || !Number.isFinite(b) || b < 0) {
    throw new RangeError("Gas parameters must be non-negative and finite");
  }
  return { a, b };
}

/** Expanding 1/(1 − bρ) through (bρ)² for molar density ρ = n/V gives
 * P/(ρRT) = 1 + B₂(T)ρ + B₃ρ², including the attraction −aρ² in P. */
function virialCoefficients(gas) {
  const { a, b } = interactions(gas);
  return { B2: b - a / (R * positive(gas.T, "Temperature")), B3: b ** 2 };
}

/** Signed contributions to pressure at the current temperature and density. */
function corrections(gas) {
  const { n, T, V, model = "ideal" } = gas;
  const ideal = n * R * T / V;
  if (model === "ideal") return { ideal, excluded: 0, attraction: 0, third: 0 };
  if (model !== "vdw" && model !== "virial") throw new RangeError("Unknown gas model " + model);
  const { a, b } = interactions(gas);
  const rho = n / V, packing = b * rho;
  if (packing >= 1) throw new RangeError("Molar size must exceed the excluded size");
  const attraction = a === 0 ? 0 : -a * rho ** 2;
  const excluded = ideal * packing;
  return model === "vdw"
    ? { ideal, excluded: excluded / (1 - packing), attraction, third: 0 }
    : { ideal, excluded, attraction, third: excluded * packing };
}

/** Equilibrium at amount n (mol) and absolute T (K). In 3D, V is volume (L)
 * and P is pressure (kPa). In 2D, V holds area (m²) and P is force per unit
 * length (N/m). Each translational dimension contributes nRT/2 to U.
 * Integrating (∂U/∂V) at fixed T = T(∂P/∂T) at fixed V − P gives −an²/V. */
function state(n, T, V, dim = 3, model = "ideal", parameters = defaultInteractions) {
  if (dim !== 2 && dim !== 3) throw new RangeError("Gas dimension must be 2 or 3");
  positive(n, "Amount");
  positive(T, "Temperature");
  positive(V, dim === 2 ? "Area" : "Volume");
  const { a, b } = model === "ideal" ? { a: 0, b: 0 } : interactions(parameters);
  const { ideal, excluded, attraction, third } = corrections({ n, T, V, model, a, b });
  const P = positive(ideal + excluded + attraction + third, "Pressure");
  const U = (dim / 2) * (n * R * T) + attraction * V;
  if (!Number.isFinite(U)) throw new RangeError("Energy out of range");
  return { n, T, V, P, dim, model, a, b, U };
}

// Keep interactions and amount fixed during every leg of the experiment.
const sameGas = (s, T, V) => state(s.n, T, V, s.dim, s.model, s);

function logRatio(from, to) {
  const change = (to - from) / from;
  return Math.abs(change) < 0.5 ? Math.log1p(change) : Math.log(to / from);
}

// Integral of (∂P/∂T) dV / (nR) from the starting size to x. The attraction
// is independent of T so contributes to energy but drops out of entropy.
function expansion({ n, V, model, b }, x) {
  if (model === "vdw") return logRatio(V - n * b, x - n * b);
  const ideal = logRatio(V, x);
  if (model === "ideal") return ideal;
  const change = (b * n / V) * ((x - V) / x);
  return ideal + change * (1 + b * n * (1 / V + 1 / x) / 2);
}

/** Entropy change in J/K along a path of a fixed sample. */
function entropyChange(start, end) {
  if (start.n !== end.n || start.dim !== end.dim || start.model !== end.model ||
      start.a !== end.a || start.b !== end.b) {
    throw new RangeError("Entropy change requires the same gas sample");
  }
  return start.n * R * (start.dim / 2 * logRatio(start.T, end.T) + expansion(start, end.V));
}

function energyChange(start, end) {
  const { dim, n, T, V, a } = start;
  const kinetic = (dim / 2) * n * R * (end.T - T);
  return a === 0 ? kinetic : kinetic + a * n ** 2 / V * ((end.V - V) / end.V);
}

// What ∂P/∂T is at this size. The thermal pressure of each model is linear in T.
function thermalSlope(s, V) {
  const { ideal, excluded, third } = corrections({ ...s, T: 1, V });
  return ideal + excluded + third;
}

/** An insulated piston whose load changes all at once. The gas pushes against the new
 * load the whole way to V, where it settles with its own pressure equal to that load.
 * ΔU = −P ΔV and P = P(T, V) at the end are both linear in the last T. Return that T
 * and the load. Compressed this way, no load is large enough to go below the size
 * where the denominator vanishes: 2/5 of the first volume for an ideal gas in 3D. */
function suddenEnd(start, V) {
  const { n, T, V: size, dim, model, a } = start;
  const c = dim / 2 * n * R, pull = model === "ideal" ? 0 : a * n ** 2, by = V - size;
  const slope = thermalSlope(start, V), held = c + slope * by;
  if (!(held > 0)) throw new RangeError("No load presses the gas this far at once");
  const last = (c * T - pull * by / (size * V) + pull / V ** 2 * by) / held;
  return { T: last, load: slope * last - pull / V ** 2 };
}

// (1 − e^(−x))/x and (1 − that)/x, without loss near x = 0.
const shrink = x => x === 0 ? 1 : -Math.expm1(-x) / x;
function settle(x) {
  if (Math.abs(x) > 0.3) return (1 - shrink(x)) / x;
  let term = 0.5, sum = term;
  for (let k = 3; k < 20; k++) sum += term *= -x / k;
  return sum;
}

/** Walls that conduct `conductance` W/K to a room at `room` K, while the piston goes to V
 * in `seconds`. It moves so that the entropy which expansion alone would give the gas
 * grows evenly in time: an ideal gas grows by the same factor each second. With a
 * constant heat capacity c, c dT/dt = −(expansion rate) T + conductance (room − T)
 * then has an exact solution. Return the last temperature and the heat into the gas. */
function leakyEnd(start, V, { seconds, conductance, room }) {
  const c = start.dim / 2 * start.n * R;
  if (!(seconds >= 0 && conductance >= 0) || !Number.isFinite(seconds * conductance)) throw new RangeError("Time and conductance must be zero or more");
  const pull = seconds * conductance / c, x = start.n * R * expansion(start, V) / c + pull;
  const warm = pull * positive(room, "Room temperature");
  const mean = start.T * shrink(x) + warm * settle(x);
  return { T: start.T * Math.exp(-x) + warm * shrink(x), Q: c * (warm - pull * mean) };
}

// Integrate W = ∫ P dV, then use ΔU = Q − W. For an adiabat Q is zero by definition.
function work(a, b, kind, leg) {
  switch (kind) {
    case "isochoric": return 0;
    case "isobaric": return a.P * (b.V - a.V);
    case "sudden": return -energyChange(a, b);
    case "leaky": return leakyEnd(a, b.V, leg).Q - energyChange(a, b);
    case "adiabatic": return -energyChange(a, b);
    case "isothermal": return a.T * entropyChange(a, b) - energyChange(a, b);
    default: throw new RangeError("Unknown process " + kind);
  }
}

// Accumulate from a common starting state to avoid drift in the internal energy.
function advance(initial, from, to, kind, leg) {
  const W = from.W + work(from, to, kind, leg);
  const dU = energyChange(initial, to);
  const Q = kind === "adiabatic" || kind === "sudden" ? from.Q : W + dU;
  if (!Number.isFinite(W) || !Number.isFinite(Q)) throw new RangeError("Energy transfer out of range");
  return { ...to, Q, W, dU };
}

// At fixed size thermal pressure is linear in T. Evaluate its slope at 1 K.
function atPressure(start, P, V) {
  const { ideal, excluded, attraction, third } = corrections({ ...start, T: 1, V });
  return sameGas(start, (P - attraction) / (ideal + excluded + third), V);
}

function endpoint(start, kind, x, leg) {
  const { T, V, dim } = start;
  if (kind === "isochoric") return sameGas(start, x, V);
  positive(x, dim === 2 ? "Area" : "Volume");
  if (kind === "isobaric") return x === V ? start : atPressure(start, start.P, x);
  if (kind === "adiabatic") return sameGas(start, T * Math.exp(-2 * expansion(start, x) / dim), x);
  if (kind === "isothermal") return sameGas(start, T, x);
  if (kind === "sudden") return sameGas(start, suddenEnd(start, x).T, x);
  if (kind === "leaky") return sameGas(start, leakyEnd(start, x, leg).T, x);
  throw new RangeError("Unknown process " + kind);
}

const origin = (s) => ({ ...sameGas(s, s.T, s.V), Q: 0, W: 0, dU: 0 });

/** Take one leg to x (L in 3D, m² in 2D), or to temperature x in kelvin for an
 * isochoric leg. The returned Q, W and dU refer to this leg alone. */
function process(start, kind, x, leg) {
  const a = origin(start);
  return advance(a, a, endpoint(a, kind, x, leg), kind, leg);
}

// The size at which the expansion integral from `start` has a given value. Newton's
// method begins on the side from which it cannot overshoot, since the integral is concave.
function expandedTo(start, value) {
  const { n, V, model, b } = start;
  const free = model === "ideal" || (model === "virial" && value < 0) ? 0 : n * b;
  let x = free + (V - free) * Math.exp(value);
  if (model === "virial") for (let i = 0; i < 40; i++) {
    const step = (value - expansion(start, x)) * n * R / thermalSlope(start, x);
    x += step;
    if (Math.abs(step) <= 1e-15 * x) break;
  }
  return x;
}

// A moment within a leg. Most legs are processes cut short. Progress is linear in size or
// temperature, and between leaking walls in time.
function within(from, to, kind, f, leg) {
  if (kind === "leaky") {
    const now = { ...leg, seconds: leg.seconds * f };
    return [endpoint(from, kind, from.V === to.V ? from.V : expandedTo(from, expansion(from, to.V) * f), now), now];
  }
  const field = kind === "isochoric" ? "T" : "V", x = from[field] + (to[field] - from[field]) * f;
  if (kind !== "sudden") return [endpoint(from, kind, x, leg), leg];
  // Not in equilibrium: T is what the energy would give a gas at rest, and P is the load.
  const { dim, n, T, V, a, model } = from, { load } = suddenEnd(from, to.V);
  const pull = model === "ideal" ? 0 : a * n ** 2 * (x - V) / (V * x);
  const state = sameGas(from, T - (load * (x - V) + pull) / (dim / 2 * n * R), x);
  return [{ ...state, P: load, unsettled: true }, leg];
}

// Prescribe the exact corners so that a closed cycle returns to its initial state.
// The parameter t counts legs, with linear progress in V (T at constant V, and time
// between leaking walls).
function route(corners, kinds, legs = []) {
  const states = [origin(corners[0])];
  for (const [i, kind] of kinds.entries()) {
    states.push(advance(states[0], states[i], corners[i + 1], kind, legs[i]));
  }
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > kinds.length) throw new RangeError("Position outside the path");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t);
    const from = states[i], [now, leg] = within(from, states[i + 1], kinds[i], t - i, legs[i]);
    return advance(states[0], from, now, kinds[i], leg);
  }
  const { Q, W, dU } = states[kinds.length];
  return { states, kinds, legs, at, Q, W, dU };
}

/** Two routes to (pFactor P, vFactor V), at fixed V first and then at
 * fixed pressure first. states[i] and at(t) include cumulative Q, W and dU. */
function paths(start, pFactor, vFactor) {
  const a = origin(start);
  const P = a.P * positive(pFactor, "Pressure factor");
  const V = a.V * positive(vFactor, "Expansion factor");
  const b = atPressure(a, P, a.V);
  const c = atPressure(a, a.P, V);
  const end = atPressure(a, P, V);
  return [
    route([a, b, end], ["isochoric", "isobaric"]),
    route([a, c, end], ["isobaric", "isochoric"]),
  ];
}

/** Any steps one after another from a start, each [kind, x, leg] as process() takes
 * them. states[i] and at(t) include cumulative Q, W and dU, as for paths(). */
function trail(start, steps) {
  const corners = [origin(start)];
  for (const [kind, x, leg] of steps) corners.push(endpoint(corners.at(-1), kind, x, leg));
  return route(corners, steps.map(([kind]) => kind), steps.map(([, , leg]) => leg));
}

/** Whether the pressure of this state falls as it expands at constant T. RTv > 2a is
 * enough for both interacting gases, whatever b is. An ideal gas always passes. */
const stable = ({ n, T, V, a }) => R * T * V > 2 * a * n;

// Find the point on the cold isotherm with the same entropy as hot.
// For the virial polynomial the expansion integral is strictly increasing
// and exceeds ln(V/Vhot), so the ideal gas provides an upper bound.
function coldCorner(hot, T) {
  const { n, V, dim, model, b } = hot;
  const ratio = (hot.T / T) ** (dim / 2);
  let x = V * ratio;
  if (model === "vdw") x = n * b + (V - n * b) * ratio;
  if (model === "virial" && b > 0) {
    const target = dim / 2 * logRatio(T, hot.T);
    let lo = V, hi = x;
    for (let i = 0; i < 60; i++) {
      x = lo + (hi - lo) / 2;
      if (x === lo || x === hi) break;
      if (expansion(hot, x) < target) lo = x;
      else hi = x;
    }
  }
  return sameGas(hot, T, x);
}

/** A reversible Carnot cycle starting at (hot, V0). The ratio specifies
 * expansion on the hot isotherm only. Reversing exchanges work
 * output for work input. Qhot and Qcold are signed heats entering the gas.
 * The efficiency and both coefficients of performance describe the reservoir
 * pair, independent of which direction is being displayed. */
function carnot(n, hot, cold, ratio, V0 = 10, reverse = false, dim = 3, model = "ideal", parameters) {
  const a = state(n, hot, V0, dim, model, parameters);
  if (positive(cold, "Cold temperature") >= hot) throw new RangeError("Cold temperature must be below hot");
  if (positive(ratio, "Expansion ratio") <= 1) throw new RangeError("Expansion ratio must exceed one");
  const b = sameGas(a, hot, V0 * ratio);
  const d = coldCorner(a, cold);
  const c = coldCorner(b, cold);
  const corners = [a, b, c, d, a];
  const kinds = ["isothermal", "adiabatic", "isothermal", "adiabatic"];
  const path = reverse ? route(corners.reverse(), kinds.reverse()) : route(corners, kinds);

  // The isotherms transfer opposite entropies. Compute W from ΔT
  // directly to avoid subtracting two large, nearly equal reservoir heats.
  const entropy = (reverse ? -1 : 1) * entropyChange(a, b);
  const gap = hot - cold;
  const W = entropy * gap;
  Object.assign(path.states[4], { Q: W, W });
  return {
    ...path, W, Q: W, Qhot: entropy * hot, Qcold: -entropy * cold,
    efficiency: gap / hot, copCooling: cold / gap, copHeating: hot / gap,
  };
}

return {R, defaultInteractions, virialCoefficients, corrections, state, entropyChange, suddenEnd, leakyEnd, process, paths, trail, stable, carnot};
})();
// labs/temperature.js
const module47 = (() => {
const { R, state, paths, stable } = module46;

const hottest = 40000;
const temperatureKeys = ["startT", "finalT", "hot", "cold"];

// Both interacting equations have positive isothermal stiffness if RTv > 2a.
// Keep the next 5 K setting strictly above the bound for the whole path.
const floorAbove = bound => Math.max(10, 5 * (1 + Math.floor(bound / 5)));
const attraction = p => p.model === "ideal" ? 0 : p.a;

function gasFloor(p, fixed = p.kind === "isochoric") {
  // At v₀ = 16/n, the isobar can reach v₀/2. P₀ > 4a/v₀² is sufficient
  // there, hence RT₀v₀ > 5a. A locked piston needs only the local bound.
  return floorAbove((fixed ? 2 : 5) * attraction(p) * p.amount / (16 * R));
}

// Both first-law paths may also cool or compress the gas, so look along all four
// legs for the lowest start that keeps every state stable. Hotter is always safer.
const firstSize = 12;
const floors = new Map();
function firstFloor(p) {
  const least = floorAbove(2 * attraction(p) / (firstSize * R));
  if (!attraction(p)) return least;
  const key = [p.dim, p.model, p.a, p.b, p.pressure, p.expansion].join();
  if (floors.has(key)) return floors.get(key);
  const fits = T => {
    try {
      const start = state(1, T, firstSize, Number(p.dim ?? 3), p.model, p);
      return stable(start) && paths(start, p.pressure ?? 1, p.expansion ?? 1)
        .every(path => Array.from({ length: 33 }, (_, i) => path.at(i / 16)).every(stable));
    } catch (e) {
      if (e instanceof RangeError) return false;
      throw e;
    }
  };
  let lo = least / 5 - 1, hi = hottest / 5;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(5 * mid)) hi = mid;
    else lo = mid;
  }
  if (floors.size > 500) floors.clear();
  floors.set(key, 5 * hi);
  return 5 * hi;
}
// Along a Carnot adiabat Tv ≥ Th (10 − b) with b ≤ 1.2. Limit the
// temperature ratio to six so the piston stroke remains visible.
const hotFloor = p => Math.max(15, floorAbove(2 * attraction(p) / (8.8 * R)));
const coldLimits = p => [Math.max(10, 5 * Math.ceil(p.hot / 30)), p.hot - 5];

// Move the other reservoir only when needed to keep the pair admissible.
function temperatureChange(p, key, value) {
  if (key === "cold") {
    const hot = Math.min(value * 6, Math.max(hotFloor(p), value + 5, p.hot));
    return { hot, cold: value };
  }
  if (key === "hot") {
    const [low, high] = coldLimits({ hot: value });
    return { hot: value, cold: Math.min(high, Math.max(low, p.cold)) };
  }
  return { [key]: value };
}

function temperatureRange(run, key) {
  const spec = run.demo.params[key];
  const min = key === "cold" ? 10 : spec.limits(run.params)[0];
  return { min, max: spec.max, step: spec.step };
}

// A shifted log leaves room both for bench experiments and stellar colours.
// Use the same mapping on the temperature controls and the colour swatch.
const offset = 180;
const travel = 100000;
function temperatureAt(x, { min, max, step }) {
  const T = (min + offset) * ((max + offset) / (min + offset)) ** (x / travel) - offset;
  return Math.max(min, Math.min(max, step * Math.round(T / step)));
}
function positionAt(T, { min, max }) {
  return Math.round(travel * Math.log((T + offset) / (min + offset)) / Math.log((max + offset) / (min + offset)));
}

return {hottest, temperatureKeys, gasFloor, firstSize, firstFloor, hotFloor, coldLimits, temperatureChange, temperatureRange, travel, temperatureAt, positionAt};
})();
// labs/by-hand.js
const module48 = (() => {
const { trail, stable, suddenEnd } = module46;
const { hottest } = module47;

// A path that the reader makes. With insulated walls, moving the piston changes the
// energy by work alone. Heat goes in with the piston locked, or free to move at constant
// pressure. A free piston carries a load, which can change at once or grain by grain.
// Where the walls leak, time passes as well. Each move is a step, and the steps play back
// like any other path.
const handRoom = [6, 30]; // the sizes that the piston reaches, in L or m²
const kinds = { v: "adiabatic", t: "isochoric", f: "isobaric", d: "sudden", w: "leaky" }, most = 60;
const same = (x, y) => Math.abs(x - y) < 1e-6 * y;
const near = 0.25, wide = 0.5; // how close counts as there, and what one tap of heat does to a free piston, in L
const pouring = 10; // seconds to add or take the grains one by one, where the walls leak
const pause = 0.6; // seconds without a move after which a stroke is over

// The heat that went into the gas and the heat that came out, each by itself.
const parts = 64;
function heats(path, upTo) {
  let hot = 0, cold = 0, Tmax = -Infinity, Tmin = Infinity;
  for (let i = 0; i < upTo; i++) {
    if (path.kinds[i] === "adiabatic" || path.kinds[i] === "sudden") continue;
    const end = Math.min(1, upTo - i), leaky = path.kinds[i] === "leaky", n = leaky ? parts : 1;
    let last = path.at(i);
    for (let k = 0; k <= n; k++) {
      const s = path.at(i + end * k / n), q = s.Q - last.Q;
      if (q > 0) hot += q; else cold -= q;
      Tmax = Math.max(Tmax, s.T);
      Tmin = Math.min(Tmin, s.T);
      last = s;
    }
  }
  return { hot, cold, Tmax, Tmin };
}

class ByHand {
  #idle = Infinity; // since the last move of the piston, in seconds on the clock
  constructor(start, goal, { loop = false, leaky = false, conductance = 4 } = {}) {
    // One tap of heat with the piston locked. Some twenty of them go from the start to the goal.
    const warm = Math.max(25, 5 * Math.round(Math.abs(goal.T - start.T) / 100));
    Object.assign(this, { start, goal, loop, leaky, conductance, warm, steps: [], t: 0 });
    this.#rebuild();
  }
  #rebuild() {
    this.path = trail(this.start, this.steps.map(([code, x, seconds]) =>
      [kinds[code], x, code === "w" ? { seconds, conductance: this.conductance, room: this.start.T } : undefined]));
  }
  get end() { return this.steps.length; }
  get gas() { return this.path.at(this.t); }
  /** Time on the clock up to here. Only strokes and waits between leaking walls take time. */
  get seconds() {
    return this.steps.reduce((sum, [code, , s], i) => sum + (code === "w" ? s * Math.min(1, Math.max(0, this.t - i)) : 0), 0);
  }
  seek(t) { this.t = Math.min(t, this.end); }
  advance(by) { this.seek(this.t + by); }
  /** Whether the gas is in the final state of the two ready-made paths, or back at its start. */
  get there() {
    const { gas, goal } = this;
    return same(gas.V, goal.V) && same(gas.T, goal.T) && !(this.loop && this.t < 2);
  }
  /** What the loop comes to so far: heat in, heat out, the net work, the share of the heat
   * that became work and the most that any engine could make of it between the same temperatures. */
  get balance() {
    const { hot, cold, Tmax, Tmin } = heats(this.path, this.t), { W } = this.gas;
    return { hot, cold, W, share: W > 0 && hot > 0 ? W / hot : null, limit: hot > 0 && cold > 0 ? 1 - Tmin / Tmax : null };
  }
  // How long the step at t takes to play back: a stroke between leaking walls has its own time.
  get #length() {
    const [code, , seconds] = this.steps[Math.min(this.end - 1, Math.floor(this.t))] ?? [];
    return code === "w" ? seconds : code === "d" ? 1 : 3;
  }
  /** How fast the step that is shown plays back, in steps a second. */
  get pace() { return 1 / Math.max(1e-3, this.#length); }
  /** Plays back for some seconds. Each step takes its own time, also within one picture. */
  play(seconds) {
    while (seconds > 0 && this.t < this.end) {
      const next = Math.floor(this.t) + 1, length = this.#length, left = (next - this.t) * length;
      if (seconds < left) return this.seek(this.t + seconds / length);
      this.seek(next);
      seconds -= left;
    }
  }
  /** Where the last stroke between leaking walls began, for the curves that it lies between. */
  get stroke() {
    if (!this.leaky) return null;
    const { states } = this.path;
    let i = Math.min(this.end - 1, Math.floor(this.t));
    // A wait comes after its stroke, and leaves the curves where they are.
    while (i >= 0 && this.steps[i][0] === "w" && states[i].V === states[i + 1].V) i--;
    return i >= 0 && this.steps[i][0] === "w" ? states[i] : this.gas.unsettled ? null : this.gas;
  }
  /** The kind of the step that is on its way, if it is not over yet. */
  get under() { return this.t < this.end ? kinds[this.steps[Math.floor(this.t)][0]] : null; }
  /** What the other way of changing the load would have done from the same state, after such a step. */
  get otherWay() {
    const i = this.end - 1, way = this.steps[i]?.[0] === "d" ? "d" : this.loaded;
    if (way !== "d" && way !== "g") return null;
    const from = this.path.states[i], P = this.path.states[i + 1].P;
    const code = way === "d" ? "v" : "d", V = this.#sizeAt(P, V => trail(from, [[kinds[code], V]]).states[1].P, from.V, 200);
    if (V === null) return null;
    const path = trail(from, [[kinds[code], V]]);
    return { path, W: path.W, mine: this.path.states[i + 1].W - from.W, sudden: code === "d" };
  }

  // What comes next starts where a jump ends, since there is no state to stop in on the way.
  #land() { if (this.gas.unsettled) this.seek(Math.ceil(this.t)); }

  // Go on from where the path is shown, so a step that was rewound ends there.
  #cut() {
    const { t, gas } = this, whole = Math.floor(t);
    if (t > whole) {
      const [code, , seconds] = this.steps[whole];
      const cut = [code, code === "t" ? gas.T : gas.V, ...(code === "w" ? [seconds * (t - whole)] : [])];
      this.steps = [...this.steps.slice(0, whole), cut];
    } else this.steps = this.steps.slice(0, whole);
    this.#rebuild();
  }
  // The same kind of move again only makes the last step longer or shorter.
  #add(code, x, seconds, joined = code !== "d" && code !== "w") {
    const was = this.steps, old = this.path, t = this.t;
    try {
      this.#cut();
      const from = joined && this.steps.at(-1)?.[0] === code ? this.steps.slice(0, -1) : this.steps;
      const corner = from.length === this.steps.length ? this.path.states.at(-1) : this.path.states.at(-2);
      const back = code !== "w" && (code === "t" ? corner.T : corner.V) === x;
      this.steps = back ? from : [...from, code === "w" ? [code, x, seconds] : [code, x]];
      if (this.steps.length > most) throw new RangeError("No room for another step");
      this.#rebuild();
      const last = Math.max(0, this.end - 1);
      const passed = Array.from({ length: 9 }, (_, i) => this.path.at(this.end && last + i / 8));
      if (!passed.every(s => (s.unsettled || stable(s)) && s.T >= 1 && s.T <= Math.max(10 * hottest, 2 * this.goal.T) && s.V >= handRoom[0] && s.V <= handRoom[1])) throw new RangeError("Out of reach");
      this.t = this.end;
      this.loaded = null;
      this.asleep = false;
      return true;
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      Object.assign(this, { steps: was, path: old, t });
      return false;
    }
  }

  /** Push or pull the piston to a size. Close to the goal it stops there. Where the walls
   * leak, the stroke takes the seconds that have passed since the piston was last at rest. */
  move(V, seconds = 0) {
    this.#land();
    V = Math.min(handRoom[1], Math.max(handRoom[0], V));
    if (Math.abs(V - this.goal.V) < near) V = this.goal.V;
    const { gas } = this;
    if (V === gas.V) return false;
    if (!this.leaky) return this.#add("v", V);
    const last = this.t === this.end ? this.steps.at(-1) : null, from = last && this.path.states.at(-2);
    // One stroke goes on while the piston keeps moving the same way.
    const on = last?.[0] === "w" && this.#idle <= pause && from && (last[1] - from.V) * (V - last[1]) > 0;
    // The time at rest that the clock has already given to this stroke is part of it.
    const done = this.#add("w", V, on ? last[2] + seconds : Math.max(seconds, 1 / 60), on);
    if (done) this.#idle = 0;
    return done;
  }
  /** Time passes between leaking walls. Return whether anything changed. */
  wait(seconds) {
    if (!this.leaky || this.asleep || this.t !== this.end) return false;
    const { gas, start } = this, last = this.steps.at(-1);
    this.#idle += seconds;
    // At the temperature of the room there is nothing to wait for.
    if (Math.abs(gas.T - start.T) < 9e-7 * start.T) return false;
    const from = last?.[0] === "w" ? this.path.states.at(-2) : null;
    // A short rest still belongs to the stroke. After it the gas stands by itself.
    const on = from && (this.#idle <= pause || last[1] === from.V), { loaded } = this;
    const done = this.#add("w", gas.V, on ? last[2] + seconds : seconds, !!on);
    this.loaded = on ? loaded : null;
    return done;
  }
  /** One tap of the burner (+1) or the ice (−1). It stops at the goal on its way. */
  heat(sign, free) {
    this.#land();
    const { gas, goal } = this;
    const key = free ? "V" : "T", by = sign * (free ? wide : this.warm), to = gas[key] + by;
    // With the piston locked the goal counts only at its own size.
    const stop = (free || same(gas.V, goal.V)) && sign * (goal[key] - gas[key]) > 1e-9 * goal[key] && sign * (to - goal[key]) >= 0;
    const limit = free ? Math.min(handRoom[1], Math.max(handRoom[0], to)) : Math.max(10, to);
    return limit !== gas[key] && this.#add(free ? "f" : "t", stop ? goal[key] : limit);
  }

  // The size at which a process reaches a pressure. In each of them the pressure falls as the gas grows.
  #sizeAt(P, pressure, from, room) {
    const at = V => { try { return pressure(V); } catch (e) { if (e instanceof RangeError) return V < from ? Infinity : 0; throw e; } };
    let lo = handRoom[0] / 4, hi = room;
    if (at(hi) > P || at(lo) < P) return null;
    for (let i = 0; i < 80 && hi - lo > 1e-13 * hi; i++) {
      const mid = (lo + hi) / 2;
      if (at(mid) > P) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  // The step that changes the load by a factor, or nothing where the piston has no room for it.
  #loading(factor, atOnce) {
    const { gas } = this, leaks = !atOnce && this.leaky;
    const code = atOnce ? "d" : leaks ? "w" : "v", leg = leaks ? { seconds: pouring, conductance: this.conductance, room: this.start.T } : undefined;
    const pressure = atOnce ? V => suddenEnd(gas, V).load : V => trail(gas, [[kinds[code], V, leg]]).states[1].P;
    const V = this.#sizeAt(factor * gas.P, pressure, gas.V, handRoom[1]);
    return V === null || V < handRoom[0] ? null : [code, V, leaks ? pouring : undefined];
  }
  canLoad(factor, atOnce) { return !this.gas.unsettled && !!this.#loading(factor, atOnce); }
  /** Multiply the load on the piston, all at once or grain by grain. */
  load(factor, atOnce) {
    this.#land();
    const step = this.#loading(factor, atOnce);
    if (!step || !this.#add(...step, false)) return false;
    this.loaded = atOnce ? "d" : step[0] === "v" ? "g" : "w";
    this.#idle = Infinity;
    return true;
  }

  /** The steps as text for a link, like "v18.5,t450". A stroke between leaking walls has its seconds too: "w18.5@2.4". */
  get text() {
    const short = x => String(Number(x.toPrecision(9)));
    return this.steps.map(([code, x, seconds]) => code + short(x) + (code === "w" ? "@" + short(seconds) : "")).join();
  }
  /** Takes up such a text as far as it makes sense. Anyone can write a link. The clock waits
   * for the next move, so that a link shows what it was made from. */
  open(text) {
    for (const part of String(text).split(",").slice(0, most)) {
      const [, code, x, seconds] = /^(?:([vtfd])(\d+(?:\.\d+)?)|(w)(\d+(?:\.\d+)?)@(\d+(?:\.\d+)?(?:e-\d+)?))$/.exec(part)?.filter((m, i) => !i || m !== undefined) ?? [];
      if (!code || !Number.isFinite(Number(x)) || (code === "w" && !(Number(seconds) <= 1e6)) || !this.#add(code, Number(x), Number(seconds), false)) break;
    }
    this.t = this.end;
    this.asleep = this.end > 0;
  }
}

return {handRoom, pouring, ByHand};
})();
// labs/units.js
const module49 = (() => {
// Both conjugate pairs give joules when multiplied.
const plane = { name: "Area", symbol: "A", unit: "m²", pressure: "Line pressure", pUnit: "N/m" };
const space = { name: "Volume", symbol: "V", unit: "L", pressure: "Pressure", pUnit: "kPa" };
const units = dim => dim === 2 ? plane : space;

return {units};
})();
// labs/chart.js
const module50 = (() => {
const { R, entropyChange, process } = module46;
const { handRoom } = module48;
const { units } = module49;

const line = (x1, y1, x2, y2, extra = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra}/>`;
const label = (x, y, s, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
const sample = (f, a, b, n = 60) => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * (i / n)));
const path = (pts, attr) => `<path d="M${pts.join("L")}" ${attr}/>`;
const tick = n => Number(n.toPrecision(4));
function axis(max, count) {
  const factor = 10 ** Math.floor(Math.log10(max / count));
  const step = factor * [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(s => s * factor >= max / count);
  const ticks = Array.from({ length: 1 + Math.ceil(max / step) }, (_, i) => tick(i * step));
  return { ticks, max: ticks.at(-1) };
}

function pressureAxis({ path, locus, limits, hand, both, kept }) {
  // Dragging the piston should not rescale the diagram. For an isochore,
  // the temperature controls span several decades, so fit the actual stroke.
  const moving = locus && path.kinds[0] !== "isochoric";
  // By hand there is no telling how far the path goes, but its goal is known.
  // A loop has only its start, so leave as much room above it again.
  const states = moving ? limits.map(locus) : hand ? [...path.states, ...(both[0]?.states ?? [{ P: 1.9 * hand.start.P }]), ...(hand.otherWay?.path.states ?? [])] : path.states;
  return axis(Math.max(...states.map(s => s.P), ...(kept?.states ?? []).map(s => s.P)) * 1.04, 6);
}

const pressureMax = frame => pressureAxis(frame).max;
const pressureText = p => p < 1 ? p.toPrecision(2) : p.toFixed(p < 10 ? 2 : p < 10000 ? 1 : 0);

// Keep a small reservoir difference visible. Moving the T origin leaves
// the signed area of a closed T–S loop unchanged because ∮ dS = 0.
function temperatureAxis({ states }, kept) {
  if (kept) states = states.concat(kept.states);
  const hot = Math.max(...states.map(s => s.T));
  const cold = Math.min(...states.map(s => s.T));
  const gap = hot - cold;
  if (gap === 0 || gap >= hot / 4) return axis(hot * 1.06, 6);
  const step = Math.ceil(axis(gap, 4).ticks[1]);
  const min = Math.floor((cold - 0.1 * gap) / step) * step;
  const count = Math.ceil((hot + 0.1 * gap - min) / step);
  const ticks = Array.from({ length: count + 1 }, (_, i) => min + i * step);
  return { ticks, max: ticks.at(-1) };
}

// The same function draws the live diagram and the exported vector image.
function chart(frame, ts = false) {
  const { path: route, other, gas, locus, limits, t, hand, both, kept } = frame;
  const a = route.states[0];
  const { name, unit, pressure, pUnit } = units(a.dim);
  // A path by hand can have four steps too, and it does not close.
  const cycle = !hand && route.kinds.length === 4;
  // The air-standard engine has five degrees of freedom. The other
  // experiments use a monatomic gas in two or three dimensions.
  const entropy = route.cycle ? s => Math.max(0, a.n * R *
    (Math.log(s.T / a.T) / (route.gamma - 1) + Math.log(s.V / a.V))) : s => entropyChange(a, s);
  const u = ts ? entropy : route.cycle ? s => 1000 * s.V : s => s.V;
  const v = ts ? s => s.T : s => s.P;
  const ghost = kept ? kept.kinds.flatMap((_, i) => sample(kept.at, i, i + 1)) : [];
  // A gas with another equation of state has its own start for the entropy.
  const since = ts && !route.cycle ? s => entropyChange(kept.states[0], s) : u;
  const bound = locus ? 36 : Math.max(...route.states.map(u), ...ghost.map(since), ...(hand ? both[0]?.states.map(u) ?? [handRoom[1]] : []), ...(hand?.leaky ? [handRoom[1]] : []));
  const horizontal = axis(bound * 1.06, 7);
  const vertical = ts ? temperatureAxis(route, kept) : pressureAxis(frame);
  const left = vertical.max >= 10000 ? 91 : 74, right = 489, top = 17, base = 262;
  const x = w => left + (right - left) * w / horizontal.max;
  const bottom = vertical.ticks[0];
  const y = h => base - (base - top) * (h - bottom) / (vertical.max - bottom);
  const point = s => [x(u(s)).toFixed(2), y(v(s)).toFixed(2)];
  const curve = (states, colour, style = "") => path(states.map(point), `fill="none" stroke="${colour}" ${style}`);
  const shaded = states => path([[x(u(states[0])), base], ...states.map(point), [x(u(states.at(-1))), base]], 'fill="url(#work)"');
  const dot = s => `<circle cx="${x(u(s))}" cy="${y(v(s))}" r="4" fill="var(--paper)" stroke="var(--soft)" stroke-width="2"/>`;
  // A leg of the path from its start to `to`. A load that changes at once has no states
  // between: the piston is pushed by the new load all the way.
  const stretch = (route, i, to) => {
    if (route.kinds[i] !== "sudden") return sample(route.at, i, to);
    const from = route.at(i), last = route.at(to), { P } = route.states[i + 1];
    return [from, { ...from, P }, { ...last, P }];
  };
  // The two extremes of a stroke between leaking walls. No time at all gives the adiabat
  // from where it began, and all the time in the world the isotherm of the room.
  const between = (from, room) => {
    const lines = [["adiabatic", from], ["isothermal", { ...from, T: room }]].map(([kind, s]) => sample(V => process(s, kind, V), handRoom[0], handRoom[1], 80).filter(s => y(s.P) >= top));
    if (ts || lines.some(line => line.length < 2)) return "";
    const [quick, slow] = lines, high = quick[0], low = slow.at(-1);
    const name = (X, Y, text, anchor) => `<text x="${X.toFixed(1)}" y="${Y.toFixed(1)}" text-anchor="${anchor}" font-size="14" fill="var(--soft)" stroke="var(--paper)" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${text}</text>`;
    return `<g class="between">${curve(quick, "var(--soft)", 'stroke-width="1.5"')}${curve(slow, "var(--soft)", 'stroke-width="1.5"')}
      ${name(x(high.V) + 8, Math.max(top + 12, y(high.P) + 6), "Adiabat", "start")}${name(x(low.V), y(low.P) - 10, `Isotherm, ${Number(room.toFixed(1))} K`, "end")}</g>`;
  };
  const X = x(u(gas)), Y = y(v(gas));
  const ink = "var(--accent)";
  // Work has one colour on the cylinder, in the equation and here.
  const filling = frame.both ? "var(--work)" : ink;
  let picture = `<defs><linearGradient id="work" x2="0" y2="1">
    <stop stop-color="${filling}" stop-opacity="${frame.both ? ".5" : ".32"}"/><stop offset="1" stop-color="${filling}" stop-opacity="${frame.both ? ".12" : ".045"}"/>
    </linearGradient></defs>
    <g fill="currentColor" font-size="15" stroke="var(--grid)" stroke-width="1">
    ${horizontal.ticks.map(w => line(x(w), top, x(w), base)).join("")}
    ${vertical.ticks.map(h => line(left, y(h), right, y(h))).join("")}
    <g stroke="none">
    ${horizontal.ticks.map(w => label(x(w), base + 20, w)).join("")}
    ${vertical.ticks.map(h => label(left - 11, y(h) + 4, h, "end")).join("")}
    <g font-size="16" font-weight="500" fill="var(--ink)">
      ${label((left + right) / 2, 306, ts ? "Entropy change (J/K)" : `${name} (${route.cycle ? "mL" : unit})`)}
      <g transform="translate(14 140) rotate(-90)">${label(0, 0, ts ? "Temperature (K)" : `${pressure} (${pUnit})`)}</g>
    </g></g></g>
    <path d="M${left} ${top}V${base}H${right}" stroke="var(--edge)" fill="none"/>`;

  if (locus) {
    if (route.kinds[0] === "isochoric") {
      picture += curve(route.states, ink, 'stroke-width="2.5"');
    } else {
      const [lo, hi] = limits;
      picture += shaded(sample(route.at, 0, t));
      picture += curve(sample(locus, lo, hi, 120), ink, 'stroke-width="2.5"');
    }
    picture += dot(a);
  } else {
    // A cycle encloses net work (net heat on reversible T–S axes).
    // The rectangular paths share endpoints and traverse different isobars.
    const legs = route.kinds.map((_, i) => stretch(route, i, i + 1));
    if (cycle) picture += path(legs.flat().map(point), 'fill="url(#work)"');
    else {
      // Where a path by hand turns back, its area is taken off again: the region keeps its direction.
      picture += shaded(hand ? legs.slice(0, Math.ceil(t)).flatMap((_, i) => stretch(route, i, Math.min(t, i + 1))).concat(t ? [] : [a]) : t < 1 ? [a, gas] : [a, route.states[1], gas]);
      for (const path of hand ? both : [other]) picture += curve(path.states, "var(--blue)", 'stroke-width="2" stroke-dasharray="6 5"');
      if (hand?.stroke) picture += between(hand.stroke, hand.start.T);
      const spared = hand && t === route.kinds.length && hand.otherWay;
      if (spared) picture += `<g class="spared">${curve(stretch(spared.path, 0, 1), "var(--soft)", 'stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"')}</g>`;
      if (hand) picture += `<g class="goal"><circle cx="${x(hand.goal.V)}" cy="${y(hand.goal.P)}" r="11" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="${hand.there ? "none" : "5 4"}"/></g>`;
    }
    if (kept) picture += `<g class="kept-curve">${path(ghost.map(s => [x(since(s)).toFixed(2), y(v(s)).toFixed(2)]), 'fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-dasharray="8 6" opacity=".6"')}</g>`;
    for (const [i, leg] of legs.entries()) {
      const colour = cycle && route.kinds[i] === "adiabatic" ? "var(--soft)"
        : cycle && (route.cycle ? i === 3 : leg[0].T < a.T) ? "var(--blue)" : ink;
      // Dashed where the gas is not in equilibrium on the way.
      const jump = route.kinds[i] === "sudden", dash = jump ? ' stroke-dasharray="9 5"' : "";
      picture += curve(leg, colour, 'stroke-width="2.4"' + dash);
      if (t > i) picture += curve(stretch(route, i, Math.min(t, i + 1)), colour, 'stroke-width="4"' + dash);
      const [before, middle, after] = jump ? [leg[1], { ...leg[2], V: (leg[1].V + leg[2].V) / 2 }, leg[2]] : leg.slice(29, 32);
      const [x0, y0] = point(before);
      const [x1, y1] = point(after);
      const angle = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
      if (Math.hypot(x1 - x0, y1 - y0) > 1) {
        picture += `<path transform="translate(${point(middle)}) rotate(${angle})" d="M-4 -5L6 0L-4 5Z" fill="${colour}"/>`;
      }
    }
    picture += route.states.map(dot).join("");
  }

  picture += `<path d="M${left} ${Y}H${X}V${base}" fill="none" stroke="${ink}" stroke-width="1.4" stroke-dasharray="4 4" opacity=".75"/>
    <circle cx="${X}" cy="${Y}" r="13" fill="${ink}" opacity=".17"/>
    <circle cx="${X}" cy="${Y}" r="5.5" fill="${ink}" stroke="var(--paper)" stroke-width="2"/>`;
  if (locus) {
    const tagX = X > right - 117 ? X - 116 : X + 12;
    const tagY = Y < top + 30 ? Y + 10 : Y - 34;
    picture += `<g transform="translate(${tagX} ${tagY})"><rect width="104" height="27" rx="5" fill="var(--paper)" stroke="${ink}"/>
      <g font-size="15" font-weight="600" fill="${ink}">${label(52, 19, pressureText(gas.P) + " " + pUnit)}</g></g>`;
  }
  return picture;
}

return {pressureMax, pressureText, chart};
})();
// labs/iso.js
const module51 = (() => {
// Orthographic projection towards (1,1,1). The projected unit vectors
// have length one and are 120° apart. World +z points up on the page.
const c = Math.sqrt(3) / 2;
const fmt = x => Number(x.toFixed(2));
const iso = (x, y, z) => [c * (x - y), (x + y) / 2 - z];
const isoPoint = (x, y, z) => iso(x, y, z).map(fmt).join(" ");
function isoPath(points, closed = false) {
  return "M" + points.map(p => isoPoint(...p)).join("L") + (closed ? "Z" : "");
}

const vectors = { x: [c, .5], y: [-c, .5], z: [0, -1] };
function isoPlane(axis, x = 0, y = 0, z = 0) {
  const [a,b] = axis;
  return `matrix(${vectors[a].join(" ")} ${vectors[b].join(" ")} ${isoPoint(x, y, z)})`;
}

// Each projected circle has semi-axes √(3/2) r and r/√2. Use two
// elliptical arcs so the repeated rims remain compact in SVG exports.
function isoRing(axis, x, y, z, r) {
  const [u,v] = iso(x,y,z);
  const degrees = { xy: 0, xz: 60, yz: -60 }[axis];
  const major = Math.sqrt(1.5)*r, minor = r/Math.SQRT2;
  const a = degrees*Math.PI/180, dx = major*Math.cos(a), dy = major*Math.sin(a);
  const arc = `A${fmt(major)} ${fmt(minor)} ${degrees} 0 1 `;
  const start = fmt(u-dx)+" "+fmt(v-dy);
  return `M${start}${arc}${fmt(u+dx)} ${fmt(v+dy)}${arc}${start}Z`;
}

return {iso, isoPoint, isoPath, isoPlane, isoRing};
})();
// labs/kit/run.js
const module52 = (() => {
// Adapted from QMKit demos/kit/run.js, MIT © 2026 Tony Yan. See THIRD_PARTY_NOTICES.md and tools/from-qmkit.mjs.
const { settle } = module6;

/** Random numbers from 0 up to 1 that are the same every time for the same seed (mulberry32). */
function randomFrom(seed) {
  let a = Math.floor(seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `new Run(demo, settings, { seed })`. The clock counts in the demo's own unit, `demo.clock.unit`: pairs, passes, turns.
 * With a seed, everything it does depends only on the settings, the seed and the time, however the time was cut into frames.
 * Without one, each start is another sample.
 */
class Run {
  #sim;
  #frame = null;
  constructor(demo, given = {}, { seed = null } = {}) {
    Object.assign(this, { demo, seed });
    this.params = settle(demo, given);
    this.reset();
  }
  /** Back to time 0. `sample` is the seed this start goes by, also where none was asked for: with it, anyone can have the same again. */
  reset() {
    this.sample = this.seed ?? Math.floor(Math.random() * 2 ** 32);
    this.close();
    this.#sim = this.demo.simulate(this.params, { random: randomFrom(this.sample) });
    this.#frame = null;
  }
  close() {
    this.#sim?.destroy?.();
  }
  get t() {
    return this.#sim.t;
  }
  /** Where the run stops, or Infinity. */
  get end() {
    return this.#sim.end ?? this.demo.clock.end ?? Infinity;
  }
  /** How far the clock goes in a second when it plays. */
  get pace() {
    return this.demo.clock.pace(this.params, this.#sim);
  }
  set(given) {
    const before = this.params;
    this.params = settle(this.demo, given, before);
    const changed = Object.keys(this.params).filter((k) => this.params[k] !== before[k]);
    if (changed.length) this.#frame = null;
    const deep = changed.filter((k) => !this.demo.params[k].look);
    if (!deep.length) return "look";
    if (this.#sim.set?.(this.params, deep)) return "kept";
    this.reset();
    return "fresh";
  }
  advance(by) {
    const to = Math.min(this.t + by, this.end);
    if (to > this.t) {
      this.#sim.advance(to - this.t);
      this.#frame = null;
    }
  }
  /** One of the demo's own steps on, a twentieth of the whole where it names none. */
  step(n = 1) {
    this.seek(this.t + n * stepOf(this.demo, this.end));
  }
  /** To a time, earlier or later. Going back starts again from 0, unless the simulation can go anywhere at once. */
  seek(t) {
    const to = Math.min(Math.max(t, 0), this.end);
    if (this.#sim.seek) {
      this.#sim.seek(to);
      this.#frame = null;
      return;
    }
    if (to < this.t) this.reset();
    this.advance(to - this.t);
  }
  /** What there is to draw and to read now, as plain data. */
  get frame() {
    return (this.#frame ??= this.#sim.frame());
  }
  /** The numbers behind the picture. */
  get readings() {
    return this.demo.readings(this.frame, this.params);
  }
}
const stepOf = (demo, end) => demo.clock.step ?? (Number.isFinite(end) ? end / 20 : 1);

return {randomFrom, Run, stepOf};
})();
// labs/particles.js
const module53 = (() => {
const { randomFrom } = module52;
const { R } = module46;

// Each canonical velocity component has variance k_B T/m = RT/M. Use a
// model molar mass of 0.040 kg/mol for the scale in m/s. Animation distances
// are in drawing units and the sample does not set the equilibrium pressure.
const thermalScale = T => Math.sqrt(R * T / 0.040);
const particleCount = n => Math.round(n * 68);

let random, tracks;
const angle = () => random() * 2 * Math.PI;
const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(angle());
const radius = 97;

function track(point, distance = 0, traversals = 0) {
  const vx = normal(), vz = normal();
  const direction = Math.atan2(vz, vx);
  // In the circular cross-section each reflection rotates the same chord.
  // Start uniformly in the disc, or project the current point onto the new
  // velocity and its normal when a particle changes direction.
  const r = point ? Math.hypot(point.x, point.z) : radius * Math.sqrt(random());
  const a = point ? Math.atan2(point.z, point.x) - direction : angle();
  const offset = r * Math.sin(a);
  const half = Math.sqrt(Math.max(Number.EPSILON, radius ** 2 - offset ** 2));
  return {
    x: point ? (point.x / radius + 1) / 2 : random(), y: point ? point.y : random(),
    distance, traversals, vx, vy: normal(), direction, speed: Math.hypot(vx, vz),
    offset, half, along: half + r * Math.cos(a), turn: 2 * Math.atan2(offset, half) - Math.PI,
  };
}

function resetParticles() {
  random = randomFrom(217);
  tracks = Array.from({ length: particleCount(2) }, () => track());
}
resetParticles();

function speeds({ n, T, dim }) {
  const scale = thermalScale(T);
  return tracks.slice(0, particleCount(n)).map(p => scale * Math.hypot(dim === 2 ? p.vx : p.speed, p.vy));
}

// A Poisson thermal bath redraws velocities at an illustrative rate of 1.25
// per playback second per particle. It does not model pairwise collisions.
function refresh({ n, dim }, distance, traversals, elapsed) {
  if (elapsed <= 0) return false;
  const probability = -Math.expm1(-1.25 * elapsed);
  let changed = false;
  for (let i = 0; i < particleCount(n); i++) {
    if (random() >= probability) continue;
    tracks[i] = track(position(i, dim, distance, traversals), distance, traversals);
    changed = true;
  }
  return changed;
}

const reflect = x => 1 - Math.abs(Math.abs(x % 2) - 1);

// At a fixed height the motion is specular. Count vertical traversals
// separately so that moving the piston never rewinds the particle clock.
function position(i, dim, distance, traversals) {
  const p = tracks[i];
  distance -= p.distance;
  const y = reflect(p.y + p.vy * (traversals - p.traversals));
  if (dim === 2) return { x: radius * (2 * reflect(p.x + p.vx * distance / (2 * radius)) - 1), y, z: 0 };
  const travel = p.along + p.speed * distance;
  const chord = 2 * p.half;
  const theta = p.direction + Math.floor(travel / chord) * p.turn;
  const along = travel % chord - p.half;
  const c = Math.cos(theta), s = Math.sin(theta);
  return { x: along * c - p.offset * s, y, z: along * s + p.offset * c };
}

return {thermalScale, particleCount, resetParticles, speeds, refresh, position};
})();
// labs/energy-bands.js
const module54 = (() => {
const { ink, soft, hot, label, round } = module8;

// The first law drawn on a cylinder. A band for Q enters or leaves at the base, a band
// for W at the piston, and a level beside the gas shows how much U has changed. All
// three count from the start of the path and have one scale, in units of the picture
// per joule: the widths of the bands and the height of the level.
const workTone = "var(--work)";
const storedTone = "var(--stored)";
// The page has these in labs/style.css, and slides and cards take them from here.
const energyColours = {
  dark: { work: "#b794f6", stored: "#56d0c8" },
  light: { work: "#7446c4", stored: "#00806b" },
};

const widest = 150, tallest = 168, foot = 250; // the widest band, the highest level, and the bottom of its column
const mid = 247; // the axis of the cylinder
const rungs = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

// The scale holds for all paths and every moment, so that nothing is redrawn to another
// scale while the path runs.
const scales = new WeakMap();
function energyScale({ path, both, hand }) {
  if (scales.has(path)) return scales.get(path);
  // A loop that has only begun is drawn as if it had PV to deal with.
  let peak = hand?.loop ? hand.start.P * hand.start.V : 0, low = 0, high = 0;
  for (const p of [path, ...both]) for (let i = 0; i <= 12 * p.kinds.length; i++) {
    const { Q, W, dU } = p.at(i / 12);
    peak = Math.max(peak, Math.abs(Q), Math.abs(W), Math.abs(dU));
    low = Math.min(low, dU);
    high = Math.max(high, dU);
  }
  peak ||= 1;
  const ten = 10 ** Math.floor(Math.log10(peak)), nice = ten * rungs.find(r => r * ten >= peak * (1 - 1e-12));
  const perJoule = Math.min(widest / nice, tallest / (high - low || 1));
  const found = { perJoule, low, high };
  scales.set(path, found);
  return found;
}

// 5000 J and the like, as long as it fits beside the base.
function ruler(perJoule) {
  const most = 62 / perJoule, ten = 10 ** Math.floor(Math.log10(most));
  return ten * [5, 2, 1].find(r => r * ten <= most);
}

function energyText(x) {
  const big = Math.abs(x) >= 1e6, size = Math.abs(big ? x / 1000 : x).toFixed(1);
  return (Number(size) === 0 ? "" : x < 0 ? "−" : "+") + size + (big ? " kJ" : " J");
}
// What the sign means, in words. Less than half of the last digit counts as nothing.
const way = (x, more, less, none) => Math.abs(x) < 0.05 ? none : x > 0 ? more : less;
const energyWords = ({ Q, W, dU }) => ({
  Q: way(Q, "Q went in", "Q went out", "Q"),
  W: way(W, "W done by the gas", "W done on the gas", "W"),
  dU: way(dU, "ΔU gained", "ΔU lost", "ΔU"),
});

// An arrow whose shaft is as wide as its energy. `tail` and `tip` are heights.
function band(left, right, tail, tip) {
  const neck = tip + (tip < tail ? 1 : -1) * Math.min(24, Math.max(11, 0.22 * (right - left)), 0.45 * Math.abs(tip - tail)), middle = (left + right) / 2;
  return `M${round(left)} ${round(tail)}V${round(neck)}H${round(left - 6)}L${round(middle)} ${round(tip)}L${round(right + 6)} ${round(neck)}H${round(right)}V${round(tail)}Z`;
}
const filled = (d, tone, name) => `<path class="${name}" d="${d}" fill="${tone}" fill-opacity=".78" stroke="${tone}" stroke-width="1.5" stroke-linejoin="round"/>`;
const dashed = (d, tone) => `<path class="other-path" d="${d}" fill="none" stroke="${tone}" stroke-width="1.6" stroke-dasharray="4 3" stroke-linejoin="round" opacity=".75"/>`;

const baseBand = (Q, px, base) => { const w = Math.abs(Q) * px, [tail, tip] = Q > 0 ? [base + 50, base] : [base, base + 50]; return band(mid - w / 2, mid + w / 2, tail, tip); };
// It stands right of the rod, and reaches behind it only when it has to.
const liftBand = (W, px, [x, y], reach) => { const w = Math.abs(W) * px, right = x + reach, high = Math.max(8, y - 62), [tail, tip] = W > 0 ? [y, high] : [high, y]; return band(right - w, right, tail, tip); };

/** The bands for one frame. `lid` is the point of the piston where W leaves, `reach` how
 * far the band may go to the right of it, and `base` the height just under the gas. */
function energyBands(frame, { lid, reach = 92, base = 292, labels = ["energy", "other", "gauges"], card = false }) {
  const { gas, other } = frame, { perJoule: px, low, high } = energyScale(frame);
  const words = energyWords(gas), named = labels.includes("energy"), compare = labels.includes("other") && other;
  const zero = foot + low * px, level = zero - gas.dU * px, seen = x => Math.abs(x) * px > 0.3;
  const total = compare && { Q: other.Q, W: other.W, dU: other.dU };
  const { mode, hint } = flowOf(frame);
  // What the heat does at this moment. The page and the slides show the one that fits.
  const now = (way, tone, head) => `<path class="flow-${way}" d="${[146, 160].map(x => `M${x} ${base + 4}v17${head}`).join("")}" fill="none" stroke="${tone}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  const bar = ruler(px);
  return `<g class="energy-bands" data-heat="${mode}" pointer-events="none">
    <desc id="heat-description">${describe(frame, words, hint)}</desc>
    ${frame.load ? loading(frame.load, lid) : ""}
    ${mode === "insulated" ? `<g stroke="currentColor" stroke-width="1.6" fill="none"><path d="M${mid - 84} ${base - 9}h168v7h-168Z"/><path d="${Array.from({ length: 21 }, (_, i) => `M${mid - 82 + 8 * i} ${base - 2}l6-7`).join("")}"/></g>` : ""}
    ${seen(gas.Q) ? filled(baseBand(gas.Q, px, base), hot, "band-heat") : ""}
    ${seen(gas.W) ? filled(liftBand(gas.W, px, lid, reach), workTone, "band-work") : ""}
    ${total && seen(total.Q) ? dashed(baseBand(total.Q, px, base), hot) : ""}
    ${total && seen(total.W) ? dashed(liftBand(total.W, px, lid, reach), workTone) : ""}
    <g class="energy-level"><rect x="114" y="${round(zero - high * px)}" width="22" height="${round(Math.max(2, (high - low) * px))}" rx="3" fill="var(--well)" stroke="${soft}" stroke-width="1.3"/>
      ${seen(gas.dU) ? `<rect class="band-stored" x="115" y="${round(Math.min(zero, level))}" width="20" height="${round(Math.abs(zero - level))}" fill="${storedTone}" fill-opacity=".8"/><path d="M118 ${round(level + (gas.dU > 0 ? 9 : -9))}l7 ${gas.dU > 0 ? -6 : 6} 7 ${gas.dU > 0 ? 6 : -6}" fill="none" stroke="var(--paper)" stroke-width="2.2" ${Math.abs(gas.dU) * px < 14 ? 'visibility="hidden"' : ""}/>` : ""}
      ${total ? `<path class="other-path" d="M109 ${round(zero - total.dU * px)}H141" stroke="${storedTone}" stroke-width="2" stroke-dasharray="4 3"/>` : ""}
      <path d="M110 ${round(zero)}H140" stroke="${ink}" stroke-width="1.8"/></g>
    ${card || !["in", "out", "none"].includes(mode) ? "" : now("in", hot, "m-5-12 5-5 5 5") + now("out", "var(--blue)", "m-5-5 5 5 5-5")}${!card && ["in", "out"].includes(mode) ? label(153, base + 36, frame.kind === "leaky" ? "leak" : "now", soft, 13) : ""}
    ${named ? `<g class="energy-names">
      ${label(26, 186, words.dU, storedTone, 14, "start")}${label(26, 204, energyText(gas.dU), ink, 14, "start")}
      ${label(342, 317, words.Q, hot, 16, "start")}${label(342, 336, energyText(gas.Q), ink, 16, "start")}
      ${label(362, 19, words.W, workTone, 15, "start")}${label(362, 38, energyText(gas.W), ink, 16, "start")}
      <path d="M12 ${base + 36}v6h${round(bar * px)}v-6" fill="none" stroke="${soft}" stroke-width="1.5"/>${label(round(18 + bar * px), base + 44, bar >= 1e6 ? bar / 1000 + " kJ" : bar + " J", soft, 13, "start")}
    </g>` : ""}</g>`;
}

// What rests on a free piston, left of its rod: four discs for the load at the start, and
// a heap where the load changes grain by grain.
function loading({ size, grains }, [x, y]) {
  const at = x - 47;
  if (grains) {
    const high = Math.min(54, 9 * Math.sqrt(4 * size)), wide = 12 + high / 2;
    return `<path class="load grains" d="M${round(at - wide)} ${round(y)}Q${round(at - wide / 3)} ${round(y - high * .55)} ${round(at)} ${round(y - high)}Q${round(at + wide / 3)} ${round(y - high * .55)} ${round(at + wide)} ${round(y)}A${round(wide)} ${round(wide * .3)} 0 0 1 ${round(at - wide)} ${round(y)}Z" style="fill:color-mix(in srgb,var(--ink) 34%,var(--paper))" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="${[[-.45, .1], [-.1, .3], [.3, .12], [.05, .6], [-.2, .05], [.55, .02]].map(([u, v]) => `M${round(at + u * wide)} ${round(y - v * high)}h.1`).join("")}" stroke="${ink}" stroke-width="2" stroke-linecap="round" opacity=".55"/>`;
  }
  const discs = Math.min(9, Math.max(1, Math.round(4 * size))), deep = 6;
  return `<g class="load" style="fill:color-mix(in srgb,var(--ink) 34%,var(--paper))" stroke="${ink}" stroke-width="1.3">${Array.from({ length: discs }, (_, i) => { const top = y - deep * (i + 1); return `<path d="M${round(at - 21)} ${round(top)}v${deep}a21 6 0 0 0 42 0v-${deep}"/><ellipse cx="${round(at)}" cy="${round(top)}" rx="21" ry="6"/>`; }).join("")}</g>`;
}

// What the heat does on the leg that is shown.
function flowOf({ path, kind, leg, t, hand, gas }) {
  if (kind === "leaky") {
    const by = hand.start.T - gas.T, still = Math.abs(by) < 0.005;
    return { mode: still ? "none" : by > 0 ? "in" : "out", hint: `Step ${leg + 1}, leaking walls, ${still ? "as warm as the room" : by > 0 ? "heat leaks in" : "heat leaks out"}` };
  }
  if (kind === "sudden") return { mode: "insulated", hint: `Step ${leg + 1}, the load changed at once, insulated` };
  if (!path.kinds.length) return { mode: "none", hint: "At the start" };
  if (t === path.kinds.length && path.kinds.length > 1) return { mode: "complete", hint: "End of the path" };
  const delta = kind === "adiabatic" ? 0 : path.states[leg + 1].Q - path.states[leg].Q;
  const mode = kind === "adiabatic" ? "insulated" : Math.abs(delta) < 0.05 ? "none" : delta > 0 ? "in" : "out";
  const says = { insulated: "insulated", none: "no heat", in: "heat goes in", out: "heat goes out" }[mode];
  return { mode, hint: `Leg ${leg + 1}, ${kind}, ${says}` };
}
const spoken = x => x.replace("+", "").replace("−", "").replace(" kJ", " kilojoules").replace(" J", " joules");
function describe({ gas, kind }, words, hint) {
  const say = (name, x, none) => words[name].length > 2 ? `${words[name]}: ${spoken(energyText(x))}` : none;
  return `${hint}.${kind === "isochoric" ? " The piston is locked." : ""} Since the start: ${say("Q", gas.Q, "Q is zero")}, ${say("W", gas.W, "W is zero")}, ${say("dU", gas.dU, "ΔU is zero")}.`;
}

return {workTone, storedTone, energyColours, energyScale, energyText, energyWords, energyBands};
})();
// labs/chamber.js
const module55 = (() => {
const { iso, isoPlane, isoRing } = module51;
const { position, particleCount } = module53;
const { units } = module49;
const { pressureText } = module50;
const { energyBands } = module54;

// Orthographic projection. The depth of a circular rim is 17 units for a
// radius of 102. The scale reads the height at the side of the piston.
const bottom = 265;
const centre = 247;
const heightFor = (V, capacity) => bottom - 185 * V / capacity;
// Full scale and major tick interval, with four to six divisions even
// when the adiabatic expansion spans several hundred litres.
const carnotScales = new Map([
  [40, 10], [50, 10], [60, 10], [80, 20], [100, 20], [125, 25],
  [150, 25], [200, 50], [250, 50], [300, 50], [400, 100], [500, 100],
]);

function carnotCapacity(maximum) {
  // Leave the upper tenth of the ruler clear of the moving reading.
  for (const capacity of carnotScales.keys()) {
    if (maximum <= 0.9 * capacity) return capacity;
  }
  throw new RangeError("Carnot stroke exceeds the chamber scale");
}

// At the most compressed Carnot corner the projected gap can be only 4 px.
const inset = ({ gas, capacity }) => Math.min(4, (bottom - heightFor(gas.V, capacity)) / 3);
const travelHeight = frame => bottom - heightFor(frame.gas.V, frame.capacity) - 2 * inset(frame);

function dial(P, unit, port = "M78 206V260H145", at = "78 158") {
  // Fix the dial from 0.1 to 10⁶ in the indicated units. Each major mark
  // is a decade, so resizing the plot never sends the needle backwards.
  const angle = exponent => -105 + 30 * (exponent + 1);
  const ticks = Array.from({ length: 22 }, (_, i) =>
    `<path transform="rotate(${angle(i / 3 - 1)})" d="M0 -41v${i % 3 ? 4 : 8}"/>`);
  return `<path d="${port}" fill="none" stroke="currentColor" stroke-width="2"/>
    <g transform="translate(${at})" text-anchor="middle">
      <circle r="48" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
      <g stroke="currentColor" stroke-width="1.5">${ticks.join("")}</g>
      <path transform="rotate(${angle(Math.log10(P))})" d="M0 0V-31" stroke="var(--accent)" stroke-width="3"/>
      <circle r="4" fill="var(--accent)"/>
      <text y="23" fill="var(--ink)" font-size="16">${pressureText(P)}</text>
      <text y="38" fill="currentColor" font-size="13">${unit} · log</text>
    </g>`;
}

function scale(capacity, V, y, unit, project = y => y, edge = 350) {
  const step = carnotScales.get(capacity) ?? 5;
  const range = carnotScales.has(capacity)
    ? `<text class="chamber-range" x="363" y="31" font-size="16" fill="currentColor">Scale 0–${capacity} ${unit}</text>`
    : "";
  const marks = [];
  for (let v = 0; v <= capacity; v += step) {
    const yy = project(heightFor(v, capacity));
    if (Math.abs(yy - y) < 18) continue;
    marks.push(`<path d="M363 ${yy}h10" stroke="currentColor"/>
      <text x="381" y="${yy + 5}">${v}</text>`);
  }
  return `${range}<g font-size="14" fill="currentColor">${marks.join("")}</g>
    <path d="M${edge} ${y}H386" stroke="var(--accent)" stroke-width="2"/>
    <text x="394" y="${y + 5}" font-size="16" fill="var(--accent)">${V.toFixed(1)} ${unit}</text>`;
}

function handle(movable, locked, depth = false) {
  const grip = locked
    ? `<path d="M-5 -44v-4a5 5 0 0 1 10 0v4" fill="none" stroke="currentColor" stroke-width="2.5"/>
       <rect x="-8" y="-45" width="16" height="12" rx="2" fill="currentColor"/>`
    : `<path d="M-5 -47l5 -5 5 5m-10 8l5 5 5 -5" stroke="currentColor" stroke-width="2" fill="none"/>`;
  const rod = depth ? "M0 -8V-64M-18 -74L18 -54" : "M0 -10V-65M-36 -65H36";
  return `<g class="${locked ? "handle locked" : "handle"}" color="${locked ? "var(--mid)" : "var(--ink)"}">
    <path d="${rod}" stroke="currentColor" stroke-width="6"/>
    ${movable || locked ? `<circle cy="-43" r="16" fill="var(--paper)" stroke="currentColor" stroke-width="2"/>${grip}` : ""}
    ${movable && !locked ? `<rect x="-88" y="-76" width="176" height="94" fill="none" pointer-events="all"/>` : ""}
  </g>`;
}

function piston(y, movable, round, locked) {
  return `<g id="piston" transform="translate(0 ${y})" fill="var(--ink)">
    <rect class="piston-face" x="-102" y="-10" width="204" height="10"/>
    ${round ? `<ellipse rx="102" ry="17"/>
      <ellipse cy="-10" rx="101" ry="17" fill="var(--trough)" stroke="var(--ink)" stroke-width="2"/>
      <ellipse cy="-10" rx="10" ry="3"/>` : ""}
    ${handle(movable, locked)}
  </g>`;
}

// In the isometric cutaway the gas disc has world radius 72. Its
// projected lower rim is at y ≈ 276. A planar gas stays in the xz plane.
const baseY = 225;
const isoHeight = y => baseY - (bottom-y)*.78;
function particleProjection(i, frame, distance, traversals, front = false, isometric = false) {
  const { x, y, z } = position(i, frame.gas.dim, distance, traversals);
  const level = bottom - inset(frame) - travelHeight(frame)*y;
  const [u,v] = isometric ? iso(.7*x,.7*z, -isoHeight(level)) : [x,level + (front ? 0 : z/6)];
  const opacity = frame.gas.dim === 2 ? 1 : .75 + (isometric ? (x+z)/Math.SQRT2 : z)/400;
  return { transform: `translate(${u.toFixed(2)} ${v.toFixed(2)})`, opacity: opacity.toFixed(2) };
}

function moveParticles(group, frame, distance, traversals, front = false, isometric = false, scene) {
  for (let i = 0; i < group.children.length; i++) {
    const { transform, opacity } = scene ? scene.particle(i,distance,traversals) : particleProjection(i, frame, distance, traversals, front, isometric);
    const dot = group.children[i];
    dot.setAttribute("transform", transform);
    if (frame.gas.dim === 3) dot.setAttribute("opacity", opacity);
  }
}

function isoChamber(y, round, particles, movable, locked) {
  const h = isoHeight(y);
  const ring = (level, r = 72) => isoRing("xy",0,0,-level,r);
  const space = round ? `<path d="${ring(60)}" fill="none" stroke="var(--edge)" stroke-width="1.6"/>
    <path d="${ring(baseY)}" fill="var(--well)" stroke="var(--soft)" stroke-width="1.5" stroke-dasharray="5 4"/>
    <rect class="gas-space" x="-88" y="${h}" width="176" height="${baseY-h}" fill="var(--well)" fill-opacity=".65"/>
    <path d="M-88.18 60V225A88.18 50.91 0 0 0 88.18 225V60" fill="none" stroke="var(--ink)" stroke-width="2.3"/>`
    : `<g transform="${isoPlane("xz")}">
        <rect class="gas-space" x="-71" y="-${baseY}" width="142" height="${baseY-h}" fill="var(--well)"/>
        <path d="M-72 -43V-${baseY}H72V-43" stroke="var(--ink)" fill="none" stroke-width="2"/>
      </g>`;
  // The transparent disc keeps particles visible near maximum compression.
  // Draw the grip last, in screen coordinates, for an undistorted touch target.
  const face = round ? `<ellipse cy="-8" rx="86.96" ry="50.2" stroke="var(--ink)" stroke-width="2" fill="var(--paper)" fill-opacity=".13"/>
      <path d="M-86.96 -8a86.96 50.2 0 0 0 173.92 0v8a86.96 50.2 0 0 1 -173.92 0Z"/>
      <rect class="piston-face" x="-9" y="-11" width="18" height="6" rx="3"/>`
    : `<rect class="piston-face" transform="${isoPlane("xz")}" x="-71" width="142" height="8"/>`;
  return `${space}${particles}
    <g id="piston" transform="translate(0 ${h})" fill="var(--ink)">
      ${face}
      ${handle(movable, locked, true)}
    </g>`;
}

function contact({ gas, kind, leg, path, t, depth, front }) {
  const count = path.kinds.length;
  const complete = count > 1 && t === count;
  const start = path.states[leg].Q;
  // Use the leg endpoints for direction, even at its start. At cycle closure
  // rounding the net Q to W can leave a tiny residual on the last adiabat.
  const delta = kind === "adiabatic" ? 0 : path.states[leg + 1].Q - start;
  const mode = complete ? "complete" : kind === "adiabatic" ? "insulated"
    : !delta ? "none" : delta > 0 ? "in" : "out";
  const label = { complete: "Net heat", insulated: "Insulated", none: "No heat", in: "Heat in", out: "Heat out" }[mode];
  const colour = mode === "in" ? "var(--accent)" : mode === "out" ? "var(--blue)" : "currentColor";
  const q = complete ? gas.Q : delta ? gas.Q - start : 0;
  const amount = (q > 0 ? "+" : q < 0 ? "−" : "") + Math.abs(q).toFixed(1) + " J";
  const legLabel = count > 1 && !complete ? ` · leg ${leg + 1}` : "";
  const locked = kind === "isochoric" ? "Piston locked. " : "";
  const base = gas.dim === 3 && !front ? depth ? 277 : 285 : 268;
  // Keep the arrows vertical along the sloping edge of the plane or
  // the elliptical front of the cylinder's base.
  const planar = depth && gas.dim === 2;
  const seat = planar ? `matrix(.7423 .4286 0 1 ${centre} ${baseY})`
    : `translate(${centre} ${base})`;
  function arrows(sign) {
    return [34,69].map(r => {
      const x = sign*r;
      const [u, v] = planar ? iso(x*72/84,0,-baseY)
        : [x, depth ? baseY + Math.sqrt(72**2/2 - x*x/3) : base];
      return `M${centre+u} ${v+4}` + (sign > 0 ? "v17m-5-12 5-5 5 5" : "v17m-5-5 5 5 5-5");
    }).join("");
  }
  const apparatus = mode === "insulated" ? `
    <g transform="${seat}" stroke="currentColor" stroke-width="2" fill="none">
      <path d="M-84 5H84V21H-84Z"/>
      <path d="${Array.from({ length: 13 }, (_, i) => `M${-82 + i * 12} 21l16-16`).join("")}"/>
    </g>` : complete ? "" : `
    <g stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path class="flow-in" stroke="var(--accent)" d="${arrows(1)}"/>
      <path class="flow-out" stroke="var(--blue)" d="${arrows(-1)}"/>
    </g>`;
  return `<g data-heat="${mode}" text-anchor="middle">
    <desc id="heat-description">${locked}${label}${legLabel}, ${amount}.</desc>
    <text x="78" y="35" font-size="18" font-weight="600" fill="var(--ink)">${gas.T.toFixed(1)} K</text>
    <g fill="${colour}" font-size="17">
      <text class="direction" x="78" y="63" font-weight="500">${label}<tspan font-size="14">${legLabel}</tspan></text>
      <text class="reference" x="78" y="63">${count === 1 ? "Net heat" : "Leg " + (leg + 1) + " heat"}</text>
      <text x="78" y="84">${amount}</text>
    </g>
    ${apparatus}
  </g>`;
}

// The first-law lab writes its own energies, and has its dial further up for them.
const ownDial = "54 110";
const ownPort = end => "M22 146V258H"+end;
const gasHeat = T => `<text x="54" y="35" text-anchor="middle" font-size="18" font-weight="600" fill="var(--ink)">${T.toFixed(1)} K</text>`;

function chamber(frame, movable) {
  const { gas: { P, V, n, T, dim }, capacity, both, labels } = frame;
  const { unit, pUnit } = units(dim);
  const y = heightFor(V, capacity);
  const round = dim === 3 && !frame.front, locked = frame.kind === "isochoric" && !movable;
  const gauges = !labels || labels.includes("gauges");
  const particles = `<g id="particles" fill="var(--particle)">${`<circle r="${Math.min(2.9, inset(frame) * 0.8)}"/>`.repeat(particleCount(n))}</g>`;
  if (frame.depth) {
    // Read the lower face at the right rim of a disc or end of a line.
    const [edge, offset] = round ? [88.18, 0] : iso(72,0,0);
    const project = level => isoHeight(level) + offset;
    const port = both ? round ? ownPort(centre-67) : `M22 146V258H150V${baseY-offset-1}H${centre-edge}` : `M126 158H142V${baseY-offset-1}H${centre-edge}`;
    return `${gauges ? dial(P,pUnit,port,both ? ownDial : undefined) : ""}
      <g transform="translate(${centre} 0)">${isoChamber(y,round,particles,movable,locked)}</g>
      ${gauges ? scale(capacity,V,project(y),unit,project,centre+edge) : ""}${both ? (gauges ? gasHeat(T) : "") + energyBands(frame,{ lid:[centre,isoHeight(y)-10], reach:round ? 74 : 62, labels }) : contact(frame)}`;
  }
  return `${gauges ? dial(P, pUnit, both ? ownPort(145) : undefined, both ? ownDial : undefined) : ""}
    <g transform="translate(${centre} 0)">
      <rect class="gas-space" x="-102" y="${y}" width="204" height="${bottom - y}" fill="var(--well)"/>
      ${round ? `<ellipse cy="50" rx="102" ry="17" fill="none" stroke="var(--soft)" stroke-width="1.6"/>
        <ellipse cy="${bottom}" rx="102" ry="17" fill="var(--well)" stroke="var(--edge)" stroke-width="1.5" stroke-dasharray="5 4"/>` : ""}
      ${particles}
      ${piston(y, movable, round, locked)}
      <path d="M-102 50V${bottom}${round ? "a102 17 0 0 0 204 0" : "H102"}V50" fill="none" stroke="var(--ink)" stroke-width="2.5"/>
    </g>
    ${gauges ? scale(capacity, V, y, unit) : ""}
    ${both ? (gauges ? gasHeat(T) : "") + energyBands(frame, { lid: [centre, y - 12], labels, card: frame.card }) : contact(frame)}`;
}

return {heightFor, carnotCapacity, travelHeight, dial, scale, isoHeight, particleProjection, moveParticles, ownDial, ownPort, gasHeat, chamber};
})();
// labs/energy-card.js
const module56 = (() => {
const { chart } = module50;
const { chamber } = module55;

// One picture with the cylinder and its plot, for the card in the gallery and for clips.
// It is read at the size of a stamp, so it has no numbers, gauge or scale.
const across = .6, down = .96;
// The plot is squeezed to fit beside the cylinder. Its dots stay round.
const plot = frame => chart(frame).replace(/<text[\s\S]*?<\/text>/g, "")
  .replace(/<circle ([^>]*?)\br="([\d.]+)"/g, (_, more, r) => `<ellipse ${more}rx="${(.9 * r / across).toFixed(2)}" ry="${(.9 * r / down).toFixed(2)}"`);
function energyCard(frame) {
  return `<g class="energy-card"><g transform="translate(-93 -22) scale(.95)">${chamber({ ...frame, camera: undefined, labels: [], card: true }, false)}</g>
    <g class="card-plot" transform="translate(206 6) scale(${across} ${down})">${plot(frame)}</g></g>`;
}

return {energyCard};
})();
// labs/energy-chart.js
const module57 = (() => {
const { axes } = module9;
const { ink, soft, hot, label, round } = module8;
const { energyText, workTone, storedTone } = module54;

// Q, W and ΔU along the path, in joules since its start. The other path is dashed.
const energyLines = [["Q", hot], ["W", workTone], ["dU", storedTone]];
const sign = { Q: "Q", W: "W", dU: "ΔU" };
const along = path => Array.from({ length: 1 + 40 * path.kinds.length }, (_, i) => i / 40);

// Round numbers for the scale, zero among them.
function rounds(low, high) {
  const rough = (high - low) / 5 || 1, ten = 10 ** Math.floor(Math.log10(rough)), step = ten * [1, 2, 2.5, 5, 10].find(r => r * ten >= rough);
  const first = Math.floor(low / step), last = Math.ceil(high / step);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

// Names at the right end of the lines, pushed apart where they would touch.
function apart(list, gap, low, high) {
  const sorted = list.toSorted((a, b) => a.y - b.y);
  sorted.forEach((it, i) => { it.y = Math.max(it.y, low, i ? sorted[i - 1].y + gap : low); });
  for (let i = sorted.length - 1; i >= 0; i--) sorted[i].y = Math.min(sorted[i].y, high - gap * (sorted.length - 1 - i));
  return sorted;
}

function energyChart({ path, other, gas, t, pointer }) {
  const end = Math.max(1, path.kinds.length), rows = along(path), others = other ? along(other).filter(at => at <= end) : [];
  const all = [path, ...(other ? [other] : [])].flatMap(p => p.states.concat([0.5, 1.5].filter(at => at < p.kinds.length).map(p.at))).flatMap(s => [s.Q, s.W, s.dU]);
  // A path that goes nowhere has no energies to scale by, and its zeros still need a place.
  const still = all.every(x => Math.abs(x) < 0.05), low = still ? -1 : Math.min(0, ...all), ticks = rounds(low, still ? 1 : Math.max(0, ...all));
  const plot = axes({ x: [0, end * 1.12], y: [ticks[0], ticks.at(-1)], yticks: ticks, xlabel: "Legs of the path", ylabel: "Energy (J)",
    xticks: Array.from({ length: end + 1 }, (_, i) => i).filter(i => end <= 10 || i % Math.ceil(end / 10) === 0) });
  const lines = (p, at, width, more) => energyLines.map(([key, tone]) => plot.curve(at.map(t => [t, p.at(t)[key]]), tone, width, more)).join("");
  const read = pointer == null ? null : Math.min(path.kinds.length, Math.max(0, (pointer - plot.x(0)) / (plot.x(1) - plot.x(0))));
  const shown = read == null ? gas : path.at(read), place = plot.x(read ?? t);
  const last = path.states.at(-1);
  const ends = apart(energyLines.map(([key, tone]) => ({ key, tone, y: plot.y(last[key]) + 5 })), 17, 40, 262);
  const left = place > 330, lane = left ? place - 10 : place + 10;
  const tags = read == null ? "" : `<g class="cursor" pointer-events="none"><path d="M${round(place)} 40V258" stroke="${ink}" stroke-width="1.2"/>
    ${apart(energyLines.map(([key, tone]) => ({ key, tone, y: plot.y(shown[key]) - 8 })), 19, 54, 252).map(({ key, tone, y }) =>
      `<text x="${round(lane)}" y="${round(y)}" text-anchor="${left ? "end" : "start"}" font-size="15" font-weight="600" fill="${ink}" stroke="var(--paper)" stroke-width="5" stroke-linejoin="round" paint-order="stroke"><tspan fill="${tone}">${sign[key]}</tspan> ${energyText(shown[key])}</text>`).join("")}</g>`;
  return `${plot.grid}${low < 0 ? `<path d="M${plot.x(0)} ${plot.y(0)}H489" stroke="var(--edge)" stroke-width="1.4"/>` : ""}
    <g opacity=".7">${others.length ? lines(other, others, 1.8, 'stroke-dasharray="6 5"') : ""}</g>
    ${path.kinds.length ? lines(path, rows, 2.4) : ""}
    ${path.kinds.length ? ends.map(({ key, tone, y }) => label(round(plot.x(end) + 9), round(y), sign[key], tone, 16, "start")).join("") : ""}
    ${read == null ? `<path d="M${round(place)} 40V258" stroke="${soft}" stroke-width="1.3" stroke-dasharray="4 4"/>` : ""}
    ${energyLines.map(([key, tone]) => plot.dot(read ?? t, shown[key], tone, 5)).join("")}${tags}`;
}

return {energyLines, energyChart};
})();
// js/engine.js
const module58 = (() => {
const { R } = module46;

// Air-standard closed cycle. Ideal diatomic air with three translational
// and two rotational degrees of freedom gives Cv = 5nR/2 and γ = 7/5.
// 1 kPa·L = 1 J. Choose a fixed charge at bottom dead centre (BDC).
const gamma = 1.4;
const P1 = 100, V1 = 0.5, T1 = 300;
const n = P1 * V1 / (R * T1);
const Cv = n * R / (gamma - 1), Cp = Cv + n * R;
const turn = 2 * Math.PI, rod = 3.5; // connecting rod in crank radii
const initialRpm = 1800;

// θ runs from BDC (0) to top dead centre (π) and back (2π).
// The crank pin's axial coordinate is cos θ. The rod's axial projection
// is √(rod² − sin²θ). The piston moves through two crank radii.
function stroke(angle) {
  return (1 + Math.cos(angle) + rod - Math.sqrt(rod ** 2 - Math.sin(angle) ** 2)) / 2;
}

// Invert stroke on the expansion half-turn using the cosine rule.
function expansionAngle(fraction) {
  const distance = rod + 1 - 2 * fraction;
  return turn - Math.acos((rod ** 2 - 1 - distance ** 2) / (2 * distance));
}

// Compression always takes energy from the wheel. During expansion a
// stationary point of K occurs when (P − P₁)dV/dθ equals the load torque.
// Bracket the crossings, then refine each by bisection in path position.
function speedLimits(at, swept, torque, start) {
  function surplus(t) {
    const { angle, P } = at(t);
    const s = Math.sin(angle);
    const slope = -s * (1 - Math.cos(angle) / Math.sqrt(rod ** 2 - s ** 2)) / 2;
    return (P - P1) * swept * slope - torque;
  }
  const speeds = [initialRpm, at(start).rpm];
  let positive = false;
  for (let i = 1; i <= 32; i++) {
    let lo = start + (3 - start) * (i - 1) / 32;
    let hi = start + (3 - start) * i / 32;
    if ((surplus(hi) > 0) === positive) continue;
    for (let j = 0; j < 36; j++) {
      const mid = (lo + hi) / 2;
      if ((surplus(mid) > 0) === positive) lo = mid;
      else hi = mid;
    }
    speeds.push(at(hi).rpm);
    positive = !positive;
  }
  return { minRpm: Math.min(...speeds), maxRpm: Math.max(...speeds) };
}

/** Ideal Otto or Diesel cycle. Heat into the charge and work done by it
 * are positive. One closed cycle takes a single revolution. There is no
 * gas exchange, friction or reciprocating mass. Playback advances in legs,
 * stretching instantaneous constant-volume transfers at dead centres. */
function engineCycle({ cycle = "otto", compression = 10, heat = 750, inertia = 0.08 } = {}) {
  if (cycle !== "otto" && cycle !== "diesel") throw new RangeError("Expected an Otto or Diesel cycle");
  for (const [name, value, min, max] of [
    ["Compression ratio", compression, 6, 20], ["Heat input (J)", heat, 300, 900],
    ["Flywheel inertia (kg m²)", inertia, 0.04, 0.20],
  ]) {
    if (!Number.isFinite(value) || value < min || value > max) throw new RangeError(name + " out of range");
  }
  const diesel = cycle === "diesel";
  const kinds = ["adiabatic", diesel ? "isobaric" : "isochoric", "adiabatic", "isochoric"];

  // TV^(γ−1) is constant on each adiabat. Heat addition raises T by
  // Q/Cp at fixed P (V ∝ T) or Q/Cv at fixed V. Rejection is at fixed V.
  const V2 = V1 / compression, swept = V1 - V2;
  const T2 = T1 * compression ** (gamma - 1);
  const T3 = T2 + heat / (diesel ? Cp : Cv);
  const cutoff = diesel ? T3 / T2 : 1;
  const V3 = V2 * cutoff;
  const endHeat = diesel ? expansionAngle((V3 - V2) / swept) : Math.PI;
  const T4 = T3 * (V3 / V1) ** (gamma - 1);
  const W = heat - Cv * (T4 - T1);

  // Constant resisting torque takes out the net work over one revolution.
  // The underside of the piston displaces atmosphere at P₁. Both the
  // atmosphere work and the change in wheel energy vanish over a cycle.
  const torque = W / turn;
  const initialK = inertia * (turn * initialRpm / 60) ** 2 / 2;
  function state(angle, V, T, Q) {
    const dU = Cv * (T - T1);
    const work = Q - dU;
    const loadWork = W * (angle / turn);
    const atmosphereWork = P1 * (V - V1);
    const kinetic = initialK + (work - loadWork - atmosphereWork);
    if (kinetic <= 0) throw new RangeError("The flywheel stalled");
    const rpm = initialRpm * Math.sqrt(kinetic / initialK);
    return { angle, V, T, n, dim: 3, model: "ideal", a: 0, b: 0, P: n * R * T / V, U: Cv * T, dU, Q, W: work,
      loadWork, atmosphereWork, kinetic, rpm };
  }
  const states = [
    state(0, V1, T1, 0),
    state(Math.PI, V2, T2, 0),
    state(endHeat, V3, T3, heat),
    state(turn, V1, T4, heat),
    state(turn, V1, T1, W),
  ];

  // Advance uniformly in angle on moving strokes, in T on isochores.
  // This parameter is a teaching timeline, independent of the inferred rpm.
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the cycle");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t), fraction = t - i;
    const a = states[i], b = states[i + 1];
    if (kinds[i] === "isochoric") {
      const T = a.T + fraction * (b.T - a.T);
      return state(a.angle, a.V, T, a.Q + Cv * (T - a.T));
    }
    const angle = a.angle + fraction * (b.angle - a.angle);
    const V = V2 + swept * stroke(angle);
    if (kinds[i] === "isobaric") {
      const T = T2 * V / V2;
      return state(angle, V, T, Cp * (T - T2));
    }
    return state(angle, V, a.T * (a.V / V) ** (gamma - 1), a.Q);
  }
  return { states, kinds, at, cycle, compression, heat, inertia, gamma, cutoff,
    W, Q: W, dU: 0, efficiency: W / heat, torque, ...speedLimits(at, swept, torque, diesel ? 1 : 2) };
}

return {engineCycle};
})();
// js/contact.js
const module59 = (() => {
const { R } = module46;

// Two closed, rigid cells, each internally equilibrated. The pair is isolated.
// For a classical monatomic ideal gas with d translational degrees
// of freedom, U = C T and C = d n R / 2 at fixed area or volume.
// Representative molar masses in kg/mol (NIST Chemistry WebBook, He and Ar).
const helium = .004002602, argon = .039948;
const kB = 1.380649e-2; // exact SI Boltzmann constant in zJ/K

function initial({ ta = 600, tb = 300, na = 1, nb = 2, dim = 3 } = {}) {
  // The shared dimension selector supplies strings. The numerical API
  // also accepts the corresponding integer.
  if (dim === "2" || dim === "3") dim = Number(dim);
  if (dim !== 2 && dim !== 3) throw new RangeError("Gas dimension must be 2 or 3");
  for (const [x, lo, hi] of [[ta,150,900],[tb,150,900],[na,.5,4],[nb,.5,4]]) {
    if (!Number.isFinite(x) || x < lo || x > hi) throw new RangeError("Outside the thermal contact settings");
  }
  const c = dim * R / 2;
  return { ta, tb, na, nb, dim, ca: c * na, cb: c * nb };
}

// At fixed area or volume and amount, integrating dS = dU/T gives Cv ln(T/T₀).
// With nearly equal temperatures the two first-order terms almost cancel.
// Combine them algebraically, then add the series for ln(1+x) − x.
function remainder(x) {
  return x*x * (-1/2 + x * (1/3 + x * (-1/4 + x * (1/5 - x/6))));
}

function entropy({ ta, tb, ca, cb }, q) {
  const ua = ca * ta, ub = cb * tb;
  if (!Number.isFinite(q) || q >= ua || q <= -ub) throw new RangeError("Both temperatures must stay positive");
  if (q === 0) return { dsa: 0, dsb: 0, ds: 0 };
  const a = -q / ua, b = q / ub;
  const dsa = ca * (a < -.5 ? Math.log((ua-q) / ua) : Math.log1p(a));
  const dsb = cb * (b < -.5 ? Math.log((ub+q) / ub) : Math.log1p(b));
  const ds = Math.max(Math.abs(a), Math.abs(b)) < .001
    ? q * (ta - tb) / (ta * tb) + ca * remainder(a) + cb * remainder(b)
    : dsa + dsb;
  return { dsa, dsb, ds };
}

/** Total entropy change (J/K) at any admissible energy split, including
 * hypothetical states beyond equilibrium. Positive q (J) goes from A to B. */
function entropyAt(settings, q) {
  return entropy(initial(settings), q).ds;
}

/** f is the fraction of the heat required to reach equilibrium, not time.
 * Settings are initial temperatures (K), amounts (mol) and dim (2 or 3). Returned ta and
 * tb are current temperatures. Energies and heat are in J, capacities in J/K. */
function contact(settings, f = 0) {
  if (!Number.isFinite(f) || f < 0 || f > 1) throw new RangeError("Outside the thermal contact path");
  const start = initial(settings);
  const { na, nb, ca, cb, dim } = start;
  // At the entropy maximum, dS/dq = 1/Tb − 1/Ta = 0 and total U is fixed.
  const gap = start.ta - start.tb;
  const eq = start.ta - gap * nb / (na + nb);
  const qEq = ca * gap * nb / (na + nb);
  const q = f === 0 ? 0 : f * qEq;
  const ta = f === 1 ? eq : start.ta - q / ca;
  const tb = f === 1 ? eq : start.tb + q / cb;
  return { ta, tb, na, nb, dim, ca, cb, eq, q, qEq, ua: ca * ta, ub: cb * tb,
    ...entropy(start, q),
    // RMS speeds (m/s) and mean translational kinetic energies per atom (zJ).
    va: Math.sqrt(dim * R * ta / helium), vb: Math.sqrt(dim * R * tb / argon),
    ka: dim / 2 * kB * ta, kb: dim / 2 * kB * tb };
}

return {entropyAt, contact};
})();
// labs/contact-values.js
const module60 = (() => {
// Resolve close approaches to equilibrium without labelling a small positive
// entropy gain as zero. Keep the same precision on both sides of a comparison.
function pair(a,b,digits=1) {
  while (a!==b && digits<9 && a.toFixed(digits)===b.toFixed(digits)) digits++;
  return [a.toFixed(digits),b.toFixed(digits)];
}

function small(value,digits=3) {
  const rounded = value.toFixed(digits);
  return (value && +rounded===0 ? value.toPrecision(2) : rounded).replace("-","−");
}

// Show enough places on both cells to resolve a small net entropy gain.
// The balance itself always uses the unrounded values.
function signedEntropy(change,total) {
  const digits = total>0 ? Math.min(9,Math.max(3,-Math.floor(Math.log10(total)))) : 3;
  return (change>0 ? "+" : "") + small(change,digits) + " J/K";
}

return {pair, small, signedEntropy};
})();
// labs/colour.js
const module61 = (() => {
const { temperatureAt, temperatureChange, temperatureRange, travel } = module47;
const { blackbodyRGB } = module35;

// A fixed false-colour scale keeps the same temperature comparable between
// experiments. Log spacing leaves room for the most common range (100–1500 K)
// as well as hotter states reached during compression or expansion.
const stops = [
  // kelvin, dark background, light background
  [3,    [166, 100, 250], [93, 30, 148]],
  [25,   [153, 130, 255], [91, 60, 177]],
  [100,  [85,  143, 255], [35, 84, 190]],
  [200,  [72,  193, 255], [0, 108, 171]],
  [300,  [85,  219, 203], [0, 117, 111]],
  [500,  [255, 211, 105], [159, 101, 0]],
  [900,  [255, 141, 68],  [187, 73, 14]],
  [1500, [255, 98,  76],  [185, 44, 34]],
  [3000, [255, 88,  120], [169, 25, 69]],
  [10000, [255, 149, 201], [143, 20, 95]],
  [40000, [255, 189, 225], [125, 23, 99]],
  [300000, [255, 220, 240], [99, 12, 74]],
];

function thermalRGB(T, light = false) {
  const i = stops.findIndex(([k]) => k >= T);
  const palette = light ? 2 : 1;
  if (i <= 0) return stops.at(i)[palette];
  const a = stops[i - 1], b = stops[i];
  const f = Math.log(T / a[0]) / Math.log(b[0] / a[0]);
  return a[palette].map((v, j) => Math.round(v + f * (b[palette][j] - v)));
}

function particleRGB(T, colour, light) {
  return colour === "blackbody" ? blackbodyRGB(T) : thermalRGB(T, light);
}

// At fixed path position, change the bath at the nearer Carnot corner.
// Elsewhere the fixed-volume gas has its own final temperature control.
function temperatureKey({ params, frame, t }) {
  if ("hot" in params) return frame.path.states[Math.round(t)].T === params.hot ? "hot" : "cold";
  return params.kind === "isochoric" ? "finalT" : "startT";
}

// Sample the actual path for the gradient, including the nonlinear adiabats.
function temperatureScale(run, light) {
  const { demo, params, t } = run;
  const key = temperatureKey(run);
  const range = temperatureRange(run, key);
  const samples = Array.from({ length: 49 }, (_, i) => {
    const value = temperatureAt(travel * i / 48, range);
    const preview = demo.simulate({ ...params, ...temperatureChange(params, key, value) });
    preview.seek(t);
    return preview.frame().gas.T;
  });
  const points = samples.map(T => `rgb(${particleRGB(T, params.colour, light)})`);
  return { key, ...range, low: samples[0], high: samples.at(-1),
    gradient: `linear-gradient(to right, ${points.join(", ")})` };
}

// The gas temperature at both ends of that control, at any time on the path.
function temperatureEnds(run) {
  const key = temperatureKey(run), { min, max } = temperatureRange(run, key);
  const ends = [min, max].map(value => run.demo.simulate({ ...run.params, ...temperatureChange(run.params, key, value) }));
  return t => ends.map(end => { end.seek(t); return end.frame().gas.T; });
}

// Find the nearest available setting for a reference colour. The gas temperature
// increases with the linked control even between reservoir contacts.
function referenceSetting(run, target) {
  const key = temperatureKey(run);
  const { min, max, step } = temperatureRange(run, key);
  function at(i) {
    const settings = temperatureChange(run.params, key, min + i * step);
    const preview = run.demo.simulate({ ...run.params, ...settings });
    preview.seek(run.t);
    return { settings, T: preview.frame().gas.T };
  }
  let lo = 0, hi = (max - min) / step;
  while (hi - lo > 1) {
    const i = Math.floor((lo + hi) / 2);
    if (at(i).T < target) lo = i;
    else hi = i;
  }
  const a = at(lo), b = at(hi);
  return (Math.abs(a.T - target) <= Math.abs(b.T - target) ? a : b).settings;
}

return {thermalRGB, particleRGB, temperatureKey, temperatureScale, temperatureEnds, referenceSetting};
})();
// labs/contact.js
const module62 = (() => {
const { randomFrom } = module52;
const { scene, projectionCamera, isoPitch, ink, soft, paper, hot, cold, label, stroke, round } = module8;
const { pair, small, signedEntropy } = module60;
const { thermalRGB } = module61;

// The two cells are shown side by side, each about its own centre. The link
// between them carries heat only. In 2D every trajectory lies in the xz plane.
const front = {yaw:-45, pitch:-isoPitch, perspective:false};
const bridgeY = 140;
const square = [[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,0,-1]];
const corners = Array.from({length:8}, (_,i) => [i&1 ? 1:-1, i&2 ? 1:-1, i&4 ? 1:-1]);
const tracks = [43, 89].map(seed => {
  const random = randomFrom(seed);
  const normal = () => Math.sqrt(-2*Math.log(1-random())) * Math.cos(2*Math.PI*random());
  return Array.from({length:120}, () => [0,1,2].map(() => [2*random(),normal()]));
});
const bounce = x => 1 - Math.abs(x - 4*Math.floor(x/4) - 2);

function chamber(c, centre, side, colour, planar, perspective) {
  c.fit(planar ? square : corners, 204, 168, centre, bridgeY);
  if (planar) return {
    edge:c.pt(square[side ? 0 : 1])[0],
    svg:c.line(square,soft,2,colour,'fill-opacity=".065"'),
  };
  const edges = [], faces = [], crossings = [];
  for (const [i,p] of corners.entries()) {
    for (let axis=0; axis<3; axis++) {
      const j = i ^ (1<<axis);
      if (i >= j) continue;
      // Meet the silhouette at bridge height, even after a camera turn.
      const [x,y] = c.pt(p), [u,v] = c.pt(corners[j]);
      if ((y<bridgeY)!==(v<bridgeY)) crossings.push(x+(u-x)*(bridgeY-y)/(v-y));
      const visible = p.some((value,k) => k !== axis && value*c.eye[k] > (perspective ? 1/7 : 0));
      edges.push(c.line([p,corners[j]], visible ? soft : "var(--edge)",visible ? 1.8 : 1.2,
        "none", visible ? "" : 'stroke-dasharray="4 5"'));
    }
  }
  for (let axis=0; axis<3; axis++) {
    const a = 1<<((axis+1)%3), b = 1<<((axis+2)%3);
    const i = c.eye[axis] > 0 ? 1<<axis : 0;
    faces.push(c.line([i,i+a,i+a+b,i+b].map(k=>corners[k]),"none",0,colour,
      'fill-opacity="'+[.055,.03,.09][axis]+'"'));
  }
  return {edge:round((side ? Math.min : Math.max)(...crossings)),svg:faces.join("")+edges.join("")};
}

// The totals remain visible when net heat flow has stopped. A positive
// reading always means heat received by this cell, in either direction.
function heatLabel(q) {
  if (q===0) return "Heat 0.000 kJ";
  const amount = Math.abs(q);
  return (q>0 ? "Heat in +" : "Heat out −") + (amount<1 ? small(amount)+" J" : small(amount/1000)+" kJ");
}

// A common slow-motion scale. Unit normal components get the physical
// standard deviation v_rms/√d before conversion to box half-widths.
const flightStep = (rms,seconds,dim=3) => seconds*rms/(Math.sqrt(dim)*540);

function cell(c, side, s, reading, distance, light, perspective) {
  const centre = side ? 395 : 115;
  const [n,T,U,q,rms] = side ? [s.nb,s.tb,s.ub,s.q,s.vb] : [s.na,s.ta,s.ua,-s.q,s.va];
  const gas = side ? "Argon" : "Helium";
  const heat = heatLabel(q), entropy = signedEntropy(side ? s.dsb : s.dsa,s.ds);
  const colour = "rgb(" + thermalRGB(T,light) + ")";
  const planar = s.dim===2;
  const box = chamber(c,centre,side,colour,planar,perspective);
  const tail = flightStep(rms,.055,s.dim);
  const dots = tracks[side].slice(0,Math.round(n*30)).map(track => {
    const at = d => c.pt(track.map(([x,v],k)=>planar && k===1 ? 0 : .955*bounce(x+v*d)));
    const [x,y] = at(distance);
    return stroke("M"+at(distance-tail).join(" ")+"L"+x+" "+y,colour,2,"none",'opacity=".38"')
      + '<circle cx="'+x+'" cy="'+y+'" r="3.3"/>';
  });
  const svg = '<g class="contact-cell">'+box.svg+'<g fill="'+colour+'">'+dots.join("")+'</g>'
    + label(centre,19,(side ? "B · " : "A · ")+gas,side ? cold : hot,20)
    + label(centre,46,reading+" K",ink,25)
    + label(centre,247,"U = "+(U/1000).toFixed(2)+" kJ",soft,20)
    + label(centre,275,heat,ink,21)
    + label(centre,303,"ΔS "+entropy,ink,21)+'</g>';
  const description = `${gas} ${reading} K. ${heat}. Entropy change ${entropy}.`;
  return {edge:box.edge,svg,description};
}

// Integrate the varying thermal speed for repeatable slide frames. Live
// playback supplies its own accumulated distances so atoms can move while
// the viewer holds the heat transfer fixed.
function travel(v0,v,t,dim) {
  return flightStep((2/3)*(v0*v0 + v*v0 + v*v)/(v0+v),t*6,dim);
}
function contactSpace({gas:s, path, t, camera, light, flights}) {
  const projection = s.dim===2 ? front : camera ?? front;
  const views = [0,1].map(()=>scene(projection,[0,0,0],7));
  const initial = path.states[0];
  const distances = flights ?? [travel(initial.va,s.va,t,s.dim),travel(initial.vb,s.vb,t,s.dim)];
  const [ta,tb] = pair(s.ta,s.tb);
  const a = cell(views[0],0,s,ta,distances[0],light,projection.perspective);
  const b = cell(views[1],1,s,tb,distances[1],light,projection.perspective);
  const equal = s.ta === s.tb;
  const apart = !equal && t===0;
  const sign = s.ta > s.tb ? 1 : -1;
  const direction = apart ? "Separated" : equal ? "No net heat" : sign > 0 ? "A → B" : "B → A";
  const bridge = "M"+a.edge+" 0H"+(apart ? "235M275 0H" : "")+b.edge;
  const link = stroke(bridge,soft,17)+stroke(bridge,paper,14)
    + (apart ? stroke("M235 -11v22M275 -11v22M235 0l33 -22",ink,3) : equal ? "" : '<g transform="translate(255 0) scale('+sign+' 1)">'
      + stroke("M-24 0H24m-8 -6 8 6 -8 6",ink,2.8)+"</g>");
  const description = `${s.dim}D. ${a.description} ${b.description} ${direction}.`;
  const target = apart && flights ? '<rect class="thermal-switch" x="217" y="-42" width="76" height="88" fill="transparent"><title>Connect gases</title></rect>' : "";
  const model = '<g class="thermal-contact">'+a.svg+b.svg+'<g transform="translate(0 '+bridgeY+')">'+link
    +label(255,-32,apart ? "" : equal ? "No net" : "Heat",soft,18)
    +label(255,37,apart ? "Isolated" : equal ? "flow" : direction,ink,18)+target+'</g></g>';
  return {c:views[0],model,description,labels:[]};
}

function contactStage(frame) {
  const {model,description} = contactSpace({...frame,camera:projectionCamera(frame.depth ?? true,frame.camera)});
  return '<g stroke-linecap="round" stroke-linejoin="round"><desc id="heat-description">'+description+'</desc>'+model+'</g>';
}

return {flightStep, contactSpace, contactStage};
})();
// labs/distributions.js
const module63 = (() => {
const { corrections } = module46;
const { thermalScale, speeds } = module53;
const { units } = module49;
const { noteTable } = module9;

// Radial density of d independent N(0, σ²) components, with v in m/s.
function speedDensity(v, sigma, dim) {
  if (v < 0) return 0;
  const x = v / sigma;
  return (dim === 2 ? x : Math.sqrt(2 / Math.PI) * x ** 2) * Math.exp(-x * x / 2) / sigma;
}

function speedLaw({ dim, T }) {
  const sigma = thermalScale(T);
  const density = v => speedDensity(v, sigma, dim);
  return {
    density, sigma,
    mode: sigma * Math.sqrt(dim - 1),
    mean: sigma * (dim === 2 ? Math.sqrt(Math.PI / 2) : Math.sqrt(8 / Math.PI)),
    rms: sigma * Math.sqrt(dim),
  };
}

// Keep common scales over a temperature interval so broadening is visible.
// Never discard a particle in the tail. The histogram integrates to one.
function histogram(values, sigma) {
  const bound = Math.max(5 * sigma, ...values);
  const scales = [100, 150, 250, 400, 650, 1000, 2500, 4000, 6500, 10000, 15000, 25000, 40000];
  const max = scales.find(limit => limit >= bound) ?? Math.ceil(bound / 5000) * 5000;
  const counts = Array(25).fill(0);
  const width = max / counts.length;
  for (const v of values) counts[Math.min(counts.length - 1, Math.floor(v / width))]++;
  const density = counts.map(n => n / (values.length * width));
  return { counts, width, max, density };
}

const ticks = n => Array.from({ length: n + 1 }, (_, i) => i / n);
const fmt = n => Number(n.toFixed(2));
const text = (x, y, str, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${str}</text>`;

function speedChart(gas) {
  const law = speedLaw(gas);
  const { counts, width, max, density } = histogram(speeds(gas), law.sigma);
  // The bars at the middle of each, then the curve.
  noteTable(() => ({ columns:["curve","Speed (m/s)","Density (s/m)","Particles"], rows:[...density.map((p,i) => ["particles",(i+.5)*width,p,counts[i]]),...ticks(140).map(t => ["law",max*t,law.density(max*t),""])] }));
  const top = 48, base = 255, left = 74, right = 484;
  const x = v => fmt(left + (right - left) * v / max);
  // Include the analytical peak even when this finite sample misses it.
  // Round the tick interval in the displayed units (10⁻³ s/m).
  const peak = 1000 * Math.max(...density, law.density(law.mode), 9 / max);
  const step = 4 * 10 ** Math.floor(Math.log10(peak / 8));
  const ymax = Math.ceil(peak / step) * step;
  const y = p => fmt(base - (base - top) * p * 1000 / ymax);
  const curve = ticks(140).map(t => [x(max * t), y(law.density(max * t))]);
  const markers = [
    ["Mode", law.mode, "ink", "4 3"],
    ["Mean", law.mean, "blue", "7 3"],
    ["RMS", law.rms, "accent", "2 2"],
  ];
  return `<g font-size="16" fill="currentColor">
    <g fill="var(--ink)" font-size="18" font-weight="600">${text(12, 25, Number(gas.T.toFixed(1)) + " K", "start")}</g>
    <g stroke="var(--grid)">
      ${ticks(4).map(t => `<path d="M${left} ${y(t * ymax / 1000)}H${right}"/>`).join("")}
    </g>
    ${ticks(4).map(t => text(left - 9, y(t * ymax / 1000) + 5, Number((t * ymax).toPrecision(3)), "end")).join("")}
    ${ticks(5).map(t => text(x(t * max), base + 21, Math.round(t * max))).join("")}
    <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>
    <g fill="var(--ink)" font-size="17">
      <g transform="translate(15 151) rotate(-90)">${text(0, 0, "Density (10⁻³ s/m)")}</g>
      ${text((left + right) / 2, 304, "Speed (m/s)")}
    </g>
    <g class="bins" fill="var(--blue)" fill-opacity=".4">
      ${density.map((p, i) => `<rect x="${x(width * i) + 1}" y="${y(p)}" width="${(right - left) / counts.length - 2}" height="${fmt(base - y(p))}"><title>${i * width}–${(i + 1) * width} m/s · ${counts[i]} particle${counts[i] === 1 ? "" : "s"}</title></rect>`).join("")}
    </g>
    <path class="density" d="M${curve.join("L")}" stroke="var(--accent)" stroke-width="3" fill="none"/>
    ${markers.map(([name, v, colour, dash], i) => `<g fill="var(--${colour})" font-size="18">
      <path d="M${x(v)} ${top}V${base}" stroke="var(--${colour})" stroke-width="1.6" stroke-dasharray="${dash}"/>
      ${text(176 + i * 134, 25, name + " " + Math.round(v))}
    </g>`).join("")}
  </g>`;
}

const signed = n => (n > 0 ? "+" : n < 0 ? "−" : "") + Number(Math.abs(n).toPrecision(4));

// Compare models at the same temperature, size and amount. The bars share
// a zero and a linear pressure scale, including the small third virial term.
function correctionChart(gas) {
  const { ideal, excluded, attraction, third } = corrections(gas);
  const { pUnit, name } = units(gas.dim);
  const virial = gas.model === "virial";
  const rows = [
    [virial ? "Repulsion (B₂)" : "Excluded " + name.toLowerCase(), excluded],
    [virial ? "Attraction (B₂)" : "Attraction", attraction],
  ];
  if (virial) rows.push(["Third virial (B₃)", third]);
  rows.push(["Net change", gas.P - ideal]);
  noteTable(() => ({ columns:["part",`Pressure (${pUnit})`], rows:[["Ideal",ideal],...rows,["Model",gas.P]] }));
  // With a = b = 0 every bar has zero length.
  const max = Math.max(...rows.map(([, v]) => Math.abs(v))) || 1;
  const zero = 276;
  return `<g fill="var(--ink)" font-size="18">
    ${text(16, 25, "Pressure corrections (" + pUnit + ")", "start")}
    ${text(492, 25, "Z = " + (gas.P / ideal).toFixed(4), "end")}
    <g stroke="var(--line)"><path d="M16 45H494M16 251H494M${zero} 45V251"/></g>
    ${rows.map(([label, value], i) => {
      const y = 45 + (i + 0.5) * 206 / rows.length;
      const length = 112 * value / max;
      const colour = value < 0 ? "blue" : "accent";
      return `<g transform="translate(0 ${y})" font-size="17" font-weight="${i === rows.length - 1 ? 600 : 400}">
        ${text(16, 6, label, "start")}
        <rect x="${zero + Math.min(length, 0)}" y="-10" width="${Math.abs(length)}" height="20" fill="var(--${colour})" fill-opacity=".8"/>
        ${text(492, 6, signed(value), "end")}
      </g>`;
    }).join("")}
    ${text(16, 287, "Ideal  " + ideal.toFixed(2) + " " + pUnit, "start")}
    ${text(492, 287, "Model  " + gas.P.toFixed(2) + " " + pUnit, "end")}
  </g>`;
}

return {speedDensity, speedLaw, histogram, speedChart, correctionChart};
})();
// labs/contact-plot.js
const module64 = (() => {
const { ink, soft, hot, cold, paper, stroke, label, round, samples } = module8;
const { pair, small } = module60;
const { speedDensity } = module63;
const { entropyAt } = module59;
const { noteTable } = module9;

const dashed = 'stroke-dasharray="6 5"';
const curve = (points, colour, width=2.5, attr="") =>
  stroke("M"+points.map(([x,y])=>round(x)+" "+round(y)).join("L"),colour,width,"none",attr);
const dot = ([x,y],colour,r=6,outline=paper) =>
  `<circle cx="${round(x)}" cy="${round(y)}" r="${r}" fill="${colour}" stroke="${outline}" stroke-width="2"/>`;
const heading = (a,b,left=hot,right=cold) => label(10,23,a,left,19,"start")+label(500,23,b,right,19,"end");

// Keep the same calibrated axes during playback and while dragging sliders.
function grid(xs,ys,xTitle,yTitle) {
  const x = u => 70+410*(u-xs[0])/(xs.at(-1)-xs[0]);
  const y = v => 250-196*(v-ys[0])/(ys.at(-1)-ys[0]);
  const lines = xs.map(u=>curve([[x(u),54],[x(u),250]],"var(--line)",1)+label(x(u),273,u,soft,16))
    .concat(ys.map(v=>curve([[70,y(v)],[480,y(v)]],"var(--line)",1)+label(61,y(v),String(v).replace("-","−"),soft,16,"end")));
  return {x,y, svg:lines.join("") + label(275,305,xTitle)
    + '<g transform="translate(18 152) rotate(-90)">'+label(0,0,yTitle,ink,17)+'</g>'};
}

function slopes(s) {
  const cv = s.ca / s.na;
  const {x,y,svg} = grid([0,2,4,6,8,10,12],[-10,-5,0,5,10,15],"Energy per mole (kJ/mol)","Δs (J/(mol·K))");
  const along = t => 300*Math.exp(-10/cv)*(1-t) + (12000/cv)*t;
  noteTable(() => ({ columns:["point","Temperature (K)","Energy per mole (kJ/mol)","Entropy change (J/(mol K))"], rows:[...samples(144,along).map(T => ["",T]),["A",s.ta],["B",s.tb]].map(([name,T]) => [name,T,cv*T/1000,cv*Math.log(T/300)]) }));
  const point = T => [x(cv*T/1000), y(cv*Math.log(T/300))];
  function tangent(T,colour,attr) {
    const [u,v] = point(T);
    const slope = (y(1)-y(0))*1000/T/(x(1)-x(0));
    const line = d => [u+d,v+d*slope];
    return curve([[u,250],[u,v]],colour,1.4,dashed)
      +curve([line(-Math.min(68,u-70,(250-v)/-slope)),line(Math.min(68,480-u,(v-54)/-slope))],colour,3,attr);
  }
  const [a,b] = pair(1/s.ta,1/s.tb,5);
  return heading("A   "+a+" K⁻¹","B   "+b+" K⁻¹")
    +svg+curve(samples(144,t=>point(along(t))),ink)
    +tangent(s.ta,hot,"")+tangent(s.tb,cold,dashed)
    +dot(point(s.ta),hot,8)+dot(point(s.tb),cold,5);
}

function maximum({path,gas:s}) {
  const {x,y,svg} = grid([0,20,40,60,80,100],[-5,-4,-3,-2,-1,0],"Share of energy in B (%)","s − sₘₐₓ (J/(mol·K))");
  const [start,end] = path.states, total = start.ua+start.ub;
  const point = (u,ds) => [x(100*u/total), y((ds-end.ds)/(s.na+s.nb))];
  const numbers = (name,u,ds) => [name,100*u/total,(ds-end.ds)/(s.na+s.nb)];
  noteTable(() => ({ columns:["point","Share of energy in B (%)","s - s max (J/(mol K))"], rows:[...samples(400,t => total*(.5-.49999*Math.cos(Math.PI*t))).map(u => numbers("",u,entropyAt(path.params,u-start.ub))),numbers("start",start.ub,0),numbers("now",s.ub,s.ds),numbers("end",end.ub,end.ds)] }));
  const peak = point(end.ub,end.ds);
  // A zero-energy endpoint is singular. Clip the tails at the plot floor.
  const pts = samples(400,t=>{
    // Cosine spacing resolves the steep ends for unequal amounts.
    const u = total*(.5-.49999*Math.cos(Math.PI*t));
    return point(u,entropyAt(path.params,u-start.ub));
  });
  const low = pts.findIndex(p=>p[1]<=250), high = pts.findLastIndex(p=>p[1]<=250);
  const floor = (a,b) => [a[0]+(b[0]-a[0])*(250-a[1])/(b[1]-a[1]),250];
  const visible = [floor(pts[low-1],pts[low]),...pts.slice(low,high+1),floor(pts[high],pts[high+1])];
  return heading("ΔS = "+small(s.ds)+" J/K","Peak at "+s.eq.toFixed(1)+" K",ink,soft)
    +svg+curve([peak,[peak[0],250]],soft,1.5,dashed)+curve(visible,soft)
    +curve(samples(48,f=>point(start.ub+f*s.q,entropyAt(path.params,f*s.q))),hot,4)
    +dot(point(start.ub,0),paper,5,soft)
    +dot(peak,cold,10)+dot(point(s.ub,s.ds),hot);
}

function atoms(s) {
  const {x,y,svg} = grid([0,1,2,3,4,5],[0,1,2,3,4,5],"Speed (km/s)","Density (s/km)");
  const spread = [["A",s.va],["B",s.vb]];
  noteTable(() => ({ columns:["gas","Speed (km/s)","Density (s/km)"], rows:spread.flatMap(([name,rms]) => samples(220,f => [name,5*f,speedDensity(5*f,rms/1000/Math.sqrt(s.dim),s.dim)])) }));
  function distribution(rms,colour,attr) {
    const sigma = rms/1000/Math.sqrt(s.dim);
    const point = v => [x(v),y(speedDensity(v,sigma,s.dim))];
    const mark = point(rms/1000);
    return curve(samples(220,f=>point(5*f)),colour,2.7,attr)
      +curve([[mark[0],250],mark],colour,1.5,dashed)+dot(mark,colour,5);
  }
  return heading("A   "+s.va.toFixed(0)+" m/s","B   "+s.vb.toFixed(0)+" m/s")
    +svg+distribution(s.va,hot,"")+distribution(s.vb,cold,dashed);
}

function contactChart(frame,plot) {
  const body = plot==="equilibrium" ? maximum(frame) : plot==="atoms" ? atoms(frame.gas) : slopes(frame.gas);
  return '<g class="contact-chart" stroke-linejoin="round">'+body+'</g>';
}

return {contactChart};
})();
// js/four-stroke.js
const module65 = (() => {
// Ideal single-cylinder engine. The angle starts at exhaust TDC. Absolute
// pressure in kPa, volume in litres, 1 kPa L = 1 J. The pressure trace
// follows the first law for a well-mixed diatomic gas with constant γ.
const gamma = 1.4, g = gamma-1, ambient = 100, supply = 300, full = .5;
const rad = Math.PI/180;
const rod = 3.5; // length in crank radii, as in the cutaway
const limit = x => Math.max(0, Math.min(1,x));

function fourStroke({cycle="petrol", compression, heat=650, advance, duration} = {}) {
  if (cycle !== "petrol" && cycle !== "diesel") throw new RangeError("Unknown ignition system");
  const diesel = cycle === "diesel";
  compression ??= diesel ? 17 : 10;
  advance ??= diesel ? 8 : 15;
  duration ??= diesel ? 54 : 36;
  for (const [value,lo,hi,name] of [[compression,8,20,"Compression ratio"], [heat,0,900,"Fuel energy"],
    [advance,0,30,"Timing advance"], [duration,30,80,"Burn duration"]]) {
    if (!Number.isFinite(value) || value<lo || value>hi) throw new RangeError(name+" out of range");
  }
  const clearance = full/compression;
  function volume(deg) {
    const a = deg*rad;
    const stroke = (1-Math.cos(a)+rod-Math.sqrt(rod**2-Math.sin(a)**2))/2;
    return clearance+(full-clearance)*stroke;
  }

  // Illustrative valve and combustion schedule. An ignition delay after
  // injection distinguishes the Diesel spray from the premixed spark case.
  const trigger = 360-advance, start = trigger+(diesel ? 8 : 0);
  const finish = start+duration, injectionEnd = start+duration/2;
  const fraction = deg => .5*(1-Math.cos(Math.PI*limit((deg-start)/duration)));
  // Integrating factor for dU = dQ - P dV is (V/V_BDC)^(γ-1).
  // Cache Simpson panels over the burn only. x runs from zero to one.
  const integrand = x => (volume(start+x*duration)/full)**g * heat*Math.PI/2*Math.sin(Math.PI*x);
  const panels = 128, prefix = [0];
  const integrate = (a,b) => (b-a)/6*(integrand(a)+4*integrand((a+b)/2)+integrand(b));
  for (let i=0; i<panels; i++) prefix.push(prefix[i]+integrate(i/panels,(i+1)/panels));
  const rejected = prefix[panels], W = heat-rejected;
  function weightedHeat(deg) {
    if (deg<=start) return 0;
    if (deg>=finish) return rejected;
    const x = (deg-start)/duration, i = Math.floor(x*panels);
    return prefix[i]+integrate(i/panels,x);
  }

  // At 540° the exhaust opens. Adiabatic blowdown at fixed volume
  // leaves a hot residual at ambient pressure. Solve the next intake
  // mixing equation for a periodic residual temperature (see README).
  const baseU = ambient*full/g, initialU = baseU/compression;
  const pressureRatio = 1+rejected/baseU;
  const residual = supply*(pressureRatio**(1/gamma)-1/compression)/(1-1/compression);
  const gasConstant = ambient*(clearance/residual+(full-clearance)/supply); // trapped mR
  const inletH = gamma*(baseU-initialU);
  const kinds = ["intake","compression","power","exhaust"];
  function at(t) {
    if (!Number.isFinite(t) || t<0 || t>4) throw new RangeError("Position outside four strokes");
    const deg = 180*t;
    const V = volume(deg), angle = deg*rad;
    const intake = t<1, exhaust = t>=3;
    const U = intake || exhaust ? ambient*V/g : (baseU+weightedHeat(deg))*(full/V)**g;
    const P = intake || exhaust ? ambient : g*U/V;
    const T = intake ? V/(clearance/residual+(V-clearance)/supply) : exhaust ? residual : P*V/gasConstant;
    const Q = heat*fraction(deg), dU = U-initialU;
    const H = intake ? gamma*dU : exhaust ? gamma*dU-rejected : inletH;
    const work = Q+H-dU;
    const lift = Number.isInteger(t) ? 0 : Math.sin(angle)**2;
    const inletLift = intake ? lift : 0, exhaustLift = exhaust && t<4 ? lift : 0;
    // Compare in timeline units so seeking to an event lands on its
    // intended side even when converting t back to degrees would round.
    const burning = heat>0 && t>=start/180 && t<finish/180;
    const injecting = heat>0 && diesel && t>=trigger/180 && t<injectionEnd/180;
    const spark = heat>0 && !diesel && t>=trigger/180 && t<(trigger+10)/180;
    const phase = t===4 ? "Cycle complete" : t===0 ? "Inlet opens"
      : t===3 ? (heat ? "Exhaust opens · blowdown" : "Exhaust opens") : intake ? (diesel || !heat ? "Air enters" : "Air and fuel enter")
      : exhaust ? (heat ? "Burnt gas leaves" : "Air leaves") : spark ? "Spark ignition" : injecting && !burning ? "Fuel injection"
      : burning ? (diesel && injecting ? "Compression ignition" : "Burning")
      : deg<360 ? "Both valves shut" : "Gas expands";
    return {deg,angle,V,P,T,U,dU,Q,H,W:work,phase,inletLift,exhaustLift,injecting,spark,burning};
  }
  // Pressure rises up to TDC and falls after the burn. Search all whole
  // degrees in between, including TDC when ignition is delayed.
  let peak = at(2);
  for (let n=361;n<=Math.ceil(finish);n++) {
    const s = at(n/180);
    if (s.P>peak.P) peak=s;
  }
  return {cycle, diesel, peak, compression, advance, duration, trigger, start, finish, injectionEnd,
    heat, W, rejected, residual, clearance, full, kinds, at, states:[0,1,2,3,4].map(at)};
}

return {fourStroke};
})();
// labs/focus.js
const module66 = (() => {
// Only shade a chart interval when its horizontal axis really is the
// cycle coordinate. Isochoric dwells can have zero angular width.
function stageBand(x0,x1,y0,y1,colour="var(--accent)") {
  if (!(x1>x0)) return "";
  return `<rect class="stage-band" x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" fill="${colour}" opacity=".105"/>`;
}

return {stageBand};
})();
// labs/four-stroke-plot.js
const module67 = (() => {
const { stageBand } = module66;
// Both plots follow the same two turns as the piston, including the
// rapid release of pressure when the exhaust opens at bottom dead centre.
const left = 76, right = 482, top = 48, axis = 254;
const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cold = "var(--blue)";
const text = (x,y,s,anchor="middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
const round = v => Number(v.toFixed(2));
const cache = new WeakMap();

function axes(path, timing, kept) {
  const samples = Array.from({length:721}, (_,i) => path.at(i/180));
  samples.splice(540,0,path.at(3-1e-9));
  const bottom = timing ? 185 : axis;
  const ghost = kept ? Array.from({length:721}, (_,i) => kept.at(i/180)) : [];
  if (kept) ghost.splice(540,0,kept.at(3-1e-9));
  const peak = Math.max(...samples.concat(ghost).map(s => s.P))/100;
  const step = [1,2,5,10,20,25,40,50,100].find(n => 4*n>=peak*1.03);
  const X = deg => round(left+(right-left)*deg/720);
  const x = s => timing ? X(s.deg) : round(left+(right-left)*s.V/path.full);
  const y = p => round(bottom-(bottom-top)*p/(400*step));
  const line = (from,to,fy) => "M"+samples.slice(from,to).map(s=>x(s)+" "+fy(s)).join("L");
  const grid = [], divisions = timing ? 4 : 5;
  for (let i=0;i<=divisions;i++) {
    const col = X(720*i/divisions);
    grid.push(`<path d="M${col} ${top}V${axis}" stroke="var(--grid)"/>${text(col,276,(timing?180:100)*i)}`);
  }
  for (let i=0;i<=4;i++) {
    const row = y(i*100*step);
    grid.push(`<path d="M${left} ${row}H${right}" stroke="var(--grid)"/>${text(left-9,row+6,i*step,"end")}`);
  }
  const liftY = s => round(axis-40*(s.inletLift+s.exhaustLift));
  const band = timing && path.heat ? `<rect x="${X(path.start)}" y="${top}" width="${round(X(path.finish)-X(path.start))}" height="${bottom-top}" fill="${warm}" opacity=".18"/>
    <path d="M${X(path.trigger)} ${top}V${bottom}" stroke="${warm}" stroke-width="2" stroke-dasharray="5 4"/>` : "";
  const curves = timing ? `<path class="pressure-trace" d="${line(0,722,s=>y(s.P))}" stroke="${ink}"/>
    <path d="${line(0,181,liftY)}" stroke="${cold}"/>
    <path d="${line(541,722,liftY)}" stroke="${warm}"/>`
    : `<path d="${line(180,542,s=>y(s.P))}Z" fill="${warm}" fill-opacity=".14" stroke="none"/>
       <path d="${line(180,361,s=>y(s.P))}" stroke="${cold}"/>
       <path d="${line(360,542,s=>y(s.P))}" stroke="${warm}"/>
       <path d="${line(0,181,s=>y(s.P))}" stroke="${soft}" stroke-dasharray="6 4"/>`;
  const svg = `<g font-size="17" fill="${soft}">${grid.join("")}</g>
    <g font-size="18" fill="${ink}">
      <g transform="translate(18 ${(top+bottom)/2}) rotate(-90)">${text(0,0,"Pressure (bar)")}</g>
      ${text((left+right)/2,305,timing?"Crank angle (°)":"Cylinder volume (mL)")}
      ${timing ? text(left-8,240,"Lift","end")+text(X(255),237,"Inlet")+text(X(462),237,"Exhaust") : ""}
    </g>${band}
    <path d="M${left} ${top}V${bottom}H${right}M${left} ${axis}H${right}" stroke="var(--edge)" fill="none"/>
    <g fill="none" stroke-width="3" stroke-linejoin="round">${kept ? `<path class="kept-curve" d="M${ghost.slice(timing ? 0 : 180,timing ? 722 : 542).map(s => x(s)+" "+y(s.P)).join("L")}${timing ? "" : "Z"}" stroke="${ink}" stroke-width="2.2" stroke-dasharray="8 6" opacity=".6"/>` : ""}${curves}</g>`;
  return {svg,x,y,liftY,kept};
}

function fourStrokePlot({path,gas,kept},plot) {
  const timing = plot!=="pv";
  if (!cache.has(path)) cache.set(path,{});
  const held = cache.get(path), {svg,x,y,liftY} = held[plot]?.kept===kept && held[plot] || (held[plot] = axes(path,timing,kept));
  const X = x(gas), Y = y(gas.P);
  const label = path.diesel ? "Injection" : "Spark";
  return `<g class="four-stroke-plot">
    ${timing && gas.deg<720 ? stageBand(left+Math.floor(gas.deg/180)*(right-left)/4,left+(1+Math.floor(gas.deg/180))*(right-left)/4,top,axis,gas.deg<360?cold:warm) : ""}
    <g fill="${ink}" font-size="19">
      ${text(18,25,Math.round(gas.deg)+"° · "+(gas.P/100).toFixed(2)+" bar","start")}
      ${text(right,25,path.heat ? label+" at "+path.trigger+"°" : "Fuel off","end")}
    </g>${svg}
    ${timing ? `<path d="M${X} ${top}V${axis}" stroke="${soft}" stroke-dasharray="4 4" stroke-width="1.5"/>
      <circle cx="${X}" cy="${liftY(gas)}" r="5" fill="${ink}"/>` : ""}
    <circle cx="${X}" cy="${Y}" r="12" fill="${warm}" opacity=".22"/>
    <circle class="pressure-marker" cx="${X}" cy="${Y}" r="6" fill="${warm}" stroke="var(--paper)" stroke-width="2"/>
  </g>`;
}

return {fourStrokePlot};
})();
// labs/rim.js
const module68 = (() => {
const { isoPlane, isoRing } = module51;

// Illustrate the selected inertia as a uniform annulus. At constant
// thickness along the shaft and density, I ∝ R⁴ − r⁴. Choose r = 0.7R
// for 0.20 kg m². The spokes and the cam tracks carry no modelled mass.
// The four-stroke sketch has no inertia control, so retain its fixed rim.
function innerRadius(radius,inertia) {
  return inertia == null ? radius*65/77 : radius*(1-(1-.7**4)*inertia/.2)**.25;
}

// Both crank-driven engines use the same six-spoke rim. A single index
// shows rotation even at small angular increments.
function spokedWheel(radius,angle,inertia) {
  const ink = "var(--ink)", rim = "var(--trough)", hot = "var(--accent)";
  const inner = innerRadius(77,inertia), width = 77-inner, mid = 77-width/2;
  return `<g class="flywheel" transform="rotate(${angle})">
    <g transform="scale(${radius/77})">
      ${Array.from({length:6},(_,i)=>`<path transform="rotate(${60*i})" d="M-6 -9L-3 -${inner}H3L6 -9Z" fill="${rim}" stroke="var(--soft)" stroke-width="1.8"/>`).join("")}
      <circle class="wheel-rim" r="${mid}" fill="none" stroke="var(--soft)" stroke-width="${width}"/>
      <circle r="77" fill="none" stroke="${ink}" stroke-width="1.6"/>
      <path d="M0 -${inner}V-77" stroke="${hot}" stroke-width="13" stroke-linecap="butt"/>
      <circle r="13" fill="${rim}" stroke="${ink}" stroke-width="2"/>
      <circle r="7" fill="var(--paper)" stroke="${ink}" stroke-width="2"/>
    </g>
  </g>`;
}

// The shaft points along y. The near face lies in the xz plane,
// so rotate the circular drawing in that plane before projecting it.
function wheelFace(depth, radius, angle, details, inertia) {
  const back = depth ? `<path class="rim-depth" d="${isoRing("xz",0,-11,0,radius)}" fill="var(--trough)" stroke="var(--soft)" stroke-width="2"/>` : "";
  const plane = depth ? isoPlane("xz")+" scale(1 -1)" : "scale(1)";
  if (!details) {
    const width = radius-innerRadius(radius,inertia);
    const offset = depth ? `<circle class="rim-depth" transform="${isoPlane("xz",0,-9,0)}" r="${radius-width/2}" fill="none" stroke="var(--edge)" stroke-width="${width}"/>` : "";
    return `${offset}<g transform="${plane}">${spokedWheel(radius,angle,inertia)}</g>`;
  }
  const inner = innerRadius(radius,inertia);
  return `${back}<g transform="${plane}">
    <circle r="${radius}" fill="var(--soft)" stroke="var(--ink)" stroke-width="2.4"/>
    <circle class="wheel-rim" r="${inner}" fill="var(--paper)"/>
    <g class="flywheel" transform="rotate(${angle})">
      ${Array.from({length:6},(_,i)=>`<path transform="rotate(${60*i})" d="M0 6V${inner}" stroke="var(--edge)" stroke-width="3"/>`).join("")}
      <path d="M0 -${inner}V-${radius}" stroke="var(--accent)" stroke-width="13" stroke-linecap="butt"/>
      ${details}
      <circle r="7" fill="var(--paper)" stroke="var(--ink)" stroke-width="2"/>
      <circle r="3" fill="var(--soft)"/>
    </g>
  </g>`;
}

return {innerRadius, spokedWheel, wheelFace};
})();
// labs/running-gear.js
const module69 = (() => {
const { circle, repeat, ink, soft, paper, wall, hot, label } = module8;
const { innerRadius } = module68;

// The two sides of an engine keep their numbers, and which is hot can change.
const nouns = { gamma:"Reservoir", pancake:"Plate", syringes:"Syringe" };
const sideName = (drive, number, swapped) => `${nouns[drive]} ${number} (${(number===1)===!swapped ? "hot" : "cold"})`;
// How deep the colour of some air is, by its temperature and whether it is the hot side.
const depth = (T, isHot, [cool,warm], middle) => isHot ? Math.max(.16,Math.min(.72,.16+.55*(T-middle)/(warm-middle))) : Math.max(.16,Math.min(.72,.16+.55*(middle-T)/(middle-cool)));

// A flywheel in the plane y = 0 on a shaft at the origin, and rods that end on
// the crank at its hub. Both crank-driven Stirling engines are built on this.
const turn = 2*Math.PI;
function runningGear(c, {flat,rim,throwRadius:r,spin,inertia,ground,hub,standY=-22,back=null}) {
  const {line,tube,ring,pin} = c, k = c.zoom();
  // Angles run clockwise from the right, as the wheel turns.
  const pinAt = (a,y) => [r*Math.cos(a),y,-r*Math.sin(a)];
  const at = (a,R) => [R*Math.cos(a),0,-R*Math.sin(a)];
  const rod = (a,b,tone) => line([a,b],paper,9*k)+line([a,b],ink,6.4*k)+line([a,b],tone,2.6*k);
  const inner = innerRadius(rim,inertia);
  const band = y => line([...circle([0,y,0],1,rim),...circle([0,y,0],1,inner)],ink,1.4,soft,'class="wheel-rim" fill-rule="evenodd"');
  // Seen edge on, the wheel is a solid strip. The index still passes along it.
  const strip = Math.abs(c.eye[1])<.05 ? tube([0,-9,0],[0,0,0],1,rim,rim,ink,soft,1)+(a => line([[...a.slice(0,1),-9,a[2]],a],hot,5*k))(at(spin,rim)) : "";
  const wheel = strip ? `<g class="flywheel">${strip}${tube([0,-2,0],[0,4,0],1,hub,hub,ink,wall,1)}</g>` : `<g class="flywheel">${flat ? "" : `<g class="rim-depth">${[-9,-6,-3].map(y => band(y).replace("wheel-rim","wheel-side")).join("")}</g>`}
    ${repeat(6,i => line([[0,0,0],at(spin+i*turn/6,inner+1)],ink,6*k)+line([[0,0,0],at(spin+i*turn/6,inner+1)],wall,3.6*k))}${band(0)}
    ${line([at(spin-.1,inner),at(spin-.1,rim),at(spin+.1,rim),at(spin+.1,inner)],"none",0,hot)}
    ${tube([0,-2,0],[0,4,0],1,hub,hub,ink,wall,1)}${ring([0,4,0],1,hub,ink,1.6,wall)}</g>`;
  const legs = [[-20,standY,ground],[0,standY,0],[20,standY,ground]];
  const stand = `<g class="common-shaft">${line(legs,ink,7*k)+line(legs,wall,4*k)}
    ${tube([0,standY-3,0],[0,standY+3,0],1,8,8,ink,wall,1)}${tube([0,standY-6,0],[0,0,0],1,4.5,4.5,ink,soft,1)}</g>`;
  // A second crank at the far end of the shaft, where a rod runs behind the stand.
  const disc = back===null ? "" : tube([0,back-3,0],[0,back,0],1,hub,hub,ink,wall,1);
  const [x,y] = c.pt([0,0,0]);
  // In Flat the wheel turns about a point on the page. Otherwise about the axis of the scene.
  const handle = flat ? `<circle class="wheel-handle" cx="${x}" cy="${y}" r="${rim*k}" opacity="0" pointer-events="all"/>
    <g class="wheel-plane" transform="translate(${x} ${y})"></g>`
    : line(circle([0,0,0],1,rim),ink,18,ink,'class="wheel-handle" opacity="0" pointer-events="all"');
  // A rod in the plane y, from its wrist to the crankpin at angle a.
  const link = (wrist,a,y,tone,from=4) => `<g class="crank-link">${rod(wrist,pinAt(a,y),tone)}
    ${tube(pinAt(a,from),pinAt(a,y),1,3.6,3.6,ink,tone,1)}${ring(pinAt(a,y),1,3.6,ink,1.3,tone)}${pin(wrist,3.4*k,tone)}</g>`;
  return {wheel,stand,handle,link,disc};
}

// A name beside the picture with a line to its part.
// The line starts beside the name, or under or over it where `from` says so.
function callout(c,x,y,name,point,from) {
  const [u,v] = c.pt(point), side = x<255 ? 1 : -1, wide = name.length*8.6;
  const start = from ? [x+side*wide/2,from==="below" ? y+6 : y-17] : [x+side*(wide+9),y-5];
  return `<g class="note" pointer-events="none">${label(x,y,name,soft,17,side>0 ? "start" : "end")}
    <path d="M${start.join(" ")}L${u} ${v}" fill="none" stroke="${soft}" stroke-width="1.5" stroke-dasharray="3 4"/>${c.pin(point,3)}</g>`;
}
// The same drawing for the page, which has no camera in Flat.
function stageOf(space,frame) {
  const {c,model,notes,labels,description,spots} = space(frame);
  frame.report?.(spots,c.pt);
  return `<g stroke-linecap="round" stroke-linejoin="round"><desc id="heat-description">${description}.</desc>${model}${notes}
    <g class="machine-labels">${labels.map(([value,tone],i) => label(i%2 ? 497 : 13,i<2 ? 22 : 304,value,tone,19,i%2 ? "end" : "start")).join("")}</g></g>`;
}

// A hand that flicks the wheel: an arrow along the rim, the way that it turns. It
// grows in the first third of its time and fades in the last. `part` goes from 0 to 1.
function kickArrow(rim, at, part, backwards=false) {
  const grown = 1-(1-Math.min(1,part*3))**2, opacity = Math.min(1,(1-part)*2.5), from = -.92*Math.PI, to = from+.62*Math.PI*grown;
  const points = Array.from({length:19},(_,i) => { const along = from+(to-from)*i/18, a = backwards ? -Math.PI-along : along; return at([(rim+11)*Math.cos(a),0,-(rim+11)*Math.sin(a)]); });
  const [u,v] = points.at(-1), [x,y] = points.at(-3), long = Math.hypot(u-x,v-y) || 1, [p,q] = [(u-x)/long,(v-y)/long], size = 17;
  const head = [[u+p*size,v+q*size],[u-q*size*.72,v+p*size*.72],[u+q*size*.72,v-p*size*.72]].map(point => point.map(n => n.toFixed(1)).join(" ")).join("L");
  const line = points.map(point => point.map(n => n.toFixed(1)).join(" ")).join("L");
  return `<g class="kick" opacity="${opacity.toFixed(2)}" pointer-events="none"><path d="M${line}" fill="none" stroke="${paper}" stroke-width="15" stroke-linecap="round"/><path d="M${head}Z" fill="${hot}" stroke="${paper}" stroke-width="4" paint-order="stroke"/>
    <path d="M${line}" fill="none" stroke="${hot}" stroke-width="9" stroke-linecap="round"/></g>`;
}

// A pad that a hand presses on the rim, with the sparks of its rubbing.
// The colour of a pad: grey, then red, then white-hot.
function padColour(T) {
  const stops = [[300,[138,134,128]],[600,[122,70,60]],[800,[205,58,32]],[920,[255,140,46]],[1000,[255,228,150]]], i = Math.max(1,stops.findIndex(([k]) => k>=T)), [[a,p],[b,q]] = T>=1000 ? [stops[4],stops[4]] : [stops[i-1],stops[i]], f = a===b ? 0 : Math.max(0,(T-a)/(b-a));
  return `rgb(${p.map((v,k) => Math.round(v+f*(q[k]-v))).join()})`;
}
// A cracked pad falls off in pieces, `seconds` after it broke.
function padPieces(rim, at, seconds) {
  const fade = Math.max(0,Math.min(1,(2.6-seconds)/.8));
  return fade ? `<g class="pad-pieces" opacity="${fade.toFixed(2)}" pointer-events="none">${Array.from({length:9},(_,i) => {
    const a = 1.15+.7*i/8, [x,y] = at([(rim+8)*Math.cos(a),0,(rim+8)*Math.sin(a)]), side = (i-4)*16+9*Math.sin(i*7), u = x+side*seconds, v = Math.min(300,y-(50+12*(i%3))*seconds+190*seconds**2), s = 4+i%3;
    return `<path transform="translate(${u.toFixed(1)} ${v.toFixed(1)}) rotate(${Math.round(seconds*(160+50*i))})" d="M${-s} ${-s}L${s} ${-s/2}L${s/2} ${s}L${-s} ${s/2}Z" fill="${padColour(1000-180*seconds)}" stroke="${ink}" stroke-width="1"/>`; }).join("")}</g>` : "";
}
function brakePad(rim, at, angle, turning, T=300) {
  const arc = (R,from,to) => Array.from({length:9},(_,i) => { const a = from+(to-from)*i/8; return at([R*Math.cos(a),0,R*Math.sin(a)]).map(n => n.toFixed(1)).join(" "); });
  const from = 1.15, to = 1.85, mid = (from+to)/2, [x,y] = at([(rim+30)*Math.cos(mid),0,(rim+30)*Math.sin(mid)]), [u,v] = at([(rim+13)*Math.cos(mid),0,(rim+13)*Math.sin(mid)]);
  const sparks = turning ? [0,1,2,3,4].map(i => { const a = from-.08-.11*((i*.37+angle*1.7)%1), R = rim+3+9*((i*.61+angle*2.3)%1), [p,q] = at([R*Math.cos(a),0,R*Math.sin(a)]); return `<circle cx="${p.toFixed(1)}" cy="${q.toFixed(1)}" r="1.8" fill="${hot}"/>`; }).join("") : "";
  return `<g class="brake-pad" pointer-events="none"><path d="M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>
    <path d="M${[...arc(rim+2,from,to),...arc(rim+13,from,to).reverse()].join("L")}Z" fill="${padColour(T)}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>${sparks}</g>`;
}

// What a hand does, in numbers, where no other label is: a name and some values.
function handNote(name, values, opacity=1) {
  const x = 497, y = 284-19*values.length;
  return `<g class="hand-note" opacity="${opacity.toFixed(2)}" pointer-events="none" text-anchor="end" fill="${hot}" stroke="${paper}" stroke-width="5" stroke-linejoin="round" paint-order="stroke" style="font-variant-numeric:tabular-nums">
    <text x="${x}" y="${y}" font-size="15">${name}</text>${values.map((value,i) => `<text x="${x}" y="${y+19*(i+1)}" font-size="17" font-weight="600">${value}</text>`).join("")}</g>`;
}

return {sideName, depth, runningGear, callout, stageOf, kickArrow, padColour, padPieces, brakePad, handNote};
})();
// labs/piston-response.js
const module70 = (() => {
const { thermalRGB } = module61;

const clamp = x => Math.max(0, Math.min(1,x));
const fmt = x => Number(x.toFixed(3));

// Match the temperature scale in the gas lab, including during
// compression with the fuel off. Opacity strengthens from 300 to 3600 K.
function chargeTint(T,light) {
  return { tone:`rgb(${thermalRGB(T,light)})`, opacity:fmt(.27+.58*clamp((T-300)/3300)) };
}

// The arrow describes the whole transfer on this leg. The teaching
// timeline is not a clock, so its width must not imply a heat rate.
function heatWidth(path,leg) {
  const amount = Math.abs(path.states[leg+1].Q-path.states[leg].Q);
  return fmt(1.6+4*clamp(amount/900));
}

// Both combustion labs supply up to 900 J. Burning can extend into the
// power stroke. Only on the final leg do both inputs stay at their peak
// while the closed cycle's net Q falls during rejection.
function heatInput(x,y,path,gas,leg) {
  const delivered = leg===3 ? path.heat : gas.Q;
  return `<g class="heat-input" transform="translate(${x} ${y})" text-anchor="middle">
    <text fill="var(--soft)" font-size="18">Input ${path.heat} J</text>
    <rect x="-54" y="7" width="108" height="7" fill="var(--edge)"/>
    <rect x="-54" y="7" width="${fmt(.12*path.heat)}" height="7" fill="var(--accent)" opacity=".4"/>
    <rect x="-54" y="7" width="${fmt(.12*delivered)}" height="7" fill="var(--accent)"/>
  </g>`;
}

// Each Stirling reservoir uses its own slider range. The two colours
// identify the reservoirs even during a fixed-volume transfer.
function reservoirTint({hot,cold}) {
  const heat = (hot-500)/1000;
  return { warm:fmt(.16+.55*heat), cool:fmt(.16+.55*(450-cold)/200), flame:fmt(.5+.75*heat) };
}

// A dark cell can recover heat. Colour in the part currently charged.
// Use the full transfer capacity as the denominator even at zero recovery.
function matrixCell(path,gas,count,i) {
  const portion = f => fmt(clamp(count*f-i));
  return { active:portion(path.regeneration/100), full:portion((gas.inventory ?? gas.stored)/(path.capacity || 1)) };
}

return {chargeTint, heatWidth, heatInput, reservoirTint, matrixCell};
})();
// labs/shards.js
const module71 = (() => {
const { ink, soft, hot, cold } = module8;

// A barrel in pieces, some seconds after it burst. Each piece starts on the glass
// between the points `a` and `b`, flies out, falls and stays where it lands. They are
// the same pieces every time.
const noise = (i,k) => { const v = Math.sin(i*127.1+k*311.7)*43758.5453; return v-Math.floor(v); };
const pull = 330; // of gravity, in the units of the drawings
const usual = 54;
// `count` pieces, and `fine` times as large as those of a barrel.
function shards(c, seconds, side, { a, b, radius, ground, count = usual, fine = 1 }) {
  const axis = b.map((v,i) => v-a[i]), long = Math.hypot(...axis), e = axis.map(v => v/long);
  // Two directions across the axis.
  const p = Math.abs(e[1])<.9 ? [0,1,0] : [1,0,0], dot = p[0]*e[0]+p[1]*e[1]+p[2]*e[2], q = p.map((v,i) => v-dot*e[i]), size = Math.hypot(...q), u = q.map(v => v/size);
  const w = [e[1]*u[2]-e[2]*u[1],e[2]*u[0]-e[0]*u[2],e[0]*u[1]-e[1]*u[0]], tone = side==="hot" ? hot : cold;
  const fly = Array.from({length:count},(_,i) => {
    const turned = 2*Math.PI*noise(i,1), part = (i+noise(i,2))/count, fast = 45+110*noise(i,4), slide = 70*(noise(i,5)-.5);
    const out = u.map((v,k) => v*Math.cos(turned)+w[k]*Math.sin(turned)), from = a.map((v,k) => v+axis[k]*part+radius*out[k]), go = out.map((v,k) => v*fast+e[k]*slide);
    go[2] += 70;
    const floor = ground+1, lands = from[2]<=floor ? 0 : (go[2]+Math.sqrt(go[2]**2+2*pull*(from[2]-floor)))/pull, t = Math.min(seconds,lands), down = seconds>=lands;
    const at = [from[0]+go[0]*t,from[1]+go[1]*t,Math.max(floor,from[2]+go[2]*t-pull*t*t/2)], lean = 2*Math.PI*noise(i,7), turn = lean+12*(noise(i,6)-.5)*t, large = fine*(2.5+5.5*noise(i,3)), corners = 3+(i%3===0);
    const points = Array.from({length:corners},(_,k) => {
      const angle = turn+2*Math.PI*(k+.6*noise(i,8+k))/corners, R = large*(.6+.6*noise(i,12+k)), x = R*Math.cos(angle), y = R*Math.sin(angle);
      return down ? [at[0]+x,at[1]+y,at[2]] : [at[0]+x,at[1]+y*Math.cos(lean),at[2]+y*Math.sin(lean)];
    });
    return c.line([...points,points[0]],ink,1.1,soft,'fill-opacity=".45"');
  }).join("");
  const [x,y] = c.pt(a.map((v,i) => (v+b[i])/2)), part = Math.min(1,seconds/.35);
  const flash = part<1 ? `<circle cx="${x}" cy="${y}" r="${(18+70*part).toFixed(1)}" fill="${tone}" fill-opacity="${(.5*(1-part)).toFixed(2)}" stroke="${tone}" stroke-width="3" stroke-opacity="${(1-part).toFixed(2)}"/>` : "";
  return `<g class="shards" pointer-events="none">${flash}${fly}</g>`;
}

return {shards};
})();
// labs/bulb.js
const module72 = (() => {
// A small bulb on the generator. Its light goes with the electric power of the engine.
const { resistance } = module4;
const { ink, soft, paper, wall, repeat } = module8;
const { padColour } = module69;
const { shards } = module71;

const turn = 2*Math.PI, warm = "#ffdf9a";
// The power, in watts, at which the bulb of each engine is as bright as the page can be.
const rated = { gamma:8, pancake:.006, syringes:.06 };
// What reaches the bulb at this speed, without what the coil itself turns into heat.
function bulbPower(live, rpm) {
  const omega = Math.abs(rpm)*turn/60, { rig, set } = live.engine;
  return resistance(rig,set,omega).electric*omega;
}
// How bright that looks, where 1 is as bright as white. The eye, like the numbers of a
// colour, goes with about the square root of the light. Beyond 1 it takes an HDR screen,
// and on any screen the light fills more of the page.
const brightness = (drive, watts) => (Math.max(0,watts)/rated[drive])**(1/2.2);
const powerText = watts => watts>=.9995 ? watts.toFixed(1)+" W" : watts>=.00995 ? Math.round(1e3*watts)+" mW" : (1e3*watts).toFixed(1)+" mW";

// The bulb in the scene `c`, in its holder on the ground at `place`, with two wires from
// `from`. Without a load one of them ends before it gets there.
function bulb(c, place, from, on, melted) {
  const [x,y,z] = place, k = c.zoom(), { line, tube, pt } = c, R = 10*k;
  const wire = side => {
    const end = [x-5*side,y-5,z+2], start = [from[0]+4*side,from[1],z+1], bend = [(start[0]+end[0])/2,Math.min(start[1],end[1])-3*side,z+1];
    if (on || side<0) return line([start,bend,end],soft,1.8);
    const part = (a,b,t) => a.map((u,i) => u+(b[i]-u)*t), loose = part(bend,end,.35);
    return line([start,bend,loose,[loose[0],loose[1],z+9]],soft,1.8)+c.pin([loose[0],loose[1],z+10],2.4,paper);
  };
  const [u,v] = pt([x,y,z+21]), base = pt([x,y,z+10]), way = [u-base[0],v-base[1]], far = Math.hypot(...way) || 1;
  // The glass, with a short neck towards the holder whichever way one looks.
  const neck = far>R*.5 ? `<path d="M${[[-4,1],[-3,0],[3,0],[4,1]].map(([s,t]) => [base[0]+way[0]*t*.55-way[1]/far*s*k,base[1]+way[1]*t*.55+way[0]/far*s*k].map(n => n.toFixed(2)).join(" ")).join("L")}" fill="${wall}" stroke="${ink}" stroke-width="1.3"/>` : "";
  return `<g class="bulb">${repeat(2,i => wire(i ? 1 : -1))}${tube([x,y,z],[x,y,z+10],2,8,6,ink,wall,1)}${neck}
    ${melted ? `<path d="M${[[-.45,.75],[-.62,.35],[-.36,.5],[-.2,.12],[-.02,.52],[.22,.2],[.34,.55],[.6,.3],[.45,.75]].map(([a,b]) => `${(u+a*R).toFixed(1)} ${(v+b*R).toFixed(1)}`).join("L")}Z" fill="${wall}" stroke="${ink}" stroke-width="1.2"/></g>` : `<circle cx="${u}" cy="${v}" r="${R.toFixed(2)}" fill="${wall}" fill-opacity=".55" stroke="${ink}" stroke-width="1.5"/>
    <path d="M${(u-4*k).toFixed(2)} ${(v+3*k).toFixed(2)}l${2*k} ${-5*k}l${2*k} ${4*k}l${2*k} ${-4*k}l${2*k} ${5*k}" fill="none" stroke="${soft}" stroke-width="1.2"/></g>`}`;
}
// The same as a part of an engine, for `c.order`. Only an engine with a generator has one.
const lit = (c, f, place, from) => f.live ? [[place,bulb(c,place,from,(f.params ?? f.live.params).load>0,f.live.bulb.melted)]] : [];
// The glass once it has melted and burst, some seconds ago: a cloud of tiny pieces.
const splinters = (c, [x,y,z], seconds) => shards(c,seconds,"hot",{ a:[x,y,z+14], b:[x,y,z+28], radius:8, ground:z, count:110, fine:.34 });
// How much light falls at a distance from the bulb, in radii of its glass: it thins out as
// one over the square of the distance, from the surface of the glass on.
const spread = (light, distance) => light/Math.max(1,distance)**2;
// How bright each part of the light looks, by its distance ρ in radii of the glass times the
// square root of its power. In these units the light is the same at any power, 1/ρ², so one
// picture of it serves for all, larger or smaller. Equal steps in the logarithm.
const far = 1/Math.sqrt(.006);
function stops(pale) {
  const tone = pale ? "#ffd15c" : "#ffdf9a", steps = 14, near = .4;
  return Array.from({length:steps+1},(_,i) => near*(far/near)**(i/steps)).map(d => [d/far,d<.5 ? "#ffffff" : tone,(pale ? .7 : .9)*Math.min(1,1/d**2)**(1/2.2)*(1-(d/far)**2)]);
}
const glareSize = 400; // of that picture, in pixels
const glareImage = pale => `radial-gradient(circle closest-side,${stops(pale).map(([at,tone,alpha]) => `${tone}${Math.round(255*alpha).toString(16).padStart(2,"0")} ${(100*at).toFixed(2)}%`).join()})`;
const glareReach = (R, level) => R*far*level**1.1; // the radius of all of it
// The lit glass. `level` is its brightness, so `level` to the power 2.2 is its light.
function bulbLight([x,y], R, level, pale, T=300) {
  if (level<.02) return "";
  const shine = Math.min(1,level), tone = pale ? "#ffd15c" : "#ffdf9a", disc = (r,fill,opacity) => `<circle cx="${x}" cy="${y}" r="${(R*r).toFixed(2)}" fill="${fill}" opacity="${opacity.toFixed(3)}"/>`;
  return `<g class="bulb-light" pointer-events="none">${disc(.93,tone,shine)}${disc(.55,"#fff",shine*shine)}${T>500 ? disc(1,padColour(T),Math.min(.8,(T-500)/500)) : ""}</g>`;
}
// Its glare as a part of a picture to save. The page has a layer of its own for it.
const glareSvg = ([x,y], R, level, pale) => level<.02 ? "" : `<defs><radialGradient id="bulb-halo">${stops(pale).map(([at,tone,alpha]) => `<stop offset="${at.toFixed(4)}" stop-color="${tone}" stop-opacity="${Math.max(0,alpha).toFixed(3)}"/>`).join("")}</radialGradient></defs><circle cx="${x}" cy="${y}" r="${glareReach(R,level).toFixed(1)}" fill="url(#bulb-halo)"/>`;

return {rated, bulbPower, brightness, powerText, bulb, lit, splinters, spread, glareSize, glareImage, glareReach, bulbLight, glareSvg};
})();
// labs/gamma.js
const module73 = (() => {
const { scene, rpmText, circle, cameraState, isoPitch, repeat, ink, soft, wall, hot, cold } = module8;
const { linkage } = module0;
const { runningGear, callout, stageOf, sideName, depth } = module69;
const { matrixCell } = module70;
const { shards } = module71;
const { lit } = module72;

// One drawing for every view, as for the pancake engine. Both cylinders point
// at the shaft, so both rods end on the crank at the wheel's hub. The power
// cylinder is tilted until the head stands right above the cold end of the
// displacer tube. One straight pipe then joins the two.
const { radius:r, powerRod, displacerRod, powerBore, displacerBore, hotGap, coldGap, powerGap } = linkage;
const tilt = 40*Math.PI/180, across = [-Math.cos(tilt),Math.sin(tilt)];
const middle = 9, front = 18; // the planes of the displacer and of the power piston
const length = 96, body = displacerBore-5; // the displacer. Air passes through the gap round it
const right = -146, left = right-length-2*r-hotGap-coldGap, rim = 77, ground = -85;
const head = powerRod+r+8+powerGap, mouth = 104; // distances from the shaft
const along = (distance,side=0) => [across[0]*distance-across[1]*side,front,across[1]*distance+across[0]*side];
const port = right-coldGap/2, lamp = left+15;
const join = (-port-powerBore*Math.sin(tilt))/Math.cos(tilt), y = 14; // where the pipe meets the barrel
const low = [port,y,displacerBore-2], high = [port,y,across[1]*join-powerBore*Math.cos(tilt)+1];
// Where the rods and the pipe are at one moment, as [x, z] in the plane of each.
function layout(gas,lead) {
  const pinAt = a => [r*Math.cos(a),-r*Math.sin(a)], flat = ([x,,z]) => [x,z];
  return {
    power: {y:front, wrist:flat(along(powerRod+r-2*r*gas.power)), pin:pinAt(Math.PI+tilt+gas.angle)},
    displacer: {y:middle, wrist:[-displacerRod-r+2*r*gas.displacer,0], pin:pinAt(Math.PI+gas.angle+lead*Math.PI/180)},
    pipe: {low:flat(low), high:flat(high)}, tube: {left,right},
    cylinder: {axis:across, head, crown:powerRod+r+8},
  };
}
const bounds = [...circle([left,middle,0],0,displacerBore),...circle([0,0,0],1,rim),...circle([0,0,0],1,rim).map(([x,,z])=>[x,-9,z]),
  along(head,powerBore),along(head,-powerBore),[lamp,middle,ground],[0,-22,ground],[20,-22,ground],[rim+24,30,ground]];

const bulbAt = [rim+14,30,ground];
function gammaSpace(f) {
  const {path,gas:g} = f, flat = !f.camera, burst = f.broken ?? {};
  const c = scene(f.camera ?? {yaw:0,pitch:-isoPitch,perspective:false},[-110,middle,10],705,flat ? 0 : -23);
  c.fit(bounds,476,232,255,158);
  const {line,tube,barrel,pin,ring} = c, k = c.zoom();
  // Reservoir 1 is at the far end of the tube and 2 at the near end, with the power cylinder.
  // When 2 is the hot one the burner is there, and the wheel turns the other way.
  const { swapped } = path, spin = (swapped ? -1 : 1)*g.angle, far1 = swapped ? "cold" : "hot", near2 = swapped ? "hot" : "cold", tones = { hot, cold };
  const tint = name => depth(path[name],name==="hot",[250,1500],name==="hot" ? 500 : 450), flame = Math.max(.35,Math.min(1.25,.5+.75*(path.hot-500)/1000)), burnerAt = swapped ? right-14 : lamp, [tone1,tone2] = [tones[far1],tones[near2]];
  const lead = path.lead*Math.PI/180;
  const {wheel,stand,handle,link} = runningGear(c,{flat,rim,throwRadius:r,spin,inertia:path.inertia,ground,hub:31});
  const bar = (pts,width=7) => line(pts,ink,width*k)+line(pts,wall,(width-3)*k);

  // --- the displacer in its tube, with the flame under the hot end
  const near = left+hotGap+2*r*g.displacer, far = near+length, wrist = far+displacerRodEnd;
  const bore = (a,b,R,tone,fill,alpha,face) => barrel([a,middle,0],[b,middle,0],R,tone,fill,alpha,face);
  const inward = g.flow>0!==!!swapped; // towards reservoir 1
  const gap = (displacerBore+body)/2, hotSpot = (left+near)/2, coldSpot = (far+right)/2;
  const ways = [1,-1].map(side => {
    const way = [[coldSpot,middle,side*8],[coldSpot,middle,side*gap],[hotSpot,middle,side*gap],[hotSpot,middle,side*8]];
    const run = inward ? way : way.reverse(), half = [(near+far)/2+(inward ? -9 : 9),middle,side*gap];
    return line(run,ink,2,"none",'opacity=".35"')+
      line(run,ink,2.4,"none",`stroke-dasharray="2 8" stroke-dashoffset="${(inward ? -1 : 1)*Math.round(g.hotMass*300)}"`)+
      c.arrow(run[1],half,ink,7);
  }).join("");
  const cells = repeat(6,i => {
    const {active,full} = matrixCell(path,g,6,i), x = near+13+i*14, pts = [[x,middle,-11],[x,middle,11]];
    return line(pts,wall,4,"none",`opacity="${active}"`)+line(pts,hot,4,"none",`opacity="${full}"`);
  });
  const tubeParts = `<g class="displacer-tube">
    ${far1 in burst ? "" : bore(left,near,displacerBore,tone1,tone1,tint(far1))}${bore(far,right,displacerBore,tone2,tone2,tint(near2))}
    ${far1 in burst ? "" : bore(left,right,displacerBore,soft,wall,.2)}
    ${bore(near,far,body,ink,wall,1,wall)}${bore(near,far,body,ink,soft,.5)}<g class="regenerator">${cells}</g>
    ${line([[far,middle,0],[wrist,middle,0]],ink,3.6*k)}${bore(right-2,right+5,7,ink,wall,1,wall)}${ways}</g>`;
  const feet = bar([[-196,middle,-displacerBore],[-196,middle,ground]])+bar([[-262,middle,-displacerBore],[-262,middle,ground]]);
  const burner = `<g class="spirit-lamp">${tube([burnerAt,middle,ground],[burnerAt,middle,ground+14],2,17,12,ink,wall,1)}
    ${line([[burnerAt,middle,ground+14],[burnerAt,middle,ground+20]],ink,4*k)}
    <g class="flame">${path.hot>330 ? line([[-9,0],[-5,15],[0,28],[6,13],[9,0],[-9,0]].map(([x,z]) => [burnerAt+x,middle,ground+21+z*flame]),hot,2,hot) : ""}</g></g>`;

  // --- the power cylinder, which points at the shaft too
  const at = powerRod+r-2*r*g.power, crown = at+8;
  const lying = (a,b,R,tone,fill,alpha,face) => barrel(along(a),along(b),R,tone,fill,alpha,face);
  const out = g.powerFlow>=0, between = t => low.map((x,i)=>x+(high[i]-x)*t);
  const pipe = `<g class="transfer-duct">${barrel(low,high,5,ink,wall,1)}${barrel(low,high,5,ink,tone2,.55)}
    ${barrel([port,y,displacerBore-3],[port,y,displacerBore+3],8,ink,wall,1,wall)}
    ${c.arrow(between(out ? .2 : .8),between(out ? .62 : .38),ink,7)}</g>`;
  const power = `<g class="power-cylinder">${near2 in burst ? "" : lying(crown,head,powerBore,tone2,tone2,tint(near2))+lying(mouth,head,powerBore,soft,wall,.25)}
    ${lying(at-7,crown,powerBore-1,ink,wall,1,wall)}</g>${link(along(at),Math.PI+tilt+spin,front,tone2)}`;

  const [px,,pz] = along(mouth+10,powerBore-3), post = bar([[px,-6,pz],[px,-6,ground]]);
  const base = `<g class="shaft-stand">${line([[px,-6,ground],[px,middle,ground]],soft,4*k)}${line([[-262,middle,ground],[0,middle,ground],[0,-22,ground]],soft,4*k)}
    ${line([[-22,-22,ground],[22,-22,ground]],soft,4*k)}</g>`;
  const model = `<g class="gamma-engine">${base}${c.order([[[0,-22,0],stand],[[0,-4,0],post],[[0,0,0],wheel],...lit(c,f,bulbAt,[20,-22,ground]),
    [[0,middle,0],feet+burner+tubeParts+link([wrist,middle,0],Math.PI+spin+lead,middle,tone1)],[[0,front,0],pipe+power]])}${handle}${Object.entries(burst).map(([side,seconds]) => shards(c,seconds,side,side===far1 ? { a:[left,middle,0], b:[right,middle,0], radius:displacerBore, ground } : { a:along(mouth), b:along(head), radius:powerBore, ground })).join("")}</g>`;
  const rpm = rpmText(g.rpm,4);
  const notes = callout(c,13,96,"Air pipe",[port-5,y,(low[2]+high[2])/2])+callout(c,13,flat ? 128 : 126,"Displacer",[near+24,middle,body-4]);
  const spots = { flames:path.hot>330 ? [[burnerAt,middle,ground+34]] : [], [far1]:[hotSpot,middle,0], [near2]:[coldSpot,middle,0], power:along((crown+head)/2), regenerator:[(near+far)/2,middle,0],
    source:[burnerAt,middle,ground+34], sink:[swapped ? left : right,middle,-displacerBore], backwards:!!swapped, work:[0,4,0], bulb:[bulbAt,10*k,c], rim,
    torch:[swapped ? right-38 : left+38,middle,-displacerBore], ice:swapped ? [left+30,middle,displacerBore] : along((head+mouth)/2,-powerBore) };
  return { c, model, notes, spots, labels:[[sideName("gamma",2,swapped)+" · "+path[near2]+" K",tone2],["Flywheel · "+rpm,ink],[sideName("gamma",1,swapped)+" · "+path[far1]+" K",tone1],["Displacer lead · "+path.lead+"°",ink]],
    description:`Gamma Stirling engine. Displacer leads the power piston by ${path.lead}°. One shared flywheel at ${rpm.trim()}. ${sideName("gamma",1,swapped)} ${path[far1]} K, ${sideName("gamma",2,swapped)} ${path[near2]} K` };
}
// From the cold face of the displacer to its wrist pin.
const displacerRodEnd = -displacerRod-r-(left+hotGap+length);

const gammaStage = frame => stageOf(gammaSpace,{...frame,camera:frame.camera ?? (frame.depth ? cameraState(0,0,false) : undefined)});

return {layout, gammaSpace, gammaStage};
})();
// labs/pancake.js
const module74 = (() => {
const { scene, rpmText, circle, isoPitch, repeat, ink, soft, wall, hot, cold } = module8;
const { pancake, pancakeLimits } = module2;
const { runningGear, callout, stageOf, sideName, depth } = module69;
const { matrixCell } = module70;
const { shards } = module71;
const { lit } = module72;

// One drawing for every view. The power cylinder stands in the middle of the
// cold plate and its rod ends on the hub. Behind it come the wheel, the stand
// and the displacer rod, which goes through the plate to one side. Face on, the
// cylinder would hide that rod. Flat therefore looks at the engine from the
// side, across the shaft, which is at the origin along y.
const { radius:r, displacerRod, powerRod, chamber, displacer, thickness, gap, plate, top, bore, powerGap, hole } = pancake;
const turn = 2*Math.PI;
const roof = top-plate, floor = roof-2*gap-2*r-thickness, base = floor-plate;
const middle = 27, liftAt = -34, standY = -17, back = -25;
const plateAt = { middle, liftAt, standY }; // the planes of the power piston and of the displacer rod
const view = 53; // the starting direction, from which both rods are in sight
const rim = 54, crown = 5; // the wheel, and how far the crown is beyond the wrist pin
const head = -powerRod-r-crown-powerGap, mouth = head+powerGap+2*r+12;
const bounds = [...circle([0,middle,top],2,chamber),...circle([0,middle,base-22],2,chamber*.7),
  ...circle([0,middle,base],2,chamber),...circle([0,0,0],1,rim)];

const bulbAt = [-26,86,top];
function pancakeSpace(f) {
  const {path,gas:g} = f, flat = !f.camera, burst = f.broken ?? {};
  const c = scene(f.camera ?? {yaw:0,pitch:-isoPitch,perspective:false},[0,middle-20,-35],640,flat ? -90 : view);
  c.fit(bounds,476,232,255,158);
  const {line,tube,barrel} = c, k = c.zoom(), above = c.eye[2] >= -.01;
  // Plate 1 is below and 2 above, with the power cylinder. Either can be the hot one.
  const { swapped } = path, below1 = swapped ? "cold" : "hot", above2 = swapped ? "hot" : "cold", tones = { hot, cold }, [tone1,tone2] = [tones[below1],tones[above2]];
  const tint = name => depth(path[name],name==="hot",pancakeLimits.hot,300);
  // --- the chamber. A quarter is cut out of everything but the hot plate, so
  // that the air on both sides of the displacer shows in every view. Flat shows
  // the whole section. Each part is a slab: its side, its two cut faces, its top.
  const from = -.05*turn, until = .19*turn;
  const arc = (R,z,a,b) => circle([0,middle,z],2,R,a,b);
  const faces = a => -Math.sin(a)*c.eye[0]+Math.cos(a)*c.eye[1]; // of a cut face that looks towards larger angles
  const spot = (a,R,z) => [R*Math.cos(a),middle+R*Math.sin(a),z];
  const both = (pts,tone,alpha,edge) => line(pts,"none",0,wall)+line(pts,edge,1.5,tone,`fill-opacity="${alpha}"`);
  // The part of the rim in view runs half a turn about the eye's bearing.
  const bearing = Math.atan2(c.eye[1],c.eye[0]);
  const rimParts = cut => {
    const n = 48, out = [];
    let run = [];
    for (let i=0;i<=n;++i) {
      const a = bearing-Math.PI/2+i*Math.PI/n, b = ((a%turn)+turn)%turn;
      if (cut && (b<until || b-turn>from)) { if (run.length>1) out.push(run); run=[]; }
      else run.push(a);
    }
    if (run.length>1) out.push(run);
    return out;
  };
  function slab(lo,hi,R,{side,sideAlpha=1,face=side,faceAlpha=sideAlpha,edge=side,cut=true,lid=true}) {
    if (flat) return both([[0,middle-R,lo],[0,middle+R,lo],[0,middle+R,hi],[0,middle-R,hi],[0,middle-R,lo]],side,sideAlpha,edge);
    const z = above ? hi : lo;
    const walls = rimParts(cut).map(run => both([...run.map(a=>spot(a,R,lo)),...run.toReversed().map(a=>spot(a,R,hi)),spot(run[0],R,lo)],side,sideAlpha,edge)).join("");
    const open = cut ? [[from,1],[until,-1]].filter(([a,sign]) => sign*faces(a)>0).map(([a]) =>
      both([spot(a,0,lo),spot(a,R,lo),spot(a,R,hi),spot(a,0,hi),spot(a,0,lo)],side,sideAlpha,edge)).join("") : "";
    const pie = cut ? [spot(0,0,z),...arc(R,z,until,from+turn),spot(0,0,z)] : arc(R,z);
    return open+walls+(lid ? both(pie,face,faceAlpha,edge) : "");
  }
  const low = floor+gap+2*r*g.displacer, high = low+thickness;
  const wrist = -displacerRod-r+2*r*g.displacer;
  // Air slips round the edge of the displacer, in the plane of each cut.
  const edge = (chamber+displacer)/2, down = g.flow>0!==!!swapped;
  // From behind, the rest of the chamber stands in front of the opening.
  const cuts = flat ? [-Math.PI/2,Math.PI/2] : Math.cos(bearing-(from+until)/2) < .1 ? [] : [[from,1],[until,-1]].filter(([a,sign]) => sign*faces(a)>0).map(([a])=>a);
  const round = cuts.map(a => {
    const above = (high+roof)/2, below = (floor+low)/2;
    const way = [spot(a,46,above),spot(a,edge,above),spot(a,edge,below),spot(a,46,below)];
    const run = down ? way : way.reverse(), head = ink;
    return line(run,head,2,"none",'opacity=".35"')+line(run,ink,2.4,"none",`stroke-dasharray="2 8" stroke-dashoffset="${(down ? -1 : 1)*Math.round(g.hotMass*700)}"`)+
      c.arrow(run[2],run[3],ink,7);
  }).join("");
  const cells = cuts.map(a => repeat(6,i => {
    const {active,full} = matrixCell(path,g,6,i), pts = [spot(a,displacer-6-i*7,low+2.5),spot(a,displacer-6-i*7,high-2.5)];
    return line(pts,wall,3,"none",`opacity="${active}"`)+line(pts,hot,3,"none",`opacity="${full}"`);
  })).join("");
  const chamberParts = [
    below1 in burst ? "" : slab(base,floor,chamber,{side:tone1,face:tone1,faceAlpha:.55,cut:false}),
    below1 in burst ? "" : slab(floor,low,chamber,{side:tone1,sideAlpha:tint(below1),edge:tone1,lid:false}),
    slab(low,high,displacer,{side:soft,sideAlpha:.5,face:soft,edge:ink})+`<g class="regenerator">${cells}</g>`,
    (above2 in burst ? "" : slab(high,roof,chamber,{side:tone2,sideAlpha:tint(above2),edge:tone2,lid:false}))+line([[0,liftAt,high],[0,liftAt,roof]],ink,3.4*k),
    above2 in burst ? "" : slab(roof,top,chamber,{side:tone2,sideAlpha:.85,faceAlpha:.3,edge:tone2}),
  ];
  const vessel = `<g class="pancake-chamber">${(above ? chamberParts : chamberParts.reverse()).join("")}${round}</g>`;
  const warmIn = `<g class="heat-in">${[-.9,-.3,.3,.9].map(u => {
    const x = flat ? [0,middle+u*60] : spot(bearing+u*.75,chamber,0), ends = [[x[0],x[1],base-21],[x[0],x[1],base-4]], [from,to] = swapped ? ends.reverse() : ends; // heat comes in, or goes out
    return line([from,to],tone1,3)+c.arrow(from,to,tone1,7);
  }).join("")}</g>`;

  // --- what stands on the cold plate
  const spin = (swapped ? -1 : 1)*g.angle, lead = path.lead*Math.PI/180;
  // Both cylinders are below the shaft, so the cranks are as far apart as the lead.
  const p = Math.PI/2+spin, d = p+lead, xp = -powerRod-r+2*r*g.power;
  const {wheel,stand,handle,link,disc} = runningGear(c,{flat:false,rim,throwRadius:r,spin,inertia:path.inertia*250,ground:top,hub:18,standY,back});
  const lift = line([[0,liftAt,top],[0,liftAt,wrist]],ink,3.4*k)+tube([0,liftAt,top],[0,liftAt,top+6],2,7,7,ink,wall,1);
  const upright = (a,b,R,tone,fill,alpha,face) => barrel([0,middle,a],[0,middle,b],R,tone,fill,alpha,face);
  const out = g.powerFlow>=0;
  const cylinder = `<g class="power-cylinder">${upright(head,head+3,bore+5,ink,wall,1,wall)}
    ${upright(head+3,xp-crown,bore,tone2,tone2,tint(above2))}${upright(head,mouth,bore,soft,wall,.25)}
    ${upright(xp-crown,xp+crown,bore-1,ink,wall,1,wall)}</g>${link([0,middle,xp],p,middle,tone2)}`;
  const machine = c.order([[[0,liftAt,0],lift+disc+link([0,liftAt,wrist],d,liftAt,tone1,back)],[[0,standY,0],stand],[[0,0,0],wheel],[[0,middle,0],cylinder],...lit(c,f,bulbAt,[-20,standY,top])]);
  const coldOut = (flat ? [[0,middle+62],[0,middle+78]] : [[66,middle-20],[82,middle-20]]).map(([x,y]) => { const ends = [[x,y,top+3],[x,y,top+20]], way = swapped ? ends.reverse() : ends; return line(way,tone2,3)+c.arrow(...way,tone2,7); }).join("");
  // Air passes between the chamber and the cylinder through a hole in the plate.
  const ends = [[0,middle,roof-2],[0,middle,head+15]];
  const port = `<g class="transfer-duct">${line([[0,middle,roof-2],[0,middle,head+4]],ink,2.4,"none",'stroke-dasharray="2 6"')}${xp-crown-head>11 || !out ? c.arrow(...(out ? ends : ends.toReversed()),ink,6) : ""}</g>`;
  const parts = [vessel,coldOut+machine+port];
  const model = `<g class="gamma-engine pancake-engine">${(above ? parts : parts.reverse()).join("")}${warmIn}${flat ? "" : handle}${Object.entries(burst).map(([side,seconds]) => shards(c,seconds,side,{ a:[0,middle,side===below1 ? base : high], b:[0,middle,side===below1 ? low : top], radius:chamber, ground:base-18 })).join("")}</g>`;
  const rpm = rpmText(g.rpm,3);
  const notes = flat ? callout(c,497,132,"Power piston",[0,middle+bore,head+14])+callout(c,13,176,"Displacer",spot(cuts[0],displacer-48,(low+high)/2))
    : callout(c,13,118,"Power piston",[0,middle+bore,head+14])+(cuts.length ? callout(c,497,222,"Displacer",spot(cuts[0],displacer-48,(low+high)/2)) : "");
  // Point at the air where the chamber is cut open, and at its rim from behind.
  // Notes on the left point at the cut that is further left on the page.
  const across = (cuts.length ? cuts : [bearing-.6,bearing+.6]).map(a => [c.pt(spot(a,chamber,0))[0],a]).sort((p,q) => p[0]-q[0]).map(([,a]) => a);
  const seen = (R,z,right) => spot(across.at(right ? -1 : 0),cuts.length ? R : chamber,z);
  const plates = [seen(chamber-12,(base+floor)/2),seen(chamber-12,(roof+top)/2,true)], sides = [flat ? [0,middle+chamber*.7,base] : spot(bearing+.75,chamber,(base+floor)/2),flat ? [0,middle-chamber*.6,top] : spot(bearing-1.3,chamber*.66,top)];
  if (swapped) { plates.reverse(); sides.reverse(); }
  const spots = { [below1]:seen(52,(floor+low)/2), [above2]:seen(66,(high+roof)/2), power:[0,middle,(head+3+xp-crown)/2], regenerator:seen(displacer-32,(low+high)/2),
    source:plates[0], sink:plates[1], backwards:!!swapped, work:[0,4,0], bulb:[bulbAt,10*k,c], rim,
    torch:sides[0], ice:sides[1], tilt:flat ? 38 : 7 };
  return { c, model, notes, spots, labels:[["Displacer lead · "+path.lead+"°",ink],["Flywheel · "+rpm,ink],[sideName("pancake",1,swapped)+" · "+path[below1]+" K",tone1],[sideName("pancake",2,swapped)+" · "+path[above2]+" K",tone2]],
    description:`Pancake Stirling engine. ${sideName("pancake",1,swapped)} ${path[below1]} K below, ${sideName("pancake",2,swapped)} ${path[above2]} K above. Displacer leads the power piston by ${path.lead}°. Flywheel at ${rpm.trim()}` };
}

const pancakeStage = frame => stageOf(pancakeSpace,{...frame,camera:undefined});

return {plateAt, pancakeSpace, pancakeStage};
})();
// labs/syringes.js
const module75 = (() => {
const { scene, rpmText, circle, isoPitch, repeat, ink, soft, paper, wall, hot, cold } = module8;
const { syringes } = module3;
const { runningGear, callout, stageOf, sideName } = module69;
const { matrixCell } = module70;
const { shards } = module71;
const { lit } = module72;

// Two syringes lie side by side on a board, one on each side of the wheel.
// From the side one would hide the other, so Flat looks straight down at the
// board. All views come from this one drawing. The shaft is at the origin.
const { radius:r, rod, bore, plunger, gap, barrel:length, tip } = syringes;
const front = 24, behind = -30, standY = -15, back = -21, rim = 62, ground = -74;
const closed = -rod-r-plunger-gap, open = closed+length; // the two ends of a barrel
const bend = closed-tip-16, middle = (front+behind)/2, lamp = closed+12;
const board = [[bend-14,54],[74,54],[74,-58],[bend-14,-58]];
const bounds = [...board.map(([x,y]) => [x,y,ground]),...circle([0,0,0],1,rim),[lamp,front,ground]];
const share = (x,[lo,hi]) => Math.max(.2,Math.min(.85,.2+.45*(x-lo)/(hi-lo)));
const dish = [closed+30,18]; // clear of the posts

const bulbAt = [58,42,ground];
function syringeSpace(f) {
  const {path,gas:g} = f, flat = !f.camera;
  const c = scene(f.camera ?? {yaw:0,pitch:90-isoPitch,perspective:false},[-90,0,-20],700,flat ? 0 : -24);
  c.fit(bounds,476,228,255,159);
  const {line,tube,barrel,pin} = c, k = c.zoom();
  // The syringe in front and the one behind, whichever is hot. See `swapped` in js/syringes.js.
  const { swapped } = path, spin = (swapped ? -1 : 1)*g.angle, names = swapped ? ["cold","hot"] : ["hot","cold"], tones = { hot, cold };
  const half = path.lead*Math.PI/360;
  const {wheel,stand,link,disc,handle} = runningGear(c,{flat:false,rim,throwRadius:r,spin,inertia:path.inertia*1e4/60,ground,hub:27,standY,back});
  const bar = (pts,width=7) => line(pts,ink,width*k)+line(pts,wall,(width-3)*k);

  // One syringe: the glass barrel with its flange, the plunger and its rod.
  function syringe(y,travel,angle,tone,alpha,from,broken=false) {
    const wrist = -rod-r+2*r*travel, face = wrist-plunger;
    const part = (a,b,R,edge,fill,opacity,near) => barrel([a,y,0],[b,y,0],R,edge,fill,opacity,near);
    const cradle = x => bar([[x,y,ground],[x,y,-bore]],9);
    const piston = (a,b) => part(a,b,bore-2,ink,wall,1,wall)+part(a,b,bore-2,ink,soft,.35,"none");
    // The piston hides the far rims of the air and the glass, unless the far end is the closed one.
    const rims = c.eye[0]>0 ? undefined : "none";
    // From the nozzle to the thumb plate. Whatever is nearer the camera is drawn later,
    // and the glass over what is in it.
    const nozzle = `<g class="nozzle">${part(closed-tip,closed,4,soft,wall,1)}${part(closed-tip,closed,4,tone,tone,alpha)}</g>`;
    const air = broken ? "" : part(closed,face,bore-1,tone,tone,alpha,rims), inside = piston(face,open), outside = piston(open,wrist-3);
    const glass = broken ? "" : `<g class="glass">${part(closed,open,bore,soft,wall,.16,rims)}</g>`;
    const flange = broken ? "" : `<g class="flange">${part(open-3,open,bore+6,ink,wall,1,wall)}</g>`;
    const plate = `<g class="thumb-plate">${part(wrist-4,wrist,bore+2,ink,wall,1,wall)}</g>`;
    const body = `<g class="syringe">${cradle(closed+56)}${cradle(open-8)}
      ${(c.eye[0]>0 ? [nozzle,air,inside,glass,flange,outside,plate] : [plate,outside,flange,inside,air,glass,nozzle]).join("")}
      ${broken ? "" : repeat(6,i => line([[closed+12+i*12,y,bore],[closed+12+i*12,y+(i%2 ? 3.5 : 6),bore-1]],soft,1.4))}
      </g>`;
    return {body, link:link([wrist,y,0],Math.PI+angle,y,tone,from)};
  }
  const alpha = { hot:share(path.hot,[400,700]), cold:share(625-path.cold,[275,350]) }, travel = { hot:g.displacer, cold:g.power }, kelvin = { hot:path.hot, cold:path.cold };
  const [hotOne,coldOne] = [[front,spin+half,4],[behind,spin-half,back]].map(([y,angle,from],i) => syringe(y,travel[names[i]],angle,tones[names[i]],alpha[names[i]],from,f.broken?.[names[i]]!==undefined));

  // The tube runs from tip to tip, with the steel wool in its middle.
  const way = [[closed-tip+3,front,0],[bend,front,0],[bend,behind,0],[closed-tip+3,behind,0]];
  const toHot = g.flow>0!==!!swapped, [a,b] = [middle-13,middle+13];
  const arm = (y,sign) => [[bend,y-sign*9,0],[bend,y+sign*3,0]];
  const ends = sign => sign>0 ? arm : (y,s) => arm(y,s).reverse();
  const arrows = [(b+front)/2+1,(a+behind)/2-1].map(y => c.arrow(...ends(toHot ? 1 : -1)(y,1),ink,6)).join("");
  const wool = `<g class="regenerator">${tube([bend,a,0],[bend,b,0],1,8,8,ink,wall,1)}${repeat(6,i => {
    const {active,full} = matrixCell(path,g,6,i), y = swapped ? a+3+i*4 : b-3-i*4, pts = [[bend-6,y,5],[bend+6,y,5]];
    return line(pts,soft,2.6*k,"none",`opacity="${active}"`)+line(pts,hot,2.6*k,"none",`opacity="${full}"`);
  })}</g>`;
  const hose = `<g class="transfer-duct">${line(way,ink,9*k)}${line(way,wall,6*k)}
    ${line(way,ink,1.8,"none",`opacity=".7" stroke-dasharray="2 7" stroke-dashoffset="${((swapped ? 1 : -1)*Math.round(g.hotMass*240))}"`)}${wool}${arrows}</g>`;

  const lampAt = (y,T) => { const size = Math.max(.5,Math.min(2,.75+.6*(T-400)/300)); return `<g class="spirit-lamp">${tube([lamp,y,ground],[lamp,y,ground+17],2,18,13,ink,wall,1)}
    ${line([[lamp,y,ground+17],[lamp,y,ground+23]],ink,4*k)}
    <g class="flame">${line([[-7,0],[-4,11],[0,24],[5,10],[7,0],[-7,0]].map(([x,z]) => [lamp+x,y,ground+23+z*size]),hot,2,hot)}</g></g>`; };
  // A flame under a syringe that is warmer than the room, and a dish under one that is not:
  // cool water, or ice where it is colder still.
  function source(y,T) {
    if (T>330) return lampAt(y,T);
    const ice = T<285, x = dish[0], R = dish[1], top = ground+11;
    return `<g class="cooling">${tube([x,y,ground],[x,y,top],2,R,R,ink,cold,ice ? .2 : .34)}
      ${ice ? [[-9,-4],[1,5],[8,-6],[-2,-9],[-8,6]].map(([u,v]) => line([[x+u-4,y+v-3,top],[x+u+4,y+v-3,top],[x+u+4,y+v-3,top+7],[x+u-4,y+v-3,top+7],[x+u-4,y+v-3,top]],ink,1.3,"#dff1fb")).join("")
        : [-5,3].map(v => line([[x-10,y+v,top],[x-4,y+v+2,top],[x+3,y+v-1,top],[x+10,y+v+1,top]],ink,1.3)).join("")}</g>`;
  }
  const sources = names.map((name,i) => source(i ? behind : front,kelvin[name]));
  const edge = board.map(([x,y]) => [x,y,ground]), under = board.map(([x,y]) => [x,y,ground-7]);
  const plank = (pts,fill) => line([...pts,pts[0]],soft,1.6,fill);
  const sides = flat ? "" : edge.map((p,i) => plank([p,edge[(i+1)%4],under[(i+1)%4],under[i]],wall)).join("");
  const base = `<g class="board">${sides}${plank(edge,paper)}<path d="M${edge.map(p => c.pt(p).join(" ")).join("L")}Z" fill="${soft}" opacity=".13"/></g>`;
  const model = `<g class="gamma-engine syringe-engine">${base}${c.order([[[0,behind,0],coldOne.link],[[0,back,0],disc],[[0,standY,0],stand],[[0,0,0],wheel],...lit(c,f,bulbAt,[20,standY,ground]),
    [[0,front,0],hotOne.link],[[open,behind,0],sources[1]+coldOne.body],[[open,front,0],sources[0]+hotOne.body],[[bend,middle,0],hose]])}${flat ? "" : handle}${Object.entries(f.broken ?? {}).map(([side,seconds]) => { const y = side===names[0] ? front : behind; return shards(c,seconds,side,{ a:[closed,y,0], b:[open,y,0], radius:bore, ground }); }).join("")}</g>`;
  const rpm = rpmText(g.rpm,3);
  const notes = callout(c,13,flat ? 66 : 122,"Steel wool",[bend,flat ? b-26 : middle,flat ? 0 : 8],"below")+
    (flat && kelvin[names[0]]>330 ? callout(c,13,268,"Flame",[lamp-12,front+13,0],"above") : "");
  const face = travel => -rod-r+2*r*travel-plunger;
  const place = name => { const first = name===names[0]; return [(closed+face(travel[name]))/2,first ? front : behind,0]; }, depthOf = name => name===names[0] ? front : behind;
  const flames = names.map((name,i) => kelvin[name]>330 ? [lamp,i ? behind : front,ground+32] : null).filter(Boolean);
  const spots = { flames, hot:place("hot"), cold:place("cold"), regenerator:[bend,middle,0],
    source:[lamp,depthOf("hot"),ground+34], sink:[closed+40,depthOf("cold"),0], work:[0,4,0], bulb:[bulbAt,10*k,c], rim, backwards:!!swapped,
    torch:[closed+34,depthOf("hot"),flat ? 0 : -bore], ice:[closed+44,depthOf("cold"),bore] };
  const title = name => [sideName("syringes",name===names[0] ? 1 : 2,swapped)+" · "+kelvin[name]+" K",tones[name]];
  return { c, model, notes, spots, labels:[title(names[1]),["Flywheel · "+rpm,ink],title(names[0]),["Hot piston lead · "+path.lead+"°",ink]],
    description:`Stirling engine made of two glass syringes. ${sideName("syringes",1,swapped)} ${kelvin[names[0]]} K, ${sideName("syringes",2,swapped)} ${kelvin[names[1]]} K. The hot piston leads by ${path.lead}°. Flywheel at ${rpm.trim()}` };
}
const syringeStage = frame => stageOf(syringeSpace,{...frame,camera:undefined});

return {syringeSpace, syringeStage};
})();
// labs/patch.js
const module76 = (() => {
// Puts a new picture in place of the last one and touches only what is different. To read
// the whole of it again for every frame takes longer than all the rest.

// The elements at the top level of some SVG.
function pieces(svg) {
  const tags = /<(\/?)[a-zA-Z][^>]*?(\/?)>/g, out = [];
  let depth = 0, start = 0;
  for (let tag;(tag = tags.exec(svg));) {
    if (!depth && !tag[1]) start = tag.index;
    depth += tag[1] ? -1 : tag[2] ? 0 : 1;
    if (!depth) out.push(svg.slice(start,tags.lastIndex));
  }
  return out;
}
// A picture as a tree. A group is { open, inside }, with its tag and what is in it, and
// anything else is { svg }.
function tree(svg) {
  const root = { open:"<g>", inside:[] }, tags = /<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g, groups = [root];
  let depth = 0, start = 0; // within a shape or a text
  for (let tag;(tag = tags.exec(svg));) {
    const [all,close,name,own] = tag, here = groups.at(-1);
    if (!depth && name==="g") {
      if (own) here.inside.push({ svg:all });
      else if (close) groups.pop();
      else { const it = { open:all, inside:[] }; here.inside.push(it); groups.push(it); }
      continue;
    }
    if (!depth && !close) start = tag.index;
    depth += close ? -1 : own ? 0 : 1;
    if (!depth) here.inside.push({ svg:svg.slice(start,tags.lastIndex) });
  }
  return root;
}
const text = node => node.inside ? node.open+node.inside.map(text).join("")+"</g>" : node.svg;

// Takes the writing out of a picture, into one of its own with the same groups round it.
// A group of which nothing changes stays the same object.
const words = node => node.svg!==undefined && /^<text/.test(node.svg);
function apart(node) {
  const rest = [], written = [];
  let any = false;
  for (const it of node.inside) {
    if (words(it)) { written.push(it); any = true; continue; }
    if (!it.inside) { rest.push(it); continue; }
    const [plain,said] = apart(it);
    rest.push(plain);
    if (said.inside.length) { written.push(said); any = true; }
  }
  return [any ? { open:node.open, inside:rest } : node,{ open:node.open, inside:written }];
}

const shown = new WeakMap(); // what each picture on the page has now
function change(parent, old, next) {
  if (old.length!==next.length || parent.childElementCount!==next.length) { parent.innerHTML = next.map(text).join(""); return; }
  for (let i=0, at=parent.firstElementChild;i<next.length;++i) {
    const was = old[i], now = next[i], after = at.nextElementSibling;
    if (was!==now && !(was.svg!==undefined && was.svg===now.svg)) {
      if (was.inside && now.inside && was.open===now.open) change(at,was.inside,now.inside);
      else at.outerHTML = text(now);
    }
    at = after;
  }
}
// `picture` is a tree. Anything else that wrote there since makes it start again.
function patch(element, picture) {
  const was = shown.get(element);
  if (was && element.firstElementChild===was.first) change(element,was.inside,picture.inside);
  else element.innerHTML = picture.inside.map(text).join("");
  shown.set(element,{ inside:picture.inside, first:element.firstElementChild });
}

return {pieces, tree, text, apart, patch};
})();
// labs/blur.js
const module77 = (() => {
// Motion blur, as a camera makes it: the mean of what the engine looks like at many
// moments while the shutter is open. Each picture is the same drawing at another angle
// of the wheel. What looks the same in all of them is drawn once.

const { tree, text } = module76;

// Adding light makes an exact mean, also of glass that one can see through. A screen has
// only 256 steps of each colour, which would tint a sum of many faint layers. So take
// the mean of a few at a time, and then the mean of those.
const layers = list => `<g style="isolation:isolate">${list.map(([svg,share]) => `<g opacity="${share.toFixed(4)}" style="mix-blend-mode:plus-lighter">${svg}</g>`).join("")}</g>`;
function mean(list) {
  const few = 7, groups = [];
  for (let i=0;i<list.length;i+=few) { const some = list.slice(i,i+few); groups.push([layers(some.map(svg => [svg,1/some.length])),some.length/list.length]); }
  return `<g class="blurred" pointer-events="none">${groups.length>1 ? layers(groups) : groups[0][0]}</g>`;
}
// Writing stays sharp, as it is now. Shapes that move and follow each other are averaged
// together, since they cover each other. `kept` has the means of the last picture by their
// place in it, for a picture of the same moments.
const written = node => node.svg!==undefined && /^<(text|desc|title|style)/.test(node.svg);
const same = (a, b) => a===b || (a.svg!==undefined ? a.svg===b.svg : a.open===b.open && a.inside.length===b.inside?.length && a.inside.every((it,i) => same(it,b.inside[i])));
function blend(now, all, kept, place) {
  const [first] = all, alike = it => it.inside && it.open===first.open && it.inside.length===first.inside?.length;
  const average = (at, list) => { let it = kept.get(at); if (!it) kept.set(at,it = { svg:mean(list()) }); return it; };
  if (written(now)) return now;
  if (first.svg!==undefined || !alike(now) || !all.every(alike)) return text(now).includes("<text") ? now : average(place,() => all.map(text));
  const inside = [];
  let moving = [], words = [], from = 0;
  const flush = () => { if (moving.length) { const these = moving; inside.push(average(place+"."+from,() => all.map((_,k) => these.map(i => text(all[k].inside[i])).join("")))); } inside.push(...words); moving = []; words = []; };
  first.inside.forEach((it,i) => {
    const own = now.inside[i], still = kept.get(place+"s"+i) ?? all.every(other => same(other.inside[i],it));
    kept.set(place+"s"+i,still);
    const group = it.inside && [own,...all.map(other => other.inside[i])].every(other => other.inside && other.open===it.open && other.inside.length===it.inside.length);
    if (written(own)) words.push(own);
    else if (still && !group) { flush(); inside.push(it); }
    else if (group) { flush(); inside.push(blend(own,all.map(other => other.inside[i]),kept,place+"."+i+"g")); }
    else { if (!moving.length) from = i; moving.push(i); }
  });
  flush();
  return { open:first.open, inside };
}
// `now` is the picture to keep, with its writing. `then` are the drawings of the moments.
// All are trees. `sign` names the moments, so that the means of the same ones are used again.
const memory = { sign:null, kept:new Map() };
function blurred(now, then, sign) {
  if (then.length<2) return now;
  if (sign===undefined) return blend(now,then,new Map(),"");
  if (memory.sign!==sign) { memory.sign = sign; memory.kept = new Map(); }
  return blend(now,then,memory.kept,"");
}
// The same for a small part of a plot: `draw` makes it at a moment.
const smear = (draw, now, during = []) => during.length>1 ? text(blurred(tree(draw(now)),during.map(t => tree(draw(t))))) : draw(now);
// How much of the time the engine is in each quarter of its turn. A whole turn has as
// much of each, though its moments do not divide by four.
const isWhole = during => during.length===whole && during[1]>during[0] && during[whole-1]>3.8;
const quarters = during => [0,1,2,3].map(i => isWhole(during) ? .25 : during.filter(t => Math.min(3,Math.floor(t))===i).length/during.length);
// The line of a slider, filled up to where its thumb is: the mean of that.
function track(during, steps = 16) {
  const filled = x => during.filter(t => t/4>=x).length/during.length;
  return `linear-gradient(to right,${Array.from({length:steps+1},(_,i) => `color-mix(in srgb,var(--soft) ${Math.round(100*filled(i/steps))}%,var(--line))`).join()})`;
}

// Moments are at fixed angles, so that their drawings can be used again. The number of
// those of a whole turn has no factor in common with the six spokes: together they fill
// the gaps evenly.
const places = 74, whole = 37;
// Which of them to look at, when the engine is at `t`, from 0 to 4, and goes on by `by`
// while the shutter is open.
function moments(t, by, most = 24) {
  if (by>=4) return Array.from({length:whole},(_,i) => i*places/whole);
  const last = Math.round(t*places/4), count = Math.round(by*places/4), step = Math.max(1,Math.ceil(count/most)); // wider apart where the spokes overlap anyway
  return count<1 ? [] : Array.from({length:Math.floor(count/step)+1},(_,i) => last-i*step);
}
// The drawings by angle, for as long as `key` is the same. `draw` makes one. It is asked
// for only as many at a time as there is time for.
class Album {
  #key = null; #kept = new Map();
  take(key, list, draw, budget = 9) {
    if (key!==this.#key) { this.#key = key; this.#kept.clear(); }
    const until = performance.now()+budget, out = [];
    for (const place of list) {
      if (!this.#kept.has(place) && (out.length<2 || performance.now()<until)) this.#kept.set(place,tree(draw(4*place/places)));
      const it = this.#kept.get(place);
      if (it) out.push(it);
    }
    return out;
  }
}

return {blurred, smear, isWhole, quarters, track, places, moments, Album};
})();
// labs/gamma-plot.js
const module78 = (() => {
const { smear } = module77;
const { stageBand } = module66;
const left = 82, right = 484, top = 48, base = 254;
const round = n => Number(n.toFixed(2));
const x = angle => round(left + (right - left) * angle / (2 * Math.PI));
const y = travel => round(base - (base - top) * travel);
const text = (x, y, label, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${label}</text>`;
const plots = new WeakMap();

function backdrop(path) {
  const grid = [];
  for (let i = 0; i <= 4; i++) {
    const X = x(i * Math.PI / 2), Y = y(i / 4);
    grid.push(`<path d="M${X} ${top}V${base}M${left} ${Y}H${right}" stroke="var(--grid)"/>
      ${text(X, base + 22, i * 90)}${text(left - 10, Y + 6, i * 25, "end")}`);
  }
  // Plot the same linkage motion that drives the diagram, including both
  // ends of the revolution. Each part travels through its own full stroke.
  const states = Array.from({ length: 181 }, (_, i) => path.at(i / 45));
  const curve = key => states.map(s => `${x(s.angle)} ${y(s[key])}`).join("L");
  return `<g font-size="17" fill="currentColor">${grid.join("")}</g>
    <g font-size="18" fill="var(--ink)">
      ${text((left + right) / 2, 305, "Shaft angle (°)")}
      <g transform="translate(18 151) rotate(-90)">${text(0, 0, "Travel (% of stroke)")}</g>
    </g>
    <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>
    <g fill="none" stroke-width="3" stroke-linejoin="round">
      <path class="displacer-travel" d="M${curve("displacer")}" stroke="var(--accent)"><title>${path.drive==="syringes" ? "Hot piston" : "Hot displacer"}</title></path>
      <path class="power-travel" d="M${curve("power")}" stroke="var(--blue)" stroke-dasharray="9 5"><title>${path.drive==="syringes" ? "Cold piston" : "Cold power piston"}</title></path>
    </g>`;
}

function strokeChart({ path, gas:now, t, during }) {
  if (!plots.has(path)) plots.set(path, backdrop(path));
  const band = at => {
    const gas = at===t ? now : path.at(at), leg = path.states.findIndex(s=>s.angle>gas.angle);
    return leg>0 ? stageBand(x(path.states[leg-1].angle),x(path.states[leg].angle),top,base) : "";
  };
  // The diamond's tips remain visible when the two markers coincide.
  return `${smear(band,t,during)}<g fill="var(--ink)" font-size="19" font-weight="500">
      ${text(18, 25, `Shaft ${Math.round(now.angle * 180 / Math.PI)}°`, "start")}
      ${text(right, 25, `${path.drive==="syringes" ? "Hot piston" : "Displacer"} lead ${path.lead}°`, "end")}
    </g>${plots.get(path)}
    ${smear(at => { const gas = at===t ? now : path.at(at), X = x(gas.angle); return `<path d="M${X} ${top}V${base}" stroke="var(--soft)" stroke-dasharray="5 4" stroke-width="1.6"/>
    <g stroke="var(--paper)" stroke-width="2" stroke-linejoin="round">
      <path class="power-marker" transform="translate(${X} ${y(gas.power)})" d="M0 -11L11 0L0 11L-11 0Z" fill="var(--blue)"/>
      <circle class="displacer-marker" cx="${X}" cy="${y(gas.displacer)}" r="6" fill="var(--accent)"/>
    </g>`; },t,during)}`;
}

return {strokeChart};
})();
// js/stirling.js
const module79 = (() => {
// Closed Stirling cycle, per kg of ideal diatomic air. Pressure in kPa,
// v in m³/kg and specific energies in kJ/kg. Five active degrees of freedom.
const R = 0.287;
const cv = 2.5 * R;

function stirling({ hot = 900, cold = 300, ratio = 2, regeneration = 80 } = {}) {
  for (const [name, value, min, max] of [
    ["Hot reservoir (K)", hot, 250, 1500], ["Cold reservoir (K)", cold, 250, 1500],
    ["Expansion ratio", ratio, 1.2, 4], ["Regeneration (%)", regeneration, 0, 100],
  ]) {
    if (!Number.isFinite(value) || value < min || value > max) throw new RangeError(name + " out of range");
  }

  // Select the charge so the end of cold compression is at 100 kPa.
  const vMin = R * cold / 100, vMax = vMin * ratio;
  const capacity = cv * (hot - cold);
  const recovered = regeneration / 100 * capacity;
  const loss = capacity - recovered;
  // W = ∫ P dv = RT ln(v₂/v₁) on each isotherm. The two fixed-volume
  // transfers do no net piston work. Only unrecovered heat crosses the
  // external boundary of the gas and regenerator on each isochore.
  const expansion = R * hot * Math.log(ratio);
  const compression = R * cold * Math.log(ratio);
  const heat = expansion + loss, rejected = compression + loss;
  const W = expansion - compression;

  function state(T, v, work, stored, Q) {
    return { T, v, P: R * T / v, u: cv * T, h: (cv + R) * T,
      s: cv * Math.log(T / hot) + R * Math.log(v / vMin),
      W: work, stored, Q, phase: "Air", quality: null };
  }
  const states = [
    state(hot, vMin, 0, 0, 0),
    state(hot, vMax, expansion, 0, expansion),
    state(cold, vMax, expansion, recovered, expansion - loss),
    state(cold, vMin, W, recovered, W - loss),
    state(hot, vMin, W, 0, W),
  ];

  // Linear volume travel on each isotherm and linear temperature change
  // on each isochore. The teaching timeline has no physical time scale.
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the cycle");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t), f = t - i;
    const a = states[i], b = states[i + 1];
    if (i % 2 === 0) {
      const v = a.v + (b.v - a.v) * f;
      const w = R * a.T * Math.log(v / a.v);
      return state(a.T, v, a.W + w, a.stored, a.Q + w);
    }
    return state(a.T + (b.T - a.T) * f, a.v, a.W,
      a.stored + (b.stored - a.stored) * f, a.Q + (b.Q - a.Q) * f);
  }
  return { cycle: "stirling", states, at, kinds: ["isothermal", "isochoric", "isothermal", "isochoric"],
    hot, cold, ratio, regeneration, vMin, vMax, capacity, recovered, heat, rejected,
    Q: W, W, efficiency: W / heat, carnot: 1 - cold / hot };
}

// One flywheel carries a pair of concentric cam grooves.
// Each quarter-turn completes one leg. A half-cosine lift brings each
// follower to rest at the four changes of process.
function camPosition(t) {
  const leg = Math.floor(t);
  return leg + (1 - Math.cos(Math.PI * (t - leg))) / 2;
}

function stirlingDrive(params = {}) {
  const { drive = "wheel", inertia = .08 } = params;
  if (!["wheel", "pistons"].includes(drive) || !Number.isFinite(inertia) || inertia < .04 || inertia > .2) {
    throw new RangeError("Invalid Stirling drive");
  }
  const path = stirling(params);
  const rpm0 = 900, turn = 2 * Math.PI;
  // With 1 g of air the numerical work per kg in kJ/kg equals the work
  // in J. Use evacuated piston backs, massless followers and zero friction.
  const initial = inertia * (turn * rpm0 / 60) ** 2 / 2;
  const torque = path.W / turn;
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the cycle");
    const progress = camPosition(t);
    const s = path.at(progress);
    const angle = turn * t / 4, loadWork = path.W * t / 4;
    const kinetic = initial + (s.W - loadWork);
    const rpm = rpm0 * Math.sqrt(kinetic / initial);
    return { ...s, progress, angle, loadWork, kinetic, rpm };
  }
  // The wheel slows throughout cooling, compression and heating.
  // On expansion dK/dθ = P dv/dθ − torque. There is one zero either
  // side of the midpoint because the pressure times lift rate is
  // unimodal, vanishes at both ends and exceeds the load at mid-stroke.
  function extremum(left, right, rising) {
    for (let i = 0; i < 40; i++) {
      const t = (left + right) / 2;
      const dv = (path.vMax - path.vMin) * Math.sin(Math.PI * t);
      if ((at(t).P * dv > torque) === rising) right = t;
      else left = t;
    }
    return at((left + right) / 2).rpm;
  }
  return { ...path, drive, inertia, torque, at, states: [0,1,2,3,4].map(at),
    minRpm: extremum(0, .5, true), maxRpm: extremum(.5, 1, false) };
}

return {stirling, camPosition, stirlingDrive};
})();
// labs/flywheel.js
const module80 = (() => {
const { smear } = module77;
const { stageBand } = module66;
const { room, rpmText } = module8;
const { tabletop } = module0;
const reference = path => path.light ?? 0.04; // kg m²
const left = 82, right = 484, top = 48, base = 254;
const text = (x, y, value, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${value}</text>`;
const round = n => Number(n.toFixed(2));
const x = angle => round(left + (right - left) * angle / (2 * Math.PI));
const plots = new WeakMap();

function backdrop(path) {
  // At a given crank angle the gas and load have done the same work for
  // both wheels. Equate ΔK = I(ω² − ω₀²)/2. The rpm conversion cancels.
  const start = path.states[0].rpm, light = reference(path);
  const compare = rpm => Math.sqrt(start ** 2 + path.inertia / light * (rpm ** 2 - start ** 2));
  // Set the range from the light wheel so adjusting inertia leaves the axes fixed.
  const low = compare(path.minRpm), high = compare(path.maxRpm);
  const span = high - low;
  const step = [1, 2, 5, 10, 20, 25, 50, 75, 100, 150, 200, 250, 300, 400].find(s => 5 * s >= span);
  const bottom = start - step * Math.ceil((start - low + span * .04) / step);
  const ceiling = start + step * Math.ceil((high - start + span * .04) / step);
  const y = rpm => round(base - (base - top) * (rpm - bottom) / (ceiling - bottom));
  const grid = [];
  for (let rpm = bottom; rpm <= ceiling; rpm += step) {
    const ref = rpm === start ? 'stroke="var(--soft)" stroke-width="2" stroke-dasharray="2 5"' : 'stroke="var(--grid)"';
    grid.push(`<path d="M${left} ${y(rpm)}H${right}" ${ref}/>${text(left - 10, y(rpm) + 6, rpm, "end")}`);
  }
  for (const deg of [0, 90, 180, 270, 360]) {
    const X = x(deg * Math.PI / 180);
    grid.push(`<path d="M${X} ${top}V${base}" stroke="var(--grid)"/>${text(X, base + 22, deg)}`);
  }
  const states = [path.states[0]];
  for (let i = 0; i < path.kinds.length; i++) {
    // The Otto and Diesel cranks dwell on isochores. Stirling cams keep turning.
    if (path.states[i].angle === path.states[i + 1].angle) continue;
    const count = Math.ceil(120 * (path.states[i + 1].angle - path.states[i].angle) / Math.PI);
    for (let j = 1; j <= count; j++) states.push(path.at(i + j / count));
  }
  const line = f => states.map(s => `${x(s.angle)} ${y(f(s.rpm))}`).join("L");
  const svg = `<g font-size="17" fill="currentColor">
    ${grid.join("")}
    <g fill="var(--ink)" font-size="18">
      ${text((left + right) / 2, 305, path.cycle === "stirling" ? "Shaft angle (°)" : "Crank angle (°)")}
      <g transform="translate(18 151) rotate(-90)">${text(0, 0, "Speed (rpm)")}</g>
    </g></g>
    <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>
    <g fill="none" stroke-linejoin="round">
      ${path.inertia === light ? "" : `<path class="light-wheel" d="M${line(compare)}" stroke="var(--blue)" stroke-width="2.5" stroke-dasharray="7 5"><title>Light wheel · ${tabletop(path.drive) ? light*1e4+" kg cm²" : light+" kg m²"}</title></path>`}
      <path class="wheel-speed" d="M${line(rpm => rpm)}" stroke="var(--accent)" stroke-width="3"><title>Selected wheel · ${tabletop(path.drive) ? Number((path.inertia*1e4).toFixed(1))+" kg cm²" : path.inertia+" kg m²"}</title></path>
    </g>`;
  return { svg, y, compare };
}

function flywheelChart({ path, gas, leg, t, during }) {
  if (!plots.has(path)) plots.set(path, backdrop(path));
  const { svg, y, compare } = plots.get(path);
  const band = at => {
    const i = at===t ? leg : Math.min(path.kinds.length-1,Math.floor(at));
    return i!=null && at!==4 ? stageBand(x(path.states[i].angle),x(path.states[i+1].angle),top,base) : "";
  };
  const marker = at => {
    const then = at===t ? gas : path.at(at), X = x(then.angle), Y = y(then.rpm), other = y(compare(then.rpm));
    return `<path d="M${X} ${top}V${base}" stroke="var(--accent)" stroke-dasharray="5 4" stroke-width="1.6"/>
    ${Math.abs(other - Y) < 14 ? "" : `<circle cx="${X}" cy="${other}" r="4.5" fill="var(--paper)" stroke="var(--blue)" stroke-width="2.5"/>`}
    <circle cx="${X}" cy="${Y}" r="13" fill="var(--accent)" opacity=".17"/>
    <circle class="wheel-marker" cx="${X}" cy="${Y}" r="6" fill="var(--accent)" stroke="var(--paper)" stroke-width="2"/>`;
  };
  const angle = Math.round(gas.angle * 180 / Math.PI);
  return `${smear(band,t,during)}<g fill="var(--ink)" font-size="19" font-weight="500">
    ${text(18, 25, `${room(angle,3)}° · ${rpmText(gas.rpm)}`, "start")}
    ${text(right, 25, `Swing ${Math.round(path.maxRpm - path.minRpm)} rpm`, "end")}
    </g>${svg}
    ${smear(marker,t,during)}`;
}

return {flywheelChart};
})();
// labs/live-plots.js
const module81 = (() => {
const { torques, mapKeyOf, swings, traced } = module5;
const { rpmText, room } = module8;

// Plots of the engine that runs by itself: its speed since the push, the torques
// that decide the speed, and the settings at which it runs at all.
const left = 82, edge = 484, mapEdge = 418, top = 48, base = 254;
const round = n => Number(n.toFixed(2));
const text = (x, y, value, anchor = "middle", more = "") => `<text x="${x}" y="${y}" text-anchor="${anchor}" ${more}>${value}</text>`;
const small = path => path.drive !== "gamma";
const nice = span => { const p = 10**Math.floor(Math.log10(span)); return p*[1,2,2.5,5,10].find(k => p*k>=span); };
const ticks = (most, count=4) => { const step = nice(most/count), out = []; for (let v=0;v<=most*1.0001;v+=step) out.push(Number(v.toPrecision(6))); return out; };

function axes(xs, ys, x, y, across, up, right = edge) {
  return `<g font-size="17" fill="currentColor">${xs.map(v => `<path d="M${x(v)} ${top}V${base}" stroke="var(--grid)"/>${text(x(v),base+22,v)}`).join("")}
    ${ys.map(v => `<path d="M${left} ${y(v)}H${right}" stroke="var(--grid)"/>${text(left-10,y(v)+6,v,"end")}`).join("")}</g>
    <g font-size="18" fill="var(--ink)">${text((left+right)/2,305,across)}<g transform="translate(18 151) rotate(-90)">${text(0,0,up)}</g></g>
    <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>`;
}
const head = (a, b, right = edge) => `<g fill="var(--ink)" font-size="19" font-weight="500">${text(18,25,a,"start")}${text(right,25,b,"end")}</g>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="var(--accent)" opacity=".17"/><circle class="live-marker" cx="${x}" cy="${y}" r="6" fill="var(--accent)" stroke="var(--paper)" stroke-width="2"/>`;

// What the plot against time can show. Each has its own colour and scale.
const traces = { speed:["Speed","rpm","--accent"], heatIn:["Heat in","W","--trace-heat"], heatOut:["Heat out","W","--blue"], work:["Work of the air","W","--ink"],
  friction:["Lost to friction","W","--trace-friction"], coil:["Lost in the coil","W","--trace-coil"], electric:["Work output, electric","W","--trace-electric"],
  wheel:["Gained by the wheel","W","--trace-wheel"], efficiency:["Efficiency","%","--trace-share"] };
// Four equal steps of a plain size that hold the whole range. Every curve has its own
// four, so that all of them share the same lines across the plot.
const parts = 4;
function scaleOf(low, high) {
  let step = nice((high-low)/parts);
  while (step*(Math.floor(low/step+1e-9)+parts)<high*(1-1e-9)) step = nice(step*1.01);
  const first = Math.floor(low/step+1e-9);
  return Array.from({length:parts+1},(_,i) => Number(((first+i)*step).toPrecision(6)));
}
const signed = v => String(v).replace("-","−");
// Which turns get a number: every one, or every 2nd, 5th, 10th and so on, so that they have room.
function turnMarks(marks, start, now, x, left) {
  const seen = marks.filter(([s]) => s>=start && s<=now), gaps = seen.slice(1).map(([s],i) => x(s)-x(seen[i][0])).sort((a,b) => a-b);
  const gap = gaps[gaps.length>>1] || 99, every = least => { for (let p=1;;p*=10) for (const k of [1,2,5]) if (p*k*gap>=least) return p*k; };
  const fine = every(5), coarse = every(44);
  let ticks = "", past = -99;
  for (const [s,number] of seen) {
    const at = x(s), named = number%coarse===0 || number===1;
    if (number%fine && !named) continue;
    const room = named && at-past>=34;
    if (room) { past = at; ticks += text(at,45,number,at<left+12 ? "start" : "middle"); }
    ticks += `<path d="M${at} ${first}v${room ? -8 : -4}" stroke="var(--edge)"/>`;
  }
  return `<g class="turn-axis" font-size="14" fill="currentColor">${text(left-10,45,"Turn","end")}${ticks}</g>`;
}
const first = 60, column = 46;
const windows = { turns:"Last 3 turns", recent:"Last seconds", all:"Whole run" };
// The curves in view, each with its own scale and unit.
function curvesOf({ live, span="recent", seconds=10, shown=["speed"] }) {
  const all = live.history, now = all.at(-1)[0], recent = span!=="all", turns = live.path.seconds>.01 ? 3*live.path.seconds : 1, long = span==="turns" ? turns : recent ? seconds : nice(Math.max(2,now*1.05)), start = recent ? Math.max(0,now-long) : 0;
  let from = all.length-1;
  while (from>0 && all[from-1][0]>=start) --from;
  const list = all.slice(from), curves = shown.map(key => {
    const k = traced.indexOf(key), [name,unit,colour] = traces[key];
    // Two points for each step of the picture at most, which are the ends of the swing there.
    const points = swings(list.map(row => [row[0],row[k]]),edge-left), values = points.map(p => p[1]);
    let low = Math.min(...values), high = Math.max(...values);
    // The last seconds of the speed fill the height, so that the swing within a turn
    // shows. Everything else has nought in it.
    if (key==="speed" && recent) { const wide = Math.max(high-low,.12*high,5), middle = (low+high)/2; low = Math.max(0,middle-wide/2); high = low+wide; }
    else { low = Math.min(0,low); high = Math.max(high,low+1e-3,0); }
    const milli = unit==="W" && Math.max(high,-low)<1, times = milli ? 1e3 : unit==="%" ? 100 : 1;
    return { key, name, unit:milli ? "mW" : unit, colour:`var(${colour})`, points, times, ys:scaleOf(low*times,high*times) };
  });
  return { curves, now, start, long, recent, list };
}
// With this many curves there is no room for all their scales, so the list under the plot has them.
const mostScales = 4;
const rangeOf = ({ ys, unit }) => `${signed(ys[0])} to ${signed(ys.at(-1))} ${unit}`;
// The values at one moment: a line down the plot, a dot on each curve, and a list.
function valuesAt(list, time) {
  let low = 0, high = list.length-1;
  while (high-low>1) { const mid = (low+high)>>1; if (list[mid][0]<=time) low = mid; else high = mid; }
  const a = list[low], b = list[high], part = b[0]>a[0] ? Math.min(1,Math.max(0,(time-a[0])/(b[0]-a[0]))) : 1;
  return a.map((v,i) => v+part*(b[i]-v));
}
function cursor({ live, pointer }, curves, list, x, a, b, start, long, now) {
  if (pointer==null || pointer<a-6 || pointer>b+6) return "";
  const time = Math.min(now,Math.max(list[0][0],start+long*(pointer-a)/(b-a))), values = valuesAt(list,time), at = x(time);
  const turn = live.marks.findLast(([s]) => s<=time+1e-9)?.[1] ?? 1, rows = curves.map(({ key, name, unit, colour, times, ys }) => {
    const value = values[traced.indexOf(key)]*times, places = Math.min(4,Math.max(0,2-Math.floor(Math.log10(ys[1]-ys[0]))));
    return { name, colour, words:`${signed(Number(value.toFixed(places))===0 ? 0 : value.toFixed(places))} ${unit}`, y:round(base-(base-first)*(value-ys[0])/(ys.at(-1)-ys[0])) };
  });
  const wide = 226, tall = 26+17*rows.length, left = at<(a+b)/2 ? Math.min(at+12,508-wide) : Math.max(2,at-12-wide), up = first+4;
  const decimals = Math.min(4,Math.max(2,2-Math.floor(Math.log10(long/10))));
  return `<g class="cursor" pointer-events="none"><path d="M${at} ${first}V${base}" stroke="var(--ink)" stroke-width="1.2"/>
    ${rows.map(r => `<circle cx="${at}" cy="${r.y}" r="5" fill="${r.colour}" stroke="var(--paper)" stroke-width="2"/>`).join("")}
    <rect x="${round(left)}" y="${up}" width="${wide}" height="${tall}" rx="5" fill="var(--paper)" fill-opacity=".92" stroke="var(--edge)"/>
    <g font-size="14" fill="var(--ink)" style="font-variant-numeric:tabular-nums">${text(round(left+9),up+17,`${time.toFixed(decimals)} s`,"start",'font-weight="600"')}${text(round(left+wide-9),up+17,`Turn ${turn}`,"end")}
      ${rows.map((r,i) => text(round(left+9),up+34+17*i,r.name,"start",`fill="${r.colour}"`)+text(round(left+wide-9),up+34+17*i,r.words,"end")).join("")}</g></g>`;
}
function timeChart(frame) {
  const { live, gas } = frame, { curves, now, start, long, recent, list } = curvesOf(frame), one = curves.length===1, scaled = curves.length<=mostScales ? curves : [];
  // The scales stand left and right in turn, from the plot outwards.
  const count = side => scaled.filter((_,i) => i%2===side).length, a = one ? left : 14+column*Math.max(1,count(0)), b = one ? edge : 496-column*count(1);
  const x = v => round(a+(b-a)*(v-start)/long), line = i => round(base-(base-first)*i/parts), apart = recent ? nice(long/5) : long/5;
  const xs = recent ? Array.from({length:6},(_,i) => apart*(Math.ceil(start/apart)+i)).filter(v => v<=start+long+1e-9) : ticks(long);
  const axis = ({ ys, unit, colour, key },i) => {
    const out = Math.floor(i/2)*column, at = i%2 ? b+8+out : a-8-out, anchor = i%2 ? "start" : "end";
    return `<g class="scale-${key}" font-size="${one ? 17 : 15}" fill="${one ? "currentColor" : colour}">${ys.map((v,k) => text(at,line(k)+5,signed(v),anchor)).join("")}${one ? "" : text(i%2 ? at+6 : at-6,base+20,unit,anchor)}</g>`;
  };
  // The more curves, the finer and fainter each, so that those below still show.
  const more = curves.length-1, weight = round(Math.max(1,2.2-.15*more)), strength = round(Math.max(.55,1-.06*more));
  const drawn = curves.map(({ key, ys, points, colour, times }) => {
    const y = v => round(base-(base-first)*(v*times-ys[0])/(ys.at(-1)-ys[0]));
    // Each scale has nought at its own height. A curve that goes below it shows where.
    return `${ys[0]<0 && ys.at(-1)>0 ? `<path class="nought" d="M${a} ${y(0)}H${b}" stroke="${colour}" stroke-width="1.2" stroke-dasharray="2 5" opacity=".8"/>` : ""}
      <path class="trace-${key}" d="M${points.map(p => x(p[0])+" "+y(p[1])).join("L")}" fill="none" stroke="${colour}" stroke-width="${weight}" opacity="${strength}" stroke-linejoin="round"/><circle cx="${x(now)}" cy="${y(points.at(-1)[1])}" r="4.5" fill="${colour}" stroke="var(--paper)" stroke-width="1.5"/>`;
  }).join("");
  return `${head(`${room(now.toFixed(1),5)} s after the push`,live.standing ? "Stopped" : rpmText(gas.rpm))}
    ${turnMarks(live.marks,start,now,x,a)}
    ${xs.map(v => `<path d="M${x(v)} ${first}V${base}" stroke="var(--grid)"/>`).join("")}${Array.from({length:parts+1},(_,i) => `<path d="M${a} ${line(i)}H${b}" stroke="var(--grid)"/>`).join("")}
    <path d="M${a} ${first}V${base}H${b}" fill="none" stroke="var(--edge)"/>${scaled.map(axis).join("")}
    ${one ? `<g transform="translate(18 157) rotate(-90)" font-size="18" fill="var(--ink)">${text(0,0,`${curves[0].name} (${curves[0].unit})`)}</g>` : ""}${drawn}
    <g font-size="${one ? 17 : 15}" fill="currentColor">${xs.map(v => text(x(v),base+20,Number(v.toPrecision(6)))).join("")}</g>${text((a+b)/2,303,"Time of the engine (s)","middle",'font-size="18" fill="var(--ink)"')}${cursor(frame,curves,list,x,a,b,start,long,now)}`;
}

// The same settings give the same curves, so work them out once.
const curves = new Map();
const signature = (p, skip = []) => JSON.stringify(Object.entries(p).filter(([key]) => !skip.includes(key)));
// What hands do to the engine now, in steps, so that the curves are not worked out for every picture.
const handsOn = live => live ? { hot:20*Math.round(live.heat.hot/20), cold:20*Math.round(live.heat.cold/20), brake:live.braked ? Number(live.engine.set.brake.toPrecision(2)) : 0 } : {};
function curve(p, rated, hands = {}) {
  const key = signature(p,["push"])+JSON.stringify(hands);
  if (!curves.has(key)) {
    if (curves.size>40) curves.clear();
    const sample = most => torques(p,Array.from({length:17},(_,i) => most*(i+.35)/16.35),hands);
    // Go far enough to show where the air no longer keeps up.
    let list = sample(2*rated);
    if (list.at(-1).air>list.at(-1).friction+list.at(-1).generator) list = sample(5*rated);
    curves.set(key,list);
  }
  return curves.get(key);
}
// Speeds at which the two torques are equal, and whether the engine comes back to them.
function meetings(list) {
  const spare = list.map(s => s.air-s.friction-s.generator), out = [];
  for (let i=1;i<list.length;++i) if (spare[i-1]*spare[i]<0) {
    const f = spare[i-1]/(spare[i-1]-spare[i]);
    out.push({ rpm:list[i-1].rpm+f*(list[i].rpm-list[i-1].rpm), torque:list[i-1].air+f*(list[i].air-list[i-1].air), steady:spare[i]<0 });
  }
  return out;
}
function torqueChart({ path, params, live }) {
  const now = path.meanRpm; // over this turn, as the torques are
  const list = curve(params,{gamma:900,pancake:200,syringes:400}[path.drive],handsOn(live)), scale = small(path) ? 1e3 : 1, unit = small(path) ? "mN·m" : "N·m";
  const far = list.at(-1).rpm, high = nice(1.1*scale*Math.max(...list.map(s => Math.max(s.air,s.friction+s.generator))));
  const x = v => round(left+(edge-left)*Math.min(v,far)/far), y = v => round(base-(base-top)*Math.max(0,Math.min(1,v/high)));
  const line = f => list.map(s => x(s.rpm)+" "+y(scale*f(s))).join("L"), meet = meetings(list), rest = meet.findLast(m => m.steady);
  return `${head(rest ? `Balance at ${Math.round(rest.rpm)} rpm` : "No balance, so it stops",`Now ${rpmText(now)}`)}
    ${axes(ticks(far),ticks(high),x,y,"Speed (rpm)",`Mean torque (${unit})`)}
    <g fill="none" stroke-width="3" stroke-linejoin="round"><path class="air-torque" d="M${line(s => s.air)}" stroke="var(--accent)"/>
      <path class="drag-torque" d="M${line(s => s.friction+s.generator)}" stroke="var(--blue)" stroke-dasharray="9 5"/>
      <path class="rub-torque" d="M${line(s => s.friction)}" stroke="var(--soft)" stroke-width="1.8" stroke-dasharray="2 5"/></g>
    <path d="M${x(now)} ${top}V${base}" stroke="var(--ink)" stroke-dasharray="5 4" stroke-width="1.6" opacity=".7"/>
    ${meet.map(m => `<circle cx="${x(m.rpm)}" cy="${y(scale*m.torque)}" r="6.5" fill="${m.steady ? "var(--ink)" : "var(--paper)"}" stroke="var(--ink)" stroke-width="2"><title>${m.steady ? "Comes back to" : "Needs more than"} ${Math.round(m.rpm)} rpm</title></circle>`).join("")}`;
}

// What the map can have along its two axes: a short name, a long one, a unit and the range.
const held = (v, lo, hi) => Math.min(hi,Math.max(lo,v));
const mapAxes = {
  hotT:["Hot side","Hot side (K)"," K",p => { const cold = p[mapKeyOf(p,"coldT")]; return { gamma:[held(cold,400,1300),1500], pancake:[held(cold,305,380),400], syringes:[held(cold,400,900),980] }[p.drive]; }],
  coldT:["Cold side","Cold side (K)"," K",p => { const hot = p[mapKeyOf(p,"hotT")]; return { gamma:[250,held(hot,300,600)], pancake:[265,held(hot,285,340)], syringes:[210,held(hot,260,500)] }[p.drive]; }],
  load:["Generator","Generator load (%)","%",() => [0,90]], friction:["Friction","Friction (% of usual)","%",() => [20,300]],
  hotFilm:["Hot heat","Heat transfer, hot side (% of usual)","%",() => [25,300]], coldFilm:["Cold heat","Heat transfer, cold side (% of usual)","%",() => [25,300]],
  regeneration:["Regenerator","Regenerator efficiency (%)","%",() => [0,100]], lead:["Lead angle","Lead (°)","°",() => [60,120]],
};
const columns = 13, rows = 15;
// More or less lead can both be worse, so the map never looks for a limit of it. With the
// lead up the side it is worked out on its side: `turned` says so.
function mapPlan(p, right, upward = "hotT") {
  const turned = upward==="lead", [across,up] = turned ? [upward,right] : [right,upward];
  const list = (name, count) => { const [lo,hi] = mapAxes[name][3](p); return Array.from({length:count},(_,i) => lo+(hi-lo)*i/(count-1)); };
  const values = list(across,columns), levels = list(up,rows), keys = [across,up].map(name => mapKeyOf(p,name));
  return { across, up, turned, values, levels, key:[signature(p,keys),...keys,across,up,turned,values[0],values.at(-1),levels[0],levels.at(-1)].join() };
}
const place = ({ values, levels, turned }) => {
  const [first,second] = turned ? [levels,values] : [values,levels], [a,b] = [first[0],first.at(-1)], [lo,hi] = [second[0],second.at(-1)];
  const x = v => round(left+(mapEdge-left)*(held(v,a,b)-a)/(b-a)), y = v => round(base-(base-top)*(held(v,lo,hi)-lo)/(hi-lo));
  return { x, y, at:(value,level) => turned ? [x(level),y(value)] : [x(value),y(level)], ends:[[a,b],[lo,hi]],
    right:px => a+(b-a)*(px-left)/(mapEdge-left), upward:py => lo+(hi-lo)*(base-py)/(base-top) };
};
// The settings at a point of the picture, or nothing outside the axes.
function settingsAt(map, px, py) {
  if (px<left-8 || px>mapEdge+8 || py<top-8 || py>base+8) return null;
  const { right, upward, ends } = place(map);
  return { right:held(right(px),...ends[0]), upward:held(upward(py),...ends[1]) };
}
function mapChart({ map, params }) {
  const { x, y, at, ends } = place(map), { columns:list, levels, values, sense, turned } = map, names = turned ? [map.up,map.across] : [map.across,map.up];
  const now = name => params[mapKeyOf(params,name)], here = names.map(now), step = (all, long) => long/(all.length-1);
  const [wide,tall] = turned ? [step(levels,mapEdge-left),step(values,base-top)] : [step(values,mapEdge-left),step(levels,base-top)];
  // The colour says how fast: from faint at rest to full at the top of the bar.
  const speeds = ticks(nice(Math.max(1,...list.flatMap(c => c.speeds))/4)*4), fastest = speeds.at(-1), shade = rpm => round(.1+.85*rpm/fastest);
  // The lines cut the last cells to size, so carry their colour on to the edge.
  const filled = c => { const slowest = (sense>0 ? c.speeds : c.speeds.toReversed()).find(v => v) || 0; return c.speeds.map(rpm => rpm || slowest); };
  const cells = list.map(c => filled(c).map((rpm,j) => { if (!rpm) return ""; const [u,v] = at(c.value,levels[j]); return `<rect x="${round(u-wide/2)}" y="${round(v-tall/2)}" width="${round(wide)}" height="${round(tall)}" opacity="${shade(rpm)}"/>`; }).join("")).join("");
  // Between the two lines the engine keeps running but does not start.
  const line = (f, all=list) => all.map(c => at(c.value,f(c)).join(" ")).join("L"), start = c => c.start, keep = c => c.keep, worst = sense>0 ? levels[0] : levels.at(-1);
  const between = (f,g) => list.length>1 ? `M${line(f)}L${line(g,list.toReversed())}Z` : "";
  const column = list.reduce((a,c) => !a || Math.abs(c.value-now(map.across))<Math.abs(a.value-now(map.across)) ? c : a,null), past = limit => sense*(now(map.up)-limit)>=0;
  const state = !column || !map.done ? "Working it out…" : past(column.start) ? "Starts and runs" : past(column.keep) ? "Needs a harder kick" : "Stops";
  const some = list.some(c => Number.isFinite(c.start));
  const marks = (name, [lo,hi], count) => { if (name==="lead") return [60,75,90,105,120]; const gap = nice((hi-lo)/count), out = []; for (let v=Math.ceil(lo/gap-1e-9)*gap;v<=hi+1e-9;v+=gap) out.push(Number(v.toFixed(6))); return out; };
  const title = name => name==="lead" ? `${params.drive==="syringes" ? "Hot piston" : "Displacer"} lead (°)` : mapAxes[name][1], say = (name,v) => `${mapAxes[name][0]} ${Math.round(v)}${mapAxes[name][2]}`;
  return `<defs><clipPath id="map-area"><rect x="${left}" y="${top}" width="${mapEdge-left}" height="${base-top}"/></clipPath>
      <linearGradient id="map-speed" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--accent)" stop-opacity="${shade(0)}"/><stop offset="1" stop-color="var(--accent)" stop-opacity="${shade(fastest)}"/></linearGradient>
      <pattern id="map-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--paper)"/><path d="M0 0V7" stroke="var(--blue)" stroke-width="4"/></pattern></defs>
    ${head(state,`${say(names[1],here[1])} · ${say(names[0],here[0])}`)}
    <g clip-path="url(#map-area)"><g fill="var(--accent)" shape-rendering="crispEdges">${cells}</g>
      <path class="stall-area" d="${between(keep,() => worst)}" fill="var(--trough)"/><path class="keep-area" d="${between(start,keep)}" fill="url(#map-hatch)"/>
      <path class="start-line" d="${list.length ? "M"+line(start) : ""}" fill="none" stroke="var(--ink)" stroke-width="2.6"/><path class="keep-line" d="${list.length ? "M"+line(keep) : ""}" fill="none" stroke="var(--blue)" stroke-width="2.2"/></g>
    ${axes(marks(names[0],ends[0],5),marks(names[1],ends[1],5),x,y,title(names[0]),title(names[1]),mapEdge)}
    ${map.done && !some ? text((left+mapEdge)/2,(top+base)/2,"It does not start anywhere here","middle",'fill="var(--ink)" font-size="18"') : ""}
    <path d="M${left} ${y(here[1])}H${mapEdge}M${x(here[0])} ${top}V${base}" stroke="var(--ink)" stroke-dasharray="4 4" stroke-width="1.3" opacity=".55"/>${dot(x(here[0]),y(here[1]))}
    <g class="speed-key" font-size="15" fill="currentColor"><rect x="${mapEdge+18}" y="${top}" width="14" height="${base-top}" fill="url(#map-speed)" stroke="var(--edge)"/>
      ${text(mapEdge+18,top-7,"rpm","start")}${speeds.map(rpm => text(mapEdge+37,round(base-(base-top)*rpm/fastest)+5,rpm,"start")).join("")}</g>
    <rect class="map-touch" x="${left}" y="${top}" width="${mapEdge-left}" height="${base-top}" fill="transparent"/>`;
}

// The numbers behind each plot of an engine that runs by itself, all of them: the whole
// run against time, or every cell of the map.
function liveTable(plot, { live, path, params, map }) {
  if (plot==="flywheel") {
    const unit = { rpm:"rpm", W:"W", "%":"1" };
    let turn = 0;
    return { columns:["time (s)","turn",...traced.slice(1).map(key => `${traces[key][0]} (${unit[traces[key][1]]})`)],
      rows:live.history.map(([s,...rest]) => { while (live.marks[turn+1]?.[0]<=s) ++turn; return [s,live.marks[turn][1],...rest]; }) };
  }
  if (plot==="torque") return { columns:["speed (rpm)","air (N m)","friction (N m)","generator (N m)"],
    rows:curve(params,{gamma:900,pancake:200,syringes:400}[path.drive],handsOn(live)).map(s => [s.rpm,s.air,s.friction,s.generator]) };
  if (plot==="map" && map) { const name = key => mapAxes[key][1].replace("(°)","(deg)"); return { columns:[name(map.across),name(map.up),"settled speed (rpm)","starts","keeps running"],
    rows:map.columns.flatMap(c => map.levels.map((level,i) => [c.value,level,c.speeds[i],map.sense*(level-c.start)>=0 ? 1 : 0,map.sense*(level-c.keep)>=0 ? 1 : 0])) }; }
  return null;
}

return {traces, windows, curvesOf, mostScales, rangeOf, timeChart, meetings, torqueChart, mapAxes, mapPlan, settingsAt, mapChart, liveTable};
})();
// js/vortex.js
const module82 = (() => {
// Steady adiabatic separator. All readings are stagnation quantities
// in the supply and outlet reservoirs. One kg of dry ideal air enters.
// The split is a phenomenological input, not a vortex-flow prediction.
const cp = 1.0045, R = .287;
function vortex({ inlet = 300, pressure = 6, split = 50, separation = 50 } = {}) {
  for (const [n, lo, hi] of [[inlet,260,360],[pressure,2,10],[split,10,90],[separation,0,100]]) {
    if (!Number.isFinite(n) || n < lo || n > hi) throw new RangeError("Outside the vortex tube settings");
  }
  const fraction = split / 100;
  const idealDrop = inlet * (1 - pressure ** (-R / cp));
  const span = idealDrop * separation / 100;
  // Positive energy removed from the cold fraction equals that gained
  // by the hot fraction, cp f (Tin − Tc) = cp (1−f) (Th − Tin).
  function outlets(f) {
    const cold = inlet - (1 - f) * span, hot = inlet + f * span;
    return { cold, hot, cooling: cp * f * (1 - f) * span };
  }
  const result = outlets(fraction);
  const entropy = R * Math.log(pressure) + cp * (fraction * Math.log(result.cold / inlet)
    + (1 - fraction) * Math.log(result.hot / inlet));
  // The four views inspect simultaneous streams. No time-dependent
  // temperature or pointwise internal state is inferred from the balance.
  const kinds = ["inlet", "swirl", "hot outlet", "cold core"];
  const states = ["inlet", "swirl", "hot", "cold", "outlets"].map(phase => ({phase}));
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Outside the tube");
    return states[Math.floor(t)];
  }
  return { cycle: "vortex", kinds, states, at, inlet, pressure, fraction, idealDrop, span, entropy,
    ...result, outlets, input: cp * inlet, coldEnergy: fraction * cp * result.cold,
    hotEnergy: (1 - fraction) * cp * result.hot };
}

return {vortex};
})();
// labs/separation.js
const module83 = (() => {
const { noteTable } = module9;

const hot = "var(--accent)", cold = "var(--blue)", ink = "var(--ink)", soft = "var(--soft)";
const text = (x, y, label, colour = ink, size = 17, anchor = "middle") =>
  `<text x="${x}" y="${y}" fill="${colour}" font-size="${size}" text-anchor="${anchor}">${label}</text>`;
const round = n => +n.toFixed(2);

// One scale per plot for the entire slider range. At 10 bar the largest
// relative gap is d = 1 − 10^(−2/7). With 0.1 ≤ f ≤ 0.9 the outlets lie
// between 260(1 − 0.9d) and 360(1 + 0.9d) K. Cooling peaks at f = ½,
// giving at most cp · 360d / 4 ≈ 43.6 kJ/kg.
const temperatureTicks = [120,180,240,300,360,420,480,540];
const coolingTicks = [0,10,20,30,40,50];

function separationChart({ path: p }, plot) {
  const energy = plot === "cooling";
  const keys = energy ? [["cooling","Cooling per kg supplied (kJ/kg)"]] : [["hot","Hot outlet (K)"],["cold","Cold outlet (K)"]];
  noteTable(() => ({ columns:["Cold fraction",...keys.map(([,name]) => name)], rows:Array.from({length:81},(_,i) => { const f = (10+i)/100, out = p.outlets(f); return [f,...keys.map(([key]) => out[key])]; }) }));
  const ticks = energy ? coolingTicks : temperatureTicks;
  const low = ticks[0], high = ticks.at(-1);
  const x = f => round(65 + (f - .1) * 525);
  const y = n => round(250 - 191 * (n - low) / (high - low));
  // Keep both colours visible even if the outlets coincide. The exact
  // plotted positions stay unchanged as the two curves come together.
  const overlap = !energy && y(p.cold) - y(p.hot) < 3.5;
  function series(key, colour) {
    const pts = Array.from({length:81}, (_,i) => {
      const f = (10+i)/100;
      return x(f) + " " + y(p.outlets(f)[key]);
    });
    const dashed = overlap && key === "cold" ? ' stroke-dasharray="8 8"' : "";
    const radius = overlap ? (key === "hot" ? 8 : 4) : 6;
    return `<path d="M${pts.join("L")}" stroke="${colour}" stroke-width="3.5" fill="none"${dashed}/>
      <circle cx="${x(p.fraction)}" cy="${y(p[key])}" fill="${colour}" stroke="var(--paper)" stroke-width="2" r="${radius}"/>`;
  }
  return `<g class="separation-chart">
    ${text(12,25,energy ? "Cooling per kg supplied (kJ/kg)" : "Outlet temperature (K)",ink,19,"start")}
    ${text(492,25,energy ? p.cooling.toFixed(2)+" kJ/kg" : "Inlet "+p.inlet+" K",soft,18,"end")}
    ${ticks.map(n => `<path d="M65 ${y(n)}H485" stroke="var(--grid)"/>`+text(54,y(n)+6,n,soft,16,"end")).join("")}
    ${[10,30,50,70,90].map(n => text(x(n/100),276,n,soft)).join("")}
    ${text(275,306,"Cold fraction by mass (%)",ink,18)}
    <path d="M65 59V250H485" fill="none" stroke="var(--edge)"/>
    ${energy ? "" : `<path d="M65 ${y(p.inlet)}H485" stroke="${soft}" stroke-dasharray="5 5" stroke-width="2"/>`}
    <path d="M${x(p.fraction)} 51V250" stroke="${ink}" stroke-width="1.5" stroke-dasharray="4 4"/>
    ${energy ? series("cooling",cold) : series("hot",hot)+series("cold",cold)}
  </g>`;
}

return {separationChart};
})();
// js/staged.js
const module84 = (() => {
// Mass routing in a closed staged-combustion cycle. Use rounded formula
// masses (g/mol) for CH₄ + 2 O₂ → CO₂ + 2 H₂O. One equivalent weighs 80 g.
// The ideal heat ledger burns just the matched amounts at each stage.
// It does not estimate the composition or temperature of real rich gas.
const batch = 16 + 2 * 32;
const energy = (393.51 + 2 * 241.826 - 74.87) / batch; // kJ/g = MJ/kg of stoichiometric feed

function staged({ variant = "full", crossfeed = 10, feed = 5 } = {}) {
  if (!["fuel", "oxidiser", "full"].includes(variant)) throw new RangeError("Unknown staged cycle");
  if (!Number.isFinite(feed) || feed < 1 || feed > 10 ||
      !Number.isFinite(crossfeed) || crossfeed < 5 || crossfeed > 30) {
    throw new RangeError("Outside the staged cycle settings");
  }
  const split = crossfeed / 100;
  const fuel = feed * 16 / batch, oxygen = feed - fuel;
  // Each branch carries fractions of both tank streams. In full flow
  // both branches get a turbine. In the single-turbine cases one
  // branch carries an unreacted stream straight to the main chamber.
  function branch(name, f, o) {
    return { name, fuel: fuel * f, oxygen: oxygen * o, mass: fuel * f + oxygen * o,
      released: Math.min(f, o) * feed * energy };
  }
  const otherFuel = variant === "fuel" ? 0 : split;
  const otherOxygen = variant === "oxidiser" ? 0 : split;
  const upper = branch(variant === "oxidiser" ? "Direct fuel" : "Fuel-rich turbine", 1 - otherFuel, otherOxygen);
  const lower = branch(variant === "fuel" ? "Direct oxygen" : "Oxygen-rich turbine", otherFuel, 1 - otherOxygen);
  const direct = variant === "fuel" ? lower.mass : variant === "oxidiser" ? upper.mass : 0;
  const through = feed - direct;
  const total = feed * energy;
  const early = upper.released + lower.released, main = total - early;
  const kinds = ["pumps", variant === "full" ? "preburners" : "preburner",
    variant === "full" ? "turbines" : "turbine", "chamber"];
  // Playback follows the stages. Linear interpolation within each burn
  // is only a visual aid, with no assumed reaction or residence time.
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Outside the flow path");
    if (t === 4) return { released: total, remaining: 0 };
    const released = early * Math.min(1, Math.max(0, t - 1)) + main * Math.max(0, t - 3);
    return { released, remaining: total - released };
  }
  return { cycle: "staged-combustion", variant, split, feed, fuel, oxygen, upper, lower, through, direct,
    early, main, total, kinds, at, states: [0,1,2,3,4].map(at) };
}

return {staged};
})();
// js/ramjet.js
const module85 = (() => {
// Air-standard ramjet, evaluated in the engine frame per kilogram of air.
// T in K, P in kPa, speed in m/s, h and kinetic energy in kJ/kg.
// A subscript t denotes the state obtained by stopping the air isentropically.
const R = .287, gamma = 1.4, cp = 3.5 * R;
const ambientT = 300, ambientP = 100, burnerMach = .2;
// Air that is heated while it keeps its Mach number speeds up, and its pressure drops:
// dP = −ρu du. Its total pressure then goes as Tt^(−γM²/2).
const heatingLoss = (ratio, M = burnerMach) => ratio ** (-gamma * M ** 2 / 2);
const factor = M => 1 + M ** 2 / 5; // Tt/T from cp (Tt − T) = speed²/2000.

function ramjet({ mach = 2, heat = 800, recovery = 95 } = {}) {
  for (const [value, lo, hi] of [[mach, 1, 4], [heat, 0, 1200], [recovery, 80, 100]]) {
    if (!Number.isFinite(value) || value < lo || value > hi) throw new RangeError("Outside the ramjet settings");
  }
  return passage(mach, heat, recovery);
}

// The same at any speed, for an engine in flight. Below about Mach 0.4 the air that is
// caught cannot leave against the outside pressure, and \`ratio\` is below 1.
function passage(mach, heat, recovery) {
  const TtIn = ambientT * factor(mach);
  const PtIn = ambientP * factor(mach) ** (cp / R);
  const PtBurn = PtIn * (recovery / 100);
  const heated = Q => heatingLoss(1 + Q / (cp * TtIn));
  const PtOut = PtBurn * heated(heat), ratio = PtOut / ambientP;
  // An isentropic nozzle matched to ambient pressure has Pt/P = ratio.
  const exitMach = recovery === 100 && !heat ? mach : Math.sqrt(Math.max(0, 5 * (ratio ** (R / cp) - 1)));
  const inside = Math.min(burnerMach, mach); // slower air than that is not slowed any further
  function state(M, Pt, Q) {
    const Tt = TtIn + Q / cp, T = Tt / factor(M);
    const P = Pt / factor(M) ** (cp / R);
    const speed = M * Math.sqrt(1000 * gamma * R * T);
    return { T, P, Tt, Pt, speed, mach: M, ke: speed ** 2 / 2000, h: cp * T,
      v: R * T / P, s: cp * Math.log(T / ambientT) - R * Math.log(P / ambientP),
      Q, W: 0, quality: null, phase: "Air" };
  }
  const flight = state(mach, PtIn, 0);
  const exit = state(exitMach, PtOut, heat);
  const states = [flight, flight, state(inside, PtBurn, 0), state(inside, PtOut, heat), exit];
  const kinds = ["flight", "diffuser", "burner", "nozzle"];

  // Trace a fluid element through four regions. The interpolation describes
  // the direction of change, without resolving shocks or duct geometry.
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the ramjet");
    if (Number.isInteger(t)) return states[t];
    if (t < 1) return flight;
    if (t < 2) {
      const M = mach + (t - 1) * (inside - mach);
      const fraction = mach > inside ? (mach ** 2 - M ** 2) / (mach ** 2 - inside ** 2) : t - 1;
      return state(M, PtIn * (recovery / 100) ** fraction, 0);
    }
    if (t < 3) return state(inside, PtBurn * heated(heat * (t - 2)), heat * (t - 2));
    return state(inside + (t - 3) * (exitMach - inside), PtOut, heat);
  }

  // Specific thrust equals the change in velocity for matched pressure
  // and negligible fuel mass. A cold, lossy inlet can give net drag.
  return { cycle: "ramjet", states, at, kinds, mach, heat, recovery, ratio, heating: PtOut / PtBurn, Q: heat, W: 0,
    thrust: exit.speed - flight.speed };
}

return {heatingLoss, ramjet, passage};
})();
// labs/routing.js
const module86 = (() => {
function rocketNames(variant) {
  const full = variant === "full";
  return ["Pumps",full ? "Preburners" : "Preburner",full ? "Turbines" : "Turbine","Main chamber"];
}

const { noteTable } = module9;

// Colours in the mass diagram track where the mass came from. They
// do not imply intact molecules after combustion.
const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cool = "var(--blue)";
const text = (x, y, value, colour = ink, size = 18, anchor = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${colour}">${value}</text>`;
const n = x => x.toFixed(2);
const bar = (x,y,width,height,fill) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;

function flow({ path: p, t }) {
  const a = p.upper, b = p.lower;
  noteTable(() => ({ columns:["stream","Fuel (kg/s)","Oxygen (kg/s)","Total (kg/s)"], rows:[["Supply",p.fuel,p.oxygen,p.feed],[a.name,a.fuel,a.oxygen,a.mass],[b.name,b.fuel,b.oxygen,b.mass]] }));
  const k = 150 / p.feed;
  const middle = 64 + k * a.mass;
  const start = 76, end = 98;
  const hot = start + k * p.fuel;
  // A ribbon's thickness is constant all the way to the chamber.
  function band(x1, y1, x2, y2, m, colour) {
    if (!m) return "";
    const mid = (x1 + x2) / 2, h = k * m;
    return `<path d="M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2} v${h}
        C${mid} ${y2+h} ${mid} ${y1+h} ${x1} ${y1+h}Z" fill="${colour}" opacity=".55"/>`;
  }
  const node = (x,y,f,o) => bar(x,y,6,k*f,warm) + bar(x,y+k*f,6,k*o,cool);
  // The inlet and outlet of the middle nodes carry the same mass.
  // Mark the preburner on the inlet side and the turbine on the outlet.
  // A bypass participates in neither operation.
  const stage = rocketNames(p.variant)[Math.floor(t)];
  const dot = (x,y) => `<circle class="branch-marker" cx="${x}" cy="${y}" r="6" fill="${ink}" stroke="var(--paper)" stroke-width="2"/>`;
  const focus = t < 2 ? 243 : 267;
  const markers = t < 1 ? dot(105,start-11)+dot(105,hot+32)
    : t < 3 ? (p.variant==="oxidiser" ? "" : dot(focus,(64+middle)/2))
      + (p.variant==="fuel" ? "" : dot(focus,(middle+48+262)/2))
    : dot(402,end-11);
  return `<g class="route-chart">
    ${text(13,27,stage ? "Propellant flow · "+stage : "Propellant flow",ink,21,"start")}${text(492,27,"kg/s",soft,18,"end")}
    ${band(108,start,252,64,a.fuel,warm)}
    ${band(108,start+k*a.fuel,252,middle+48,b.fuel,warm)}
    ${band(108,hot+43,252,64+k*a.fuel,a.oxygen,cool)}
    ${band(108,hot+43+k*a.oxygen,252,262-k*b.oxygen,b.oxygen,cool)}
    ${band(258,64,399,end,a.fuel,warm)}
    ${band(258,64+k*a.fuel,399,end+k*a.fuel,a.oxygen,cool)}
    ${band(258,middle+48,399,end+k*a.mass,b.fuel,warm)}
    ${band(258,262-k*b.oxygen,399,end+150-k*b.oxygen,b.oxygen,cool)}
    ${node(102,start,p.fuel,0)}${node(102,hot+43,0,p.oxygen)}
    ${node(252,64,a.fuel,a.oxygen)}${node(252,middle+48,b.fuel,b.oxygen)}
    ${bar(399,end,6,150,ink)}
    ${text(91,86,"Fuel",warm,17,"end")}${text(91,109,n(p.fuel),ink,20,"end")}
    ${text(91,202,"Oxygen",cool,17,"end")}${text(91,225,n(p.oxygen),ink,20,"end")}
    ${text(255,53,a.name+" · "+n(a.mass))}
    ${text(255,289,b.name+" · "+n(b.mass))}
    ${text(417,164,"Chamber",soft,17,"start")}${text(417,190,n(p.feed),ink,21,"start")}
    ${markers}
  </g>`;
}

function release({ path: p, gas, t }) {
  const leg = Math.floor(t), stage = rocketNames(p.variant)[leg];
  const reaction = ["no reaction", "partial burn", "no reaction", "final burn"];
  const width = x => 458 * x / p.total;
  const pair = (i,y,label,value,colour) =>
    text(26,y,label,leg===i ? colour : soft,18,"start") + text(484,y,n(value)+" MW",ink,19,"end")
    + bar(26,y+11,458,15,"var(--trough)") + bar(26,y+11,width(value),15,colour);
  const dot = 26 + width(gas.released);
  return `<g class="release-chart">
    ${text(26,29,stage ? stage+" · "+reaction[leg] : "Ideal chemical heat release",ink,21,"start")}
    ${pair(1,78,p.variant === "full" ? "Both preburners" : "Preburner",p.early,cool)}
    ${pair(3,149,"Main chamber",p.main,warm)}
    ${text(26,225,"Released so far",soft,18,"start")}${text(484,225,n(gas.released)+" MW",ink,19,"end")}
    ${bar(26,239,width(p.early),19,cool)}${bar(26+width(p.early),239,width(p.main),19,warm)}
    ${bar(dot,239,Math.max(0,484-dot),19,"var(--trough)")}
    <path d="M${dot} 234v29" stroke="${ink}" stroke-width="3"/>
    ${text(26,289,"0",soft,17,"start")}${text(484,289,n(p.total)+" MW",soft,17,"end")}
  </g>`;
}

function rocketChart(frame,plot) {
  return plot === "release" ? release(frame) : flow(frame);
}

return {rocketNames, rocketChart};
})();
// js/ramjet-flight.js
const module87 = (() => {
const { passage, heatingLoss } = module85;

// A ramjet that flies level in air of 300 K and 100 kPa. Thrust against drag changes its
// speed: m dv/dt = F − D. Masses in kg, forces in N, speeds in m/s, heat in kJ per kg of air.
const R = .287, gamma = 1.4, cp = 3.5*R, ambientT = 300, ambientP = 100;
const density = ambientP/(R*ambientT), sound = Math.sqrt(1000*gamma*R*ambientT); // kg/m³, m/s
const inletArea = .1, boosterForce = 15000, brakeDrag = .8; // m², N, and a drag area as a share of the inlet
const fastest = 5; // the model of the inlet ends at Mach 5
const fuelHeat = 43000; // kJ in a kilogram of kerosene

// How much total pressure the shocks of a good inlet leave, in the formula of the military
// specification MIL-E-5008B, which textbooks use. The setting multiplies it.
const shockRecovery = M => M<=1 ? 1 : 1-.075*(M-1)**1.35;
// Mass flow through an area at Mach number M, as a multiple of Pt/√Tt: A*/A is this over its
// value at 1.
const flow = M => M/(1+M*M/5)**3;
const exitMach = ratio => Math.sqrt(Math.max(0,5*(ratio**(R/cp)-1)));

// What the engine does at one speed. \`throat\` is the area of a fixed nozzle throat as a
// share of the inlet, or 0 for a nozzle that always suits the flow.
function engine(mach, { heat, recovery, throat = 0, lit = true }) {
  const u = mach*sound, tau = 1+mach*mach/5, Pt = tau**3.5, best = recovery/100*shockRecovery(mach);
  // Too slow: the heated air would not leave against the outside pressure.
  const burns = lit && heat>0 && Pt*best*heatingLoss(1+heat/(cp*ambientT*tau))>1, q = burns ? heat : 0, t = 1+q/(cp*ambientT*tau), loss = heatingLoss(t);
  let kept = best, share = 1;
  if (throat && mach>0) {
    // A fixed throat passes only so much of the hot air.
    const passes = kept => throat*kept*loss/Math.sqrt(t)*flow(Math.min(1,exitMach(Pt*kept*loss))), caught = flow(mach);
    if (passes(best)<caught) share = passes(best)/caught; // the rest spills round the inlet
    else {
      // Room to spare: the shock moves in and wastes pressure until the flow fits.
      let lo = Math.min(best,1/(Pt*loss)), hi = best;
      for (let i=0;i<50;++i) { const mid = (lo+hi)/2; if (passes(mid)<caught) lo = mid; else hi = mid; }
      kept = hi;
    }
  }
  const M = exitMach(Pt*kept*loss), exit = M*Math.sqrt(1000*gamma*R*ambientT*tau*t/(1+M*M/5)), air = share*density*u*inletArea;
  return { mach, q, burns, kept, share, exit, air, fuel:air*q/fuelHeat, thrust:air*(exit-u), total:ambientT*tau*t };
}
const dragOf = (mach, drag, braked) => .5*density*(mach*sound)**2*inletArea*(drag+(braked ? brakeDrag : 0));
// Thrust less drag over the speeds of the plots, and the speeds at which they are equal.
// The engine returns to a steady one. It falls away from the other.
function balance(p, more = {}) {
  const spare = M => engine(M,{ ...p, ...more }).thrust-dragOf(M,p.drag), out = [], n = 240;
  let was = spare(.05);
  for (let i=1;i<=n;++i) {
    const a = .05+(fastest-.05)*(i-1)/n, b = .05+(fastest-.05)*i/n, now = spare(b);
    if (was*now<0) {
      let lo = a, hi = b;
      for (let k=0;k<40;++k) { const mid = (lo+hi)/2; if (spare(mid)*was>0) lo = mid; else hi = mid; }
      out.push({ mach:(lo+hi)/2, steady:was>0 });
    }
    was = now;
  }
  return out;
}

// The liner of the burner follows the heat of its gas, and burns through at its limit.
const linerTime = 3; // s
const settingsOf = p => ({ heat:p.heat, recovery:p.recovery, throat:p.nozzle==="fixed" ? p.throat : 0, drag:p.drag });
const columns = ["seconds","mach","thrust","drag","liner","fuel"];

class RamjetFlight {
  #drawn = null;
  constructor(params) { this.end = 4; this.params = params; this.restart(); }
  restart() {
    this.#drawn = null;
    this.t = 0;
    this.seconds = 0;
    this.speed = this.params.release*sound;
    this.lit = true;
    this.boosting = this.braking = false;
    this.fuel = this.distance = 0;
    this.burnt = 0; // K at which the liner gave way
    this.now = this.#engine();
    this.liner = this.now.total;
    this.past = [];
    this.#note();
  }
  get mach() { return this.speed/sound; }
  #engine(speed = this.speed) { return engine(Math.max(0,speed)/sound,{ ...settingsOf(this.params), lit:this.lit && !this.burnt }); }
  get drag() { return dragOf(this.mach,this.params.drag,this.braking); }
  get boost() { return this.boosting ? boosterForce : 0; }
  get acceleration() { return (this.now.thrust+this.boost-this.drag)/this.params.mass; }
  // Nothing moves, so there is nothing new to draw.
  get idle() { return this.speed<=0 && !this.boosting && Math.abs(this.liner-this.now.total)<.5; }
  #push(speed) { return (this.#engine(speed).thrust+this.boost-dragOf(Math.max(0,speed)/sound,this.params.drag,this.braking))/this.params.mass; }
  // `shown` is how much of it passes on the screen, for the parcel that is followed in slow motion.
  run(seconds, shown = seconds) {
    for (let left=seconds;left>1e-9;) {
      const dt = Math.min(left,1/60), u = this.speed;
      const a = this.#push(u), b = this.#push(u+a*dt/2), c = this.#push(u+b*dt/2), d = this.#push(u+c*dt);
      const next = Math.min(fastest*sound,Math.max(0,u+dt*(a+2*b+2*c+d)/6));
      // Slower than a walk with nothing that pushes: it has come down.
      this.speed = next<1 && !this.boosting && next<=u ? 0 : next;
      this.distance += dt*(u+this.speed)/2;
      this.now = this.#engine();
      this.fuel += dt*this.now.fuel;
      this.liner = this.now.total+(this.liner-this.now.total)*Math.exp(-dt/linerTime);
      if (!this.burnt && this.liner>=this.params.liner) this.burnt = this.liner;
      this.seconds += dt;
      left -= dt;
      if (this.seconds-this.past.at(-1)[0]>=.05) this.#note();
    }
    this.t = (this.t+shown)%4;
    this.#drawn = null;
  }
  #note() {
    this.past.push([this.seconds,this.mach,this.now.thrust+this.boost,this.drag,this.liner,this.now.fuel]);
    // Every second point of the older half goes, so that a long flight stays small.
    if (this.past.length>4000) this.past = this.past.filter((_,i) => i>2000 || i%2===0);
  }
  get history() { const it = [this.seconds,this.mach,this.now.thrust+this.boost,this.drag,this.liner,this.now.fuel]; return this.past.at(-1)[0]<this.seconds ? [...this.past,it] : this.past; }
  // Hands: the booster, the brake, the flame and a new liner.
  act(name, on) {
    if (name==="boost") this.boosting = on;
    else if (name==="brake") this.braking = on;
    else if (name==="flame" && this.burnt) { this.burnt = 0; this.liner = ambientT; this.lit = true; }
    else if (name==="flame") this.lit = !this.lit;
    else if (name==="again") return this.restart();
    this.#drawn = null;
    this.now = this.#engine();
    this.#note();
  }
  set(params, changed) {
    if (changed.includes("mode")) return false;
    this.params = params;
    this.#drawn = null;
    if (changed.includes("release")) { this.restart(); return true; }
    this.now = this.#engine();
    return true;
  }
  seek(t) { this.t = Math.min(4,Math.max(0,t)); }
  advance(by) { this.seek(this.t+by); }
  frame() {
    const { t, now } = this, leg = Math.min(3,Math.floor(t)), mach = Math.max(.001,this.mach);
    // Air that has too little pressure left to leave stops in the duct, at the pressure outside.
    const least = 1/((1+mach*mach/5)**3.5*heatingLoss(1+now.q/(cp*ambientT*(1+mach*mach/5))));
    const path = this.#drawn ??= passage(mach,now.q,100*Math.max(least,now.kept));
    return { path, t, leg, kind:path.kinds[leg], gas:path.at(t), crankTime:null, going:this };
  }
}

return {density, inletArea, fastest, shockRecovery, engine, dragOf, balance, settingsOf, columns, RamjetFlight};
})();
// labs/run-plot.js
const module88 = (() => {
// What the plots of machines that run by themselves share: axes, curves and the time plot.
const ink = "var(--ink)";
const soft = "var(--soft)";
const hot = "var(--accent)";
const cool = "var(--blue)";
const paper = "var(--paper)";
const grid = "var(--grid)";
const left = 70;
const edge = 492;
const fmt = n => Number(n.toFixed(2));
const text = (x, y, value, anchor = "middle", more = "") => `<text x="${fmt(x)}" y="${fmt(y)}" text-anchor="${anchor}" ${more}>${value}</text>`;
const nice = span => { const p = 10**Math.floor(Math.log10(span)); return p*[1,2,2.5,5,10].find(k => p*k>=span*(1-1e-9)); };
const line = (points, tone, name, more = "") => points.length>1 ? `<path class="${name}" d="M${points.map(([x,y]) => `${fmt(x)} ${fmt(y)}`).join("L")}" fill="none" stroke="${tone}" stroke-width="2.6" stroke-linejoin="round" ${more}/>` : "";
const dot = (x, y, tone) => `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="5.5" fill="${tone}" stroke="${paper}" stroke-width="2"/>`;
// Where two powers or forces are equal: full where the machine comes back, hollow where it leaves.
const ring = (b, x, y) => `<circle class="balance-${b.steady ? "steady" : "loose"}" cx="${fmt(x)}" cy="${fmt(y)}" r="6.5" fill="${b.steady ? ink : paper}" stroke="${ink}" stroke-width="2"><title>${b.steady ? "Comes back to this speed" : "Needs more than this speed"}</title></circle>`;
const head = (a, b) => `<g fill="${ink}" font-size="19" font-weight="500">${text(14,24,a,"start")}${text(edge,24,b,"end")}</g>`;
const steps = (lo, hi, count) => { const by = nice((hi-lo)/count), out = []; for (let v=Math.ceil(lo/by-1e-9)*by;v<=hi+by*1e-6;v+=by) out.push(Number(v.toFixed(6))); return out; };
const thin = (rows, most = 420) => { const every = Math.ceil(rows.length/most); return rows.filter((_,i) => i%every===0 || i===rows.length-1); };

/** Two plots over time, one above the other. Each has `lines` of { of, tone, name, dashed }, where `of` is the column, and `marks` of { at, words, firm, name, first, below }, levels that matter, with their words on the left for `first` and under the line for `below`. `least` is the least top of its axis. */
function timeChart({ name, title, rows, span, seconds, along, upper, lower }) {
  const now = rows.at(-1)[0], recent = span==="recent", long = recent ? seconds : nice(Math.max(10,now*1.04)), from = recent ? Math.max(0,now-long) : 0;
  const x = s => left+(edge-left)*(s-from)/long, seen = thin(rows.filter(r => r[0]>=from-.1)), last = rows.at(-1);
  const ticks = steps(from,from+long,5).filter(s => s<=from+long);
  function panel({ name, least, lines, marks = [], whole }, base, high, count) {
    const top = Math.max(least,...seen.flatMap(r => lines.map(l => r[l.of])),...marks.map(m => m.at))*1.04, most = whole ? Math.ceil(top/whole)*whole : count===2 ? nice(top) : Math.ceil(2*top)/2;
    const y = v => base-high*Math.min(1,v/most), at = count===2 ? [0,most/2,most] : steps(0,most,4);
    return { most, back:`<g stroke="${grid}">${at.map(v => `<path d="M${left} ${fmt(y(v))}H${edge}"/>`).join("")}</g><g font-size="15" fill="currentColor">${at.map(v => text(left-8,y(v)+5,Number(v.toPrecision(4)),"end")).join("")}</g>`,
      name:`<g transform="translate(17 ${base-high/2}) rotate(-90)">${text(0,0,name)}</g>`,
      marks:marks.map(m => `<path class="${m.name}" d="M${left} ${fmt(y(m.at))}H${edge}" stroke="${m.firm ? ink : soft}" stroke-width="1.6" stroke-dasharray="${m.firm ? "9 4" : "3 5"}"/>${text(m.first ? left+5 : edge-4,y(m.at)+(y(m.at)>base-high+16 && !m.below ? -6 : 15),m.words,m.first ? "start" : "end",`font-size="14" fill="${soft}"`)}`).join(""),
      lines:lines.map(l => line(seen.map(r => [x(r[0]),y(r[l.of])]),l.tone,l.name,l.dashed ? 'stroke-dasharray="7 4"' : "")).join("")+lines.map(l => dot(x(now),y(last[l.of]),l.tone)).join("") };
  }
  const a = panel(upper,158,112,4), b = panel(lower,264,80,2);
  return `<g class="${name}">${head(title,`${now.toFixed(1).padStart(5,"\u2007")} s`)}
    <g stroke="${grid}">${ticks.map(s => `<path d="M${fmt(x(s))} 46V158M${fmt(x(s))} 184V264"/>`).join("")}</g>${a.back}${b.back}
    <g font-size="15" fill="currentColor">${ticks.map(s => text(x(s),285,s)).join("")}</g><g font-size="16" fill="${ink}">${a.name}${b.name}${text((left+edge)/2,308,along)}</g>
    ${a.marks}${b.marks}${a.lines}${b.lines}</g>`;
}

return {ink, soft, hot, cool, paper, grid, left, edge, fmt, text, nice, line, dot, ring, head, steps, timeChart};
})();
// labs/ramjet-flight.js
const module89 = (() => {
const { fastest, balance, engine, dragOf, settingsOf } = module87;
const { room } = module8;
const { ink, soft, hot, cool, grid, left, edge, fmt, text, nice, line, dot, ring, head, timeChart } = module88;

// A ramjet that flies: what the hands can do, the forces in the picture, and its plots.
const two = n => n.toFixed(2);
const force = N => `${(N/1000).toFixed(1).replace("-","−")} kN`;
const clock = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;

// What it does right now, from the forces on it.
function stateOf(it) {
  const { now, mach } = it, by = it.acceleration;
  if (it.idle) return "down";
  if (mach>=fastest-.001) return "end";
  if (Math.abs(by)<.02*Math.max(1,now.thrust/it.params.mass/9.81)) return "steady";
  return by>0 ? "faster" : "slower";
}
const statusOf = it => ({ down:"No speed left", end:`Mach ${fastest}, where this model ends` }[stateOf(it)] ?? `Mach ${two(it.mach)} · ${clock(it.seconds)}`);
function captionOf(it) {
  const state = stateOf(it);
  if (state==="down") return "No speed left. Press Release again";
  if (it.burnt) return `The liner burnt through at ${Math.round(it.burnt)} K`;
  if (it.boosting) return "The booster pushes";
  if (it.lit && it.params.heat && !it.now.burns) return "Too slow to burn";
  if (it.now.share<.995 && it.now.burns) return `${Math.round(100*(1-it.now.share))}% of the air spills round the inlet`;
  return { faster:"Thrust beats drag", slower:"Drag beats thrust", steady:"Thrust equals drag", end:"The model ends here" }[state];
}
// The buttons under the picture. Each is [id, name, what it does, held or pressed].
const acts = it => [
  ["boost","Booster","Hold to push with a 15 kN rocket",true],
  ["brake","Air brake","Hold to put plates out into the air",true],
  it.burnt ? ["flame","New liner","Fit a new burner liner and light it"] : it.lit ? ["flame","Cut flame","Shut off the fuel"] : ["flame","Light flame","Turn the fuel on again"],
  ["again","Release again","Start again at the release speed"],
];
const fixed = (n, digits = 1) => n.toFixed(digits).replace("-","−");
const row = (key, name, value) => `<div data-help="reading:${key}"><dt>${name}</dt><dd>${value}</dd></div>`;
// The equation of motion with its numbers, and the readings beside it.
function math(it) {
  const pull = it.now.thrust+it.boost, kN = n => room(fixed(n/1000,1),5);
  return {
    equation: "<span><var>m</var> d<var>u</var>/d<var>t</var></span> = <var>F</var> − <var>D</var>",
    readings: [["M","Mach",room(two(it.mach),4),""],["F","Thrust",kN(pull),"kN"],["D","Drag",kN(it.drag),"kN"],["u","Speed",room(Math.round(it.speed),4),"m/s"],["a","Gain",room(fixed(it.acceleration,1),6),"m/s²"]],
    substitution: `<span>${kN(pull)} − ${kN(it.drag)}</span> <strong>= ${room(fixed((pull-it.drag)/1000,1),5)} kN</strong>`,
  };
}
function balanceRows(it) {
  const { now } = it;
  return { heading:"Fuel into motion", law:"<var>η</var> = <var>F u</var> / <var>Q̇</var>",
    detail:row("liner","Burner wall",`${Math.round(it.liner)} K`),
    rows:row("fuel","Fuel flow",`${fixed(now.fuel,2)} kg/s`)+row("fuel","Fuel used",`${fixed(it.fuel,1)} kg`)+row("share","Heat into motion",`${fixed(100*shareOf(it),1)}%`)+row("impulse","Specific impulse",`${Math.round(impulseOf(it))} s`),
    note:`The burner wall gives way at ${it.params.liner} K. More heat gives more thrust and brings it closer.` };
}
function summary(it) {
  const list = balanceOf(it.params), low = list.find(b => !b.steady), top = list.findLast(b => b.steady);
  const words = !list.length ? engine(1,settingsOf(it.params)).thrust>dragOf(1,it.params.drag) ? "Thrust beats drag over the whole range." : "Drag beats thrust at every speed. Give it more heat or less drag."
    : `${low ? `Below Mach ${two(low.mach)} it loses speed, so something else has to bring it there. ` : ""}${top ? `Above that it gains speed until Mach ${two(top.mach)}, and comes back to it after a push.` : "Above that it gains speed up to Mach 5, where this model ends."}`;
  return `<h2>A speed to hold</h2><dl>${row("air","Air that goes in",`${Math.round(100*it.now.share)}%`)}${row("kept","Total pressure kept",`${fixed(100*it.now.kept,1)}%`)}<div><dt>Distance</dt><dd>${fixed(it.distance/1000,1)} km</dd></div></dl><p>${words}</p>`;
}
const limitsOf = new Map();
function balanceOf(p) {
  const s = settingsOf(p), key = JSON.stringify(s);
  if (!limitsOf.has(key)) { if (limitsOf.size>200) limitsOf.clear(); limitsOf.set(key,balance(s)); }
  return limitsOf.get(key);
}
// What to press first, for an engine that is losing its speed.
function hintOf(it) {
  const list = balanceOf(it.params), low = list.find(b => !b.steady);
  if (it.burnt || it.boosting || it.seconds<1.5 || stateOf(it)==="faster" || stateOf(it)==="steady") return "";
  if (!list.length) return "It cannot hold any speed like this. Try more heat or less drag.";
  return low && it.mach<low.mach ? `Hold this until Mach ${(low.mach+.05).toFixed(1)}${it.lit ? "" : ", then light the flame"}` : "";
}

// Thrust against drag under the picture: two arrows that pull from one point.
function forces(it) {
  const pull = it.now.thrust+it.boost, drag = it.drag, most = nice(Math.max(pull,drag,5000)*1.02), long = 205*pull/most, back = 205*drag/most;
  const arrow = (x, tone, name) => Math.abs(x)<1 ? "" : `<path class="${name}" d="M254 ${292}H${fmt(254+x-Math.sign(x)*Math.min(9,Math.abs(x)))}" stroke="${tone}" stroke-width="9" stroke-linecap="butt"/><path d="M${fmt(254+x)} 292l${fmt(-Math.sign(x)*Math.min(12,Math.abs(x)))} -9v18Z" fill="${tone}"/>`;
  return `<g class="jet-forces">${text(14,272,`Thrust ${force(pull)}`,"start",`fill="${hot}" font-size="19"`)}${text(494,272,`Drag ${force(drag)}`,"end",`fill="${cool}" font-size="19"`)}
    ${arrow(-long,hot,"thrust-arrow")}${arrow(back,cool,"drag-arrow")}<circle cx="254" cy="292" r="5" fill="${ink}"/></g>`;
}

// ---- Plots ----
const settles = list => { const top = list.findLast(b => b.steady), low = list.find(b => !b.steady); return top ? `Settles at Mach ${two(top.mach)}` : low ? "No top speed below Mach 5" : engineNever; };
const engineNever = "Drag always wins";

// Speed over time, with the speeds at which thrust equals drag, and the two forces below it.
function historyChart({ going:it, span, seconds }) {
  const list = balanceOf(it.params), rows = it.history.map(([s,M,F,D]) => [s,M,F/1000,D/1000]);
  return timeChart({ name:"flight-history", title:`Mach ${two(it.mach)}`, rows, span, seconds, along:"Time of flight (s)",
    upper:{ name:"Mach", least:1, marks:list.map(b => ({ at:b.mach, words:b.steady ? "Settles here" : "Needs more than this", firm:b.steady, name:b.steady ? "top-speed" : "least-speed" })), lines:[{ of:1, tone:hot, name:"speed-line" }] },
    lower:{ name:"kN", least:5, lines:[{ of:3, tone:cool, name:"drag-line", dashed:true },{ of:2, tone:hot, name:"thrust-line" }] } });
}

const curves = new Map();
function curveOf(p) {
  const s = settingsOf(p), key = JSON.stringify(s);
  if (!curves.has(key)) {
    if (curves.size>60) curves.clear();
    curves.set(key,Array.from({length:101},(_,i) => { const M = fastest*i/100; return [M,engine(M,s).thrust,dragOf(M,s.drag)]; }));
  }
  return curves.get(key);
}
// Thrust and drag over the whole range of speeds. They cross where the speed stays.
function forcesChart({ going:it }) {
  const list = curveOf(it.params), most = nice(1.04*Math.max(...list.map(r => r[1]),5000)), x = M => left+(edge-left)*M/fastest, y = N => 254-208*Math.max(0,Math.min(1.02,N/most)), meet = balanceOf(it.params);
  const pull = it.now.thrust+it.boost, drag = it.drag;
  return `<g class="flight-forces"><defs><clipPath id="force-area"><path d="M${left} 42H${edge}V254H${left}Z"/></clipPath></defs>${head(settles(meet),`Now Mach ${two(it.mach)}`)}
    <g stroke="${grid}">${[0,1,2,3,4,5].map(M => `<path d="M${fmt(x(M))} 46V254"/>`).join("")}${[0,.25,.5,.75,1].map(k => `<path d="M${left} ${254-208*k}H${edge}"/>`).join("")}</g>
    <g font-size="16" fill="currentColor">${[0,1,2,3,4,5].map(M => text(x(M),275,M)).join("")}${[0,.25,.5,.75,1].map(k => text(left-8,254-208*k+5,Number((most*k/1000).toPrecision(3)),"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+edge)/2,302,"Flight Mach number")}<g transform="translate(17 150) rotate(-90)">${text(0,0,"Force (kN)")}</g></g>
    <g clip-path="url(#force-area)">${line(list.map(r => [x(r[0]),y(r[1])]),hot,"thrust-curve")}${line(list.map(r => [x(r[0]),254-208*r[2]/most]),cool,"drag-curve",'stroke-dasharray="8 5"')}</g>
    ${meet.map(b => ring(b,x(b.mach),y(dragOf(b.mach,it.params.drag)))).join("")}
    <path d="M${fmt(x(it.mach))} 46V254" stroke="${ink}" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>${dot(x(it.mach),y(drag),cool)}${dot(x(it.mach),y(pull),hot)}</g>`;
}

const maps = new Map(), heats = Array.from({length:25},(_,i) => 50*i);
function mapOf(p) {
  const key = JSON.stringify({ ...settingsOf(p), heat:0 });
  if (!maps.has(key)) {
    if (maps.size>30) maps.clear();
    const at = heat => ({ heat, meet:heat ? balance({ ...settingsOf(p), heat }) : [] }), rows = heats.map(at), first = rows.findIndex(r => r.meet.length);
    // Close the tip: the least heat with which there is any speed to hold.
    if (first>0) { let lo = rows[first-1].heat, hi = rows[first].heat, tip = null; for (let i=0;i<7;++i) { const mid = (lo+hi)/2, row = at(mid); if (row.meet.length) { hi = mid; tip = row; } else lo = mid; } if (tip) rows.splice(first,0,tip); }
    maps.set(key,rows);
  }
  return maps.get(key);
}
// Where the engine gains speed: every speed and every heat. The dot moves along its row.
function envelopeChart({ going:it }) {
  const rows = mapOf(it.params), x = M => left+(edge-left)*M/fastest, y = q => 254-208*q/1200, here = it.params.heat;
  const limit = steady => rows.flatMap(({ heat, meet }) => { const b = steady ? meet.findLast(b => b.steady) : meet.find(b => !b.steady); return b ? [[x(b.mach),y(heat)]] : []; });
  // Above its least speed the engine gains speed up to the other line, or to the end of the model.
  const gains = rows.filter(r => r.meet.some(b => !b.steady)), ends = gains.map(({ heat, meet }) => [x(meet.findLast(b => b.steady)?.mach ?? fastest),y(heat)]);
  const area = gains.length>1 ? "M"+[...limit(false),...ends.toReversed()].map(p => p.map(fmt).join(" ")).join("L")+"Z" : "";
  return `<g class="flight-map">${head(settles(balanceOf(it.params)),`${here} kJ/kg`)}
    <rect x="${left}" y="46" width="${edge-left}" height="208" fill="var(--trough)" opacity=".55"/><path class="gain-area" d="${area}" fill="${hot}" opacity=".34"/>
    <g stroke="${grid}">${[0,1,2,3,4,5].map(M => `<path d="M${fmt(x(M))} 46V254"/>`).join("")}${[0,300,600,900,1200].map(q => `<path d="M${left} ${fmt(y(q))}H${edge}"/>`).join("")}</g>
    ${line(limit(false),ink,"least-line",'stroke-dasharray="5 4"')}${line(limit(true),ink,"top-line")}
    <g font-size="16" fill="currentColor">${[0,1,2,3,4,5].map(M => text(x(M),275,M)).join("")}${[0,300,600,900,1200].map(q => text(left-8,y(q)+5,q,"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+edge)/2,302,"Flight Mach number")}<g transform="translate(17 150) rotate(-90)">${text(0,0,"Heat (kJ/kg)")}</g></g>
    <path d="M${left} ${fmt(y(here))}H${edge}" stroke="${ink}" stroke-width="1.3" stroke-dasharray="4 4" opacity=".6"/><circle cx="${fmt(x(it.mach))}" cy="${fmt(y(here))}" r="13" fill="${hot}" opacity=".2"/>${dot(x(it.mach),y(here),hot)}</g>`;
}
const prompt = "Cut the flame at top speed and light it again before the speed is gone. Then let the engine go at Mach 0.45 and save it with the booster.";
// The plots that only a flying engine has, and how fast it can be played.
const plots = ["history","forces","envelope"];
const pace = { now:1, choices:[.5,1,5,20], names:["½×","1×","5×","20×"], least:.05, most:60, says:x => x===1 ? "Real time" : x<1 ? `${Number((1/x).toPrecision(2))} times slower than real time` : `${x} times faster than real time` };
const flightCharts = { history:historyChart, forces:forcesChart, envelope:envelopeChart };
const flightTitles = { history:"Mach number, thrust and drag against time of flight", forces:"Thrust and drag against flight Mach number", envelope:"Burner heat against flight Mach number, with where the engine gains speed" };
const legends = {
  history:[["","Speed and thrust"],["cold","Drag"]], forces:[["","Thrust"],["cold","Drag"],["dot","Settles"]], envelope:[["","Gains speed"],["boundary","Limits"]],
};
function flightTable(plot, it) {
  if (plot==="history") return { columns:["time (s)","Mach","thrust (N)","drag (N)","liner (K)","fuel flow (kg/s)"], rows:it.history };
  if (plot==="forces") return { columns:["Mach","thrust (N)","drag (N)"], rows:curveOf(it.params) };
  if (plot==="envelope") return { columns:["heat (kJ/kg)","Mach","settles"], rows:mapOf(it.params).flatMap(({ heat, meet }) => meet.map(b => [heat,b.mach,b.steady ? 1 : 0])) };
  return null;
}
// How strongly the thrust turns the heat of the fuel into motion, and for how long a
// kilogram of fuel carries its own weight.
const shareOf = it => it.now.fuel>0 && it.now.thrust>0 ? it.now.thrust*it.speed/(it.now.fuel*43e6) : 0;
const impulseOf = it => it.now.fuel>0 && it.now.thrust>0 ? it.now.thrust/(it.now.fuel*9.80665) : 0;

// What each setting and reading means, for whoever points at it.
const helps = {
  mode:() => "<b>One parcel</b>: the engine stands still in the picture, and you follow a little air through it. <b>Fly</b>: the engine has a mass and a drag, so thrust changes its speed. It keeps real time.",
  mach:() => "How fast the engine flies, as a multiple of the speed of sound. A ramjet has no compressor: the speed alone gives the pressure.",
  release:() => "The speed at which an aircraft lets go of the engine. Too slow, and drag wins.",
  heat:p => p.mode === "fly" ? "Heat from the fuel for each kilogram of air. This is the throttle. More heat gives more thrust and a hotter burner." : "Heat from the fuel for each kilogram of air. Heating a flow also costs a little total pressure.",
  recovery:p => p.mode === "fly" ? "How much total pressure the inlet keeps, apart from its shocks. Above Mach 1 the shocks take more, following a standard formula for good inlets." : "How much of the total pressure is left after the inlet. Shocks and friction take the rest.",
  mass:() => "What the engine has to speed up. A heavy one changes its speed slowly, but ends at the same top speed.",
  drag:() => "The drag of the whole craft, as an area that stops all the air it meets, compared with the area of the inlet. Lower is sleeker.",
  nozzle:() => "<b>Adjusts</b>: the nozzle always suits the flow. <b>Fixed</b>: its narrowest part has one size. Too small, and air spills round the inlet. Too large, and the shock moves in and wastes pressure.",
  throat:() => "The narrowest part of the fixed nozzle, compared with the inlet. Each speed and heat has one size that suits it best.",
  liner:() => "How hot the wall of the burner can get. It follows its gas within a few seconds, and burns through above this.",
};
const readings = {
  liner:() => "The temperature of the burner wall. Above its limit it burns through, and the fire goes out.",
  fuel:() => "Kerosene with 43 MJ in each kilogram.",
  impulse:() => "How many seconds a kilogram of fuel can lift its own weight. Rockets reach about 300 to 450 s, because they carry their oxygen too.",
  share:() => "The part of the heat of the fuel that pushes the craft along: thrust times speed, over heat.",
  air:() => "The part of the air in front of the inlet that goes in. The rest spills round it.",
  kept:() => "The total pressure after the inlet, compared with that of the air outside.",
};
function explainRamjet(key, p) {
  const [kind, name] = key.split(":");
  return (kind === "reading" ? readings[name] : helps[key])?.(p) ?? "";
}

// All that the page needs to show it.
const ramjetFlight = { plots, pace, prompt, legends, titles:flightTitles, acts, stateOf, statusOf, captionOf, hintOf, balanceOf, math, balanceRows, summary, table:flightTable };

return {forces, historyChart, forcesChart, envelopeChart, flightCharts, explainRamjet, ramjetFlight};
})();
// labs/ramjet.js
const module90 = (() => {
const { flightCharts } = module89;

const ink = "var(--ink)", soft = "var(--soft)", line = "var(--line)";
const paper = "var(--paper)", metal = "var(--trough)";
const hot = "var(--accent)", cool = "var(--blue)";
const names = ["Flight", "Diffuser", "Burner", "Nozzle"];
const fmt = x => Number(x.toFixed(2));
const text = (x, y, label, colour = ink, size = 18, anchor = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${colour}" font-size="${size}">${label}</text>`;

// Piecewise-linear coordinates in the plane of the cut. The marker runs
// along a streamline, away from the spike, through each selected station.
function interpolate(points, s) {
  const i = points.findIndex(([x], i) => i > 0 && x >= s);
  const [x0,y0] = points[i-1], [x1,y1] = points[i];
  return y0 + (y1-y0)*(s-x0)/(x1-x0);
}

function tracer(t, path, edges, throat, track, project) {
  const travel = edges.map((s,i) => [i,s]);
  // In a divergent nozzle Mach 1 is attained at the throat. The path
  // interpolates Mach from the burner to the exit, not distance.
  const entry = path.states[3].mach, exit = path.states[4].mach;
  if (exit > 1) travel.splice(4,0,[3+(1-entry)/(exit-entry),throat]);
  const s = interpolate(travel,t);
  const [x,y] = project(s,-interpolate(track,s));
  return `<circle class="jet-tracer" cx="${fmt(x)}" cy="${fmt(y)}" r="6.5" fill="${ink}" stroke="${paper}" stroke-width="2.5"/>`;
}

const zoneColour = (i, path) => i < 2 || !path.heat ? cool : hot;

// Both views use the same two labels and the same axis maximum. Energy is
// additive, whereas the two pressure measurements have separate bars.
function readings(gas, pressure, y) {
  const first = pressure ? "Static " + Math.round(gas.P) : "Enthalpy " + Math.round(gas.h);
  const second = pressure ? "Total " + Math.round(gas.Pt) : "Kinetic " + Math.round(gas.ke);
  const unit = pressure ? " kPa" : " kJ/kg";
  return text(14,y,first+unit,hot,19,"start") + text(494,y,second+unit,cool,19,"end");
}

function jetReadings(path,gas,plot) {
  const pressure = plot === "pressure";
  const maximum = scale(path,pressure).at(-1);
  const width = value => fmt((pressure ? 224 : 480)*value/maximum);
  const bar = (x,w,tone) => `<rect x="${x}" y="285" width="${w}" height="12" fill="${tone}"/>`;
  const a = width(pressure ? gas.P : gas.h), b = width(pressure ? gas.Pt : gas.ke);
  return `    <g class="jet-readings">
      ${readings(gas,pressure,269)}
      ${pressure ? bar(14,224,metal)+bar(270,224,metal) : bar(14,480,metal)}
      ${bar(14,a,hot)}${bar(pressure ? 270 : fmt(14+a),b,cool)}
    </g>
  `;
}

const diagrams = new WeakMap();
const left = 66, right = 490, top = 54, bottom = 256;
const x = t => left + t * (right - left) / 4;

function scale(path, pressure) {
  const s = path.states[pressure ? 0 : 3];
  const limit = pressure ? s.Pt : s.h + s.ke;
  const step = [25, 50, 100, 200, 250, 400, 500, 1000, 2000, 2500, 4000, 5000, 10000].find(n => limit / n <= 6);
  return Array.from({ length: Math.ceil(limit / step) + 1 }, (_, i) => i * step);
}

function diagram(path, pressure) {
  const lower = s => pressure ? s.P : s.h;
  const upper = s => pressure ? s.Pt : s.h + s.ke;
  const ticks = scale(path,pressure);
  const y = n => fmt(bottom - (bottom - top) * n / ticks.at(-1));
  const samples = Array.from({ length: 129 }, (_, i) => path.at(i / 32));
  const points = fn => samples.map((s, i) => `${fmt(x(i / 32))} ${y(fn(s))}`);
  const low = points(lower), high = points(upper);
  const backdrop = `<g stroke="${line}" fill="none">
    ${ticks.map(n => `<path d="M${left} ${y(n)}H${right}"/>`).join("")}
    ${path.states.map((_, i) => `<path d="M${x(i)} ${top}V${bottom}"/>`).join("")}
    </g>
    ${ticks.map(n => text(left - 9, y(n) + 5, n, soft, 16, "end")).join("")}
    ${pressure ? "" : `<path d="M${left} ${bottom}L${low.join("L")}V${bottom}Z" fill="${hot}" opacity=".25"/>
      <path d="M${high.join("L")}L${low.slice().reverse().join("L")}Z" fill="${cool}" opacity=".26"/>`}
    <path d="M${low.join("L")}" stroke="${hot}" stroke-width="3" stroke-linejoin="round" fill="none"/>
    <path d="M${high.join("L")}" stroke="${pressure ? cool : soft}" stroke-width="3" fill="none" ${pressure ? 'stroke-dasharray="6 4"' : ""}/>`;
  return { backdrop, lowY: s => y(lower(s)), highY: s => y(upper(s)) };
}

// How brightly the burner wall glows, from 0 to 1.
const glowOf = it => it.burnt ? 1 : Math.max(0,Math.min(1,(it.liner-1000)/(it.params.liner-1000)));

function ramjetChart(frame, plot) {
  const { path, gas, t, going } = frame;
  if (going && flightCharts[plot]) return flightCharts[plot](frame);
  const pressure = plot === "pressure";
  if (!diagrams.has(path)) diagrams.set(path, {});
  const cache = diagrams.get(path);
  const { backdrop, lowY, highY } = cache[plot] ??= diagram(path, pressure);
  const active = Math.floor(t);
  const tone = zoneColour(active,path);
  return `<g class="ramjet-chart" data-plot="${plot}">
    ${readings(gas,pressure,25)}
    ${active < 4 ? `<rect class="jet-zone" x="${x(active)}" y="${top}" height="${bottom-top}" width="${x(1)-left}" fill="${tone}" opacity=".09"/>` : ""}
    ${backdrop}
    ${names.map((name, i) => `<g font-weight="${i===active ? 600 : 400}">${text(x(i+.5),282,name,i===active ? tone : soft,17)}</g>`).join("")}
    ${pressure ? "" : text(278, 309, "Total " + Math.round(gas.h + gas.ke) + " kJ/kg", ink, 17)}
    <path d="M${x(t)} ${top}V${bottom}" stroke="${ink}" stroke-width="1.8" stroke-dasharray="4 4"/>
    <circle cx="${x(t)}" cy="${highY(gas)}" r="6.5" fill="${pressure ? cool : ink}" stroke="${paper}" stroke-width="2"/>
    <circle class="process-marker" cx="${x(t)}" cy="${lowY(gas)}" r="5" fill="${hot}" stroke="${paper}" stroke-width="1.5"/>
  </g>`;
}

return {tracer, jetReadings, glowOf, ramjetChart};
})();
// js/brayton.js
const module91 = (() => {
// Combustion and the open gas turbine share a basis of 1 kg of dry inlet
// air, represented as O₂ + 3.76 N₂. Molar masses in kg/kmol.
// Standard formation enthalpies in kJ/mol from the NIST Chemistry WebBook
// for gaseous methane, water and carbon dioxide. Water stays vapour (LHV).
const H = 1.008, C = 12.011, O = 15.999, N = 14.007;
const fuels = {
  methane: { carbon: 1, hydrogen: 4, formation: -74.87, symbol: "CH₄" },
  hydrogen: { carbon: 0, hydrogen: 2, formation: 0, symbol: "H₂" },
};
const R = 0.287, cp = 3.5 * R, T0 = 300, P0 = 100;

function combustion(fuel, excess) {
  if (!Object.hasOwn(fuels, fuel)) throw new RangeError("Unknown fuel");
  if (!Number.isFinite(excess) || excess < 1) throw new RangeError("Complete lean combustion needs λ ≥ 1");
  const { carbon: c, hydrogen: h, formation, symbol } = fuels[fuel];
  const oxygen = c + h / 4;
  const mass = c * C + h * H;
  const stoich = oxygen * (2 * O + 3.76 * 2 * N) / mass;
  const fuelMass = 1 / (stoich * excess);
  const amount = fuelMass / mass;
  const products = {
    CO2: amount * c * (C + 2 * O),
    H2O: amount * h / 2 * (2 * H + O),
    O2: amount * (excess - 1) * oxygen * 2 * O,
    N2: amount * excess * oxygen * 3.76 * 2 * N,
  };
  const lhv = 1000 * (393.51 * c + 241.826 * h / 2 + formation) / mass;
  return { fuel, symbol, excess, stoich, fuelMass, products, lhv, heat: lhv * fuelMass };
}

// Air-standard Brayton model with steady flow. The burner adds the fuel's
// lower heating value to the air. Fuel mass is included in the chemistry
// balance, but the turbine uses constant-cp air throughout. The return leg
// represents replacement of the exhaust by ambient air.
function brayton({ ratio = 10, compressor = 85, turbine = 90,
  fuel = "methane", excess = 3.2 } = {}) {
  for (const [value, lo, hi] of [[ratio, 2, 25], [compressor, 76, 100], [turbine, 80, 100], [excess, 2.5, 4.5]]) {
    if (!Number.isFinite(value) || value < lo || value > hi) throw new RangeError("Outside the gas turbine settings");
  }
  const burn = combustion(fuel, excess);
  const heat = burn.heat;
  const r = ratio ** (R / cp);
  const T2 = T0 * (1 + (r - 1) * 100 / compressor);
  const T3 = T2 + heat / cp;
  const T4 = T3 * (1 - (1 - 1 / r) * turbine / 100);
  return { ...loop({ T2, T3, T4, ratio, fuel, compressor, turbine }), burn };
}

// The same loop from the temperatures at its corners, for a machine that runs by itself.
function loop({ T2, T3, T4, ratio, fuel, compressor, turbine }) {
  const heat = cp * (T3 - T2), full = combustion(fuel, 1).heat;
  const burn = combustion(fuel, heat > 0 ? Math.max(1, full / heat) : 1e9);
  const rejected = cp * (T4 - T0), W = heat - rejected;
  const kinds = ["compressor", "combustor", "turbine", "exhaust"];
  function state(T, P, Q) {
    return { T, P, v: R * T / P, h: cp * T, s: cp * Math.log(T / T0) - R * Math.log(P / P0),
      Q, W: Q - cp * (T - T0), phase: "Air", quality: null };
  }
  const states = [state(T0, P0, 0), state(T2, P0 * ratio, 0), state(T3, P0 * ratio, heat),
    state(T4, P0, heat), state(T0, P0, W)];
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > 4) throw new RangeError("Position outside the cycle");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t), f = t - i, a = states[i], b = states[i + 1];
    // Interpolate log pressure and log temperature on the work legs.
    // This traces an effective polytrope between calculated endpoints.
    if (i % 2 === 0) return state(a.T * (b.T / a.T) ** f, a.P * (b.P / a.P) ** f, a.Q);
    return state(a.T + f * (b.T - a.T), a.P, a.Q + f * (b.Q - a.Q));
  }
  return { cycle: "brayton", states, at, kinds, burn, ratio, compressor, turbine, heat,
    rejected, W, Q: W, efficiency: heat ? W / heat : 0, drive: cp * (T2 - T0), gross: cp * (T3 - T4) };
}

return {combustion, brayton, loop};
})();
// js/turbine-run.js
const module92 = (() => {
const { combustion, loop } = module91;

// A gas turbine that runs by itself: one shaft carries the compressor, the turbine and a
// generator. Flow, pressure and speed follow from each other, so it can fail to start, surge
// or get too hot. Masses in kg/s, powers in W, temperatures in K, speeds as a share of the
// design speed.
const R = 287, k = 2/7, cp = R/k, T0 = 300, P0 = 1e5;
// The gas before the turbine (K), the air (kg/s) and the shaft (rad/s) at full speed.
const hottest = 1500;
const airflow = 10;
const designSpin = 10000*Math.PI/30;
const top = 1.2; // the speed at which the trip shuts off the fuel
const starterTorque = 1500, starterEnds = .5, frictionShare = .01, bladeTime = 4; // N m, a speed, a share of the turbine's power, s
const passage = .005, chamber = 1; // m: area over length of the flow path, and m³ of pressed air

// The head of a compressor against its flow at one speed, after Moore and Greitzer (1986).
// Both are 1 at the design point. \`u\` is 1.5 there and 1 at the peak, left of which the flow
// breaks down. The work that the blades do falls in a straight line, by Euler's equation, and
// touches the head at the design point, where the efficiency is best.
const peakFlow = .8;
const still = .7, rise = (1-still)/1.5625, slope = 1.875*rise/.4;
const headOf = phi => { const u = phi/.4-1; return still+rise*(1+1.5*u-.5*u**3); };
const workOf = phi => 1+slope*(1-Math.max(-.2,Math.min(1.9,phi)));

// The machine as it was built: what it does at full speed with its fuel valve at 100%.
function built({ ratio = 10, compressor = 85, turbine = 90, fuel = "methane", vane = "auto", guard = "on" } = {}) {
  const head = cp*T0*(ratio**k-1), squeeze = head/(compressor/100), T2 = T0+squeeze/cp;
  const drop = 1-ratio**-k, gross = cp*hottest*drop*turbine/100, lhv = combustion(fuel,3).lhv*1000;
  const swallow = airflow*Math.sqrt(hottest)/(P0*Math.sqrt(ratio*ratio-1)); // the ellipse of Stodola
  return { ratio, head, open:vane==="open", limited:guard==="on", squeeze, drop, gross, turbine:turbine/100, lhv, swallow, T2,
    feed:airflow*cp*(hottest-T2)/lhv, net:airflow*(gross-squeeze), friction:frictionShare*airflow*gross };
}
const slow = .04; // below this the blades do next to nothing
// Guide vanes that turn with the speed. They narrow the way in while the shaft is slow,
// because the air is hardly pressed then and the last stages can't pass it all.
function vanes(it, n) {
  const ratio = (1+n*n*it.head/(cp*T0))**(1/k);
  return n>=1 ? 1 : Math.min(1,Math.max(.12,Math.sqrt((ratio*ratio-1)/(it.ratio**2-1)*hottest/(950+550*n*n))/n));
}
// How much air the compressor meets for its speed, compared with the design point.
const meets = (it, n, flow) => { const s = Math.max(slow,n); return flow/airflow/s/(it.open ? 1 : vanes(it,s)); };
const pressed = (it, n, flow) => P0*Math.max(.2,1+Math.max(slow,n)**2*headOf(meets(it,n,flow))*(it.head/(cp*T0)))**(1/k);
const squeezed = (it, n, flow) => it.squeeze*n*n*workOf(meets(it,n,flow)); // J/kg
// The least flow at one speed before the compressor surges.
const surgeFlow = (it, n) => peakFlow*airflow*n*(it.open ? 1 : vanes(it,n));
const swallowed = (it, P, T, opening = 1) => opening*it.swallow*Math.sqrt(Math.max(0,P*P-P0*P0)/T);
// Work from a kilogram of hot gas. Blades do best at half the speed of the gas that meets them.
function given(it, n, P, T) {
  const drop = 1-(P0/Math.max(P,P0))**k, pace = drop>1e-9 ? n/Math.sqrt(T*drop/(hottest*it.drop)) : 0;
  return { work:cp*T*drop*it.turbine*Math.max(-.5,2*pace-pace*pace), push:drop>1e-9 ? cp*T*drop*it.turbine*(2-pace)*pace/Math.max(1e-6,n) : 0, pace };
}
// A limiter on the valve gives less fuel while the air is hardly pressed, as real engines do.
const metered = (it, feed, P) => it.limited ? Math.min(feed,1.1*it.feed*P/(P0*it.ratio)) : feed;
// The flame can use no more fuel than the air has oxygen for.
const flameHeat = (it, feed, flow, fuel) => { const air = Math.max(.02*airflow,flow); return Math.min(feed*it.lhv/air,combustion(fuel,1).heat*1000); };

// The steady flow at a held speed, or null where the compressor would surge.
function steady(it, n, feed, fuel, opening = 1) {
  const spare = flow => { const P = pressed(it,n,flow), T = T0+(squeezed(it,n,flow)+flameHeat(it,metered(it,feed,P),flow,fuel))/cp; return swallowed(it,P,T,opening)-flow; };
  let lo = surgeFlow(it,n), hi = lo*1.9/peakFlow;
  if (!(n>0) || spare(lo)<0) return null;
  for (let i=0;i<50;++i) { const mid = (lo+hi)/2; if (spare(mid)>0) lo = mid; else hi = mid; }
  const flow = (lo+hi)/2, P = pressed(it,n,flow), c = squeezed(it,n,flow), heat = flameHeat(it,metered(it,feed,P),flow,fuel), T = T0+(c+heat)/cp;
  return { n, flow, P, T, heat, takes:flow*c, gives:flow*given(it,n,P,T).work };
}
const loadOf = (it, n, load) => load/100*it.net*n*n; // a generator that feeds heaters
const frictionOf = (it, n) => it.friction*n*n;
// Where the shaft neither gains nor loses speed.
function balance(params) {
  const it = built(params), feed = params.throttle/100*it.feed, out = [], spare = n => { const s = steady(it,n,feed,params.fuel,params.opening/100); return s && s.gives-s.takes-frictionOf(it,n)-loadOf(it,n,params.load); };
  let was = null, before = 0;
  for (let n=.1;n<=1.3+1e-9;n+=.0125) {
    const now = spare(n);
    if (was!==null && now!==null && was*now<0) {
      let lo = before, hi = n;
      for (let i=0;i<30;++i) { const mid = (lo+hi)/2, v = spare(mid); if (v===null || v*was>0) lo = mid; else hi = mid; }
      out.push({ n:(lo+hi)/2, steady:was>0 });
    }
    was = now; before = n;
  }
  return out;
}

const columns = ["seconds","speed","gas","blades","power","flow","ratio"];
class TurbineRun {
  #drawn = null;
  #full = null;
  constructor(params) { this.end = 4; this.params = params; this.restart(); }
  restart() {
    this.#drawn = null;
    this.it = built(this.params);
    this.t = this.seconds = this.angle = 0;
    const from = this.params.begin==="running" ? balance(this.params).findLast(b => b.steady) ?? { n:1 } : null;
    this.lit = !!from;
    this.starting = this.tripped = false;
    this.melted = this.made = this.fuel = 0;
    this.surges = []; // when the flow last turned round
    const s = from && steady(this.it,from.n,this.feed,this.params.fuel,this.params.opening/100);
    this.n = from?.n ?? 0;
    this.flow = s?.flow ?? (from ? airflow : 0); // full speed, where no speed would hold
    this.P = s?.P ?? (from ? P0*this.it.ratio : P0);
    this.now = this.#look();
    this.blades = this.now.T;
    this.past = [];
    this.#note();
  }
  get feed() { return this.lit && !this.melted && !this.tripped ? this.params.throttle/100*this.it.feed : 0; }
  get rpm() { return this.n*designSpin*30/Math.PI; }
  get surging() { return this.surges.length>0 && this.seconds-this.surges.at(-1)<1.2; }
  // The corners of the loop at full speed.
  get reach() {
    const { it, params } = this, T4 = hottest-it.gross/cp;
    return this.#full ??= loop({ T2:it.T2, T3:Math.max(hottest,params.blades), T4, ratio:it.ratio, fuel:params.fuel, compressor:params.compressor, turbine:params.turbine }).states;
  }
  // Nothing turns and nothing burns.
  get idle() { return this.n<1e-4 && !this.starting && !this.feed && Math.abs(this.blades-T0)<1; }
  #look(n = this.n, flow = this.flow, P = this.P) {
    const { it, params } = this, c = squeezed(it,n,flow), feed = metered(it,this.feed,P), heat = flameHeat(it,feed,flow,params.fuel), T = T0+(c+heat)/cp;
    const out = swallowed(it,P,T,params.opening/100), g = given(it,n,P,T), wheel = this.melted ? .25 : 1;
    const spin = Math.max(n,1e-3)*designSpin, takes = Math.abs(flow)*c, gives = wheel*out*g.work;
    const torque = wheel*out*g.push/designSpin-takes/spin-(frictionOf(it,n)+loadOf(it,n,params.load))/spin+(this.starting && n<starterEnds ? starterTorque : 0);
    return { c, heat, feed, T, out, takes, gives, work:g.work, torque, load:loadOf(it,n,params.load), pressure:pressed(it,n,flow) };
  }
  #rates(n, flow, P) {
    const s = this.#look(Math.max(0,n),flow,P);
    return [s.torque/this.params.inertia/designSpin,passage*(s.pressure-P),1.4*R*Math.max(T0,T0+s.c/cp)*(flow-s.out)/chamber];
  }
  run(seconds, shown = seconds) {
    for (let left=seconds;left>1e-9;) {
      const { n, flow, P } = this, s = Math.max(slow,n), d = .01*airflow;
      // The steeper the compressor, the shorter the step.
      const steep = passage*Math.abs(pressed(this.it,s,flow+d)-pressed(this.it,s,flow-d))/(2*d), dt = Math.min(left,1/400,1.4/steep);
      const y = [n,flow,P], a = this.#rates(...y), b = this.#rates(...y.map((v,i) => v+a[i]*dt/2)), c = this.#rates(...y.map((v,i) => v+b[i]*dt/2)), e = this.#rates(...y.map((v,i) => v+c[i]*dt));
      const next = y.map((v,i) => v+dt*(a[i]+2*b[i]+2*c[i]+e[i])/6);
      this.n = Math.max(0,next[0]);
      this.flow = Math.max(-.5*airflow*s,Math.min(2*airflow,next[1]));
      this.P = Math.max(.5*P0,next[2]);
      this.angle = (this.angle+this.n*dt)%1e6;
      this.now = this.#look();
      this.made += dt*this.now.load;
      this.fuel += dt*this.now.feed;
      this.blades += (this.now.T-this.blades)*(1-Math.exp(-dt/bladeTime));
      this.seconds += dt;
      if (flow>0 && this.flow<=0 && n>.15) this.surges = [...this.surges.slice(-9),this.seconds];
      if (!this.melted && this.blades>=this.params.blades) this.melted = this.blades;
      if (this.n>=top) this.tripped = true;
      left -= dt;
      if (this.seconds-this.past.at(-1)[0]>=.05) this.#note();
    }
    this.t = (this.t+shown)%4;
    this.#drawn = null;
  }
  #note() {
    this.past.push(this.#row());
    if (this.past.length>4000) this.past = this.past.filter((_,i) => i>2000 || i%2===0);
  }
  #row() { return [this.seconds,this.n,this.now.T,this.blades,this.now.load,this.flow,this.P/P0]; }
  get history() { return this.past.at(-1)[0]<this.seconds ? [...this.past,this.#row()] : this.past; }
  act(name, on) {
    if (name==="start") this.starting = on;
    else if (name==="fuel" && this.melted) { this.melted = 0; this.blades = T0; this.lit = false; }
    else if (name==="fuel") { this.lit = this.tripped || !this.lit; this.tripped = false; }
    else if (name==="again") return this.restart();
    this.#drawn = null;
    this.now = this.#look();
    this.#note();
  }
  set(params, changed) {
    if (changed.includes("mode")) return false;
    this.params = params;
    this.#drawn = null;
    if (changed.includes("begin")) { this.restart(); return true; }
    this.it = built(params);
    this.#full = null;
    this.now = this.#look();
    return true;
  }
  seek(t) { this.t = Math.min(4,Math.max(0,t)); }
  advance(by) { this.seek(this.t+by); }
  // The air that goes through now, as the loop of the lab.
  frame() {
    const { t, now, params } = this, leg = Math.min(3,Math.floor(t));
    this.#drawn ??= (() => {
      const T2 = T0+Math.max(0,now.c)/cp, most = (T2/T0)**(1/k), ratio = Math.max(1,Math.min(most,this.P/P0));
      const T4 = Math.max(now.T*ratio**-k,now.T-Math.max(0,now.work)/cp);
      return loop({ T2, T3:now.T, T4, ratio, fuel:params.fuel, compressor:params.compressor, turbine:params.turbine });
    })();
    // The plots keep the axes of the machine at full speed, so that nothing jumps.
    this.#drawn.reach ??= this.reach;
    return { path:this.#drawn, t, leg, kind:this.#drawn.kinds[leg], gas:this.#drawn.at(t), crankTime:null, going:this };
  }
}

return {hottest, airflow, designSpin, top, peakFlow, headOf, workOf, built, vanes, pressed, squeezed, surgeFlow, swallowed, given, steady, loadOf, frictionOf, balance, columns, TurbineRun};
})();
// labs/turbine-run.js
const module93 = (() => {
const { balance, steady, built, pressed, surgeFlow, loadOf, frictionOf, airflow, top } = module92;
const { room } = module8;
const { ink, soft, hot, cool, grid, left, edge, fmt, text, nice, line, dot, ring, head, steps, timeChart } = module88;

// A gas turbine that runs by itself: what hands can do to it, its readings and its plots.
const fixed = (n, digits = 1) => n.toFixed(digits).replace("-","−");
const percent = (n, digits = 1) => fixed(100*n,digits)+"%";
const MW = W => room(fixed(Math.abs(W)<5e3 ? 0 : W/1e6,2),5);
const clock = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;

const limits = new Map(), once = (map, key, make, most = 120) => { if (!map.has(key)) { if (map.size>most) map.clear(); map.set(key,make()); } return map.get(key); };
const keyOf = ({ ratio, compressor, turbine, fuel, vane, guard, throttle, load, opening }) => JSON.stringify([ratio,compressor,turbine,fuel,vane,guard,throttle,load,opening]);
const balanceOf = p => once(limits,keyOf(p),() => balance(p));

function stateOf(it) {
  if (it.idle) return "rest";
  const by = it.now.torque/it.params.inertia/1047;
  return Math.abs(by)<.0015 ? "steady" : by>0 ? "faster" : "slower";
}
const statusOf = it => it.idle ? "At rest" : `${percent(it.n,0)} speed · ${clock(it.seconds)}`;
function captionOf(it) {
  if (it.melted) return `The turbine blades melted at ${Math.round(it.melted)} K`;
  if (it.surging) return "Surge: the air turns back through the compressor";
  if (it.tripped) return `Over ${100*top}% speed, so the trip cut the fuel`;
  if (it.starting && !it.lit) return it.n>.2 ? "Fast enough to light the flame" : "The starter turns the shaft";
  return { rest:"At rest. Hold the starter", faster:"The turbine gives more than it has to", slower:it.lit ? "The turbine gives too little" : "No flame, so the shaft slows down", steady:"The turbine gives just what is taken" }[stateOf(it)];
}
const acts = it => [
  ["start","Starter","Hold to turn the shaft with an electric motor, up to half speed",true],
  it.melted ? ["fuel","New blades","Fit new turbine blades"] : it.tripped ? ["fuel","Reset and light","Reset the trip and light the flame again"] : it.lit ? ["fuel","Cut flame","Shut off the fuel"] : ["fuel","Light flame","Open the fuel valve and light it"],
  ["again","Start again","Go back to the beginning"],
];
function hintOf(it) {
  if (it.melted || it.tripped || it.lit && it.n>.35) return "";
  if (it.lit) return it.starting ? "Keep holding until half speed" : "Hold this to help it along";
  return it.n>.2 ? "Now light the flame" : it.starting ? "" : "Hold this until 20% speed";
}
const row = (key, name, value) => `<div data-help="reading:${key}"><dt>${name}</dt><dd>${value}</dd></div>`;
const taken = it => it.now.load+frictionOf(it.it,it.n);
function math(it) {
  const { gives, takes } = it.now, other = taken(it);
  return {
    equation:"<span><var>Jω</var> d<var>ω</var>/d<var>t</var></span> = <span><var>P</var><sub>T</sub></span> − <span><var>P</var><sub>C</sub></span> − <span><var>P</var><sub>L</sub></span>",
    readings:[["N","Speed",room(fixed(100*it.n,1),5),"%"],["T₃","Hot gas",room(Math.round(it.now.T),4),"K"],["P<sub>T</sub>","Turbine",MW(gives),"MW"],["P<sub>C</sub>","Compressor",MW(takes),"MW"],["P<sub>L</sub>","Load",MW(other),"MW"]],
    substitution:`<span>${MW(gives)} − ${MW(takes)} − ${MW(other)}</span> <strong>= ${MW(gives-takes-other)} MW</strong>`,
  };
}
const efficiencyOf = it => it.now.feed>0 ? it.now.load/(it.now.feed*it.it.lhv) : 0;
const marginOf = it => { const least = surgeFlow(it.it,it.n); return it.n>.05 ? it.flow/least-1 : null; };
function balanceRows(it) {
  return { heading:"Fuel into power", law:"<var>η</var> = <var>P</var> / <var>Q̇</var>",
    detail:row("blades","Turbine blades",`${Math.round(it.blades)} K`),
    rows:row("feed","Fuel flow",`${fixed(1000*it.now.feed,0)} g/s`)+row("made","Electricity made",`${fixed(it.made/3.6e6,2)} kWh`)+row("efficiency","Efficiency now",percent(efficiencyOf(it)))+row("margin","Room before surge",marginOf(it)===null ? "–" : percent(marginOf(it),0)),
    note:`The blades melt at ${it.params.blades} K. They follow the gas within a few seconds.` };
}
function summary(it) {
  const settles = balanceOf(it.params).findLast(b => b.steady), p = it.params, full = steady(it.it,1,p.throttle/100*it.it.feed,p.fuel,p.opening/100);
  const low = settles && balanceOf(p).findLast(b => !b.steady && b.n<settles.n);
  const words = settles ? `With this fuel and load it settles at ${percent(settles.n,0)} speed.${low ? ` Below ${percent(low.n,0)} it slows down until it stops.` : ""}${settles.n>=top ? " That is above the trip." : ""}`
    : !full ? "With this fuel the compressor surges at full speed." : full.gives>full.takes+frictionOf(it.it,1)+loadOf(it.it,1,p.load) ? "This fuel gives more than the load takes at any speed, so it ends at the trip." : "This fuel can't keep the shaft turning with this load.";
  return `<h2>A speed to hold</h2><dl>${row("flow","Air flow",`${fixed(it.flow,1)} kg/s`)}${row("pressure","Pressure ratio",fixed(it.P/1e5,2))}${row("rpm","Shaft",`${Math.round(it.rpm).toLocaleString("en-GB").replace(/,/g," ")} rpm`)}</dl><p>${words}</p>`;
}

// ---- Plots ----
function historyChart({ going:it, span, seconds }) {
  const settles = balanceOf(it.params).findLast(b => b.steady), rows = it.history.map(([s,n,T,blades]) => [s,100*n,T,Math.min(T,2600),blades]);
  return timeChart({ name:"turbine-history", title:`${percent(it.n)} speed`, rows, span, seconds, along:"Time (s)",
    upper:{ name:"Speed (%)", least:100, whole:20, marks:[{ at:100*top, words:"Trip", first:true, firm:false, name:"trip-speed" },...(settles && settles.n<top ? [{ at:100*settles.n, words:"Settles here", below:true, firm:true, name:"top-speed" }] : [])], lines:[{ of:1, tone:hot, name:"speed-line" }] },
    lower:{ name:"K", least:1600, marks:[{ at:it.params.blades, words:"Blades melt", first:true, firm:false, name:"melts" }], lines:[{ of:3, tone:hot, name:"gas-line" },{ of:4, tone:cool, name:"blade-line", dashed:true }] } });
}

// The compressor map: pressure against flow at each speed. The running point leaves a trail,
// which goes round and round in a surge.
const maps = new Map();
function mapOf(p) {
  return once(maps,JSON.stringify([p.ratio,p.compressor,p.vane]),() => {
    const it = built(p), speeds = [.4,.6,.8,.9,1,1.1].map(n => ({ n, points:Array.from({ length:41 },(_,i) => { const flow = surgeFlow(it,n)*(1+i*.8/40); return [flow,pressed(it,n,flow)/1e5]; }).filter(([,r]) => r>=1) }));
    return { speeds, edge:Array.from({ length:45 },(_,i) => { const n = .1+i*.0238, flow = surgeFlow(it,n); return [flow,pressed(it,n,flow)/1e5]; }) };
  });
}
function compressorChart({ going:it }) {
  const { speeds, edge:limit } = mapOf(it.params), wide = 14, high = nice(1.02*Math.max(...speeds.flatMap(s => s.points.map(p => p[1])))-1)+1;
  const x = m => left+(edge-left)*Math.max(-1,Math.min(wide,m)+2)/(wide+2), y = r => 254-208*Math.max(-.05,Math.min(1.03,(r-1)/(high-1))), on = ([m,r]) => [x(m),y(r)];
  const now = it.seconds, trail = it.history.filter(r => r[0]>now-4).map(r => on([r[5],r[6]])), margin = marginOf(it);
  return `<g class="compressor-map"><defs><clipPath id="map-area"><path d="M${left} 42H${edge}V258H${left}Z"/></clipPath></defs>${head(it.surging ? "Surging" : margin===null ? "At rest" : `${percent(margin,0)} from surge`,`${fixed(it.flow,1)} kg/s`)}
    <g stroke="${grid}">${steps(0,wide,7).map(m => `<path d="M${fmt(x(m))} 46V254"/>`).join("")}${steps(1,high,4).map(r => `<path d="M${left} ${fmt(y(r))}H${edge}"/>`).join("")}</g>
    <g font-size="16" fill="currentColor">${steps(0,wide,7).map(m => text(x(m),275,m)).join("")}${[1,...steps(1,high,4).filter(r => r>1+.12*(high-1))].map(r => text(left-8,y(r)+5,r,"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+edge)/2,302,"Air flow (kg/s)")}<g transform="translate(17 150) rotate(-90)">${text(0,0,"Pressure ratio")}</g></g>
    <g clip-path="url(#map-area)"><path class="surge-area" d="M${left} 254L${limit.map(on).map(p => p.map(fmt).join(" ")).join("L")}V42H${left}Z" fill="${hot}" opacity=".16"/>
      ${speeds.map(({ n, points }) => line(points.map(on),soft,"speed-line",'style="stroke-width:1.6"')).join("")}${line(limit.map(on),ink,"surge-line",'stroke-dasharray="6 4"')}
      ${line(trail,hot,"trail",'opacity=".75"')}</g>
    <g font-size="14" fill="${soft}">${speeds.filter(({ n, points }) => points.length>4 && n!==.9).map(({ n, points }) => { const [u,v] = on(points.findLast(([m]) => m<wide-.9) ?? points[0]); return text(Math.min(u+5,edge-34),Math.max(56,v+(v>240 ? -6 : 4)),Math.round(100*n)+"%","start",'stroke="var(--paper)" stroke-width="4" paint-order="stroke"'); }).join("")}</g>
    ${text(left+12,64,"Surge","start",`font-size="16" fill="${hot}" font-weight="600"`)}${dot(...on([it.flow,it.P/1e5]),hot)}</g>`;
}

// What the turbine gives and what the rest takes, at every speed the shaft could have.
const powers = new Map();
function powersOf(p) {
  return once(powers,keyOf(p),() => {
    const it = built(p), feed = p.throttle/100*it.feed;
    return Array.from({ length:66 },(_,i) => { const n = .02*i, s = n ? steady(it,n,feed,p.fuel,p.opening/100) : { gives:0, takes:0 }; return { n, gives:s ? s.gives/1e6 : null, compressor:s ? s.takes/1e6 : null, all:s ? (s.takes+frictionOf(it,n)+loadOf(it,n,p.load))/1e6 : null }; });
  });
}
function powerChart({ going:it }) {
  const list = powersOf(it.params), known = list.filter(r => r.gives!==null), most = nice(1.04*Math.max(1,...known.flatMap(r => [r.gives,r.all]))), x = n => left+(edge-left)*n/1.3, y = P => 254-208*Math.max(0,Math.min(1.02,P/most));
  const meet = balanceOf(it.params), at = b => steady(it.it,b.n,it.params.throttle/100*it.it.feed,it.params.fuel,it.params.opening/100), top3 = meet.findLast(b => b.steady), holes = list.filter(r => r.gives===null);
  // No steady power exists where the compressor surges, so the lines break off there.
  const stretches = list.reduce((rows,r,i) => { if (r.gives===null) return rows; if (!i || list[i-1].gives===null) rows.push([]); rows.at(-1).push(r); return rows; },[]).filter(row => row.length>1);
  return `<g class="turbine-power">${head(top3 ? `Settles at ${percent(top3.n,0)}` : "No speed to hold",`Now ${percent(it.n,0)}`)}
    ${holes.length ? `<rect class="surges" x="${fmt(x(holes[0].n-.01))}" y="46" width="${fmt(x(holes.at(-1).n+.01)-x(holes[0].n-.01))}" height="208" fill="${hot}" opacity=".16"/>${x(holes.at(-1).n)-x(holes[0].n)>50 ? text((x(holes[0].n)+x(holes.at(-1).n))/2,66,"Surges","middle",`font-size="15" fill="${hot}" font-weight="600"`) : ""}` : ""}
    <g stroke="${grid}">${[0,.2,.4,.6,.8,1,1.2].map(n => `<path d="M${fmt(x(n))} 46V254"/>`).join("")}${[0,.25,.5,.75,1].map(k => `<path d="M${left} ${254-208*k}H${edge}"/>`).join("")}</g>
    <g font-size="16" fill="currentColor">${[0,20,40,60,80,100,120].map(n => text(x(n/100),275,n)).join("")}${[0,.25,.5,.75,1].map(k => text(left-8,254-208*k+5,Number((most*k).toPrecision(3)),"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+edge)/2,302,"Shaft speed (%)")}<g transform="translate(17 150) rotate(-90)">${text(0,0,"Power (MW)")}</g></g>
    ${stretches.map(row => line(row.map(r => [x(r.n),y(r.compressor)]),soft,"compressor-curve",'style="stroke-width:1.8"')+line(row.map(r => [x(r.n),y(r.all)]),cool,"taken-curve",'stroke-dasharray="8 5"')+line(row.map(r => [x(r.n),y(r.gives)]),hot,"given-curve")).join("")}
    ${meet.map(b => { const s = at(b); return s ? ring(b,x(b.n),y(s.gives/1e6)) : ""; }).join("")}
    <path d="M${fmt(x(Math.min(1.3,it.n)))} 46V254" stroke="${ink}" stroke-width="1.5" stroke-dasharray="4 4" opacity=".7"/>${dot(x(Math.min(1.3,it.n)),y((it.now.takes+taken(it))/1e6),cool)}${dot(x(Math.min(1.3,it.n)),y(it.now.gives/1e6),hot)}</g>`;
}
const turbineCharts = { history:historyChart, flowmap:compressorChart, power:powerChart };
const titles = { history:"Shaft speed, gas temperature and blade temperature against time", flowmap:"Compressor map: pressure ratio against air flow, with the surge line and the running point", power:"Turbine power and the power taken against shaft speed" };
const legends = {
  history:[["","Speed and gas"],["cold","Blades"]], flowmap:[["","Last 4 seconds"],["boundary","Surge line"]], power:[["","Turbine"],["grey","Compressor"],["alternate","Compressor and load"],["dot","Settles"]],
};
function table(plot, it) {
  if (plot==="history") return { columns:["time (s)","speed (%)","gas (K)","blades (K)","load (W)","air flow (kg/s)","pressure ratio"], rows:it.history.map(([s,n,...more]) => [s,100*n,...more]) };
  if (plot==="flowmap") return { columns:["speed (%)","air flow (kg/s)","pressure ratio"], rows:mapOf(it.params).speeds.flatMap(({ n, points }) => points.map(p => [100*n,...p])) };
  if (plot==="power") return { columns:["speed (%)","turbine (MW)","compressor (MW)","compressor, friction and load (MW)"], rows:powersOf(it.params).filter(r => r.gives!==null).map(r => [100*r.n,r.gives,r.compressor,r.all]) };
  return null;
}
const plots = ["history","flowmap","power"];
const pace = { now:1, choices:[.1,1,5,20], names:["⅒×","1×","5×","20×"], least:.02, most:30, says:x => x===1 ? "Real time" : x<1 ? `${Number((1/x).toPrecision(2))} times slower than real time` : `${x} times faster than real time` };
const prompt = "Start it, then give it more fuel and more load in turns. Next, set the guide vanes to Stay open and try to start it again. What does the air do on the Map?";

const helps = {
  mode:() => "<b>One loop</b>: the machine runs steadily, and you follow a kilogram of air through it. <b>Run</b>: the shaft has an inertia and a speed of its own, so you have to start it. It keeps real time.",
  throttle:() => "How far the fuel valve is open. 100% is what the machine was built for at full speed, with gas of 1500 K in front of the turbine.",
  load:() => "What the generator takes. 100% is the net power that the machine was built for. Like a heater, it takes less when the shaft turns slower.",
  vane:() => "<b>Follow the speed</b>: blades at the inlet turn to let in less air while the shaft is slow. <b>Stay open</b>: the compressor gets more than its last stages can pass at low speed, so it surges when you start it.",
  guard:() => "<b>On</b>: the valve gives no more fuel than the pressed air can take. <b>Off</b>: you get all you ask for, and can melt the blades in seconds.",
  opening:() => "How wide the nozzles in front of the turbine are, compared with the design. Narrow ones hold back the air and bring the compressor closer to surge.",
  inertia:() => "How hard it is to change the speed of the shaft. A heavy shaft takes longer to start, and forgives more.",
  blades:() => "The temperature at which the turbine blades melt. Good alloys with cooling stand gas of about 1700 to 1900 K.",
  begin:() => "Where a run begins: at rest, or at the speed that this fuel and load would hold. Where they hold none, it begins at full speed.",
  ratio:p => p.mode==="run" ? "The pressure ratio at full speed. At lower speeds it is much less." : "",
  compressor:p => p.mode==="run" ? "The compressor at its best, at full speed and full flow. Away from there it does worse." : "",
  turbine:p => p.mode==="run" ? "The turbine at its best, when its blades move at half the speed of the gas that meets them." : "",
};
const readings = {
  blades:() => "The temperature of the turbine blades. They follow the gas with a delay of 4 seconds.",
  feed:() => "How much fuel burns now, after the limiter.",
  made:() => "What the generator has made since the start.",
  efficiency:() => "The part of the heat of the fuel that leaves as electricity right now.",
  margin:() => "How much more air flows than the least that the compressor needs at this speed. Below zero the flow breaks down.",
  flow:() => "The air that the compressor passes. Below zero it comes back out of the front.",
  pressure:() => "The pressure in the burner over the pressure outside.",
  rpm:() => "10 000 rpm is full speed.",
};
function explainTurbine(key, p) {
  const [kind, name] = key.split(":");
  return (kind==="reading" ? readings[name] : helps[key])?.(p) ?? "";
}
const turbineRunning = { plots, pace, prompt, legends, titles, acts, stateOf, statusOf, captionOf, hintOf, balanceOf, math, balanceRows, summary, table };

return {turbineCharts, explainTurbine, turbineRunning};
})();
// js/fluid-data.js
const module94 = (() => {
// Computed by oracle/fluids.py with CoolProp 7.2.0. See THIRD_PARTY_NOTICES.md.
const water = {
  start: 30, step: 5, over: [5.0,10.0,20.0,30.0,40.0,50.0,60.0,80.0,100.0,120.0,140.0,160.0,180.0,200.0],
  // p, hf, sf, vf, [water dT/dp and −dlnv/dp at constant s], hg, vg
  sat: [
    [4.24697084,125.733973,0.43675486,0.00100441321,2.20930673e-05,4.41103332e-07,2555.5452,32.8782849],
    [5.62901611,146.633856,0.505130333,0.00100604529,2.5652788e-05,4.35625069e-07,2564.54844,25.2052649],
    [7.38493807,167.533036,0.572401737,0.0010078866,2.91068883e-05,4.31264952e-07,2573.51032,19.515144],
    [9.59499884,188.434781,0.638614151,0.00100992474,3.24840152e-05,4.27903501e-07,2582.42566,15.2520716],
    [12.3519458,209.341761,0.703808626,0.00101214963,3.58076224e-05,4.25442579e-07,2591.28889,12.0269149],
    [15.7621015,230.256262,0.768023105,0.00101455302,3.90972237e-05,4.23801412e-07,2600.09406,9.5642779],
    [19.9464343,251.180352,0.831293107,0.00101712822,4.23693158e-05,4.22913541e-07,2608.83487,7.66722862],
    [25.0415981,272.116007,0.893652225,0.0010198698,4.56380706e-05,4.2272445e-07,2617.50466,6.19354491],
    [31.20093,293.065193,0.955132498,0.00102277342,4.89158674e-05,4.23189692e-07,2626.0964,5.03954181],
    [38.5953958,314.029934,1.01576468,0.00102583571,5.22137071e-05,4.24273407e-07,2634.60272,4.12894483],
    [47.414474,335.012353,1.07557843,0.00102905409,5.55415408e-05,4.25947133e-07,2643.01588,3.40515794],
    [57.8669717,356.014704,1.13460247,0.00103242671,5.8908534e-05,4.28188856e-07,2651.32779,2.8258389],
    [70.1817658,377.039386,1.19286466,0.00103595239,6.23232815e-05,4.30982243e-07,2659.53001,2.35905838],
    [84.6084663,398.088964,1.25039209,0.00103963054,6.57939861e-05,4.34316035e-07,2667.61375,1.98055641],
    [101.417997,419.166163,1.30721114,0.00104346115,6.93286077e-05,4.38183566e-07,2675.56988,1.67176613],
    [120.903092,440.273882,1.36334751,0.0010474447,7.29349914e-05,4.42582386e-07,2683.38899,1.41837866],
    [143.378713,461.41519,1.41882626,0.00105158221,7.66209785e-05,4.47513975e-07,2691.06134,1.20929279],
    [169.182379,482.593323,1.47367185,0.00105587515,8.03945052e-05,4.52983542e-07,2698.57699,1.03584058],
    [198.67442,503.811692,1.52790816,0.0010603255,8.42636927e-05,4.58999881e-07,2705.92577,0.891212226],
    [232.238152,525.073876,1.58155849,0.0010649357,8.82369301e-05,4.65575307e-07,2713.0973,0.770025989],
    [270.279977,546.383624,1.63464566,0.00106970865,9.23229547e-05,4.72725632e-07,2720.08111,0.66800447],
    [313.22942,567.744862,1.68719196,0.00107464775,9.653093e-05,4.80470213e-07,2726.86656,0.581729329],
    [361.539099,589.16169,1.73921923,0.00107975688,0.000100870524,4.88832041e-07,2733.44297,0.508454323],
    [415.68464,610.638393,1.79074888,0.00108504043,0.000105351989,4.97837891e-07,2739.79955,0.445961934],
    [476.164538,632.179442,1.8418019,0.00109050334,0.000109986248,5.07518528e-07,2745.92545,0.392452796],
    [543.499979,653.789507,1.89239894,0.00109615107,0.000114784981,5.17908966e-07,2751.80973,0.346459941],
    [618.234621,675.473466,1.94256031,0.00110198969,0.000119760726,5.29048793e-07,2757.44135,0.306781949],
    [700.934351,697.236416,1.99230605,0.00110802589,0.00012492698,5.40982572e-07,2762.80914,0.272430547],
    [792.187007,719.083691,2.04165596,0.00111426701,0.000130298323,5.53760304e-07,2767.90176,0.242589348],
    [892.602104,741.020876,2.09062964,0.00112072111,0.000135890546,5.67437993e-07,2772.70764,0.21658119],
    [1002.81054,763.053826,2.13924655,0.00112739704,0.000141720798,5.82078308e-07,2777.21493,0.193842172],
    [1123.46429,785.188695,2.18752606,0.00113430445,0.000147807756,5.97751352e-07,2781.41141,0.173900915],
    [1255.23616,807.431951,2.23548751,0.00114145393,0.000154171818,6.14535584e-07,2785.28444,0.156361926],
    [1398.81948,829.790417,2.28315025,0.00114885706,0.000160835318,6.32518886e-07,2788.8209,0.140892198],
    [1554.9279,852.271294,2.33053375,0.00115652649,0.000167822782,6.51799831e-07,2792.00702,0.127210367],
    [1724.29518,874.882208,2.3776576,0.00116447611,0.000175161221,6.72489177e-07,2794.82839,0.115077912],
    [1907.67499,897.631244,2.42454167,0.00117272114,0.000182880473,6.94711633e-07,2797.26977,0.104291974],
    [2105.84088,920.527007,2.47120615,0.00118127827,0.000191013599,7.18607962e-07,2799.31504,0.0946794884],
    [2319.58617,943.57867,2.51767164,0.00119016589,0.000199597356,7.44337489e-07,2800.94705,0.0860923575],
    [2549.72401,966.796044,2.56395929,0.00119940422,0.000208672748,7.72081104e-07,2802.1475,0.0784034777],
    [2797.0875,990.189655,2.61009089,0.00120901563,0.00021828569,8.02044877e-07,2802.89676,0.0715034511],
    [3062.52994,1013.77083,2.65608905,0.00121902485,0.000228487784,8.34464444e-07,2803.17372,0.0652978585],
    [3346.92514,1037.55182,2.70197733,0.00122945936,0.00023933727,8.69610326e-07,2802.9556,0.0597049882],
    [3651.16797,1061.54588,2.74778044,0.00124034974,0.00025090016,9.07794455e-07,2802.21769,0.05465394],
    [3976.17493,1085.76746,2.79352446,0.00125173017,0.000263251616,9.49378205e-07,2800.93307,0.0500830366],
    [4322.88507,1110.23237,2.83923711,0.00126363901,0.000276477635,9.94782352e-07,2799.07235,0.0459384891],
    [4692.26099,1134.95796,2.88494806,0.00127611947,0.000290677114,1.0444995e-06,2796.60322,0.0421732725],
    [5085.29022,1159.9634,2.9306893,0.00128922042,0.000305964405,1.09910974e-06,2793.49003,0.0387461744],
    [5502.98678,1185.26999,2.97649559,0.00130299752,0.000322472493,1.15930044e-06,2789.69322,0.0356209897],
    [5946.39321,1210.90151,3.02240503,0.00131751441,0.000340356979,1.22589166e-06,2785.16864,0.0327658353],
    [6416.58291,1236.88467,3.06845969,0.00133284434,0.000359801105,1.29986887e-06,2779.86673,0.0301525653],
    [6914.66311,1263.24972,3.11470654,0.00134907222,0.000381022171,1.38242565e-06,2773.73146,0.027756271],
    [7441.77834,1290.03115,3.1611984,0.00136629717,0.000404279772,1.47502008e-06,2766.69905,0.0255548514],
    [7999.11469,1317.26858,3.20799536,0.00138463586,0.00042988653,1.57945007e-06,2758.69636,0.0235286424],
    [8587.90494,1345.00793,3.25516641,0.00140422687,0.000458222237,1.69795557e-06,2749.63876,0.0216600949]
  ],
  // Repeating Δh, Δs, v/vg for superheat values, at twice the saturation step.
  excess: [
    [9.55269573,0.031254699,1.01670544,19.0576611,0.0618525256,1.03337928,38.0045761,0.121411285,1.06666908,56.9181204,0.179052762,1.09990772,75.8241636,0.234967061,1.13311045,94.7365715,0.289293301,1.16628616,113.664948,0.34214702,1.19944097,151.597445,0.443824794,1.26570467,189.664668,0.54067026,1.33192571,227.89586,0.633222485,1.39811833,266.312001,0.721926683,1.46429132,304.928716,0.807157233,1.5304503,343.75796,0.889233235,1.59659898,382.80908,0.968429645,1.66273992],
    [9.61915827,0.0304750484,1.01624196,19.1875529,0.0603164216,1.03244877,38.2497278,0.118411281,1.06479308,57.2651887,0.174649391,1.09707287,76.2631148,0.22922142,1.12930596,95.2599764,0.282266467,1.16150336,114.267298,0.333898835,1.1936728,152.346503,0.433304813,1.25794944,190.551358,0.528088628,1.32216736,228.915392,0.618766872,1.38634546,267.461994,0.705763206,1.45049563,306.208135,0.78943247,1.51462558,345.16651,0.870076554,1.5787405,384.346874,0.947955466,1.64284398],
    [9.69597751,0.0297750827,1.01582543,19.3388248,0.058939099,1.03161191,38.537728,0.115720161,1.06310275,57.6744874,0.170691227,1.09451361,76.7814223,0.22404379,1.12586501,95.8778387,0.27591829,1.1571703,114.977455,0.326429223,1.1884391,153.225739,0.42373602,1.2508944,191.586051,0.516601235,1.31327095,230.097299,0.60552529,1.37559326,268.786083,0.690915059,1.43787695,307.671304,0.773109487,1.50013232,346.766849,0.852396062,1.56236642,386.083222,0.929022036,1.62458416],
    [9.78605542,0.0291563309,1.01545585,19.5163116,0.0577207967,1.03086821,38.8762449,0.113333371,1.06159599,58.1560427,0.16716888,1.09222586,77.391247,0.219420569,1.12278134,96.6042802,0.270231576,1.15327839,115.811344,0.31971792,1.18372874,154.25428,0.415093236,1.24452295,192.790604,0.506179211,1.30521394,231.465787,0.593466047,1.36583278,270.310498,0.677348364,1.42639958,309.346223,0.758152693,1.48692779,348.588527,0.836154814,1.54742668,388.049042,0.911591327,1.60790284],
    [9.89257747,0.0286209648,1.01513377,19.7253854,0.0566632674,1.03021828,39.2738254,0.11124936,1.06027285,58.7209663,0.164077049,1.09020866,78.1059855,0.215343092,1.12005267,97.4547855,0.265194761,1.14982382,116.786374,0.313750893,1.17953623,155.452957,0.407358535,1.23882576,194.188801,0.496801784,1.29798264,233.047198,0.582566282,1.35704558,272.063825,0.665038713,1.41603995,311.263449,0.744536526,1.47498293,350.663851,0.821326382,1.53388652,390.278201,0.895636257,1.59275929],
    [10.0189585,0.028171556,1.01486029,19.971893,0.0557693906,1.02966379,39.7398723,0.109469097,1.05913536,59.38148,0.161414027,1.08846384,78.9403296,0.211807106,1.11768032,98.4462825,0.260801363,1.14680714,117.921521,0.308519744,1.17586114,156.844392,0.400520511,1.23379997,195.806412,0.488455417,1.29157121,234.87006,0.572810957,1.34922237,274.077017,0.65397003,1.40678496,313.456089,0.732244203,1.46428054,353.027845,0.807893512,1.52172431,392.80744,0.881139271,1.57912726],
    [10.1689193,0.0278112312,1.01463706,20.262278,0.055043352,1.0292075,40.284831,0.107996242,1.05818751,60.1511517,0.159181852,1.08699596,79.9105367,0.208812915,1.11566903,99.5974345,0.257050087,1.14423298,119.237639,0.304021777,1.17270776,158.453304,0.39457426,1.2294486,197.671495,0.481133665,1.28598082,236.965346,0.564192609,1.34236203,276.383628,0.644134212,1.3986308,315.959996,0.721267256,1.45481379,355.718424,0.795847566,1.51092996,395.676531,0.86809169,1.56699313],
    [10.3465739,0.0275438302,1.0144663,20.6037165,0.0544908309,1.02885318,40.9203871,0.10683731,1.05743518,61.0451336,0.157386446,1.08581222,81.034696,0.206365481,1.1140268,100.928925,0.253944902,1.14210981,120.75775,0.300260046,1.17008477,160.306812,0.389521338,1.22578014,199.814672,0.474837051,1.28121911,239.366743,0.556711117,1.33647084,279.020055,0.635530804,1.39158202,318.813983,0.711605119,1.44658517,358.776574,0.785188025,1.5015036,398.92842,0.856493151,1.55635443],
    [10.5564088,0.0273737611,1.01435071,21.0040931,0.0541187461,1.02860558,41.6594579,0.106001287,1.05688601,62.0801766,0.156037159,1.08492221,82.3327621,0.204473927,1.11276468,102.463506,0.251494502,1.14044971,122.5071,0.297242766,1.16800497,162.434488,0.385369104,1.2228081,202.269186,0.469572329,1.27729963,242.110677,0.550372902,1.33156185,282.025534,0.628166116,1.38565072,322.059796,0.703264171,1.43960551,362.246298,0.775921464,1.49345452,402.609152,0.846350512,1.54721867],
    [10.8031051,0.0273054767,1.01429335,21.4717368,0.0539344339,1.02847018,42.5158747,0.105498522,1.05654911,63.2743094,0.155145544,1.08433771,83.8262408,0.203150236,1.11189643,104.225686,0.249710955,1.13926802,124.512858,0.294981937,1.16648489,164.868056,0.382129276,1.22055064,205.070583,0.465350981,1.27424133,245.235989,0.545189347,1.32765425,285.4418,0.622051591,1.3808559,325.741748,0.696256042,1.43389323,366.174222,0.768059801,1.48680026,406.767449,0.837676047,1.53960226],
    [11.0912402,0.027342735,1.0142975,22.0149685,0.0539444871,1.02845299,43.5038132,0.105339178,1.05643484,64.6462445,0.154723641,1.08407236,85.5375928,0.202407461,1.1114383,106.241143,0.248607864,1.13858304,126.803522,0.293491454,1.16554453,167.640802,0.379815979,1.21903022,208.256115,0.462187209,1.27206827,248.783323,0.541174756,1.32477301,289.312456,0.617201711,1.37722297,329.906065,0.690595478,1.42947381,370.60893,0.761618117,1.48156605,411.454024,0.830485227,1.53352994],
    [11.4249803,0.0274879411,1.01436653,22.6416237,0.0541536998,1.02856041,44.6371786,0.105531783,1.05655459,66.2147265,0.154782382,1.08414154,87.4895756,0.202258042,1.11140887,108.53606,0.248198632,1.13841599,129.408265,0.292785343,1.16520729,170.786914,0.378443925,1.21827358,211.864081,0.460096081,1.27080952,252.794454,0.538344458,1.32294885,293.682293,0.613632067,1.37478374,334.600198,0.686298376,1.42637974,375.600249,0.75661266,1.47778474,416.720849,0.82479469,1.52903462],
    [11.8078892,0.0277418579,1.01450395,23.3587476,0.0545645642,1.02879923,45.9291996,0.106082483,1.05692093,67.9981031,0.155330719,1.08456253,89.7048126,0.202712886,1.11182931,111.136702,0.248495504,1.13879131,132.356507,0.29287677,1.16550033,174.341063,0.378027388,1.21831219,215.933403,0.459092473,1.27049972,257.311866,0.536713727,1.32221878,298.596857,0.61135827,1.373577,339.87238,0.683380675,1.42465111,381.198799,0.753059717,1.47549737,422.620694,0.820621093,1.52615799],
    [12.2429506,0.0281038456,1.01471352,24.172616,0.0551775831,1.02917693,47.3924473,0.106995354,1.05754802,70.0143518,0.15637592,1.0853551,92.205833,0.203781639,1.11272411,114.069466,0.249509824,1.1397374,135.677979,0.293778291,1.16645545,178.338478,0.378580432,1.21918325,220.503705,0.459191285,1.27118021,262.378828,0.536297985,1.32262735,304.102525,0.610396129,1.37364984,345.77169,0.681858525,1.42433707,387.456057,0.750975769,1.47475471,429.207177,0.817981257,1.52495214],
    [12.732836,0.0285726204,1.01499961,25.0891445,0.0559924073,1.02970218,49.0393742,0.108273836,1.05845247,72.2816805,0.157925089,1.0865426,95.0157106,0.205474237,1.11412226,117.361545,0.251253606,1.1412881,139.403405,0.295503432,1.16811058,182.815645,0.380118491,1.22093144,225.616029,0.460409019,1.27290093,268.040117,0.537114385,1.32422873,310.247226,0.610763242,1.37505987,352.348786,0.681749873,1.42549808,394.425072,0.750379077,1.47561964,436.535486,0.816893745,1.525482],
    [13.2803886,0.0291473887,1.01536763,26.1146503,0.0570095948,1.0303857,50.8833491,0.10992305,1.05965457,74.8196864,0.159987696,1.08815346,98.1592915,0.207803536,1.11605907,121.042203,0.253742216,1.14348458,143.565805,0.298069389,1.17051199,187.811651,0.382661112,1.22361136,231.314191,0.46276654,1.27572309,274.343389,0.539184573,1.32708952,317.081827,0.61248176,1.37787826,359.657279,0.683077238,1.42820919,402.161856,0.751292459,1.47817057,444.663757,0.817381646,1.52782892],
    [13.8892588,0.0298291593,1.01582467,27.2568712,0.0582326957,1.03124123,52.9400786,0.111952649,1.06117989,77.6509665,0.162578738,1.09022319,101.66491,0.210788633,1.11857846,125.144551,0.256997769,1.14637792,148.20232,0.301500497,1.17371696,193.370065,0.386235475,1.22729061,237.646701,0.466292624,1.27972258,281.341107,0.542538266,1.33129253,324.662064,0.615581985,1.38219366,367.755686,0.685871314,1.43256417,410.727333,0.753746901,1.48250579,453.655032,0.819476187,1.53209524],
    [14.5646205,0.0306220596,1.01638012,28.5261395,0.0596703963,1.03228672,55.229287,0.11437984,1.06306121,80.8030503,0.165722177,1.09279685,105.566466,0.214458507,1.12173578,129.707723,0.261052912,1.15003229,153.356441,0.305832081,1.17779732,199.541237,0.390880336,1.23205375,244.669096,0.471027957,1.28499432,289.092912,0.54721727,1.33694136,333.050937,0.620106405,1.38811721,376.709828,0.690175026,1.43868078,420.189746,0.757785629,1.48874898,463.579672,0.823220823,1.53841003],
    [15.3139254,0.0315345699,1.01704655,29.9366418,0.0613385771,1.03354583,57.7765727,0.117232396,1.06534091,84.3105709,0.169454435,1.09593206,109.905779,0.218855789,1.12560139,134.779342,0.265954743,1.15452889,159.080562,0.311114478,1.18284368,206.384947,0.396650174,1.23800716,252.446647,0.477029337,1.29165758,297.668357,0.553279735,1.34416623,342.321457,0.626113978,1.39578866,386.595597,0.696047832,1.44670724,430.627441,0.763468426,1.49705607,474.518149,0.82867556,1.54693624],
    [16.1476989,0.0325806896,1.01784071,31.5077716,0.0632623091,1.03504971,60.6154496,0.120551682,1.06807394,88.2176923,0.173827971,1.09970286,114.735248,0.224040661,1.13026511,140.418323,0.27176891,1.15997096,165.438875,0.317417267,1.18897094,213.973419,0.40361956,1.24528526,261.057437,0.484374129,1.29986283,307.150023,0.560804646,1.35313133,352.559799,0.633684656,1.40538424,397.502124,0.703570273,1.4568306,442.132039,0.7708762,1.50762392,486.564227,0.835921546,1.55787986],
    [17.0804488,0.0337811876,1.01878485,33.2656789,0.0654779997,1.03683938,63.7897177,0.124395959,1.07133174,92.5809416,0.178915238,1.10420465,120.120956,0.230095184,1.13584204,146.698158,0.278584163,1.16649026,172.510774,0.324833966,1.19632532,222.394867,0.411888036,1.25405855,270.595984,0.493165232,1.30980059,317.637192,0.56989685,1.36404436,363.868999,0.642924444,1.41712684,409.5355,0.712849061,1.46928745,454.812184,0.780116095,1.5207017,499.828726,0.845066194,1.5715017],
    [18.131815,0.0351651778,1.01990857,35.2452346,0.0680360943,1.03896899,67.3564394,0.128844473,1.07520752,97.4727454,0.184813525,1.10956099,126.146542,0.237128572,1.14248045,153.710996,0.286517905,1.17425594,180.395076,0.333487763,1.20509399,231.757884,0.421586036,1.26454444,281.17772,0.503537105,1.32171333,329.250378,0.58069314,1.37716942,376.373521,0.653971536,1.43129974,422.823369,0.724023235,1.48437846,468.798149,0.791327672,1.5366061,514.44414,0.856249387,1.58813338],
    [19.3281913,0.0367724112,1.0212515,37.4927303,0.0710048644,1.04151051,71.3899297,0.134003006,1.07982384,102.986114,0.191651415,1.11593314,132.918291,0.245284184,1.15037283,161.572993,0.2957235,1.18348666,189.215541,0.343539019,1.2155183,242.19715,0.432882618,1.2770223,292.944802,0.515663603,1.33591198,342.137201,0.593370163,1.39284471,390.225175,0.667004249,1.44826549,437.520871,0.737272137,1.5024883,484.2478,0.804690907,1.55574226,530.570619,0.869651491,1.60819922],
    [20.7051142,0.0386567428,1.02286739,40.0697846,0.0744760153,1.04456071,75.9873751,0.140011809,1.08534356,109.241154,0.199597906,1.12353371,140.572159,0.254749281,1.15977165,170.431635,0.306400396,1.19446821,199.128382,0.355195616,1.22791271,253.881163,0.445996047,1.29185475,306.073955,0.529768693,1.35279917,356.480295,0.608155193,1.41150768,405.611063,0.682251853,1.46849261,453.818623,0.752826272,1.52411394,501.354602,0.820437072,1.57863351,548.403996,0.885504262,1.63224726],
    [22.3109388,0.0408915795,1.0248303,43.0592261,0.0785732993,1.04825177,81.2771298,0.147057556,1.09198641,116.394531,0.20887589,1.13264719,149.283854,0.26576928,1.17101276,180.476179,0.3188088,1.20757916,210.332925,0.368727883,1.24269259,267.023143,0.46120898,1.30951886,320.787498,0.546141748,1.37290342,372.508407,0.625341507,1.43373162,422.764729,0.700009993,1.49259464,471.9539,0.770982757,1.54990575,520.35883,0.838864224,1.60596448,568.187019,0.904106358,1.66099443],
    [24.2127729,0.0435788045,1.02724477,46.5744198,0.0834663757,1.05276823,87.4314596,0.155391962,1.10005457,124.65373,0.219782749,1.14366125,159.283847,0.278669271,1.18455098,191.953079,0.333291674,1.22332994,223.087285,0.384490849,1.26041615,281.896965,0.478890991,1.3306531,337.369411,0.565160208,1.39693027,390.512543,0.645311112,1.46028075,441.982357,0.72066346,1.52138858,492.226876,0.792128142,1.58072926,541.563838,0.860360047,1.63864602,590.225642,0.925846209,1.69539426],
    [26.506417,0.04686384,1.03026269,50.774476,0.0893935849,1.05837459,94.686633,0.165361357,1.1099738,134.299103,0.23272246,1.15711632,170.880335,0.293887207,1.20101598,205.189418,0.350308448,1.24242388,237.732074,0.402958253,1.28185002,298.861152,0.49953284,1.35613047,356.189467,0.587323971,1.42584198,410.87018,0.668569215,1.49219563,463.647044,0.744720723,1.55598578,515.024941,0.816772983,1.61776105,565.360412,0.88543647,1.67791566,614.913424,0.951236668,1.73674196],
    [29.333579,0.0509617862,1.03411271,55.8897904,0.0967002654,1.06546256,103.375465,0.177454719,1.12236168,145.718924,0.24825682,1.17378703,184.495365,0.312026391,1.22130362,220.629566,0.370488069,1.26585662,254.727333,0.424775857,1.30807557,318.396095,0.523800052,1.38717696,377.740589,0.613309087,1.46098633,434.082723,0.695798,1.53093137,488.266326,0.772867771,1.59793863,540.860286,0.845605738,1.66264347,592.264416,0.914783616,1.72550007,642.769203,0.980969008,1.78684404]
  ],
  // Saturation curve above the control range, T, p, hf, sf, hg, sg.
  top: [
    [578.15,9209.43492,1373.30293,3.30279173,2739.42746,5.66571577],
    [583.15,9865.05121,1402.21713,3.35096559,2727.94588,5.62435795],
    [588.15,10556.1707,1431.82657,3.39980034,2715.05482,5.58160473],
    [593.15,11284.2929,1462.22365,3.4494321,2700.58577,5.53720437],
    [598.15,12051.0149,1493.52262,3.50002902,2684.33131,5.49084853],
    [603.15,12858.0516,1525.86833,3.55180435,2666.03114,5.44215138],
    [608.15,13707.2609,1559.45049,3.60503812,2645.3505,5.39061735],
    [613.15,14600.6774,1594.52899,3.66011567,2621.84558,5.33558918],
    [618.15,15540.5541,1631.48077,3.71759931,2594.90431,5.27615878],
    [623.15,16529.4151,1670.88991,3.77836609,2563.63671,5.21100158],
    [628.15,17570.1228,1713.72317,3.84387513,2526.64856,5.13803319],
    [633.15,18666.0066,1761.66462,3.91667362,2481.49248,5.05357303],
    [638.15,19821.3642,1817.77083,4.00137959,2422.94668,4.94970812],
    [643.096,21029.9637,1889.70303,4.10966654,2335.80208,4.80334066],
    [645.096,21539.9927,1933.74046,4.17622469,2277.52642,4.70914686],
    [646.096,21800.0255,1967.38825,4.22736444,2232.86572,4.63825922],
    [646.796,21984.2622,2006.11239,4.28652973,2180.26609,4.55578572],
    [647.046,22050.6566,2039.81647,4.33834499,2135.03001,4.48549609],
    [647.091,22062.6638,2066.35928,4.37931071,2103.30973,4.43641312],
    [647.0959,22063.9733,2081.44584,4.4026189,2087.09093,4.41134263],
    [647.096,22064.0,2084.25626,4.40696189,2084.25626,4.40696189]
  ],
};
const r134a = {
  start: -30, step: 2.5, over: [2.0,5.0,10.0,15.0,20.0,25.0,30.0,35.0,40.0,45.0,50.0,55.0],
  // p, hf, sf, vf, [water dT/dp and −dlnv/dp at constant s], hg, vg
  sat: [
    [84.3777428,160.791978,0.848625459,0.000720252622,380.318568,0.225944517],
    [94.8832413,163.983789,0.861654272,0.000724138169,381.886732,0.202323093],
    [106.399871,167.188137,0.874598791,0.000728094736,383.449203,0.181622525],
    [118.994236,170.405342,0.887461771,0.000732125331,385.005281,0.163429226],
    [132.734979,173.635744,0.900245927,0.000736233145,386.554262,0.147394898],
    [147.692736,176.879692,0.912953946,0.000740421574,388.095436,0.133225244],
    [163.940084,180.137556,0.925588488,0.000744694228,389.628088,0.120670792],
    [181.5515,183.409721,0.938152194,0.000749054956,391.151493,0.109519407],
    [200.603307,186.696591,0.950647691,0.000753507863,392.664914,0.0995901515],
    [221.173635,189.998593,0.9630776,0.000758057335,394.1676,0.0907282462],
    [243.34237,193.316174,0.975444541,0.000762708063,395.658782,0.0828009074],
    [267.191122,196.649806,0.987751141,0.000767465073,397.137672,0.0756939057],
    [292.803182,199.999989,1.00000004,0.000772333756,398.603454,0.0693087081],
    [320.263491,203.367248,1.01219389,0.000777319908,400.055285,0.0635600994],
    [349.658608,206.752142,1.02433538,0.000782429763,401.49229,0.0583741941],
    [381.076689,210.155262,1.03642724,0.000787670047,402.913554,0.0536867719],
    [414.607467,213.577237,1.04847223,0.000793048022,404.318118,0.0494418794],
    [450.34224,217.018735,1.06047317,0.000798571547,405.704974,0.0455906516],
    [488.373864,220.480468,1.07243295,0.000804249145,407.073058,0.0420903168],
    [528.796758,223.963195,1.08435454,0.000810090073,408.42124,0.0389033541],
    [571.706909,227.467731,1.09624098,0.000816104415,409.748321,0.0359967771],
    [617.2019,230.994946,1.10809543,0.000822303174,411.053017,0.033341525],
    [665.380933,234.545777,1.11992118,0.000828698388,412.333953,0.0309119427],
    [716.344873,238.12123,1.13172163,0.000835303261,413.589651,0.0286853359],
    [770.196303,241.722392,1.14350036,0.000842132315,414.818512,0.0266415895],
    [827.039593,245.350441,1.15526114,0.000849201569,416.018804,0.0247628401],
    [886.980984,249.006652,1.16700794,0.000856528747,417.188643,0.0230331937],
    [950.128689,252.692414,1.17874496,0.000864133526,418.32597,0.0214384813],
    [1016.59302,256.409245,1.19047671,0.000872037829,419.428524,0.0199660484],
    [1086.48654,260.158806,1.20220802,0.000880266176,420.493818,0.0186045717],
    [1159.92424,263.942927,1.21394409,0.000888846109,421.519096,0.0173438998],
    [1237.02372,267.763629,1.22569056,0.000897808709,422.501296,0.0161749144],
    [1317.90549,271.623158,1.23745362,0.000907189229,423.436994,0.0150894089],
    [1402.69321,275.52402,1.24924006,0.000917027885,424.32234,0.0140799819],
    [1491.51409,279.469032,1.26105742,0.000927370838,425.152985,0.0131399433]
  ],
  // Repeating Δh, Δs, v/vg for superheat values, at twice the saturation step.
  excess: [
    [1.56216204,0.00639840298,1.00958287,3.90824526,0.0159102932,1.0238611,7.83124509,0.0315619913,1.04744007,11.776577,0.0469948748,1.07079313,15.7492633,0.0622366212,1.09395973,19.752736,0.0773073553,1.11696878,23.7894068,0.0922223121,1.13984225,27.8610114,0.106993444,1.16259744,31.9688244,0.121630419,1.1852483,36.1137964,0.136141264,1.20780636,40.2966452,0.150532791,1.23028131,44.5179159,0.164810879,1.25268142],
    [1.59576282,0.00640486203,1.00963176,3.99056642,0.015921371,1.02396922,7.99105786,0.0315700885,1.04761496,12.0101525,0.0469899346,1.07100176,16.0535967,0.0622111728,1.09417483,20.1253194,0.0772556679,1.11716721,24.2280871,0.0921398747,1.140004,28.3638999,0.106876635,1.16270489,32.5342369,0.121476293,1.18528579,36.7402129,0.135947403,1.20775982,40.9826807,0.150297198,1.23013804,45.2622995,0.164531908,1.25242986],
    [1.63097383,0.00641740288,1.00971172,4.07672575,0.0159470323,1.02415323,8.15800932,0.0316055487,1.04793649,12.253757,0.0470237306,1.07142371,16.3705276,0.0622347094,1.09466659,20.5128089,0.0772622938,1.11770289,24.6837677,0.0921243093,1.14056119,28.8857021,0.106834602,1.16326396,33.1203219,0.121404278,1.18582928,37.3889257,0.135842488,1.2082721,41.6925175,0.150156947,1.23060497,46.0318841,0.164354277,1.25283864],
    [1.66793303,0.00643620587,1.00982445,4.16705409,0.015987707,1.02441724,8.33271858,0.0316691655,1.04841229,12.5082625,0.0470973601,1.07206966,16.7011503,0.0623085781,1.09544839,20.916496,0.0773287841,1.11859151,25.1579158,0.0921773328,1.14153165,29.4280432,0.106869196,1.16429433,33.7288468,0.121416335,1.18690015,38.0618318,0.135828573,1.20936608,42.4281716,0.150114165,1.2317064,46.8287947,0.164280176,1.25393331],
    [1.7067946,0.00646149917,1.0099721,4.261919,0.0160439314,1.02476634,8.51586833,0.0317619112,1.04905181,12.7746246,0.0472121504,1.07295281,17.0466592,0.0624343954,1.09653668,21.3377849,0.0774569896,1.11985248,25.6521216,0.0923009855,1.14293733,29.992679,0.10698261,1.1658203,34.3617164,0.121514781,1.18852477,38.7609708,0.135908075,1.21107006,43.1918049,0.150171351,1.23347235,47.6553056,0.164312172,1.25574549],
    [1.74773794,0.00649358757,1.01015735,4.36174492,0.0161164121,1.02520688,8.70823886,0.0318850447,1.04986677,13.0539272,0.0473697993,1.07408953,17.4084002,0.06261421,1.09795191,21.7782499,0.0776492407,1.12150978,26.1681599,0.0924978242,1.14480543,30.581562,0.107177582,1.1678719,35.0210416,0.121702502,1.1907358,39.4885956,0.136083997,1.21341903,43.9857988,0.150331605,1.23593998,48.5139151,0.164453442,1.25831434],
    [1.79097851,0.00653288527,1.01038359,4.46703751,0.0162060993,1.02574686,8.91074963,0.0320402356,1.05087184,13.3474363,0.0475725344,1.07550021,17.7879338,0.0628506887,1.09971943,22.2397053,0.0779085528,1.12359318,26.7080658,0.0927711421,1.14716961,31.1969206,0.107457629,1.17048634,35.709222,0.121983191,1.1935736,40.2472584,0.136360178,1.21645628,44.8128424,0.15059888,1.23915524,49.407436,0.164708034,1.26168827],
    [1.83678116,0.0065799537,1.01065505,4.5784135,0.0163142716,1.0263963,9.12450949,0.0322297057,1.05208539,13.6566645,0.0478232952,1.07721029,18.187111,0.0631473275,1.10187082,22.7242893,0.0782388589,1.12613963,27.2742244,0.0931252185,1.15007162,31.8413548,0.107827306,1.17370965,36.4290454,0.122361624,1.19708813,41.0399131,0.13674157,1.22023534,45.6760376,0.150978272,1.24317495,50.3391029,0.165081158,1.26592714],
    [1.88547669,0.00663554684,1.01097714,4.6966374,0.0164426355,1.02716783,9.35087858,0.0324563964,1.05353042,13.9834512,0.0481259465,1.07925152,18.6081654,0.063508698,1.10444537,23.2345661,0.0786452802,1.12919504,27.8694807,0.0935656069,1.15356325,32.5179507,0.108292509,1.17759891,37.1838077,0.122843973,1.20134122,41.870039,0.137234563,1.22482239,46.5790256,0.151476348,1.24806931,51.312701,0.165579525,1.27110487],
    [1.93748292,0.00670066757,1.01135667,4.82266817,0.0165934494,1.02807744,9.59154576,0.0327241716,1.05523585,14.3300608,0.0484855355,1.08166368,19.0538277,0.0639407424,1.10749215,23.7736512,0.0791344488,1.13281658,28.4972732,0.0940994783,1.15770882,33.2304214,0.108860834,1.18222484,37.9774577,0.12343817,1.20640945,42.7417898,0.137847361,1.23029933,47.5261394,0.15210153,1.25392512,52.3327215,0.166211732,1.27731281],
    [1.99333245,0.00677664079,1.01180235,4.95771977,0.016769682,1.02914539,9.84862816,0.0330380754,1.05723821,14.6993091,0.0489086142,1.08449675,19.5274695,0.0644511398,1.11107258,24.3453688,0.0797149039,1.13707559,29.161801,0.0947360391,1.16258846,33.983281,0.109542011,1.18767544,38.8147777,0.124154361,1.21238787,43.6601782,0.138590443,1.23676771,48.5225919,0.152864561,1.2608499,53.4045528,0.166988736,1.28466403],
    [2.05371011,0.00686521176,1.01232536,5.10334224,0.0169752229,1.03039758,10.1248023,0.0334046678,1.05958383,15.0947265,0.0494036544,1.08781382,20.0332897,0.0650497735,1.11526392,24.9544538,0.0803975956,1.14206157,29.8682372,0.0954870601,1.16830239,34.7820668,0.110348452,1.19406051,39.7016114,0.125005462,1.21939498,44.6313092,0.139477124,1.24435392,49.5747129,0.153779081,1.26897733,54.5347196,0.167924439,1.29329896],
    [2.11950512,0.006968683,1.01294019,5.26153307,0.0172151719,1.03186741,10.4234815,0.0338324789,1.06233202,15.5207776,0.0499816015,1.09169519,20.5765609,0.0657493482,1.12016402,25.6068168,0.0811965437,1.14788743,30.623007,0.0963675635,1.17497674,35.6336266,0.111295956,1.20151792,40.6451589,0.126007882,1.22757921,45.6626799,0.140524297,1.25321607,50.6902528,0.154862366,1.27847441,55.7311911,0.169036424,1.30339288],
    [2.19188561,0.00709011036,1.01366584,5.43489422,0.0174962475,1.03359839,10.7490615,0.0343326382,1.06555938,15.9831599,0.050656632,1.09624391,21.1639623,0.0665662255,1.12589784,26.3098998,0.0821297223,1.15469683,31.4341595,0.0973967405,1.18277145,36.5465013,0.112404647,1.21022206,41.6543664,0.127182473,1.237128,46.7635753,0.141753387,1.26355345,51.8787832,0.156136299,1.28955138,57.0037833,0.170346944,1.31516619],
    [2.27240792,0.00723359131,1.01452762,5.62685951,0.0178273796,1.03564799,11.1072693,0.0349197697,1.06936612,16.4892229,0.0514472146,1.10159377,21.8040421,0.0675215827,1.13262673,27.0731657,0.0832202783,1.16267442,32.3118739,0.0985992064,1.19189139,37.5314439,0.113700258,1.22039571,42.7404542,0.128555831,1.24828021,47.9456021,0.143191667,1.27561961,53.1522345,0.157628687,1.30247529,58.3647012,0.171884229,1.32889848],
    [2.36318314,0.00740470437,1.01555986,5.84203268,0.0182205921,1.03809345,11.5056704,0.0356132966,1.07388525,17.0485684,0.0523776363,1.10792091,22.5078708,0.0686430599,1.14056175,27.9087849,0.0844982493,1.17206059,33.2691685,0.100006761,1.20260228,38.6021416,0.115215915,1.23232694,43.9176478,0.130162096,1.26134398,49.2234263,0.144874063,1.28974096,54.5256382,0.159375076,1.31758938,59.8292836,0.173684321,1.34494868],
    [2.46713506,0.00761119176,1.01681009,6.08670452,0.0186923555,1.04104057,11.9544277,0.0364393946,1.07929661,17.6739323,0.0534802477,1.1154611,23.2899924,0.0699671598,1.14998342,28.8326258,0.0860030469,1.18317315,34.3229143,0.101660921,1.21525398,39.7762447,0.116994693,1.24639382,45.2042168,0.132045526,1.2767227,50.6158182,0.146845744,1.30634394,56.0181763,0.161421347,1.33534139,61.4170553,0.175793661,1.36378432],
    [2.58841985,0.00786406998,1.018346,6.36967219,0.01926573,1.04463791,12.4674674,0.037434,1.08584855,18.3825177,0.0547988644,1.12453642,24.169843,0.0715428402,1.1612719,29.8657213,0.0877871485,1.19644028,35.4953293,0.103616662,1.23031576,41.076877,0.119093396,1.26310173,46.6239942,0.134264287,1.29495413,52.147178,0.149165918,1.32599584,57.6547104,0.16382751,1.35632583,63.153259,0.178272891,1.38602536]
  ],
  // Saturation curve above the control range, T, p, hf, sf, hg, sg.
  top: [
    [333.15,1681.78422,287.504695,1.28481972,426.629637,1.70242423],
    [338.15,1889.82176,295.76161,1.30882269,427.817648,1.69934771],
    [343.15,2116.8257,304.282397,1.33317627,428.649782,1.6956049],
    [348.15,2364.11999,313.127777,1.35803615,429.030159,1.69094547],
    [353.15,2633.20333,322.390247,1.38363917,428.813554,1.68499357],
    [358.15,2925.83262,332.224427,1.41038241,427.760116,1.67713011],
    [363.15,3244.18261,342.928179,1.43903548,425.415583,1.66617965],
    [368.15,3591.232,355.24633,1.47154013,420.669486,1.64924802],
    [370.211967,3743.76891,361.312751,1.48742381,417.261942,1.63855126],
    [372.211967,3897.77446,368.607381,1.50649,411.937408,1.62290224],
    [373.211967,3977.36905,373.675087,1.51976638,407.311505,1.60989323],
    [373.911967,4034.37618,379.58151,1.53533212,400.975324,1.5925483],
    [374.161967,4055.0949,384.822939,1.54924889,394.879795,1.57612724],
    [374.206967,4058.85736,387.993424,1.55770329,391.334163,1.56663081],
    [374.211867,4059.26799,389.399032,1.56145739,389.87456,1.56272813],
    [374.211967,4059.27637,389.636225,1.56209119,389.636225,1.56209119]
  ],
};

return {water, r134a};
})();
// js/fluids.js
const module95 = (() => {
const { water, r134a } = module94;

// Fixed-mass basis of 1 kg through steady-flow components. T in kelvin,
// P in kPa, v in m³/kg, h, Q, W in kJ/kg and s in kJ/(kg K).
// Q is heat into the stream and W is shaft work out, both cumulative.
// Pressure losses and changes in kinetic and gravitational energy are omitted.
const mix = (a, b, fraction) => a + (b - a) * fraction;
function check(label, value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max) throw new RangeError(label + " out of range");
}

// Four-point Lagrange interpolation on regular saturation temperature grids.
function row(rows, index) {
  if (Number.isInteger(index)) return rows[index];
  const i = Math.max(0, Math.min(rows.length - 4, Math.floor(index) - 1));
  const x = index - i;
  const a = -(x - 1) * (x - 2) * (x - 3) / 6, b = x * (x - 2) * (x - 3) / 2;
  const c = -x * (x - 1) * (x - 3) / 2, d = x * (x - 1) * (x - 2) / 6;
  return rows[i].map((v, j) => a * v + b * rows[i + 1][j] + c * rows[i + 2][j] + d * rows[i + 3][j]);
}

function saturation(data, celsius) {
  const index = (celsius - data.start) / data.step;
  const line = row(data.sat, index);
  const [P, hf, sf, vf, slope, compressibility] = line;
  const T = celsius + 273.15, hg = line.at(-2), vg = line.at(-1);
  // The two phases have equal Gibbs free energy, hence hfg = T sfg.
  const sg = sf + (hg - hf) / T;
  return { data, index, T, P, hf, sf, vf, slope, compressibility, hg, sg, vg };
}

function dome(data) {
  const points = data.sat.map((_, i) => {
    const { T, P, hf, sf, hg, sg, vf, vg } = saturation(data, data.start + i * data.step);
    return [T, P, hf, sf, hg, sg, vf, vg];
  }).concat(data.top);
  // The table has no volume for its last points near the critical one.
  return points.map(([T, P, h, s, , , v]) => ({ T, P, h, s, v }))
    .concat(points.slice(0, -1).reverse().map(([T, P, , , h, s, , v]) => ({ T, P, h, s, v })));
}
const steamDome = dome(water), refrigerantDome = dome(r134a);

function wet(sat, quality) {
  const { T, P, hf, sf, vf, hg, sg, vg, data } = sat;
  const phase = quality === 0 ? "Liquid" : quality === 1 ? (data === water ? "Steam" : "Vapour")
    : data === water ? "Wet steam" : "Mixture";
  return { T, P, quality, phase, h: mix(hf, hg, quality), s: mix(sf, sg, quality), v: mix(vf, vg, quality) };
}

// A superheated state may be specified by temperature (boiler), entropy
// (ideal compressor/turbine) or enthalpy (actual outlet). Each column is
// monotone. Invert the same cubic in temperature for h and s, so adjacent
// legs join continuously. The saturated endpoint is at zero excess.
function vapour(sat, column, target) {
  const { data, P, T, hg, sg, vg, index } = sat;
  const values = row(data.excess, index / 2);
  const grid = [0, ...data.over];
  const read = (i, col) => col === 0 ? grid[i] : i === 0 ? (col === 3 ? 1 : 0) : values[3 * (i - 1) + col - 1];
  let hi = 1;
  while (hi < grid.length - 1 && read(hi, column) < target) hi++;
  const lo = Math.max(0, Math.min(grid.length - 4, hi - 2));
  // Newton divided differences in superheat above saturation.
  const [x0, x1, x2, x3] = grid.slice(lo, lo + 4);
  function cubic(col) {
    const a = read(lo, col), b = read(lo + 1, col), c = read(lo + 2, col), d = read(lo + 3, col);
    const ab = (b - a) / (x1 - x0), bc = (c - b) / (x2 - x1), cd = (d - c) / (x3 - x2);
    const abc = (bc - ab) / (x2 - x0), bcd = (cd - bc) / (x3 - x1), abcd = (bcd - abc) / (x3 - x0);
    return x => a + (x - x0) * (ab + (x - x1) * (abc + (x - x2) * abcd));
  }
  const h = cubic(1), s = cubic(2), v = cubic(3);
  let delta = target;
  if (column) {
    let lower = grid[hi - 1], upper = grid[hi];
    const value = column === 1 ? h : s;
    for (let i = 0; i < 40; i++) {
      delta = (lower + upper) / 2;
      if (value(delta) > target) upper = delta;
      else lower = delta;
    }
  }
  return { T: T + delta, P, h: hg + h(delta), s: sg + s(delta), v: vg * v(delta),
    quality: null, phase: data === water ? "Steam" : "Vapour" };
}

const atH = (sat, h) => h > sat.hg ? vapour(sat, 1, h - sat.hg) : wet(sat, (h - sat.hf) / (sat.hg - sat.hf));
const atS = (sat, s) => s > sat.sg ? vapour(sat, 2, s - sat.sg) : wet(sat, (s - sat.sf) / (sat.sg - sat.sf));

// At fixed entropy, dh = v dp. Retain the first pressure correction in
// v and T for liquid water using the derivatives at saturation.
function compressed(sat, P) {
  const dp = P - sat.P, correction = sat.compressibility * dp;
  return { P, T: sat.T + dp * sat.slope, s: sat.sf, v: sat.vf * (1 - correction),
    h: sat.hf + sat.vf * dp * (1 - correction / 2), quality: null, phase: "Liquid" };
}

function cycle(kinds, corners, legs, details) {
  const states = [{ ...corners[0], Q: 0, W: 0 }];
  function track(i, state) {
    const from = states[i], dh = state.h - from.h;
    // Adiabatic machines transfer shaft work. Heat exchangers do no
    // shaft work. The throttle is both adiabatic and isenthalpic.
    if (kinds[i] === "valve") return { ...state, Q: from.Q, W: from.W };
    if (["pump", "turbine", "compressor"].includes(kinds[i])) return { ...state, Q: from.Q, W: from.W - dh };
    return { ...state, Q: from.Q + dh, W: from.W };
  }
  for (let i = 0; i < 4; i++) states.push(track(i, corners[(i + 1) % 4]));
  function at(t) {
    check("Position", t, 0, 4);
    const i = Math.floor(t);
    return Number.isInteger(t) ? states[i] : track(i, legs[i](t - i));
  }
  const { Q, W } = states[4];
  return { states, kinds, at, Q, W, ...details };
}

function rankine({ boiler = 250, condenser = 40, superheat = 100, turbine = 85 } = {}) {
  check("Boiler", boiler, 160, 300);
  check("Condenser", condenser, 30, 60);
  check("Superheat", superheat, 0, 200);
  check("Turbine efficiency", turbine, 70, 100);
  const low = saturation(water, condenser), high = saturation(water, boiler);
  const a = wet(low, 0), b = compressed(low, high.P);
  const c = superheat ? vapour(high, 0, superheat) : wet(high, 1);
  function expansion(sat) {
    const ideal = atS(sat, c.s);
    if (turbine === 100) return ideal;
    return atH(sat, c.h - turbine / 100 * (c.h - ideal.h));
  }
  const d = expansion(low);
  const heat = c.h - b.h, rejected = d.h - a.h;
  const legs = [
    x => compressed(low, mix(low.P, high.P, x)),
    x => {
      const h = mix(b.h, c.h, x);
      if (h >= high.hf) return atH(high, h);
      // Parameterise the subcooled section by the saturated liquid with
      // the same entropy. The endpoint reaches the bubble line exactly.
      const temp = mix(condenser, boiler, (h - b.h) / (high.hf - b.h));
      return compressed(saturation(water, temp), high.P);
    },
    x => expansion(saturation(water, mix(boiler, condenser, x))),
    x => atH(low, mix(d.h, a.h, x)),
  ];
  return cycle(["pump", "boiler", "turbine", "condenser"], [a, b, c, d], legs,
    { cycle: "rankine", dome: steamDome, heat, rejected, efficiency: 1 - rejected / heat });
}

function refrigeration({ evaporator = -10, condenser = 40, compressor = 80 } = {}) {
  check("Evaporator", evaporator, -30, 10);
  check("Condenser", condenser, 25, 55);
  check("Compressor efficiency", compressor, 60, 100);
  const low = saturation(r134a, evaporator), high = saturation(r134a, condenser);
  const a = wet(low, 1);
  function compression(sat) {
    const ideal = atS(sat, a.s);
    if (compressor === 100) return ideal;
    return atH(sat, a.h + (ideal.h - a.h) / (compressor / 100));
  }
  const b = compression(high), c = wet(high, 0), d = atH(low, c.h);
  const heat = a.h - d.h, rejected = b.h - c.h;
  const legs = [
    x => compression(saturation(r134a, mix(evaporator, condenser, x))),
    x => atH(high, mix(b.h, c.h, x)),
    x => atH(saturation(r134a, mix(condenser, evaporator, x)), c.h),
    x => atH(low, mix(d.h, a.h, x)),
  ];
  return cycle(["compressor", "condenser", "valve", "evaporator"], [a, b, c, d], legs,
    { cycle: "refrigeration", dome: refrigerantDome, heat, rejected, cop: heat / (b.h - a.h) });
}

return {rankine, refrigeration};
})();
// js/race.js
const module96 = (() => {
const { rankine } = module95;

// Five engines that get the same heat between the same hot and cold temperatures. Each one
// uses its ideal cycle on 1 kg, and then as much air or steam as the heat needs. Air has
// constant heat capacities. T in kelvin, q and w in kJ/kg, heat, work and waste in J, and
// the mass of air or steam in grams.
const R = .287, cv = 2.5*R, cp = 3.5*R;
const k = .4, kp = .4/1.4, swept = 3; // γ − 1, (γ − 1)/γ, and the Stirling engine's volume ratio
// What the steam tables reach: 200 K over the boiling point.
const steamSpan = 200;
const engineNames = { stirling:"Stirling", otto:"Otto", diesel:"Diesel", brayton:"Brayton", rankine:"Rankine" };
const raceDefaults = { hot:1400, cold:310, quality:100, regenerator:80, compression:10, squeeze:18, pressure:10, boiler:250 };

// Each machine loses a share of its work: compression takes 1/e of the ideal work and
// expansion gives e of it. What is lost stays in the gas as heat.
const cycles = {
  // Heat in and out at the two temperatures. The regenerator returns a share of the heat
  // that the air gives up between them.
  stirling({ hot, cold, regenerator }, e) {
    const out = e*R*hot*Math.log(swept), back = R*cold*Math.log(swept)/e;
    return { q:out+(1-regenerator/100)*cv*(hot-cold), w:out-back, top:hot };
  },
  otto({ hot, cold, compression }, e) {
    const pressed = cold*(1+(compression**k-1)/e), end = hot*(1-e*(1-compression**-k));
    return { q:cv*(hot-pressed), w:cv*(hot-pressed)-cv*(end-cold), top:hot, pressed };
  },
  diesel({ hot, cold, squeeze }, e) {
    const pressed = cold*(1+(squeeze**k-1)/e), cutoff = hot/pressed, end = hot*(1-e*(1-(cutoff/squeeze)**k));
    return { q:cp*(hot-pressed), w:cp*(hot-pressed)-cv*(end-cold), top:hot, pressed, cutoff };
  },
  brayton({ hot, cold, pressure }, e) {
    const pressed = cold*(1+(pressure**kp-1)/e), end = hot*(1-e*(1-pressure**-kp));
    return { q:cp*(hot-pressed), w:cp*(hot-pressed)-cp*(end-cold), top:hot, pressed };
  },
  rankine({ hot, cold, boiler }, e) {
    const boil = Math.min(boiler,hot-273.15), superheat = Math.min(steamSpan,Math.max(0,hot-273.15-boil));
    const { heat, W } = rankine({ boiler:boil, condenser:cold-273.15, superheat, turbine:100*e });
    return { q:heat, w:W, top:boil+superheat+273.15 };
  },
};

/** One engine: { id, efficiency, work, waste, lost, mass, top, runs }. */
function entrant(id, settings = {}, heat = 1000) {
  const at = { ...raceDefaults, ...settings }, it = cycles[id](at,at.quality/100), limit = 1-at.cold/at.hot;
  // Compressing alone can make the air as hot as the flame. Then no heat goes in. With
  // losses the machine can also use up all the work it makes.
  const runs = it.q>1e-9 && it.w>1e-9, efficiency = runs ? it.w/it.q : 0, work = heat*efficiency;
  return { ...it, id, runs, efficiency, work, waste:heat-work, lost:heat*limit-work, mass:runs ? heat/it.q : Infinity };
}

/** The race in four legs: heat goes in, the weights rise, the waste leaves, and what is left to gain. */
function race(settings = {}) {
  const at = { ...raceDefaults, ...settings }, { hot, cold } = at, heat = 1000;
  if (!(cold>0 && hot>cold)) throw new RangeError("Hot must be above cold");
  const entrants = Object.keys(engineNames).map(id => entrant(id,at,heat)), limit = 1-cold/hot, most = heat*limit;
  const clamp = x => Math.min(1,Math.max(0,x));
  const state = t => {
    // Every weight rises at the same rate, so the best engine is the last to stop.
    const given = clamp(t), risen = clamp(t-1)*most, leaving = clamp(t-2)*heat, gap = clamp(t-3);
    return { t, T:hot, Q:heat*given, given, risen, leaving, gap, phase:["Heat goes in","Weights rise","Waste leaves","What was lost"][Math.min(3,Math.floor(t))],
      heights:entrants.map(({ work }) => Math.min(work,risen)), gone:entrants.map(({ waste }) => Math.min(waste,leaving)) };
  };
  return { cycle:"race", kinds:["heat in","lift","waste","lost"], states:[0,1,2,3,4].map(state), at:state, entrants, limit, most, heat, hot, cold, settings:at,
    best:entrants.reduce((a,b) => b.work>a.work ? b : a) };
}

return {R, steamSpan, engineNames, raceDefaults, entrant, race};
})();
// labs/race-plot.js
const module97 = (() => {
// The plots of the engine race: where each joule goes, what a hotter flame gives, and how
// much air or steam each engine needs for its work.
const { entrant, engineNames } = module96;
const { noteTable } = module9;

const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cool = "var(--blue)", grid = "var(--line)";
const round = x => Number(x.toFixed(2)), pct = x => (100*x).toFixed(1)+"%";
const text = (x,y,value,fill = soft,size = 15,anchor = "middle",more = "") => `<text x="${round(x)}" y="${round(y)}" fill="${fill}" font-size="${size}" text-anchor="${anchor}" ${more}>${value}</text>`;
const line = (points,colour,width = 2,more = "") => points.length>1 ? `<path d="M${points.map(p => p.map(round).join(" ")).join("L")}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" ${more}/>` : "";
const dashes = 'stroke-dasharray="6 5"';
const dot = (x,y,on) => `<circle cx="${round(x)}" cy="${round(y)}" r="${on ? 6 : 4}" fill="${on ? warm : "var(--paper)"}" stroke="${on ? "var(--paper)" : ink}" stroke-width="2"/>`;

function split({ path, kept }) {
  const x = v => 98+390*v/path.heat, limit = path.most;
  noteTable(() => ({ columns:["engine","Work (J)","Lost to entropy (J)","Waste that even Carnot has (J)"], rows:path.entrants.map(it => [engineNames[it.id],it.work,it.lost,path.heat-limit]) }));
  const rows = path.entrants.map((it,i) => {
    const y = 52+44*i, on = it.id===path.settings.pick, then = kept?.entrants[i];
    const part = (a,b,fill,more = "") => b-a>.5 ? `<rect x="${round(x(a))}" y="${y}" width="${round(x(b)-x(a))}" height="26" fill="${fill}" ${more}/>` : "";
    return `<g data-entrant="${it.id}" style="cursor:pointer">${text(90,y+19,engineNames[it.id],on ? ink : soft,16,"end",on ? 'font-weight="650"' : "")}
      ${part(0,it.work,warm)}${part(it.work,limit,"var(--well)",`stroke="${soft}" stroke-width="1"`)}${part(limit,path.heat,cool,'fill-opacity=".75"')}
      ${it.work>90 ? text(x(it.work)-6,y+19,it.work.toFixed(0),"var(--paper)",15,"end",'font-weight="600"') : text(x(it.work)+6,y+19,it.runs ? it.work.toFixed(0) : "Stalled",ink,15,"start")}
      ${then ? line([[x(then.work),y-5],[x(then.work),y+31]],ink,2,'class="kept-curve" stroke-dasharray="4 3"') : ""}</g>`;
  }).join("");
  return `${rows}${line([[x(limit),40],[x(limit),266]],ink,2,dashes)}${text(x(limit),30,`Carnot limit ${limit.toFixed(0)} J`,ink,16)}
    ${[0,250,500,750,1000].map(v => text(x(v),286,v)).join("")}${text(x(500),307,"Where 1000 J of heat goes (J)",ink,16)}`;
}

function axes([x0,x1],xs,[y0,y1],ys,xName,yName,xText = v => v) {
  const x = v => 62+420*(v-x0)/(x1-x0), y = v => 258-212*(v-y0)/(y1-y0);
  return { x, y, svg:xs.map(v => line([[x(v),46],[x(v),258]],grid,1)+text(x(v),277,xText(v))).join("")+ys.map(v => line([[62,y(v)],[482,y(v)]],grid,1)+text(54,y(v)+5,v,soft,15,"end")).join("")
    +text(272,303,xName,ink,16)+`<g transform="translate(17 152) rotate(-90)">${text(0,0,yName,ink,16)}</g>` };
}
// Names at the end of their curves, kept apart.
function ends(list, x) {
  const sorted = [...list].sort((a,b) => a.y-b.y);
  let edge = -1e9; for (const it of sorted) { it.at = Math.max(it.y,edge+15); edge = it.at; }
  edge = 252; for (const it of [...sorted].reverse()) { it.at = Math.min(it.at,edge); edge = it.at-15; }
  return sorted.map(it => text(x,it.at+4,it.name,it.on ? warm : soft,14,"end",`font-weight="${it.on ? 650 : 400}" stroke="var(--paper)" stroke-width="4" paint-order="stroke"`)).join("");
}

function sweep({ path, kept }) {
  const at = path.settings, { x, y, svg } = axes([600,1800],[600,900,1200,1500,1800],[0,90],[0,15,30,45,60,75,90],"Hot side (K)","Efficiency (%)");
  const temperatures = Array.from({ length:121 },(_,i) => 600+10*i), curve = (id,settings) => temperatures.map(hot => [hot,entrant(id,{ ...settings, hot })]).filter(([,it]) => it.runs).map(([hot,it]) => [x(hot),y(100*it.efficiency)]);
  noteTable(() => ({ columns:["Hot side (K)","Carnot (%)",...Object.values(engineNames).map(name => name+" (%)")], rows:temperatures.map(hot => [hot,100*(1-at.cold/hot),...Object.keys(engineNames).map(id => 100*entrant(id,{ ...at, hot }).efficiency)]) }));
  const curves = path.entrants.map(it => ({ it, on:it.id===at.pick, points:curve(it.id,at) })).sort((a,b) => a.on-b.on);
  return `${svg}${line(temperatures.map(hot => [x(hot),y(100*(1-at.cold/hot))]),ink,2,dashes)}${text(x(640),y(100*(1-at.cold/760))-10,"Carnot limit",ink,15,"start")}
    ${kept ? `<g class="kept-curve">${line(curve(kept.settings.pick,kept.settings),ink,1.8,'stroke-dasharray="3 4"')}</g>` : ""}
    ${curves.map(({ on, points }) => line(points,on ? warm : soft,on ? 3.2 : 1.8)).join("")}${line([[x(path.hot),46],[x(path.hot),258]],ink,1.2,'stroke-dasharray="2 4"')}
    ${path.entrants.filter(it => it.runs).map(it => dot(x(path.hot),y(100*it.efficiency),it.id===at.pick)).join("")}
    ${ends(curves.filter(c => c.points.length).map(({ it, on, points }) => ({ name:engineNames[it.id], on, y:points.at(-1)[1]-9 })),480)}
    ${text(62,30,`${engineNames[at.pick]} ${pct(path.entrants.find(it => it.id===at.pick).efficiency)} at ${path.hot} K`,ink,17,"start",'font-weight="600"')}`;
}

// The setting of each engine that trades efficiency against size.
const left = { diesel:-4, otto:12 };
const dials = { stirling:["regenerator",0,100], otto:["compression",4,20], diesel:["squeeze",12,24], brayton:["pressure",2,40], rankine:["boiler",160,300] };
function size({ path, kept }) {
  const at = path.settings, most = 1500, { x, y, svg } = axes([0,most],[0,300,600,900,1200,1500],[0,90],[0,15,30,45,60,75,90],"Work from each kilogram of air or steam (kJ)","Efficiency (%)");
  const place = it => [x(Math.min(most,it.w)),y(100*it.efficiency)], run = (id,settings) => { const [key,a,b] = dials[id]; return Array.from({ length:61 },(_,i) => a+(b-a)*i/60).map(own => [own,entrant(id,{ ...settings, [key]:own })]).filter(([,it]) => it.runs); }, trace = (...args) => run(...args).map(([,it]) => place(it));
  // Every curve, and the engines as they are set now.
  const rowOf = (id, own, it, now) => [engineNames[id],own,it.runs ? it.w : 0,100*it.efficiency,it.runs ? it.mass : "",now];
  noteTable(() => ({ columns:["Engine","Its own setting","Work per kilogram (kJ)","Efficiency (%)","Air or steam for 1000 J of heat (g)","Set now"],
    rows:path.entrants.flatMap(it => [rowOf(it.id,at[dials[it.id][0]],it,1),...run(it.id,at).map(([own,step]) => rowOf(it.id,own,step,0))]) }));
  const names = path.entrants.filter(it => it.runs).map(it => { const [u,v] = place(it), on = it.id===at.pick; return dot(u,v,on)+text(left[it.id] ? u-10 : u+10,v+(left[it.id] ?? -8),engineNames[it.id],on ? warm : soft,14,left[it.id] ? "end" : "start",`font-weight="${on ? 650 : 400}" stroke="var(--paper)" stroke-width="4" paint-order="stroke"`); }).join("");
  const mine = path.entrants.find(it => it.id===at.pick);
  return `${svg}${line([[62,y(100*path.limit)],[482,y(100*path.limit)]],ink,2,dashes)}${text(480,y(100*path.limit)-8,"Carnot limit",ink,15,"end")}
    ${kept ? `<g class="kept-curve">${line(trace(kept.settings.pick,kept.settings),ink,1.8,'stroke-dasharray="3 4"')}</g>` : ""}${path.entrants.map(it => line(trace(it.id,at),it.id===at.pick ? warm : soft,it.id===at.pick ? 3.2 : 1.6)).join("")}${names}
    ${text(62,30,mine.runs ? `${engineNames[at.pick]}: ${mine.mass<100 ? mine.mass.toFixed(2) : mine.mass.toFixed(0)} g for 1000 J of heat` : `${engineNames[at.pick]} has stalled`,ink,17,"start",'font-weight="600"')}`;
}
const racePlot = (frame, plot) => `<g class="race-plot">${({ split, sweep, size }[plot] ?? split)(frame)}</g>`;

return {racePlot};
})();
// labs/orbit.js
const module98 = (() => {
// Orthographic orbit about the Stirling bench. Measure yaw from the
// positive shaft axis towards the cylinders' x axis. Keep the camera
// above the bench, facing the exposed cams, clear of edge-on views.
function orbit(yaw, pitch) {
  const angle = (a, fallback, min, max) => a != null && a !== "" && Number.isFinite(+a)
    ? Math.max(min, Math.min(max, Math.round(+a))) : fallback;
  return { yaw: angle(yaw, 24, -42, 42), pitch: angle(pitch, 37, 27, 50) };
}

// Divide all three projected axes by cos(pitch) so z projects to
// (0,−1). This keeps every crank and cam in the same local coordinates.
function axes({ yaw, pitch }) {
  const a = yaw*Math.PI/180, b = pitch*Math.PI/180;
  const c = Math.cos(a), s = Math.sin(a), z = Math.cos(b), t = Math.tan(b);
  return [[c/z,s*t],[-s/z,c*t]];
}

// Fit the swept envelope once per camera position, independent of the
// current stroke. The two projected radii are the row norms of the map
// of the disc. Labels stay outside the moving parts, in screen space.
function benchFrame(cam, model, discs, labels) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x,y,z,r=0,axis="x"] of discs) {
    const [u,v] = cam.point(x,y,z);
    const [a,b] = axis === "x" ? cam.shaft : cam.along;
    const w = Math.abs(a)*r, h = Math.hypot(b,1)*r;
    x0 = Math.min(x0,u-w);
    x1 = Math.max(x1,u+w);
    y0 = Math.min(y0,v-h);
    y1 = Math.max(y1,v+h);
  }
  const scale = Math.min(474/(x1-x0),224/(y1-y0),1.65);
  const label = ([text, colour], i) => {
    const right = i%2;
    return `<text x="${right ? 498 : 12}" y="${i<2 ? 22 : 304}" text-anchor="${right ? "end" : "start"}" font-size="19" fill="${colour}">${text}</text>`;
  };
  return `<g class="orbit-model" transform="translate(255 156) scale(${scale}) translate(${-(x0+x1)/2} ${-(y0+y1)/2})">${model}</g>
    <g class="machine-labels">${labels.map(label).join("")}</g>`;
}

return {orbit, axes, benchFrame};
})();
// labs/cams.js
const module99 = (() => {
const { camPosition } = module79;
const { wheelFace } = module68;

const ink = "var(--ink)", paper = "var(--paper)";
const colours = ["var(--accent)", "var(--blue)"];
const fmt = x => Number(x.toFixed(3));
const stroke = 25;
const offsets = [-72, 13];
const grooves = new WeakMap();

// Two tracks on one face. The rollers lie on opposite sides of the
// horizontal diameter, drawn along the local y axis then rotated −90°.
// Invert each rotation to find the point machined into the face at rest.
function tracks(path) {
  if (grooves.has(path)) return grooves.get(path);
  const min = 1 / path.ratio;
  const svg = [[min,1,0,0,min],[0,0,1,min,0]].map((levels,side) => {
    const points = Array.from({ length: 240 }, (_,i) => {
      const a = i * Math.PI / 120, j = Math.floor(i/60), f = camPosition(i/60)-j;
      const y = offsets[side] + stroke*((1-f)*levels[j] + f*levels[j+1]);
      return fmt(y*Math.sin(a)) + " " + fmt(y*Math.cos(a));
    });
    const d = "M"+points.join("L")+"Z";
    return `<path d="${d}" stroke="${colours[side]}" stroke-width="6" fill="none"/>
      <path class="cam-groove" d="${d}" stroke="${paper}" stroke-width="2.3" fill="none"/>`;
  }).join("");
  grooves.set(path,svg);
  return svg;
}

function camDrive({ gas, path, depth }, cam, hotTravel, coldTravel, yoke, rodStart, spacing) {
  const angle = fmt(gas.angle*180/Math.PI);
  // Both rigid offset arms run in front of the disc. At each end a pin
  // parallel to the shaft links the arm to its roller on the cam face.
  const arms = [hotTravel,coldTravel].map((height,side) => {
    const x = fmt(offsets[side]+height), z = side ? spacing : -spacing;
    const d = `M${cam.p(rodStart+height,yoke,z)}L${cam.p(x,yoke,z)}L${cam.p(x,yoke)}`;
    return `<g class="yoke">
      <path d="${d}" fill="none" stroke="${paper}" stroke-width="10"/>
      <path d="${d}" fill="none" stroke="${ink}" stroke-width="5"/>
      <path d="M${cam.p(x,yoke)}L${cam.p(x,0)}" stroke="var(--soft)" stroke-width="7"/>
      <g transform="${cam.plane(0,yoke)} rotate(-90)">
        <circle cx="${z}" cy="${x}" r="4" fill="${colours[side]}"/>
        <circle cy="${x}" r="4" fill="${colours[side]}"/>
      </g>
      <g transform="${cam.plane(0,0)} rotate(-90)">
        <circle class="follower" cy="${x}" r="4.8" stroke="${ink}" stroke-width="2" fill="${paper}"/>
        <circle cy="${x}" r="2.7" fill="${colours[side]}"/>
      </g>
    </g>`;
  }).join("");
  return `<g class="cam-drive">
    ${depth ? `<circle class="rim-depth" transform="${cam.plane(0,-10)}" r="82" fill="var(--trough)" stroke="var(--soft)" stroke-width="2"/>` : ""}
    <g transform="${cam.plane(0,0)} rotate(-90)">
      ${wheelFace(false,82,angle,tracks(path),path.inertia)}
    </g>
    ${arms}
  </g>`;
}

return {stroke, camDrive};
})();
// labs/bench.js
const module100 = (() => {
const { axes } = module98;
const { iso } = module51;

const fmt = n => Number(n.toFixed(2));
const line = (d,colour) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="2"/>`;

// Yaw the whole bench within the common isometric camera so the two
// parallel bores, on opposite ends of the shaft, do not hide each other.
// The front view offsets the rear crank plane to separate the two rods.
const yaw = -68*Math.PI/180;
const along = iso(Math.cos(yaw),Math.sin(yaw),0);
const shaft = iso(-Math.sin(yaw),Math.cos(yaw),0);
function stirlingBench(depth, ox, oy, camera) {
  const [[dx,dy],[bx,by]] = camera ? axes(camera) : depth ? [along, shaft] : [[1,0],[0,.9]];
  const point = (x,y,z=0) => [fmt(ox+dx*x+bx*y),fmt(oy+dy*x+by*y-z)];
  const p = (...xyz) => point(...xyz).join(" ");
  const plane = (x,y,z=0) => `matrix(${dx} ${dy} 0 1 ${p(x,y,z)})`;
  const end = (x,y,radius,colour,bg="none") => bx ?
    `<circle transform="matrix(${bx} ${by} 0 1 ${p(x,y)})" r="${radius}" fill="${bg}" stroke="${colour}" stroke-width="2"/>` :
    line(`M${p(x,y,radius)}v${2*radius}`,colour);
  // Offset of the two tangent generators in the local axial plane.
  const k = depth ? by-dy*bx/dx : 0, scale = Math.hypot(1,k);
  function shell(x0,x1,y,radius,bg,colour,opacity=1,air=false) {
    const h = radius*scale, u = depth ? radius*bx*k/(dx*scale) : 0;
    const a = x0-u, b = x1-u, w = x1-x0;
    const d = `M${a} -${h}h${w}L${b+2*u} ${h}h-${w}Z`;
    // The local y coordinate of an air rectangle is the piston travel.
    // Project its ends onto the two chords joining the tangent points.
    const volume = air
      ? `<rect class="air" transform="matrix(${u/h} 1 1 0 ${x0} 0)" x="-${h}" width="${2*h}" height="${w}" fill="${bg}" opacity="${opacity}"/>`
      : `<path d="${d}" fill="${bg}" opacity="${opacity}"/>`;
    return `<g transform="${plane(0,y)}">${volume}
      ${line(`M${a} -${h}h${w}M${a+2*u} ${h}h${w}`,colour)}
    </g>${end(x0,y,radius,colour)}${end(x1,y,radius,colour)}`;
  }
  return {point,p,plane,end,shell,depth,radialScale:scale,along:[dx,dy],shaft:[bx,by], camera};
}

return {stirlingBench};
})();
// labs/stirling.js
const module101 = (() => {
const { benchFrame } = module98;
const { camDrive, stroke } = module99;
const { stirlingBench } = module100;
const { room, rpmText } = module8;
const { heatWidth, matrixCell, reservoirTint } = module70;

// Equal bores stacked on one bench. The volume transfer moves the crowns
// by equal distances in opposite directions. Neglect duct volume and
// clearance in the ideal cycle. Pistons only enlarges the visible stroke.
const hot = "var(--accent)", cold = "var(--blue)", soft = "var(--soft)", ink = "var(--ink)";
const paper = "var(--paper)", well = "var(--well)", fill = "var(--trough)";
const fmt = x => Number(x.toFixed(3));
const label = (x, y, text, fill = soft, size = 18) =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}">${text}</text>`;
const line = (d,colour,width=2,extra="") =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" ${extra}/>`;
const head = -252, spacing = 48, bore = 24, piston = 14;

// At high elevations the projected bores nearly touch. Keep the heat
// arrows beyond the outer tangents and the travel arrows on the pistons.
const heatEdge = cam => cam.camera ? bore*cam.radialScale+4 : cam.depth ? 35 : 27;

function cylinder(cam, yoke, travel, side, contact, direction, driven, tint) {
  const z = side*spacing, x = head+travel, end = driven ? -169 : -103;
  const colour = side < 0 ? hot : cold;
  const {p,plane,shell} = cam;
  // Heat enters from below the hot bore and leaves above the cold bore.
  const arrows = [-16,0,16].map(d => {
    const edge = heatEdge(cam);
    return line(`M${p(head+27+d,yoke,side>0 ? edge : -edge-16)}v-16m-5 5 5-5 5 5`,colour,contact);
  }).join("");
  const arrow = "M-12 0h24m-6 -4 6 4-6 4";
  return `<g class="cylinder" transform="translate(0 ${-z})">
    ${shell(head,end,yoke,bore,well,soft)}
    ${shell(head,x,yoke,bore,colour,colour,tint,true)}
    ${shell(x,x+piston,yoke,bore-1,fill,ink)}
    ${cam.end(x+piston,yoke,bore-1,ink,fill)}
    ${cam.end(end,yoke,bore,soft)}
    ${contact ? `<g class="contact">${arrows}</g>` : ""}
    ${direction && !driven ? `<g transform="${plane(x+piston/2,yoke,cam.camera ? 0 : -side*40)} scale(${direction} 1)">
      ${cam.camera ? line(arrow,paper,7) : ""}${line(arrow,ink,2.5)}</g>` : ""}
  </g>`;
}

function conduit(cam,yoke,direction,fraction,path,gas) {
  // The pipe starts at the lower, hot head. During cooling the charge
  // travels upwards through the regenerator to the cold cylinder.
  const elbow = head-37;
  const {p,plane} = cam;
  const pipe = `M${p(head,yoke,-spacing)}L${p(elbow,yoke,-spacing)}L${p(elbow,yoke,spacing)}L${p(head,yoke,spacing)}`;
  const dash = fmt(-direction*fraction*96);
  const cells = Array.from({length:8},(_,i) => {
    const {active,full} = matrixCell(path,gas,8,i);
    return `<rect x="-11" y="${19-6*i}" width="${fmt(22*active)}" height="4" fill="${soft}"/>
      <rect x="-11" y="${19-6*i}" width="${fmt(22*full)}" height="4" fill="${hot}"/>`;
  }).join("");
  return `<g class="regenerator">
    ${line(pipe,soft,12)}${line(pipe,paper,8)}
    ${direction ? line(pipe,ink,3,`class="flow" stroke-dasharray="1 10" stroke-dashoffset="${dash}"`) : ""}
    <g transform="${plane(elbow,yoke)}">
      <rect x="-15" y="-27" width="30" height="54" rx="4" stroke="${ink}" stroke-width="2" fill="${fill}"/>
      ${cells}
      ${direction ? `<g transform="scale(1 ${direction})">
        <rect x="-8" y="-19" width="16" height="38" rx="4" fill="${paper}"/>
        ${line("M0 12V-12m-5 6 5-6 5 6",ink,2.5)}</g>` : ""}
    </g>
  </g>`;
}

function stirlingStage(frame) {
  const { path, gas, t, leg, depth, camera } = frame;
  const driven = path.drive === "wheel";
  const complete = t === 4;
  const fraction = (gas.progress ?? t) - leg;
  const coldShare = complete ? 0 : [0, fraction, 1, 1 - fraction][leg];
  const total = (driven ? stroke : 118) * gas.v / path.vMax;
  const shift = complete ? 0 : [0, 1, 0, -1][leg];
  const {warm,cool} = reservoirTint(path);
  const width = heatWidth(path,leg);
  const fromHot = !complete && (leg === 0 || (leg === 3 && path.regeneration < 100));
  const toCold = !complete && (leg === 2 || (leg === 1 && path.regeneration < 100));
  const title = complete ? "Net heat" : fromHot ? "Heat in" : toCold ? "Heat out" : "External heat";
  const colour = fromHot ? hot : toCold ? cold : ink;
  const heat = complete ? path.Q : Math.abs(gas.Q - path.states[leg].Q);
  const stored = room(gas.stored.toFixed(1),5) + " kJ/kg";
  const amount = room(heat.toFixed(1),5) + " kJ/kg";
  const hotTravel = total * (1 - coldShare), coldTravel = total * coldShare;
  const cam = stirlingBench(depth,depth ? 392 : 371,depth ? 110 : 164,camera);
  const yoke = depth ? 14 : 0;
  const [rx,ry] = cam.point(head-37,yoke);
  const model = `    ${conduit(cam,yoke,shift,fraction,path,gas)}
    ${cylinder(cam,yoke,hotTravel,-1,fromHot ? width : 0,complete ? 0 : [1,-1,0,1][leg],driven,warm)}
    ${cylinder(cam,yoke,coldTravel,1,toCold ? width : 0,complete ? 0 : [0,1,-1,-1][leg],driven,cool)}
    ${driven ? camDrive(frame,cam,hotTravel,coldTravel,yoke,head+piston,spacing) : ""}
`;
  frame.report?.({ hot:[head+9,yoke,-spacing], cold:[head+9,yoke,spacing], regenerator:[head-37,yoke,0], work:driven ? [0,0,0] :
    [head+(leg===1 || leg===2 ? coldTravel : hotTravel)+piston/2,yoke,leg===1 || leg===2 ? spacing : -spacing] },point => cam.point(...point));
  const body = camera ? benchFrame(cam,model,[
    [head-37,yoke,spacing], [head-37,yoke,-spacing], [head-52,yoke,0],
    ...[-1,1].flatMap(side=>[[head,yoke,side*spacing,bore],
      [driven ? -169 : -103,yoke,side*spacing,bore],[head+11,yoke,side*(spacing+heatEdge(cam)+16)],
      [head+43,yoke,side*(spacing+heatEdge(cam)+16)]]),
    ...(driven ? [[0,0,0,82,"y"],[0,-10,0,82,"y"]] : []),
  ],[
    ["Hot · "+path.hot+" K",hot],["Cold · "+path.cold+" K",cold],
    ["Stored · "+stored,ink], [title+" · "+amount,colour],
  ]) : model + `    ${label(79,18,"Regenerator")}
    ${label(79,42,stored,ink,19)}
    ${line(`M${rx-34} 51V${ry}H${rx-22}`,soft,1.5,'class="note"')}
    ${label(164,66,"Cold · "+path.cold+" K",cold,19)}
    ${label(143,depth ? 305 : 286,"Hot · "+path.hot+" K",hot,19)}
    ${label(driven ? 244 : 401,driven ? 18 : 79,title,colour)}
    ${label(driven ? 244 : 401,driven ? 42 : 104,amount,colour,20)}
    ${driven ? `
      ${label(275,271,"Shaft · "+room(Math.round(gas.angle*180/Math.PI),3)+"°")}
      ${label(275,297,rpmText(gas.rpm),ink,21)}
      ${label(420,271,"Wheel energy")}
      ${label(420,297,gas.kinetic.toFixed(1)+" J",ink,21)}
    ` : `
      ${label(401,192,"Air temperature")}
      ${label(401,217,gas.T.toFixed(1)+" K",ink,21)}
    `}
`;
  return `<g text-anchor="middle" stroke-linecap="round" stroke-linejoin="round">
    <desc id="heat-description">Air at ${gas.T.toFixed(1)} K. Regenerator stores ${stored.trim()}. ${title} ${amount.trim()}.${driven ? " Shared flywheel at "+Math.round(gas.rpm)+" rpm." : ""}</desc>
    ${body}
  </g>`;
}

return {stirlingStage};
})();
// labs/combustion.js
const module102 = (() => {
const { noteTable } = module9;
const { combustion } = module91;

const text = (x, y, label, size = 18, fill = "var(--ink)", anchor = "middle") =>
  `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" text-anchor="${anchor}">${label}</text>`;
const grams = kg => (1000 * kg).toFixed(1) + " g";

function productsChart({ path: { burn } }) {
  const species = [["N2", "Nitrogen N₂"], ["O2", "Oxygen O₂"], ["H2O", "Water H₂O"], ["CO2", "Carbon dioxide CO₂"]];
  noteTable(() => ({ columns:["gas","Mass per kg of air (kg)"], rows:species.map(([id,name]) => [name,burn.products[id]]) }));
  return `${text(15,26,"Exhaust per kg of air",19,"var(--ink)","start")}
    ${species.map(([id, label], i) => {
      const y = 66 + 64 * i;
      const m = burn.products[id];
      return `${text(15, y, label, 18, "currentColor", "start")}${text(485, y, grams(m), 19, "var(--ink)", "end")}
        <rect x="15" y="${y+10}" width="470" height="14" fill="var(--trough)"/>
        <rect class="product" x="15" y="${y+10}" width="${470*m}" height="14" fill="${i===0 ? "var(--soft)" : i===1 ? "var(--blue)" : "var(--accent)"}"/>`;
    }).join("")}`;
}

function burnerChart({ path }) {
  const { burn, states } = path;
  const x = lambda => 74 + (lambda - 2.5) * 201;
  const y = T => 254 - (T - 800) * 198 / 1600;
  const outlet = (fuel, lambda) => states[1].T + combustion(fuel, lambda).heat / 1.0045;
  noteTable(() => ({ columns:["fuel","Air supplied / air required","Outlet temperature (K)"], rows:[...["methane","hydrogen"].flatMap(fuel => Array.from({length:81},(_,j) => [fuel,2.5+j/40,outlet(fuel,2.5+j/40)])),["now: "+burn.fuel,burn.excess,states[2].T]] }));
  return `${text(74,27,"Outlet temperature (K)",19,"var(--ink)","start")}
    ${text(478,27,Math.round(states[2].T)+" K",20,"var(--ink)","end")}
    ${[800,1200,1600,2000,2400].map(T => `<path d="M74 ${y(T)}H476" stroke="var(--grid)"/>${text(63,y(T)+6,T,16,"currentColor","end")}`).join("")}
    ${[2.5,3,3.5,4,4.5].map(l => text(x(l),275,l,16,"currentColor")).join("")}
    <path d="M74 56V254H476" stroke="var(--edge)" fill="none"/>
    ${["methane","hydrogen"].map((fuel,i) => `<path fill="none" stroke="${i ? "var(--blue)" : "var(--accent)"}" stroke-width="${fuel===burn.fuel ? 4 : 2}" d="M${Array.from({length:81},(_,j) => {
      const l = 2.5 + j/40;
      return x(l).toFixed(2)+" "+y(outlet(fuel,l)).toFixed(2);
    }).join("L")}"/>`).join("")}
    <circle cx="${x(burn.excess)}" cy="${y(states[2].T)}" r="6.5" fill="var(--ink)" stroke="var(--paper)" stroke-width="2"/>
    ${text(275,306,"Air supplied / air required  λ",18)}`;
}

return {productsChart, burnerChart};
})();
// js/potentials.js
const module103 = (() => {
// Internal energy, enthalpy, Helmholtz and Gibbs energy of the air, per kilogram.
// kJ/kg, kPa, m³/kg. Ideal air with fixed heat capacities. Its energy is zero at 0 K and
// its entropy is zero at 300 K and 100 kPa. F and G depend on that choice.
const R = .287, cv = 2.5*R, cp = cv+R;

// Air at two temperatures is two bodies of air at one pressure. Each has its own T s, and
// the energies and entropies add. `path` gives the walls where the air has their temperature.
function potentials(gas, path = {}) {
  const spaces = gas.vHot===undefined ? [[gas.v,gas.T]] : [[gas.vHot,gas.hotT ?? path.hot],[gas.vCold,gas.coldT ?? path.cold]];
  let mass = 0, s = 0, u = 0, h = 0, ts = 0;
  for (const [v,T] of spaces) {
    const m = gas.P*v/(R*T), each = cp*Math.log(T/300)-R*Math.log(gas.P/100);
    mass += m; s += m*each; u += m*cv*T; h += m*cp*T; ts += m*T*each;
  }
  return { s:s/mass, u:u/mass, h:h/mass, f:(u-ts)/mass, g:(h-ts)/mass, ts:ts/mass, pv:(h-u)/mass };
}

// The cycle of the textbook: all of the air at one temperature, two isotherms and two
// steps at constant volume. `regeneration` in percent is the share of the heat of those
// steps that comes back.
function textbook({ hot, cold, vMin, vMax, regeneration }) {
  const swing = Math.log(vMax/vMin), heat = R*hot*swing+(1-regeneration/100)*cv*(hot-cold);
  return { efficiency:R*(hot-cold)*swing/heat, P:(T,v) => R*T/v };
}

return {potentials, textbook};
})();
// labs/process-plot.js
const module104 = (() => {
// Temperature–entropy, pressure–volume and pressure–enthalpy paths are
// drawn from the model states. An irreversible path need not satisfy δq = T ds.
const { cranked } = module0;
const { textbook } = module103;
const { smear, quarters } = module77;
const plots = new WeakMap();
const left = 84, right = 484, top = 41, base = 258;
const round = x => Number(x.toFixed(2));
const fmt = (x, figures = 4) => String(Number(x.toPrecision(figures))).replace("-", "−");
const text = (x, y, label, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${label}</text>`;

const fading = 2.5; // seconds

function axis(values, start, end, log = false) {
  let first = Math.min(...values), last = Math.max(...values);
  // What is constant but for rounding still needs an axis with some length.
  const least = Math.max(1e-9,1e-3*Math.abs(first),1e-3*Math.abs(last));
  if (last - first < least) [first, last] = [(first + last - least) / 2, (first + last + least) / 2];
  const pad = (last - first) * .055;
  const min = first >= 0 ? Math.max(0, first - pad) : first - pad;
  const max = last + pad;
  const position = n => round(start + (n - min) / (max - min) * (end - start));
  const ticks = [];
  if (log) {
    const factors = max - min < 2.5 ? [1, 2, 5] : [1, 3];
    for (let i = Math.floor(min); i <= Math.floor(max); i++) {
      for (const factor of factors) {
        const n = Math.log10(factor) + i;
        if (n >= min && n <= max) ticks.push([position(n), factor * 10 ** i]);
      }
    }
  } else {
    const target = (max - min) / 6;
    const power = 10 ** Math.floor(Math.log10(target));
    const step = power * [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => power * n >= target);
    for (let i = Math.ceil(min / step); i * step <= max; i++) {
      ticks.push([position(i * step), fmt(i * step, 5)]);
    }
  }
  return { ticks, position };
}

function arrow(points) {
  // Follow the curve to its middle in screen space. A liquid pump can
  // have a temperature rise of less than one pixel on a T–s diagram.
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i], [a, b] = points[i - 1];
    lengths.push(lengths[i - 1] + Math.hypot(x - a, y - b));
  }
  if (lengths.at(-1) < 28) return "";
  const i = lengths.findIndex(n => n >= lengths.at(-1) / 2);
  const [x, y] = points[i], [a, b] = points[i - 1];
  const angle = round(Math.atan2(y - b, x - a) * 180 / Math.PI);
  return `<path transform="translate(${x} ${y}) rotate(${angle})" d="M-6 -6L7 0L-6 6Z" fill="currentColor"/>`;
}

function diagram(path, plot, last, overlay, kept) {
  const whole = last ? Array.from({length:73}, (_, i) => last.at(i/18)) : [];
  const ts = plot === "ts", ph = plot === "ph";
  const horizontal = ts ? s => s.s : ph ? s => s.h : s => s.v;
  const vertical = ts ? s => s.T : ph ? s => Math.log10(s.P) : s => s.P;
  const symbol = ts ? (path.dome ? "s" : "Δs") : ph ? "h" : "v";
  const name = ts ? (path.dome ? "Specific entropy" : "Entropy change") : ph ? "Specific enthalpy" : "Specific volume";
  const unit = ts ? "kJ/(kg·K)" : ph ? "kJ/kg" : "m³/kg";
  const side = ts ? (cranked(path.drive) ? "Mean temperature (K)" : "Temperature (K)") : ph ? "Pressure (kPa, log scale)" : "Pressure (kPa)";
  const legs = path.kinds.map((_, i) => Array.from({ length: 97 }, (_, j) => path.at(i + j / 96)));
  // A real turn is drawn against the ideal loop, which also holds the axes still.
  const ideal = path.ideal ? Array.from({length:145}, (_, i) => path.ideal.at(i/36)) : [];
  // The cycle of the textbook between the same walls and the same volumes.
  const book = overlay ? textbook(path.ideal ? {...path, vMin:path.ideal.vMin, vMax:path.ideal.vMax} : path) : null;
  const way = Array.from({length:49}, (_, i) => path.vMin+(path.vMax-path.vMin)*i/48), perfect = book ? [...way.map(v => ({ v, P:book.P(path.hot,v) })),...way.toReversed().map(v => ({ v, P:book.P(path.cold,v) }))] : [];
  const ghost = kept ? Array.from({length:kept.kinds.length*64+1}, (_, i) => kept.at(i/64)) : [];
  const all = legs.flat().concat(path.dome ?? [],ideal,path.ideal ? whole : [],perfect,ghost,path.reach ?? []);
  const x = axis(all.map(horizontal), left, right);
  const y = axis(all.map(vertical), base, top, ph);
  const point = state => [x.position(horizontal(state)), y.position(vertical(state))];
  const grid = `<g stroke="var(--grid)" fill="none">
      ${x.ticks.map(([px]) => `<path d="M${px} ${top}V${base}"/>`).join("")}
      ${y.ticks.map(([py]) => `<path d="M${left} ${py}H${right}"/>`).join("")}
    </g>
    <g font-size="16" fill="currentColor">
      ${x.ticks.map(([px, n]) => text(px, base + 21, n)).join("")}
      ${y.ticks.map(([py, n]) => text(left - 10, py + 5, n, "end")).join("")}
    </g>
    <g font-size="18" fill="var(--ink)">
      ${text((left + right) / 2, 306, `${name} (${unit})`)}
      <g transform="translate(17 149) rotate(-90)">${text(0, 0, side)}</g>
    </g>
    <path d="M${left} ${top}V${base}H${right}" stroke="var(--edge)" fill="none"/>
    ${path.dome ? `<path class="saturation" d="M${path.dome.map(point).join("L")}" stroke="var(--soft)" opacity=".8" stroke-dasharray="5 4" stroke-width="2" fill="none"/>` : ""}
    ${book ? `<path class="perfect-cycle" d="M${perfect.map(point).join("L")}Z" stroke="var(--trace-electric)" stroke-width="2" stroke-linejoin="round" fill="var(--trace-electric)" fill-opacity=".1"/>` : ""}
    ${path.ideal ? `<path class="ideal-loop" d="M${ideal.map(point).join("L")}Z" stroke="var(--soft)" opacity=".75" stroke-dasharray="3 5" stroke-width="1.8" fill="none"/>` : ""}
    ${kept ? `<path class="kept-curve" d="M${ghost.map(point).join("L")}" stroke="var(--ink)" opacity=".6" stroke-dasharray="8 6" stroke-width="2.2" stroke-linejoin="round" fill="none"/>` : ""}`;
  const strokes = legs.map(leg => {
    const q = cranked(path.drive) ? leg.at(-1).v - leg[0].v : leg.at(-1).Q - leg[0].Q;
    const colour = Math.abs(q) < 1e-9 ? "var(--soft)" : q > 0 ? "var(--accent)" : "var(--blue)";
    const points = leg.map(point);
    return `<g class="process-leg" color="${colour}">
      <path d="M${points.join("L")}" stroke="currentColor" stroke-linejoin="round" fill="none"/>${arrow(points)}</g>`;
  });
  const corners = path.states.slice(0, 4).map(state => {
    const [px, py] = point(state);
    return `<circle cx="${px}" cy="${py}" r="4.2" fill="var(--paper)" stroke="var(--soft)" stroke-width="2"/>`;
  }).join("");
  const reading = state => `${symbol} = ${fmt(horizontal(state))} ${unit}`;
  return { grid, point, strokes, corners, reading, ts, kept };
}

function processPlot({ path, gas, leg, t, whole, trace, stood, overlay, during, kept }, plot) {
  if (!plots.has(path)) plots.set(path, new Map());
  const cache = plots.get(path);
  const key = plot === "pv" && overlay ? "pv+" : plot;
  if (!cache.has(key) || cache.get(key).kept !== kept) cache.set(key, diagram(path, plot, whole, key !== plot, kept));
  const { grid, point, strokes, corners, reading, ts } = cache.get(key);
  // Once the engine stands, its old curves fade and the marker stays where it stopped.
  // `stood` says for how many seconds. The picture may be drawn anew in the meantime.
  const gone = stood!==undefined, fade = gone ? `<g class="fading" opacity="${round(Math.max(0,1-stood/fading))}" style="animation-delay:${round(-stood)}s">` : "<g>";
  const last = whole && whole !== path ? `<path class="last-turn" d="M${Array.from({length:145}, (_, i) => point(whole.at(i/36))).join("L")}Z" fill="none" stroke="var(--accent)" stroke-width="2.4" opacity=".55"/>` : "";
  const marker = state => {
    const [x, y] = point(state);
    // Over a long exposure the lines to the axes would only make a texture.
    return `${during?.length > 12 ? "" : `<path d="M${left} ${y}H${x}V${base}" fill="none" stroke="var(--ink)" stroke-dasharray="4 4" stroke-width="1.5" opacity=".6"/>`}
    <circle cx="${x}" cy="${y}" r="13" fill="var(--accent)" opacity=".15"/>
    <circle class="process-marker" cx="${x}" cy="${y}" r="6" fill="var(--accent)" stroke="var(--paper)" stroke-width="2"/>`;
  };
  const share = during?.length ? quarters(during) : [0,1,2,3].map(i => Number(i === leg && t < 4));
  const measure = ts ? `${cranked(path.drive) ? "T̄" : "T"} = ${fmt(gas.T)} K` : `P = ${fmt(gas.P, 5)} kPa`;
  return `<g fill="var(--ink)" font-size="18" font-weight="500">
      ${text(12, 23, measure, "start")}${text(right, 23, reading(gas), "end")}
    </g>${grid}${fade}${gone ? last : ""}
    ${trace ? trace.flatMap(({path:p, from, to}) => [0,1,2,3].map(i => {
      // The part of each quarter that the piston has been through since the change.
      const a = Math.max(i,from), b = Math.min(i+1,to), count = Math.max(1,Math.ceil((b-a)*48));
      return b > a ? `<path class="trace" d="M${Array.from({length:count+1}, (_, j) => point(p.at(a+(b-a)*j/count))).join("L")}" fill="none" stroke="var(--${i<2 ? "accent" : "blue"})" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>` : "";
    })).join("") : path.loose ? "" : strokes.map((svg, i) => `<g stroke-width="${round(2.4+2.6*(share[i] ?? Number(i === leg)))}">${svg}</g>`).join("")}
    ${trace || path.loose ? "" : corners}</g>
    ${smear(at => marker(at === t ? gas : path.at(at)),t,during)}`;
}

return {fading, axis, arrow, processPlot};
})();
// js/energies.js
const module105 = (() => {
// Internal energy, enthalpy, Helmholtz and Gibbs energy of the fluid of any engine lab, and
// its entropy. F = U − TS and G = H − TS, so both depend on where the entropy is zero.
const { potentials } = module103;
const { entropyChange } = module46;

const R = .287;
const from = (T,s,u,h) => ({ T, s, u, h, f:u-T*s, g:h-T*s, ts:T*s, pv:h-u });

// The pistons of the Otto and Diesel engine hold n moles of diatomic air, in J.
function charge({ n, T, P, U, V }) {
  const gas = 8.31446261815324*n;
  return from(T,3.5*gas*Math.log(T/300)-gas*Math.log(P/100),U,U+P*V);
}
// The gas of the Carnot engine in two or three dimensions, in J. Its entropy is zero at
// 300 K in 10 L, or 10 m², whatever the settings are.
const sample = gas => from(gas.T,entropyChange({ ...gas, T:300, V:10 },gas),gas.U,gas.U+gas.P*gas.V);

// Ideal gases at 298.15 K and 1 bar, from the NIST Chemistry WebBook: the enthalpy of
// formation in kJ/mol, the entropy in J/(mol K) and the mass in g/mol that the rocket uses.
const room = 298.15, perMole = 8.31446261815324;
const species = { fuel:[-74.87,186.25,16], oxygen:[0,205.15,32], carbon:[-393.51,213.79,44], water:[-241.826,188.84,18] };
// So many kg of fuel and oxygen in one stream, of which `burnt` kmol of fuel have burnt. H is
// in kJ and S in kJ/K. Gases in one stream mix.
function stream(fuel, oxygen, burnt) {
  const moles = { fuel:fuel/16-burnt, oxygen:oxygen/32-2*burnt, carbon:burnt, water:2*burnt };
  let H = 0, S = 0, count = 0;
  for (const name in moles) count += Math.max(0,moles[name]);
  for (const name in moles) {
    const n = Math.max(0,moles[name]), [formation,entropy] = species[name];
    if (n>1e-12*count) { H += 1e3*n*formation; S += n*(entropy-perMole*Math.log(n/count)); }
  }
  return { H, S, count };
}
// The rocket's propellant at the temperature and pressure of the tables, per kilogram. All
// that changes is what it is made of. Within a burner a part of each stream has burnt and
// the rest has not met its partner yet, so every quantity moves in a straight line.
const stations = new WeakMap();
function chemistry(path, t) {
  if (!stations.has(path)) {
    const sum = list => list.reduce((a,b) => ({ H:a.H+b.H, S:a.S+b.S, count:a.count+b.count }));
    const branch = b => b.released>0 ? stream(b.fuel,b.oxygen,Math.min(b.fuel/16,b.oxygen/64)) : sum([stream(b.fuel,0,0),stream(0,b.oxygen,0)]);
    const tanks = sum([stream(path.fuel,0,0),stream(0,path.oxygen,0)]), rich = sum([branch(path.upper),branch(path.lower)]);
    stations.set(path,[tanks,tanks,rich,rich,stream(path.fuel,path.oxygen,path.fuel/16)]);
  }
  const all = stations.get(path), i = Math.min(3,Math.floor(t)), part = t-i, mix = key => (all[i][key]*(1-part)+all[i+1][key]*part)/path.feed;
  const h = mix("H"), pv = mix("count")*perMole*room;
  return from(room,mix("S"),h-pv,h);
}

// One of the streams of the vortex tube: the supply, or an outlet at 1 bar.
const flowing = (T,P) => potentials({ T, P, v:R*T/P });
const outletsOf = path => ({ inlet:flowing(path.inlet,100*path.pressure), hot:flowing(path.hot,100), cold:flowing(path.cold,100) });

// In what the energies of a lab are counted.
const counted = path => path.states[0].n ? { energy:"J", entropy:"J/K" } : { energy:"kJ/kg", entropy:"kJ/(kg·K)" };

function energiesOf(gas, path, t) {
  if (path.cycle==="staged-combustion") return chemistry(path,t);
  if (path.cycle==="vortex") {
    const i = Math.min(3,Math.floor(t)), it = outletsOf(path);
    return { ...[it.inlet,it.inlet,it.hot,it.cold][i], T:[path.inlet,path.inlet,path.hot,path.cold][i] };
  }
  if (path.dome) return from(gas.T,gas.s,gas.h-gas.P*gas.v,gas.h);
  if (gas.n) return path.inertia ? charge(gas) : sample(gas);
  // Per kilogram of the air that is there now. The valves change how much that is.
  return { ...potentials({ T:gas.T, P:gas.P, v:R*gas.T/gas.P }), T:gas.T };
}

return {outletsOf, counted, energiesOf};
})();
// labs/energy-plot.js
const module106 = (() => {
// An energy of the air against its entropy, and under it where energy and entropy go.
const { axis, arrow, fading } = module104;
const { potentials } = module103;
const { energiesOf, counted, outletsOf } = module105;
const { tabletop } = module0;
const { noteTable } = module9;
const { smear, quarters } = module77;

const energies = { f:["Helmholtz","F","Helmholtz energy"], u:["Internal","U","Internal energy"], h:["Enthalpy","H","Enthalpy"], g:["Gibbs","G","Gibbs energy"] };
const left = 84, right = 484, top = 36, base = 172, kept = new WeakMap();
const ink = "var(--ink)", warm = "var(--accent)", cool = "var(--blue)", soft = "var(--soft)";
const round = x => Number(x.toFixed(2)), minus = s => s.replace("-","−");
const text = (x,y,value,anchor="middle",more="") => `<text x="${x}" y="${y}" text-anchor="${anchor}" ${more}>${value}</text>`;
const seen = (path,which) => gas => { const it = potentials(gas,path); return [it.s,it[which]]; };

function diagram(path, which, whole) {
  const see = seen(path,which), legs = path.kinds.map((_,i) => Array.from({length:49},(_,j) => see(path.at(i+j/48))));
  const around = other => other ? Array.from({length:97},(_,i) => seen(other,which)(other.at(i/24))) : [];
  const ideal = around(path.ideal), last = around(whole && whole!==path ? whole : null), all = [...legs.flat(),...ideal,...last];
  const x = axis(all.map(p => p[0]),left,right), y = axis(all.map(p => p[1]),base,top), point = ([s,e]) => [x.position(s),y.position(e)];
  const grid = `<g stroke="var(--grid)" fill="none">${x.ticks.map(([px]) => `<path d="M${px} ${top}V${base}"/>`).join("")}${y.ticks.map(([py]) => `<path d="M${left} ${py}H${right}"/>`).join("")}</g>
    <g font-size="15" fill="currentColor">${x.ticks.map(([px,n]) => text(px,base+18,n)).join("")}${y.ticks.map(([py,n]) => text(left-9,py+5,n,"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+right)/2,base+39,"Entropy S (kJ/(kg·K))")}<g transform="translate(17 ${(top+base)/2}) rotate(-90)">${text(0,0,energies[which][1]+" (kJ/kg)")}</g></g>
    <path d="M${left} ${top}V${base}H${right}" stroke="var(--edge)" fill="none"/>
    ${ideal.length ? `<path class="ideal-loop" d="M${ideal.map(point).join("L")}Z" stroke="${soft}" opacity=".75" stroke-dasharray="3 5" stroke-width="1.8" fill="none"/>` : ""}`;
  // The entropy of the air rises where it takes in heat.
  const strokes = legs.map((leg,i) => { const points = leg.map(point); return `<g color="${i<2 ? warm : cool}"><path d="M${points.join("L")}" stroke="currentColor" stroke-linejoin="round" fill="none"/>${arrow(points)}</g>`; });
  return { grid, point, strokes, last:last.length ? `<path class="last-turn" d="M${last.map(point).join("L")}Z" fill="none" stroke="${warm}" stroke-width="2.4" opacity=".55"/>` : "" };
}

// Energy and entropy from the hot side to the cold side in this turn. Work takes energy
// away but no entropy, so one band gets thinner and the other does not.
function flows(path) {
  const b = path.budget, scale = path.charge ? path.charge : 1;
  const heat = b ? b.heatIn : scale*path.heat, out = b ? b.heatOut : scale*path.rejected, work = b ? b.work : scale*path.W;
  return { heat, out, work, entropyIn:heat/path.hot, entropyOut:out/path.cold };
}
function streams(path, angle) {
  const it = flows(path), small = tabletop(path.drive), unit = path.charge ? small ? "mJ" : "J" : "kJ/kg", times = small ? 1e3 : 1;
  // Entropy of a joule-sized engine is best in mJ/K, and of a small one in µJ/K.
  const some = path.charge ? 1e3*times : 1, each = path.charge ? small ? "µJ/K" : "mJ/K" : "kJ/(kg·K)", say = (x,digits) => minus(x.toFixed(digits)), digits = path.charge ? 0 : 2;
  const going0 = it.heat>0 || it.out>0, a = 92, b = 418, most = Math.max(it.heat,it.out,1e-12), much = Math.max(it.entropyIn,it.entropyOut,1e-12);
  const wide = x => round(Math.max(1.5,26*x/most)), thick = x => round(Math.max(1.5,22*x/much));
  const band = (y,w1,w2,colour) => `<path d="M${a} ${round(y-w1/2)}C${a+150} ${round(y-w1/2)} ${b-150} ${round(y-w2/2)} ${b} ${round(y-w2/2)}V${round(y+w2/2)}C${b-150} ${round(y+w2/2)} ${a+150} ${round(y+w1/2)} ${a} ${round(y+w1/2)}Z" fill="${colour}" opacity=".3"/>
    <path class="flow" d="M${a} ${y}H${b}" stroke="${colour}" stroke-width="2.5" stroke-dasharray="3 15" stroke-linecap="round" stroke-dashoffset="${round(-54*angle/(2*Math.PI))}" opacity=".9"/>`;
  // Of the work, only some becomes electricity. Friction and the coil turn the rest into
  // heat again, which the room takes, with new entropy. What is left speeds the wheel up.
  const b2 = path.budget, room = 293, lost = b2 ? Math.max(0,b2.friction+b2.coil) : 0, long = 196;
  let from = 216;
  const shares = b2 ? [["Electricity",b2.electric,"var(--trace-electric)"],["Friction",b2.friction,"var(--trace-friction)"],["Heat in the coil",b2.coil,"var(--trace-coil)"]].map(([name,part,colour]) => {
    const size = round(long*Math.max(0,part)/Math.max(1e-12,it.work,b2.electric+lost)), at = from;
    from = round(from+size);
    return size>.2 ? `<rect class="share" x="${at}" y="258" width="${size}" height="9" fill="${colour}"><title>${name} ${say(times*part,1)} ${unit}</title></rect>` : "";
  }).join("") : "";
  const losses = b2 && going0 ? `<rect x="216" y="258" width="${long}" height="9" fill="none" stroke="var(--edge)"/>${shares}
    <text class="lost" x="100" y="281" font-size="13" fill="${ink}"><tspan fill="var(--trace-electric)">Electricity ${say(times*b2.electric,1)}</tspan> · <tspan fill="var(--trace-friction)">lost as heat ${say(times*lost,1)}</tspan> → room +${say(some*lost/room,digits)} ${each}</text>` : "";
  const side = (x,name,T,colour) => `<rect x="${x}" y="226" width="80" height="84" rx="7" fill="${colour}" fill-opacity=".16" stroke="${colour}"/>${text(x+40,263,name,"middle",`font-size="16" font-weight="600" fill="${colour}"`)}${text(x+40,284,Math.round(T)+" K","middle",`font-size="15" fill="${ink}"`)}`;
  const halo = `font-size="15" fill="${ink}" stroke="var(--paper)" stroke-width="4" stroke-linejoin="round" paint-order="stroke"`, going = going0, heatY = b2 ? 236 : 241, entropyY = b2 ? 299 : 296;
  return `<g class="flows">${side(10,"Hot",path.hot,warm)}${side(420,"Cold",path.cold,cool)}
    ${going ? band(heatY,wide(it.heat),wide(it.out),warm)+band(entropyY,thick(it.entropyIn),thick(it.entropyOut),cool) : ""}
    ${text(100,heatY+5,`Heat ${say(times*it.heat,1)} ${unit}`,"start",halo)}${text(412,heatY+5,`${say(times*it.out,1)} ${unit}`,"end",halo)}
    ${losses}${going && !b2 ? `<path d="M225 250V262M219 257L225 264L231 257" fill="none" stroke="${warm}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` : ""}${b2 ? text(100,267,`Work ${say(times*it.work,1)} ${unit}`,"start",halo) : text(238,272,`Work ${say(times*it.work,1)} ${unit}`,"start",halo)}
    ${text(100,entropyY+5,`Entropy ${say(some*it.entropyIn,digits)} ${each}`,"start",halo)}${text(412,entropyY+5,`${say(some*it.entropyOut,digits)} ${each}`,"end",halo)}</g>`;
}

function energyPlot({ path, gas, leg, t, whole, trace, stood, during, potential:which="f" }) {
  noteTable(() => ({ columns:["position","S (kJ/(kg K))",...Object.values(energies).map(([,letter]) => letter+" (kJ/kg)")],
    rows:Array.from({length:481},(_,i) => { const at = (path.end ?? 4)*i/480, it = potentials(path.at(at),path); return [at,it.s,...Object.keys(energies).map(key => it[key])]; }) }));
  if (!kept.has(path)) kept.set(path,new Map());
  const cache = kept.get(path);
  if (!cache.has(which)) cache.set(which,diagram(path,which,whole));
  const { grid, point, strokes, last } = cache.get(which), now = potentials(gas,path), [x,y] = point([now.s,now[which]]), letter = energies[which][1];
  const gone = stood!==undefined, fade = gone ? `<g class="fading" opacity="${round(Math.max(0,1-stood/fading))}" style="animation-delay:${round(-stood)}s">` : "<g>";
  // Which way both go at this moment.
  let going = "";
  // In a long exposure they point everywhere, so leave them out.
  if (!gone && gas.rpm!==0 && !(during?.length>12)) {
    const end = path.end ?? 4, a = Math.max(0,Math.min(t,end-.1)), [p,q] = [a,Math.min(end,a+.1)].map(at => point(seen(path,which)(path.at(at))));
    const reach = d => Math.sign(d)*Math.min(52,3.2*Math.abs(d)), dx = reach(q[0]-p[0]), dy = reach(q[1]-p[1]);
    const ray = (ex,ey,colour,name) => Math.hypot(ex,ey)<5 ? "" : `<g class="going" stroke="${colour}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M${x} ${y}l${round(ex)} ${round(ey)}"/><path d="M${round(x+ex)} ${round(y+ey)}${ex ? `m${-7*Math.sign(ex)} -5l${7*Math.sign(ex)} 5l${-7*Math.sign(ex)} 5` : `m-5 ${-7*Math.sign(ey)}l5 ${7*Math.sign(ey)}l5 ${-7*Math.sign(ey)}`}"/></g>${text(round(x+ex+(ex ? 11*Math.sign(ex) : 11)),round(y+ey+(ex ? 5 : ey>0 ? 8 : 2)),name,"middle",`font-size="15" font-weight="600" fill="${colour}" stroke="var(--paper)" stroke-width="4" paint-order="stroke"`)}`;
    going = ray(dx,0,cool,"S")+ray(0,dy,warm,letter);
  }
  const share = during?.length ? quarters(during) : [0,1,2,3].map(i => Number(i===leg && t<4));
  const moving = at => {
    const then = at===t ? gas : path.at(at), it = potentials(then,path), [x,y] = point([it.s,it[which]]);
    return `<circle cx="${x}" cy="${y}" r="13" fill="${warm}" opacity=".15"/><circle class="process-marker" cx="${x}" cy="${y}" r="6" fill="${warm}" stroke="var(--paper)" stroke-width="2"/>${streams(path,then.angle ?? at*Math.PI/2)}`;
  };
  return `<g fill="${ink}" font-size="18" font-weight="500">${text(12,20,`${letter} = ${minus(now[which].toFixed(1))} kJ/kg`,"start")}${text(right,20,`S = ${minus(now.s.toFixed(3))} kJ/(kg·K)`,"end")}</g>${grid}${fade}${gone ? last : ""}
    ${trace ? trace.flatMap(({path:p,from,to}) => [0,1,2,3].map(i => {
      const a = Math.max(i,from), b = Math.min(i+1,to), count = Math.max(1,Math.ceil((b-a)*48)), see = seen(p.at && p.hot ? p : path,which);
      return b>a ? `<path class="trace" d="M${Array.from({length:count+1},(_,j) => point(see(p.at(a+(b-a)*j/count)))).join("L")}" fill="none" stroke="${i<2 ? warm : cool}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>` : "";
    })).join("") : path.loose ? "" : strokes.map((svg,i) => `<g stroke-width="${round(2.4+2.6*(share[i] ?? Number(i===leg)))}">${svg}</g>`).join("")}</g>${going}
    ${smear(moving,t,during)}`;
}

// The same plot for every other engine lab: an energy, or the temperature, of its fluid
// against its entropy. It has the whole height, since Lost work shows where these go.
const upright = { ...energies, t:["Temperature","T","Temperature"] }, floor = 254, sheets = new WeakMap();
const valueOf = { f:"f", u:"u", h:"h", g:"g", t:"T" };
function sheet(path, which, other) {
  const key = valueOf[which], { energy, entropy } = counted(path), at = t => { const it = energiesOf(path.at(t),path,t); return [it.s,it[key]]; };
  const apart = path.cycle==="vortex", fine = path.kinds[0]==="intake" ? 180 : 64, legs = apart ? [] : path.kinds.map((_,i) => Array.from({length:fine+1},(_,j) => at(i+j/fine)));
  const points = apart ? Object.entries(outletsOf(path)).map(([name,it]) => [name,[it.s,which==="t" ? path[name] : it[key]]]) : [];
  // The tables have no volume close to the critical point, which U and F need.
  const needs = key==="u" || key==="f", full = path.dome ?? [], known = s => !needs || s.v!==undefined, place = s => { const it = energiesOf(s,path); return [it.s,it[key]]; };
  const gap = full.findIndex(s => !known(s)), sides = gap<0 ? [full] : [full.slice(0,gap),full.slice(gap).filter(known)], domes = sides.map(side => side.map(place)), dome = domes.flat();
  // The run that is kept to compare with, on the same axes.
  const then = t => { const it = energiesOf(other.at(t),other,t); return [it.s,it[key]]; };
  const ghost = !other ? [] : apart ? Object.entries(outletsOf(other)).map(([name,it]) => [it.s,which==="t" ? other[name] : it[key]]) : Array.from({length:4*fine+1},(_,i) => then(i/fine));
  const all = [...legs.flat(),...points.map(([,p]) => p),...dome,...ghost];
  const x = axis(all.map(p => p[0]),left,right), y = axis(all.map(p => p[1]),floor,top), point = ([s,e]) => [x.position(s),y.position(e)];
  const grid = `<g stroke="var(--grid)" fill="none">${x.ticks.map(([px]) => `<path d="M${px} ${top}V${floor}"/>`).join("")}${y.ticks.map(([py]) => `<path d="M${left} ${py}H${right}"/>`).join("")}</g>
    <g font-size="15" fill="currentColor">${x.ticks.map(([px,n]) => text(px,floor+18,minus(String(n)))).join("")}${y.ticks.map(([py,n]) => text(left-9,py+5,minus(String(n)),"end")).join("")}</g>
    <g font-size="17" fill="${ink}">${text((left+right)/2,floor+42,`Entropy S (${entropy})`)}<g transform="translate(14 ${(top+floor)/2}) rotate(-90)">${text(0,0,`${upright[which][1]} (${which==="t" ? "K" : energy})`)}</g></g>
    <path d="M${left} ${top}V${floor}H${right}" stroke="var(--edge)" fill="none"/>
    ${dome.length ? `<path class="saturation" d="${domes.map(side => "M"+side.map(point).join("L")).join("")}" stroke="${soft}" opacity=".8" stroke-dasharray="5 4" stroke-width="2" fill="none"/>` : ""}
    ${!other ? "" : apart ? ghost.map(point).map(([px,py]) => `<circle class="kept-curve" cx="${px}" cy="${py}" r="6" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="3 2.5" opacity=".7"/>`).join("") : `<path class="kept-curve" d="M${ghost.map(point).join("L")}" stroke="var(--ink)" opacity=".6" stroke-dasharray="8 6" stroke-width="2.2" stroke-linejoin="round" fill="none"/>`}`;
  const strokes = legs.map((leg,i) => {
    const heat = part => { const s = path.at(Math.min(4,i+part)); return path.cycle==="staged-combustion" ? s.released : s.Q; }, drawn = leg.map(point);
    const tone = (a,b) => { const q = heat(Math.min(b,1-1e-9))-heat(a); return Math.abs(q)<1e-6*Math.max(1,Math.abs(path.heat ?? path.Qhot ?? 1)) ? soft : q>0 ? warm : cool; };
    // Within a stroke the fuel may burn for a part of the time only.
    let runs = "", from = 0, colour = tone(0,1/fine);
    for (let j=1;j<=fine;j++) { const next = j<fine ? tone(j/fine,(j+1)/fine) : ""; if (next!==colour) { runs += `<path d="M${drawn.slice(from,j+1).join("L")}" stroke="${colour}" stroke-linejoin="round" fill="none"/>`; from = j; colour = next; } }
    return `<g class="process-leg" color="${tone(0,1)}">${runs}${arrow(drawn)}</g>`;
  });
  return { grid, point, strokes, points, other };
}

function statePlot({ path, gas, leg, t, still, kept:other }, which = "f") {
  const { energy, entropy } = counted(path), unit = which==="t" ? "K" : energy, key = valueOf[which];
  const show = (x,digits) => minus(x.toFixed(digits)), small = Math.max(...[0,1,2,3].map(i => Math.abs(energiesOf(path.at(i),path,i).s)))<10;
  noteTable(() => ({ columns:["position",`S (${entropy})`,"T (K)",...Object.values(energies).map(([,letter]) => `${letter} (${energy})`)],
    rows:Array.from({length:161},(_,i) => { const it = energiesOf(path.at(i/40),path,i/40); return [i/40,it.s,it.T,...Object.keys(energies).map(name => it[name])]; }) }));
  if (!sheets.has(path)) sheets.set(path,{});
  const kept = sheets.get(path), { grid, point, strokes, points } = kept[which]?.other===other && kept[which] || (kept[which] = sheet(path,which,other));
  const at = still ?? t, now = energiesOf(still===undefined ? gas : path.at(still),path,at), [x,y] = point([now.s,now[key]]), on = still===undefined ? leg : Math.max(0,Math.ceil(still)-1);
  const reading = `<g fill="${ink}" font-size="18" font-weight="500">${text(12,20,`${upright[which][1]} = ${show(now[key],1)} ${unit}`,"start")}${text(right,20,`S = ${show(now.s,small ? 3 : 1)} ${entropy}`,"end")}</g>`;
  if (points.length) {
    // Three streams that are there at once. The model has no states between them.
    const spot = Object.fromEntries(points.map(([name,p]) => [name,point(p)])), colour = { inlet:ink, hot:warm, cold:cool }, chosen = on<2 ? "inlet" : on===2 ? "hot" : "cold";
    const name = { inlet:"Supply", hot:"Hot outlet", cold:"Cold outlet" };
    return `${reading}${grid}${["hot","cold"].map(out => `<path d="M${spot.inlet}L${spot[out]}" stroke="${colour[out]}" stroke-width="2" stroke-dasharray="4 5" fill="none"/>`).join("")}
      ${points.map(([id]) => { const [px,py] = spot[id], right = px>300, under = id==="hot" ? py<floor-34 : py<top+24; return `${id===chosen ? `<circle class="process-marker" cx="${px}" cy="${py}" r="13" fill="${colour[id]}" opacity=".2"/>` : ""}<circle cx="${px}" cy="${py}" r="6" fill="${colour[id]}" stroke="var(--paper)" stroke-width="2"/>${text(px+(right ? -13 : 13),py+(under ? 24 : -13),name[id],right ? "end" : "start",`font-size="16" fill="${ink}"`)}`; }).join("")}`;
  }
  return `${reading}${grid}${strokes.map((svg,i) => `<g stroke-width="${i===on && at<=4 ? 5 : 2.4}">${svg}</g>`).join("")}
    <circle cx="${x}" cy="${y}" r="13" fill="${warm}" opacity=".15"/><circle class="process-marker" cx="${x}" cy="${y}" r="6" fill="${warm}" stroke="var(--paper)" stroke-width="2"/>`;
}

return {energies, flows, energyPlot, statePlot};
})();
// labs/systems.js
const module107 = (() => {
const { choice, range } = module6;
const { fourStroke } = module65;
const { fourStrokePlot } = module67;
const { gammaStirling, cranked, tabletop } = module0;
const { gammaStage } = module73;
const { pancakeStirling, pancakeLimits } = module2;
const { pancakeStage } = module74;
const { syringeStirling, syringeLimits } = module3;
const { syringeStage } = module75;
const { strokeChart } = module78;
const { stirlingDrive } = module79;
const { flywheelChart } = module80;
const { timeChart, torqueChart, mapChart } = module81;
const { vortex } = module82;
const { separationChart } = module83;
const { staged } = module84;
const { ramjet } = module85;
const { rocketChart } = module86;
const { ramjetChart } = module90;
const { RamjetFlight } = module87;
const { TurbineRun } = module92;
const { turbineRunning, turbineCharts } = module93;
const { ramjetFlight } = module89;
const { brayton } = module91;
const { rankine, refrigeration } = module95;
const { race, engineNames } = module96;
const { racePlot } = module97;
const { stirlingStage } = module101;
const { burnerChart, productsChart } = module102;
const { processPlot } = module104;
const { energyPlot } = module106;

const control = (label, min, max, step, initial, unit) => range(label, [min,max,step], initial, {unit});
const flies = p => p.mode==="fly", standing = p => !flies(p), spins = p => p.mode==="run";
const fuel = choice("Fuel", [["methane","Methane · CH₄"],["hydrogen","Hydrogen · H₂"]], "methane");
const excess = control("Air ratio λ", 2.5, 4.5, .05, 3.2, "×");
const ratio = control("Pressure ratio", 2, 25, .5, 10, "×");
const compressor = control("Compressor efficiency", 76, 100, 1, 85, "%");
const turbine = control("Turbine efficiency", 80, 100, 1, 90, "%");
const air = { fuel, excess, ratio, compressor, turbine };

// The engine runs by itself, so friction, the generator and the push matter.
const runs = p => p.physics === "real" && cranked(p.drive);

const systems = [
  {
    name: "race", tab: "Same heat", compact: "Engine race", title: "Same heat, every engine", fluid: "Air and steam", buttons: true,
    line: "Five engines get the same heat. Which lifts its weight highest, and how close does it come to the Carnot limit?",
    phases: ["Heat in","Lift","Waste","Lost"], plots: ["split","sweep","size"],
    calculate: params => { const path = race(params); path.settings.pick = params.pick; return path; }, pictures: { chart:racePlot },
    params: {
      hot: control("Hot side", 600, 1800, 10, 1400, "K"),
      cold: control("Cold side", 304, 332, 1, 310, "K"),
      quality: control("Machine quality", 70, 100, 1, 100, "%"),
      pick: choice("Tune", Object.entries(engineNames), "otto"),
      regenerator: range("Regenerator", [0,100,1], 80, { unit:"%", when:p => p.pick==="stirling" }),
      compression: range("Otto compression", [4,20,.5], 10, { unit:"×", when:p => p.pick==="otto" }),
      squeeze: range("Diesel compression", [12,24,.5], 18, { unit:"×", when:p => p.pick==="diesel" }),
      pressure: range("Pressure ratio", [2,40,1], 10, { unit:"×", when:p => p.pick==="brayton" }),
      boiler: range("Water boils at", [160,300,5], 250, { unit:"°C", when:p => p.pick==="rankine" }),
    },
    prompt: "Raise the Otto compression until it stalls. Why does it do no work just when its efficiency should be best?",
  },
  {
    name: "four-stroke", tab: "Four-stroke", compact: "Petrol & diesel", title: "Four-stroke combustion", fluid: "Ideal air",
    line: "A spark ignites the petrol (gasoline) and air mixture. Diesel fuel ignites when sprayed into hot compressed air.",
    phases: ["Intake","Compress","Power","Exhaust"], plots: ["timing","pv","ts","potential","lost"],
    calculate: fourStroke, pictures: {chart:fourStrokePlot},
    params: {
      cycle: choice("Fuel", [["petrol","Petrol"],["diesel","Diesel"]], "petrol", {
        brings: value => value==="diesel" ? {compression:17, advance:8, duration:54} : {compression:10, advance:15, duration:36},
      }),
      compression: control("Compression ratio", 8, 20, .1, 10, "×"),
      advance: control("Spark advance", 0, 30, 1, 15, "°"),
      duration: control("Burn duration", 30, 80, 1, 36, "°"),
      heat: control("Fuel energy per cycle", 0, 900, 5, 650, "J"),
    },
    prompt: "Change the timing advance. When does pressure peak relative to top dead centre at 360°? Compare the work over both turns.",
  },
  {
    name: "stirling", tab: "Stirling", title: "Stirling engine", fluid: "Ideal air",
    // What the lab's page shows when a link asks for nothing else: an engine that two
    // quick kicks start and one does not. A link with settings starts from the values
    // below, as older links and slides expect.
    opens: { drive:"syringes", physics:"real", load:50, push:0, warm:340, hot:550 }, // slow enough to follow
    line: "Watch the regenerator store heat as the air cools, then return it on the next heating stroke.",
    phases: ["Expand", "Cool", "Compress", "Heat"], plots: ["pv", "ts", "potential", "strokes", "flywheel", "torque", "map"],
    calculate: params => ({gamma:gammaStirling, pancake:pancakeStirling, syringes:syringeStirling}[params.drive] ?? (p => stirlingDrive({ ...p, hot:Math.max(p.hot,p.cold), cold:Math.min(p.hot,p.cold) })))(params),
    pictures: {
      stage: frame => ({gamma:gammaStage, pancake:pancakeStage, syringes:syringeStage}[frame.path.drive] ?? stirlingStage)(frame),
      chart: (frame, plot) => plot === "potential" ? energyPlot(frame) : frame.live && plot === "flywheel" ? timeChart(frame) : frame.live && plot === "torque" ? torqueChart(frame)
        : frame.map && plot === "map" ? mapChart(frame) : plot === "flywheel" ? flywheelChart(frame)
        : plot === "strokes" && cranked(frame.path.drive) ? strokeChart(frame) : processPlot(frame, plot),
    },
    params: {
      drive: choice("Drive", [["gamma","Gamma crank"],["pancake","Pancake"],["syringes","Syringes"],["wheel","Ideal cams"],["pistons","Pistons only"]], "gamma"),
      physics: choice("Engine", [["ideal","Ideal"],["real","Real"]], "ideal", { when: p => cranked(p.drive) }),
      lead: range("Displacer lead", [60,120,1], 90, { unit:"°", when: p => cranked(p.drive) }),
      inertia: range("Flywheel inertia", [.04,.20,.01], .08, { unit: "kg·m²", when: p => p.drive === "gamma" || p.drive === "wheel" }),
      disc: range("Flywheel inertia", [...pancakeLimits.inertia,.1], 4, { unit: "kg·cm²", when: p => p.drive === "pancake" }),
      warm: range("Plate 1", [...pancakeLimits.hot,1], 360, { unit:"K", when: p => p.drive === "pancake" }),
      cool: range("Plate 2", [...pancakeLimits.cold,1], 293, { unit:"K", when: p => p.drive === "pancake" }),
      lid: range("Flywheel inertia", [...syringeLimits.inertia,.1], 6, { unit: "kg·cm²", when: p => p.drive === "syringes" }),
      flame: range("Syringe 1", [...syringeLimits.hot,5], 550, { unit:"K", when: p => p.drive === "syringes" }),
      shade: range("Syringe 2", [...syringeLimits.cold,1], 305, { unit:"K", when: p => p.drive === "syringes" }),
      hot: range("Reservoir 1", [250,1500,10], 900, { unit:"K", when: p => !tabletop(p.drive) }),
      cold: range("Reservoir 2", [250,1500,5], 300, { unit:"K", when: p => !tabletop(p.drive) }),
      ratio: range("Expansion ratio", [1.2,4,.1], 2, { unit:"×", when: p => !cranked(p.drive) }),
      regeneration: control("Regenerator efficiency", 0, 100, 1, 80, "%"),
      load: range("Generator load", [0,90,1], 20, { unit:"%", when: runs }),
      friction: range("Friction", [20,300,5], 100, { unit:"%", when: runs }),
      hotFilm: range("Heat transfer, hot side", [25,300,5], 100, { unit:"%", when: runs }),
      coldFilm: range("Heat transfer, cold side", [25,300,5], 100, { unit:"%", when: runs }),
      push: range("Starting push", [0,300,5], 60, { unit:"rpm", when: runs }),
    },
    prompt: "Move Regenerator efficiency from zero to 100%. How does the heat supplied change? Compare efficiency with the Carnot limit.",
  },
  {
    name: "brayton", tab: "Brayton", title: "Brayton gas turbine", fluid: "Ideal air",
    line: "Follow air through the turbine cycle. Switch to Burner to see how the fuel and air ratio set the turbine inlet temperature.",
    phases: ["Compress", "Burn", "Expand", "Exhaust"], plots: ["ts", "pv", "potential", "lost"],
    calculate: brayton, pictures: { chart: (frame, plot) => frame.going && turbineCharts[plot] ? turbineCharts[plot](frame) : processPlot(frame,plot) },
    params: { mode: choice("Machine", [["loop","One loop"],["run","Run"]], "loop"),
      throttle: range("Fuel valve", [0,120,1], 30, { unit:"%", when:spins }),
      load: range("Generator load", [0,120,1], 10, { unit:"%", when:spins }),
      vane: choice("Guide vanes", [["auto","Follow the speed"],["open","Stay open"]], "auto", { when:spins }),
      guard: choice("Fuel limiter", [["on","On"],["off","Off"]], "on", { when:spins }),
      opening: range("Turbine nozzle area", [60,140,1], 100, { unit:"%", when:spins }),
      inertia: range("Shaft inertia", [5,60,1], 20, { unit:"kg·m²", when:spins }),
      blades: range("Blade limit", [1300,2200,25], 1700, { unit:"K", when:spins }),
      begin: choice("Begins", [["rest","At rest"],["running","Running"]], "rest", { when:spins }),
      ...air, excess: { ...excess, when: p => !spins(p) },
    },
    buttons: true, run: p => spins(p) && new TurbineRun(p), running: turbineRunning,
    prompt: "Raise the pressure ratio. Watch the compressor outlet narrow. How much of the turbine’s work now drives the compressor?",
  },
  {
    name: "combustion", tab: "Burner", compact: "Brayton burner", title: "Brayton burner", fluid: "Dry air", steady: true,
    line: "Burn methane or hydrogen in one kilogram of air. Increase the air ratio to dilute the fuel and lower the outlet temperature.",
    plots: ["products", "outlet", "ts", "potential", "lost"], calculate: brayton,
    pictures: { chart: (frame, plot) => plot === "products" ? productsChart(frame) : burnerChart(frame) },
    params: { ...air, fuel: { ...fuel, when: () => false }, turbine: { ...turbine, when: () => false } },
    prompt: "Switch fuels at the same air ratio. Compare carbon dioxide and water in the exhaust, then follow the hot gas through the turbine.",
  },
  {
    name: "ramjet", tab: "Ramjet", title: "Ramjet", fluid: "Ideal air", propulsion: true,
    line: "Flight supplies the compression. Follow air as it slows in the diffuser, heats in the burner and accelerates out of the nozzle.",
    phases: ["Flight", "Diffuser", "Burner", "Nozzle"], plots: ["energy", "pressure", "ts", "potential", "lost"],
    calculate: ramjet, pictures: { chart: ramjetChart },
    params: {
      mode: choice("Engine", [["parcel","One parcel"],["fly","Fly"]], "parcel"),
      mach: range("Flight Mach number", [1,4,.1], 2, { unit:"", when:standing }),
      heat: control("Burner heat", 0, 1200, 25, 800, "kJ/kg"),
      recovery: control("Inlet pressure recovery", 80, 100, 1, 95, "%"),
      release: range("Release Mach number", [.2,4,.05], .7, { unit:"", when:flies }),
      drag: range("Drag area / inlet area", [.1,1.5,.05], .7, { unit:"", when:flies }),
      mass: range("Mass", [100,1000,25], 250, { unit:"kg", when:flies }),
      nozzle: choice("Nozzle throat", [["adjusts","Adjusts"],["fixed","Fixed"]], "adjusts", { when:flies }),
      throat: range("Throat area / inlet area", [.3,1.5,.05], .8, { unit:"", when:p => flies(p) && p.nozzle==="fixed" }),
      liner: range("Burner wall limit", [1400,2600,50], 2200, { unit:"K", when:flies }),
    },
    buttons: true, run: p => flies(p) && new RamjetFlight(p), running: ramjetFlight,
    prompt: "Turn off the burner. Raise pressure recovery to 100%. What happens to the difference between flight and exhaust speeds?",
  },
  {
    name: "staged-combustion", tab: "Rocket", compact: "Staged rocket", title: "Staged-combustion rocket", fluid: "Methane and oxygen", propulsion: true,
    line: "The rocket carries its own oxygen. Hot gas drives the pumps through turbines, then enters the main chamber to finish burning.",
    phases: ["Pump", "Preburn", "Turbine", "Chamber"], plots: ["routing", "release", "potential"],
    calculate: staged, pictures: { chart: rocketChart },
    params: {
      variant: choice("Cycle", [["fuel","Fuel-rich"],["oxidiser","Oxidiser-rich"],["full","Full flow"]], "full"),
      crossfeed: control("Crossfeed per branch", 5, 30, 1, 10, "%"),
      feed: control("Total propellant flow", 1, 10, 1, 5, "kg/s"),
    },
    prompt: "Compare the three cycles at the same crossfeed. Which routes all the propellant through turbines? Switch to Heat to see where it burns.",
  },
  {
    name: "rankine", tab: "Rankine", title: "Rankine steam turbine", fluid: "Water",
    line: "Follow water through a steam power plant. Tap the boiler to see the water boil at constant temperature.",
    phases: ["Pump", "Boil", "Expand", "Condense"], plots: ["ts", "ph", "potential", "lost"],
    calculate: rankine, pictures: { chart: processPlot },
    params: {
      boiler: control("Boiling point", 160, 300, 5, 250, "°C"),
      condenser: control("Condensing point", 30, 60, 5, 40, "°C"),
      superheat: control("Steam superheat", 0, 200, 10, 100, "K"),
      turbine: control("Turbine efficiency", 70, 100, 1, 85, "%"),
    },
    prompt: "Set superheat to zero. Step to the turbine outlet, then increase superheat. How much liquid remains in the steam?",
  },
  {
    name: "refrigeration", tab: "Refrigeration", title: "Vapour compression", fluid: "R134a",
    line: "The same loop cools one space and warms another. Follow R134a through the compressor, condenser, valve and evaporator.",
    phases: ["Compress", "Condense", "Valve", "Evaporate"], plots: ["ph", "ts", "potential", "lost"],
    calculate: refrigeration, pictures: { chart: processPlot },
    params: {
      task: choice("Useful output", [["cooling","Refrigerator · cooling"],["heating","Heat pump · heating"]], "cooling"),
      evaporator: control("Evaporating point", -30, 10, 1, -10, "°C"),
      condenser: control("Condensing point", 25, 55, 1, 40, "°C"),
      compressor: control("Compressor efficiency", 60, 100, 1, 80, "%"),
    },
    prompt: "Try cooling and heating with the same settings. Why does the heating COP exceed the cooling COP by exactly one?",
  },
  {
    name: "vortex", tab: "Vortex tube", title: "Ranque–Hilsch vortex tube", fluid: "Dry air",
    line: "One stream of compressed air splits into hot and cold air with no moving rotor. Drag the valve left for more cold air or right for less.",
    phases: ["Inlet", "Swirl", "Hot end", "Cold core"], plots: ["outlets", "cooling", "ts", "potential", "lost"],
    calculate: vortex, pictures: { chart: separationChart },
    params: {
      split: control("Cold fraction by mass", 10, 90, 1, 50, "%"),
      inlet: control("Inlet temperature", 260, 360, 1, 300, "K"),
      pressure: control("Supply pressure (absolute)", 2, 10, .1, 6, "bar"),
      separation: control("Assumed separation", 0, 100, 1, 50, "%"),
    },
    prompt: "Reduce the cold fraction. The cold outlet gets colder, but does it remove more energy per kilogram of supplied air? Check Cooling.",
  },
];

return {systems};
})();
// js/lost-work.js
const module108 = (() => {
// Where a machine makes entropy, and the work that costs. A step that makes entropy S_made
// next to surroundings at T₀ loses T₀ S_made of the work that could have been had.
// Each account starts from what is put in and ends with what comes out. Fuel counts as work,
// because nearly all of its energy could have been work. The steps add up exactly.
const { outletsOf } = module105;

const R = .287, cp = 3.5*R;
const part = (name, lost, more) => ({ name, lost, ...more });
// What a stream of air could still do on its way to T₀ and 100 kPa, in kJ/kg.
const able = (T, T0, s) => cp*(T-T0)-T0*s;

function gasTurbine({ states:[a,b,c,d], heat, W }) {
  const T0 = a.T, made = (x,y) => T0*(y.s-x.s);
  // A turbine that slows down, or surges, lives on the shaft.
  return { T0, unit:"kJ/kg", given:W<0 ? [heat>0 ? "Fuel and shaft" : "Shaft",heat-W] : ["Fuel",heat], got:["Work",Math.max(0,W)],
    parts:[part("Compressor",made(a,b)),part("Burner",made(b,c)),part("Turbine",made(c,d)),part("Exhaust",able(d.T,T0,d.s-a.s))] };
}
function jet({ states:[flight,,slow,burnt,exit], heat, thrust }) {
  const T0 = flight.T, made = (x,y) => T0*(y.s-x.s), push = flight.speed*thrust/1000;
  // Seen from the air that stood still, the jet runs off with this much.
  const wake = thrust**2/2000;
  return { T0, unit:"kJ/kg", given:push<0 ? [heat ? "Fuel and drag" : "Drag",heat-push] : ["Fuel",heat], got:["Thrust",Math.max(0,push)],
    parts:[part("Flight",0),part("Diffuser",made(flight,slow)),part("Burner",made(slow,burnt)),part("Jet",wake+able(exit.T,T0,exit.s-flight.s))] };
}
function steam({ states:[a,b,c,d], heat, rejected, W }) {
  const T0 = 298.15, made = (x,y) => T0*(y.s-x.s);
  return { T0, unit:"kJ/kg", given:["Fuel",heat], got:["Work",W],
    parts:[part("Pump",made(a,b)),part("Boiler",made(b,c)),part("Turbine",made(c,d)),part("Condenser",rejected-T0*(d.s-a.s))] };
}
// A refrigerator stands in a room at 25 °C and keeps a space as cold as its evaporator. A
// heat pump takes heat from outdoors, as cold as its evaporator, and warms a room that is as
// hot as its condenser.
function cooler({ states:[a,b,c,d], heat, rejected, W }, heating) {
  const cold = a.T, warm = c.T, T0 = heating ? cold : 298.15, made = (x,y) => T0*(y.s-x.s);
  return { T0, unit:"kJ/kg", given:["Work",-W], got:heating ? ["Warmth",rejected*(1-T0/warm)] : ["Cold",heat*(T0/cold-1)],
    parts:[part("Compressor",made(a,b)),part("Condenser",heating ? T0*(rejected/warm-(b.s-c.s)) : rejected-T0*(b.s-c.s)),part("Valve",made(c,d)),part("Evaporator",0)] };
}
function tube(path) {
  const T0 = 300, f = path.fraction, { inlet, hot, cold } = outletsOf(path), worth = (T,it) => able(T,T0,it.s);
  return { T0, unit:"kJ/kg", given:["Compressed air",worth(path.inlet,inlet)], got:["Cold air",f*worth(path.cold,cold)],
    parts:[part("Inlet",0),part("Swirl",T0*path.entropy),part("Hot air",(1-f)*worth(path.hot,hot),{ kept:true }),part("Core",0)] };
}
// One cylinder over two turns, in J. Its air takes in fresh air at 300 K and 100 kPa.
function cylinder(path) {
  const T0 = 300, mass = path.at(2).P*path.at(2).V/(R*path.at(2).T)/1e3, kept = 100*path.clearance/(R*path.residual)/1e3;
  const s = ({ T, P }) => 1e3*(cp*Math.log(T/T0)-R*Math.log(P/100)), [a,b,c] = [1,2].map(t => mass*s(path.at(t))).concat(mass*s({ T:path.residual, P:100 }));
  const fill = T0*(a-kept*s({ T:path.residual, P:100 })), early = T0*(b-a), late = T0*(c-b);
  return { T0, unit:"J", given:["Fuel",path.heat], got:["Work",path.W],
    parts:[part("Intake",fill),part("Compress",early),part("Power",late),part("Exhaust",path.heat-path.W-fill-early-late)] };
}
function piston({ states:[a,,b,c], heat, W }) {
  const T0 = a.T, gas = 8.31446261815324*a.n, made = T0*gas*(2.5*Math.log(c.T/a.T));
  return { T0, unit:"J", given:["Fuel",heat], got:["Work",W], parts:[part("Compress",0),part("Heat in",made),part("Expand",0),part("Heat out",heat-W-made)] };
}
const perfect = ({ W, states }) => ({ T0:Math.min(...states.map(s => s.T)), unit:"J", given:[W<0 ? "Work" : "Work in the heat",Math.abs(W)], got:[W<0 ? "Moves heat" : "Work",Math.abs(W)],
  parts:["Hot","Expand","Cold","Compress"].map(name => part(name,0)) });

/** What goes in, what comes out, and what each of the four steps loses. */
function lostWork(path, { heating = false } = {}) {
  const it = { brayton:gasTurbine, ramjet:jet, rankine:steam, refrigeration:p => cooler(p,heating), vortex:tube, petrol:cylinder }[path.cycle]
    ?? (path.inertia ? piston : path.clearance ? cylinder : perfect);
  const account = it(path), lost = account.parts.reduce((sum,part) => sum+(part.kept ? 0 : part.lost),0);
  return { ...account, lost, made:lost/account.T0 };
}

return {lostWork};
})();
// labs/lost-plot.js
const module109 = (() => {
// Where a machine loses work: a band that starts with what goes in, and gets thinner at
// every step that makes entropy.
const { lostWork } = module108;
const { noteTable } = module9;

const ink = "var(--ink)", soft = "var(--soft)", warm = "var(--accent)", cool = "var(--blue)";
const round = x => Number(x.toFixed(2)), show = (x,digits = 1) => (Math.abs(x)<.05 ? 0 : x).toFixed(digits).replace("-","−");
const text = (x,y,value,anchor = "middle",more = "") => `<text x="${x}" y="${y}" text-anchor="${anchor}" ${more}>${value}</text>`;
const start = 14, end = 496, top = 74, thick = 96, columns = [110,212,314,416], foot = 226;

function lostPlot({ path, leg, t, still, heating, kept, keptHeating }) {
  // What a kept run lost stands under what this one loses.
  const then = kept ? lostWork(kept,{ heating:keptHeating }) : null, it = lostWork(path,{ heating }), [given,all] = it.given, [got,out] = it.got, size = x => all>1e-9 ? thick*Math.max(0,x)/all : 0;
  const share = x => all>1e-9 ? Math.round(100*x/all)+"%" : "0%", on = still ?? (t<4 ? leg : -1);
  noteTable(() => ({ columns:["step",`Work lost (${it.unit})`,`Entropy made (${it.unit}/K)`],
    rows:[[given,all,""],...it.parts.map(({ name, lost, kept }) => [name,lost,kept ? 0 : lost/it.T0]),[got,out,""]] }));
  // Each loss leaves from the lower edge of the band, as wide as it is large.
  let low = top+thick;
  const falls = it.parts.map(({ name, lost, kept },i) => {
    const w = size(lost), x = columns[i], under = low, colour = kept ? warm : cool, active = i===on;
    low -= w;
    const bend = 14, a = round(x-w/2), b = round(x+w/2);
    const body = w>.3 ? `<path class="lost-part" d="M${round(a-bend)} ${round(low)}H${round(b-2)}Q${b} ${round(low)} ${b} ${round(low+bend)}V${foot-9}L${x} ${foot}L${a} ${foot-9}V${round(under+bend)}Q${a} ${round(under)} ${round(a-bend)} ${round(under)}Z" fill="${colour}" fill-opacity="${active ? .95 : .6}"/>` : "";
    return { body, words:`<g font-weight="${active ? 600 : 400}">${text(x,foot+20,name,"middle",`font-size="15" fill="${active ? ink : "currentColor"}"`)}${text(x,foot+40,show(lost),"middle",`font-size="17" fill="${w>.3 ? colour : soft}"`)}${text(x,foot+58,then ? "was "+show(then.parts[i].lost) : share(lost),"middle",`font-size="14" fill="${soft}"${then ? ' class="kept-curve"' : ""}`)}</g>` };
  });
  // The upper edge is straight, and the lower edge has a step at each loss.
  let y = top+thick, edge = `M${start} ${top}H${end-12}L${end} ${round(top+size(out)/2)}L${end-12} ${round(top+size(out))}`;
  const steps = it.parts.map(({ lost },i) => { const before = y; y -= size(lost); return [round(columns[i]-size(lost)/2-14),round(before),round(y)]; });
  for (const [x,before,after] of steps.reverse()) edge += `H${x}${before===after ? "" : `V${before}`}`;
  const band = all>1e-9 ? `<path class="work-band" d="${edge}H${start}Z" fill="${warm}" fill-opacity=".85"/>` : text(255,top+50,"Nothing goes in, and nothing is lost","middle",`font-size="17" fill="${soft}"`);
  return `<g fill="currentColor"><g font-size="17" font-weight="500" fill="${ink}">${text(start,22,given,"start")}${text(end,22,got,"end")}</g>
    <g font-size="19" font-weight="600" fill="${ink}">${text(start,46,`${show(all)} ${it.unit}`,"start")}${text(end,46,`${show(out)} ${it.unit} · ${share(out)}`,"end")}</g>${then ? `<g class="kept-curve" font-size="14" fill="${soft}">${text(start,65,`was ${show(then.given[1])}`,"start")}${text(end,65,`was ${show(then.got[1])} · ${then.given[1]>1e-9 ? Math.round(100*then.got[1]/then.given[1]) : 0}%`,"end")}</g>` : ""}
    ${band}${falls.map(f => f.body).join("")}${falls.map(f => f.words).join("")}
    ${text(start,306,`Lost ${show(it.lost)} ${it.unit} = ${show(it.T0,0)} K × ${(it.unit==="J" || it.made>=10 ? it.made : it.made).toFixed(3)} ${it.unit==="J" ? "J/K" : "kJ/(kg·K)"} of new entropy`,"start",`font-size="15" fill="${soft}"`)}</g>`;
}

return {lostPlot};
})();
// labs/energy-ui.js
const module110 = (() => {
// The energy, entropy and lost work plots that the engine labs share: which lab has which,
// and the equation, the legend and the question that go with each.
const { statePlot, energies } = module106;
const { lostPlot } = module109;
const { energiesOf, counted } = module105;
const { lostWork } = module108;

const shared = ["potential","lost"];
// The labs whose own plots have no temperature against entropy.
const warmth = new Set(["four-stroke","combustion","ramjet","vortex"]);
const sharedPlot = (lab, plot) => lab!=="stirling" && (shared.includes(plot) || plot==="ts" && warmth.has(lab));
// The burner has no timeline, so its plots show the air as it leaves.
const still = lab => lab==="combustion" ? 2 : undefined;
const heating = params => params?.task==="heating";

/** The plots of a lab, with the shared ones drawn here and the others by the lab itself. */
const withEnergies = (lab, own) => lab==="stirling" ? own : (frame, plot) => !sharedPlot(lab,plot) ? own(frame,plot)
  : plot==="lost" ? lostPlot({ ...frame, still:still(lab)===undefined ? undefined : 1, heating:heating(frame.params), keptHeating:heating(frame.keptParams) })
  : statePlot({ ...frame, still:still(lab) }, plot==="ts" ? "t" : frame.potential ?? "f");

const fixed = (x, digits = 1) => (Number(x.toFixed(digits)) || 0).toFixed(digits).replace("-","−"), signed = x => x<0 ? "("+fixed(x)+")" : fixed(x);
function energyMath(lab, { path, gas, t, potential:which = "f" }, params, plot) {
  if (plot==="lost") {
    // The account can be for the whole cylinder where the plots are for a kilogram.
    const it = lostWork(path,{ heating:heating(params) }), energy = it.unit, entropy = energy==="J" ? "J/K" : "kJ/(kg·K)";
    return { equation:"<var>W<sub>lost</sub></var> = <var>T<sub>0</sub>S<sub>made</sub></var>",
      substitution:`<span>${fixed(it.T0,2)} K × ${fixed(it.made,3)} ${entropy}</span> <strong>≈ ${fixed(it.lost)} ${energy}</strong>`,
      readings:[["T₀",lab==="carnot" || heating(params) ? "Cold side" : "Outside",fixed(it.T0,2),"K"],["S","Entropy made",fixed(it.made,3),entropy],["Wᵢₙ","Goes in",fixed(it.given[1]),energy],["W","Comes out",fixed(it.got[1]),energy],["Wₗ","Lost",fixed(it.lost),energy]] };
  }
  const { energy, entropy } = counted(path), at = still(lab) ?? t, it = energiesOf(still(lab)===undefined ? gas : path.at(at),path,at), { u, h, f, g, ts, pv } = it;
  const [equation,sum,result] = { f:["<var>F</var> = <var>U</var> − <var>TS</var>",`${signed(u)} − ${signed(ts)}`,f], u:["<var>U</var> = <var>H</var> − <var>PV</var>",`${signed(h)} − ${signed(pv)}`,u],
    h:["<var>H</var> = <var>U</var> + <var>PV</var>",`${signed(u)} + ${signed(pv)}`,h], g:["<var>G</var> = <var>H</var> − <var>TS</var>",`${signed(h)} − ${signed(ts)}`,g] }[which];
  return { equation, substitution:`<span>${sum}</span> <strong>≈ ${fixed(result)} ${energy}</strong>`,
    readings:[["T","Temperature",fixed(it.T),"K"],["S","Entropy",fixed(it.s,3),entropy],["U","Internal",fixed(u),energy],["PV","Flow work",fixed(pv),energy],["TS","Bound",fixed(ts),energy]] };
}

// `key(kind, words)` is the page's own.
function energyKeys(lab, path, plot, key) {
  if (plot==="lost") return key("","Could still be work")+key("cold","Lost for good");
  if (lab==="vortex") return key("","Hot outlet")+key("cold","Cold outlet")+"Both leave at once";
  if (lab==="staged-combustion") return key("","Burning")+"Gases at 298 K and 1 bar";
  return key("","Heat in")+(lab==="four-stroke" || lab==="ramjet" ? "" : key("cold","Heat out"))+key("grey","No heat")+(path.dome ? key("boundary","Saturation") : "");
}
const lostQuestion = {
  carnot:"Every step is zero, because this engine makes no entropy. What does a real one have to do that this one does not?",
  engines:"Raise the compression ratio. Which of the two losses shrinks?",
  "four-stroke":"Advance the spark, then retard it. Where does the lost work go: into the burn or into the exhaust?",
  brayton:"Raise the pressure ratio. The exhaust loses less. What happens to the burner?",
  combustion:"Use less air, so that it gets hotter. Does burning lose more of the fuel's work, or less?",
  ramjet:"Fly faster. Which loss shrinks most?",
  rankine:"Most is lost in the boiler, where a hot flame warms cooler water. Raise the boiler temperature and watch that band.",
  refrigeration:"Which part wastes the most work? Bring the two temperatures closer and look again.",
  vortex:"Nearly everything is lost in the swirl. Raise the separation: how much more does the cold air keep?",
};
const energyQuestion = (which, dome) => ({ f:"F is the part of the energy that could become work at a fixed temperature. Where does it fall fastest?", u:"U of a gas follows its temperature alone. Where does it stay level?",
  h:"H counts the work of pushing the gas through as well. How far apart are the ends of each step?", g:dome ? "Where does G stay level? There the fluid boils or condenses at a fixed temperature and pressure." : "Heating a gas at a fixed pressure lowers G, and squeezing it raises G. Which steps do that here?" })[which];

return {sharedPlot, withEnergies, energyMath, energyKeys, lostQuestion, energyQuestion};
})();
// labs/slider-crank.js
const module111 = (() => {
// Drawing coordinates are x across the bore, y along the crankshaft and
// h down from the cylinder head end of the page (world z = −h).
const mechanism = {
  radius: 35, rod: 122.5, axis: 230, crownDepth: 18, skirt: 10,
  bore: 35, wall: 6, barrelEnd: 164, pistonRadius: 34, skirtOpening: 26, crownThickness: 8,
  smallEye: 7, bigEye: 10, halfWidth: 4, pinRadius: 5, webRadius: 8,
  webInner: 6, webOuter: 12, bearing: 27, bush: 5,
  wheelY: -50, wheelRadius: 55, bed: 288,
};
const { radius, rod, axis, crownDepth } = mechanism;
const topCrown = axis - radius - rod - crownDepth;

// The place on the path at which the crank is at an angle, in radians. Where the crank
// waits for the heat, a hand that turns the wheel goes straight past.
function timeOfAngle(path, angle) {
  const first = path.at(0).angle, turn = 2*Math.PI, wanted = first+((angle-first)%turn+turn)%turn;
  let lo = 0, hi = path.kinds.length;
  for (let i=0;i<40;i++) { const mid = (lo+hi)/2; if (path.at(mid).angle<wanted) lo = mid; else hi = mid; }
  return hi;
}

function sliderCrank(angle, compression) {
  const x = -radius * Math.sin(angle), h = axis + radius * Math.cos(angle);
  const wrist = h - Math.sqrt(rod ** 2 - x ** 2);
  const crown = wrist - crownDepth;
  const roof = topCrown - 2 * radius / (compression - 1);
  return { x, h, wrist, crown, roof };
}

return {mechanism, topCrown, timeOfAngle, sliderCrank};
})();
// labs/solid.js
const module112 = (() => {
const { hull, round, ink, soft, paper, wall, hot, samples } = module8;

// Solid parts for the views that turn: walls with a thickness, cut open towards the
// reader, blades, pipes and flames. Each is a few flat faces, with a lit and a shaded
// side and its hidden edges left out. See docs/solid-parts.md.
const turn = 2*Math.PI, rad = Math.PI/180;
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a => { const n = Math.hypot(...a); return a.map(x => x/n); };
const sum = (...terms) => [0,1,2].map(i => terms.reduce((s,[k,v]) => s+k*v[i],0));
const axes = [[1,0,0],[0,1,0],[0,0,1]];
const glow = "#fff1d6";

// A smooth outline through some points [[along,radius],…], without overshoot.
function smooth(points, parts=4) {
  const slope = points.slice(1).map(([x,y],i) => (y-points[i][1])/(x-points[i][0]));
  const at = points.map((_,i) => i===0 ? slope[0] : i===points.length-1 ? slope.at(-1) : slope[i-1]*slope[i]<=0 ? 0 : 2*slope[i-1]*slope[i]/(slope[i-1]+slope[i]));
  return [points[0],...points.slice(1).flatMap(([b,y],i) => { const [a,x] = points[i], h = b-a, flat = Math.abs(slope[i])+Math.abs(at[i])+Math.abs(at[i+1])<1e-9;
    return flat ? [[b,y]] : samples(parts,t => [a+t*h,x*(1+2*t)*(1-t)**2+h*at[i]*t*(1-t)**2+y*t*t*(3-2*t)-h*at[i+1]*t*t*(1-t)]).slice(1); })];
}
// What stays the same while a machine runs is drawn once for each view of it.
const kept = new Map();
function keep(name, draw) {
  let svg = kept.get(name);
  if (svg===undefined) svg = draw(); else kept.delete(name);
  kept.set(name,svg);
  if (kept.size>240) kept.delete(kept.keys().next().value);
  return svg;
}
// A closed curve through points on the page.
const curve = pts => { const mid = pts.map(([x,y],i) => { const [u,v] = pts[(i+1)%pts.length]; return [(x+u)/2,(y+v)/2]; }), w = p => p.map(round).join(" ");
  return "M"+w(mid.at(-1))+pts.map((p,i) => "Q"+w(p)+" "+w(mid[i])).join("")+"Z"; };

// The tone of a face by how much it turns to the light, which comes from the upper left
// behind the reader. Black and white over the colour keep the sides right in both themes.
const tones = [["#fff",.3],["#fff",.13],null,["#000",.13],["#000",.27]];
const toneOf = light => light>.93 ? 0 : light>.66 ? 1 : light>.4 ? 2 : light>.12 ? 3 : 4;
const over = (d,k) => tones[k] ? `<path d="${d}" fill="${tones[k][0]}" fill-opacity="${tones[k][1]}"/>` : "";

function solid(c) {
  const view = JSON.stringify([[0,0,0],[100,0,0],[0,100,0],[0,0,100]].map(c.pt));
  const light = unit(sum([-.42,c.right],[-.68,c.down],[.72,c.eye]));
  const at = p => c.pt(p).map(x => Math.round(10*x)/10).join(" ");
  const path = (pts,close="Z") => "M"+pts.map(at).join("L")+close;
  const lit = n => Math.max(0,dot(n,light));
  const faces = (p,n) => dot(c.toward(p),n)>0;
  const edge = (d,tone=ink,width=1.5) => d && `<path d="${d}" fill="none" stroke="${tone}" stroke-width="${width}"/>`;

  // The directions round an axis. Angle 0 faces the reader, and 90° is the upper side,
  // or the right where the axis stands upright.
  function frame(axis) {
    const u = Array.isArray(axis) ? unit(axis) : axes[axis];
    const across = sum([1,c.eye],[-dot(c.eye,u),u]), end = Math.hypot(...across)<.02;
    const p = unit(end ? cross(u,Math.abs(u[2])<.9 ? axes[2] : axes[0]) : across);
    let q = cross(u,p);
    const up = -dot(q,c.down), right = dot(q,c.right);
    if (Math.abs(up)>.16 ? up<0 : right<0) q = q.map(x => -x);
    return { u, p, q };
  }

  // A body turned on an axis, from its outline [[along,radius],…]. `inner` is the outline
  // of its bore, and `cut` the angles in degrees between which it is open. What is behind
  // the things inside comes in `back`, and what is before them in `front`.
  // `moving: "along"` is for a body that only changes place. Without perspective its picture
  // is then the same one, moved over the page.
  const lathe = o => {
    if (o.moving==="along" && c.parallel) {
      const { back, front } = keep(view+JSON.stringify({ ...o, at:0 }),() => cut({ ...o, at:[0,0,0] })), [x,y] = c.pt(o.at), [u,v] = c.pt([0,0,0]), move = svg => svg && `<g transform="translate(${round(x-u)} ${round(y-v)})">${svg}</g>`;
      return { back:move(back), front:move(front) };
    }
    return o.moving ? cut(o) : keep(view+JSON.stringify(o),() => cut(o));
  };
  function cut({ at:o, axis, outer, inner, cut:open, body=wall, inside=body, section="var(--edge)", tint, tone=ink, width=1.5, seam=tone, ends=[true,true] }) {
    const { u, p, q } = frame(axis), parts = { back:[], front:[] };
    // A thin part looks round with fewer corners.
    const steps = outer.every(([,r]) => r<12) ? 18 : 36;
    const spot = (s,r,a) => sum([1,o],[s,u],[r*Math.cos(a),p],[r*Math.sin(a),q]);
    // The outline in stretches without a sharp bend. Each has one shape for a tone.
    function stretches(list, kind, sign) {
      const pieces = list.slice(1).map(([b,R],i) => { const [a,r] = list[i], n = Math.hypot(b-a,R-r); return n<1e-6 ? null : { a, r, b, R, n, along:-sign*(R-r)/n, out:sign*(b-a)/n }; }).filter(Boolean), out = [];
      for (const it of pieces) {
        const last = out.at(-1)?.at(-1);
        if (last && last.along*it.along+last.out*it.out>.955) out.at(-1).push(it); else out.push([it]);
      }
      return out.map(pieces => ({ kind, pieces }));
    }
    const walls = stretches(outer,"outer",1);
    if (inner) {
      walls.push(...stretches(inner,"inner",-1));
      for (const [[a,R],[b,r],sign,shown] of [[outer[0],inner[0],1,ends[0]],[outer.at(-1),inner.at(-1),-1,ends[1]]]) if (shown && R-r>.01) walls.push(...stretches(sign>0 ? [[b,r],[a,R]] : [[a,R],[b,r]],"rim",1));
    }
    for (const { kind, pieces } of walls) {
      const fin = kind==="outer" && pieces!==walls[0].pieces && pieces.every(it => Math.abs(it.out)<.3) && !!inner, bore = kind==="inner", middle = bore ? Math.PI : 0;
      const rings = [[pieces[0].a,pieces[0].r,pieces[0]],...pieces.map((it,i) => [it.b,it.R,it,pieces[i+1]])];
      // How far round each ring the surface still faces the reader, from its middle.
      const limits = rings.map(([s,r,one,two=one]) => {
        const to = c.toward(spot(s,0,0)), along = (one.along+two.along)/2, out = (one.out+two.out)/2*(bore ? -1 : 1);
        const A = out*dot(to,p), B = along*dot(to,u);
        const limit = A<1e-9 ? (B>0 ? Math.PI : 0) : Math.acos(Math.max(-1,Math.min(1,-B/A)));
        // The far side of a fin is behind the body that carries it.
        return fin ? Math.min(limit,1.62) : limit;
      });
      const total = pieces.reduce((n,it) => n+it.n,0), along = pieces.reduce((n,it) => n+it.along*it.n,0)/total, out = pieces.reduce((n,it) => n+it.out*it.n,0)/total;
      const gap = open?.map(a => a*rad), spans = !open ? [[-Math.PI,Math.PI]] : bore ? [[gap[1]-Math.PI,gap[0]+Math.PI]] : [[-Math.PI,gap[0]],[gap[1],Math.PI]];
      let svg = "";
      for (const [lo,hi] of spans) {
        const left = k => Math.max(lo,-limits[k]), right = k => Math.min(hi,limits[k]);
        if (!rings.some((_,k) => right(k)-left(k)>1e-3)) continue;
        const clip = (a,b,k) => { const l = Math.min(Math.max(a,left(k)),Math.max(left(k),right(k))), r = Math.max(Math.min(b,right(k)),l); return [l,r]; };
        const arc = (k,a,b) => { const [l,r] = clip(a,b,k), n = Math.max(1,Math.ceil((r-l)/turn*steps)); return samples(n,f => spot(rings[k][0],rings[k][1],middle+l+f*(r-l))); };
        const side = (b,which) => rings.map(([s,r],k) => spot(s,r,middle+clip(b,b,k)[which]));
        const n = rings.length-1, shape = (a,b) => path([...arc(0,a,b),...side(b,1).slice(1,-1),...arc(n,a,b).reverse(),...side(a,0).slice(1,-1).reverse()]);
        const all = shape(lo,hi);
        svg += `<path d="${all}" fill="${bore ? inside : body}"/>`+(tint ? `<path d="${all}" fill="${tint[0]}" fill-opacity="${tint[1]}"/>` : "");
        const tones = samples(steps,f => -Math.PI+f*turn).slice(1).map(a => { const m = middle+a-turn/steps/2; return Math.min(4,toneOf(lit(sum([out*Math.cos(m),p],[out*Math.sin(m),q],[along,u])))+(bore ? 1 : 0)); });
        const widest = [Math.min(...rings.map((_,k) => left(k))),Math.max(...rings.map((_,k) => right(k)))];
        for (let i=0;i<steps;) { const from = i; while (i<steps && tones[i]===tones[from]) i++; const a = -Math.PI+from/steps*turn, b = -Math.PI+i/steps*turn; if (b>widest[0] && a<widest[1]) svg += over(shape(Math.max(a,lo),Math.min(b,hi)),tones[from]); }
        const line = (d,colour,w) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${round(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
        const closed = widest[1]-widest[0]>turn-1e-3, w = bore ? width*.7 : width;
        if (!closed && out) svg += line(path(side(lo,0),"")+path(side(hi,1),""),tone,w);
        svg += line([0,n].filter(k => rings[k][1]>.01 && (ends[k ? 1 : 0] || rings[k][0]!==(k ? outer.at(-1) : outer[0])[0]) && right(k)-left(k)>1e-3).map(k => path(arc(k,lo,hi),"")).join("") || "M0 0",seam,w);
      }
      if (svg) parts[bore ? "back" : "front"].push([(rings[0][0]+rings.at(-1)[0])/2*dot(c.eye,u)+(kind==="rim" ? .5 : 0),svg]);
    }
    if (open && inner) for (const [a,sign] of [[open[0]*rad,1],[open[1]*rad,-1]]) {
      const n = sum([-sign*Math.sin(a),p],[sign*Math.cos(a),q]), [s,r] = outer[0];
      if (!faces(spot(s,r,a),n)) continue;
      const d = path([...outer.map(([s,r]) => spot(s,r,a)),...[...inner].reverse().map(([s,r]) => spot(s,r,a))]);
      parts[Math.cos(a)>0 ? "front" : "back"].push([1e6,`<path d="${d}" fill="${section}" stroke="${tone}" stroke-width="${width}" stroke-linejoin="round"/>`]);
    }
    const join = list => list.sort((a,b) => a[0]-b[0]).map(x => x[1]).join("");
    return { back:join(parts.back), front:join(parts.front), spot, u, p, q };
  }
  // A solid of the same kind without a bore, in one piece.
  const turned = o => { const { back, front } = lathe(o); return back+front; };
  const rod = (a,b,r,o={}) => { const d = b.map((x,i) => x-a[i]), n = Math.hypot(...d); return turned({ at:a, axis:d, outer:[[0,0],[0,r],[n,r],[n,0]], ...o }); };

  // Rows of blades on a hub. `rows` are { s, root, tip, count, chord, twist }.
  // What lies behind the hub is drawn before it.
  function rotor({ at:o, axis, rows, hub, angle=0, blade=wall, body=wall, tone=ink }) {
    const { u, p, q } = frame(axis), list = [], facing = dot(c.eye,u);
    // The blades keep their own angle when the camera turns.
    const fixed = Math.atan2(dot(q,reference(u)),dot(p,reference(u))), way = dot(cross(p,q),u)>0 ? 1 : -1;
    for (const { s, root, tip, count=12, chord=7, twist=.5, still=false, tint } of rows) for (let i=0;i<count;i++) {
      const a = fixed+way*((still ? 0 : angle)+(i/count+(s*.013)%1)*turn), lean = twist*way;
      const spot = (x,r,b) => sum([1,o],[s+x,u],[r*Math.cos(b),p],[r*Math.sin(b),q]);
      const half = chord/2, k = r => lean*chord*.5/Math.max(r,1e-6);
      const pts = [spot(-half,root,a-k(root)*.5),spot(half,root,a+k(root)*.5),spot(half*.7,tip,a+k(tip)*.9),spot(-half*.7,tip,a-k(tip)*.9)];
      const n = unit(cross(sum([1,pts[1]],[-1,pts[0]]),sum([1,pts[3]],[-1,pts[0]]))), face = dot(n,c.eye)>0 ? n : n.map(x => -x);
      const d = path(pts);
      list.push([Math.cos(a)*(root+tip)/2*Math.hypot(...sum([1,c.eye],[-facing,u]))+s*facing,`<path d="${d}" fill="${blade}" stroke="${tone}" stroke-width=".9"/>${over(d,toneOf(lit(face)))}${tint?.[1] ? `<path d="${d}" fill="${tint[0]}" fill-opacity="${round(tint[1])}"/>` : ""}`]);
    }
    // The hub is cut at each row, so that a row further along can hide it.
    if (hub) hub.slice(1).forEach(([s,r],i) => { const [a,R] = hub[i]; list.push([(a+s)/2*facing,turned({ at:o, axis, outer:[...(i ? [] : [[a,0]]),[a,R],[s,r],...(i===hub.length-2 ? [[s,0]] : [])], body, tone, width:1.1 })]); });
    return list.sort((a,b) => a[0]-b[0]).map(x => x[1]).join("");
  }
  const reference = u => Math.abs(u[2])<.9 ? axes[2] : axes[0];

  // A pipe along some points, with its corners rounded and what flows in it.
  function rounded(given, r=12) {
    const points = given.filter((p,i) => !i || p.some((x,k) => x!==given[i-1][k])), out = [points[0]];
    for (let i=1;i<points.length-1;i++) {
      const [a,b,d] = points.slice(i-1,i+2), toA = sum([1,a],[-1,b]), toD = sum([1,d],[-1,b]), la = Math.hypot(...toA), ld = Math.hypot(...toD), k = Math.min(r,la/2,ld/2);
      const p = sum([1,b],[k/la,toA]), q = sum([1,b],[k/ld,toD]);
      for (let j=0;j<=5;j++) { const f = j/5; out.push(sum([(1-f)**2,p],[2*f*(1-f),b],[f*f,q])); }
    }
    return [...out,points.at(-1)];
  }
  function pipe(points, { tone, width=10, t=0, flow=3, corner=14, body=paper, fill=.3 }={}) {
    const k = c.zoom(), w = width*k, d = keep(view+JSON.stringify([points,corner]),() => path(rounded(points,corner),""));
    const draw = (stroke,width,more="") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${round(width)}" ${more}/>`;
    return `<g class="solid-pipe">${draw(ink,w)}${draw(body,w-2.8)}${draw(tone,w-2.8,`opacity="${fill}"`)}${flow ? draw(tone,flow,`stroke-dasharray="3 12" stroke-dashoffset="${round(-60*t)}"`) : ""}</g>`;
  }
  // A flame or a jet on an axis: tongues that wave with time, the core brighter.
  // `reach` is its length, `r` its greatest radius, and `tail` how wide it ends.
  function flame({ at:o, axis, reach, r, t=0, tone=hot, tail=0, peak=.3, name="plant-flame", core=true }) {
    const u = Array.isArray(axis) ? unit(axis) : axes[axis], { q } = frame(axis);
    const shape = (long,wide,phase) => {
      const half = side => samples(11,f => {
        const body = f<peak ? Math.sin(f/peak*Math.PI/2)**.8 : tail+(1-tail)*Math.cos((f-peak)/(1-peak)*Math.PI/2);
        const wave = f>peak ? .2*(f-peak)*Math.sin(8*f-14*Math.PI*t+phase+2*side) : 0;
        return sum([1,o],[f*long*reach,u],[side*r*wide*(body+wave)+r*.5*wave,q]);
      });
      return curve([...half(1),...half(-1).reverse().slice(1)].map(c.pt));
    };
    return `<g class="${name}"><path d="${shape(1,1,0)}" fill="${tone}" fill-opacity=".55"/><path d="${shape(.8,.72,1)}" fill="${tone}"/>${core ? `<path d="${shape(.52,.4,2)}" fill="${glow}"/>` : ""}</g>`;
  }
  // A box between two corners, with the three faces that show.
  function box(a,b,{ body=wall, tone=ink, width=1.4, open=[] }={}) {
    const out = [];
    for (let i=0;i<3;i++) for (const side of [a,b]) {
      const n = [0,0,0]; n[i] = side===b ? 1 : -1;
      const name = "xyz"[i]+(side===b ? "+" : "-"), mid = a.map((v,k) => k===i ? side[k] : (v+b[k])/2);
      if (open.includes(name) || !faces(mid,n)) continue;
      const [j,k] = [0,1,2].filter(x => x!==i), pts = [[a,a],[b,a],[b,b],[a,b]].map(([p,q]) => { const v = [0,0,0]; v[i] = side[i]; v[j] = p[j]; v[k] = q[k]; return v; });
      const d = path(pts);
      out.push(`<path d="${d}" fill="${body}" stroke="${tone}" stroke-width="${width}" stroke-linejoin="round"/>${over(d,toneOf(lit(n)))}`);
    }
    return out.join("");
  }
  // A flat shape with a thickness: its outline, and how far the other face is from it.
  function plate(outline, by, { body=wall, tone=ink, width=1.4 }={}) {
    const n = unit(by), far = outline.map(p => sum([1,p],[1,by])), front = faces(far[0],n), [near,back] = front ? [far,outline] : [outline,far], out = front ? n : n.map(x => -x);
    let area = 0;
    outline.forEach((p,i) => { area += dot(n,cross(p,outline[(i+1)%outline.length])); });
    const sides = outline.map((p,i) => { const e = sum([1,outline[(i+1)%outline.length]],[-1,p]), m = cross(e,n).map(x => x*Math.sign(area)), long = Math.hypot(...m); if (long<1e-6 || !faces(p,m)) return ""; const j = (i+1)%outline.length, d = path([near[i],near[j],back[j],back[i]]); return `<path d="${d}" fill="${body}" stroke="${tone}" stroke-width="${width}" stroke-linejoin="round"/>${over(d,Math.min(4,toneOf(lit(unit(m)))+1))}`; }).join("");
    const d = path(near);
    return `${sides}<path d="${d}" fill="${body}" stroke="${tone}" stroke-width="${width}" stroke-linejoin="round"/>${over(d,toneOf(lit(out)))}`;
  }
  // A part that can be pressed to go to its stage of the process.
  const pick = (leg, body) => `<g class="plant-unit" data-leg="${leg}" style="cursor:pointer">${body}</g>`;
  // The same for a stretch of a long body, which shows nothing itself.
  const reach = (leg, axis, ...ends) => pick(leg,`<path d="M${hull(ends.flatMap(([s,r]) => samples(16,f => { const { u, p, q } = frame(axis), a = f*turn; return c.pt(sum([s,u],[r*Math.cos(a),p],[r*Math.sin(a),q])); }))).map(p => p.map(Math.round).join(" ")).join("L")}Z" fill="transparent"/>`);
  // The same over a whole part, between two corners. Put it over the picture, so that a
  // gap between two pieces of the part can be pressed too.
  const cover = (leg, a, b, name="") => `<g class="plant-unit ${name}" data-leg="${leg}" style="cursor:pointer"><path d="M${hull([0,1,2,3,4,5,6,7].map(i => c.pt([0,1,2].map(k => (i>>k&1 ? b : a)[k])))).map(p => p.map(Math.round).join(" ")).join("L")}Z" fill="transparent"/></g>`;
  return { plate, pick, cover, reach, lathe, turned, rod, rotor, pipe, flame, box, path, frame, rounded };
}

// Names beside the picture, each with a line to its part. They keep to the two rows
// over and under it and the two columns beside it, in the order of their parts, so that
// no line crosses another, and make room for each other.
const wide = (text,size) => .55*size*String(text).length;
function callouts(c, items, { active, left=8, right=502, size=18, rows={ top:20, bottom:303 } }={}) {
  const word = (x,y,text,tone,size,anchor) => `<text x="${round(x)}" y="${round(y)}" fill="${tone}" font-size="${size}" text-anchor="${anchor}">${text}</text>`;
  const line = (x,y,u,v,on,tone) => `<g class="note" pointer-events="none"><path d="M${round(x)} ${round(y)}L${u} ${v}" fill="none" stroke="${on ? tone : soft}" stroke-width="1.3" stroke-dasharray="3 4"/><circle cx="${u}" cy="${v}" r="2.6" fill="${paper}" stroke="${ink}" stroke-width="1.3"/></g>`;
  const wrap = (leg,tone,on,body,box) => leg===undefined ? body : `<g class="plant-unit${on ? " active" : ""}" data-leg="${leg}" style="cursor:pointer" color="${tone}">${body}<rect x="${round(box[0])}" y="${round(box[1])}" width="${round(box[2])}" height="${box[3]}" fill="transparent"/></g>`;
  const columns = ["left","right"].map(row => {
    const list = items.filter(it => it.row===row).map(it => { const [x,y] = c.pt(it.point); return { ...it, x, y, w:wide(it.name,size) }; }).sort((a,b) => a.y-b.y);
    let edge = 46;
    for (const it of list) { it.at = Math.max(edge,it.y); edge = it.at+24; }
    edge = 262;
    for (const it of [...list].reverse()) { it.at = Math.min(edge,it.at); edge = it.at-24; }
    const near = row==="left", x = near ? left : right;
    return list.map(({ name, tone=ink, leg, at, x:u, y:v, w }) => { const on = leg!==undefined && leg===active; return wrap(leg,tone,on,line(near ? x+w+6 : x-w-6,at-5,u,v,on,tone)+`<g font-weight="${on ? 650 : 400}">${word(x,at,name,tone,size,near ? "start" : "end")}</g>`,[near ? x-4 : x-w-4,at-18,w+8,24]); }).join("");
  }).join("");
  return ["top","bottom"].map(row => {
    const list = items.filter(it => it.row===row).map(it => { const [x,y] = c.pt(it.point); return { ...it, x, y, w:Math.max(wide(it.name,size),it.value ? wide(it.value,size-1) : 0) }; }).sort((a,b) => a.x-b.x);
    const arrange = () => {
    const space = Math.max(6,Math.min(16,(right-left-list.reduce((s,it) => s+it.w,0))/Math.max(1,list.length-1)));
    let edge = left;
    for (const it of list) { it.at = Math.max(edge+it.w/2,it.x); edge = it.at+it.w/2+space; }
    edge = right;
    for (const it of [...list].reverse()) { it.at = Math.min(edge-it.w/2,it.at); edge = it.at-it.w/2-space; }
    };
    // Two lines that would cross change places.
    const from = rows[row], crosses = (p,q) => { const side = (a,b,c) => Math.sign((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])), [a,b,d,e] = [[p.at,from],[p.x,p.y],[q.at,from],[q.x,q.y]]; return side(a,b,d)!==side(a,b,e) && side(d,e,a)!==side(d,e,b); };
    arrange();
    for (let n=0;n<list.length**2;n++) {
      const i = list.findIndex((it,k) => k && it.lead!==false && list[k-1].lead!==false && crosses(list[k-1],it));
      if (i<0) break;
      [list[i-1],list[i]] = [list[i],list[i-1]];
      arrange();
    }
    const y = rows[row], down = row==="top" ? 1 : -1;
    return list.map(({ name, value, tone=ink, leg, at, x, y:v, lead=true }) => {
      const on = leg!==undefined && leg===active, two = value!==undefined, first = two && row==="bottom" ? y-19 : y, from = row==="top" ? y+(two ? 26 : 7) : first-17;
      const words = `<g font-weight="${on ? 650 : 400}">${word(at,first,name,tone,size,"middle")}${two ? word(at,first+19,value,tone,size-1,"middle") : ""}</g>`, half = wide(name,size)/2+5;
      const to = lead && (v-from)*down>6 ? line(at,from,x,v,on,tone) : "";
      return wrap(leg,tone,on,to+words,[at-half,first-18,2*half,two ? 44 : 25]);
    }).join("");
  }).join("")+columns;
}

return {smooth, solid, callouts};
})();
// labs/piston-space.js
const module113 = (() => {
const { circle, repeat, samples, ink, soft, paper, wall, hot, cold } = module8;
const { solid } = module112;
const { mechanism, sliderCrank } = module111;
const { chargeTint, heatWidth } = module70;
const { innerRadius } = module68;

// A single cylinder on its stand, with the barrel cut open. Up is z, and the shaft lies
// along y. Otto, Diesel and the four-stroke engine share it. `fire` is the share of the
// fuel that burns now.
const { axis, bore, barrelEnd, radius, wheelRadius:rim } = mechanism, turn = 2*Math.PI;
const wheelY = -52, ground = -296;
function pistonModel(c, f, four) {
  const { path, gas:g } = f, s = solid(c), angle = g.angle+(four ? Math.PI : 0), { x, h, wrist, crown, roof } = sliderCrank(angle,path.compression);
  const top = -roof, face = -crown, pin = [x,-h], cut = [-64,64], { tone, opacity } = chargeTint(g.T,f.light);
  // The barrel with its fins. Its head is a thick lid.
  const fins = []; for (let z=-barrelEnd+8;z<top-12;z+=17) fins.push([z,bore+6],[z,bore+13],[z+5,bore+13],[z+5,bore+6]);
  const barrel = s.lathe({ at:[0,0,0], axis:2, outer:[[-barrelEnd,bore+11],[-barrelEnd+5,bore+11],[-barrelEnd+5,bore+6],...fins,[top,bore+6]], inner:[[-barrelEnd,bore],[top,bore]], cut, width:1.2, ends:[true,false] });
  const colour = four ? (g.burning ? hot : null) : f.t===4 ? null : f.leg===1 ? hot : f.leg===3 ? cold : null;
  const lid = s.lathe({ at:[0,0,top], axis:2, outer:[[0,bore+9],[13,bore+9]], inner:[[0,1],[13,1]], cut, width:1.3, tint:colour ? [colour,.35] : null });
  const charge = `<g class="charge" opacity="${opacity}">${s.turned({ at:[0,0,0], axis:2, outer:[[face,0],[face,bore-.5],[top,bore-.5],[top,0]], body:tone, tone:"none", moving:true })}</g>`;
  const gap = top-face, fire = four ? g.burning ? Math.min(1,.35+g.Q/900) : 0 : 0;
  const flame = fire ? s.flame({ at:[0,0,top], axis:[0,0,-1], reach:gap*.94, r:Math.min(28,9+26*fire), t:f.t*6, tone:hot, tail:.55, peak:.5 }) : "";
  // The piston with its three rings, the rod and the two webs of the crank.
  const piston = s.turned({ at:[0,0,face], axis:2, moving:"along", width:1.3, outer:[[-30,0],[-30,33],[-15,33],[-15,31.5],[-13,31.5],[-13,33.5],[-10,33.5],[-10,31.5],[-8,31.5],[-8,33.5],[-5,33.5],[-5,34],[0,34],[0,0]] });
  const at = (u,v) => [u,0,v], rod = s.rod(at(0,face-30),[x+(0-x)*.06,0,pin[1]+(-wrist-pin[1])*.06],5.2,{ moving:true })+s.turned({ at:[x,0,pin[1]], axis:1, moving:"along", outer:[[-6,0],[-6,11],[6,11],[6,0]] });
  const web = side => {
    const d = [x/radius,(pin[1]+axis)/radius], e = [-d[1],d[0]], spot = (along,across) => [d[0]*along+e[0]*across,side*9,-axis+d[1]*along+e[1]*across];
    const arc = (at,r,from,to,n=8) => samples(n,f => { const a = (from+(to-from)*f)*Math.PI/180; return spot(at+r*Math.cos(a),r*Math.sin(a)); });
    return s.plate([...arc(radius,11,-90,90),...arc(-4,26,110,250)],[0,side*7,0],{ body:"var(--mid)" });
  };
  const shaft = (a,b) => s.turned({ at:[0,0,-axis], axis:1, outer:[[a,0],[a,6],[b,6],[b,0]], body:soft });
  const pinRod = s.turned({ at:[x,0,pin[1]], axis:1, moving:"along", outer:[[-15,0],[-15,5],[17,5],[17,0]], body:hot });
  // The flywheel: a rim as heavy as it is set, spokes, and a mark that shows it turning.
  const inner = innerRadius(rim,path.inertia), ring = s.lathe({ at:[0,wheelY,-axis], axis:1, outer:[[-7,rim],[7,rim]], inner:[[-7,inner],[7,inner]], body:soft, inside:soft });
  const spin = angle, spoke = i => { const a = spin+i*turn/6; return s.rod([0,wheelY,-axis],[(inner+1)*Math.sin(-a),wheelY,-axis-(inner+1)*Math.cos(a)],3,{ moving:true, width:1.1 }); };
  const mark = samples(6,k => { const a = spin-.09+.18*k; return [rim*Math.sin(-a),wheelY+7,-axis-rim*Math.cos(a)]; }).concat(samples(6,k => { const a = spin+.09-.18*k; return [inner*Math.sin(-a),wheelY+7,-axis-inner*Math.cos(a)]; }));
  const near = c.eye[1]>0, wheel = `<g class="flywheel">${near ? ring.back : ""}${repeat(6,spoke)}${s.turned({ at:[0,wheelY,-axis], axis:1, outer:[[-8,0],[-8,11],[8,11],[8,0]] })}${near ? "" : ring.back}<g class="wheel-rim" data-inner="${inner.toFixed(2)}">${ring.front}</g>${near ? `<path d="${s.path(mark)}" fill="${hot}"/>` : ""}</g>`;
  // The stand: a base, a pillar with a bearing on each side of the crank, and two posts behind.
  const pillar = y => s.plate([[-20,y,ground+8],[20,y,ground+8],[9,y,-axis-4],[9,y,-axis+6],[0,y,-axis+12],[-9,y,-axis+6],[-9,y,-axis-4]],[0,7,0]);
  const post = (u,v) => s.rod([u,v,ground+8],[u,v,-barrelEnd],3.6,{ width:1.1 });
  const base = s.box([-50,-40,ground],[50,40,ground+8],{});
  const parts = [[[0,wheelY,-axis],wheel],[[0,-34,-axis],shaft(wheelY,-16)+pillar(-34)],[[-42,-24,-axis],post(-40,-22)+post(40,-22)],[[0,-12,-axis],web(-1)],[[0,0,-axis],pinRod+rod],[[0,12,-axis],web(1)],[[0,30,-axis],shaft(16,38)+pillar(27)]];
  // What moves in the head of the four-stroke engine: two valves, two cams and the plug.
  let gear = "", ports = { back:"", front:"" };
  if (four) {
    const valve = side => { const u = side*17, lift = 9*(side<0 ? g.inletLift : g.exhaustLift), t = side<0 ? cold : hot, z = top-lift, turnOf = g.angle/2-(side<0 ? Math.PI/4 : 7*Math.PI/4);
      const lobe = samples(20,k => { const a = k*turn, r = 7+6*Math.max(0,Math.cos(a))**6, b = a-Math.PI/2+turnOf; return [u+r*Math.cos(b),-3,top+48+r*Math.sin(b)]; });
      return `${s.pipe([[side*74,0,top+10],[u+side*4,0,top+10],[u,0,top+1]],{ tone:lift ? t : soft, width:13, t:-side*f.t*4, flow:lift ? 3 : 0, fill:lift ? .45 : .12, corner:10 }).replace("solid-pipe","solid-pipe port")}
        ${s.turned({ at:[u,0,z], axis:2, moving:"along", width:1.1, outer:[[-2,0],[-2,10],[0,10],[5,3],[6,1.6],[36,1.6],[36,4],[38,4],[38,0]] })}
        ${c.line(samples(18,k => [u+5*Math.sin(k*10*Math.PI),0,top+15+k*(21-lift)]),soft,1.6)}${s.plate(lobe,[0,6,0])}`; };
    const tip = path.diesel ? [[-3,0],[-3,2],[4,3],[14,4],[14,7],[34,7],[34,3],[40,3],[40,0]] : [[-4,0],[-4,1.4],[1,1.4],[1,3.6],[14,3.6],[14,7],[21,7],[21,4],[38,3],[38,0]];
    const plug = `<g class="${path.diesel ? "injector" : "spark-plug"}">${s.turned({ at:[0,2,top], axis:2, outer:tip, width:1.1 })}${g.spark ? `<g class="ignition">${repeat(5,i => c.line([[0,2,top-3],[(i-2)*6,2,top-3-Math.min(10,gap)]],hot,2.2))}</g>` : g.injecting ? `<g class="ignition">${repeat(5,i => c.line([[0,2,top-3],[(i-2)*11,2,top-3-Math.min(24,gap*.9)]],hot,2.2,"none",'stroke-dasharray="2 3"'))}</g>` : ""}</g>`;
    gear = valve(-1)+valve(1)+plug;
  }
  // The gap over the piston at the top of its stroke, outside the barrel.
  const [u,v] = circle([0,0,top],2,bore+(four ? 36 : 15)).reduce((p,q) => c.pt(p)[0]>c.pt(q)[0] ? p : q), [x0,y0] = c.pt([u,v,top]), [x1,y1] = c.pt([u,v,-mechanism.axis+mechanism.radius+mechanism.rod+mechanism.crownDepth]);
  const clearance = `<path class="clearance" d="M${x0+3} ${y0}h9m-4.5 0L${x1+7.5} ${y1}m-4.5 0h9" fill="none" stroke="${ink}" stroke-width="1.6"/>`;
  const upper = `<g class="cylinder">${barrel.back}${piston}${charge}${flame}${barrel.front}${lid.back}${lid.front}${gear}${clearance}</g>`;
  let arrows = "";
  if (!four && colour) for (const u of [-14,14]) { const a = [u,0,top+40], b = [u,0,top+16], way = colour===hot ? [a,b] : [b,a]; arrows += c.line(way,colour,heatWidth(path,f.leg),"none",'class="heat-arrows"')+c.arrow(...way,colour); }
  const model = `${base}${c.order(parts)}${upper}${arrows}`;
  c.wheel = [0,wheelY,-axis];
  return { model, handle:c.line(circle([0,wheelY,-axis],1,rim),ink,18,ink,'class="wheel-handle" opacity="0" pointer-events="all"'),
    spots:{ gas:[0,0,(top+face)/2], head:[0,0,top+8], crank:[x,16,pin[1]], wheel:circle([0,wheelY+(near ? 7 : -7),-axis],1,rim-4).reduce((p,q) => { const far = ([x,y]) => x+.5*y; return far(c.pt(p))>far(c.pt(q)) ? p : q; }), inlet:[-60,0,top+10], outlet:[60,0,top+10], plug:[0,2,top+30] } };
}

return {pistonModel};
})();
// labs/four-stroke.js
const module114 = (() => {
const ink = "var(--ink)", soft = "var(--soft)", hot = "var(--accent)", idle = "var(--trough)";
const fmt = x => Number(x.toFixed(2));

// The head clearance is only a few pixels on a phone. Show an enlarged
// section of the active component, driven by the same angular events.
function detail(s,path) {
  // The disc expands with the released fraction. Its intensity identifies
  // the selected fuel energy independently of ignition timing.
  const progress = path.heat ? s.Q/path.heat : 0;
  const fuel = path.heat/900;
  const tone = s.burning ? hot : soft;
  const spray = [-1,-.5,0,.5,1].map(k => {
    const y = 20-5*Math.abs(k);
    return `<path d="M0 1L${k*21} ${y}" stroke="${s.burning?ink:hot}" stroke-width="${fmt(1.5+2*fuel)}" stroke-dasharray="2 4" stroke-dashoffset="${fmt(-s.deg)}"/>`;
  }).join("");
  const tip = path.diesel ? `<path d="M-5 -25V-16H-10V-8L-4 0H4L10 -8V-16H5V-25" fill="${idle}" stroke="${ink}" stroke-width="2"/>
    <path d="M0 -25V-5" stroke="${s.injecting?hot:soft}" stroke-width="4"/>
    ${s.injecting ? spray : ""}` :
    `<path d="M-7 -25V-4H7V-25" stroke="${ink}" stroke-width="2" fill="${idle}"/>
    <path d="M-12 -17H12M-12 -11H12M0 -4V2M10 -6V11H-2" fill="none" stroke="${ink}" stroke-width="3"/>
    ${s.spark ? `<path d="M0 1L-4 6H3L0 11" stroke="${hot}" stroke-width="3.5" fill="none"/>` : ""}`;
  return `<g class="head-detail" transform="translate(-177 135)">
    <circle r="31" fill="var(--well)" stroke="${tone}" stroke-width="1.8"/>
    ${s.burning ? `<circle class="burn" cy="6" r="${fmt(6+18*progress)}" fill="${hot}" fill-opacity="${fmt(.15+.56*fuel)}" stroke="${hot}"/>` : ""}
    ${tip}
  </g>`;
}

return {detail};
})();
// labs/space-engines.js
const module115 = (() => {
const { scene, circle, samples, repeat, room, rpmText, ink, soft, paper, wall, hot, cold, label } = module8;
const { gammaSpace } = module73;
const { pancakeSpace } = module74;
const { syringeSpace } = module75;
const { mechanism } = module111;
const { pistonModel } = module113;
const { innerRadius } = module68;
const { heatInput, heatWidth, matrixCell, reservoirTint } = module70;
const { camPosition } = module79;
const { detail } = module114;
const { stroke } = module99;

const turn=2*Math.PI;
function callout(c,x,title,point) {
  const [u,v]=c.pt(point);
  return `<g class="note" pointer-events="none">${label(x,22,title,soft,17)}
    <path d="M${x} 30L${u} ${v}" fill="none" stroke="${soft}" stroke-width="1.5" stroke-dasharray="3 4"/>
    ${c.pin(point,3)}</g>`;
}
// Project both true circles. A screen-space stroke changes the physical
// radius as the camera moves and hides the hole when the wheel tilts.
function rimBand(c,centre,r,inner) {
  return c.line([...circle(centre,1,r),...circle(centre,1,inner)],"none",0,soft,'class="wheel-rim" fill-rule="evenodd"')+
    c.ring(centre,1,r,ink,1.5);
}
function wheel(c,y,z,r,a,inertia,draggable=false) {
  const at=(angle,radius)=>[radius*Math.cos(angle),y,z-radius*Math.sin(angle)];
  const rim= [[0,y,z], [0,y-8,z]];
  const inner=innerRadius(r,inertia);
  return `<g class="flywheel">
    ${c.ring(rim[1],1,r,soft,2)}
    ${repeat(6,i=>c.line([rim[0],at(a+i*turn/6,inner)],soft,Math.max(3,r*c.zoom()*.07)))}
    ${rimBand(c,rim[0],r,inner)}
    ${c.line([at(a-.09,inner),at(a-.09,r),at(a+.09,r),at(a+.09,inner)],"none",0,hot)}
    ${c.tube(rim[1],rim[0],1,11,11,ink,wall,.98)}
    ${draggable ? c.line(circle(rim[0],1,r), ink,18,ink,'class="wheel-handle" opacity="0" pointer-events="all"') : ""}
  </g>`;
}

function matrix(c,path,gas,count,start,end) {
  const box=[start(-1),end(-1),end(count),start(count),start(-1)];
  return `<g class="regenerator">${c.line(box,ink,1.5,wall)}${repeat(count,i=>{
    const points=[start(i),end(i)], {active,full}=matrixCell(path,gas,count,i);
    return c.line(points,soft,3,"none",`opacity="${active}"`)+c.line(points,hot,3,"none",`opacity="${full}"`);
  })}</g>`;
}

function ideal(f) {
  const {gas:g,path:p,leg}=f, driven=p.drive==="wheel", a=g.angle;
  const end=driven ? -169:-103, head=-252, y=14;
  const c=scene(f.camera,[driven?-105:-195,7,0],driven?720:500,-23);
  const {line,tube,pin}=c;
  const {warm,cool}=reservoirTint(p);
  c.fit([...[1,-1].flatMap(s=>[...circle([head,y,48*s],0,26),...circle([end,y,48*s],0,26),
    [-303,y,48*s],[-241,y,101*s],[-208,y,101*s]]),...(driven?circle([0,0,0],1,86):[])]);
  const share=[0,g.progress-leg,1,1-(g.progress-leg)][leg];
  const total=(driven?stroke:118)*g.v/p.vMax;
  let model=c.flow([[head,y,-48],[-289,y,-48],[-289,y,48],[head,y,48]],ink,leg===1?f.t:leg===3?-f.t:0,4);
  model+=matrix(c,p,g,8,i=>[-299,y,i*6-21],i=>[-279,y,i*6-21]);
  if (driven) model+=`<g class="cam-drive"><g class="flywheel"><g class="rim-depth">${tube([0,-10,0],[0,0,0],1,82,82,ink,wall,.95)}${rimBand(c,[0,0,0],82,innerRadius(82,p.inertia))}${pin([0,0,0],6)}</g></g></g>`;
  for (const side of [-1,1]) {
    const z=48*side, col=side<0?hot:cold;
    const dx=total*(side<0?1-share:share), x=head+dx;
    model+=tube([head,y,z],[end,y,z],0,24,24,soft,wall,.17)+tube([head,y,z],[x,y,z],0,24,24,col,col,side<0?warm:cool)+
      tube([x,y,z],[x+14,y,z],0,23,23,ink,wall,.94);
    if (f.t<4 && (side<0 ? leg===0 || leg===3 && p.regeneration<100 : leg===2 || leg===1 && p.regeneration<100)) {
      model+=repeat(3,i=>{
        const u=head+12+i*14, h=z+side*41;
        return line([[u,y,h-9],[u,y,h+9],[u-5,y,h+4],[u,y,h+9],[u+5,y,h+4]],col,heatWidth(p,leg));
      });
    }
    if (!driven) continue;
    const offset=side<0?-72:13, u=offset+dx;
    const levels=side<0?[1/p.ratio,1,0,0,1/p.ratio]:[0,0,1,1/p.ratio,0];
    const track=samples(144,t=>{
      const j=Math.min(3,Math.floor(4*t)), q=camPosition(4*t)-j;
      const v=offset+stroke*((1-q)*levels[j]+q*levels[j+1]);
      return [v*Math.cos(turn*t-a),0,v*Math.sin(turn*t-a)];
    });
    const arm=[[x+14,y,z],[u,y,z],[u,y,0],[u,0,0]];
    model+=line(track,col,5)+line(track,paper,2)+line(arm,paper,8)+line(arm,ink,4)+pin([u,0,0],4,col);
  }
  const spots={hot:[head+9,y,-48],cold:[head+9,y,48],regenerator:[-289,y,0],work:driven?[0,0,0]:[head+total*(leg===1||leg===2?share:1-share)+7,y,leg===1||leg===2?48:-48]};
  return {c,model,spots,notes:callout(c,255,"Regenerator",[-289,y,0]),labels:[["Hot · "+p.hot+" K",hot],["Cold · "+p.cold+" K",cold],
    ["Stored · "+g.stored.toFixed(1)+" kJ/kg"],[driven ? rpmText(g.rpm) : g.T.toFixed(1)+" K"]]};
}

function stirlingSpace(frame) {
  const {drive}=frame.path;
  return drive==="syringes" ? syringeSpace(frame) : drive==="pancake" ? pancakeSpace(frame) : drive==="gamma" ? gammaSpace(frame) : ideal(frame);
}

function pistonSpace(f,four) {
  const {gas:g,path} = f, a = g.angle+(four ? Math.PI : 0);
  const c = scene(f.camera,[0,-6,-150],640,30);
  c.fit([...circle([0,0,four ? 4 : -4],2,50),...circle([0,-52,-mechanism.axis],1,62),...[-50,50].flatMap(x => [-40,40].map(y => [x,y,-296]))],four ? 250 : 240,292,255,157);
  const { model:engine, handle, spots:at } = pistonModel(c,f,four), gasColour = g.T>550 ? hot : cold;
  let model = four ? `<g class="four-stroke">${engine}</g>` : engine+handle;
  // A line from a name to its part, which follows the part when the view turns.
  const lead = (x,y,point) => { const [u,v] = c.pt(point); return `<g class="note" pointer-events="none"><path d="M${x} ${y}L${u} ${v}" fill="none" stroke="${soft}" stroke-width="1.3" stroke-dasharray="3 4"/><circle cx="${u}" cy="${v}" r="2.6" fill="${paper}" stroke="${ink}" stroke-width="1.3"/></g>`; };
  // Fixed side columns keep the readouts outside the swept volume.
  const pair=(x,y,key,value,tone=ink)=>label(x,y,key,soft,18)+label(x,y+26,value,tone,21);
  const degrees=Math.round(four?g.deg:a*360/turn), crankAngle=room(degrees,3)+"°";
  let notes=lead(104,238,at.crank)+lead(394,238,at.wheel)+(four ? lead(122,30,at.inlet)+lead(372,30,at.outlet) : lead(405,50,at.gas))+pair(72,236,"Crank",crankAngle)+pair(436,236,"Flywheel",
    four ? g.deg<360?"Turn 1":"Turn 2" : rpmText(g.rpm));
  if (four) {
    const event=!path.heat?"Fuel off":g.spark?"Spark":g.injecting?"Spray":path.trigger+"°";
    notes+=pair(72,34,"Inlet valve",g.deg===0?"Opening":g.inletLift?"Open":"Shut",g.inletLift?cold:ink)+
      pair(436,34,"Exhaust valve",g.deg===540?"Opening":g.exhaustLift?"Open":"Shut",g.exhaustLift?hot:ink)+
      pair(436,126,g.burning?"Burning":"Cylinder",Math.round(g.T)+" K",gasColour)+
      heatInput(436,185,path,g,f.leg)+
      label(72,94,path.diesel?"Injector":"Spark plug",soft,18)+label(72,193,event,g.spark||g.injecting?hot:ink)+
      `<g transform="translate(249 0)">${detail(g,path)}</g>`;
  } else {
    const done=f.t===4, sign=done?0:f.leg===1?1:f.leg===3?-1:0;
    const q=done?path.Q:sign?g.Q-path.states[f.leg].Q:0;
    const work=done?path.W.toFixed(1)+" J":f.kind==="isochoric"?"0.0 J":f.leg===0?"Shaft → gas":"Gas → shaft";
    notes+=pair(72,45,done?"Net heat":sign>0?"Heat in":sign<0?"Heat out":"Insulated",
      q.toFixed(1)+" J",sign>0?hot:sign<0?cold:ink)+pair(436,45,"Air",Math.round(g.T)+" K",gasColour)+
      pair(436,132,done?"Net work":"Piston work",work)+heatInput(72,132,path,g,f.leg);
  }
  const spots={gas:at.gas,source:at.head,sink:four ? at.outlet : at.gas,work:[0,-52,-mechanism.axis]};
  return {c,model,spots,labels:[],notes,description:degrees+"°. "+(g.phase??f.kind)+". "+Math.round(g.T)+" K"};
}

return {stirlingSpace, pistonSpace};
})();
// labs/flow-signals.js
const module116 = (() => {
const { ramjet } = module85;
const { staged } = module84;

// Fixed scales across slider settings and views. Take the upper limits
// from the models at their control extremes. Stroke minima keep the
// smallest flows visible. These are symbols, not pipe or flame dimensions.
const fastest = ramjet({mach:4, heat:1200, recovery:100}).states[4].speed;
// All 8 kg/s of oxygen plus 30% of the 2 kg/s fuel feed.
const richest = staged({variant:"oxidiser", feed:10, crossfeed:30});
const round = n => +n.toFixed(2);

function jetSignals(path) {
  const incoming = path.states[0].speed / fastest, outgoing = path.states[4].speed / fastest;
  return { intake:round(2 + 4*incoming), exhaust:round(2 + 4*outgoing), reach:round(14 + 35*outgoing) };
}

function rocketSignals(p) {
  // The square root gives narrow crossfeeds enough weight to see.
  const width = mass => round(1 + 5*Math.sqrt(mass/richest.lower.mass));
  const branch = (inlet, cross, local, outlet) => ({
    inlet:width(inlet), cross:cross ? width(cross) : 0, local:width(local), outlet:width(outlet.mass),
    flame:.3 + .7*Math.sqrt(outlet.released/richest.lower.released),
  });
  return {
    fuel:branch(p.fuel, p.lower.fuel, p.upper.fuel, p.upper),
    oxygen:branch(p.oxygen, p.upper.oxygen, p.lower.oxygen, p.lower),
    main:.3 + .7*Math.sqrt(p.main/richest.total),
    plume:Math.sqrt(p.feed/richest.feed),
  };
}

const outletWidth = fraction => round(2 + 5*fraction);

return {jetSignals, rocketSignals, outletWidth};
})();
// labs/rocket-space.js
const module117 = (() => {
const { scene, circle, ink, soft, wall, hot, cold } = module8;
const { solid, smooth, callouts } = module112;
const { rocketSignals } = module116;
const { rocketNames } = module86;

// A staged-combustion engine. Each turbopump stands upright beside the main chamber: its
// preburner on top, the turbine under it, and the pump on the same shaft at the bottom.
const tower = 118, head = -52;
function rocketSpace(f) {
  const {t,path:p,plot} = f, active = t===4 ? 4 : f.leg, signals = rocketSignals(p), full = p.variant==="full", fraction = Math.round(p.split*100);
  const c = scene(f.camera,[0,0,-110],760,0), {main,plume} = signals, beside = p.variant==="oxidiser" ? 1 : -1; // whose parts have names
  c.fit([...[-1,1].flatMap(k => [[k*182,0,10],[k*182,0,-170],[k*tower,0,26]]),...circle([0,0,-236],2,50),[0,0,-262],[0,-24,34]],384,240,c.right[0]*beside>0 ? 236 : 274,158);
  const s = solid(c), spin = 7*t, cut = [-58,58];
  const tint = (i,tone) => active===i ? [tone,.3] : null, around = [];
  const shell = (at,outer,inner,i,tone,more={}) => s.lathe({ at, axis:2, outer, inner, cut, tint:tint(i,tone), ...more });
  const burns = sign => sign<0 ? p.variant!=="oxidiser" : p.variant!=="fuel";
  for (const sign of [-1,1]) {
    const x = sign*tower, tone = sign<0 ? hot : cold, stream = sign<0 ? signals.fuel : signals.oxygen, burn = burns(sign), out = sign*160, pipe = (pts,width,more={}) => s.pipe(pts,{ tone, width:7+width, t, flow:width, ...more });
    // The pump, its impeller and the shaft up to the turbine.
    const casing = shell([x,0,0],smooth([[-148,17],[-138,27],[-118,27],[-106,13]],5),smooth([[-148,12],[-138,22],[-118,22],[-106,8]],5),0,tone);
    const wheel = s.rotor({ at:[x,0,0], axis:2, angle:spin, body:soft, blade:wall, hub:[[-146,5],[-134,9],[-116,6],[burn ? -42 : -100,5]], rows:[{ s:-130, root:8, tip:20, count:9, chord:15, twist:1.3 },...(burn ? [-76,-62].map((s,i) => ({ s, root:7, tip:20-3*i, count:12, chord:9, twist:i ? -.7 : .7, still:!!i })) : [])] });
    const suction = pipe([[x,0,-178],[x,0,-148]],stream.inlet);
    const pump = `<g class="pump">${suction}${casing.back}${wheel}</g>`;
    // Up the outer side to the top, where a part may cross over.
    const top = burn ? 12 : 4, riser = [[x+sign*24,0,-124],[out,0,-124],[out,0,-60]];
    let feed = stream.cross ? pipe(riser,stream.inlet) : "";
    if (burn) feed += pipe([...(stream.cross ? [] : riser),[out,0,-60],[out,0,top+14],[x+sign*6,0,top+14],[x+sign*6,0,-2]],stream.local);
    if (stream.cross) {
      const deep = sign<0 ? -26 : 22, level = sign<0 ? 30 : 14, to = -x+sign*8;
      around.push([[0,deep,level],`<g class="crossfeed">${pipe([[out,0,-60],[out,deep,-60],[out,deep,level],[to,deep,level],[to,0,level],[to,0,-2]],stream.cross,{ corner:12 })}</g>`]);
    }
    let gas = "", upper = { back:"", front:"" };
    if (burn) {
      const preburner = shell([x,0,0],smooth([[-42,13],[-34,24],[-8,24],[0,16]],5),smooth([[-42,9],[-34,20],[-8,20],[0,11]],5),1,plot==="release" ? cold : tone);
      const turbine = shell([x,0,0],smooth([[-90,26],[-58,21],[-46,13]],5),smooth([[-90,22],[-58,17],[-46,9]],5),2,tone);
      const size = stream.flame, flame = s.flame({ at:[x,0,-5], axis:[0,0,-1], reach:16+26*size, r:7+12*size, t, tone:plot==="release" ? cold : tone });
      gas = c.flow([[x-sign*12,0,-38],[x-sign*12,0,-84]],tone,t,stream.outlet);
      upper = { back:preburner.back+flame+turbine.back, front:turbine.front+preburner.front };
    }
    const from = burn ? [[x-sign*22,0,-82],[x-sign*56,0,-82]] : [[out,0,-60],[out,0,4],[x-sign*56,0,4]];
    const delivery = pipe([...from,[x-sign*56,0,head+20],[sign*13,0,head+20],[sign*13,0,head-2]],stream.outlet,{ corner:13 });
    around.push([[x,0,0],upper.back+pump+gas+casing.front+upper.front],[[out,2,0],feed],[[x/2,1,0],burn ? delivery : `<g class="bypass">${delivery}</g>`]);
  }
  if (!full) around.push([[0,-30,-112],`<g class="pump-drive">${s.pipe([[-tower,0,-100],[-tower,-34,-100],[tower,-34,-100],[tower,0,-100]],{ tone:soft, width:6, flow:0, corner:6, body:wall, fill:0 })}</g>`]);
  // The main chamber and its nozzle.
  const bore = smooth([[-236,48],[-205,39],[-172,23],[-150,11],[-132,19],[-118,25],[-62,25]],5), skin = bore.map(([z,r]) => [z,r+4+(z>-160 ? 2 : 0)]);
  const chamber = shell([0,0,0],skin,bore,3,hot), dome = s.turned({ at:[0,0,0], axis:2, outer:smooth([[-62,31],[-57,31],[-50,24],[-46,0]],4), tint:tint(3,hot), width:1.4 });
  const fire = s.flame({ at:[0,0,-64], axis:[0,0,-1], reach:34+44*main, r:12+12*main, t, tone:hot, tail:.2 });
  const jet = `<g class="rocket-plume">${[[1,.5],[.72,1]].map(([w,o]) => { const wave = 2*Math.sin(t*10*Math.PI), pts = [[-142,7],[-172,16*w],[-205,30*w],[-236,38*w],[-244-26*plume-wave,24*w*plume]]; const q = s.frame(2).q, side = k => pts.map(([z,r]) => [k*r*q[0],k*r*q[1],z]); return `<path d="${s.path([...side(1),[0,0,-250-40*plume-wave],...side(-1).reverse()])}" fill="${hot}" fill-opacity="${o*.8}"/>`; }).join("")}</g>`;
  around.push([[0,0,0],`<g class="main-chamber">${chamber.back}${jet}${fire}${chamber.front}${dome}</g>`]);
  const model = `<g class="plant rocket">${c.order(around)}${s.cover(3,[-34,-34,-240],[34,34,-48])}${[-1,1].map(k => { const x = k*tower, box = (leg,lo,hi,name) => s.cover(leg,[x-26,-26,lo],[x+26,26,hi],name); return box(0,-150,-104)+(burns(k) ? box(2,-90,-46,"turbine")+box(1,-44,2,"preburner") : ""); }).join("")}</g>`;
  const side = beside, names = rocketNames(p.variant), colour = (i,tone=hot) => active===i ? tone : ink, column = c.pt([side*tower,0,0])[0]<255 ? "left" : "right", outer = column==="left" ? -18 : 18;
  const [dx] = [c.pt([side*tower+20,0,-70])[0]-c.pt([side*tower,0,-70])[0]>0 ? outer : -outer];
  const notes = callouts(c,[{ name:"Fuel", value:p.fuel.toFixed(2)+" kg/s", point:[-tower,0,-176], tone:hot, row:"bottom" },{ name:"Nozzle", point:[0,30,-214], row:"bottom" },{ name:names[3], point:[18,0,-100], leg:3, tone:colour(3), row:"bottom" },{ name:"Oxygen", value:p.oxygen.toFixed(2)+" kg/s", point:[tower,0,-176], tone:cold, row:"bottom" },
    { name:"Crossfeed "+fraction+"%", point:[0,full || side<0 ? 22 : -26,full || side<0 ? 14 : 30], tone:soft, row:"top" },
    { name:names[1], point:[side*tower+dx,0,-20], leg:1, tone:colour(1,plot==="release" ? cold : hot), row:column },{ name:names[2], point:[side*tower+dx,0,-74], leg:2, tone:colour(2), row:column },{ name:names[0], point:[side*tower+dx,0,-132], leg:0, tone:colour(0), row:column }],{active});
  return { c, model, notes, labels:[],
    description:`Staged-combustion rocket engine. Fuel ${p.fuel.toFixed(2)} kg/s, oxygen ${p.oxygen.toFixed(2)} kg/s, crossfeed ${fraction}%. ${f.gas.released.toFixed(2)} MW released so far` };
}

return {rocketSpace};
})();
// labs/race-space.js
const module118 = (() => {
const { scene, ink, soft, paper, wall, hot, cold, label } = module8;
const { solid } = module112;
const { engineNames } = module96;

// Five hoists in a row. Each engine winds up its weight with the work it gets out of the
// same heat, and the dashed line is as high as any engine could lift it.
const gap = 94, floor = -84, deck = -28, tall = 196, block = 20;
const laneOf = i => (i-2)*gap;
// A small picture of each engine on its stand.
const shapes = {
  stirling(s, x) {
    const can = (u,tint) => s.turned({ at:[x+u,0,floor], axis:2, outer:[[0,0],[0,11],[38,11],[38,0]], tint })+s.turned({ at:[x+u,0,floor+38], axis:2, outer:[[0,0],[0,3],[10,3],[10,0]] });
    return s.turned({ at:[x-14,0,floor+10], axis:0, outer:[[0,0],[0,4],[28,4],[28,0]] })+can(-16,[hot,.35])+can(16,[cold,.35]);
  },
  otto:(s, x) => finned(s,x,17,32)+s.turned({ at:[x,0,floor+40], axis:2, outer:[[0,0],[0,6],[4,6],[4,3],[13,3],[13,0]], body:paper }),
  diesel:(s, x) => finned(s,x,14,42)+s.rod([x,0,floor+50],[x+13,0,floor+57],3,{ body:paper }),
  brayton:(s, x) => s.turned({ at:[x,0,floor+24], axis:0, outer:[[-32,0],[-32,20],[-8,11],[8,11],[32,21],[32,0]] })+s.turned({ at:[x-8,0,floor+24], axis:0, outer:[[0,11],[0,13],[16,13],[16,11]], tint:[hot,.5] }),
  rankine:(s, x) => s.turned({ at:[x-20,0,floor+30], axis:2, outer:[[0,0],[0,4],[24,4],[24,0]] })+s.turned({ at:[x-32,0,floor+20], axis:0, outer:[[0,0],[0,15],[36,15],[36,0]], tint:[hot,.3] })+s.turned({ at:[x+6,0,floor+20], axis:0, outer:[[0,0],[0,7],[26,18],[26,0]] }),
};
const finned = (s, x, r, h) => s.turned({ at:[x,0,floor], axis:2, outer:[[0,0],[0,r+4],[8,r+4],[8,r],...[0,1].flatMap(i => { const z = 8+(h-8)*(i+.6)/2.2; return [[z,r],[z,r+4],[z+4,r+4],[z+4,r]]; }),[h,r],[h,r+2],[h+8,r+2],[h+8,0]], width:1 });

function raceSpace(f) {
  const { path, gas:g } = f, c = scene(f.camera,[0,0,20],900,14), s = solid(c);
  const left = laneOf(0)-44, right = laneOf(4)+44, up = part => deck+block+tall*part, line = up(path.limit);
  c.fit([[left,24,floor-26],[right,24,floor-26],[left,-24,up(1)],[right,-24,up(1)],[left,-24,floor-26],[right,24,up(1)]],486,254,255,147);
  const chosen = path.settings.pick, bar = [floor-24,floor-10], wide = 36;
  const lanes = path.entrants.map((it,i) => {
    const x = laneOf(i), lifted = g.heights[i]/path.heat, z = deck+tall*lifted, left = path.heat*g.given-g.heights[i], waste = g.gone[i], picked = it.id===chosen;
    const full = v => 2*wide*Math.max(0,v)/path.heat, edge = x-wide;
    // The heat that is still there, and the part of it that has gone to the cold side.
    const heat = s.box([edge,16,bar[0]],[x+wide,24,bar[1]],{ body:"var(--well)" })
      +(left>1 ? s.box([edge,15,bar[0]+2],[edge+full(left),25,bar[1]-2],{ body:hot, width:.8 }) : "")+(waste>1 ? s.box([edge,15,bar[0]+2],[edge+full(waste),26,bar[1]-2],{ body:cold, width:.8 }) : "");
    const short = path.limit-it.efficiency, missed = g.gap>0 && short>.002 ? s.box([x-17,-9,up(it.efficiency)],[x+17,9,up(it.efficiency+short*g.gap)],{ body:"var(--well)", tone:soft, width:1 }) : "";
    const mast = s.box([x-4,-22,floor],[x+4,-15,up(1)-6])+s.box([x-4,-22,up(1)-6],[x+4,6,up(1)]);
    const rope = z+block<up(1)-8 ? c.line([[x,0,up(1)-6],[x,0,z+block]],ink,1.6) : "";
    const weight = s.box([x-20,-11,z],[x+20,11,z+block],{ body:picked ? hot : wall });
    return `<g class="race-lane${picked ? " picked" : ""}" data-entrant="${it.id}" style="cursor:pointer">${mast}${rope}${missed}${weight}${shapes[it.id](s,x)}${heat}
      <path d="M${[[x-gap/2,24,floor-26],[x+gap/2,24,floor-26],[x+gap/2,-22,up(1)],[x-gap/2,-22,up(1)]].map(p => c.pt(p).join(" ")).join("L")}Z" fill="transparent"/></g>`;
  });
  // The lanes further away go first when the view turns.
  const order = c.eye[0]>0 ? lanes : [...lanes].reverse();
  const limit = `<g class="carnot-line" pointer-events="none">${c.line([[left,12,line],[right,12,line]],ink,2,"none",'stroke-dasharray="7 5"')}</g>`;
  const said = `Carnot limit · ${(100*path.limit).toFixed(1)}%`;
  const names = path.entrants.map((it,i) => { const [u,v] = c.pt([laneOf(i),24,floor-26]), on = it.id===chosen;
    return `<g class="lane-name" pointer-events="none" font-weight="${on ? 650 : 400}">${label(u,v+17,engineNames[it.id],ink,16)}${label(u,v+34,g.t>1 ? it.runs ? `${(g.heights[i]/path.heat*100).toFixed(0)}%` : "Stalled" : "",on ? hot : soft,16)}</g>`; }).join("");
  return { c, labels:[], description:`${said}. `+path.entrants.map(it => `${engineNames[it.id]} ${(100*it.efficiency).toFixed(1)}%`).join(", "),
    model:`${s.box([left,-26,floor-8],[right,14,floor])}${order.join("")}${limit}${label(500,21,said,ink,18,"end")}${names}` };
}

return {raceSpace};
})();
// labs/plant-response.js
const module119 = (() => {
// The cycle fixes specific volumes, not absolute dimensions or RPM.
// Draw equivalent annuli at equal axial speed. Hold the wide end and hub
// fixed for each machine. Compress steam's very large area range visually.
function throatRadius(wide, inlet, outlet, steam = false) {
  const fraction = Math.min(inlet.v,outlet.v) / Math.max(inlet.v,outlet.v);
  const hub = wide / 6;
  return Math.sqrt(hub**2 + (wide**2 - hub**2) * (steam ? Math.sqrt(fraction) : fraction));
}

function burnerSignals(path) {
  const [,air,products] = path.states;
  // Fixed drawing scales across all pressure ratios and both fuels.
  // The air-standard mass basis is the same at both stations.
  return {
    intake: 2 + .51 / air.v,
    exhaust: 2 + .51 / products.v,
    fuelWidth: 1.5 + 210 * path.burn.fuelMass,
    flame: path.heat / 1420,
  };
}

function heatSignal(path, leg, task) {
  const steam = path.cycle === "rankine";
  const duty = path.states[leg+1].Q - path.states[leg].Q;
  const fraction = Math.abs(duty) / (steam ? 3400 : 230);
  return {
    enters:duty > 0, width: 7 * fraction, length: 30 * fraction,
    useful: !steam && (task === "heating" ? leg === 1 : leg === 3),
  };
}

// At the turbine or throttle outlet, colour a sector by liquid mass.
// In the Rankine model an off-dome outlet is always superheated steam.
const outletLiquid = path => 1 - (path.states[3].quality ?? 1);

function outletDial(path, x, y) {
  const liquid = outletLiquid(path);
  return `<g class="outlet-dial" transform="translate(${x} ${y})" pointer-events="none">
    <title>Liquid at outlet · ${(liquid*100).toFixed(1)}% by mass</title>
    <circle r="14" fill="var(--paper)" stroke="var(--soft)" stroke-width="1.5"/>
    <circle r="7" fill="none" stroke="var(--trough)" stroke-width="11"/>
    <circle r="7" fill="none" stroke="var(--blue)" stroke-width="11"
      stroke-dasharray="${14*Math.PI*liquid} 44" stroke-linecap="butt" transform="rotate(-90)"/>
  </g>`;
}

return {throatRadius, burnerSignals, heatSignal, outletLiquid, outletDial};
})();
// labs/plant-space.js
const module120 = (() => {
const { scene, circle, hull, samples, repeat, ink, soft, paper, wall, hot, cold } = module8;
const { solid, smooth, callouts } = module112;
const { heatSignal, outletDial, throatRadius } = module119;

const floor = -92, deg = Math.PI/180;
const well = "var(--well)";

// Water in a cylinder that lies along x, up to a level, with the surface and some bubbles.
function pool(c, [x0,x1], [y,z], r, level, t, boiling) {
  const half = Math.sqrt(Math.max(0,r*r-level*level)), a0 = Math.atan2(level,half), rim = x => samples(16,f => { const a = a0+Math.PI-2*a0+f*(Math.PI+2*a0); return [x,y+r*Math.cos(a),z+r*Math.sin(a)]; });
  const draw = (pts,fill,opacity,line="none") => `<path d="M${pts.map(p => p.map(x => Math.round(10*x)/10).join(" ")).join("L")}Z" fill="${fill}" fill-opacity="${opacity}" stroke="${line}" stroke-width="1.2"/>`;
  const top = [[x0,y-half,z+level],[x1,y-half,z+level],[x1,y+half,z+level],[x0,y+half,z+level]].map(c.pt);
  const bubbles = boiling ? repeat(16,i => { const f = (i*.37+t*1.5)%1, u = x0+8+((i*.618)%1)*(x1-x0-16), v = (((i*.7549+.3)%1)-.5)*half*1.4, [px,py] = c.pt([u,y+v,z-r*.75+f*(level+r*.75)]); return `<circle cx="${px}" cy="${py}" r="${(1+2.4*f).toFixed(1)}" fill="${paper}" fill-opacity=".5" stroke="${ink}" stroke-width=".9"/>`; }) : "";
  return draw(hull([...rim(x0),...rim(x1)].map(c.pt)),cold,.38)+draw(top,cold,.3,cold)+bubbles;
}
function steam(c, points, t) {
  return points.map(([x,y,z],i) => { const f = (t*1.3+i*.3)%1, [u,v] = c.pt([x,y,z+14*f]); return `<path d="M${u} ${v}q5 -4 0 -8t0 -9" fill="none" stroke="${hot}" stroke-width="2.2" stroke-linecap="round" opacity="${(1-f*.7).toFixed(2)}"/>`; }).join("");
}
const slab = (s,x0,x1,y0,y1) => s.box([x0,y0,floor-7],[x1,y1,floor],{ body:well, tone:soft });
// Arrows of heat, as thick as the heat of that part and as long.
function heatArrows(c, signal, tone, places, way) {
  return places.map(p => { const near = p, far = p.map((v,i) => v+way[i]*signal.length), ends = signal.enters ? [far,near] : [near,far]; return c.line(ends,tone,signal.width)+c.arrow(...ends,tone,6+signal.width*.6); }).join("");
}

// A steam plant on its floor: the boiler over its fire, the turbine with the generator,
// the condenser under it and the pump that takes the water back.
function steamSpace(f) {
  const {path:p,gas:g,t} = f, [,,h,d] = p.states, active = t===4 ? 4 : f.leg, c = scene(f.camera,[0,0,-10],900,-24);
  c.fit([...[-196,196].flatMap(x => [-58,58].map(y => [x,y,floor-7])),[-130,0,92],[60,0,92]],492,236,255,160);
  const s = solid(c), spin = t*6.5, tone = i => i===0 || i===3 ? cold : hot, tint = i => i===active ? [tone(i),.3] : null, cut = [-62,100];
  const late = 44, early = throatRadius(late,h,d,true);
  const post = (x,y,z) => s.rod([x,y,floor],[x,y,z],4);
  // The boiler, a drum on two cradles over a fire.
  const B = { x:[-182,-80], z:10, r:36 }, drum = s.lathe({ at:[0,0,B.z], axis:0, outer:[[B.x[0],20],[B.x[0]+8,B.r],[B.x[1]-8,B.r],[B.x[1],20]], inner:[[B.x[0]+4,18],[B.x[0]+11,B.r-5],[B.x[1]-11,B.r-5],[B.x[1]-4,18]], cut, tint:tint(1) });
  const input = heatSignal(p,1), fire = [-152,-131,-110].map((x,i) => s.flame({ at:[x,0,floor+8], axis:2, reach:24+input.length*.55, r:9+input.width*.7, t:t+i*.31 })).join("");
  const boiler = `<g class="boiler-drum">${s.box([-170,-24,floor],[-92,24,floor+8],{ body:"var(--edge)" })}${fire}${post(-172,0,-10)}${post(-90,0,-10)}${drum.back}${pool(c,[B.x[0]+12,B.x[1]-12],[0,B.z],B.r-5,2,t,true)}${steam(c,[[-158,0,20],[-131,0,20],[-104,0,20]],t)}${drum.front}</g>`;
  // The turbine and the generator on one shaft.
  const T = [14,104], casing = smooth([[T[0],early+2],[T[0]+10,early+2],[T[1]-8,late],[T[1],late]],5), z = 34;
  const shell = s.lathe({ at:[0,0,z], axis:0, outer:casing.map(([x,r]) => [x,r+6]), inner:casing, cut, tint:tint(2) });
  const rows = repeatRows(T[0]+12,T[1]-10,5,x => early+(late-early)*(x-T[0])/(T[1]-T[0])-2);
  const rotor = s.rotor({ at:[0,0,z], axis:0, angle:spin, body:soft, hub:[[-8,0],[-8,6],[T[0]+4,7],[T[0]+10,12],[T[1]-4,12],[T[1]+2,7],[136,7]], rows });
  const generator = s.turned({ at:[0,0,z], axis:0, outer:[[132,0],[132,24],[138,28],[170,28],[176,24],[176,0]] });
  const turbine = `${post(20,0,z-early)}${s.box([136,-20,floor],[172,20,floor+6],{})}${[-13,13].map(y => s.rod([154,y,floor+6],[154,y,z-22],4.5)).join("")}${shell.back}${rotor}${shell.front}${generator}`;
  // The condenser, a shell with pipes of cold water in it.
  const C = { x:[2,112], z:-54, r:27 }, tank = s.lathe({ at:[0,0,C.z], axis:0, outer:[[C.x[0],C.r],[C.x[1],C.r]], inner:[[C.x[0]+4,C.r-5],[C.x[1]-4,C.r-5]], cut, tint:tint(3) });
  const output = heatSignal(p,3), tubes = [[-9,6],[9,6],[0,-5]].map(([y,dz]) => s.pipe([[C.x[0]+4,y,C.z+dz],[C.x[1]-4,y,C.z+dz]],{ tone:cold, width:8, t:-t, flow:2.4 })).join("");
  const water = (z0,way) => s.pipe(way>0 ? [[112,0,z0],[186,0,z0]] : [[186,0,z0],[112,0,z0]],{ tone:cold, width:6+output.width, t, flow:output.width });
  const condenser = `${s.box([14,-18,floor],[24,18,C.z-20],{})}${s.box([90,-18,floor],[100,18,C.z-20],{})}${tank.back}${pool(c,[C.x[0]+5,C.x[1]-5],[0,C.z],C.r-5,-13,t,false)}${tubes}${tank.front}${water(C.z+10,1)}${water(C.z-12,-1)}${c.arrow([150,0,C.z+10],[190,0,C.z+10],cold,8)}`;
  const duct = s.pipe([[94,0,z-late+2],[94,0,C.z+C.r-3]],{ tone:cold, width:26, t, flow:3.4 });
  // The pump, cut open at the front.
  const P = [-42,0,-66], bowl = s.lathe({ at:P, axis:[.45,1,0], outer:[[-9,20],[9,20]], inner:[[-6,16],[9,16]], tint:tint(0) });
  const pump = `${s.box([-58,-12,floor],[-26,12,-84],{})}${bowl.back}${s.rotor({ at:P, axis:[.45,1,0], angle:-spin, hub:[[-6,6],[8,5],[8,0]], rows:[{ s:0, root:5, tip:14, count:7, chord:8, twist:1.3 }] })}${bowl.front}`;
  const pipes = [
    [[-104,0,90],s.pipe([[-130,0,B.z+B.r-2],[-130,0,90],[T[0]-4,0,90],[T[0]-4,0,z+4]],{ tone:hot, width:11, t, flow:3.4 })],
    [[-10,0,C.z],s.pipe([[C.x[0]+3,0,C.z-12],[-14,0,C.z-12],[-26,0,-66]],{ tone:cold, width:9, t, flow:3 })],
    [[-62,-2,-40],s.pipe([[-44,0,-48],[-44,0,-22],[-62,0,-22],[-62,0,B.z-8],[B.x[1]+2,0,B.z-8]],{ tone:cold, width:9, t, flow:3 })],
  ];
  const parts = [[[-131,0,-20],boiler],[[60,0,z],turbine],[[56,0,C.z],condenser],[[94,1,-6],duct],[P,pump],...pipes];
  const [u,v] = c.pt([120,0,-8]), colour = i => i===active ? tone(i) : ink, quality = g.quality>0 && g.quality<1 ? (100*g.quality).toFixed(1)+"% vapour" : g.phase;
  const arrows = c.line([[178,0,z],[200,0,z]],ink,3)+c.arrow([178,0,z],[204,0,z],ink,8);
  const model = `<g class="steam-plant">${slab(s,-196,196,-58,58)}${c.order(parts)}${arrows}${outletDial(p,u,v)}${s.cover(1,[-184,-30,floor],[-78,30,46])}${s.cover(3,[0,-26,floor],[114,26,-26])}${s.cover(2,[8,-40,-8],[178,40,78])}${s.cover(0,[-62,-20,floor],[-22,20,-42])}</g>`;
  const notes = callouts(c,[{ name:"Boiler", point:[-150,0,46], leg:1, tone:colour(1), row:"top" },{ name:g.T.toFixed(1)+" K", value:Number(g.P.toPrecision(4))+" kPa", point:[-50,0,90], row:"top", lead:false },{ name:"Turbine", point:[58,0,70], leg:2, tone:colour(2), row:"top" },{ name:"Work out", point:[192,0,z], tone:soft, row:"top" },
    { name:"Heat in", point:[-131,20,-70], tone:hot, row:"bottom" },{ name:"Pump", point:[-42,8,-74], leg:0, tone:colour(0), row:"bottom" },{ name:"Condenser", point:[50,10,-70], leg:3, tone:colour(3), row:"bottom" },{ name:"Heat out", point:[168,0,C.z-12], tone:cold, row:"bottom" }],{active});
  return { c, model, notes, labels:[], description:`Steam plant. ${quality}, ${g.T.toFixed(1)} K, ${Number(g.P.toPrecision(4))} kPa. Boiler, turbine with generator, condenser and pump` };
}
const repeatRows = (x0,x1,n,tip) => Array.from({length:n},(_,i) => { const s = x0+(x1-x0)*i/(n-1); return { s, root:11, tip:tip(s), count:12, chord:9, twist:i%2 ? -.55 : .75, still:!!(i%2) }; });

// A refrigerator, or a heat pump: the same loop. The cold space is an insulated box that is
// open at the front, and the coil that warms the room hangs beside it.
function coldSpace(f) {
  const {path:p,gas:g,t} = f, [a,b] = p.states, active = t===4 ? 4 : f.leg, heating = f.params?.task==="heating", c = scene(f.camera,[0,0,-14],900,-24);
  c.fit([...[-192,192].flatMap(x => [-56,56].map(y => [x,y,floor-7])),[-180,0,66],[150,0,96]],492,236,255,160);
  const s = solid(c), spin = t*6.5, tone = i => i===0 || i===3 ? cold : hot, tint = i => i===active ? [tone(i),.3] : null;
  const wide = 15, narrow = Math.max(7,throatRadius(wide,a,b,false)*.9+1), pipe = (pts,tone,width=10,more={}) => s.pipe(pts,{ tone, width, t, flow:3, ...more });
  const taken = heatSignal(p,3,f.params?.task), given = heatSignal(p,1,f.params?.task);
  const coil = (x0,x1,y,zs,tone,start) => { const pts = []; zs.forEach((z,i) => { const way = i%2===0 ? [x0,x1] : [x1,x0]; pts.push([way[0],y,z],[way[1],y,z]); }); return pipe(start ? [start,...pts] : pts,tone,9,{ corner:9 }); };
  // The box: its back, floor, sides and lid are thick walls.
  const X = [-186,-74], Y = [-34,20], Z = [floor,58], w = 8, side = c.eye[0]>0;
  const inner = (lo,hi) => s.box(lo,hi,{ body:paper, tone:soft });
  const back = s.box([X[0],Y[0],Z[0]],[X[1],Y[0]+w,Z[1]],{ body:wall }), base = s.box([X[0],Y[0]+w,Z[0]],[X[1],Y[1],Z[0]+w],{ body:wall });
  const left = s.box([X[0],Y[0]+w,Z[0]+w],[X[0]+w,Y[1],Z[1]-w],{ body:wall }), right = s.box([X[1]-w,Y[0]+w,Z[0]+w],[X[1],Y[1],Z[1]-w],{ body:wall }), lid = s.box([X[0],Y[0]+w,Z[1]-w],[X[1],Y[1],Z[1]],{ body:wall });
  const chill = `<path d="${s.path([[X[0]+w,Y[0]+w,Z[0]+w],[X[1]-w,Y[0]+w,Z[0]+w],[X[1]-w,Y[0]+w,Z[1]-w],[X[0]+w,Y[0]+w,Z[1]-w]])}" fill="${cold}" fill-opacity="${(heating ? .1 : .24)+(active===3 ? .2 : 0)}"/>`;
  const bottle = (x,y,z,h,r,tone) => s.turned({ at:[x,y,z], axis:2, outer:smooth([[0,r],[h*.55,r],[h*.75,r*.45],[h,r*.4]],4).concat([[h,0]]), tint:[tone,.3], width:1.2 });
  const evaporator = coil(X[1]-w-9,X[0]+w+10,-18,[30,14,-2,-18,-34],cold);
  const food = bottle(-156,4,floor+w,38,8,hot)+bottle(-134,8,floor+w,31,9,cold)+s.turned({ at:[-106,6,floor+w], axis:2, outer:smooth([[0,4],[5,11],[14,12],[20,8],[21,0]],4), tint:[hot,.35], width:1.2 });
  const heatIn = heatArrows(c,taken,cold,[[-158,4,-44],[-104,4,-44]],[0,0,-1]);
  const frontal = c.eye[1]>0 ? [back,chill,base,side ? left : right,evaporator,food,side ? right : left,heatIn,lid] : [food,heatIn,evaporator,chill,base,left,right,lid,back];
  const box = `<g class="cold-space">${frontal.join("")}</g>`;
  // The compressor in its dome, the coil in the warm room and the valve.
  const K = [-4,0,floor], dome = s.lathe({ at:K, axis:2, outer:[...smooth([[4,30],[40,30],[58,20],[64,6]],5)], inner:[...smooth([[8,26],[38,26],[54,17],[60,5]],5)], cut:[-60,70], tint:tint(0) });
  const compressor = `<g class="compressor">${s.turned({ at:K, axis:2, outer:[[0,0],[0,33],[4,33],[4,0]] })}${dome.back}${s.rotor({ at:K, axis:2, angle:spin, body:soft, hub:[[6,7],[46,7],[48,0]], rows:[14,24,34].map((z,i) => ({ s:z, root:7, tip:23-(wide-narrow)*i*.45, count:9, chord:9, twist:i%2 ? -.6 : .8, still:i===1 })) })}${dome.front}</g>`;
  const M = [84,176], fins = Array.from({length:9},(_,i) => s.box([M[0]+6+i*10.4,-10,-46],[M[0]+8+i*10.4,10,58],{ body:wall, tone:soft, width:1 }));
  const condenser = `<g class="warm-coil">${s.box([M[0]-4,-6,floor],[M[0]+2,6,62],{ tint:tint(1) })}${s.box([M[1]-2,-6,floor],[M[1]+4,6,62],{})}${fins.join("")}${coil(M[0],M[1],12,[46,30,14,-2,-18,-34],hot)}</g>`;
  const heatOut = heatArrows(c,given,hot,[[108,0,64],[150,0,64]],[0,0,1]);
  const V = [0,0,78], valve = `<g class="throttle">${s.turned({ at:V, axis:0, outer:[[-20,0],[-20,11],[-16,11],[-3,4],[3,4],[16,11],[20,11],[20,0]], tint:tint(2) })}${s.rod([0,0,82],[0,0,100],2.6)}${s.turned({ at:[0,0,100], axis:2, outer:[[0,0],[0,12],[4,12],[4,0]] })}</g>`;
  const pipes = [
    [[-40,0,-60],pipe([[X[1]-3,-18,-34],[X[1]+14,-18,-34],[X[1]+14,-10,-62],[-30,0,-62]],cold,wide)],
    [[40,0,-20],pipe([[-4,0,-30],[-4,0,-8],[56,0,-8],[56,12,46],[M[0],12,46]],hot,narrow)],
    [[60,14,70],pipe([[M[1],12,-34],[M[1]+14,12,-34],[M[1]+14,12,78],[20,0,78]],hot,9)],
    [[-50,0,78],pipe([[-20,0,78],[-56,0,78],[-56,-18,30],[X[1]-3,-18,30]],cold,9)],
  ];
  const parts = [[[-130,0,-20],box],[[-4,0,-60],compressor],[[130,0,0],condenser],[V,valve],...pipes];
  const [u,v] = c.pt([-62,0,62]), colour = i => i===active ? tone(i) : ink, quality = g.quality>0 && g.quality<1 ? (100*g.quality).toFixed(1)+"% vapour" : g.phase;
  const model = `<g class="cold-loop">${slab(s,-194,196,-56,56)}${c.order(parts)}${heatOut}${outletDial(p,u,v)}${s.cover(3,[X[0],Y[0],Z[0]],[X[1],Y[1],Z[1]])}${s.cover(1,[M[0]-4,-10,floor],[M[1]+6,14,62])}${s.cover(0,[-36,-30,floor],[28,30,-26])}${s.cover(2,[-22,-12,64],[22,12,106])}</g>`;
  const notes = callouts(c,[{ name:"Evaporator", point:[-140,-18,30], leg:3, tone:colour(3), row:"top" },{ name:"Valve", point:[0,0,104], leg:2, tone:colour(2), row:"top" },{ name:"Heat out", point:[129,0,92], tone:hot, row:"top", lead:false },{ name:"Condenser", point:[170,0,58], leg:1, tone:colour(1), row:"top" },
    { name:"Heat in", point:[-158,4,-52], tone:cold, row:"bottom" },{ name:"Compressor", point:[-4,26,floor+18], leg:0, tone:colour(0), row:"bottom" },{ name:g.T.toFixed(1)+" K", value:Number(g.P.toPrecision(4))+" kPa", point:[130,30,floor], row:"bottom", lead:false }],{active});
  return { c, model, notes, labels:[], description:`${heating ? "Heat pump" : "Refrigerator"}. ${quality}, ${g.T.toFixed(1)} K, ${Number(g.P.toPrecision(4))} kPa. Compressor, condenser, valve and evaporator` };
}

return {steamSpace, coldSpace};
})();
// labs/vortex.js
const module121 = (() => {
// The small parts of the vortex tube's picture that face the reader in every view.
const warm = "var(--accent)", cool = "var(--blue)", ink = "var(--ink)";
const wall = "var(--trough)", bore = "var(--well)", soft = "var(--soft)";
const fmt = x => Number(x.toFixed(2));

// Match the 120–540 K range of the outlet curves. The solid tick is the
// shared inlet temperature. Each bead can move to either side of it.
function outletThermometer(x,y,inlet,temperature,tone) {
  const position = T => fmt(112*(T-120)/(540-120));
  const start = position(inlet), end = position(temperature);
  return `<g class="outlet-temperature" transform="translate(${x-56} ${y})" pointer-events="none">
    <title>Inlet tick and outlet temperature · 120–540 K</title>
    <path d="M0 0H112" stroke="${wall}" stroke-width="4"/>
    <path d="M${start} 0H${end}" stroke="${tone}" stroke-width="5"/>
    <path d="M${start} -6V6" stroke="${ink}" stroke-width="2"/>
    <circle cx="${end}" cy="0" r="4" fill="${tone}"/>
  </g>`;
}

// The end view makes the inlet's tangential orientation visible.
function endView(t,x = 45,y = 53) {
  return `<g transform="translate(${x} ${y})">
    <circle r="29" fill="${wall}" stroke="${soft}" stroke-width="2"/>
    <path d="M16 -42V-15A22 22 0 1 0 22 0V-42" fill="${bore}"/>
    <path d="M19 -42V0A19 19 0 1 1 -5 -18" fill="none" stroke="${ink}" stroke-width="2.5"/>
    <path d="M-12 -21L-4 -19L-8 -12M13 -22L19 -16L25 -22" stroke="${ink}" stroke-width="2.5" fill="none"/>
    <circle r="8" fill="${cool}" opacity=".75"/>
    <circle transform="rotate(${fmt(360*t)})" cx="19" r="3.5" fill="${warm}"/>
  </g>`;
}

return {outletThermometer, endView};
})();
// labs/vortex-space.js
const module122 = (() => {
const { scene, circle, samples, ink, paper, hot, cold, label } = module8;
const { solid } = module112;
const { endView, outletThermometer } = module121;
const { outletWidth } = module116;

// Use the projected positions, including when the camera is behind
// the apparatus. The text stays horizontal and outside the moving parts.
function sides(c,a,b,left,right) {
  return c.pt(a)[0]<=c.pt(b)[0] ? [left,right] : [right,left];
}

function vortexSpace(f) {
  const {t,path:p}=f, active=t===4?4:f.leg;
  const c=scene(f.camera,[0,0,0],850), {tube,line,flow,arrow,unit}=c;
  const cone=183-24*p.fraction, split=Math.round(p.fraction*100);
  const inlet=[-99,31,102];
  const rim=x=>circle([x,0,0],0,49);
  c.fit([[-248,0,0],[235,0,0],...circle(inlet,2,15),...rim(-169),...rim(157),
    [241,0,44],[241,0,-44]],462,198,255,169);

  // The wall is cut open towards the reader, with the two streams in it.
  const facing=c.eye[0]>=0?1:-1, s=solid(c);
  const wallOf=(x,y,r,R,ends)=>s.lathe({at:[0,0,0],axis:0,outer:[[x,R],[y,R]],inner:[[x,r],[y,r]],cut:[-58,98],ends});
  const long=wallOf(-160,157,41,49,[false,true]), stub=s.lathe({at:[0,0,0],axis:0,outer:[[-215,16],[-172,16],[-172,49],[-160,49]],inner:[[-215,10],[-162,10],[-160,41]],cut:[-58,98],ends:[true,false]});
  const bore=s.lathe({at:inlet,axis:2,outer:[[-70,15],[0,15]],inner:[[-70,9],[0,9]],tint:active===0?[ink,.14]:null});
  const inletPipe=unit(0,active,bore.front+bore.back+c.ring(inlet,2,9,ink,1.5,paper)+flow([[-99,31,100],[-99,31,76]],ink,t,2.7)+arrow([-99,31,126],[-99,31,104],ink),ink);
  const section=(core,front)=>{
    const tone=core?cold:hot, i=core?3:1, turns=core?5:4;
    const r=core?8:31, start=core?102:-99, length=core?-267:215;
    // Tangential entry at positive y points down. The return stream
    // reverses its axial velocity and keeps the same sense of rotation.
    const point=v=>[start+v*length,r*Math.cos(turns*2*Math.PI*v),-r*Math.sin(turns*2*Math.PI*v)];
    const near=v=>{
      const [x,y,z]=point(v);
      return y*c.eye[1]+z*c.eye[2] >= (f.camera.perspective?r*r/850:0);
    };
    const width=active===i?4:2.7, n=turns*40;
    let body="";
    for(let j=0;j<n;) {
      const a=j, visible=near((j+.5)/n);
      do { j++; } while(j<n && near((j+.5)/n)===visible);
      if (visible!==front) continue;
      const pts=samples(j-a,v=>point((a+v*(j-a))/n));
      if (front && !core) body+=line(pts,"var(--well)",width+4);
      body+=line(pts,tone,width,"none",front?'opacity=".91"':'opacity=".54" stroke-dasharray="5 6"');
    }
    for (let j=0;j<turns;j++) {
      const v=(j+(t%1))/turns;
      if (near(v)===front) body+=c.pin(point(v),front?3.7:2.5,tone);
    }
    return unit(i,active,`<g class="${front?"near":"far"}-turns">${body}</g>`,tone);
  };
  const core=unit(3,active,flow([[104,0,0],[-248,0,0]],cold,t,outletWidth(p.fraction))+
    arrow([0,0,0],[-66,0,0],cold)+arrow([-211,0,0],[-248,0,0],cold,10),cold);
  const valve=unit(2,active,`<g class="valve-handle">
    ${s.turned({at:[cone,0,0],axis:0,moving:"along",outer:[[-55,0],[0,29],[6,29],[6,4],[44,4],[44,15],[50,15],[50,0]],tint:active===2?[hot,.3]:null})}
    ${line([[cone-12,0,0],[cone+47,0,0]],"transparent",36)}</g>`);
  const exhaust=[-1,1].map(k=>{
    const a=[105,0,33*k], b=[161,0,33*k], d=[241,0,44*k];
    return unit(2,active,flow([a,b,d],hot,t,outletWidth(1-p.fraction))+arrow(a,[126,0,33*k],hot)+arrow(b,d,hot,10));
  }).join("");
  const caption=(i,body,tone=hot)=>unit(i,active,
    `<g font-weight="${active===i?600:400}">${body}</g>`,tone);
  const model=`<g class="plant vortex">
    ${facing<0?valve:""}${facing>0?stub.back+long.back:long.back+stub.back}
    ${section(false,false)}${section(true,false)}${core}${section(true,true)}${section(false,true)}
    ${facing>0?stub.front+inletPipe+long.front:long.front+inletPipe+stub.front}${exhaust}${facing>0?valve:""}
    <g transform="translate(4 135) scale(.76)">${endView(t,55,193)}</g>
    ${caption(0,label(255,22,"Inlet · "+p.inlet.toFixed(1)+" K",ink),ink)}
    ${caption(3,label(86,302,"Cold core",cold,18,"start"),cold)}
    ${caption(1,label(255,302,"Outer swirl",hot,18))}
    ${caption(2,label(496,302,"Valve",active===2?hot:ink,18,"end"))}
  </g>`;
  // Keep the keys over their respective ends after a half-turn.
  // At broadside the two ends are equidistant from the camera.
  const outlet=(sign,temperature,title,tone)=>{
    const depth=Math.abs(c.eye[0])<.01?"":sign===facing?"Near · ":"Far · ";
    return {key:[title,tone],reading:depth+temperature.toFixed(1)+" K",
      gauge:x=>outletThermometer(x,55,p.inlet,temperature,tone)};
  };
  const outlets=sides(c,[-169,0,0],[157,0,0],
    outlet(-1,p.cold,"Cold · "+split+"%",cold),outlet(1,p.hot,"Hot · "+(100-split)+"%",hot));
  return {c,model,labels:outlets.map(o=>o.key),
    notes:label(13,46,outlets[0].reading,ink,18,"start")+label(497,46,outlets[1].reading,ink,18,"end")+
      outlets[0].gauge(69)+outlets[1].gauge(441)};
}

return {vortexSpace};
})();
// labs/jet-space.js
const module123 = (() => {
const { scene, circle, ink, soft, paper, wall, hot, cold, round } = module8;
const { solid, smooth, callouts } = module112;
const { vanes, airflow } = module92;
const { jetReadings, tracer, glowOf } = module90;
const { forces } = module89;
const { burnerSignals, throatRadius } = module119;
const { jetSignals } = module116;

// The ramjet cut open along its side. Distances are along x, from the lip of the inlet.
const open = [-52,112];
function ramjetSpace(f) {
  const {path:p,gas:g,t,leg,plot,going:it} = f, active = t===4 ? 4 : leg;
  const c = scene(f.camera,[150,0,0],760,-24), heated = p.heat>0, tone = heated ? hot : cold;
  const mach = p.states[4].mach, throat = mach>1, lip = throat ? 27+6*Math.min(3,mach-1) : 27;
  c.fit([[-62,0,0],...[0,120,235].flatMap(x => circle([x,0,0],0,62)),...circle([330,0,0],0,44),[408,0,0],...(it ? [[60,0,-95],[250,0,-95]] : [])],486,214,255,136);
  const s = solid(c), jet = jetSignals(p);
  const bore = smooth([[0,33],[40,37],[100,50],[222,50],[262,40],[285,throat ? 22 : 27],...(throat ? [[330,lip]] : [[300,27]])],5);
  const skin = bore.map(([x,r],i) => [x,r+(x<40 ? 1.5+5.5*x/40 : x>262 ? 7-4*(x-262)/(bore.at(-1)[0]-262) : 7)]);
  const shell = { ...s.lathe({ at:[0,0,0], axis:0, outer:skin, inner:bore, cut:open }) };
  const zone = ["","",""], spike = s.turned({ at:[0,0,0], axis:0, outer:smooth([[-34,0],[14,18],[44,20],[98,4],[104,0]],5), tint:active<2 ? [cold,.25] : null });
  const q = s.frame(0).q, at = (x,r) => [x,q[1]*r,q[2]*r];
  const end = bore.at(-1)[0], exit = [end,.5*(throat ? lip : 27)];
  const stream = side => {
    const into = [[-60,24],[0,26.5],[40,29],[98,33],[150,33]].map(([x,r]) => at(x,side*r));
    const out = [[150,33],[222,33],[262,26],[285,throat ? 13 : 16],exit,[end+40+jet.reach,exit[1]]].map(([x,r]) => at(x,side*r));
    return c.flow(into,cold,t,jet.intake)+c.arrow(into[0],into[1],cold,7)+c.flow(out,tone,t,jet.exhaust)+c.arrow(out.at(-2),out.at(-1),tone,8);
  };
  const ring = (x,r) => s.lathe({ at:[x,0,0], axis:0, outer:[[0,r],[9,r+5]], inner:[[0,r-.01],[9,r+1.5]], width:1.2 });
  const gutters = [ring(128,17),ring(128,34)];
  const flame = heated ? s.flame({ at:[133,0,0], axis:0, reach:55+75*p.heat/1200, r:20+14*p.heat/1200, t, tail:.2 }) : "";
  const plume = heated ? s.flame({ at:[end-2,0,0], axis:0, reach:34+jet.reach*1.1, r:exit[1]*1.5, t, peak:.06, tail:.25, name:"jet-plume", core:false }) : "";
  // The air that the charts follow, on its way past the spike and through the nozzle.
  const parcel = tracer(t,p,[-50,0,112,226,end],throat ? 285 : end,[[-60,24],[0,26.5],[40,29],[98,33],[222,33],[262,26],[285,throat ? 13 : 16],exit],(x,y) => c.pt(at(x,-y)));
  // An engine in flight: a booster under it, two plates that brake, and a wall that glows.
  let below = "", over = "", hole = "";
  if (it) {
    const glow = Math.round(8*glowOf(it))/8, low = -82, out = it.braking;
    const pod = s.turned({ at:[0,0,low], axis:0, outer:smooth([[60,0],[78,10],[96,13],[222,13],[227,8],[238,13],[238,0]],3) });
    below = `<g class="booster">${[110,204].map(x => c.line([[x,0,low+12],[x,0,-54]],soft,4)).join("")}${it.boosting ? s.flame({ at:[238,0,low], axis:0, reach:96, r:13, t, peak:.12, tail:.1, name:"booster-flame" }) : ""}${pod}</g>`;
    const plate = side => { const far = out ? 24 : 34, high = out ? 77 : 47; return c.line([[230,-18,side*57],[230,18,side*57],[230+far,18,side*high],[230+far,-18,side*high],[230,-18,side*57]],out ? cold : ink,1.5,wall); };
    over = `<g class="air-brake">${plate(1)}${plate(-1)}</g>`;
    if (glow) {
      const band = s.lathe({ at:[0,0,0], axis:0, outer:[[112,57.4],[224,57.4]], inner:[[112,49.6],[224,49.6]], cut:open, tint:[hot,.7*glow], width:1 });
      shell.back += band.back;
      over = band.front+over;
    }
    if (it.burnt) { const back = s.frame(0).p.map(v => -49*v); hole = `<g class="burnt-liner">${c.line([[152,-8],[163,6],[174,-3],[186,9],[198,-6],[190,-19],[174,-13],[160,-20],[152,-8]].map(([x,z]) => [x+back[0],back[1],back[2]+z]),hot,2.4,"var(--well)")}</g>`; }
  }
  const model = `<g class="plant ramjet">${below}${shell.back}${hole}${stream(-1)}${gutters.map(r => r.back).join("")}${spike}${flame}${gutters.map(r => r.front).join("")}${plume}${stream(1)}${shell.front}${over}${s.reach(0,0,[-60,30],[0,34])}${s.reach(1,0,[0,38],[112,56])}${s.reach(2,0,[112,57],[226,57])}${s.reach(3,0,[226,57],[285,34],[end,lip+4])}${it ? "" : parcel}</g>${it ? forces(it) : jetReadings(p,g,plot)}`;
  const names = [["Flight",[-50,0,0],cold],["Diffuser",at(60,42),cold],["Burner",at(165,52),tone],["Nozzle",at(285,throat ? 24 : 29),tone]];
  const notes = callouts(c,names.map(([name,point,tone],i) => ({ name, point, tone:active===i ? tone : ink, leg:i, row:"top" })),{active});
  return { c, model, notes, labels:[], description:`${g.T.toFixed(1)} K, ${Number(g.P.toPrecision(4))} kPa, ${g.speed.toFixed(1)} m/s` };
}

// One can of a gas turbine's burner: the casing, the liner with its holes, and the flame.
function burnerSpace(f) {
  const {path:p,t} = f, c = scene(f.camera,[150,0,0],760,-24), jet = burnerSignals(p), fuel = p.burn.fuel==="hydrogen" ? cold : hot;
  c.fit([[-50,0,0],...[0,150].flatMap(x => circle([x,0,0],0,64)),...circle([318,0,0],0,40),[372,0,0]],480,206,255,150);
  const s = solid(c), q = s.frame(0).q, at = (x,r) => [x,q[1]*r,q[2]*r];
  const casing = smooth([[0,30],[24,31],[62,56],[196,56],[250,34],[318,33]],5), liner = smooth([[44,13],[72,36],[190,36],[244,29],[262,29]],5);
  const shell = s.lathe({ at:[0,0,0], axis:0, outer:casing.map(([x,r]) => [x,r+6]), inner:casing, cut:[-52,112] });
  const inner = s.lathe({ at:[0,0,0], axis:0, outer:liner.map(([x,r]) => [x,r+3]), inner:liner, cut:[-44,104], section:soft });
  // The holes of the liner, through which the rest of the air joins.
  const holes = [[88,5],[138,7],[178,7]].flatMap(([x,r]) => [150,180,210].map(a => { const v = a*Math.PI/180, n = [0,1,2].map(i => Math.cos(v)*s.frame(0).p[i]+Math.sin(v)*q[i]), o = n.map((y,i) => y*36+(i ? 0 : x)); return c.line(circleAt(o,n,r),ink,1,"var(--well)"); })).join("");
  const nozzle = s.turned({ at:[0,0,0], axis:0, outer:[[14,0],[14,8],[40,8],[52,12],[60,7],[60,0]] });
  const swirl = s.rotor({ at:[56,0,0], axis:0, angle:0, rows:[{ s:0, root:10, tip:19, count:10, chord:9, twist:1.1, still:true }] });
  const stream = (pts,tone,width) => c.flow(pts,tone,t,width);
  const air = side => stream([[-44,18],[0,18],[24,20],[62,48],[150,49],[186,48]].map(([x,r]) => at(x,side*r)),cold,jet.intake)+c.arrow(at(-44,side*18),at(-14,side*18),cold)
    +[88,138,178].map((x,i) => stream([at(x-9,side*48),at(x,side*40),at(x+10,side*(i ? 14 : 24))],cold,jet.intake*.7)+c.arrow(at(x,side*36),at(x+10,side*(i ? 14 : 24)),cold,6)).join("");
  const outlet = side => stream([[206,15],[262,15],[368,15]].map(([x,r]) => at(x,side*r)),hot,jet.exhaust)+c.arrow(at(330,side*15),at(368,side*15),hot);
  const flame = s.flame({ at:[62,0,0], axis:0, reach:60+110*jet.flame, r:14+18*jet.flame, t, tone:fuel, tail:.15 });
  const line = s.pipe([[-46,0,0],[16,0,0]],{ tone:fuel, width:7+jet.fuelWidth*.5, t, flow:jet.fuelWidth });
  const model = `<g class="burner-core">${(shell.back+air(-1)+inner.back+holes+line+nozzle+swirl+flame+outlet(-1)+outlet(1)+inner.front+air(1)+shell.front).replaceAll('stroke-dasharray="3 12"','class="stream" stroke-dasharray="3 12"')}</g>`;
  const notes = callouts(c,[{ name:"Inlet", value:Math.round(p.states[1].T)+" K", point:at(4,30), tone:cold, row:"top" },{ name:"Constant pressure", point:at(150,62), tone:soft, row:"top" },{ name:"Outlet", value:Math.round(p.states[2].T)+" K", point:at(300,38), tone:hot, row:"top" },
    { name:p.burn.symbol+" fuel", value:(p.burn.fuelMass*1000).toFixed(1)+" g", point:[-20,0,0], tone:fuel, row:"bottom" },{ name:"Air supplied", value:p.burn.excess.toFixed(2)+" × required", point:at(120,-50), tone:ink, row:"bottom" },{ name:"Heat released", value:p.heat.toFixed(1)+" kJ", point:at(210,0), tone:hot, row:"bottom", lead:false }]);
  return { c, model, notes, labels:[], description:`Burner. ${p.burn.symbol}, ${(p.burn.fuelMass*1000).toFixed(1)} g for each kilogram of air. Inlet ${Math.round(p.states[1].T)} K, outlet ${Math.round(p.states[2].T)} K` };
}
function circleAt(o,n,r) {
  const v = Math.abs(n[0])<.9 ? [1,0,0] : [0,1,0], a = [n[1]*v[2]-n[2]*v[1],n[2]*v[0]-n[0]*v[2],n[0]*v[1]-n[1]*v[0]], b = [n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]];
  return Array.from({length:17},(_,i) => { const w = i*Math.PI/8; return o.map((x,k) => x+r*(Math.cos(w)*a[k]+Math.sin(w)*b[k])); });
}

// A gas turbine in one line: the compressor, burners round the shaft, the turbine and the
// shaft to the load. Its casing is cut open along its side.
// What a gas turbine that runs by itself shows: its flame, its flows and its hot blades.
function turning(it) {
  const flame = Math.min(1,it.now.feed/it.it.feed), flow = Math.min(1.4,Math.abs(it.flow)/airflow), moving = flow>.01;
  return { flame, fuelWidth:flame ? 1.5+3*flame : 0, intake:moving ? 1.5+3.5*flow : 0, exhaust:moving ? 1.5+3.5*flow : 0, load:Math.min(1,it.now.load/it.it.net),
    vanes:it.it.open ? 1 : vanes(it.it,Math.max(.05,it.n)), glow:Math.round(10*Math.max(0,Math.min(1,(it.blades-850)/Math.max(200,it.params.blades-850))))/10 };
}
function turbineSpace(f) {
  const {path:p,gas:g,t,leg,going:it} = f, [a,b,h,d] = it ? it.reach : p.states, active = t===4 ? 4 : leg, c = scene(f.camera,[10,0,0],820,-24), jet = it ? turning(it) : burnerSignals(p), fuel = p.burn.fuel==="hydrogen" ? cold : hot;
  c.fit([...circle([-190,0,0],0,66),...circle([150,0,0],0,70),[276,0,0],[-236,0,0],[196,0,96]],488,216,255,162);
  const s = solid(c), { q, p:near } = s.frame(0), at = (x,r) => [x,q[1]*r,q[2]*r], spin = it ? 5*it.angle : t*6.5;
  const hub = 17, small = throatRadius(56,a,b), late = throatRadius(58,h,d); // the passage follows the volume of the gas
  const tone = i => i===active ? [i===0 || i===3 ? cold : hot,.3] : null, cut = [-50,112];
  const part = (profile,i,o={}) => s.lathe({ at:[0,0,0], axis:0, outer:profile.map(([x,r]) => [x,r+6]), inner:profile, cut, tint:tone(i), ends:[i===0,i===3], ...o });
  const compressor = part(smooth([[-190,58],[-176,56],[-66,small+2],[-52,small+2]],5),0), burner = part(smooth([[-52,small+2],[-30,56],[40,56],[56,late+2]],5),1), turbine = part(smooth([[56,late+2],[126,60],[142,60]],5),2);
  const tail = part(smooth([[142,60],[172,56],[196,52]],4),3);
  const row = (list,from,to,tip,still,more) => list.map(x => ({ s:x, root:hub, tip:tip[0]+(tip[1]-tip[0])*(x-from)/(to-from)-2, count:still ? 11 : 13, chord:still ? 6 : 8, twist:still ? -.5 : .75, still, ...more }));
  const line = (x0,x1,n) => Array.from({length:n},(_,i) => x0+(x1-x0)*i/(n-1));
  const shaft = s.rotor({ at:[0,0,0], axis:0, angle:spin, blade:wall, body:soft,
    rows:[...(it ? [{ s:-187, root:hub, tip:56, count:13, chord:7, twist:-.25-1.1*(1-jet.vanes), still:true }] : []),...row(line(-176,-66,6),-176,-66,[56,small+2]),...row(line(68,126,4),56,126,it?.melted ? [hub+(late-hub)*.4,hub+12] : [late+2,60],false,it && { tint:[hot,.75*jet.glow] })],
    hub:[[-206,0],[-190,hub-3],...line(-170,-60,6).map(x => [x,hub]),[-40,8],[44,8],[60,hub],[78,hub],[96,hub],[116,hub],[142,hub],[166,7],[236,7],[240,7]] });
  // The burners stand round the shaft. Those on the open side are left out.
  const cans = [0,1,2,3,4,5].map(i => i*60+30).map(v => { const w = v*Math.PI/180, o = [0,1,2].map(k => 33*(Math.cos(w)*near[k]+Math.sin(w)*q[k])); return { v, o, deep:Math.cos(w) }; });
  const can = ({o}) => s.turned({ at:o, axis:0, outer:[[-34,0],[-30,9],[30,10],[38,6],[38,0]], tint:tone(1), width:1.1 });
  const shown = { o:at(0,33) }, lit = (side) => { const o = at(0,side*35), body = s.lathe({ at:o, axis:0, outer:[[-34,7],[-28,13],[28,13],[38,8]], inner:[[-34,4],[-28,11],[28,11],[38,6]], cut:[-70,110], width:1.1 });
    return body.back+(it && !jet.flame ? "" : s.flame({ at:[-26,o[1],o[2]], axis:0, reach:22+34*jet.flame, r:5+6*jet.flame, t, tone:fuel }))+body.front; };
  const way = it?.flow<0 ? list => list.toReversed() : list => list;
  const wide = 2.4, flows = side => c.flow(way([[-232,40],[-190,40],[-66,hub+(small-hub)*.55],[-46,small*.8],[-34,35]].map(([x,r]) => at(x,side*r))),cold,t,jet.intake)+c.arrow(...way([at(-232,side*40),at(-198,side*40)]),cold)
    +c.flow([[38,35],[58,hub+(late-hub)*.6],[130,42],[196,40]].map(([x,r]) => at(x,side*r)),hot,t,jet.exhaust);
  const out = c.flow([[180,0,36],[204,0,44],[214,0,92]],hot,t,active===3 ? 7 : wide)+c.arrow([204,0,44],[214,0,92],hot,9);
  const duct = s.pipe([[-18,...at(0,92).slice(1)],[-30,...at(0,58).slice(1)],[-30,...at(0,44).slice(1)]],{ tone:fuel, width:6+jet.fuelWidth*.6, t, flow:jet.fuelWidth, corner:8 });
  const work = it ? s.turned({ at:[0,0,0], axis:0, outer:[[236,0],[236,24],[242,28],[272,28],[278,24],[278,0]], tint:jet.load>.02 ? [cold,.15+.4*jet.load] : null }) : c.line([[240,0,0],[272,0,0]],ink,3)+c.arrow([240,0,0],[274,0,0],ink,6+10*p.W/p.gross), drive = it && !(it.now.gives>1e3) ? "" : c.arrow([20,0,0],[-22,0,0],"var(--paper)",5+8*Math.min(1,p.drive/Math.max(1e-9,p.gross)));
  const starter = it ? s.turned({ at:[0,0,0], axis:0, outer:[[-240,0],[-240,11],[-236,14],[-212,14],[-206,9],[-206,0]], tint:it.starting ? [hot,.7] : null }) : "";
  const model = `<g class="gas-turbine">${starter}${[compressor,burner,turbine,tail].map(x => x.back).join("")}${cans.filter(x => x.deep<-.2).map(can).join("")}${flows(-1)}${shaft}${drive}${lit(-1)}${lit(1)}${flows(1)}${[tail,turbine,burner,compressor].map(x => x.front).join("")}${duct}${out}${work}${s.reach(0,0,[-190,64],[-52,small+8])}${s.reach(1,0,[-52,62],[56,62])}${s.reach(2,0,[56,late+8],[142,66])}${s.reach(3,0,[142,66],[200,58])}</g>`;
  const colour = i => i===active ? (i===0 ? cold : hot) : ink;
  const notes = callouts(c,[{ name:"Compressor", point:at(-128,(62+small)/2+5), leg:0, tone:colour(0), row:"top" },{ name:"Combustor · "+p.burn.symbol, point:at(-10,62), leg:1, tone:i(1), row:"top" },{ name:"Turbine", point:at(104,61), leg:2, tone:colour(2), row:"top" },{ name:"Exhaust", point:[210,0,70], leg:3, tone:colour(3), row:"top" },
    { name:Math.round(g.T)+" K", point:[0,0,0], row:"bottom", lead:false, size:20 },{ name:"Shaft", point:[172,0,-5], tone:soft, row:"bottom" },{ name:it ? "Generator" : "Work", point:[256,0,0], row:"bottom" },...(it ? [{ name:"Starter", point:[-224,0,0], tone:it.starting ? hot : soft, row:"bottom" }] : []),{ name:Math.round(g.P)+" kPa", point:[-120,0,0], row:"bottom", lead:false }],{active});
  function i(k) { return k===active ? hot : fuel; }
  return { c, model, notes, labels:[], description:`Gas turbine. Compressor, ${p.burn.symbol} burner and turbine on one shaft. ${Math.round(g.T)} K, ${Math.round(g.P)} kPa` };
}

return {ramjetSpace, burnerSpace, turbineSpace};
})();
// labs/spatial.js
const module124 = (() => {
const { scene, sideOn, circle, ink, soft, paper, wall, hot, cold, label, repeat } = module8;
const { stirlingSpace, pistonSpace } = module115;
const { rocketSpace } = module117;
const { raceSpace } = module118;
const { steamSpace, coldSpace } = module120;
const { vortexSpace } = module122;
const { particleCount, position } = module53;
const { ramjetSpace, burnerSpace, turbineSpace } = module123;
const { heightFor, isoHeight, dial, scale, ownDial, ownPort, gasHeat } = module55;
const { energyBands } = module54;
const { contactSpace } = module62;
const { units } = module49;


function gasSpace(f,movable) {
  const {gas:g,capacity,path,leg,kind}=f, planar=g.dim===2;
  const c=scene(f.camera,[0,0,-124],530);
  const {line,tube,pt}=c;
  const rim=z=>planar?[[-72,0,z],[72,0,z]]:circle([0,0,z],2,72);
  const h=volume=>-isoHeight(heightFor(volume,capacity));
  const top=h(g.V), floor=h(0), locked=kind==="isochoric" && !movable;
  c.fit([...rim(floor),...rim(-60),[-24,0,0],[24,0,0]],206,250,246,146);
  const box=planar?line([[-72,0,-60],...rim(floor),[72,0,-60]],soft,2,"var(--well)",'fill-opacity=".8"'):
    tube([0,0,floor],[0,0,-60],2,72,72,soft,"var(--well)",.72);
  const lid=planar?line(rim(top),ink,6):tube([0,0,top],[0,0,top+8],2,71,71,ink,wall,.36);
  const [u,v]=pt([0,0,top+44]);
  const handle=`<g id="piston" data-shape="${planar?"plane":"disc"}"><g class="piston-face" fill="${ink}">${lid}</g>
    <g class="handle${locked?" locked":""}">
    ${line([[0,0,top],[0,0,top+63]],locked?soft:ink,5)}
    ${line([[-24,0,top+63],[24,0,top+63]],locked?soft:ink,5)}
    ${movable||locked?c.pin([0,0,top+44],16,paper)+(locked?
      `<path transform="translate(${u} ${v})" d="M-4 0v-5a4 4 0 1 1 8 0V0M-7 -1H7V9H-7Z" fill="${soft}" stroke="${soft}" stroke-width="2"/>`:
      label(u,v+6,"↕",ink,21)):""}
    ${movable&&!locked?`<rect x="${u-48}" y="${v-32}" width="96" height="64" fill="transparent"/>`:""}
    </g></g>`;
  const q=(path.states[leg+1] ?? g).Q-path.states[leg].Q;
  const complete=f.t===path.kinds.length && path.kinds.length>1;
  const mode=complete?"complete":kind==="adiabatic"?"insulated":q>0?"in":q<0?"out":"none";
  const radius=Math.min(2.9,Math.max(.65,c.zoom()*(top-floor)/3));
  const particles=`<g id="particles" fill="var(--particle)">${repeat(particleCount(g.n),()=>`<circle r="${radius}"/>`)}</g>`;
  const {unit,pUnit}=units(g.dim);
  const name={in:"Heat in",out:"Heat out",none:"No heat",complete:"Net heat",insulated:"Insulated"}[mode];
  const heat=(complete?g.Q:g.Q-path.states[leg].Q).toFixed(1);
  // The dial and scale stay upright, including when the cylinder is
  // viewed end-on. Connect the scale to the projected rim.
  const read=y=>244-(265-y);
  const edge=rim(top).map(pt).reduce((a,b)=>a[0]>b[0]?a:b);
  const mark=read(heightFor(g.V,capacity));
  const arrow=(dir,x)=>`<path class="flow-${dir}" d="M${x} 298v-18m-6 6l6 -6 6 6M${x+25} 298v-18m-6 6l6 -6 6 6" fill="none" stroke="${dir==="in"?hot:cold}" stroke-width="3" ${dir==="out"?'transform="translate(0 578) scale(1 -1)"':""}/>`;
  const tone=mode==="in"?hot:mode==="out"?cold:ink;
  c.volumeY=value=>pt([0,0,h(value)+44])[1];
  c.particle=(i,distance,traversals)=>{
    const {x,y,z}=position(i,g.dim,distance,traversals);
    const point=pt([.7*x,.7*z,floor+(top-floor)*y]);
    return {transform:"translate("+point.join(" ")+")",opacity:.85};
  };
  const shelf=`<path d="M${edge.join(" ")}L358 ${mark}" fill="none" stroke="${hot}" stroke-width="1.5" stroke-dasharray="3 4"/>
    ${scale(capacity,g.V,mark,unit,read,358)}`;
  if (f.both) {
    const gauges=!f.labels || f.labels.includes("gauges");
    return {c,labels:[],own:true,model:`${gauges ? dial(g.P,pUnit,ownPort(pt([0,0,floor])[0]),ownDial) : ""}
      <g class="gas-space" fill="var(--well)">${box}</g>${particles}${handle}
      ${gauges ? shelf+gasHeat(g.T) : ""}${energyBands(f,{lid:pt([0,0,top+8]),reach:66,labels:f.labels})}`};
  }
  const model=`<g data-heat="${mode}">
    ${dial(g.P,pUnit,"M126 158H"+pt([0,0,floor])[0])}
    <g class="gas-space" fill="var(--well)">${box}</g>${particles}${handle}
    ${shelf}
    <g text-anchor="middle" font-size="19" fill="${tone}">
      ${label(78,33,g.T.toFixed(1)+" K")}
      <text class="direction" x="78" y="63">${name}</text>
      <text class="reference" x="78" y="63">${path.kinds.length===1?"Net heat":"Leg "+(leg+1)+" heat"}</text>
      ${label(78,87,heat+" J",tone)}
    </g>
    ${complete || mode==="insulated" ? "" : arrow("in",234)+arrow("out",234)}
  </g>`;
  return {c,model,labels:[],description:(locked?"Piston locked. ":"")+name+" · "+heat+" J"};
}

// The machines with solid parts. Their Flat view is the same drawing from the side.
const solids = { engines:f=>pistonSpace(f,false), "four-stroke":f=>pistonSpace(f,true),
  ramjet:ramjetSpace, combustion:burnerSpace, brayton:turbineSpace, rankine:steamSpace, refrigeration:coldSpace,
  vortex:vortexSpace, "staged-combustion":rocketSpace, race:raceSpace };
const isSolid = name => Object.hasOwn(solids,name);
function spatial(demo,frame,movable=false) {
  const render={ temperature:contactSpace, stirling:stirlingSpace, ...solids }[demo.name] ?? gasSpace;
  const {c,model,labels,description,spots,notes:extra="",own}=render(frame,movable);
  frame.report?.(spots,c.pt);
  const notes=labels.map(([value,tone],i)=>label(i%2?497:13,i<2?22:304,value,tone,19,i%2?"end":"start")).join("");
  return {c,svg:`<g class="orbit-model" stroke-linecap="round" stroke-linejoin="round">
    ${own ? "" : `<desc id="heat-description">${demo.title.replaceAll("&","&amp;")}. ${frame.t<4 && demo.phases?.[frame.leg] ? demo.phases[frame.leg]+". " : ""}${description??labels.map(v=>v[0]).join(". ")}</desc>`}
    ${model}${extra}${notes}</g>`};
}
// The same from the side, as the picture of a lab without a camera.
const sideView = demo => (frame, movable=false) => spatial(demo,{...frame,camera:frame.camera ?? sideOn},movable).svg;

return {isSolid, spatial, sideView};
})();
// labs/machine.js
const module125 = (() => {
// The cycle is drawn slowly enough to follow. Advance in proportion to
// shaft speed during motion, then hold dead centre to show heat transfer.
function crankTimeline(path) {
  const samples = 80, seconds = [0];
  let a = path.states[0];
  for (let i = 1; i <= 4 * samples; i++) {
    const b = path.at(i / samples);
    // Integrate dt = dθ/ω by the trapezium rule, slowed by a factor of 216.
    // Each idealised instantaneous heat transfer gets one display second.
    const dt = a.angle === b.angle ? 1 / samples
      : 216 * (b.angle - a.angle) * 60 / (4 * Math.PI) * (1 / a.rpm + 1 / b.rpm);
    seconds.push(seconds[i - 1] + dt);
    a = b;
  }
  // With `round` it runs on into the next turns, so that fast playback
  // neither stops at the end of each one nor loses the time left over.
  return function advance(t, elapsed, round = false) {
    const pos = t * samples, i = Math.floor(pos), turn = seconds.at(-1);
    if (i >= seconds.length - 1 && !round) return 4;
    const begun = i >= seconds.length - 1 ? 0 : seconds[i] + (pos - i) * (seconds[i + 1] - seconds[i]);
    let target = begun + elapsed, j = i;
    if (target >= turn || i >= seconds.length - 1) {
      if (!round) return 4;
      target %= turn;
      j = 0;
    }
    while (seconds[j + 1] <= target) j++;
    return (j + (target - seconds[j]) / (seconds[j + 1] - seconds[j])) / samples;
  };
}

const cycleName = path => path.cycle === "otto" ? "Otto" : "Diesel";
const percent = path => (100 * path.efficiency).toFixed(1) + "%";
const joules = value => value.toFixed(1).replace("-", "−") + " J";

function machineMath({ path, gas }, wheel) {
  const readings = [
    ["P", "Pressure", gas.P.toFixed(2), "kPa"],
    ["V", "Volume", (1000 * gas.V).toFixed(1), "mL"],
    ["T", "Temperature", gas.T.toFixed(1), "K"],
    ["K", "Wheel energy", gas.kinetic.toFixed(1), "J"],
    ["Wₗ", "To load", gas.loadWork.toFixed(1), "J"],
  ];
  const omega = gas.rpm * Math.PI / 30;
  return wheel ? {
    readings, equation: "<var>K</var> = ½ <var>Iω²</var>",
    substitution: `<span>½ × ${path.inertia.toFixed(2)} × (${omega.toFixed(1)} rad/s)²</span> <strong>≈ ${joules(gas.kinetic)}</strong>`,
  } : {
    readings, equation: "<var>η</var> = <var>Wₙₑₜ</var> / <var>Qᵢₙ</var>",
    substitution: `<span>${joules(path.W)} / ${path.heat} J</span> <strong>≈ ${percent(path)}</strong>`,
  };
}

function machineSummary({ path, other }) {
  const cycles = path.cycle === "otto" ? [path, other] : [other, path];
  return `<h2>Same compression and heat input</h2>
    <table><thead><tr><th>Cycle</th><th>Heat out</th><th>Work</th><th>Efficiency</th></tr></thead>
    <tbody>${cycles.map(p => `<tr class="${p === path ? "active" : ""}"><td>${cycleName(p)}</td>
      <td>${joules(p.heat - p.W)}</td><td>${joules(p.W)}</td><td>${percent(p)}</td></tr>`).join("")}</tbody></table>
    <p>${path.cycle === "otto" ? "Otto adds heat at constant volume." : "Diesel adds heat at constant pressure as the piston moves."}
    Both reject heat at constant volume.</p>
    <h2>Flywheel and load</h2>
    <p>The shaft runs from ${Math.round(path.minRpm)} to ${Math.round(path.maxRpm)} rpm against a constant ${path.torque.toFixed(1)} N·m load. The flywheel gives back energy during compression and stores it again during expansion.</p>`;
}

const machineGuide = `<h3>A piston, a crank and a flywheel</h3>
  <p>The crank turns from 0° at bottom dead centre to 180° at the top and back to 360°. The connecting rod is 3.5 crank radii long. The cylinder contains a fixed charge of ideal air, initially at 100 kPa and 300 K in 500 mL. The shading changes from blue to orange as the air warms.</p>
  <p>Compression takes work. The flywheel keeps the crank turning while the gas resists it. During expansion the gas drives the shaft. A wheel with greater rotational inertia smooths out the speed variation for the same work.</p>
  <p>Tap a phase to study its midpoint. The timeline shows one closed cycle. Playback slows the motion and holds the crank angle to show instantaneous heat transfers at fixed volume. The rpm reading gives the modelled shaft speed.</p>
  <h3>Four processes</h3>
  <p>1. Compress the air without heat transfer. The compression ratio r equals the largest volume divided by the smallest.</p>
  <p>2. Add heat at constant volume for Otto, or constant pressure for Diesel. For the same heat input the temperature rises more in Otto because the piston does no work during heating.</p>
  <p>3. Expand without heat transfer. On both adiabats PV<sup>γ</sup> is constant. The model uses γ = 1.4 and U = 5nRT/2 for diatomic air with fixed heat capacities.</p>
  <p>4. Reject heat at constant volume to recover the initial state. The P–V loop encloses the net work. On this diagram 1000 kPa·mL equals 1 J. The T–S loop encloses the same net heat for these internally reversible paths. Efficiency η = Wₙₑₜ / Qᵢₙ.</p>
  <h3>Track the energy</h3>
  <p>Wheel energy K = ½Iω², where I is in kg·m² and ω is the shaft speed in rad/s (rpm × π/30). The wheel starts at 1800 rpm. Its change in energy is the work by the gas minus work against the atmosphere and the load.</p>
  <p>Atmospheric work is 100 kPa × (V − V₁) with V in litres. A constant load torque Wₙₑₜ/(2π) takes the entire net work over one revolution. Wheel energy therefore returns to its starting value.</p>
  <p>This air-standard model replaces combustion and gas exchange with heat transfers. It omits friction, piston inertia, intake and exhaust strokes. The efficiencies describe the ideal cycles at matched settings. Actual engines can operate at different compression ratios.</p>`;

return {crankTimeline, cycleName, machineMath, machineSummary, machineGuide};
})();
// labs/models.js
const module126 = (() => {
const { cranked } = module0;
const { LiveEngine } = module5;
const { statistics } = module45;
const { choice, define, range } = module6;
const { state, process, paths, carnot, defaultInteractions } = module46;
const { hottest, gasFloor, firstFloor, firstSize, hotFloor, coldLimits } = module47;
const { ByHand } = module48;
const { energyCard } = module56;
const { energyChart } = module57;
const { engineCycle } = module58;
const { contact } = module59;
const { contactStage } = module62;
const { contactChart } = module64;
const { systems } = module107;
const { withEnergies } = module110;
const { isSolid, sideView } = module124;
const { crankTimeline } = module125;
const { chamber, carnotCapacity } = module55;
const { chart } = module50;

const dim = choice("Dimensions", [["3", "3D"], ["2", "2D"]], "3");
const model = choice("Equation of state", [
  ["ideal", "Ideal gas"], ["vdw", "van der Waals"], ["virial", "Virial expansion (through B₃)"],
], "ideal");
const colour = choice("Particle colour", [
  ["thermal", "Temperature scale"], ["blackbody", "Blackbody (brightened)"],
], "thermal", { look: true });
const interacting = p => p.model !== "ideal";
const gasSettings = {
  dim, model,
  a: range("Attraction a", [0, 1200, 10], defaultInteractions.a, { unit: "J·L/mol²", when: interacting }),
  b: range("Excluded volume b", [0, 1.2, 0.01], defaultInteractions.b, { unit: "L/mol", when: interacting }),
};
const amount = range("Amount of gas", [0.5, 2, 0.05], 1, { unit: "mol" });
const initial = floor => range("Initial temperature", [10, hottest, 5], 300,
  { unit: "K", limits: p => [floor(p), hottest] });
const scale = (label, min, max, value, more) => range(label, [min, max, 0.05], value, { unit: "×", ...more });
const byHand = p => p.route === "hand", looping = p => byHand(p) && p.goal === "loop";
const pictures = { stage: chamber, chart };
const clock = (end) => ({ end, pace: (_, sim) => sim.pace ?? 1 / 3, step: 1, unit: "leg" });

// Position counts legs of a path. It has no physical time scale.
function simulation(model) {
  return {
    t: 0,
    seek(t) { this.t = t; },
    advance(by) { this.t += by; },
    frame() {
      const { path } = model;
      const leg = Math.min(path.kinds.length - 1, Math.floor(this.t));
      return { ...model, t: this.t, leg, kind: path.kinds[leg], gas: path.at(this.t) };
    },
  };
}

const gas = define({
  name: "ideal-gas", title: "Gas laws", tab: "Gas laws",
  line: "Drag the piston. How does the pressure change?",
  pictures, clock: clock(1),
  params: {
    ...gasSettings,
    kind: choice("Process", [
      ["isothermal", "Isothermal"], ["isobaric", "Isobaric"], ["isochoric", "Isochoric"], ["adiabatic", "Adiabatic"],
    ], "isothermal"),
    volume: range("Volume", [8, 36, 0.1], 24, { unit: "L", when: p => p.kind !== "isochoric" }),
    finalT: range("Final temperature", [10, hottest, 5], 450, {
      unit: "K", when: p => p.kind === "isochoric", limits: p => [gasFloor(p, true), hottest],
    }),
    startT: initial(gasFloor), amount, colour,
  },
  simulate(params) {
    const { dim, model, kind, startT, amount, volume, finalT } = params;
    const a = state(amount, startT, 16, Number(dim), model, params);
    const fixed = kind === "isochoric";
    const x0 = fixed ? a.T : a.V;
    const x1 = fixed ? finalT : volume;
    const locus = x => process(a, kind, x);
    const at = t => locus(x0 + t * (x1 - x0));
    const path = { kinds: [kind], states: [at(0), at(1)], at };
    return simulation({ path, locus, limits: fixed ? [gasFloor(params, true), hottest] : [8, 36], capacity: 36 });
  },
});

const temperature = define({
  name: "temperature", title: "What is temperature?", tab: "Temperature", system: true, fluid: "Helium and argon",
  line: "Which way will heat flow? Connect the two sealed gases. The colder gas gains more entropy per joule than the hotter gas loses.",
  clock: {end:1, pace:()=>1/6, step:.1, unit:"fraction"},
  pictures: {stage:contactStage, chart:contactChart}, plots:["slope","equilibrium","atoms"],
  params: {
    dim,
    ta: range("Helium · initial temperature", [150,900,5], 600, {unit:"K"}),
    tb: range("Argon · initial temperature", [150,900,5], 300, {unit:"K"}),
    na: range("Helium", [.5,4,.1], 1, {unit:"mol"}),
    nb: range("Argon", [.5,4,.1], 2, {unit:"mol"}),
  },
  simulate(params) {
    const at = f => contact(params,f);
    return simulation({path:{params, kinds:["contact"], states:[at(0),at(1)], at}});
  },
});

const first = define({
  name: "first-law", title: "First law of thermodynamics", tab: "First law",
  line: "Heat that goes in stays in the gas or leaves as work. Which path makes the gas do more work?",
  pictures: { stage: chamber, chart, energy: energyChart, card: energyCard }, clock: clock(2), box: "0 0 510 350", buttons: true,
  params: {
    route: choice("Path", [["heat", "Pressure first"], ["expand", "Volume first"], ["hand", "By hand"]], "heat"),
    goal: choice("Goal", [["meet", "Same end"], ["loop", "Back to start"]], "meet", { when: byHand }),
    heating: choice("Piston while you heat", [["locked", "Locked"], ["free", "Free"]], "locked", { look: true, when: byHand }),
    load: choice("Changing the load", [["once", "All at once"], ["grains", "Grain by grain"]], "once", { look: true, when: p => byHand(p) && p.heating === "free" }),
    walls: choice("Walls", [["tight", "Insulated"], ["leaky", "Leaky"]], "tight", { when: byHand }),
    leak: range("Leak to the room", [1, 20, 0.5], 4, { unit: "W/K", when: p => byHand(p) && p.walls === "leaky" }),
    pressure: scale("Pressure ratio", 0.25, 4, 2, { when: p => !looping(p) }),
    expansion: scale("Volume ratio", 0.5, 2.5, 2, { when: p => !looping(p) }),
    startT: initial(firstFloor),
    ...gasSettings, colour,
  },
  simulate(params) {
    const { dim, model, route, startT, pressure, expansion, walls, leak } = params;
    const start = state(1, startT, firstSize, Number(dim), model, params);
    const loop = looping(params), both = loop ? [] : paths(start, pressure, expansion), capacity = 32;
    if (route !== "hand") {
      const i = route === "heat" ? 0 : 1;
      return simulation({ path: both[i], other: both[1 - i], both, capacity });
    }
    const hand = new ByHand(start, loop ? start : both[0].states[2], { loop, leaky: walls === "leaky", conductance: leak });
    return {
      hand,
      // What was done so far stays as it is when only the next moves leak.
      set({ walls }, changed) { if (changed.some(key => key !== "walls")) return false; hand.leaky = walls === "leaky"; return true; },
      get pace() { return hand.pace; },
      get t() { return hand.t; },
      get end() { return hand.end; },
      seek(t) { hand.seek(t); },
      advance(by) { hand.advance(by); },
      frame() {
        const { path, t } = hand, leg = Math.max(0, Math.min(path.kinds.length - 1, Math.floor(t)));
        return { path, other: both[0] ?? null, both, hand, capacity, t, leg, kind: path.kinds[leg] ?? "none", gas: hand.gas };
      },
    };
  },
});

const engine = define({
  name: "carnot", title: "Carnot engine", tab: "Carnot",
  line: "Follow the cycle, then reverse it to pump heat from cold to hot.",
  pictures: { ...pictures, chart: withEnergies("carnot",chart) }, clock: clock(4),
  params: {
    ...gasSettings,
    mode: choice("Machine", [["engine", "Heat engine"], ["fridge", "Refrigerator"], ["pump", "Heat pump"]], "engine"),
    hot: range("Hot reservoir", [15, hottest, 5], 500, { unit: "K", limits: p => [hotFloor(p), hottest] }),
    cold: range("Cold reservoir", [10, hottest - 5, 5], 300, { unit: "K", limits: coldLimits }),
    ratio: scale("Hot isotherm ratio", 1.2, 3, 2),
    colour,
  },
  simulate(params) {
    const { dim, model, hot, cold, ratio, mode } = params;
    const initialSize = 10;
    const path = carnot(1, hot, cold, ratio, initialSize, mode !== "engine", Number(dim), model, params);
    // Size the ruler for the whole ratio slider. The ideal adiabat gives
    // the largest stroke because excluded volume reduces the expansion.
    const maximum = initialSize * engine.params.ratio.max * (hot / cold) ** (Number(dim) / 2);
    return simulation({ path, capacity: carnotCapacity(maximum) });
  },
});

const machine = define({
  name: "engines", title: "Piston engines", tab: "Otto & Diesel",
  line: "Compare Otto and Diesel cycles with ideal air. Change the flywheel inertia and watch the shaft speed.",
  pictures: { stage: sideView({ name: "engines", title: "Piston engines", phases: ["Compress","Heat","Expand","Cool"] }), chart: withEnergies("engines",chart) }, clock: clock(4),
  params: {
    cycle: choice("Cycle", [["otto", "Otto"], ["diesel", "Diesel"]], "otto"),
    compression: range("Compression ratio", [6, 20, 0.1], 10, { unit: "×" }),
    heat: range("Heat input per cycle", [300, 900, 5], 750, { unit: "J" }),
    inertia: range("Flywheel inertia", [0.04, 0.20, 0.01], 0.08, { unit: "kg·m²" }),
  },
  simulate(params) {
    const path = engineCycle(params);
    const other = engineCycle({ ...params, cycle: params.cycle === "otto" ? "diesel" : "otto" });
    return simulation({ path, other, capacity: path.states[0].V, crankTime: crankTimeline(path) });
  },
});

const processLabs = systems.map(spec => define({
  ...spec, system: true, pictures: { ...(isSolid(spec.name) ? { stage: sideView(spec) } : {}), ...spec.pictures, chart: withEnergies(spec.name,spec.pictures.chart) }, clock: clock(4),
  simulate(params) {
    if (params.physics==="real" && cranked(params.drive)) return new LiveEngine(params,spec.calculate);
    const going = spec.run?.(params);
    if (going) return going;
    const path = spec.calculate(params);
    return simulation({ path, crankTime: path.drive === "wheel" || cranked(path.drive) ? crankTimeline(path) : null });
  },
}));

const labs = [gas, temperature, first, engine, machine, ...processLabs, ...statistics];

return {gas, temperature, first, engine, machine, labs};
})();
// labs/spectrum.js
const module127 = (() => {
const { blackbodyRGB, peakMicrons, relativeRadiance } = module35;
const { noteTable } = module9;

const text = (x, y, str, anchor = "middle") => `<text x="${x}" y="${y}" text-anchor="${anchor}">${str}</text>`;
const fmt = n => Number(n.toFixed(2));

// The band is a schematic key to wavelengths. The swatch in the header
// integrates the whole visible spectrum, including light away from the peak.
const visible = [
  [380, "#8e5cff"], [450, "#426cff"], [490, "#29cae6"], [535, "#56df84"],
  [580, "#ffe45a"], [625, "#ff903c"], [700, "#ff4c48"], [780, "#bd2648"],
].map(([nm, colour]) =>
  `<stop offset="${Math.log(nm / 380) / Math.log(780 / 380)}" stop-color="${colour}"/>`).join("");

function spectrumChart({ T }) {
  const peak = peakMicrons(T);
  const region = peak < 0.38 ? "UV" : peak > 0.78 ? "IR" : "visible";
  // Keep the scale fixed for typical experiments. At either extreme extend
  // just one end so both the peak and the visible band remain in view.
  const lo = Math.min(0.02, peak / 3.5), hi = Math.max(60, peak * 6);
  const span = Math.log10(hi / lo);
  const left = 72, right = 484, top = 68, base = 251;
  const x = wavelength => fmt(left + (right - left) * Math.log10(wavelength / lo) / span);
  const y = fraction => fmt(base - (base - top) * fraction);
  const blue = x(0.38), red = x(0.78), width = fmt(red - blue);
  const ticks = [];
  for (let d = Math.floor(Math.log10(lo)); d <= Math.floor(Math.log10(hi)); d++) {
    for (const m of span < 4.5 ? [1, 3] : [1]) {
      const wavelength = Number(`${m}e${d}`);
      if (lo <= wavelength && wavelength <= hi) ticks.push(wavelength);
    }
  }

  // Include Wien's peak exactly, even between samples on the log scale.
  const curve = Array.from({ length: 211 }, (_, i) => lo * 10 ** (span * i / 210));
  curve.splice(Math.ceil(210 * Math.log10(peak / lo) / span), 0, peak);
  noteTable(() => ({ columns:["Wavelength (µm)","Normalised B"], rows:curve.map(w => [w,relativeRadiance(T,w)]) }));
  const points = curve.map(w => `${x(w)} ${y(relativeRadiance(T, w))}`);
  return `<defs><linearGradient id="visible-band">${visible}</linearGradient></defs>
    <g font-size="16" fill="currentColor">
      <g font-size="18" fill="var(--ink)" font-weight="500">
        <circle cx="24" cy="18" r="10" fill="rgb(${blackbodyRGB(T)})" stroke="var(--edge)"/>
        ${text(43, 24, Number(T.toFixed(1)) + " K", "start")}
        ${text(right, 24, `Peak ${peak.toPrecision(3)} µm · ${region}`, "end")}
      </g>
      ${text((left + blue) / 2, 50, "UV")}
      ${text((blue + red) / 2, 50, "Visible")}
      ${text((red + right) / 2, 50, "IR")}
      ${ticks.map(w => `<path d="M${x(w)} ${top}V${base}" stroke="var(--grid)"/>${text(x(w), base + 21, w)}`).join("")}
      ${[0, .25, .5, .75, 1].map(v => `<path d="M${left} ${y(v)}H${right}" stroke="var(--grid)"/>${text(left - 9, y(v) + 5, v, "end")}`).join("")}
      <g fill="url(#visible-band)">
        <rect class="visible-band" x="${blue}" width="${width}" y="56" height="5"/>
        <rect x="${blue}" y="${top}" width="${width}" height="${base - top}" opacity=".2"/>
      </g>
      <g fill="var(--ink)" font-size="17">
        <g transform="translate(16 160) rotate(-90)">${text(0, 0, "Normalised Bλ")}</g>
        ${text((left + right) / 2, 303, "Wavelength (µm, log scale)")}
      </g>
      <path d="M${left} ${top}V${base}H${right}" fill="none" stroke="var(--edge)"/>
      <path d="M${x(peak)} ${top}V${base}" stroke="var(--soft)" stroke-dasharray="4 4" stroke-width="1.5"/>
      <path class="planck" d="M${points.join("L")}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round"/>
      <circle class="wien-peak" cx="${x(peak)}" cy="${top}" r="5.5" stroke="var(--paper)" stroke-width="2" fill="var(--accent)"/>
    </g>`;
}

return {spectrumChart};
})();
// labs/texcast.js
const module128 = (() => {
// TeXCast calls svg() in Node for a PDF page and mount() in the live deck.
// Every mount has its own clock. A slide's time is the lab's path position
// (one per leg), so reversing a transition reproduces the same picture.
const { labs, gas, first, engine, machine } = module126;
const { Run } = module52;
const { settle } = module6;
const { particleProjection, travelHeight } = module55;
const { particleRGB } = module61;
const { speedChart, correctionChart } = module63;
const { spectrumChart } = module127;
const { flywheelChart } = module80;
const { cameraState, projectionCamera } = module8;
const { energyColours } = module54;
const { spatial, isSolid } = module124;
const { sharedPlot } = module110;

const off = value => ["off", "false", "0", "no", "flat"].includes(String(value));
const start = demo => demo === gas ? 1 : demo.steady ? 2 : 0;

function settings(demo, values) {
  const { time, play, depth, yaw, pitch, picture, plot, theme = "light", ...params } = values;
  if (time != null && !Number.isFinite(+time)) throw new RangeError("Expected a finite lab time");
  if (theme !== "dark" && theme !== "light") throw new RangeError("Expected a light or dark theme");
  // TeXCast interpolates numeric keys unless the author sets types={dim=discrete}.
  if (params.dim > 2 && params.dim < 3) params.dim = Math.round(params.dim);
  const name = picture === "chart" || picture === "plot" ? plot ?? demo.plots?.[0] ?? "pv"
    : picture ?? plot ?? "stage";
  const plots = demo.plots ?? (demo === machine ? ["pv", "ts", "potential", "lost", "flywheel"]
    : ["pv", ...(demo === first ? ["energy"] : []), "speeds", "spectrum", "corrections", ...(demo === engine ? ["ts", "potential", "lost"] : [])]);
  if (name !== "stage" && !(name === "card" && demo.pictures.card) && !plots.includes(name)) throw new RangeError(`Unknown picture for ${demo.name}: ${name}`);
  return {
    params: settle(demo, params), theme, picture: name, time: time == null ? null : +time,
    play: !demo.static && time == null && !off(play) && (name === "stage" || name === "card" || !(demo === gas || demo.steady || demo.name === "vortex")),
    depth: !off(depth), plot: plots.includes(plot) ? plot : undefined,
    camera: !off(depth) && (depth==="3d" || depth==="perspective" || yaw!=null || pitch!=null)
      ? cameraState(yaw,pitch,depth==="3d" || depth==="perspective") : undefined,
  };
}

// Integrate the illustrative particle speeds from a fixed starting point.
// Unlike a live random bath, this permits seeking in either direction. The
// tracks and temperature scale are the same as in the standalone chamber.
function populate(svg, frame, seconds) {
  const { t, path } = frame;
  let distance = 0, traversals = 0, index = 0;
  function move(gas, elapsed) {
    const step = elapsed * 34 * Math.sqrt(gas.T / 300);
    distance += step;
    traversals += step / travelHeight({ ...frame, gas });
  }
  for (let u = 0; u < t; u += .125) {
    const span = Math.min(.125, t - u);
    move(path.at(u + span / 2), 3 * span);
  }
  move(frame.gas, seconds);
  const heat = svg.match(/data-heat="(\w+)"/)?.[1];
  return svg.replace(/<g id="particles"[^>]*>[\s\S]*?<\/g>/, dots =>
    dots.replace(/<circle r="([^"]+)"\/>/g, (_, r) => {
      const p = frame.scene ? frame.scene.particle(index++,distance,traversals) : particleProjection(index++, frame, distance, traversals, frame.front, frame.depth);
      return `<circle r="${r}" transform="${p.transform}" opacity="${p.opacity}"/>`;
    }))
    .replace(/<text class="reference"[^>]*>.*?<\/text>/g, "")
    .replace(/<path class="flow-(in|out)"[^>]*\/>/g, (arrow, dir) => dir === heat ? arrow : "");
}

function pictureOf(run, options, seconds) {
  const { demo } = run;
  const { picture } = options;
  if (demo.stats) {
    const frame = {...run.frame,params:run.params,light:options.theme==="light",plot:picture==="stage" ? options.plot ?? demo.plots[0] : picture};
    return picture==="stage" ? demo.pictures.stage(frame) : demo.pictures.chart(frame,picture);
  }
  const depth = options.depth && !(demo.name==="temperature" && run.frame.gas.dim===2);
  const frame = { ...run.frame, params:run.params, depth, light:options.theme==="light", camera:projectionCamera(depth,options.camera,isSolid(demo.name)), plot:options.plot, front: !depth };
  if (picture === "card") return populate(demo.pictures.card({ ...frame, front: true, depth: false }), { ...frame, front: true, depth: false }, seconds);
  if (picture === "energy" && demo === first) return demo.pictures.energy(frame);
  if (picture === "stage") {
    const projected = frame.camera && spatial(demo,frame);
    const body = projected?.svg ?? demo.pictures.stage(frame, false);
    frame.scene = projected?.c;
    if (demo === gas || demo === first || demo === engine) return populate(body, frame, seconds);
    if (demo.steady) return body.replaceAll('class="stream"', `stroke-dasharray="8 8" stroke-dashoffset="${-32 * seconds / .65}"`);
    return body;
  }
  if (picture === "speeds") return speedChart(frame.gas);
  if (picture === "spectrum") return spectrumChart(frame.gas);
  if (picture === "corrections") return correctionChart(frame.gas);
  if (picture === "flywheel") return flywheelChart(frame);
  return demo.pictures.chart(frame, demo.system || sharedPlot(demo.name,picture) ? picture : picture === "ts");
}

// Resolve the page palette before handing SVG to librsvg. A unique prefix
// on live paint servers lets two differently themed figures share a slide.
function draw(run, settings, box, themes, prefix, seconds = 0) {
  const { width, height } = box;
  if (!(Number.isFinite(+width) && +width > 0 && Number.isFinite(+height) && +height > 0)) {
    throw new RangeError("Expected positive component dimensions in mm");
  }
  const palette = { ...energyColours[settings.theme], ...themes[settings.theme] };
  // A lab with more to draw around its apparatus has a taller picture.
  const view = settings.picture === "stage" && run.demo.box || "0 0 510 314", tall = view.split(" ")[3];
  const light = settings.theme === "light";
  const colour = run.params.colour;
  const outline = light && colour === "blackbody"
    ? ' stroke="var(--soft)" stroke-width="1.4" paint-order="stroke"' : "";
  const body = pictureOf(run, settings, seconds)
    .replace('id="particles"', 'id="particles"' + outline)
    .replace(/var\(--([\w-]+)\)/g, (_, name) => {
      if (name === "particle") return `rgb(${particleRGB(run.frame.gas.T, colour, light)})`;
      return palette[name];
    })
    .replace(/(id="|url\(#)([\w-]+)/g, `$1${prefix}$2`)
    .replace(/ style="cursor:[^"]*"/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${+width}mm" height="${+height}mm" viewBox="${view}" color="${palette.soft}" font-family="Arial, sans-serif">
    <title>${run.demo.title.replaceAll("&", "&amp;")}</title>
    <rect width="510" height="${tall}" fill="${palette.paper}"/>${body}</svg>`;
}

let serial = 0;
function mount(demo, el, values, box, themes) {
  const prefix = `thermo-${++serial}-`;
  const run = new Run(demo, {}, {seed:42});
  const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  let options, id, last, seconds = 0, closed = false;
  const render = () => { el.innerHTML = draw(run, options, box, themes, prefix, seconds); };
  function tick(now) {
    if (closed) return;
    const elapsed = Math.min(.08, (now - (last ?? now)) / 1000);
    last = now;
    if (demo === gas || demo.steady) seconds += elapsed;
    else {
      if (run.frame.crankTime) run.seek(run.frame.crankTime(run.t, elapsed));
      else run.advance(elapsed * run.pace);
      if (run.t >= run.end) run.seek(0);
    }
    render();
    id = requestAnimationFrame(tick);
  }
  function schedule() {
    if (id != null) cancelAnimationFrame(id);
    id = last = null;
    if (options.play && !reduced?.matches) id = requestAnimationFrame(tick);
  }
  function update(next) {
    if (closed) return;
    const previous = options, t = previous ? run.t : start(demo);
    options = settings(demo, next);
    // Slide settings specify the bath from sweep zero. Only the live
    // gallery retains an evolved grid when the bath is changed.
    const outcome = run.set(options.params);
    if (demo.name==="lattice" && outcome==="kept") run.reset();
    run.seek(options.time ?? t);
    if (options.time !== null) seconds = 0;
    render();
    if (previous?.play !== options.play) schedule();
  }
  update(values);
  reduced?.addEventListener("change", schedule);
  return { update, destroy() {
    closed = true;
    if (id != null) cancelAnimationFrame(id);
    reduced?.removeEventListener("change", schedule);
    run.close();
    el.innerHTML = "";
  } };
}

function components(themes) {
  return Object.fromEntries(labs.map(demo => [`thermokit-${demo.name}`, {
    svg(values, box) {
      const options = settings(demo, values);
      const run = new Run(demo, options.params, {seed:42});
      run.seek(options.time ?? start(demo));
      try { return draw(run, options, box, themes, `thermo-${demo.name}-`); }
      finally { run.close(); }
    },
    mount: (el, values, box) => mount(demo, el, values, box, themes),
  }]));
}

return {components};
})();
const components = module128.components({"light":{"ink":"#1b1a21","text":"#35333f","soft":"#5d5a6b","line":"#d4d2dc","paper":"#ffffff","strong":"#000000","edge":"#8b8798","mid":"#a5a1b2","well":"#f3f2f6","panel":"#f3f2f6","code":"#eceaf1","trough":"#d4d2dc","accent":"#ae531b","blue":"#166b9b","grid":"#d4d2dc"},"dark":{"ink":"#f1eff6","text":"#cfccd9","soft":"#a9a6b6","line":"#34323f","paper":"#000000","strong":"#ffffff","edge":"#5d5a6b","mid":"#6d6a7b","well":"#0d0c11","panel":"#131219","code":"#1b1a23","trough":"#2b2935","accent":"#ed9c65","blue":"#67c5ed","grid":"#34323f"}});
function register(deck = globalThis.TeXCast) {
  for (const [name, spec] of Object.entries(components)) deck.component(name, spec);
}
globalThis.ThermoKitDemos = { components, register };
if (typeof globalThis.TeXCast?.component === "function") register();
})();
