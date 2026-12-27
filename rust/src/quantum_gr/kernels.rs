//! Scalar and SIMD rows evaluate the same equations. Only the elementary
//! functions and branch-sensitive limits are evaluated lane by lane.
use super::{lanes::Real, Model};

const H_OVER_K: f64 = 6.62607015e-34 / 1.380649e-23;
const C: f64 = 299792458.;
const RJ: f64 = 2. * 1.380649e-23 / (C * C);

fn binary<L: Real>(p: L) -> L {
    p.map(|x| {
        if x <= 0. || x >= 1. {
            0.
        } else {
            -x * x.ln() - (1. - x) * (-x).ln_1p()
        }
    })
}

// Compute H(p)−H(q) from the integral of log((1−p)/p) about the
// midpoint. Use the series only for close probabilities. This preserves
// heat bounds near zero even when a large θ magnifies a rounding error.
fn loss<L: Real>(p: L, q: L, direct: L) -> L {
    let two = L::from(2.);
    let delta = p - q;
    let sum = p + q;
    let use_series = sum - L::from(4.) * delta.abs();
    let s = sum.max(L::from(f64::MIN_POSITIVE));
    let u = (delta / s).sq();
    let v = (delta / (two - s)).sq();
    let half = L::from(0.5);
    let mut correction = (((half - p) + (half - q)) / s * two).log1p();
    let (mut x, mut y) = (u, v);
    for k in 1..=12 {
        correction = correction + (x - y) / L::from((2 * k * (2 * k + 1)) as f64);
        x = x * u;
        y = y * v;
    }
    use_series.if_positive(delta * correction, direct)
}

fn excited<L: Real>(x: L) -> L {
    // x ≥ 0. Avoid overflow when the excited level is effectively empty.
    let w = (-x).exp();
    w / (L::from(1.) + w)
}

fn occupation<L: Real>(x: L) -> L {
    // 1/expm1(x) at small x, without an overflowing exponential at large x.
    (-x).exp() / (-(-x).map(f64::exp_m1))
}

fn clock<L: Real>(m: L, r: L) -> L {
    ((r - (m + m)) / r).sqrt()
}

// Residual of N² = (r−2M)/r. Keep the low parts of the lapse and its
// product with the local heat until the two big ledger entries cancel.
fn clock_error<L: Real>(m: L, r: L, n: L) -> L {
    let u = m + m;
    let gap = r - u;
    let ratio = gap / r;
    let rem = (-ratio).mul_add(r, gap) + ((r - gap) - u);
    ((-n).mul_add(n, ratio) + rem / r) / (n + n)
}

// Entropy of a density with Bloch vector of length r. Round-off in the
// eigenvalues of a pure state can put the smaller one just below zero.
fn entropy<L: Real>(r2: L) -> L {
    binary((L::from(1.) - r2.sqrt()) * L::from(0.5))
}

// Close to a positive rank-one matrix, even min(a,b)−shift suffers
// cancellation. Compute det(H) / λ_high instead, dividing by the larger
// diagonal first so a*b need not fit. Keep the low part of each square.
fn low_energy<L: Real>(a: L, b: L, c: L, d: L, shift: L) -> L {
    let small = -(-a).max(-b);
    let simple = small - shift;
    let near = L::from(0.25) * small - simple.abs();
    let large = a.max(b).max(L::from(f64::MIN_POSITIVE));
    let term = |x: L| {
        let q = x / large;
        let high = x * q;
        let low = x.mul_add(q, -high) + (-q).mul_add(large, x) * q;
        (high, low)
    };
    let (u, du) = term(c);
    let (v, dv) = term(d);
    let sum = u + v;
    let residual = (u.max(v) - sum) - (-u).max(-v);
    let compensated = ((small - sum) - (residual + du + dv)) / (L::from(1.) + shift / large);
    near.if_positive(compensated, simple)
}

// Four real products in one component of the complex determinant.
// Compensate multiplication and addition before squaring. Otherwise
// nearly parallel rows can give a falsely separable state.
fn component<L: Real>(xs: [L; 4], ys: [L; 4]) -> L {
    let mut sum = L::from(0.);
    let mut error = L::from(0.);
    for (x, y) in xs.into_iter().zip(ys) {
        let product = x * y;
        let next = sum + product;
        let added = next - sum;
        error = error + x.mul_add(y, -product) + ((sum - (next - added)) + (product - added));
        sum = next;
    }
    sum + error
}

pub(super) fn run<L: Real>(model: Model, row: [L; 8]) -> [L; 8] {
    use Model::*;
    let z = L::from(0.);
    let o = L::from(1.);
    let two = L::from(2.);
    let half = L::from(0.5);
    let [a, b, c, d, e, f, g, h] = row;
    match model {
        Gibbs => {
            // βH = m I + v·σ. Its lower eigenvalue shifts both Boltzmann factors.
            let t = half * a - half * b;
            let scale = t
                .abs()
                .max(c.abs())
                .max(d.abs())
                .max(L::from(f64::MIN_POSITIVE));
            let r = scale * ((t / scale).sq() + (c / scale).sq() + (d / scale).sq()).sqrt();
            let rr = r.max(L::from(f64::MIN_POSITIVE));
            let k = o + t.abs() / rr;
            // Rationalise r−|t|. Directly subtracting the half-gap
            // from the mean loses small diagonal energies.
            let shift = c * ((c / rr) / k) + d * ((d / rr) / k);
            let lower = low_energy(a, b, c, d, shift);
            let pol = r.map(f64::tanh);
            let s = half * (pol / rr);
            let w = (-r - r).exp();
            let upper = w / (o + w);
            let delta = two * (upper * r);
            let small = upper + half * pol * ((c / rr).sq() + (d / rr).sq()) / k;
            [
                small + pol * (-t).max(z) / rr,
                -c * s,
                -d * s,
                small + pol * t.max(z) / rr,
                w.log1p() - lower,
                o - two * upper * (o - upper),
                w.log1p() + delta,
                lower + delta,
            ]
        }
        Dephasing => {
            let (x, y, u) = (two * b, -two * c, two * a - o);
            let scale = d.abs().max(e.abs()).max(f.abs());
            let (nx, ny, nz) = (d / scale, e / scale, f / scale);
            let projection = (x * nx + y * ny + u * nz) / (nx.sq() + ny.sq() + nz.sq()).sqrt();
            let p = (half * (o + projection)).map(|p| p.clamp(0., 1.));
            let r2 = x.sq() + y.sq() + u.sq();
            let before = entropy(r2);
            let after = binary(p);
            let relative = -before - p * g.log() - (o - p) * (-g).log1p();
            [
                before,
                half * (o + r2),
                p,
                after,
                after - before,
                relative,
                z,
                z,
            ]
        }
        Reduction => {
            // Rescale before taking the norm. This also supports subnormal amplitudes.
            // Strip the mantissa for a power-of-two divisor, preserving
            // binary differences between almost parallel amplitudes.
            let size = row.iter().fold(z, |m, x| m.max(x.abs())).map(|x| {
                f64::from_bits(x.to_bits() & 0x7ff0_0000_0000_0000).max(f64::MIN_POSITIVE)
            });
            let [a, b, c, d, e, f, g, h] = row.map(|x| x / size);
            let n0 = a.sq() + b.sq();
            let n1 = c.sq() + d.sq();
            let n2 = e.sq() + f.sq();
            let n3 = g.sq() + h.sq();
            let inv = o / (n0 + n1 + n2 + n3);
            let pa = (n0 + n1) * inv;
            let xa = (a * e + b * f + c * g + d * h) * inv;
            let ya = (b * e - a * f + d * g - c * h) * inv;
            let pb = (n0 + n2) * inv;
            let xb = (a * c + b * d + e * g + f * h) * inv;
            let yb = (b * c - a * d + f * g - e * h) * inv;
            // det(ρ_A) = |det(ψ)|². This retains weak entanglement near
            // a product state where the Bloch length rounds to one.
            let re = component([a, b, c, d], [g, -h, -e, f]) * inv;
            let im = component([a, b, c, d], [h, g, -f, -e]) * inv;
            let det = (re.sq() + im.sq()).map(|x| x.min(0.25));
            let small = two * det / (o + (o - L::from(4.) * det).sqrt());
            [pa, xa, ya, pb, xb, yb, o - two * det, binary(small)]
        }
        Damping => {
            let p = e * a + (o - e) * d;
            let t = e.sqrt();
            let r2 = (two * p - o).sq() + L::from(4.) * e * (b.sq() + c.sq());
            [
                p,
                b * t,
                c * t,
                half * (o + r2),
                entropy(r2),
                (o - e) * (d - a),
                z,
                z,
            ]
        }
        Work => {
            let x = (-a).exp();
            let y = (-b).exp();
            let low = o / (o + x);
            let high = x * low;
            let stay = o - c;
            let mean = low * c * b - high * c * a + high * stay * (b - a);
            let free = x.log1p() - y.log1p();
            // Cancel the initial Gibbs exponent pathwise before summing.
            // A rare initial state can have a large positive work weight.
            let average = low * (stay + c * y + c + stay * y);
            [
                low * stay,
                low * c,
                high * c,
                high * stay,
                mean,
                free,
                average,
                mean - free,
            ]
        }
        Otto => {
            let x = a / c;
            let y = b / d;
            let hot = excited(x);
            let cold = excited(y);
            let denom = e + f * (o - e);
            let before = (f / denom) * cold + (o - f) * (e / denom) * hot;
            let after = (e / denom) * hot + (o - e) * (f / denom) * cold;
            // Near stall the difference of the two Fermi factors can
            // round to zero. Recover the division residuals before expm1.
            let gap = (y - x) + ((-y).mul_add(d, b) / d - (-x).mul_add(c, a) / c);
            let diff = hot.max(cold)
                * (o + (-hot).max(-cold))
                * gap.map(|x| (-(-x.abs()).exp_m1()).copysign(x));
            let change = (e / denom) * f * diff;
            let qh = change * a;
            let qc = -change * b;
            [before, after, qh, qc, change * (a - b), change * gap, z, z]
        }
        Erasure => {
            let p = -(-a).max(a - o);
            let x = binary(p);
            let y = binary(b);
            let change = loss(p, b, x - y);
            [x, y, change, c * change, z, z, z, z]
        }
        Juttner => juttner(a),
        Tolman => {
            let n1 = clock(a, b);
            let n2 = clock(a, c);
            let x = e * n1 / d;
            let y = f * n2 / d;
            let u = n1 * g;
            let v = n2 * h;
            let du = n1.mul_add(g, -u) + g * clock_error(a, b, n1);
            let dv = n2.mul_add(h, -v) + h * clock_error(a, c, n2);
            let work = (u + v) + (du + dv);
            [
                d / n1,
                d / n2,
                excited(x),
                excited(y),
                work,
                work / d,
                -x,
                -y,
            ]
        }
        Klein => {
            let n = clock(a, b);
            let x = (n.mul_add(e, -d) + clock_error(a, b, n) * e) / c;
            let log_p = -x.max(z) - (-x.abs()).exp().log1p();
            [c / n, d / n, x, log_p.exp(), log_p, z, z, z]
        }
        Transfer => {
            let x = L::from(H_OVER_K) * c / b;
            // Use the Rayleigh–Jeans factor times x/(exp(x)−1).
            // Work in logs through the redshift and Jacobian. The
            // individual occupation can underflow even when the final
            // radiance per micrometre is representable.
            let correction = x.map(|x| {
                if x == 0. {
                    0.
                } else if x < 1. {
                    (x / x.exp_m1()).ln()
                } else if x.is_infinite() {
                    f64::NEG_INFINITY
                } else {
                    x.ln() - x - (-(-x).exp()).ln_1p()
                }
            });
            let log_nu = c.log();
            let log_g = a.log();
            let log_i = L::from(RJ.ln()) + b.log() + two * log_nu + correction;
            let log_out = log_i + L::from(3.) * log_g;
            let intensity = log_i.exp();
            let shifted = a * c;
            let received = log_out.exp();
            let per_micron = (log_out + two * (log_g + log_nu) + L::from((1e-6 / C).ln())).exp();
            [
                shifted,
                a * b,
                intensity,
                received,
                per_micron,
                a.sq().sq(),
                z,
                z,
            ]
        }
        Expansion => {
            let t = b / a;
            let r = o / a;
            let occ = occupation(L::from(H_OVER_K) * c / b);
            // SI coefficients 16πζ(3)(k_B/hc)^3 and 8π⁵k_B^4/(15h³c³).
            let number = L::from(20_286_846.03390705) * t.sq() * t;
            let energy = L::from(7.565733250280005e-16) * t.sq().sq();
            [
                t,
                c / a,
                occ,
                r.sq() * r,
                r.sq().sq(),
                number,
                energy,
                L::from(4. / 3.) * energy / t,
            ]
        }
        Virial => {
            let factor = L::from(1.5);
            let n = factor * a;
            let k = n * b;
            let u = -c / d;
            let dk = n.mul_add(b, -k) + factor.mul_add(a, -n) * b;
            let du = (-u).mul_add(d, -c) / d;
            let three_n = L::from(3.) * a;
            [
                k,
                u,
                (k + u) + (dk + du),
                (k + k + u) + (dk + dk + du),
                -u / three_n,
                u * half,
                -half * three_n,
                c / three_n / b,
            ]
        }
        Interior => {
            let s = (o - a).sqrt();
            let radial = (o - a * b.sq()).sqrt();
            let triple = L::from(3.) * s;
            // Rationalise both subtractions for weak fields and near 8/9.
            let bound = a.map(|u| (-9.0f64).mul_add(u, 8.));
            let denom = (bound + a * b.sq()) / (triple + radial);
            let p = a * (o - b) * (o + b) / ((radial + s) * denom);
            let dp = -two * s * a * b / (radial * denom.sq());
            [
                b.sq() * b,
                denom * half,
                p,
                dp,
                a * (triple + o) / ((o + s) * bound),
                radial,
                z,
                z,
            ]
        }
        Kms => super::thermal_fields::kms(row),
        DetailedBalance => super::thermal_fields::detailed_balance(row),
        MasterEquation => super::thermal_fields::master_equation(row),
        Response => super::thermal_fields::response(row),
        Distribution => super::thermal_fields::distribution(row),
        StressEnergy => super::thermal_fields::stress_energy(row),
        Collision => super::thermal_fields::collision(row),
        QuantumGas => super::thermal_fields::quantum_gas(row),
        Propagator => super::thermal_fields::propagator(row),
        Matsubara => super::thermal_fields::matsubara(row),
        PhotonGas => super::thermal_fields::photon_gas(row),
        Vacuum => super::thermal_fields::vacuum(row),
        Detector => super::thermal_fields::detector(row),
        Rindler => super::thermal_fields::rindler(row),
        Hawking => super::thermal_fields::hawking(row),
        AreaLaw => super::thermal_fields::area_law(row),
        Evaporation => super::thermal_fields::evaporation(row),
    }
}

// Positive roots of P16 and weights 2/((1−x²) P16'(x)²).
const GL: [(f64, f64); 8] = [
    (0.09501250983763744, 0.1894506104550685),
    (0.2816035507792589, 0.18260341504492358),
    (0.45801677765722737, 0.16915651939500254),
    (0.6178762444026438, 0.14959598881657674),
    (0.755404408355003, 0.12462897125553388),
    (0.8656312023878318, 0.09515851168249279),
    (0.9445750230732326, 0.062253523938647894),
    (0.9894009349916499, 0.027152459411754096),
];

fn juttner<L: Real>(z: L) -> [L; 8] {
    // t²=z(γ−1) resolves the narrow non-relativistic peak and leaves
    // the same Gaussian tail in every temperature regime.
    let zero = L::from(0.);
    let mut sum = [zero; 5];
    let mut lower = 0.;
    for upper in [0.1, 0.45, 1.5, 3.5, 6., 10.] {
        let mid = (upper + lower) * 0.5;
        let scale = (upper - lower) * 0.5;
        for (node, weight) in GL {
            for t in [mid - scale * node, mid + scale * node] {
                let x = t * t;
                let gamma_z = z + L::from(x);
                let root = (z + z + L::from(x)).sqrt();
                let w = L::from(2. * scale * weight * x * (-x).exp()) * root * gamma_z;
                let speed = L::from(t) * root / gamma_z;
                let values = [
                    w,
                    w * L::from(x),
                    w * L::from(x * x),
                    w * speed.sq() * gamma_z,
                    w * speed,
                ];
                for (s, v) in sum.iter_mut().zip(values) {
                    *s = *s + v;
                }
            }
        }
        lower = upper;
    }
    let [norm, energy, second, pressure, speed] = sum;
    let mean = energy / norm;
    [
        norm / (z.sq() * z),
        mean,
        second / norm - mean.sq(),
        pressure / (L::from(3.) * norm),
        speed / norm,
        zero,
        zero,
        zero,
    ]
}
