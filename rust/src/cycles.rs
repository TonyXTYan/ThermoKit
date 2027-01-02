//! Air-standard engines. The Otto, Diesel and four-stroke models use a
//! 0.5 L cylinder at 100 kPa and 300 K. The Stirling models use 1 kg of air.
use crate::{bounded, finite, require, Output, AIR_R};
use std::f64::consts::PI;

const GAMMA: f64 = 1.4;
const SUPPLY: f64 = 300.0;
const BDC_PV: f64 = 100.0 * 0.5; // kPa L = J
const BDC_U: f64 = BDC_PV / (GAMMA - 1.0);

#[derive(Clone, Copy, PartialEq)]
pub enum Ignition {
    Petrol,
    Diesel,
}

/// Closed Otto or Diesel cycle. Return post-heating temperature (K),
/// net work (J) and thermal efficiency from heat input in J.
pub fn air_standard(cycle: Ignition, compression: f64, heat: f64) -> Output {
    require(
        bounded(compression, 6.0, 20.0) && bounded(heat, 300.0, 900.0),
        "outside air-standard limits",
    )?;
    let k = compression.powf(GAMMA - 1.0);
    let t2 = SUPPLY * k;
    let cv = BDC_U / SUPPLY;
    let diesel = cycle == Ignition::Diesel;
    let t3 = t2 + heat / (if diesel { GAMMA * cv } else { cv });
    let cutoff = if diesel { t3 / t2 } else { 1.0 };
    // Adiabatic expansion from V3 = cutoff * V1 / compression.
    let t4 = t3 * (cutoff / compression).powf(GAMMA - 1.0);
    let work = heat - cv * (t4 - SUPPLY);
    finite([t3, work, work / heat])
}

/// One kilogram of air in an engine of the race: 0 Stirling, 1 Otto, 2 Diesel,
/// 3 Brayton. Temperatures in K. `quality` in % multiplies the work of expansion
/// and divides that of compression. `setting` is the regenerator in %, the
/// compression ratio or the pressure ratio. Return heat and work (kJ/kg) and
/// efficiency. An engine whose compression reaches the hot temperature is an error.
pub fn race(engine: f64, hot: f64, cold: f64, quality: f64, setting: f64) -> Output {
    let (low, high) = match engine {
        0.0 => (0.0, 100.0),
        1.0 => (4.0, 20.0),
        2.0 => (12.0, 24.0),
        3.0 => (2.0, 40.0),
        _ => return Err("unknown engine"),
    };
    require(
        bounded(hot, 600.0, 1800.0)
            && bounded(cold, 304.0, 332.0)
            && bounded(quality, 70.0, 100.0)
            && bounded(setting, low, high),
        "outside race limits",
    )?;
    let e = quality / 100.0;
    let (cv, cp) = (2.5 * AIR_R, 3.5 * AIR_R);
    if engine == 0.0 {
        let out = e * AIR_R * hot * 3.0_f64.ln();
        let heat = out + (1.0 - setting / 100.0) * cv * (hot - cold);
        let work = out - AIR_R * cold * 3.0_f64.ln() / e;
        return finite([heat, work, work / heat]);
    }
    let power = if engine == 3.0 {
        1.0 - 1.0 / GAMMA
    } else {
        GAMMA - 1.0
    };
    let squeezed = cold * (1.0 + (setting.powf(power) - 1.0) / e);
    require(squeezed < hot, "compression reaches the hot temperature")?;
    let cutoff = if engine == 2.0 { hot / squeezed } else { 1.0 };
    let end = hot * (1.0 - e * (1.0 - (cutoff / setting).powf(power)));
    let heat = (if engine == 1.0 { cv } else { cp }) * (hot - squeezed);
    let work = heat - (if engine == 3.0 { cp } else { cv }) * (end - cold);
    finite([heat, work, work / heat])
}

/// Four strokes with a finite sinusoidal heat-release rate. Advance and
/// duration in crank degrees, heat input in J. Returns indicated work (J),
/// energy carried away above intake enthalpy (J), residual temperature (K).
pub fn four_stroke(
    cycle: Ignition,
    compression: f64,
    heat: f64,
    advance: f64,
    duration: f64,
) -> Output {
    require(
        bounded(compression, 8.0, 20.0)
            && bounded(heat, 0.0, 900.0)
            && bounded(advance, 0.0, 30.0)
            && bounded(duration, 30.0, 80.0),
        "outside four-stroke limits",
    )?;
    let delay = if cycle == Ignition::Diesel { 8.0 } else { 0.0 };
    let start = delay - advance; // relative to firing top dead centre
    let clearance = 1.0 / compression;
    // d[U (V/V_BDC)^(γ−1)] = (V/V_BDC)^(γ−1) dQ. Integrate just
    // the extra BDC energy over the normalised combustion interval.
    let rate = |x: f64| {
        let angle = (start + duration * x).to_radians();
        let rod = 3.5_f64; // crank radii
        let lift = (1.0 - angle.cos() + rod - (rod * rod - angle.sin().powi(2)).sqrt()) / 2.0;
        let v = clearance + (1.0 - clearance) * lift;
        v.powf(GAMMA - 1.0) * (PI * x).sin() * PI / 2.0
    };
    let rejected = heat * simpson(1024, rate);
    // Adiabatic blowdown, followed by ambient-pressure inlet mixing.
    let mass_ratio = (1.0 + rejected / BDC_U).powf(1.0 / GAMMA);
    let residual = SUPPLY * (mass_ratio - clearance) / (1.0 - clearance);
    finite([heat - rejected, rejected, residual])
}

fn simpson(n: u32, rate: impl Fn(f64) -> f64) -> f64 {
    debug_assert!(n > 0 && n % 2 == 0);
    let mut sum = rate(0.0) + rate(1.0);
    for i in 1..n {
        let weight = if i % 2 == 0 { 2.0 } else { 4.0 };
        sum += weight * rate(i as f64 / n as f64);
    }
    sum / (3.0 * n as f64)
}

fn reservoirs(hot: f64, cold: f64) -> bool {
    bounded(hot, 500.0, 1500.0) && bounded(cold, 250.0, 450.0)
}

/// Ideal Stirling. Temperatures in K, recovery in %. Return external
/// heat supplied (kJ/kg), net work (kJ/kg) and thermal efficiency.
pub fn stirling(hot: f64, cold: f64, ratio: f64, recovery: f64) -> Output {
    require(
        reservoirs(hot, cold) && bounded(ratio, 1.2, 4.0) && bounded(recovery, 0.0, 100.0),
        "outside Stirling limits",
    )?;
    let capacity = 2.5 * AIR_R * (hot - cold);
    let heat = AIR_R * hot * ratio.ln() + capacity * (1.0 - recovery / 100.0);
    let work = AIR_R * (hot - cold) * ratio.ln();
    finite([heat, work, work / heat])
}

/// Instantaneous two-zone gamma Stirling. Temperatures in K, crank lead
/// and position in degrees. Return pressure (kPa), specific volume (m³/kg)
/// and mass-weighted temperature (K). Geometry as in js/gamma.js.
pub fn gamma(hot: f64, cold: f64, lead: f64, angle: f64) -> Output {
    require(
        reservoirs(hot, cold) && bounded(lead, 60.0, 120.0) && bounded(angle, 0.0, 360.0),
        "outside gamma engine limits",
    )?;
    let r = 23.0;
    let stroke = 2.0 * r;
    let position = |degrees: f64, rod: f64| {
        let theta = degrees.to_radians();
        let projection = (rod * rod - (r * theta.sin()).powi(2)).sqrt();
        r * (1.0 - theta.cos()) + rod - projection
    };
    let power = position(angle, 144.0);
    let displacer = position(angle + lead, 102.0);
    // Bore ratio squared gives the power-piston area relative to the
    // displacer. End clearances of 7 at each end, 8 + 4 at the power bore.
    let area = 0.6 / stroke;
    let power_area = area * (20.0_f64 / 26.0).powi(2);
    let vh = area * (7.0 + displacer);
    let vc = area * (7.0 + stroke - displacer) + power_area * (8.0 + 4.0 + power);
    let p = AIR_R / (vh / hot + vc / cold);
    finite([p, vh + vc, p * (vh + vc) / AIR_R])
}
