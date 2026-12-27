//! Headless quantum and relativistic thermodynamics. See docs/quantum-gr-models.md
//! for units, sign conventions, the named fields of each row and model limits.
//! The interface is separate from the gallery's scalar selectors.
pub mod finite;
mod kernels;
mod lanes;
pub mod stellar;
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
}

impl Model {
    pub const ALL: [Self; 14] = [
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
        let [a, b, c, d, e, f, _, _] = *input;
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
