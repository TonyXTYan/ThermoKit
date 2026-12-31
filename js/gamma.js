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
const { radius: r, powerRod, displacerRod, powerBore, displacerBore, hotGap, coldGap, powerGap, duct } = linkage;
const swept = .6; // m³/kg in the displacer tube (600 mL for 1 g)
const powerSweep = swept*(powerBore/displacerBore)**2;

// Shared normalized slider travel and derivative for any valid crank radius.
// The rationalized projection loss and sin² half-angle avoid endpoint
// cancellation. The native horizontal engine and pancake use this helper.
export function gammaSlider(theta,length,radius=r) {
  if(!Number.isFinite(theta)||!Number.isFinite(length)||!Number.isFinite(radius)||radius<1e-12||length>1e12||length<=radius||Math.abs(theta)>1e6)
    throw new RangeError("Invalid gamma crank geometry");
  const c=Math.cos(theta),s=Math.sin(theta),dx=Math.sqrt(length**2-(radius*s)**2);
  return [Math.sin(theta/2)**2+radius*s*s/(2*(length+dx)),.5*s*(1+radius*c/dx)];
}
// R*amount or specific gas constant, in consistent P·V/T units.
export function gammaTwoZonePressure(charge,hotVolume,coldVolume,hot,cold){
  if(![charge,hotVolume,coldVolume,hot,cold].every(x=>Number.isFinite(x)&&x>0))
    throw new RangeError("Invalid gamma pressure state");
  const p=charge/(hotVolume/hot+coldVolume/cold);
  if(!Number.isFinite(p)||p<=0)throw new RangeError('Unrepresentable gamma pressure');
  return p;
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

export function gammaStirling({hot=900, cold=300, lead=90, inertia=.08, regeneration=80} = {}) {
  for (const [value,lo,hi,name] of [[hot,500,1500,"Hot reservoir"],[cold,250,450,"Cold reservoir"],
    [lead,60,120,"Crank lead"],[inertia,.04,.2,"Inertia"],[regeneration,0,100,"Regeneration"]]) {
    if (!Number.isFinite(value) || value<lo || value>hi) throw new RangeError(name+" out of range");
  }
  const phase = lead*turn/360, epsilon = regeneration/100;
  const vMin = swept*(1+(hotGap+coldGap)/(2*r)) + powerSweep*(powerGap+duct)/(2*r);
  function state(theta) {
    const [power,dp] = gammaSlider(theta,powerRod);
    const [displacer,dd] = gammaSlider(theta+phase,displacerRod);
    const v = vMin+powerSweep*power, vHot = swept*(displacer+hotGap/(2*r)), vCold = v-vHot;
    const P = gammaTwoZonePressure(R,vHot,vCold,hot,cold);
    const hotMass = P*vHot/(R*hot);
    // The cold port carries the change in gas mass inside the power bore.
    const powerMass = P*powerSweep*(power+powerGap/(2*r))/(R*cold);
    const T = cold+(hot-cold)*hotMass; // mass-weighted mean
    const dv = powerSweep*dp, dh = swept*dd;
    const flow = hot*cold*(dh*v-vHot*dv)/(cold*vHot+hot*vCold)**2;
    return {power,displacer,v,vHot,vCold,P,T,hotMass,powerMass,flow,u:cv*T,h:cp*T,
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
  const heat = expansion[steps]+loss, torque = W/turn;
  // With 1 g, kJ/kg of specific work gives the same number of joules.
  // Neglect mechanical friction, back pressure and reciprocating inertia.
  const rpm0 = 900, initial = .5*inertia*(turn*rpm0/60)**2;
  const speed = k => rpm0*Math.sqrt(k/initial);
  const [minRpm,maxRpm] = extrema(work.map((w,i) => speed(initial+w-W*i/steps)), a => {
    const angle = (a+turn)%turn;
    const [w] = integral(Math.floor(angle/step),angle);
    return speed(initial+w-torque*angle);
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
    const loadWork = W*t/4, kinetic = initial+(workDone-loadWork);
    const dm = s.hotMass-first.hotMass;
    const stored = -epsilon*transfer*dm;
    const Q = s.u-first.u+stored+workDone;
    const forward = angle<=peak ? dm : high-first.hotMass + (angle<=trough ? 0 : s.hotMass-low);
    const hotHeat = wh-(s.P*s.vHot-first.P*first.vHot)+(1-epsilon)*transfer*forward;
    const entropy = cp*dm*Math.log(hot/cold)-R*Math.log(s.P/first.P);
    return { ...s, s:entropy, stored, inventory:epsilon*transfer*(high-s.hotMass),
      angle, loadWork, kinetic, rpm:speed(kinetic), W:workDone, Q, hotHeat, coldHeat:Q-hotHeat };
  }
  return { cycle:"stirling", drive:"gamma", hot, cold, lead, inertia, regeneration, torque, at,
    states:[0,1,2,3,4].map(at), kinds:["expansion","expansion","compression","compression"],
    minRpm,maxRpm, vMin, vMax:vMin+powerSweep, capacity:transfer*(high-low),
    W, Q:W, heat, rejected:heat-W, efficiency:W/heat, carnot };
}
