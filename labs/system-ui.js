import { potentials, textbook } from "../js/potentials.js";
import { contactMath, contactBalance, contactGuide, contactSummary } from "./contact-ui.js";
import { cranked, tabletop } from "../js/gamma.js";
import { knock } from "../js/knock.js";
import { raceMath, raceBalance, raceSummary, raceGuide } from "./race-ui.js";
const fixed = (value, digits = 1) => Number(value.toFixed(digits)).toFixed(digits).replace("-", "−");
const pct = n => fixed(100 * n) + "%";
const amount = x => fixed(x) + " kJ/kg";
// Two engines are small, so show what its whole charge does.
const energy = path => tabletop(path.drive) ? x => fixed(1000*path.charge*x) + " mJ" : amount;
const flowRate = m => fixed(m,2) + " kg/s";
const power = mw => fixed(mw,2) + " MW";
// Mean electrical power over a turn, in watts.
// A turn in which the engine will stop is worked out before it has. It has stopped
// once it is at the end of it.
const stands = (path, t) => path.stopped && t>=path.end-1e-9;
const electricity = (path, t) => stands(path,t) ? 0 : path.budget.electric/path.seconds;
const kPa = s => s.P.toFixed(2);
const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
const quotient = (a,b,result) => `<span>${fixed(a)} / ${fixed(b)}</span> <strong>≈ ${result}</strong>`;

// The equation of a plot of the Stirling engine, with the numbers of this moment or turn.
function stirlingMath(path, s, plot, which = "f") {
  const small = tabletop(path.drive), joules = x => small ? fixed(1000*x)+" mJ" : fixed(x)+" J";
  const work = path.real ? joules(path.budget.work) : path.charge ? joules(path.charge*path.W) : fixed(path.W)+" kJ/kg";
  const temperatures = s.hotT ? [["Tₕ","Hot air",fixed(s.hotT,0),"K"],["T꜀","Cold air",fixed(s.coldT,0),"K"]] : [["T",cranked(path.drive) ? "Mean temp." : "Temperature",fixed(s.T),"K"]];
  if (plot === "potential") {
    const it = potentials(s,path), { u, h, f, g, ts, pv } = it, n = x => x<0 ? "("+fixed(x)+")" : fixed(x);
    const [equation,sum,result] = { f:["<var>F</var> = <var>U</var> − <var>TS</var>",`${n(u)} − ${n(ts)}`,f], u:["<var>U</var> = <var>C<sub>v</sub>T</var>",`0.7175 × ${fixed(u/.7175)}`,u],
      h:["<var>H</var> = <var>U</var> + <var>PV</var>",`${n(u)} + ${n(pv)}`,h], g:["<var>G</var> = <var>U</var> + <var>PV</var> − <var>TS</var>",`${n(u)} + ${n(pv)} − ${n(ts)}`,g] }[which];
    return { equation, substitution:`<span>${sum}</span> <strong>≈ ${fixed(result)} kJ/kg</strong>`,
      readings:[["T","Mean temp.",fixed(u/.7175),"K"],["S","Entropy",fixed(it.s,3),"kJ/(kg·K)"],["U","Internal",fixed(u),"kJ/kg"],["PV","Flow work",fixed(pv),"kJ/kg"],["TS","Bound",fixed(ts),"kJ/kg"]] };
  }
  if (plot === "strokes") return {
    equation:"<var>V</var> = <var>Vₕ</var> + <var>V꜀</var>", readings:[["P","Pressure",kPa(s),"kPa"],...temperatures,["V","Volume",fixed(s.v,3),"m³/kg"]],
    substitution:`<span>${fixed(s.vHot,3)} + ${fixed(s.vCold,3)}</span> <strong>≈ ${fixed(s.v,3)} m³/kg</strong>` };
  const readings = [["P","Pressure",kPa(s),"kPa"],["v","Volume",fixed(s.v,3),"m³/kg"],...temperatures];
  if (plot === "ts") return { equation:"<var>Q<sub>net</sub></var> = ∮ <var>T</var> d<var>S</var>", readings:[...readings,["Δs","Entropy",fixed(s.s,3),"kJ/(kg·K)"]],
    substitution:`<span>∮ <var>T</var> d<var>S</var></span> <strong>≈ ${fixed(path.W)} kJ/kg a turn</strong>` };
  return { equation:"<var>W</var> = ∮ <var>P</var> d<var>V</var>", readings:path.real ? [["n","Speed",fixed(s.rpm,0),"rpm"],...readings] : [...readings,["η","Efficiency",pct(path.efficiency),""]],
    substitution:`<span>∮ <var>P</var> d<var>V</var></span> <strong>≈ ${work} this turn</strong>` };
}

export function systemMath(demo, { path, gas: s, t, potential, going }, params, plot) {
  if (going) return demo.running.math(going);
  if (demo.name === "temperature") return contactMath(s,plot);
  if (demo.name === "race") return raceMath({ path });
  if (demo.name === "four-stroke") {
    const signed = value => value<0 ? "("+fixed(value)+")" : fixed(value);
    return {
      equation: "<var>W</var> = <var>Q</var> + <var>Hₙₑₜ</var> − <var>ΔU</var>",
      readings: [
        ["θ", "Crank", Math.round(s.deg), "°"], ["P", "Pressure", fixed(s.P/100,2), "bar"],
        ["V", "Volume", fixed(1000*s.V), "mL"], ["Q", "Heat released", fixed(s.Q), "J"],
        ["W", "Work", fixed(s.W), "J"],
      ],
      substitution: `<span>${fixed(s.Q)} + ${signed(s.H)} − ${signed(s.dU)}</span> <strong>≈ ${fixed(s.W)} J</strong>`,
    };
  }
  if (demo.name === "vortex") {
    const { fraction: f, inlet, hot, cold, pressure } = path;
    return {
      equation: "<var>Tᵢₙ</var> = <var>fT꜀</var> + <var>(1 − f)Tₕ</var>",
      readings: [
        ["P", "Supply", fixed(pressure), "bar"], ["f", "Cold flow", pct(f), ""],
        ["T꜀", "Cold", fixed(cold), "K"], ["Tᵢₙ", "Inlet", fixed(inlet), "K"], ["Tₕ", "Hot", fixed(hot), "K"],
      ],
      substitution: `<span>${fixed(f,2)} × ${fixed(cold)} + ${fixed(1-f,2)} × ${fixed(hot)}</span> <strong>≈ ${fixed(inlet)} K</strong>`,
    };
  }
  if (demo.name === "stirling" && ["pv","ts","strokes","potential"].includes(plot)) return stirlingMath(path,s,plot,potential);
  if (path.real) {
    const small = tabletop(path.drive), b = path.budget, show = x => fixed((small ? 1000 : 1)*x), unit = small ? "mJ" : "J";
    const term = x => x<0 ? "("+show(x)+")" : show(x), load = b.electric+b.coil;
    // Joules of a turn over its angle are the mean torques, and the engine keeps going
    // while the air gives at least what friction and the generator take.
    const angle = Math.max(1e-9,path.end*Math.PI/2), twist = x => fixed((small ? 1000 : 1)*x/angle,2);
    return {
      equation: plot === "torque" ? "<var>τ<sub>air</sub></var> = <var>τ<sub>friction</sub></var> + <var>τ<sub>generator</sub></var> + <var>Iα</var>"
        : plot === "map" ? "<var>W<sub>air</sub></var> ≥ <var>W<sub>friction</sub></var> + <var>W<sub>generator</sub></var>"
        : "<var>W</var> = <var>W<sub>friction</sub></var> + <var>W<sub>generator</sub></var> + <var>ΔK</var>",
      readings: [
        ["n", "Speed", fixed(s.rpm,0), "rpm"], ["P", "Pressure", kPa(s), "kPa"],
        ["Tₕ", "Hot air", fixed(s.hotT,0), "K"], ["T꜀", "Cold air", fixed(s.coldT,0), "K"],
        ["Pₑ", "Electricity", small ? fixed(1000*electricity(path,t),2) : fixed(electricity(path,t)), small ? "mW" : "W"],
      ],
      substitution: plot === "torque" ? `<span>${twist(b.work)} = ${twist(b.friction)} + ${twist(load)} + ${b.wheel<0 ? "("+twist(b.wheel)+")" : twist(b.wheel)}</span> <strong>${small ? "mN·m" : "N·m"}, mean of this turn</strong>`
        : plot === "map" ? `<span>${show(b.work)} ${b.work>=b.friction+load ? "≥" : "&lt;"} ${show(b.friction)} + ${show(load)}</span> <strong>${unit} this turn</strong>`
        : `<span>${show(b.work)} = ${show(b.friction)} + ${show(load)} + ${term(b.wheel)}</span> <strong>${unit} this turn</strong>`,
    };
  }
  if (demo.name === "stirling" && plot === "flywheel") {
    const omega = s.rpm * Math.PI / 30, small = tabletop(path.drive);
    const inertia = small ? fixed(1e4*path.inertia)+"×10⁻⁴" : fixed(path.inertia,2);
    const joules = x => small ? fixed(1000*x)+" mJ" : fixed(x)+" J";
    const [kinetic,kUnit] = joules(s.kinetic).split(" "), [load,lUnit] = joules(s.loadWork).split(" ");
    return {
      equation: "<var>K</var> = ½ <var>Iω²</var>",
      readings: [
        ["θ", "Shaft", fixed(s.angle * 180 / Math.PI), "°"], ["n", "Speed", fixed(s.rpm,0), "rpm"],
        ["I", "Inertia", inertia, "kg·m²"], ["K", "Wheel energy", kinetic, kUnit],
        ["Wₗ", "Load", load, lUnit],
      ],
      substitution: `<span>½ × ${inertia} × (${fixed(omega)} rad/s)²</span> <strong>≈ ${joules(s.kinetic)}</strong>`,
    };
  }
  const { heat, W, rejected, efficiency, burn, states } = path;
  if (demo.name === "staged-combustion") return {
    equation: "<var>ṁ</var> = <var>ṁ<sub>turbine</sub></var> + <var>ṁ<sub>direct</sub></var>",
    readings: [
      ["ṁf", "Fuel", fixed(path.fuel,2), "kg/s"],
      ["ṁₒ", "Oxygen", fixed(path.oxygen,2), "kg/s"],
      ["ṁₜ", "Turbines", fixed(path.through,2), "kg/s"],
      ["Q̇", "Heat released", fixed(s.released,2), "MW"],
      ["ṁd", "Direct", fixed(path.direct,2), "kg/s"],
    ],
    substitution: `<span>${fixed(path.through,2)} + ${fixed(path.direct,2)}</span> <strong>= ${flowRate(path.feed)}</strong>`,
  };
  if (demo.name === "ramjet") return {
    equation: "<var>F / ṁ</var> = <var>u<sub>e</sub></var> − <var>u<sub>0</sub></var>",
    readings: [
      ["P", "Static", kPa(s), "kPa"],
      ["T", "Temp.", fixed(s.T), "K"],
      ["u", "Speed", fixed(s.speed), "m/s"],
      ["Pₜ", "Total pressure", fixed(s.Pt), "kPa"],
      ["M", "Mach", fixed(s.mach,2), ""],
    ],
    substitution: `<span>${fixed(states[4].speed)} − ${fixed(states[0].speed)}</span> <strong>≈ ${fixed(path.thrust)} m/s</strong>`,
  };
  if (demo.steady) {
    const methane = burn.fuel === "methane";
    return {
      equation: methane ? "CH₄ + 2O₂ → CO₂ + 2H₂O" : "2H₂ + O₂ → 2H₂O",
      readings: [
        ["λ", "Air ratio", fixed(burn.excess,2), "×"],
        ["m", "Fuel", fixed(1000 * burn.fuelMass,2), "g"],
        ["T₂", "Inlet", fixed(states[1].T), "K"],
        ["T₃", "Outlet", fixed(states[2].T), "K"],
        ["Q", "Heat", fixed(heat), "kJ"],
      ],
      substitution: `<span>${fixed(1000 * burn.fuelMass,2)} g × ${fixed(burn.lhv/1000,2)} kJ/g</span> <strong>≈ ${fixed(heat)} kJ</strong>`,
    };
  }
  const cold = demo.name === "refrigeration";
  const heating = params.task === "heating";
  const stirling = demo.name === "stirling";
  const output = heating ? rejected : heat;
  const result = cold ? fixed(output / -W,2) : pct(efficiency);
  const small = tabletop(path.drive);
  const readings = [
    ["P", "Pressure", kPa(s), "kPa"],
    ["T", cranked(path.drive) ? "Mean temp." : "Temperature", fixed(s.T), "K"],
    stirling ? ["v", "Volume", fixed(s.v,3), "m³/kg"] : ["h", "Enthalpy", fixed(s.h), "kJ/kg"],
    [path.dome ? "s" : "Δs", "Entropy", small ? fixed(1000*s.s) : fixed(s.s,3), small ? "J/(kg·K)" : "kJ/(kg·K)"],
    path.dome ? ["x", "Vapour", s.quality === null ? "—" : pct(s.quality), ""]
      : small ? ["W", "Work", fixed(1000*path.charge*s.W), "mJ"] : ["w", "Work", fixed(s.W), "kJ/kg"],
  ];
  return {
    readings,
    equation: cold ? `<var>COP</var> = <var>${heating ? "Qₕ" : "Q꜀"}</var> / <var>Wᵢₙ</var>`
      : "<var>η</var> = <var>Wₙₑₜ</var> / <var>Qᵢₙ</var>",
    substitution: cold ? quotient(output, -W, result) : small ? quotient(1000*path.charge*W, 1000*path.charge*heat, result) : quotient(W, heat, result),
  };
}

export function balance(demo, { path, gas: s, t, going }) {
  if (going) return demo.running.balanceRows(going);
  if (demo.name === "temperature") return contactBalance(s);
  if (demo.name === "race") return raceBalance({ path },row);
  if (demo.name === "four-stroke") return {
    heading: "Cylinder energy", law: "ΔU = Q + Hₙₑₜ − W",
    detail: row("Gas temperature",fixed(s.T,0)+" K"),
    rows: row("Fuel heat released",fixed(s.Q)+" J")+row("Enthalpy in − out",fixed(s.H)+" J")
      +row("Work by gas",fixed(s.W)+" J")+row("Internal energy change",fixed(s.dU)+" J"),
    note: "Totals start at intake. Gas entering carries energy in. Gas leaving carries energy out.",
  };
  if (demo.name === "vortex") return {
    heading: "Energy balance", law: "hᵢₙ = fh꜀ + (1 − f)hₕ",
    detail: row("Temperature separation",fixed(path.span)+" K"),
    rows: row("Supply",amount(path.input)) + row("Cold outlet share",amount(path.coldEnergy))
      + row("Hot outlet share",amount(path.hotEnergy)),
    note: "Energies are per kilogram supplied. The tube exchanges no heat or shaft work with its surroundings.",
  };
  if (demo.name === "staged-combustion") return {
    heading: "Mass balance", law: "ṁᵢₙ = ṁₒᵤₜ",
    detail: row("Through turbines", pct(path.through / path.feed)),
    rows: row("Turbine exhaust",flowRate(path.through)) + row("Direct to chamber",flowRate(path.direct))
      + row("Out of nozzle",flowRate(path.feed)),
    note: "All turbine exhaust enters the main chamber. The turbines drive the pumps through their shafts.",
  };
  if (demo.name === "ramjet") {
    const initial = path.states[0];
    return {
      heading: "Energy balance", law: "Δh + Δk = q",
      detail: row("Specific thrust", fixed(path.thrust) + " N per kg/s"),
      rows: row("Enthalpy change",amount(s.h - initial.h)) + row("Kinetic energy change",amount(s.ke - initial.ke))
        + row("Heat added so far",amount(s.Q)),
      note: "The diffuser converts kinetic energy into enthalpy. The nozzle does the reverse. There is no shaft work.",
    };
  }
  if (demo.steady) {
    const { burn } = path;
    return {
      heading: "Mass balance", law: "Air + fuel = exhaust",
      detail: row("Lower heating value", fixed(burn.lhv/1000,2) + " MJ/kg"),
      rows: row("Dry air", "1000.0 g") + row("Fuel", fixed(burn.fuelMass*1000) + " g")
        + row("Wet exhaust",fixed(1000 * (1 + burn.fuelMass)) + " g"),
      note: "Complete combustion with excess oxygen. Water leaves as vapour.",
    };
  }
  if (path.real) {
    const b = path.budget, joules = x => tabletop(path.drive) ? fixed(1000*x)+" mJ" : fixed(x)+" J";
    return {
      heading: "In turn "+path.number, law: "W = W<sub>f</sub> + W<sub>g</sub> + ΔK",
      // Each reading is also a switch for its curve against time.
      switches: [["speed","Mean speed",stands(path,t) ? "stopped" : fixed(path.stopped ? 15*path.end/path.seconds : path.meanRpm,0)+" rpm"]],
      rows: [["heatIn","Heat in",joules(b.heatIn)],["heatOut","Heat out",joules(b.heatOut)],["work","Work of the air",joules(b.work)],["electric","Work output, electric",joules(b.electric)],["friction","Lost to friction",joules(b.friction)],
        ["coil","Lost in the coil",joules(b.coil)],["wheel","Gained by the wheel",joules(b.wheel)],
        ["efficiency","Efficiency",b.heatIn>0 ? fixed(100*Math.max(0,b.electric)/b.heatIn,2)+"%" : "–"],
        ["ideal","Ideal efficiency",pct(textbook({...path, vMin:path.ideal.vMin, vMax:path.ideal.vMax}).efficiency)]],
      note: "Press a reading to draw it against time. The wheel speeds up while the air does more work than friction and the generator take. At a steady speed it gains nothing.",
    };
  }
  const stirling = demo.name === "stirling", show = energy(path);
  const delta = stirling ? s.u - path.states[0].u + s.stored : s.h - path.states[0].h;
  return {
    heading: "Energy balance", law: stirling ? "Δu + Δe = q − w" : "Δh = q − w",
    detail: stirling ? row("In regenerator",show(s.inventory ?? s.stored)) : row("Working fluid",path.dome ? demo.fluid + " · " + s.phase : demo.fluid),
    rows: row("Net heat so far",show(s.Q)) + row(stirling ? "Gas work" : "Shaft work",show(s.W))
      + row(stirling ? "Change in stored energy" : "Enthalpy change",show(delta)),
    note: stirling ? "The energy includes both the gas and the regenerator."
      : "Heat in and shaft work out are positive. All values are per kilogram.",
  };
}

// The sum reaches one where the last of the charge lights by itself. See js/knock.js.
const knocks = path => { const { sum, at } = knock(path); return at===null ? `None · ${Math.round(100*sum)}% of the way` : `Yes, at ${Math.round(at)}°`; };
export function systemSummary(demo, { path, t, going }) {
  if (going) return demo.running.summary(going);
  if (demo.name === "temperature") return contactSummary(path);
  if (demo.name === "race") return raceSummary(path);
  if (demo.name === "four-stroke") {
    const fuel = path.diesel ? "Diesel" : "Petrol";
    const action = path.diesel ? "Injection starts" : "Spark fires";
    return `<h2>${fuel} · two turns</h2><dl>
      ${path.heat ? row(action, path.trigger+"°") + row("Heat release",path.start+"–"+path.finish+"°") : row("Fuel","Off")}
      ${row("Peak pressure",fixed(path.peak.P/100)+" bar at "+Math.round(path.peak.deg)+"°")}
      ${row("Net work",fixed(path.W)+" J")}${path.heat ? row("Indicated efficiency",pct(path.W/path.heat)) : ""}${path.heat && !path.diesel ? row("Knock",knocks(path)) : ""}
      </dl><p>${path.heat ? "The model prescribes the burn rate. Valve losses, friction and heat loss to the walls are omitted."+(path.diesel ? "" : " Knock is an estimate for 98 octane petrol at 3000 rpm.") : "With the fuel off, expansion returns the compression work. Both valves open to the same pressure."}</p>`;
  }
  if (demo.name === "vortex") return `<h2>Cooling from compressed air</h2>
    <dl>${row("Cooling per kg supplied", amount(path.cooling))}
    ${row("Entropy generated",fixed(1000 * path.entropy)+" J/(kg·K)")}</dl>
    <p>The assumed temperature gap is a fraction of the ideal expansion drop of ${fixed(path.idealDrop)} K. This sets a scale for the two outlets. Actual performance depends on the tube and valve.</p>`;
  if (path.real) {
    const b = path.budget, power = x => tabletop(path.drive) ? fixed(1000*x,2)+" mW" : fixed(x)+" W", per = x => stands(path,t) ? 0 : x/path.seconds;
    return { heading:"In each second", rows:[["work","Work of the air",power(per(b.work))],["electric","Work output, electric",power(per(b.electric))],["friction","Lost to friction",power(per(b.friction))],
      ["efficiency","Heat to electricity",pct(stands(path,t) || !(b.heatIn>0) ? 0 : b.electric/b.heatIn)]],
      note:stands(path,t) ? "The engine has stopped. Kick it to try again, perhaps with a hotter side or less load." : `The dashed loop is this engine with perfect heat transfer, and has ${pct(path.ideal.efficiency)} efficiency. Slow heat transfer makes the real loop smaller, and more so at higher speed.` };
  }
  const { states, heat, rejected, W } = path;
  if (demo.name === "staged-combustion") {
    const mode = path.variant === "full" ? "Each pump sends " + pct(path.split) + " of its stream to the opposite preburner."
      : "The preburner takes " + pct(path.split) + " of the " + (path.variant === "fuel" ? "oxygen" : "fuel") + ". The rest bypasses the turbine.";
    return `<h2>Where the heat is released</h2><p>${mode}</p><dl>
      ${row(path.variant === "full" ? "Both preburners" : "Preburner",power(path.early))}
      ${row("Main chamber",power(path.main))}${row("Total",power(path.total))}</dl>
      <p>In this idealised reaction, ${pct(path.early/path.total)} of the chemical energy is released before the turbines. Only part of that energy drives the pumps.</p>`;
  }
  if (demo.name === "ramjet") {
    const result = path.thrust < 0 ? "The exhaust leaves more slowly than air enters, so the engine produces net drag."
      : path.thrust === 0 ? "Air enters and leaves at the same speed. Net thrust is zero."
      : "The exhaust leaves faster than air enters. The difference in speed gives the thrust per unit mass flow.";
    return `<h2>From intake to exhaust</h2><dl>${row("Flight speed",fixed(states[0].speed)+" m/s")}
      ${row("Exhaust speed",fixed(states[4].speed)+" m/s")}${row("Exit Mach number",fixed(states[4].mach,2))}</dl><p>${result}</p>`;
  }
  if (demo.steady) {
    const { burn } = path;
    return `<h2>Excess air</h2><p>The reaction above uses just enough oxygen. With ${fixed(burn.excess,2)} times the required air, ${fixed(1000*burn.products.O2)} g of oxygen passes through unused.</p>
      <p>At ${kPa(states[1])} kPa, heat raises the air temperature by ${fixed(states[2].T - states[1].T)} K in the turbine model.</p>`;
  }
  const cold = demo.name === "refrigeration";
  const headline = cold ? "Cooling and heating" : "One full cycle";
  const rows = cold ? [["Heat absorbed",heat],["Compressor input",-W],["Heat delivered",rejected]]
    : [["Heat supplied",heat],["Heat rejected",rejected],["Net work",W]];
  let note;
  if (cold) {
    const ideal = states[0].T / (states[2].T - states[0].T);
    note = `Cooling COP ${fixed(path.cop,2)} · Heating COP ${fixed(path.cop+1,2)}. At the same evaporating and condensing temperatures, the Carnot limits are ${fixed(ideal,2)} and ${fixed(ideal+1,2)} respectively.`;
  } else if (demo.name === "rankine") {
    const outlet = states[3];
    note = `The turbine delivers ${amount(states[2].h-outlet.h)}. ${outlet.quality === null ? "Superheated steam leaves the turbine." : "Liquid at the outlet accounts for " + pct(1-outlet.quality) + " of the mass."}`;
  } else if (demo.name === "brayton") {
    note = `The turbine produces ${amount(path.gross)}. The compressor uses ${amount(path.drive)}, or ${pct(path.drive/path.gross)} of that output.`;
  } else if (cranked(path.drive)) {
    note = `The net work is the area inside the P–v loop. At ${path.regeneration}% recovery, efficiency is ${pct(path.efficiency)}. The Carnot limit is ${pct(path.carnot)}.`;
  } else {
    note = `The regenerator recovers ${amount(path.recovered)} each cycle. At full recovery the efficiency reaches the Carnot limit of ${pct(path.carnot)}.`;
  }
  const drive = path.drive === "wheel" || cranked(path.drive) ? `<h2>Shared flywheel</h2>
    <p>With ${path.charge<.1 ? Number((1000*path.charge).toFixed(1))+" mg" : Number((path.charge ?? 1).toFixed(3))+" g"} of air, the flywheel turns from ${fixed(path.minRpm,0)} to ${fixed(path.maxRpm,0)} rpm against a ${tabletop(path.drive) ? fixed(1000*path.torque,1)+" mN·m" : fixed(path.torque,2)+" N·m"} load. Select Speed to compare inertias.</p>` : "";
  return `<h2>${headline}</h2><dl>${rows.map(([name,value]) => row(name,energy(path)(value))).join("")}</dl><p>${note}</p>${drive}`;
}

const fuels = `<h3>Fuel and air</h3>
  <p>The burner uses a basis of 1 kg of air. Dry air is approximated by one mole of oxygen for every 3.76 moles of nitrogen. The air ratio λ divides the amount supplied by the amount needed for complete combustion. Above one, extra oxygen and nitrogen absorb some of the energy.</p>
  <p>Each gram of methane releases about 50 kJ and each gram of hydrogen about 120 kJ, assuming the water stays gaseous. These are lower heating values calculated from the formation enthalpies of the gases. Hydrogen has no carbon in this reaction. The model omits other emissions and the energy required to produce the fuel.</p>
  <p>The outlet estimate uses ΔT = q / cₚ with constant cₚ = 1.0045 kJ/(kg·K) for air. The chemistry accounts for the fuel mass. The turbine model neglects that small addition to the air stream, changes in heat capacity, dissociation, heat loss and pressure drop. This is an air-standard estimate of turbine inlet temperature.</p>`;
const fluids = `<h3>Following a kilogram of fluid</h3>
  <p>The timeline follows one kilogram through steady components. Heat entering the fluid and shaft work leaving it count as positive. Neglecting changes in kinetic and gravitational energy, the first law gives Δh = q − w.</p>
  <p>On T–s the axes are temperature and specific entropy. P–h shows pressure on a logarithmic scale against specific enthalpy. The saturation curve bounds the mixture of liquid and vapour. Inside it, x is the vapour mass fraction. A dash means quality is undefined in that single phase.</p>
  <p>Properties are interpolated from tables generated with CoolProp. The paths within machines illustrate changes between the inlet and outlet. Playback speed does not measure residence time. Pressure drops in heat exchangers are neglected.</p>`;

export const systemGuides = {
  temperature:contactGuide, race:raceGuide,
  "four-stroke": `<h3>Two crank revolutions</h3>
    <p>Start at top dead centre. The inlet valve opens for the first 180°. The piston descends and fills the cylinder. From 180° to 360° both valves stay shut while the piston compresses the charge. The burning gas expands during the power stroke. At 540° the exhaust opens and pressure drops. The piston pushes exhaust out until 720°.</p>
    <h3>Petrol and diesel</h3>
    <p>Petrol (gasoline) enters mixed with air. A spark starts the burn. In the diesel model only air enters during intake. Sprayed fuel ignites in the hot compressed air after an illustrative delay of 8° of crank travel. The spray ends halfway through the burn. Select the other fuel to load its example compression ratio, advance and burn duration.</p>
    <p>Advance is measured before the second top dead centre at 360°. The reported peak uses one-degree samples. The vertical dashed line marks the spark or start of injection. The shaded band shows heat release. The two lower curves show relative valve lift. Select P–V to see the work enclosed by the loop. Intake and exhaust overlap at 1 bar.</p>
    <h3>Open cylinder</h3>
    <p>Positive work leaves the gas. Hₙₑₜ is the enthalpy carried in minus that carried out. Each cycle begins with residual gas in the clearance volume. Inlet air at 300 K mixes with it. Opening the exhaust releases gas at fixed volume until it reaches 1 bar. At the end of exhaust some hot gas remains for the next intake.</p>
    <p>The gas is ideal air with γ = 1.4. The total volume at bottom dead centre is 500 mL. Fuel energy enters as prescribed heat. At fraction x of the burn interval the released fraction is (1 − cos πx)/2. Fuel mass, reaction chemistry, knock, misfire, wall losses and valve restrictions are omitted. These are illustrative timings. Playback slows both revolutions equally.</p>`,
  vortex: `<h3>How can one inlet produce two temperatures?</h3>
    <p>Compressed air enters tangentially. An outer vortex travels towards the hot valve. Part of the flow turns back along the core towards the cold outlet. The helix and valve positions illustrate the paths. Both streams flow simultaneously.</p>
    <p>The upstream compressor supplies the pressure difference. The tube itself has no rotor. Air exchanges energy internally as it swirls. The detailed fluid dynamics of the separation are beyond this balance model.</p>
    <h3>Follow one kilogram of air</h3>
    <p>Let f be the fraction leaving cold. With no heat exchange or shaft work, the two outlet enthalpy flows sum to the inlet flow. For ideal air with constant cₚ = 1.0045 kJ/(kg·K) this gives Tᵢₙ = fT꜀ + (1 − f)Tₕ. Temperatures refer to streams brought to rest. Both outlets discharge at 1 bar.</p>
    <p>The chart axes stay fixed. Pressure, inlet temperature and separation change the curves. Adjusting the cold fraction moves the marker along each curve.</p>
    <p>The balance needs a second input. Set the difference D = Tₕ − T꜀ as a fraction of the ideal isentropic temperature drop Tᵢₙ[1 − (Pₒᵤₜ/Pᵢₙ)<sup>2/7</sup>]. This reference scale is a teaching assumption. No valve calibration or computational fluid dynamics is implied.</p>
    <p>Then T꜀ = Tᵢₙ − (1 − f)D and Tₕ = Tᵢₙ + fD. If cold air warms back to inlet temperature, the cooling per kilogram supplied is cₚf(1 − f)D. It peaks at f = ½ for a fixed gap. A real tube's gap also depends on f.</p>
    <p>Entropy generated per kilogram is cₚ[f ln(T꜀/Tᵢₙ) + (1 − f) ln(Tₕ/Tᵢₙ)] + R ln(Pᵢₙ/Pₒᵤₜ), with R = 0.287 kJ/(kg·K).</p>`,
  "staged-combustion": `<h3>Why two stages of combustion?</h3>
    <p>Both fuel and oxygen come from tanks. The pumps raise their pressure. A preburner reacts part of the propellants, making hot gas that spins a turbine. Its shaft drives the pumps. The turbine exhaust still contains unreacted propellant and goes into the main chamber. Hot products then expand through the nozzle.</p>
    <p>In this closed cycle all the propellant reaches the main chamber. In an open gas-generator cycle the turbine exhaust leaves separately. “Closed” refers to that routing. The rocket still expels mass.</p>
    <h3>Follow the split</h3>
    <p>In fuel-rich mode all fuel goes through the preburner with a fraction of the oxygen. In oxidiser-rich mode all oxygen takes that route with a fraction of the fuel. The rest passes directly to the main chamber. In full flow, each pump sends a fraction of its stream to the opposite preburner. Each turbine drives its own pump.</p>
    <p>Ribbon widths show mass flow. The colours track the original tanks even after reaction. Dots mark the active branches. In Heat, blue marks heat released in the preburners and orange marks heat released in the main chamber. The machines run simultaneously and the animation follows the flow.</p>
    <h3>Ideal heat release</h3>
    <p>For CH₄ + 2O₂ → CO₂ + 2H₂O, rounded formula masses give 16 g of methane per 64 g of oxygen. The overall mixture has exactly enough oxygen. Each 80 g releases about 802 kJ with gaseous water. At each preburner the scarcer reactant sets how much can burn. If the crossfeed fraction is x, one preburner releases x of the total chemical energy and two release 2x.</p>
    <p>The heat plot tracks chemical power released up to the selected point. Motion through each region is illustrative. The model leaves out real rich-gas chemistry, pump and turbine performance, pressures, ignition and thrust. The slider ranges are teaching examples.</p>`,
  ramjet: `<h3>Compression without a compressor</h3>
    <p>A ramjet relies on forward speed. Air slows in a diffuser, burns fuel at subsonic speed and expands through a nozzle. The engine carries fuel and gets oxygen from the air. A staged-combustion rocket carries both.</p>
    <p>Follow a kilogram of air in the engine frame. Enthalpy h = cₚT and kinetic energy k = u²/2000 are in kJ/kg when u is in m/s. The change in their sum equals heat added. The blue band shows kinetic energy above the orange enthalpy band.</p>
    <h3>Static and total pressure</h3>
    <p>Air enters at 300 K and 100 kPa. With γ = 1.4 and cₚ = 1.0045 kJ/(kg·K), the total temperature ratio Tₜ/T = 1 + M²/5 and the total pressure ratio Pₜ/P = (Tₜ/T)<sup>3.5</sup>. Recovery is the fraction of inlet total pressure retained after diffusion. Static pressure rises as the air slows even if total pressure falls.</p>
    <p>The diffuser slows air to Mach 0.2. Heat is added at that Mach number. The hotter air moves faster, and that takes a little pressure: Pₜ falls as Tₜ<sup>−γM²/2</sup>. An ideal nozzle expands to ambient pressure. Neglecting fuel mass, thrust per unit air flow is exit speed minus flight speed. One m/s is one newton per kg/s. A negative result means drag.</p>
    <p>This air-standard model assumes constant heat capacity. It omits shocks, real inlet and burner geometry, fuel chemistry and starting. The marker follows the same air as the chart. Select Pressure or Energy to compare the bars below the engine with the chart. The diagram interpolates between stations and the playback rate is illustrative.</p>`,
  stirling: `<h3>Gamma engine</h3>
    <p>The flame heats the left end of the long cylinder. A displacer shuttles sealed air to the cool end and back. The air slips through the gap round it. One straight pipe joins the cool end to the smaller power cylinder, and its piston changes the total volume. Both rods end on the hub of the wheel. Their separate crankpins keep the displacer ahead of the power piston. Drag the flywheel, then select Motion to compare their timing. Flat looks straight along the shaft, so each part stands where it does in the other views.</p>
    <p>In Isometric or Perspective, select Rotate. Drag away from the wheel or focus the diagram and use the arrow keys. Drag the flywheel of a crank engine itself to turn the crank. Turn Rotate off to keep that angle. Home and Reset view restore the initial camera.</p>
    <p>Each space stays at its reservoir temperature. Both have the same pressure, so P = R / (vₕ/Tₕ + v꜀/T꜀). The volumes are per kilogram of the whole charge. The displayed temperature is a mass-weighted mean. The power piston does work ∫P dv. The heat and volume changes overlap throughout a turn.</p>
    <p>The regenerator recovers a fraction of the enthalpy carried by the air between the spaces. The chamber walls have ideal thermal contact with the reservoirs. The model neglects pressure drops, rod volume and mechanical losses.</p>
    <h3>Labels</h3>
    <p>Labels, at the top of the settings, chooses what is written on the engine. Volumes gives the air in each space at this moment. Cold space leaves out the power cylinder, which has its own figure. The speed of the wheel shows with both, and beside the playback controls. Heat and work adds up from the start of the turn. Heat in comes from the hot side and Heat out goes to the cold side. Heat out can be negative for a while, when the cold air expands and takes in heat. Regenerator is the heat it holds above its lowest point in the turn. At the end of a turn, Heat in equals Work done plus Heat out.</p>
    <h3>An engine that runs by itself</h3>
    <p><strong>Ideal</strong> keeps the air at the temperature of the walls and gives the wheel a load that takes exactly the work of each turn. <strong>Real</strong> has no such load. The speed follows from what happens to the engine, and it can stop.</p>
    <p>Heat flows from wall to air at hA(T<sub>wall</sub> − T), and each side has its own h. At higher speed the air has less time, so the loop shrinks. The air beside a wall is therefore cooler or hotter than the wall. The regenerator has temperatures of its own. It starts as hot and as cold as the walls, so an engine can spin up well at first and then slow down, or even stop. The power piston of Pancake and Syringes leaks a little.</p>
    <p>Friction is largest where the parts hardly move, falls once they slide and then grows slowly with speed. The generator pulls harder the faster it turns. At 0% load its circuit is open. Near 100% it is almost short-circuited, and most of its power heats the coil. The most electricity comes from a load between the two.</p>
    <p>Three buttons work for as long as you hold them. <strong>Brake</strong> presses a pad on the rim. The picture shows the heat that the pad has made since you pressed it and how fast it makes it. That heat counts as friction. The pad warms as it rubs. Above 450 K it grips less and less, and near 1000 K it cracks. It is thin, so that a very fast wheel can do that. <strong>Add heat</strong> holds a bigger flame to the hot wall and <strong>Remove heat</strong> holds ice to the cold one. The walls return to their settings within some seconds.</p>
    <p><strong>Starting without a kick.</strong> Hold Add heat while the engine stands. It first stands just past dead centre, where the air has a short lever. Its pressure rises until it beats the sticking friction. Then the wheel jumps, and if it gets over the next compression the engine runs. From where it stops later, heat may only push the wheel a little way, to where the air balances the room. Then kick it. Press Play to let time pass while the engine stands. That gives no kick. Glass stands only so much: let go in time.</p>
    <p><strong>Starting push</strong> is the impulse that the wheel gets when the engine starts, a torque times a time, and moving it starts the engine again. At Off the engine stands still. <strong>Kick</strong> gives an impulse at any time, which adds 60 rpm to the wheel that the engine has at first. A wheel with twice the inertia gains half of that, and <strong>Stop</strong> holds the wheel until it stands. A wheel that stands goes on from where it stopped, so it can take more or fewer kicks there. <strong>Steady speed</strong> skips to the speed it keeps, or to where it stops. Change a setting while it runs and it goes on from there. The P–v curve then starts afresh. The piston draws it once round, and after that the whole loop shows. When the engine stops, its curves fade and the dot stays where it stopped. <strong>Time</strong> shows the speed of the wheel through every turn, over the last three turns, the last seconds or the whole run. Point at the plot to read the time, the turn and every curve there. Press any reading beside or under the picture, such as Electricity or Heat in, to draw it in the same plot. Each curve has its own scale, in its own colour, so compare shapes and timing by eye but read sizes from the scales. A dotted line marks nought for a curve that goes below it. With more than four curves the scales move to the list under the plot. Joules per turn become watts at each moment there. Efficiency is the electricity of a turn over its heat in. The marks along the top count the turns, so they crowd together as the engine speeds up. <strong>Torque</strong> shows the mean torque of the air against that of friction and the generator. Where they cross, the speed stays.</p>
    <p><strong>Energy–S</strong> draws an energy of the air against its entropy. Under it are the heat, the work and the entropy of each turn. Friction and the coil turn a part of the work into heat again. The room takes that heat at 293 K, and its entropy rises. Helmholtz energy F = U − TS comes first, because the air is sealed in: at a fixed temperature, the work it can do is the fall of F. Internal energy U, enthalpy H = U + PV and Gibbs energy G = H − TS are beside it. The arrows at the dot show which way the energy and the entropy go at this moment. Zero entropy is at 300 K and 100 kPa, and zero energy at 0 K. F and G depend on that choice. Air at two temperatures counts as two bodies of air, whose energies and entropies add.</p>
    <p>Under it, the bands show where energy and entropy go in this turn. Heat Q from a wall at temperature T carries the entropy Q/T. Work takes energy away and no entropy. At a steady speed the cold side therefore gets less energy than the hot side gave, and at least as much entropy. The extra entropy is made where heat crosses a gap in temperature. While the engine still warms up, the air and the regenerator keep some of both.</p>
    <p><strong>Ideal efficiency</strong> is that of the textbook cycle between the same temperatures and volumes, with the same regenerator. All of its air is at one temperature at a time. Press it to draw that cycle on the P–v plot. The dashed loop is another ideal: this engine with its own cranks and perfect heat transfer. Efficiency counts electricity, and Ideal efficiency counts all of the work.</p>
    <p><strong>Map</strong> shows where the engine runs. Choose any two settings for its axes. What counts as starting here is a push in the direction in which the engine turns. In the coloured part the starting push gets it going, or a kick if that is off, and brighter is faster. In the striped part a running engine keeps going, but that push does not start it. In the grey part it stops. The brighter the orange, the faster the engine settles, and the bar beside the map gives the rpm. Drag the dot, or tap the map, to go there: that moves both settings. Each design has its own map.</p>
    <p>The sizes are those of the drawings. Heat transfer, friction and the strength of the generator are plausible figures for such engines, not measurements. The model leaves out the pressure that it takes to drive air through the gaps, heat that leaks through the walls and the masses of the pistons and rods.</p>
    <h3>Pancake engine</h3>
    <p>A pancake engine is a gamma engine made flat, so that it runs on a small difference in temperature. A hot drink under it or ice on top is enough for a real one. The chamber is wide, so that a large area of each plate meets the air. Its displacer is a loose disc. Air slips round its edge, from one plate to the other. The small power cylinder stands on the cold plate, right under the shaft, and is open to the cold air below it.</p>
    <p>A quarter of the chamber is cut away in Isometric and Perspective. Arrows there show which way the air goes. The power cylinder is in the middle of the plate, and its rod ends on the front of the wheel’s hub. The displacer rod comes up through the plate to one side, to a second crank behind the wheel. Flat shows the engine from the side, where both rods are in sight. Some engines have the two the other way round. In <a href="https://www.steamengine.com.au/stirling/models/low-temperature-stirling-engine-by-penn-clower">Penn Clower’s</a> the displacer rod is in the middle, which keeps the disc level more easily, and the power piston is at the edge. The model gives the same numbers for both. The angle between the two cranks is the displacer lead.</p>
    <p>The model is the one above with the size of this engine: about 0.21 g of air, a chamber 114 mm wide and a power piston 17 mm wide. Both strokes are 14.4 mm. The room’s air pushes on the back of the piston at 101.3 kPa. A real piston leaks a little, so the model holds just enough air to have that mean pressure over a turn. Each space stays at the temperature of its plate. In a real engine the air is far from that, since it has little time to take in heat. Expect it to do much less work than shown here and to turn more slowly under load.</p>
    <h3>Two syringes</h3>
    <p>This is the engine to build in class. Two glass syringes of about 10 mL lie side by side on a board. A tube joins their tips, and a plug of steel wool sits in the tube. Each plunger is joined by a rod to one flywheel, such as an old CD on a shaft. The two cranks are about a quarter-turn apart, with the hot one ahead.</p>
    <p>It is an alpha engine. Both plungers are sealed pistons and both change the total volume, so there is no displacer. While the hot plunger is out and the cold one is in, most of the air is hot and pushes. A quarter-turn later the air has moved to the cold side, and less work is needed to squeeze it.</p>
    <p>The model has two bores of 15 mm with strokes of 20 mm, and about 4 mg of air. It leaves out friction and leaks, which decide whether a home-made engine runs. Glass plungers slide far more easily than plastic ones with rubber seals, and plastic would melt. A glass barrel in a flame can crack, so wear eye protection and build it with a teacher.</p>
    <p>Either side can be the hot one, in all three engines. Tune side 1 below side 2 and the two trade names, the burner moves, and the wheel turns the other way: a running engine slows down, stops and goes back. Two syringes are the same engine from both sides. In the other two the power piston is then on the hot side, which is a different engine with other numbers. A kick always goes the same way round. Against the way in which the engine wants to turn, it first winds the air up, which then throws the wheel back. A syringe near the temperature of the room or below it has a dish of water under it, and ice where it is colder still. The sliders go past the temperatures at which glass breaks here, near 1000 K and 200 K. Real lab glass softens well before that.</p>
    <p>The <strong>light bulb</strong> gets what the generator gives. Without a load it is unplugged. More load is not always more light, because the engine slows down. Its glow thins out as one over the square of the distance. Each engine has a bulb for its size. It melts at about 85% of the most that the engine can make with every setting at its best, which is hundreds of times the usual power.</p>
    <p>Flat looks straight down at the board, because from the side one syringe would hide the other.</p>
    <h3>What a regenerator does</h3>
    <p>Air has to cool on its way to the cold side and warm up again on its way back. Without a regenerator, the flame or hot plate pays for all of that warming in every turn. A regenerator is something with a large surface in the path of the air, such as wire mesh, foam or a narrow gap between metal walls. Hot air leaves heat in it on the way out. The air takes that heat back on its return. It adds no energy. It saves heat that would otherwise go to the cold side.</p>
    <p>The marks in the drawing show it. Dark marks are the part that can recover heat, set by Regenerator efficiency. They turn orange as they fill, while air moves to the cold side, and empty as it comes back.</p>
    <p><strong>Gamma crank:</strong> the displacer and the wall round it do the work. Air passes through the narrow gap between them. Larger engines send it through a separate packed tube.</p>
    <p><strong>Pancake:</strong> the displacer itself, often a disc of foam. Air passes its edge. The plates are close together and differ by little, so many small engines have no other regenerator.</p>
    <p><strong>Syringes:</strong> the steel wool in the tube. Its many thin wires give a large surface in a small space. Too much of it chokes the flow.</p>
    <p><strong>Ideal cams and Pistons only:</strong> the packed box in the pipe between the two cylinders. All the air goes through it during Cool and Heat, while the volume is fixed. This is the textbook case.</p>
    <p>Move Regenerator efficiency from 0 to 100%. In this model the net work stays the same and the heat supplied falls. At 100% the efficiency reaches the Carnot limit. Real regenerators recover less, and their packing slows the air.</p>
    <h3>Ideal cycle with cams or pistons</h3>
    <p>The specific energy balance uses 1 kg of ideal air. The air expands at the hot temperature and compresses at the cold temperature. As the air moves between chambers, the total volume stays fixed. The drawing divides that volume between the two pistons and shows a single mean gas temperature.</p>
    <h3>Shared flywheel</h3>
    <p>In Ideal cams both pistons drive one flywheel. The orange roller follows the outer groove and the blue roller follows the inner one. These cam profiles give each ideal leg a quarter turn. Both pistons move during a transfer while the total volume stays fixed. Choose Pistons only to hide the drive.</p>
    <p>Speed plots shaft rpm against angle. The wheel stores energy according to K = ½Iω². The light reference has I = 0.04 kg·m². At a fixed shaft angle a wheel with greater inertia experiences the same change in kinetic energy with a smaller change in speed.</p>
    <p>The example uses a 1 g charge, so 1 kJ/kg of specific work gives 1 J of shaft work. The wheel starts at 900 rpm. A constant load torque Wₙₑₜ/(2π) draws the net work over a turn. So ΔK = W − Wₙₑₜθ/(2π) with θ in radians. The model neglects back pressure, friction and follower inertia. At 1× the crank engines and Ideal cams play 216 times slower than they would turn. The speed beside Repeat changes that. Type 216 in its box to see them at their real speed. With Real the engine keeps its own time, so 1× is real time already and 0.01× is slow enough to follow the parts. A screen shows only some of the positions in such a fast turn, so the wheel can seem to stand still or to turn backwards.</p>
    <h3>Work and heat in the ideal four-step cycle</h3>
    <p>At fixed temperature w = RT ln(v₂/v₁). The net work is R(Tₕ − T꜀) ln r, where r is the expansion ratio. Air uses R = 0.287 and cᵥ = 2.5R in kJ/(kg·K).</p>
    <p>The regenerator stores a fraction ε of cᵥ(Tₕ − T꜀) while the air cools. It returns that energy during heating. Only the shortfall needs external heat. The balance includes both gas energy u and energy e stored in the regenerator. At ε = 1 the efficiency reaches 1 − T꜀/Tₕ.</p>`,
  combustion: fuels,
  brayton: `<h3>One shaft, two machines</h3>
    <p>Switch to Burner to inspect the same fuel and air at steady flow. The timeline waits while you change the mixture. Turbine cycle returns to the previous position. Inlet and Outlet jump to the corresponding states on the cycle.</p>
    <p>Air enters at 300 K and 100 kPa. The compressor spends shaft work raising the pressure. The combustor adds heat at constant pressure. The turbine expands the hot gas back to the inlet pressure and drives both the compressor and the load.</p>
    <p>For an ideal compressor the temperature ratio is the pressure ratio raised to 2/7. Divide its ideal temperature rise by compressor efficiency. Multiply the ideal expansion temperature drop by turbine efficiency. Work per kilogram equals cₚ times the corresponding temperature change in magnitude.</p>
    <p>The final leg accounts for the heat carried away as fresh air replaces exhaust. It closes the air-standard diagram. The exhaust does not recirculate in the drawing. The paths inside the compressor and turbine are illustrative polytropes.</p>` + fuels,
  rankine: `<h3>Turning steam into work</h3>
    <p>An ideal pump raises the pressure of liquid water. Heating brings the liquid to the chosen boiling point, then turns it into steam at constant pressure and temperature. Superheat measures how far the steam temperature rises above that boiling point.</p>
    <p>The turbine delivers an adjustable fraction of the ideal isentropic enthalpy drop. The condenser removes heat until only saturated liquid remains. Net work is turbine output minus pump input. Efficiency divides net work by boiler heat.</p>
    <p>The boiler and condenser temperatures set saturation pressures. The pump calculation retains the first pressure correction to liquid specific volume.</p>` + fluids,
  refrigeration: `<h3>Moving heat uphill</h3>
    <p>The compressor takes in saturated R134a vapour. Its work equals the ideal isentropic enthalpy rise divided by compressor efficiency. Heat leaves through the condenser until the refrigerant is saturated liquid.</p>
    <p>The valve reduces pressure at fixed enthalpy. Some liquid flashes into vapour. In the evaporator, the remaining liquid boils as it takes up heat from the cold space.</p>
    <p>Refrigerator COP divides heat absorbed by compressor work. Heat pump COP instead uses heat delivered. The delivered heat includes the compressor work, so heating COP is exactly one larger. COP can exceed one because the device moves heat.</p>
    <p>For a reversible Carnot refrigerator, COP = T꜀/(Tₕ − T꜀). The comparison uses the evaporating and condensing temperatures in kelvin as the two reservoir temperatures.</p>` + fluids,
};
