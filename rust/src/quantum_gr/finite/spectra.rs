//! Finite Gibbs correlations in a complete energy eigenbasis.
use super::{norm2, Complex};
use crate::quantum_gr::thermal_fields::rotation;
use std::collections::{BTreeMap, VecDeque};

// Subtract the ground energy before multiplying by β. A reduced energy
// may overflow to +∞, which correctly gives zero Boltzmann weight.
fn ensemble(
    levels: &[f64],
    beta: f64,
    matrices: &[&[Complex]],
) -> Result<(Vec<f64>, f64), &'static str> {
    let n = levels.len();
    let base = levels.iter().copied().fold(f64::INFINITY, f64::min);
    if n == 0 || levels.iter().any(|&e| !(e - base).is_finite()) {
        return Err("empty or unrepresentable energy spectrum");
    }
    if !beta.is_finite() || beta <= 0. {
        return Err("expected positive finite inverse temperature");
    }
    for matrix in matrices {
        if n.checked_mul(n) != Some(matrix.len()) || matrix.iter().flatten().any(|x| !x.is_finite())
        {
            return Err("invalid operator shape or entry");
        }
    }
    let costs: Vec<_> = levels.iter().map(|e| beta * (e - base)).collect();
    let z = costs.iter().map(|x| (-x).exp()).sum::<f64>();
    Ok((costs, z))
}

// Share attenuation and scaling between the two amplitudes. Two steps keep
// even a large amplitude times an exponentially small factor in range.
fn scale(x: f64, divisor: f64) -> impl Fn(Complex) -> Complex {
    let q = (-0.25 * x).exp();
    move |a| a.map(|v| v * q * q / divisor)
}

fn product([a, b]: Complex, [c, d]: Complex) -> Complex {
    [a * c - b * d, a * d + b * c]
}

// FastTwoSum, larger operand first. The rounded sum plus this remainder
// gives the exact sum of the two inputs when the result is in range.
fn remainder(x: f64, y: f64, sum: f64) -> f64 {
    if x.abs() >= y.abs() {
        (x - sum) + y
    } else {
        (y - sum) + x
    }
}

// At long times even the rounding error of Eⱼ − Eᵢ can span many radians.
fn phase(ei: f64, ej: f64, omega: f64, time: f64) -> Complex {
    let tail = remainder(ej, -ei, omega);
    let (c, s) = rotation(omega, time);
    if tail == 0. {
        return [c, s];
    }
    let (u, v) = rotation(tail, time);
    product([c, s], [u, v])
}

/// Gibbs correlation ⟨A B(t+iτ)⟩ for arbitrary row-major complex matrices
/// in the energy eigenbasis. Use unscaled energies, β > 0 and 0 ≤ τ ≤ β.
/// With ℏ = 1, B(z) = exp(iHz) B exp(−iHz). The upper edge gives ⟨B(t) A⟩.
/// For long times this retains more phase information than reconstruction
/// from the rounded frequencies returned by [spectral_lines].
pub fn correlation(
    levels: &[f64],
    beta: f64,
    a: &[Complex],
    b: &[Complex],
    time: f64,
    tau: f64,
) -> Result<Complex, &'static str> {
    let (costs, z) = ensemble(levels, beta, &[a, b])?;
    if !time.is_finite() || !(0.0..=beta).contains(&tau) {
        return Err("time outside the closed thermal strip");
    }
    let n = levels.len();
    // Scale by an exact power of two during summation. Dividing each
    // term by √Z can leave an order-ε trace for traceless observables
    // even when their leading thermal signal is much smaller than ε.
    let divisor = 2f64.powi((0.5 * z.log2()).ceil() as i32);
    let weighted = |i: usize, j: usize, x| {
        let f = scale(x, divisor);
        let (u, v) = (a[i * n + j], b[j * n + i]);
        // Multiplying first protects a tiny amplitude paired with a
        // large one. Share the attenuation if the raw product overflows.
        let uv = product(u, v);
        if uv.iter().all(|x| x.is_finite()) {
            f(f(uv))
        } else {
            product(f(u), f(v))
        }
    };
    // At high temperature a trace can vanish to leading order. Keep
    // exp(−x) − 1 separate for each matrix element, including the diagonal.
    let term = |i, j, x: f64| {
        if x > 0. && x < 0.5 {
            let base = weighted(i, j, 0.);
            if base.iter().all(|v| v.is_finite()) {
                return (base, (-x).exp_m1());
            }
        }
        (weighted(i, j, x), 0.)
    };
    // Opposite signs in the trace can expose a much smaller contribution.
    let mut total = [0.; 2];
    let mut residual = [0.; 2];
    let mut accumulate = |v: Complex, correction: f64| {
        for k in 0..2 {
            // Apply the attenuation before adding to a large partial
            // trace, while retaining the low part of the corrected term.
            let shift = v[k] * correction;
            let term = v[k] + shift;
            let sum = total[k] + term;
            residual[k] += remainder(v[k], shift, term) + remainder(total[k], term, sum);
            total[k] = sum;
        }
    };
    let offset = (-2_f64).mul_add(tau, beta);
    for i in 0..n {
        let (diagonal, shift) = term(i, i, costs[i]);
        accumulate(diagonal, shift);
        for j in 0..i {
            // Pair the two directions. The less attenuated one starts
            // at the lower energy on the lower half of the strip.
            let (i, j) = if (levels[i] > levels[j]) != (offset < 0.) {
                (j, i)
            } else {
                (i, j)
            };
            let omega = levels[j] - levels[i];
            let x = costs[i].min(costs[j]) + tau.min(beta - tau) * omega.abs();
            let delta = (offset * omega).abs();
            // Keep exp(−δ) − 1 separately when almost equal terms cancel.
            let (y, correction) = if delta < 0.5 {
                (x, (-delta).exp_m1())
            } else {
                (x + delta, 0.)
            };
            let (forward, fx) = term(i, j, x);
            let (reverse, fy) = term(j, i, y);
            if forward == [0.; 2] && reverse == [0.; 2] {
                continue;
            }
            let [c, s] = phase(levels[i], levels[j], omega, time);
            accumulate(product(forward, [c, s]), fx);
            let reverse = product(reverse, [c, -s]);
            accumulate(reverse, fy);
            if correction != 0. {
                accumulate(reverse.map(|v| v * correction), fy);
            }
        }
    }
    let normalisation = divisor * divisor / z;
    let total: Complex = std::array::from_fn(|k| (total[k] + residual[k]) * normalisation);
    if !total.iter().all(|v| v.is_finite()) {
        return Err("unrepresentable correlation");
    }
    Ok(total)
}

/// One coefficient of exp(iωt) in ⟨A A(t)⟩, without a Fourier factor 2π.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct SpectralLine {
    pub omega: f64,
    /// S(ω) = ∑ pᵢ |Aⱼᵢ|² over Eⱼ − Eᵢ = ω.
    pub weight: f64,
    /// Half the sum of S(ω) and S(−ω).
    pub noise: f64,
    /// Half their difference, positive for absorption.
    pub loss: f64,
}

/// All distinct signed gaps in ascending order, including zero and lines
/// of zero weight. Group exactly equal binary64 gaps. The row-major
/// observable must be exactly Hermitian in the energy eigenbasis.
/// Use unscaled energies, β > 0 and ℏ = 1.
/// Detailed balance gives S(−ω) = exp(−βω) S(ω), hence
/// loss = tanh(βω/2) × noise. The zero line has noise S(0) and no loss.
pub fn spectral_lines(
    levels: &[f64],
    beta: f64,
    observable: &[Complex],
) -> Result<Vec<SpectralLine>, &'static str> {
    let (costs, z) = ensemble(levels, beta, &[observable])?;
    let root_z = z.sqrt();
    let n = levels.len();
    // Non-negative binary64 bit patterns sort in frequency order.
    let mut pairs = BTreeMap::<u64, [f64; 2]>::new();
    for i in 0..n {
        let f = scale(costs[i], root_z);
        for j in 0..n {
            let [a, b] = observable[j * n + i];
            if observable[i * n + j] != [a, -b] {
                return Err("expected a Hermitian observable");
            }
            let omega = levels[j] - levels[i];
            let pair = pairs.entry(omega.abs().to_bits()).or_default();
            pair[usize::from(omega < 0.)] += norm2(f([a, b]));
        }
    }
    let mut lines = VecDeque::new();
    for (bits, [forward, reverse]) in pairs {
        if !forward.is_finite() || !reverse.is_finite() {
            return Err("unrepresentable spectral weight");
        }
        let omega = f64::from_bits(bits);
        let noise = if omega == 0. {
            forward
        } else {
            forward.midpoint(reverse)
        };
        // Detailed balance gives the half-difference even when both
        // weights round to the same value. No division at the elastic line.
        let loss = -forward * (-beta * omega).exp_m1() * 0.5;
        lines.push_back(SpectralLine {
            omega,
            weight: forward,
            noise,
            loss,
        });
        if omega > 0. {
            lines.push_front(SpectralLine {
                omega: -omega,
                weight: reverse,
                noise,
                loss: -loss,
            });
        }
    }
    Ok(lines.into())
}
