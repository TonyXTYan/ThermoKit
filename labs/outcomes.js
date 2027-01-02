// What a lab comes to at its settings: one main number, which the kept curve compares, and
// the others that the goals ask about.
import { knock } from "../js/knock.js";
import { engineNames } from "../js/race.js";

const pct = x => (100*x).toFixed(1).replace("-","−")+"%", num = (x,digits = 1) => x.toFixed(digits).replace("-","−"), known = {};
const rules = {
  race:path => { const it = path.entrants.find(({ id }) => id===path.settings.pick), runs = path.entrants.filter(({ runs }) => runs), all = path.entrants.map(({ efficiency }) => efficiency);
    return { name:`Efficiency of ${engineNames[it.id]}`, value:it.efficiency, text:it.runs ? pct(it.efficiency) : "stalled", best:path.best.id, closest:Math.min(...runs.filter(({ id }) => id!=="stirling").map(({ efficiency }) => path.limit-efficiency)), spread:Math.max(...all)-Math.min(...all), running:runs.length, mass:Math.max(...path.entrants.map(({ mass }) => mass)) }; },
  carnot:(path,p) => { const reverse = p.mode!=="engine", cop = p.mode==="fridge" ? path.copCooling : path.copHeating;
    return { ...(reverse ? { name:"COP", value:cop, text:num(cop,2) } : { name:"Efficiency", value:path.efficiency, text:pct(path.efficiency) }), mode:p.mode, hot:p.hot, cold:p.cold }; },
  engines:(path,p) => ({ name:"Efficiency", value:path.efficiency, text:pct(path.efficiency), cycle:p.cycle, work:path.W, swing:path.maxRpm-path.minRpm }),
  "four-stroke":path => ({ name:"Net work", value:path.W, text:num(path.W)+" J", diesel:path.diesel, work:path.W, efficiency:path.heat ? path.W/path.heat : 0, peak:path.peak.P/100, knock:knock(path) }),
  brayton:path => ({ name:"Efficiency", value:path.efficiency, text:pct(path.efficiency), work:path.W, hottest:path.states[2].T }),
  combustion:path => ({ name:"Outlet", value:path.states[2].T, text:num(path.states[2].T,0)+" K", fuel:path.burn.fuel, outlet:path.states[2].T, grams:1e3*path.burn.fuelMass }),
  ramjet:path => ({ name:"Specific thrust", value:path.thrust, text:num(path.thrust)+" m/s", thrust:path.thrust, heat:path.heat, efficiency:path.heat ? path.thrust*path.states[0].speed/1000/path.heat : 0 }),
  "staged-combustion":path => ({ name:"Heat before the turbines", value:path.early/path.total, text:pct(path.early/path.total), variant:path.variant, through:path.through/path.feed, early:path.early/path.total, main:path.main }),
  rankine:path => ({ name:"Efficiency", value:path.efficiency, text:pct(path.efficiency), liquid:path.states[3].quality===null ? 0 : 1-path.states[3].quality, work:path.W }),
  refrigeration:(path,p) => { const warm = p.task==="heating", cop = path.cop+(warm ? 1 : 0); return { name:warm ? "Heating COP" : "Cooling COP", value:cop, text:num(cop,2), warm, evaporator:p.evaporator, condenser:p.condenser }; },
  vortex:path => ({ name:"Cooling", value:path.cooling, text:num(path.cooling)+" kJ/kg", cold:path.cold, hot:path.hot, cooling:path.cooling }),
};
export function comesTo(lab, path, params) {
  // The turbine and its burner share a path, and come to different things.
  const seen = known[lab] ??= new WeakMap();
  if (!seen.has(path)) seen.set(path,rules[lab](path,params));
  return seen.get(path);
}
