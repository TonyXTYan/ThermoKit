// Where a machine makes entropy, and the work that costs. A step that makes entropy S_made
// next to surroundings at T₀ loses T₀ S_made of the work that could have been had.
// Each account starts from what is put in and ends with what comes out. Fuel counts as work,
// because nearly all of its energy could have been work. The steps add up exactly.
import { outletsOf } from "./energies.js";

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
export function lostWork(path, { heating = false } = {}) {
  const it = { brayton:gasTurbine, ramjet:jet, rankine:steam, refrigeration:p => cooler(p,heating), vortex:tube, petrol:cylinder }[path.cycle]
    ?? (path.inertia ? piston : path.clearance ? cylinder : perfect);
  const account = it(path), lost = account.parts.reduce((sum,part) => sum+(part.kept ? 0 : part.lost),0);
  return { ...account, lost, made:lost/account.T0 };
}
