//! Fixed monatomic gas charge. Use litres and kPa in space, m² and N/m in
//! the plane. Pressure times size is in joules in either convention.
use crate::{finite, require, Output};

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
