// All quantities in these labs refer to 1 kg of working fluid or inlet air.
const fixed = (value, digits = 1) => Number(value.toFixed(digits)).toFixed(digits).replace("-", "−");
const pct = n => fixed(100 * n) + "%";
const amount = x => fixed(x) + " kJ/kg";
const kPa = s => Number(s.P.toPrecision(5));
const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
const quotient = (a,b,result) => `<span>${fixed(a)} / ${fixed(b)}</span> <strong>≈ ${result}</strong>`;

export function systemMath(demo, { path, gas: s }, params) {
  const { heat, W, rejected, efficiency, burn, states } = path;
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
  const readings = [
    ["P", "Pressure", kPa(s), "kPa"],
    ["T", "Temperature", fixed(s.T), "K"],
    stirling ? ["v", "Volume", fixed(s.v,3), "m³/kg"] : ["h", "Enthalpy", fixed(s.h), "kJ/kg"],
    [path.dome ? "s" : "Δs", "Entropy", fixed(s.s,3), "kJ/(kg·K)"],
    path.dome ? ["x", "Vapour", s.quality === null ? "—" : pct(s.quality), ""]
      : ["w", "Work", fixed(s.W), "kJ/kg"],
  ];
  return {
    readings,
    equation: cold ? `<var>COP</var> = <var>${heating ? "Qₕ" : "Q꜀"}</var> / <var>Wᵢₙ</var>`
      : "<var>η</var> = <var>Wₙₑₜ</var> / <var>Qᵢₙ</var>",
    substitution: cold ? quotient(output, -W, result) : quotient(W, heat, result),
  };
}

export function balance(demo, { path, gas: s }) {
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
  const stirling = demo.name === "stirling";
  const delta = stirling ? s.u - path.states[0].u + s.stored : s.h - path.states[0].h;
  return {
    heading: "Energy balance", law: stirling ? "Δu + Δe = q − w" : "Δh = q − w",
    detail: stirling ? row("In regenerator",amount(s.stored)) : row("Working fluid",path.dome ? demo.fluid + " · " + s.phase : demo.fluid),
    rows: row("Net heat so far",amount(s.Q)) + row(stirling ? "Gas work" : "Shaft work",amount(s.W))
      + row(stirling ? "Change in stored energy" : "Enthalpy change",amount(delta)),
    note: stirling ? "The energy includes both the gas and the regenerator."
      : "Heat in and shaft work out are positive. All values are per kilogram.",
  };
}

export function systemSummary(demo, { path }) {
  const { states, heat, rejected, W } = path;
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
  } else {
    note = `The regenerator recovers ${amount(path.recovered)} each cycle. At full recovery the efficiency reaches the Carnot limit of ${pct(path.carnot)}.`;
  }
  return `<h2>${headline}</h2><dl>${rows.map(([name,value]) => row(name,amount(value))).join("")}</dl><p>${note}</p>`;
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
  stirling: `<h3>Two isotherms and two transfers</h3>
    <p>One kilogram of ideal air expands at the hot temperature and compresses at the cold temperature. As the air moves between chambers, the total volume stays fixed. The drawing divides that volume between the two pistons and shows a single mean gas temperature.</p>
    <p>At fixed temperature w = RT ln(v₂/v₁). The net work is R(Tₕ − T꜀) ln r, where r is the expansion ratio. Air uses R = 0.287 and cᵥ = 2.5R in kJ/(kg·K).</p>
    <p>The regenerator stores a fraction ε of cᵥ(Tₕ − T꜀) while the air cools. It returns that energy during heating. Only the shortfall needs external heat. The balance includes both gas energy u and energy e stored in the regenerator. At ε = 1 the efficiency reaches 1 − T꜀/Tₕ.</p>`,
  combustion: fuels,
  brayton: `<h3>One shaft, two machines</h3>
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
