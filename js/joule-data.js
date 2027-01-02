// What the Joule Box knows about matter. SI units throughout: kg, J, K, m, Pa, W.
//
// Every phase has a specific energy u(T) = e + a·T + b·T²/2, so its heat capacity is c = a + b·T. The constants e carry the heats of
// formation, of melting and of boiling. One energy count therefore covers warmth, latent heat and fuel, and nothing is added when
// something melts or burns. Entropies follow from the same a and b, and the vapour pressure from equal Gibbs energies of the two phases.
//
// Sources
//   gas      a, b fitted to the ideal-gas heat capacities of CoolProp 7.2.0 (oracle/joule_box.py), 300–2200 K. Largest error in u(T) − u(300 K):
//            N₂ 1.0 %, O₂ 2.3 %, H₂O 1.3 %, CO₂ 8.7 %, H₂ 1.2 %, ethanol 6.8 % (300–1500 K). Methane to the heat capacities of the NIST Chemistry WebBook: 2.2 % (350–1550 K)
//   hf, S°   NIST–JANAF Thermochemical Tables, 4th ed. (Chase 1998), at 298.15 K and 1 bar; ethanol: NIST Chemistry WebBook
//   boiling  CoolProp 7.2.0 (IAPWS-95 for water); dry ice: NIST Chemistry WebBook, 25.2 kJ/mol at 194.7 K
//   metals   CRC Handbook of Chemistry and Physics; Fe and SiO₂ heat contents: NIST–JANAF
//   Mg, MgO  NIST–JANAF; platinum: CRC Handbook. Methane: NIST–JANAF
//   stone    Robertson, Thermal Properties of Rocks, USGS Open-File Report 88-441 (1988): basalt, with one melting point in place of its range
//   wood     dry pine as cellulose, C₆H₁₀O₅, 16.1 MJ/kg with steam as a product; heat of pyrolysis 0.54 MJ/kg, Milosavljevic, Oja & Suuberg (1996)

export const R = 8.314462618;
export const T_REF = 298.15;
export const P_REF = 1e5;
export const ATM = 101325;
export const SIGMA = 5.670374419e-8;

const gas = (name, words, M, a, b, hf, S, more = {}) => {
  const r = R / M;
  // Specific enthalpy h = e + (a + r)T + bT²/2 is the heat of formation at 298.15 K.
  const e = hf / M - (a + r) * T_REF - b * T_REF ** 2 / 2;
  // Specific entropy s = z + (a + r) ln T + bT − r ln p.
  const z = S / M - (a + r) * Math.log(T_REF) - b * T_REF + r * Math.log(P_REF);
  return { name, words, M, r, a, b, e, z, hf, ...more };
};

export const N2 = 0, O2 = 1, STEAM = 2, CO2 = 3, H2 = 4, SPIRIT = 5, WOODGAS = 6, METHANE = 7, MAGNESIA = 8, SMOKE = 9;
export const gases = [
  gas("N2", "Nitrogen", 0.02801348, 680.0, 0.1771, 0, 191.609),
  gas("O2", "Oxygen", 0.0319988, 615.5, 0.1928, 0, 205.147),
  gas("H2O", "Steam", 0.018015268, 1192.2, 0.6277, -241826, 188.834),
  gas("CO2", "Carbon dioxide", 0.0440098, 606.2, 0.3950, -393522, 213.795),
  gas("H2", "Hydrogen", 0.00201588, 9702.0, 1.3446, 0, 130.680, { fuel: true, ignites: 858 }),
  gas("C2H6O", "Ethanol vapour", 0.04606844, 627.2, 2.3691, -234000, 281.6, { fuel: true, ignites: 636 }),
  // The first product of heated cellulose is levoglucosan, which has cellulose's own formula. It stands for all of the smoke that burns.
  gas("C6H10O5", "Wood gas", 0.1621406, 900, 1.1, -963000 + 538 * 162.1406, 480, { fuel: true, ignites: 700 }),
  gas("CH4", "Methane", 0.0160425, 800, 3.1, -74873, 186.251, { fuel: true, ignites: 810 }),
  // Smoke is a solid as dust, so fine that it goes wherever the gas goes. Each speck counts as one large molecule, here of 100 units of magnesium oxide, or of
  // 25 of the potassium salts that fireworks leave. So it weighs and holds heat as it should, and adds next to nothing to the pressure.
  gas("MgO", "Magnesia smoke", 4.03044, 1020, 0.19, -60124000, 2900, { dust: true }),
  gas("salts", "Smoke", 4, 900, 0.3, 0, 4200, { dust: true }),
];

/**
 * What burns with how much oxygen, in moles: fuel + o O₂ → w H₂O + c CO₂. `glow` is the part of the heat that the flame radiates, which
 * is what keeps a pool or a log burning. Round numbers: hydrogen hardly glows, and soot in wood smoke does.
 * `speed` is how fast a flame runs into a still mixture with just enough air, in m/s: hydrogen 2.1 and ethanol 0.42 (Glassman & Yetter,
 * Combustion, 4th ed., 2008, appendix F); methane 0.40; wood gas is taken like ethanol.
 * `least` is the share of oxygen, by molecules, below which no flame spreads: 5 % for hydrogen, 10.5 % for ethanol and 12 % for methane (NFPA 69).
 */
export const fires = [
  { fuel: H2, o: 0.5, w: 1, c: 0, glow: 0.1, speed: 2.1, least: 0.05 },
  { fuel: SPIRIT, o: 3, w: 3, c: 2, glow: 0.2, speed: 0.42, least: 0.105 },
  { fuel: WOODGAS, o: 6, w: 5, c: 6, glow: 0.3, speed: 0.42, least: 0.105 },
  { fuel: METHANE, o: 2, w: 2, c: 1, glow: 0.15, speed: 0.4, least: 0.12 },
];

/**
 * What fireworks are made of, as one substance that brings its own oxygen. It is defined by what comes out of it, in parts of its mass, and by its heat at constant volume in
 * J/kg, which are round numbers near those of old gunpowder. What is in it, and how it is made, this model doesn't know.
 */
export const BANG = { gives: { [N2]: 0.12, [CO2]: 0.33, [SMOKE]: 0.55 }, heat: 3e6, ignites: 570 };
/** The five colours of the stars, for the picture. Which one a star has goes by its `grain`. */
export const HUES = 5, WHITE = 6;

/** Dry air by mole: 21 % oxygen and 79 % nitrogen, with argon counted as nitrogen. */
export const AIR = (() => {
  const mass = 0.21 * gases[O2].M + 0.79 * gases[N2].M;
  return { [N2]: 0.79 * gases[N2].M / mass, [O2]: 0.21 * gases[O2].M / mass };
})();

const s298 = (it, S) => S - it.a * Math.log(T_REF) - it.b * T_REF;

/** Something that isn't volatile: a solid, and what it melts to. Its energy counts from 298.15 K. */
function plain(it) {
  const solid = { ...it.solid, e: (it.form ?? 0) - it.solid.a * T_REF - it.solid.b * T_REF ** 2 / 2 };
  solid.z = s298(solid, it.S ?? 0);
  if (!it.liquid) return { ...it, solid };
  const u = (p, T) => p.a * T + p.b * T * T / 2, s = (p, T) => p.a * Math.log(T) + p.b * T;
  const liquid = { ...it.liquid };
  liquid.e = solid.e + u(solid, it.Tm) + it.L - u(liquid, it.Tm);
  liquid.z = solid.z + s(solid, it.Tm) + it.L / it.Tm - s(liquid, it.Tm);
  return { ...it, solid, liquid };
}

/** Something that boils: its phases hang from its vapour, by the heat of boiling `Lb` at `Tb` and `pb`. */
function volatile(it) {
  const g = gases[it.gas], { Tb, pb = ATM, Lb } = it, name = it.liquid ? "liquid" : "solid", p = { ...it[name] };
  p.e = g.e + (g.a + g.r) * Tb + g.b * Tb * Tb / 2 - Lb - p.a * Tb - p.b * Tb * Tb / 2;
  p.z = g.z + (g.a + g.r) * Math.log(Tb) + g.b * Tb - g.r * Math.log(pb) - Lb / Tb - p.a * Math.log(Tb) - p.b * Tb;
  if (name === "solid" || !it.solid) return { ...it, [name]: p };
  const solid = { ...it.solid }, T = it.Tm;
  solid.e = p.e + p.a * T + p.b * T * T / 2 - it.L - solid.a * T - solid.b * T * T / 2;
  solid.z = p.z + p.a * Math.log(T) + p.b * T - it.L / T - solid.a * Math.log(T) - solid.b * T;
  return { ...it, liquid: p, solid };
}

// `rho` is the density of the material itself. A heap of grains holds `pack` of it in each square and gas in the rest.
// `rise`/`run` is the steepest slope that a heap of it keeps. `flow` is how readily a liquid runs, from 0 to 1.
const phase = (rho, a, b, k, more) => ({ rho, a, b, k, ...more });

export const NONE = 0, WALL = 1, WATER = 2, SAND = 3, STONE = 4, COPPER = 5, IRON = 6, LEAD = 7, GLASS = 8,
  NITROGEN = 9, DRYICE = 10, ETHANOL = 11, WOOD = 12, COAL = 13, PLATE = 14, SHARDS = 15, LID = 16, COFFEE = 17, SIEVE = 18,
  POWDER = 19, FUSE = 20, STAR = 21, ROCKET = 22, MAGNESIUM = 23, CATHODE = 24, ANODE = 25;

const list = [
  null,
  { name: "wall", words: "Wall", fixed: true, inert: true, solid: phase(2000, 0, 0, 0) },
  volatile({
    name: "water", words: "Water", ice: "Ice", gas: STEAM, Tc: 647.1, Tb: 373.124, Lb: 2256400, Tm: 273.15, L: 333550,
    solid: phase(917, 2100, 0, 2.2, { rise: 1, run: 1 }), liquid: phase(1000, 4184, 0, 0.6, { flow: 1 }),
  }),
  plain({
    name: "sand", words: "Sand", pack: 0.6, Tm: 1983, L: 160000, vitreous: true, S: 690,
    // The heat capacity is per kg of quartz, and the conductivity is that of the dry heap.
    solid: phase(2650, 593, 0.5, 0.3, { rise: 2, run: 3 }), liquid: phase(2200, 1430, 0, 2, { flow: 0.1 }),
  }),
  plain({ name: "stone", words: "Stone", melt: "Lava", fixed: true, Tm: 1473, L: 400000, S: 700,
    solid: phase(2900, 700, 0.35, 2, { rise: 1, run: 1 }), liquid: phase(2700, 1450, 0, 1.5, { flow: 0.25 }) }),
  plain({ name: "copper", words: "Copper", fixed: true, Tm: 1357.77, L: 206100, S: 522,
    solid: phase(8960, 353.7, 0.103, 401, { rise: 1, run: 1 }), liquid: phase(8020, 513, 0, 160, { flow: 1 }) }),
  plain({ name: "iron", words: "Iron", fixed: true, Tm: 1811, L: 247100, S: 489,
    solid: phase(7874, 349, 0.336, 80, { rise: 1, run: 1 }), liquid: phase(6980, 824, 0, 38, { flow: 1 }) }),
  plain({ name: "lead", words: "Lead", fixed: true, Tm: 600.61, L: 23020, S: 313,
    solid: phase(11340, 115, 0.043, 35, { rise: 1, run: 1 }), liquid: phase(10660, 147, 0, 16, { flow: 1 }) }),
  // Glass has no melting point and no latent heat. It is taken as rigid below 1000 K.
  plain({ name: "glass", words: "Glass", fixed: true, brittle: 3.5e5, Tm: 1000, L: 0, S: 700,
    solid: phase(2500, 690, 0.5, 1, { rise: 1, run: 1 }), liquid: phase(2500, 1190, 0, 1.5, { flow: 0.1 }) }),
  volatile({ name: "nitrogen", words: "Liquid nitrogen", gas: N2, Tc: 126.2, Tb: 77.355, Lb: 199180, liquid: phase(806, 2041, 0, 0.145, { flow: 1 }) }),
  volatile({ name: "dryice", words: "Dry ice", gas: CO2, Tb: 194.69, Lb: 572600, solid: phase(1560, 1250, 0, 0.6, { rise: 1, run: 1 }) }),
  volatile({ name: "ethanol", words: "Ethanol", gas: SPIRIT, skin: 351.57, Tc: 513.9, Tb: 351.57, Lb: 849900, liquid: phase(789, 2500, 0, 0.165, { flow: 1 }) }),
  // Pyrolysis is a rate and not a vapour pressure: `chars` is in 1/s, A·exp(−Ta/T).
  plain({ name: "wood", words: "Wood", fixed: true, skin: 623, form: -963000 / 0.1621406, gas: WOODGAS, chars: { A: 3e9, Ta: 15500 }, S: 1150,
    solid: phase(500, 700, 2.5, 0.14, { rise: 1, run: 1 }) }),
  plain({ name: "coal", words: "Charcoal", burns: { M: 0.0120107, o: 1, gas: CO2, keeps: 0.8 }, pack: 0.55, ignites: 700, S: 478,
    solid: phase(900, 520, 0.9, 0.1, { rise: 2, run: 3 }) }),
  plain({ name: "plate", words: "Hot plate", fixed: true, S: 700, solid: phase(3000, 900, 0, 30) }),
  plain({ name: "shards", words: "Broken glass", pack: 0.5, Tm: 1000, L: 0, S: 700,
    solid: phase(2500, 690, 0.5, 0.3, { rise: 1, run: 1 }), liquid: phase(2500, 1190, 0, 1.5, { flow: 0.1 }) }),
  { name: "lid", words: "Lid", fixed: true, inert: true, solid: phase(2000, 0, 0, 0) }, // its weight is in the model, and it lets no heat through
  // `porous`: the permeability K in m², the part of the pores that never lets its water go, and the suction of the rest in Pa.
  // Ground coffee: solid 1337 kg/m³, and 53 % pores inside the grains (Corrochano and others, J. Food Eng. 150, 106, 2015), so a bed of 400 kg/m³ is
  // 70 % pores, 34 of them in the grains. K in a moka pot was measured as 0.7 to 4 × 10⁻¹³ (Navarini and others 2009), 9 × 10⁻¹³ (King 2008) and
  // 23 × 10⁻¹³ (Gianino 2007). 30 % of it dissolves, at most 212 kg in a cubic metre of water, in 42 s for a fine grind (Moroney and others 2015).
  // The suction, the heat capacity and the conductivity are round numbers. It doesn't burn here.
  plain({ name: "coffee", words: "Ground coffee", pack: 0.3, porous: { K: 4e-13, hold: 0.48, suction: 1000 }, soluble: { part: 0.3, most: 212, tau: 42 }, S: 1000,
    solid: phase(1337, 1600, 0, 0.1, { rise: 1, run: 1 }) }),
  plain({ name: "sieve", words: "Metal sieve", fixed: true, pack: 0.5, porous: { K: 1e-11, hold: 0.02, suction: 0 }, S: 489, solid: phase(7874, 349, 0.336, 20, { rise: 1, run: 1 }) }),
  // A square holds a pinch of firework matter in a lot of air. `bang` is how many seconds it takes to burn, and the part of its heat that it shines away.
  plain({ name: "powder", words: "Powder", pack: 0.06, bang: { tau: 0.08, glow: 0.25 }, S: 1000, solid: phase(1700, 900, 0.3, 0.1, { rise: 2, run: 3 }) }),
  plain({ name: "fuse", words: "Fuse", fixed: true, pack: 0.03, bang: { tau: 0.12, glow: 0.25 }, S: 1000, solid: phase(1700, 900, 0.3, 0.1, { rise: 1, run: 1 }) }),
  plain({ name: "star", words: "Star", pack: 0.06, bang: { tau: 0.32, glow: 0.4 }, S: 1000, solid: phase(1700, 900, 0.3, 0.1, { rise: 2, run: 3 }) }),
  plain({ name: "rocket", words: "Rocket", fixed: true, pack: 0.24, bang: { rocket: true, glow: 0.25 }, S: 1000, solid: phase(1700, 900, 0.3, 0.1, { rise: 1, run: 1 }) }),
  // Ribbon, loosely wound, so that it conducts far worse than a block of it, at a round number. Its vapour burns over it, so most of the heat goes to the flame,
  // and the ribbon gets no hotter than where it boils. It doesn't melt here.
  plain({ name: "magnesium", words: "Magnesium", fixed: true, pack: 0.1, burns: { M: 0.024305, o: 0.5, gas: MAGNESIA, units: 100, keeps: 0.4, boils: 1363 }, ignites: 750, S: 1344,
    solid: phase(1738, 880, 0.48, 3, { rise: 1, run: 1 }) }),
  plain({ name: "cathode", words: "Electrode −", fixed: true, pole: -1, S: 213, solid: phase(21450, 125, 0.025, 71.6, { rise: 1, run: 1 }) }),
  plain({ name: "anode", words: "Electrode +", fixed: true, pole: 1, S: 213, solid: phase(21450, 125, 0.025, 71.6, { rise: 1, run: 1 }) }),
];

// Where energy counts from. Nothing measurable depends on it, as long as each chemical element has one zero. Here liquid water, oxygen,
// nitrogen, carbon dioxide and every solid that doesn't burn have none at 298.15 K. What is over is then warmth, latent heat, or fuel.
{
  const u = (p) => p.e + p.a * T_REF + p.b * T_REF * T_REF / 2, M = (k) => gases[k].M;
  const zero = [];
  zero[N2] = u(gases[N2]); zero[O2] = u(gases[O2]); zero[CO2] = u(gases[CO2]); zero[STEAM] = u(list[WATER].liquid);
  const mix = (o, w, c) => w * M(STEAM) * zero[STEAM] + c * M(CO2) * zero[CO2] - o * M(O2) * zero[O2]; // per mole of what burns so
  for (const { fuel, o, w, c } of fires) zero[fuel] = mix(o, w, c) / M(fuel);
  zero[MAGNESIA] = u(gases[MAGNESIA]); zero[SMOKE] = u(gases[SMOKE]); // solids that don't burn
  const burnt = ({ M: own, o, gas, units = 1 }) => (M(gas) / units * zero[gas] - o * M(O2) * zero[O2]) / own; // per kg of a solid that burns to that gas or dust
  for (const it of list) for (const p of [it?.solid, it?.liquid]) if (p && !it.inert) p.e -= it.gas !== undefined ? zero[it.gas] : it.burns ? burnt(it.burns) : it.bang ? -BANG.heat : 0;
  gases.forEach((it, k) => { it.e -= zero[k]; });
}
export const matter = list;

/** Specific energy, J/kg, of a phase at T. */
export const energy = (p, T) => p.e + p.a * T + p.b * T * T / 2;
/** Specific entropy, J/(kg K), of a solid or a liquid at T. */
export const entropy = (p, T) => p.z + p.a * Math.log(T) + p.b * T;

/**
 * Pressure at which a vapour neither condenses nor evaporates, from equal Gibbs energies:
 * u_c − T s_c = h_g − T s_g(T, p), with the volume of the liquid left out.
 */
export function vapourPressure(it, T, melted = true) {
  const p = (melted && it.liquid) || it.solid || it.liquid, g = gases[it.gas];
  const lnT = Math.log(T), c = energy(p, T) - T * (p.z + p.a * lnT + p.b * T);
  const v = g.e + (g.a + g.r) * T + g.b * T * T / 2 - T * (g.z + (g.a + g.r) * lnT + g.b * T);
  return Math.exp((c - v) / (g.r * T));
}
/** Heat taken up by each kg that boils or sublimes at T. */
export function latent(it, T, melted = true) {
  const p = (melted && it.liquid) || it.solid || it.liquid, g = gases[it.gas];
  return g.e + (g.a + g.r) * T + g.b * T * T / 2 - energy(p, T);
}
/** Temperature at which it boils, or sublimes, at pressure p. */
export function boilingPoint(it, p, melted = true) {
  let T = it.Tb;
  for (let n = 0; n < 30; n++) {
    const f = Math.log(vapourPressure(it, T, melted) / p), step = f * gases[it.gas].r * T * T / latent(it, T, melted);
    T = Math.max(T - Math.max(-T / 4, Math.min(T / 4, step)), 1);
    if (Math.abs(step) < 1e-9) break;
  }
  return T;
}
