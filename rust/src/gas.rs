//! Fixed monatomic gas charge. Use litres and kPa in space, m² and N/m in
//! the plane. Pressure times size is in joules in either convention.
use crate::{bounded, finite, require, Output};

/// Molar gas constant in J/(mol K), using the defining SI constants.
pub const R: f64 = 6.022_140_76e23 * 1.380_649e-23;

#[derive(Clone, Copy)]
pub enum Dimension {
    Plane,
    Space,
}

impl Dimension {
    fn half_d(self) -> f64 {
        match self {
            Self::Plane => 1.0,
            Self::Space => 1.5,
        }
    }
}

/// For size X measured in L or m², a has units J X/mol², b has units X/mol.
/// The virial model truncates the excluded-volume series after (b n/X)².
#[derive(Clone, Copy)]
pub enum Equation {
    Ideal,
    VanDerWaals { a: f64, b: f64 },
    Virial { a: f64, b: f64 },
}

fn positive(xs: &[f64]) -> Result<(), &'static str> {
    require(
        xs.iter().all(|&x| x.is_finite() && x > 0.0),
        "expected positive, finite gas inputs",
    )
}

/// Return pressure, internal energy (J) and compressibility factor P X/(nRT).
/// The one-phase models apply no phase coexistence or stability correction.
pub fn state(n: f64, t: f64, size: f64, dim: Dimension, model: Equation) -> Output {
    positive(&[n, t, size])?;
    let rho = n / size;
    let thermal = n * R * t;
    let (a, b) = match model {
        Equation::Ideal => (0.0, 0.0),
        Equation::VanDerWaals { a, b } | Equation::Virial { a, b } => (a, b),
    };
    let packing = b * rho;
    require(
        a.is_finite() && a >= 0.0 && b >= 0.0 && packing < 1.0,
        "invalid interactions or excluded size",
    )?;
    let repulsion = match model {
        Equation::Ideal => 1.0,
        Equation::VanDerWaals { .. } => 1.0 / (1.0 - packing),
        Equation::Virial { .. } => 1.0 + packing + packing * packing,
    };
    let attraction = a * rho * rho;
    let pressure = thermal / size * repulsion - attraction;
    require(pressure > 0.0, "expected positive pressure")?;
    finite([
        pressure,
        dim.half_d() * thermal - attraction * size,
        pressure * size / thermal,
    ])
}

/// Ideal gas between the same endpoints. Return heat (J) for constant size
/// first, heat for constant pressure first, and the shared energy change (J).
pub fn first_law(
    n: f64,
    t: f64,
    size: f64,
    dim: Dimension,
    p_factor: f64,
    v_factor: f64,
) -> Output {
    positive(&[n, t, size, p_factor, v_factor])?;
    let pv = n * R * t;
    let du = dim.half_d() * pv * (p_factor * v_factor - 1.0);
    let w = pv * (v_factor - 1.0);
    finite([du + w * p_factor, du + w, du])
}

/// One mole of a van der Waals gas by hand: an insulated piston goes from `size` to
/// `last`, then heat takes the locked gas to `end` (K). Return the heat into the gas,
/// the work that it does and its change in internal energy (J).
pub fn by_hand(
    start: f64,
    size: f64,
    last: f64,
    end: f64,
    dim: Dimension,
    a: f64,
    b: f64,
) -> Output {
    positive(&[start, size, last, end])?;
    require(
        a.is_finite() && a >= 0.0 && b >= 0.0 && b < size.min(last),
        "invalid interactions or excluded size",
    )?;
    let cv = dim.half_d() * R;
    let middle = start * ((size - b) / (last - b)).powf(1.0 / dim.half_d());
    let apart = a * (last - size) / (size * last);
    finite([
        cv * (end - middle),
        cv * (start - middle) - apart,
        cv * (end - start) + apart,
    ])
}

/// One mole of an insulated van der Waals gas whose load changes all at once, so that it
/// ends at the size `last`. Return its last temperature (K), the new load and the work that
/// it does against it (J).
pub fn sudden_load(
    start: f64,
    size: f64,
    last: f64,
    dim: Dimension,
    a: f64,
    b: f64,
) -> Output {
    positive(&[start, size, last])?;
    require(
        a.is_finite() && a >= 0.0 && b >= 0.0 && b < size.min(last),
        "invalid interactions or excluded size",
    )?;
    let cv = dim.half_d() * R;
    let by = last - size;
    let slope = R / (last - b);
    let held = cv + slope * by;
    require(held > 0.0, "no load presses the gas this far at once")?;
    let end = (cv * start - a * by / (size * last) + a / (last * last) * by) / held;
    let load = slope * end - a / (last * last);
    require(end > 0.0 && load > 0.0, "expected a positive temperature and load")?;
    finite([end, load, load * by])
}

/// One mole of an ideal gas whose piston goes to the size `last` in `seconds`, by the same
/// factor each second, while its walls conduct (W/K) to a room (K). Return its last
/// temperature (K), the heat into the gas and the work that it does (J).
pub fn leaky_stroke(
    start: f64,
    size: f64,
    last: f64,
    seconds: f64,
    conductance: f64,
    room: f64,
    dim: Dimension,
) -> Output {
    positive(&[start, size, last, room])?;
    let cv = dim.half_d() * R;
    let pull = seconds * conductance / cv;
    require(
        seconds >= 0.0 && conductance >= 0.0 && pull.is_finite(),
        "time and conductance must be zero or more",
    )?;
    let x = (last / size).ln() / dim.half_d() + pull;
    let (first, second) = shrink(x);
    let end = start * (-x).exp() + pull * room * first;
    let heat = cv * pull * (room - start * first - pull * room * second);
    finite([end, heat, heat - cv * (end - start)])
}

/// (1 − e^(−x))/x and (1 − that)/x, without loss near x = 0.
fn shrink(x: f64) -> (f64, f64) {
    if x.abs() > 0.3 {
        let first = -(-x).exp_m1() / x;
        return (first, (1.0 - first) / x);
    }
    let mut term = 0.5;
    let mut sum = term;
    for k in 3..20 {
        term *= -x / f64::from(k);
        sum += term;
    }
    (1.0 - x * sum, sum)
}

/// Reversible ideal gas. Return signed hot heat, cold heat and work (J).
/// Size and dimension set the corner states, but cancel from these totals.
pub fn carnot(
    n: f64,
    hot: f64,
    cold: f64,
    ratio: f64,
    size: f64,
    reverse: bool,
    _dim: Dimension,
) -> Output {
    positive(&[n, hot, cold, ratio, size])?;
    require(
        hot > cold && ratio > 1.0,
        "expected positive Carnot temperature gap and expansion",
    )?;
    let ds = n * R * ratio.ln() * if reverse { -1.0 } else { 1.0 };
    finite([hot * ds, -cold * ds, (hot - cold) * ds])
}

/// Three-dimensional [contact_in_dimension] for the original five-input API.
pub fn contact(ta: f64, tb: f64, na: f64, nb: f64, fraction: f64) -> Output {
    contact_in_dimension(ta, tb, na, nb, fraction, Dimension::Space)
}

/// Rigid, closed monatomic gases exchanging only heat. Inputs are the two
/// initial temperatures (K), amounts (mol), fraction of equilibration heat
/// passed and shared dimension. Return temperatures (K) and entropy gain (J/K).
pub fn contact_in_dimension(
    ta: f64,
    tb: f64,
    na: f64,
    nb: f64,
    fraction: f64,
    dim: Dimension,
) -> Output {
    require(
        bounded(ta, 150., 900.)
            && bounded(tb, 150., 900.)
            && bounded(na, 0.5, 4.)
            && bounded(nb, 0.5, 4.)
            && bounded(fraction, 0., 1.),
        "outside thermal contact limits",
    )?;
    if fraction == 0. || ta == tb {
        return Ok([ta, tb, 0.]);
    }
    let ca = dim.half_d() * R * na;
    let cb = dim.half_d() * R * nb;
    let q = fraction * (ta - tb) * ca * cb / (ca + cb);
    let (a, b) = if fraction == 1. {
        let eq = (na * ta + nb * tb) / (na + nb);
        (eq, eq)
    } else {
        (ta - q / ca, tb + q / cb)
    };

    // In C ln(1 + ΔT/T), combine the two linear terms analytically.
    // Otherwise almost equal temperatures can cancel the entropy gain.
    fn remainder(x: f64) -> f64 {
        if x.abs() < 1e-3 {
            // ln(1+x) = 2 atanh(z). The first omitted term is 2 z⁷/7.
            let z = x / (2. + x);
            -x * z + 2. * z.powi(3) * (1. / 3. + z * z / 5.)
        } else {
            x.ln_1p() - x
        }
    }
    let ds =
        q * (ta - tb) / (ta * tb) + ca * remainder(-q / (ca * ta)) + cb * remainder(q / (cb * tb));
    finite([a, b, ds])
}
