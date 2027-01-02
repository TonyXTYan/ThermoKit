// Isothermal gamma Stirling engine. Both gas spaces share one pressure,
// with all cold connecting volume lumped into the power cylinder clearance.
// Dimensions in drawing units. The bores and stroke set all volume ratios.
export const linkage = {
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
export const tabletop = drive => drive === "pancake" || drive === "syringes";
export const cranked = drive => drive === "gamma" || tabletop(drive);

export function slider(theta, length, r) {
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
export const gammaLimits = { hot:[250,1500], cold:[250,1500], inertia:[.04,.2] };
export function eitherWay(engine, { hot, cold, ...more }, limits, cycle = gammaCycle) {
  const swapped = cold>hot;
  return { ...cycle({ ...engine, near:swapped && !engine.alpha },{ hot:Math.max(hot,cold), cold:Math.min(hot,cold), ...more },limits), swapped };
}
export function gammaStirling({hot=900, cold=300, lead=90, inertia=.08, regeneration=80} = {}) {
  return eitherWay(horizontal,{hot,cold,lead,inertia,regeneration},gammaLimits);
}

// The cycle of any isothermal engine with these two sliders. A displacer only
// moves air from one space to the other. In an alpha engine both pistons are
// sealed, so each changes the total. Its shaft angle starts at the smallest
// volume, halfway between the two cranks.
export function gammaCycle(engine, {hot,cold,lead,inertia,regeneration}, limits) {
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
