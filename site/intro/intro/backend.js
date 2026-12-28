// Private ThermoKit a075e1b2, extracted from bundled lab.
globalThis.TK={...(()=>{
// Reversible, quasistatic paths of a fixed amount of monatomic gas.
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

// Integrate W = ∫ P dV, then use ΔU = Q − W. For an adiabat Q is zero by definition.
function work(a, b, kind) {
  switch (kind) {
    case "isochoric": return 0;
    case "isobaric": return a.P * (b.V - a.V);
    case "adiabatic": return -energyChange(a, b);
    case "isothermal": return a.T * entropyChange(a, b) - energyChange(a, b);
    default: throw new RangeError("Unknown process " + kind);
  }
}

// Accumulate from a common starting state to avoid drift in the internal energy.
function advance(initial, from, to, kind) {
  const W = from.W + work(from, to, kind);
  const dU = energyChange(initial, to);
  const Q = kind === "adiabatic" ? from.Q : W + dU;
  if (!Number.isFinite(W) || !Number.isFinite(Q)) throw new RangeError("Energy transfer out of range");
  return { ...to, Q, W, dU };
}

// At fixed size thermal pressure is linear in T. Evaluate its slope at 1 K.
function atPressure(start, P, V) {
  const { ideal, excluded, attraction, third } = corrections({ ...start, T: 1, V });
  return sameGas(start, (P - attraction) / (ideal + excluded + third), V);
}

function endpoint(start, kind, x) {
  const { T, V, dim } = start;
  if (kind === "isochoric") return sameGas(start, x, V);
  positive(x, dim === 2 ? "Area" : "Volume");
  if (kind === "isobaric") return x === V ? start : atPressure(start, start.P, x);
  if (kind === "adiabatic") return sameGas(start, T * Math.exp(-2 * expansion(start, x) / dim), x);
  if (kind === "isothermal") return sameGas(start, T, x);
  throw new RangeError("Unknown process " + kind);
}

const origin = (s) => ({ ...sameGas(s, s.T, s.V), Q: 0, W: 0, dU: 0 });

/** Take one leg to x (L in 3D, m² in 2D), or to temperature x in kelvin for an
 * isochoric leg. The returned Q, W and dU refer to this leg alone. */
function process(start, kind, x) {
  const a = origin(start);
  return advance(a, a, endpoint(a, kind, x), kind);
}

// Prescribe the exact corners so that a closed cycle returns to its initial state.
// The parameter t counts legs, with linear progress in V (T at constant V).
function route(corners, kinds) {
  const states = [origin(corners[0])];
  for (const [i, kind] of kinds.entries()) {
    states.push(advance(states[0], states[i], corners[i + 1], kind));
  }
  function at(t) {
    if (!Number.isFinite(t) || t < 0 || t > kinds.length) throw new RangeError("Position outside the path");
    if (Number.isInteger(t)) return states[t];
    const i = Math.floor(t);
    const from = states[i];
    const field = kinds[i] === "isochoric" ? "T" : "V";
    const x = from[field] + (states[i + 1][field] - from[field]) * (t - i);
    return advance(states[0], from, endpoint(from, kinds[i], x), kinds[i]);
  }
  const { Q, W, dU } = states[kinds.length];
  return { states, kinds, at, Q, W, dU };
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

return {R, defaultInteractions, virialCoefficients, corrections, state, entropyChange, process, paths, carnot};})(),...(()=>{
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

const bounce = x => 1-Math.abs(x-2*Math.floor(x/2)-1);

// Straight paths and elastic bounces in a two-dimensional rectangular box.
// Time is measured in box widths travelled at the one-axis thermal speed.
// Initial Cartesian velocities are independent unit normal variates.
function expansion({mode,count,left},{random}) {
  const rate = 50, intervals = 6*rate;
  const tick = t => Math.floor(t*rate+Math.max(1e-8,Number.EPSILON*t*rate));
  const x = Math.round(count*left/100)/count;
  const na = mode==="vacuum" ? count : Math.round(x*count), nb = count-na;
  const ds = mixingEntropy(mode,count,x);
  const initial = Array.from({length:count},(_,i)=>{
    const a = i<na, speed = Math.sqrt(-2*Math.log1p(-random())), angle = 2*Math.PI*random();
    return {a,u:a ? random()*x : x+random()*(1-x),v:random(),
      du:speed*Math.cos(angle),dv:2*speed*Math.sin(angle)};
  });
  // A coarse partition only sees how many of each species occupy each side.
  // Stirling's leading entropy reduces to minus a sum of binary divergences
  // from uniform density. Combining counts first erases artificial labels.
  function deficit(l,r) {
    if (!l && !r) return 0;
    return (l ? l*Math.log(l/((l+r)*x)) : 0) + (r ? r*Math.log(r/((l+r)*(1-x))) : 0);
  }
  function measure(t) {
    let la = 0, lb = 0;
    for (const p of initial) if (bounce(p.u+t*p.du)<x) p.a ? la++ : lb++;
    const gap = mode==="same" ? deficit(la+lb,count-la-lb) : deficit(la,na-la)+deficit(lb,nb-lb);
    return {t,la,lb,change:t===0 ? 0 : ds-gap};
  }
  const trace = [measure(0)];
  return {
    t:0,
    advance(by) {
      const t = this.t+by, end = tick(t);
      if (!(by>0 && Number.isSafeInteger(end))) return;
      // The initial velocities give the exact positions at any time.
      for (let n=Math.max(tick(this.t)+1,end-intervals);n<=end;n++) trace.push(measure(n/rate));
      if (trace.length>intervals+1) trace.splice(0,trace.length-intervals-1);
      this.t = Math.abs(t-end/rate)<1e-10 ? end/rate : t;
    },
    save() {
      return {t:this.t};
    },
    load(data) {
      if (!Number.isFinite(data?.t) || data.t<0 || !Number.isSafeInteger(tick(data.t))) return false;
      this.t = data.t;
      trace.length = 0;
      trace.push(measure(tick(data.t)/rate));
      return true;
    },
    frame() {
      const {t} = this;
      const particles = initial.map(p=>({a:p.a,u:bounce(p.u+t*p.du),v:bounce(p.v+t*p.dv)}));
      return {mode,x,count,na,nb,ds,particles,trace:[...trace],...measure(t)};
    },
  };
}

return {mixingEntropy, expansion};})(),...(()=>{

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
const { radius: r, powerRod, displacerRod, powerBore, displacerBore, hotGap, coldGap, powerGap, duct } = linkage;
const swept = .6; // m³/kg in the displacer tube (600 mL for 1 g)
const powerSweep = swept*(powerBore/displacerBore)**2;

function slider(theta, length) {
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

function gammaStirling({hot=900, cold=300, lead=90, inertia=.08, regeneration=80} = {}) {
  for (const [value,lo,hi,name] of [[hot,500,1500,"Hot reservoir"],[cold,250,450,"Cold reservoir"],
    [lead,60,120,"Crank lead"],[inertia,.04,.2,"Inertia"],[regeneration,0,100,"Regeneration"]]) {
    if (!Number.isFinite(value) || value<lo || value>hi) throw new RangeError(name+" out of range");
  }
  const phase = lead*turn/360, epsilon = regeneration/100;
  const vMin = swept*(1+(hotGap+coldGap)/(2*r)) + powerSweep*(powerGap+duct)/(2*r);
  function state(theta) {
    const [power,dp] = slider(theta,powerRod);
    const [displacer,dd] = slider(theta+phase,displacerRod);
    const v = vMin+powerSweep*power, vHot = swept*(displacer+hotGap/(2*r)), vCold = v-vHot;
    const P = R/(vHot/hot + vCold/cold);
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


const module11=(()=>{
// The camera looks towards the centre of a bounding sphere. Screen y
// points down. The two projections share the same axes and target.
const rad = Math.PI/180;
const isoPitch = Math.atan(1/Math.SQRT2)/rad;
const round = x => +x.toFixed(2);
const ink="var(--ink)";
const soft="var(--soft)";
const paper="var(--paper)";
const wall="var(--trough)";
const hot="var(--accent)";
const cold="var(--blue)";
const repeat = (n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join("");
const samples = (n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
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
// All non-flat views, including the zero-angle pose, use one scene.
function projectionCamera(depth,camera) {
  return depth ? camera ?? cameraState(0,0,false) : undefined;
}
function basis(camera, azimuth=45) {
  const a=(azimuth+camera.yaw)*rad, b=(isoPitch+camera.pitch)*rad;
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
    zoom=Math.min(width/(r-l),height/(b-t));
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
  return { fit,pt,line,ring,tube,pin,order,unit,flow,arrow,hit,eye,zoom:()=>zoom };
}

return {isoPitch, round, ink, soft, paper, wall, hot, cold, repeat, samples, label, stroke, add, cameraState, projectionCamera, basis, circle, scene};})();
const {scene,circle,samples,repeat,ink,soft,paper,wall,hot,cold,label}=module11;
const fmt=x=>+x.toFixed(3),clamp=x=>Math.min(1,Math.max(0,x));
function innerRadius(radius,inertia) {
  return inertia == null ? radius*65/77 : radius*(1-(1-.7**4)*inertia/.2)**.25;
}


function reservoirTint({hot,cold}) {
  const heat = (hot-500)/1000;
  return { warm:fmt(.16+.55*heat), cool:fmt(.16+.55*(450-cold)/200), flame:fmt(.5+.75*heat) };
}

// A dark cell can recover heat. Colour in the part currently charged.
// Use the full transfer capacity as the denominator even at zero recovery.
function matrixCell(path,gas,count,i) {
  const portion = f => fmt(clamp(count*f-i));
  return { active:portion(path.regeneration/100), full:portion((gas.inventory ?? gas.stored)/path.capacity) };
}


function callout(c,x,title,point) {
  const [u,v]=c.pt(point);
  return `<g pointer-events="none">${label(x,22,title,soft,17)}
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

function gamma(f) {
  const {gas:g,path}=f, {radius:r, powerRod, displacerRod, hotGap, coldGap, powerGap, powerBore,displacerBore}=linkage;
  const front=14, rear=-126, right=-146, left=right-96-2*r-hotGap-coldGap;
  const head=-powerRod-r-8-powerGap;
  const c=scene(f.camera,[-120,-50,0],705,-23);
  c.fit([ ...circle([0,0,0],1,80),...circle([0,rear,0],1,34),
    ...circle([left,front,0],0,32),...circle([head,rear,0],0,23),
    [left,front,-85],[0,front,-85],[0,rear,-85],[head,rear,-85],[left,front,40],[right,front,40] ]);
  const {pin,line,tube}=c;
  const {warm,cool,flame}=reservoirTint(path);
  const bore=(a,b,y,r,col,fill,alpha)=>tube([a,y,0],[b,y,0],0,r,r,col,fill,alpha);
  function crank(theta,x,y,tone) {
    if(f.drawCrank)return f.drawCrank(c,theta,x,y,tone);
    const web=y+(y===rear?9:-9), u=-r*Math.cos(theta), z=r*Math.sin(theta);
    const A=[0,web,0], B=[u,web,z], C=[u,y,z], D=[x,y,0];
    return `<g class="crank-link">${line([A,B],ink,13)}${line([A,B],tone,8)}
      ${line([B,C],soft,9)}${pin(A,5,wall)}
      ${line([C,D],paper,10)}${line([C,D],ink,6)}${line([C,D],wall,2)}
      ${pin(C,5,tone)}${pin(D,4,tone)}</g>`;
  }
  const xp=-powerRod-r+2*r*g.power, xd=-displacerRod-r+2*r*g.displacer;
  const d=left+hotGap+2*r*g.displacer, tee=right-coldGap/2;
  const port=head+powerGap/2, bend=-73;
  const pipe=(pts,tone,offset)=>line(pts,soft,8)+line(pts,paper,5)+c.flow(pts,tone,offset,2.4);
  const support=line([[left,front,-85],[0,front,-85],[0,rear,-85],[head,rear,-85]],soft,3)+
    line([[-168,front,-85],[-168,front,-26]],soft,6)+line([[-117,rear,-85],[-117,rear,-20]],soft,6)+
    [-82,-27].map(y=>line([[-13,y,-85],[0,y,0],[13,y,-85],[-13,y,-85]],soft,2,wall)).join("");
  const shaft=`<g class="common-shaft">${tube([0,f.drawCrank?rear:rear+9,0],[0,f.drawCrank?front:front-9,0],1,6,6,ink,soft,1)}
    ${[-82,-27].map(y=>tube([0,y-6,0],[0,y+6,0],1,11,11,soft,wall,1)).join("")}</g>`;
  const power=bore(head,-104,rear,powerBore,soft,wall,.22)+bore(head,xp-8,rear,powerBore,cold,cold,cool)+
    bore(xp-8,xp+7,rear,powerBore-1,ink,wall,.94)+crank(g.angle,xp,rear,cold);
  const displacer=bore(left,right,front,displacerBore,soft,wall,.2)+
    bore(left,d,front,26,hot,hot,warm)+bore(d,d+96,front,25,ink,wall,.94)+bore(d+96,right,front,26,cold,cold,cool)+
    line([[d+96,front,0],[xd,front,0]],ink,4)+pin([right,front,0],5,wall)+
    crank(g.angle+path.lead*Math.PI/180,xd,front,hot);
  const duct=`<g class="transfer-duct">${pipe([[port,rear+powerBore,0],[port,bend,0],[tee,bend,0],[tee,front,38],[tee,front,26]],cold,-g.powerMass*2.5)}
    ${pipe([[left+hotGap/2,front,26],[left+hotGap/2,front,38],[tee,front,38]],hot,-g.hotMass*2.2)}
    ${pin([tee,front,38],4,cold)}
    ${matrix(c,path,g,6,i=>[-237+i*6,front,32],i=>[-237+i*6,front,44])}</g>`;
  const x=left+15, lamp=tube([x,front,-85],[x,front,-74],2,22,17,soft,wall,1)+
    line([[x,front,-74],[x,front,-63]],ink,4)+line([[x-8,front,-63],[x,front,-63+26*flame],[x+9,front,-62],[x-8,front,-63]],hot,3,hot,'class="flame"');
  const model=support+c.order([[[0,rear,0],power],[[0,-45,0],shaft],[[0,0,0],wheel(c,0,0,77,g.angle,path.inertia,true)],
    [[0,front,0],displacer]])+duct+lamp;
  return {c,power,shells:[bore(left,right,front,displacerBore,soft,wall,.2),bore(head,-104,rear,powerBore,soft,wall,.22)],model:`<g class="gamma-engine">${model}</g>`,notes:callout(c,233,"Gas duct",[tee,bend,0]),labels:[["Hot end · "+path.hot+" K",hot],["Power piston · "+path.cold+" K",cold],
    ["Displacer · "+path.lead+"° lead",hot],["Flywheel · "+Math.round(g.rpm)+" rpm"]]};
}


return {gamma,gammaStirling,linkage}})()};