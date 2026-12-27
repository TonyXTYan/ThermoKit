//! Retain the small difference between a given binary64 input and a
//! computed equilibrium or rest momentum. A subsequent large rate, gap
//! or inverse temperature can amplify the error of a rounded subtraction.
//! Only the ill-conditioned lanes need the extra word of precision.
use super::lanes::Real;
use std::f64::consts::{LN_2, TAU};

#[derive(Clone, Copy)]
struct Wide(f64, f64);

const ONE: Wide = Wide(1., 0.);
// The first two binary64 residuals after the standard library constants.
// Subtract their leading words before adding the residuals so that range
// reduction does not magnify the error by the exponent.
const LOG_TWO_TAIL: Wide = Wide(2.319_046_813_846_299_6e-17, 5.707_708_438_416_212e-34);
const TWO_PI_TAIL: Wide = Wide(2.449_293_598_294_706_4e-16, -5.989_539_619_436_679e-33);

impl Wide {
    // Knuth's TwoSum, including cancellation in the leading words.
    fn sum(a: f64, b: f64) -> Self {
        let s = a + b;
        let t = s - a;
        Self(s, (a - (s - t)) + (b - t))
    }
    fn add(self, b: Self) -> Self {
        let s = Self::sum(self.0, b.0);
        Self::sum(s.0, s.1 + (self.1 + b.1))
    }
    fn sub(self, b: Self) -> Self {
        self.add(Self(-b.0, -b.1))
    }
    fn mul(self, b: Self) -> Self {
        let p = self.0 * b.0;
        Self::sum(p, self.0.mul_add(b.0, -p) + (self.0 * b.1 + self.1 * b.0))
    }
    fn scale(self, b: f64) -> Self {
        self.mul(Self(b, 0.))
    }
    fn div(self, b: f64) -> Self {
        let q = self.0 / b;
        Self::sum(q, ((-q).mul_add(b, self.0) + self.1) / b)
    }

    // exp(x) = 2^k exp(r), |r| ≤ log(2)/2. The remainder after the
    // 23rd term is below 3e-35 before the exact binary rescaling.
    fn exp(leading: f64, correction: Self, extra_bits: i32) -> Self {
        let k = (leading / LN_2).round();
        let shift = Wide(-LN_2, 0.).scale(k);
        let r = Self::sum(leading, shift.0)
            .add(Self(shift.1, 0.))
            .add(correction)
            .sub(LOG_TWO_TAIL.scale(k));
        let mut u = ONE;
        for j in (1..=23).rev() {
            u = ONE.add(r.mul(u).div(j as f64));
        }
        // powi(-1024) can compute the reciprocal of an overflowing
        // positive power. Scale down in two normal steps instead.
        let k = k as i32 + extra_bits;
        if k < -1022 {
            u.scale(2f64.powi(-512)).scale(2f64.powi(k + 512))
        } else {
            u.scale(2f64.powi(k))
        }
    }

    fn sinh(x: f64) -> Self {
        if x.abs() > 0.35 {
            let zero = Self(0., 0.);
            return Self::exp(x, zero, 0).sub(Self::exp(-x, zero, 0)).scale(0.5);
        }
        let square = Self(x, 0.).scale(x);
        let mut u = ONE;
        for j in (2..=22).rev().step_by(2) {
            u = ONE.add(square.mul(u).div((j * (j + 1)) as f64));
        }
        u.scale(x)
    }
}

// Compute (1-p) exp(-x) - p before rounding either population. The
// Boltzmann exponent is βΔ, or 2πΔ/a for the accelerated detector.
// Return (S (q−p), S). When both populations are tiny, shift the binary
// exponent before subtraction. This preserves the sign and size even
// when q−p would underflow before multiplication by the transition rate.
pub(super) fn imbalance<L: Real>(q: L, p: L, scale: L, gap: L, detector: bool) -> (L, L) {
    // At most ~1e11 after rescaling. Enough headroom for a transition
    // rate to bring even exp(−1300) back into the normal range.
    const EXTRA: i32 = 1000;
    let factor = (L::from(1e-290) - p.max(q)).if_positive(L::from(2f64.powi(EXTRA)), L::from(1.));
    let kind = L::from(if detector { 1. } else { 0. });
    let diff = L::map_lanes(
        [q, p, scale, gap, kind, factor],
        |[q, p, scale, gap, kind, factor]| {
            if factor == 1. && (q - p).abs() >= 0.02 * p.max(q) || (kind > 0. && scale == 0.) {
                return (q - p) * factor;
            }
            let (leading, correction) = if kind > 0. {
                // Resolve the division residual before subtracting k log 2.
                // An exact common power of two keeps 2πΔ representable
                // even for the largest finite gaps.
                let (gap, scale) = if gap > f64::MAX / 8. {
                    (gap / 8., scale / 8.)
                } else {
                    (gap, scale)
                };
                let hi = -TAU * gap / scale;
                let a = Wide(-gap, 0.).scale(TAU);
                let b = Wide(hi, 0.).scale(scale);
                let low = Wide::sum(a.0, -b.0)
                    .add(Wide::sum(a.1, -b.1))
                    .sub(TWO_PI_TAIL.scale(gap));
                (hi, low.div(scale))
            } else {
                let x = Wide(-gap, 0.).scale(scale);
                (x.0, Wide(x.1, 0.))
            };
            if p == 0.5 {
                return 0.5 * (0.5 * leading).tanh();
            }
            if leading < -1500. {
                return -p * factor;
            }
            let bits = if factor > 1. { EXTRA } else { 0 };
            let w = Wide::exp(leading, correction, bits);
            ONE.sub(Wide(p, 0.)).mul(w).sub(Wide(p * factor, 0.)).0 / (1. + w.0 / factor)
        },
    );
    (diff, factor)
}

pub(super) fn spatial<L: Real>(approx: L, ep: L, px: L, m: L, pt: L, z: L) -> L {
    L::map_lanes([approx, ep, px, m, pt, z], |[approx, ep, px, m, pt, z]| {
        if approx.abs() >= 0.01 * ep
            || z == 0.
            || px == 0.
            || px.signum() != z.signum()
            || z.abs() > 700.
        {
            return approx;
        }
        // Multiply px cosh z − E sinh z by its conjugate. Near rest
        // the numerator px² − (m² + p⊥²) sinh² z needs both words.
        // Divide all momenta by a common power of two before squaring.
        let scale =
            f64::from_bits(px.abs().to_bits() & 0x7ff0_0000_0000_0000).max(f64::MIN_POSITIVE);
        let x = px / scale;
        let h = Wide::sinh(z);
        let a = h.scale(m).div(scale);
        let b = h.scale(pt).div(scale);
        let diff = Wide(x, 0.).scale(x).sub(a.mul(a)).sub(b.mul(b));
        let e = px.hypot(m.hypot(pt));
        let sum = x * z.cosh() + (e * h.0) / scale;
        if diff.0.is_finite() && sum.is_finite() && sum != 0. {
            scale * (diff.0 / sum)
        } else {
            approx
        }
    })
}
