//! Headless quantum and relativistic thermodynamics. See docs/quantum-gr-models.md
//! and docs/thermal-fields-models.md for units, row order and model limits.
//! The interface is separate from the gallery's scalar selectors.
pub mod finite;
mod kernels;
mod lanes;
mod residual;
pub mod stellar;
mod thermal_fields;
#[cfg(target_arch = "wasm32")]
mod wasm;

/// A row stores up to eight binary64 values. Unused fields must be zero.
pub type Row = [f64; 8];

/// The numeric order is part of the version 1 batch protocol.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Model {
    Gibbs = 1,
    Dephasing,
    Reduction,
    Damping,
    Work,
    Otto,
    Erasure,
    Juttner,
    Tolman,
    Klein,
    Transfer,
    Expansion,
    Virial,
    Interior,
    Kms,
    DetailedBalance,
    MasterEquation,
    Response,
    Distribution,
    StressEnergy,
    Collision,
    QuantumGas,
    Propagator,
    Matsubara,
    PhotonGas,
    Vacuum,
    Detector,
    Rindler,
    Hawking,
    AreaLaw,
    Evaporation,
}

impl Model {
    pub const ALL: [Self; 31] = [
        Self::Gibbs,
        Self::Dephasing,
        Self::Reduction,
        Self::Damping,
        Self::Work,
        Self::Otto,
        Self::Erasure,
        Self::Juttner,
        Self::Tolman,
        Self::Klein,
        Self::Transfer,
        Self::Expansion,
        Self::Virial,
        Self::Interior,
        Self::Kms,
        Self::DetailedBalance,
        Self::MasterEquation,
        Self::Response,
        Self::Distribution,
        Self::StressEnergy,
        Self::Collision,
        Self::QuantumGas,
        Self::Propagator,
        Self::Matsubara,
        Self::PhotonGas,
        Self::Vacuum,
        Self::Detector,
        Self::Rindler,
        Self::Hawking,
        Self::AreaLaw,
        Self::Evaporation,
    ];

    pub fn from_code(code: usize) -> Option<Self> {
        Self::ALL.get(code.checked_sub(1)?).copied()
    }

    /// Number of occupied input and output slots.
    pub const fn shape(self) -> (usize, usize) {
        use Model::*;
        match self {
            Gibbs => (4, 8),
            Dephasing => (7, 6),
            Reduction => (8, 8),
            Damping => (5, 6),
            Work => (3, 8),
            Otto => (6, 6),
            Erasure => (3, 4),
            Juttner => (1, 5),
            Tolman => (8, 8),
            Klein => (5, 5),
            Transfer => (3, 6),
            Expansion => (3, 8),
            Virial => (4, 8),
            Interior => (2, 6),
            Kms => (4, 6),
            DetailedBalance => (4, 8),
            MasterEquation => (7, 7),
            Response => (4, 6),
            Distribution => (7, 8),
            StressEnergy => (4, 8),
            Collision => (8, 8),
            QuantumGas => (5, 8),
            Propagator => (4, 6),
            Matsubara => (4, 5),
            PhotonGas => (2, 8),
            Vacuum => (2, 6),
            Detector => (5, 7),
            Rindler => (4, 8),
            Hawking => (3, 8),
            AreaLaw => (2, 7),
            Evaporation => (4, 8),
        }
    }

    pub fn validate(self, input: &Row) -> Result<(), &'static str> {
        use Model::*;
        let unit = |x: f64| (0.0..=1.0).contains(&x);
        let density = |p: f64, x: f64, y: f64| {
            // Compare lengths to preserve the boundary near the poles.
            unit(p) && x.hypot(y) <= (p * (1.0 - p)).sqrt() * (1.0 + 4.0 * f64::EPSILON)
        };
        let n = self.shape().0;
        if input[n..].iter().any(|&x| x != 0.) || !input.iter().all(|x| x.is_finite()) {
            return Err("expected finite inputs and zero padding");
        }
        let [a, b, c, d, e, f, g, h] = *input;
        let positive = || input[..n].iter().all(|&x| x > 0.);
        let valid = match self {
            Gibbs => true,
            Dephasing => {
                density(a, b, c)
                    && (d != 0. || e != 0. || f != 0.)
                    && input[6] > 0.
                    && input[6] < 1.
            }
            Reduction => input.iter().any(|&x| x != 0.),
            Damping => density(a, b, c) && unit(d) && unit(e),
            Work => a >= 0. && b >= 0. && unit(c),
            Otto => a >= b && b > 0. && c >= d && d > 0. && unit(e) && unit(f) && e + f > 0.,
            Erasure => unit(a) && (0.0..=0.5).contains(&b) && c > 0.,
            Juttner => (0.001..=10000.).contains(&a),
            Tolman => a >= 0. && b > 2. * a && c > 2. * a && d > 0. && e >= 0. && f >= 0.,
            Klein => a >= 0. && b > 2. * a && c > 0. && e >= 0.,
            Transfer | Expansion | Virial => positive(),
            Interior => a > 0. && a < 8. / 9. && unit(b),
            Kms => a > 0. && b >= 0. && (0.0..=a).contains(&d),
            DetailedBalance => a > 0. && b >= 0. && c > 0. && d > 0. && d < 1.,
            MasterEquation => a > 0. && b >= 0. && c > 0. && d >= 0. && density(e, f, g),
            Response => a > 0. && b > 0. && c > 0.,
            Distribution => a >= 0. && c >= 0. && (a > 0. || b != 0. || c > 0.) && f > 0. && g <= a,
            StressEnergy => a >= 0. && b > 0. && (0.0..=b).contains(&c),
            Collision => input[..5].iter().all(|&x| x > 0.) && f >= 0. && g >= 0. && h > 0.,
            QuantumGas => {
                a >= 0.
                    && b >= 0.
                    && (a > 0. || b > 0.)
                    && c > 0.
                    && (e == -1. || (e == 1. && d <= a && (d < a || b > 0.)))
            }
            Propagator => a > 0. && b > 0. && (0.0..=a).contains(&d),
            Matsubara => a > 0. && b > 0. && d.fract() == 0. && d.abs() < 4503599627370496.,
            PhotonGas => a > 0. && b >= 0.,
            Vacuum => a >= 0. && b != 0.,
            Detector => a >= 0. && b >= 0. && (a > 0. || b > 0.) && c > 0. && d >= 0. && unit(e),
            Rindler => a > 0. && b > 0. && d >= 0.,
            Hawking => a > 0. && b > 2. * a && c > 0.,
            AreaLaw => a > 0. && b > -a,
            Evaporation => a > b && b > 0. && c > 0. && unit(d),
        };
        if valid {
            Ok(())
        } else {
            Err("outside the physical domain")
        }
    }

    /// Evaluate a single state with the scalar kernel.
    pub fn evaluate(self, input: &Row) -> Result<Row, &'static str> {
        self.validate(input)?;
        let output = kernels::run(self, *input);
        check_output(&output)?;
        Ok(output)
    }

    /// Evaluate a homogeneous batch. Each SIMD pair spans independent states.
    /// Returns the number of rows processed in pairs, excluding a scalar tail.
    /// On error, discard the destination as a whole.
    pub fn batch(
        self,
        input: &[Row],
        output: &mut [Row],
        simd: bool,
    ) -> Result<usize, &'static str> {
        if input.len() != output.len() {
            return Err("row count mismatch");
        }
        if simd && !lanes::AVAILABLE {
            return Err("SIMD unavailable on this target");
        }
        for row in input {
            self.validate(row)?;
        }
        let packed = if simd {
            lanes::pairs(self, input, output)
        } else {
            0
        };
        for (src, dst) in input[packed..].iter().zip(&mut output[packed..]) {
            *dst = kernels::run(self, *src);
        }
        for row in output {
            check_output(row)?;
        }
        Ok(packed)
    }
}

pub const SIMD_AVAILABLE: bool = lanes::AVAILABLE;

fn check_output(row: &Row) -> Result<(), &'static str> {
    if row.iter().all(|x| x.is_finite()) {
        Ok(())
    } else {
        Err("result outside numeric range")
    }
}
