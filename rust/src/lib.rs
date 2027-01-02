//! Numerical kernels for the ThermoKit labs. Positive heat enters the working
//! fluid and positive work leaves it. Each function documents the units and
//! order of its three outputs. Percentages and fractions follow docs/rust.md.
//!
//! These kernels describe selected observables of the teaching models. They
//! do not implement the animations, control schedules or a general flow solver.

pub mod cycles;
pub mod driven_engine;
pub mod flow;
pub mod gas;
pub mod lattice;
pub mod quantum_gr;
pub mod small_engines;
pub mod statistics;
pub mod steam;

/// A non-finite input, invalid model, out-of-domain setting or numerical failure
/// returns an error. The WebAssembly adapter instead returns NaN in that case.
pub type Output = Result<[f64; 3], &'static str>;

pub(crate) const AIR_R: f64 = 0.287; // kJ/(kg K)
pub(crate) const AIR_CP: f64 = 3.5 * AIR_R;

fn require(valid: bool, reason: &'static str) -> Result<(), &'static str> {
    if valid {
        Ok(())
    } else {
        Err(reason)
    }
}

fn bounded(x: f64, low: f64, high: f64) -> bool {
    (low..=high).contains(&x)
}

fn finite(values: [f64; 3]) -> Output {
    require(values.iter().all(|v| v.is_finite()), "non-finite result")?;
    Ok(values)
}

fn flag(value: f64) -> Result<bool, &'static str> {
    match value {
        0.0 => Ok(false),
        1.0 => Ok(true),
        _ => Err("expected a binary selector"),
    }
}

/// Dispatch the shared, zero-padded input rows from oracle/models.csv.
/// See docs/rust.md for the parameter order and model selectors.
pub fn evaluate(id: u32, p: [f64; 7]) -> Output {
    use cycles::Ignition::*;
    use flow::{Fuel::*, Routing::*};
    use gas::{Dimension::*, Equation::*};

    require(p.iter().all(|v| v.is_finite()), "non-finite input")?;
    let [a, b, c, d, e, f, g] = p;
    let dim = |x| match x {
        2.0 => Ok(Plane),
        3.0 => Ok(Space),
        _ => Err("expected two or three dimensions"),
    };
    let fuel = |x| flag(x).map(|h| if h { Hydrogen } else { Methane });
    match id {
        1 => {
            let model = match e {
                0.0 => Ideal,
                1.0 => VanDerWaals { a: f, b: g },
                2.0 => Virial { a: f, b: g },
                _ => return Err("unknown equation of state"),
            };
            gas::state(a, b, c, dim(d)?, model)
        }
        2 => gas::first_law(a, b, c, dim(d)?, e, f),
        3 => gas::carnot(a, b, c, d, e, flag(f)?, dim(g)?),
        4 => cycles::air_standard(if flag(a)? { Diesel } else { Petrol }, b, c),
        5 => cycles::four_stroke(if flag(a)? { Diesel } else { Petrol }, b, c, d, e),
        6 => cycles::stirling(a, b, c, d),
        7 => flow::brayton(a, b, c, fuel(d)?, e),
        8 => flow::burner(fuel(a)?, b),
        9 => flow::ramjet(a, b, c),
        10 => {
            let variant = match a {
                0.0 => FuelRich,
                1.0 => OxidiserRich,
                2.0 => FullFlow,
                _ => return Err("unknown preburner routing"),
            };
            flow::staged(variant, b, c)
        }
        11 => steam::rankine(a, b, c, d),
        12 => steam::refrigeration(a, b, c),
        13 => flow::vortex(a, b, c, d),
        14 => cycles::gamma(a, b, c, d),
        // Older seven-input callers padded the last two positions with zeros.
        15 if f == 0. && g == 0. => gas::contact(a, b, c, d, e),
        15 => gas::contact_in_dimension(a, b, c, d, e, dim(f)?),
        16 => statistics::einstein(a, b, c),
        17 => statistics::mixing(a, b),
        18 => statistics::canonical(a, b, c),
        19 => statistics::brownian(a, b, c, d),
        20 => statistics::ising(a, b, c, d),
        21 => statistics::occupations(a),
        22 => statistics::radiation(a, b),
        23 => statistics::isotherm(a, b, c),
        24 => statistics::lattice(a, b, c),
        25 => statistics::feedback(a, b),
        26 => statistics::bosons(a, b, c),
        27 => statistics::discs(a, b, c, d, e, dim(f)?),
        28 => small_engines::pancake(a, b, c, d, e),
        29 => small_engines::syringes(a, b, c, d, e),
        30..=32 => {
            let drive = match id {
                30 => driven_engine::Drive::Gamma,
                31 => driven_engine::Drive::Pancake,
                _ => driven_engine::Drive::Syringes,
            };
            let given = driven_engine::Settings {
                hot: a,
                cold: b,
                lead: c,
                recovery: d,
                load: e,
                push: f,
                film: g,
            };
            driven_engine::opening(drive, given)
        }
        33 => gas::by_hand(a, b, c, d, dim(e)?, f, g),
        34 => gas::sudden_load(a, b, c, dim(d)?, e, f),
        35 => gas::leaky_stroke(a, b, c, d, e, f, dim(g)?),
        36 => gas::contact_in_time(a, b, c, d, e, f, dim(g)?),
        37 => {
            let body = match a {
                0.0 => gas::Body::Monatomic,
                1.0 => gas::Body::Nitrogen,
                2.0 => gas::Body::Copper,
                _ => return Err("unknown body"),
            };
            gas::body(body, b, dim(c)?)
        }
        38 => gas::magnets(a, b),
        39 => gas::hits(a, b, c, d, e, f),
        40 => cycles::race(a, b, c, d, e),
        41 => flow::ramjet_flight(a, b, c, d),
        42 => flow::shaft(a, b, c, d, e, f),
        _ => Err("unknown model id"),
    }
}

// Keep raw JS numbers until the integer checks. Using i32 parameters here
// would silently truncate fractions or wrap oversized selectors in the host.
#[cfg(target_arch = "wasm32")]
fn selectors(id: f64, index: f64) -> Option<(u32, usize)> {
    if id == (id as u32) as f64 && matches!(index, 0.0 | 1.0 | 2.0) {
        Some((id as u32, index as usize))
    } else {
        None
    }
}

/// Stateless WebAssembly adapter. No memory allocation, pointers or imports.
/// Select a component 0, 1 or 2 of the same result returned by [evaluate].
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn thermo_eval(
    id: f64,
    index: f64,
    a: f64,
    b: f64,
    c: f64,
    d: f64,
    e: f64,
    f: f64,
    g: f64,
) -> f64 {
    let Some((id, index)) = selectors(id, index) else {
        return f64::NAN;
    };
    evaluate(id, [a, b, c, d, e, f, g]).map_or(f64::NAN, |values| values[index])
}

/// Extra wasm entry point for the fluid settings instead of enthalpies.
/// Use model 11 for water or 12 for R134a (zero superheat).
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn thermo_liquid(
    id: f64,
    index: f64,
    source: f64,
    condenser: f64,
    superheat: f64,
    efficiency: f64,
) -> f64 {
    let Some((id, index)) = selectors(id, index) else {
        return f64::NAN;
    };
    let result = match id {
        11 => steam::water(source, condenser, superheat, efficiency),
        12 if superheat == 0.0 => steam::r134a(source, condenser, efficiency),
        _ => return f64::NAN,
    };
    result.map_or(f64::NAN, |values| values[index])
}
