//! Steady-flow lab balances. Air has constant heat capacity and γ = 7/5.
use crate::{bounded, finite, require, Output, AIR_CP, AIR_R};

#[derive(Clone, Copy)]
pub enum Fuel {
    Methane,
    Hydrogen,
}

/// Complete lean burn with excess-air ratio λ ≥ 1. Per kg dry air, return
/// fuel (kg), product water (kg) and lower heating value supplied (kJ).
pub fn burner(fuel: Fuel, excess: f64) -> Output {
    require(
        excess.is_finite() && excess >= 1.0,
        "air ratio below stoichiometric or non-finite",
    )?;
    // NIST formation enthalpies as in js/brayton.js. kJ/mol of fuel.
    let (carbon, hydrogen, formation) = match fuel {
        Fuel::Methane => (1.0, 4.0, -74.87),
        Fuel::Hydrogen => (0.0, 2.0, 0.0),
    };
    let (h, c, o, n) = (1.008, 12.011, 15.999, 14.007); // g/mol
    let o2 = carbon + hydrogen / 4.0;
    let mol = 1000.0 / (o2 * (2.0 * o + 3.76 * 2.0 * n)) / excess;
    let mass = mol * (carbon * c + hydrogen * h) / 1000.0;
    let water = mol * hydrogen / 2.0 * (2.0 * h + o) / 1000.0;
    let heat = mol * (393.51 * carbon + 241.826 * hydrogen / 2.0 + formation);
    finite([mass, water, heat])
}

/// Open Brayton cycle from 300 K. Compressor and turbine efficiencies in %.
/// The turbine model neglects fuel mass. Return heat input (kJ/kg air),
/// net shaft work (kJ/kg air) and thermal efficiency.
pub fn brayton(ratio: f64, compressor: f64, turbine: f64, fuel: Fuel, excess: f64) -> Output {
    require(
        bounded(ratio, 2.0, 25.0)
            && bounded(compressor, 76.0, 100.0)
            && bounded(turbine, 80.0, 100.0)
            && bounded(excess, 2.5, 4.5),
        "outside Brayton limits",
    )?;
    let [_, _, heat] = burner(fuel, excess)?;
    let k = ratio.powf(AIR_R / AIR_CP);
    let drive = AIR_CP * 300.0 * (k - 1.0) / (compressor / 100.0);
    let inlet_h = AIR_CP * 300.0 + drive + heat;
    let gross = inlet_h * (1.0 - 1.0 / k) * turbine / 100.0;
    let work = gross - drive;
    finite([heat, work, work / heat])
}

/// A running gas turbine at a share of its full speed, with open guide vanes. Flow in
/// kg/s (10 by design), efficiencies in %, gas in K. Return the pressure ratio that the
/// compressor makes, the power it takes and the power of the turbine, in MW. The head
/// follows Moore and Greitzer (1986).
pub fn shaft(
    speed: f64,
    flow: f64,
    ratio: f64,
    compressor: f64,
    turbine: f64,
    hot: f64,
) -> Output {
    require(
        bounded(speed, 0.1, 1.3)
            && bounded(flow, 0.1, 15.0)
            && bounded(ratio, 2.0, 25.0)
            && bounded(compressor, 76.0, 100.0)
            && bounded(turbine, 80.0, 100.0)
            && bounded(hot, 300.0, 3500.0),
        "outside running turbine limits",
    )?;
    let share = flow / 10.0 / speed;
    require(share <= 1.4, "more air than the compressor can press")?;
    let u = share / 0.4 - 1.0;
    let head = 0.7 + 0.192 * (1.0 + 1.5 * u - 0.5 * u * u * u);
    let full = ratio.powf(AIR_R / AIR_CP) - 1.0;
    let rise = 1.0 + speed * speed * head * full;
    require(rise > 1.0, "the compressor makes no pressure")?;
    let squeeze = AIR_CP * 300.0 * full / (compressor / 100.0);
    let takes = squeeze * speed * speed * (1.0 + 0.9 * (1.0 - share));
    let drop = 1.0 - 1.0 / rise;
    let pace = speed / (hot * drop / (1500.0 * (1.0 - 1.0 / (1.0 + full)))).sqrt();
    let gives = AIR_CP * hot * drop * turbine / 100.0 * pace * (2.0 - pace);
    finite([
        rise.powf(AIR_CP / AIR_R),
        flow * takes / 1000.0,
        flow * gives / 1000.0,
    ])
}

/// Matched ramjet nozzle, negligible fuel mass. The burner keeps Mach 0.2, so
/// heating costs total pressure. Heat in kJ/kg air, pressure
/// recovery in %. Return exit Mach, exit static T (K), specific thrust (m/s).
pub fn ramjet(mach: f64, heat: f64, recovery: f64) -> Output {
    require(
        bounded(mach, 1.0, 4.0) && bounded(heat, 0.0, 1200.0) && bounded(recovery, 80.0, 100.0),
        "outside ramjet limits",
    )?;
    let tau = 1.0 + mach * mach / 5.0;
    // At a fixed Mach number M, dP = -rho u du gives Pt ~ Tt^(-gamma M^2/2).
    let heated = (1.0 + heat / (AIR_CP * 300.0 * tau)).powf(-1.4 * 0.2 * 0.2 / 2.0);
    // What is left of Pt multiplies Pt/P, so its power R/cp multiplies Tt/T.
    let exit_tau = tau * (recovery / 100.0 * heated).powf(AIR_R / AIR_CP);
    let m_exit = if recovery == 100.0 && heat == 0.0 {
        mach
    } else {
        (5.0 * (exit_tau - 1.0)).sqrt()
    };
    let t_exit = 300.0 * (tau / exit_tau) + heat / (AIR_CP * exit_tau);
    let sound = |t: f64| (1000.0 * 1.4 * AIR_R * t).sqrt();
    finite([m_exit, t_exit, m_exit * sound(t_exit) - mach * sound(300.0)])
}

/// A ramjet that flies level in air of 300 K and 100 kPa, with an inlet of 0.1 m² and
/// a nozzle that suits the flow. Heat in kJ/kg air, pressure recovery in % without the
/// shocks, drag area over inlet area. Return thrust (N), drag (N) and the share of the
/// total pressure that the inlet keeps. The shocks follow MIL-E-5008B above Mach 1.
pub fn ramjet_flight(mach: f64, heat: f64, recovery: f64, drag: f64) -> Output {
    require(
        bounded(mach, 0.3, 5.0)
            && bounded(heat, 0.0, 1200.0)
            && bounded(recovery, 80.0, 100.0)
            && bounded(drag, 0.0, 3.0),
        "outside ramjet flight limits",
    )?;
    let shock = if mach > 1.0 {
        1.0 - 0.075 * (mach - 1.0).powf(1.35)
    } else {
        1.0
    };
    let kept = recovery / 100.0 * shock;
    let tau = 1.0 + mach * mach / 5.0;
    let rise = 1.0 + heat / (AIR_CP * 300.0 * tau);
    let exit_tau = tau * (kept * rise.powf(-0.028)).powf(AIR_R / AIR_CP);
    require(exit_tau > 1.0, "too slow for the air to leave")?;
    let exit = (2000.0 * AIR_CP * 300.0 * tau * rise * (1.0 - 1.0 / exit_tau)).sqrt();
    let speed = mach * (1400.0 * AIR_R * 300.0).sqrt();
    let air = 100.0 / (AIR_R * 300.0) * speed * 0.1;
    finite([air * (exit - speed), air * speed * drag / 2.0, kept])
}

#[derive(Clone, Copy)]
pub enum Routing {
    FuelRich,
    OxidiserRich,
    FullFlow,
}

/// Closed staged-combustion mass and energy ledger. Methane and oxygen
/// feed in kg/s, crossfeed in %. Return turbine mass flow (kg/s),
/// preburner and main chamber heat release (MW). No thrust calculation.
pub fn staged(variant: Routing, crossfeed: f64, feed: f64) -> Output {
    require(
        bounded(crossfeed, 5.0, 30.0) && bounded(feed, 1.0, 10.0),
        "outside staged-combustion limits",
    )?;
    let f = crossfeed / 100.0;
    // 16 g CH4 per 64 g O2, with water remaining vapour. In the full-flow
    // case each preburner consumes a fraction f of the stoichiometric batch.
    let (through, burnt) = match variant {
        Routing::FuelRich => (feed * (0.2 + 0.8 * f), f),
        Routing::OxidiserRich => (feed * (0.8 + 0.2 * f), f),
        Routing::FullFlow => (feed, 2.0 * f),
    };
    let total = feed * (393.51 + 2.0 * 241.826 - 74.87) / 80.0;
    finite([through, burnt * total, (1.0 - burnt) * total])
}

/// Adiabatic vortex tube. Supply temperature in K, absolute pressure in bar
/// against 1 bar outlets, split and separation in %. Return cold T, hot T
/// and cooling (kJ/kg supplied). The temperature span is prescribed.
pub fn vortex(inlet: f64, pressure: f64, split: f64, separation: f64) -> Output {
    require(
        bounded(inlet, 260.0, 360.0)
            && bounded(pressure, 2.0, 10.0)
            && bounded(split, 10.0, 90.0)
            && bounded(separation, 0.0, 100.0),
        "outside vortex tube limits",
    )?;
    let f = split / 100.0;
    let gap = inlet * (1.0 - pressure.powf(-AIR_R / AIR_CP)) * separation / 100.0;
    finite([
        inlet - (1.0 - f) * gap,
        inlet + f * gap,
        AIR_CP * f * (1.0 - f) * gap,
    ])
}
