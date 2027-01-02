import { rankine } from "./fluids.js";

// Five engines that get the same heat between the same hot and cold temperatures. Each one
// uses its ideal cycle on 1 kg, and then as much air or steam as the heat needs. Air has
// constant heat capacities. T in kelvin, q and w in kJ/kg, heat, work and waste in J, and
// the mass of air or steam in grams.
export const R = .287, cv = 2.5*R, cp = 3.5*R;
const k = .4, kp = .4/1.4, swept = 3; // γ − 1, (γ − 1)/γ, and the Stirling engine's volume ratio
// What the steam tables reach: 200 K over the boiling point.
export const steamSpan = 200;
export const engineNames = { stirling:"Stirling", otto:"Otto", diesel:"Diesel", brayton:"Brayton", rankine:"Rankine" };
export const raceDefaults = { hot:1400, cold:310, quality:100, regenerator:80, compression:10, squeeze:18, pressure:10, boiler:250 };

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
export function entrant(id, settings = {}, heat = 1000) {
  const at = { ...raceDefaults, ...settings }, it = cycles[id](at,at.quality/100), limit = 1-at.cold/at.hot;
  // Compressing alone can make the air as hot as the flame. Then no heat goes in. With
  // losses the machine can also use up all the work it makes.
  const runs = it.q>1e-9 && it.w>1e-9, efficiency = runs ? it.w/it.q : 0, work = heat*efficiency;
  return { ...it, id, runs, efficiency, work, waste:heat-work, lost:heat*limit-work, mass:runs ? heat/it.q : Infinity };
}

/** The race in four legs: heat goes in, the weights rise, the waste leaves, and what is left to gain. */
export function race(settings = {}) {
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
