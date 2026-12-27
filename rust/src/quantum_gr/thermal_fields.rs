//! Thermal fields, relativistic kinetics and semiclassical horizons.
//! Each L is a binary64 scalar or a pair of independent experiments.
//! Natural units, with G = 1 for the last three kernels.
use super::lanes::Real;
use super::residual::{imbalance, spatial};
use std::f64::consts::{PI, TAU};

// Cancellation-free when x and y are small or close, including x = y.
// Pass the analytic x−y so a tiny offset from the midpoint is preserved.
fn exp_difference<L: Real>(x: L, y: L, delta: L) -> L {
    let mag = x.max(y).exp() * (-delta.abs()).map(f64::exp_m1);
    delta.if_positive(-mag, mag)
}

fn fermi<L: Real>(x: L) -> L {
    let o = L::from(1.);
    let w = (-x.abs()).exp();
    x.if_positive(w, o) / (o + w)
}

fn bose<L: Real>(x: L) -> L {
    (-x).exp() / (-(-x).map(f64::exp_m1))
}

// Preserve weighted Boltzmann tails even when exp(−x) alone underflows.
// Split x into quarters only in the far tail. At ordinary temperatures
// there is one exponential and no change to its argument.
fn attenuate<L: Real>(a: L, x: L) -> L {
    let cold = x - L::from(680.);
    let factor = (-cold.if_positive(x * L::from(0.25), x)).exp();
    let first = a * factor;
    cold.if_positive(first * factor * factor * factor, first)
}

// x/(1-exp(-x)), continued at the origin. Called with non-negative x.
fn planck_factor<L: Real>(x: L) -> L {
    x.if_positive(x / (-(-x).map(f64::exp_m1)), L::from(1.))
}

fn hypot<L: Real>(x: L, y: L) -> L {
    let s = x.abs().max(y.abs()).max(L::from(f64::MIN_POSITIVE));
    s * ((x / s).sq() + (y / s).sq()).sqrt()
}

// Range reduction in sin/cos cannot recover the rounding of the *product*.
// At long real times the low part can itself span many radians.
pub(super) fn rotation<L: Real>(frequency: L, time: L) -> (L, L) {
    let angle = frequency * time;
    let tail = frequency.mul_add(time, -angle);
    let c = angle.map(f64::cos);
    let s = angle.map(f64::sin);
    let ct = tail.map(f64::cos);
    let st = tail.map(f64::sin);
    (c * ct - s * st, s * ct + c * st)
}

pub(super) fn kms<L: Real>(row: [L; 8]) -> [L; 8] {
    let [beta, gap, t, tau, ..] = row;
    let z = L::from(0.);
    let (c, s) = rotation(gap, t);
    let x = -beta * gap;
    let norm = L::from(1.) + x.exp();
    let im = s * (-x.map(f64::exp_m1)) / norm;
    // Shift the second Gibbs weight before exponentiation. The unweighted
    // complex-time evolution can overflow even on the closed KMS strip.
    let a = -gap * tau;
    let b = -gap * (beta - tau);
    [
        c,
        im,
        c * ((a.exp() + b.exp()) / norm),
        s * exp_difference(a, b, gap * L::from(-2.).mul_add(tau, beta)) / norm,
        c,
        -im,
        z,
        z,
    ]
}

pub(super) fn detailed_balance<L: Real>(row: [L; 8]) -> [L; 8] {
    let [beta, gap, rate, p, ..] = row;
    let o = L::from(1.);
    let x = beta * gap;
    let q = fermi(x);
    let cold = x - L::from(680.);
    let up = cold.if_positive(attenuate(rate, x), rate * q);
    let down = rate * (o - q);
    let a = up * (o - p);
    let b = down * p;
    let odds = p.map(|v| {
        if (0.25..=0.75).contains(&v) {
            ((1. - 2. * v) / v).ln_1p()
        } else {
            (-v).ln_1p() - v.ln()
        }
    });
    let (diff, factor) = imbalance(q, p, beta, gap, false);
    // Use the resolved difference near equilibrium, and the logarithms
    // themselves when one of the fluxes is vanishingly small.
    let ratio = diff / (factor * p * (o - q));
    let logs = (-beta).mul_add(gap, odds);
    let affinity = (L::from(0.25) - ratio.abs()).if_positive(ratio.log1p(), logs);
    let current = (rate / factor) * diff;
    [q, up, down, a, b, current, affinity, current * affinity]
}

// The final population is a convex sum. Keep its increment separately so
// a weak or short contact still has a measurable heat.
fn relax<L: Real>(q: L, p: L, diff: L, u: L) -> (L, L, L) {
    let keep = (-u).exp();
    let change = -(-u).map(f64::exp_m1);
    (keep * p + change * q, change * diff, -keep * diff)
}

pub(super) fn master_equation<L: Real>(row: [L; 8]) -> [L; 8] {
    let [beta, gap, rate, t, p, x, y, _] = row;
    let o = L::from(1.);
    let u = rate * t;
    let q = fermi(beta * gap);
    let (diff, factor) = imbalance(q, p, beta, gap, false);
    let (r, dp, delta) = relax(q, p, diff, u);
    let mag = (-L::from(0.5) * u).exp();
    let (c, s) = rotation(gap, t);
    let re = mag * (x * c - y * s);
    let im = mag * (x * s + y * c);
    let coherence = hypot(re, im);
    let purity = r.sq() + (o - r).sq() + L::from(2.) * coherence.sq();
    [
        r,
        re,
        im,
        (gap / factor) * dp,
        purity,
        hypot(delta / factor, coherence),
        attenuate((rate / factor) * diff, u),
        L::from(0.),
    ]
}

pub(super) fn response<L: Real>(row: [L; 8]) -> [L; 8] {
    let [beta, omega, eta, w, ..] = row;
    let z = L::from(0.);
    let x = (omega - w.abs()) * (omega + w.abs());
    let y = eta * w;
    // Divide by the dominant component before forming |χ⁻¹|².
    let scale = x.abs().max(y.abs());
    let norm = (x / scale).sq() + (y / scale).sq();
    let u = beta * w;
    let positive = L::from(2.) * (eta / scale) * (planck_factor(u.abs()) / beta) / norm / scale;
    let negative = attenuate(positive, u.abs());
    [
        (x / scale) / norm / scale,
        (y / scale) / norm / scale,
        w.if_positive(positive, negative),
        w.if_positive(negative, positive),
        L::from(0.5) * (positive + negative),
        -u,
        z,
        z,
    ]
}

// Boost the large and small light-cone components independently. For a
// nearly null ray E - |px| is obtained from the mass shell instead of a
// subtraction of two nearly equal numbers.
pub(super) fn distribution<L: Real>(row: [L; 8]) -> [L; 8] {
    let [m, px, pt, y, b, beta, mu, _] = row;
    let half = L::from(0.5);
    let mt = hypot(m, pt);
    let e = hypot(mt, px);
    let large = e + px.abs();
    let small = (mt / large) * mt;
    let plus = px.if_positive(large, small);
    let minus = px.if_positive(small, large);
    let a = plus * (-b).exp();
    let d = minus * b.exp();
    let ep = half * (a + d);
    // Subtracting two nearly equal light-cone components can erase a
    // cold particle's small momentum. At modest boosts use the spatial
    // Lorentz row directly. For large boosts it is the direct formula
    // which risks cancellation, so keep the light-cone form there.
    let momentum = |z: L, light: L| {
        (L::from(0.5) - z.abs())
            .if_positive(px.mul_add(z.map(f64::cosh), -e * z.map(f64::sinh)), light)
    };
    let xp = spatial(momentum(b, half * (a - d)), ep, px, m, pt, b);
    let u = plus * (-y).exp();
    let v = minus * y.exp();
    let rest = half * (u + v);
    let rest_prime = half * (a * (b - y).exp() + d * (y - b).exp());
    // Keep E* − m as p*²/(E*+m). Direct subtraction before multiplying
    // by β loses the entire exponent in the cold non-relativistic limit.
    let xr = spatial(momentum(y, half * (u - v)), rest, px, m, pt, y);
    let kinetic = (xr / (rest + m)).mul_add(xr, (pt / (rest + m)) * pt);
    let log = -beta * ((m - mu) + kinetic);
    [e, ep, xp, rest, rest_prime, ep / e, log, log.exp()]
}

pub(super) fn stress_energy<L: Real>(row: [L; 8]) -> [L; 8] {
    let [n, e, p, y, ..] = row;
    let s = y.map(f64::sinh);
    let c = y.map(f64::cosh);
    let h = e + p;
    let bulk = h * s.sq();
    let three = L::from(3.);
    [
        n * c,
        n * s,
        e + bulk,
        h * s * c,
        p + bulk,
        p,
        (-three).mul_add(p, e),
        e.sq() + three * p.sq(),
    ]
}

pub(super) fn collision<L: Real>(row: [L; 8]) -> [L; 8] {
    let [a, b, c, d, w, t, m, p] = row;
    let n = (a + b) + (c + d);
    let cd = c * d;
    let delta = a.mul_add(b, -cd) + (-c).mul_add(d, cd);
    let j = w * delta;
    let affinity = (cd - L::from(2.) * delta.abs()).if_positive(
        (delta / cd).log1p(),
        (a.log() + b.log()) - (c.log() + d.log()),
    );
    let x = -w * n * t;
    let keep = x.exp();
    let relax = -x.map(f64::exp_m1) / n;
    // Write all four long-time populations as sums of positive terms.
    // The factorised equilibrium has no subtraction even near a missing beam.
    let g1 = keep * a + relax * (a + c) * (a + d);
    let g2 = keep * b + relax * (b + c) * (b + d);
    let g3 = keep * c + relax * (c + a) * (c + b);
    let g4 = keep * d + relax * (d + a) * (d + b);
    [
        g1,
        g2,
        g3,
        g4,
        j,
        j * affinity,
        n * hypot(m, p),
        relax * delta,
    ]
}

pub(super) fn quantum_gas<L: Real>(row: [L; 8]) -> [L; 8] {
    let [m, p, temp, mu, s, ..] = row;
    let o = L::from(1.);
    let e = hypot(m, p);
    // E − μ can lose either a small kinetic energy at μ = m or a small
    // rest mass at μ = p. Rationalise about the larger of p and m.
    let major = m.max(p);
    let minor = -(-m).max(-p);
    let above = mu - major;
    let sum = mu + major;
    // When μ > major, μ is the larger operand in both additions. Keep
    // their FastTwoSum remainders along with the product residuals.
    let sum_lo = major - (sum - mu);
    let above_lo = (mu - above) - major;
    let product = above * sum;
    let remainder = above.mul_add(sum, -product) + (above * sum_lo + sum * above_lo);
    let diff = minor.mul_add(minor, -product) - remainder;
    let dx = above.if_positive(
        diff / (e + mu),
        (major - mu) + minor * (minor / (e + major)),
    );
    let x = dx / temp;
    let w = (-x.abs()).exp();
    let b = -(-x.abs()).map(f64::exp_m1);
    let fn_b = w / b;
    let fn_f = fermi(x);
    let f = s.if_positive(fn_b, fn_f);
    let final_factor = s.if_positive(o / b, fermi(-x));
    // Entropy is symmetric under particle-hole exchange for fermions.
    let log_z = (x.abs() - o).if_positive(-(-w).log1p(), -b.log());
    let entropy = s.if_positive(x * fn_b + log_z, x.abs() * (w / (o + w)) + w.log1p());
    let entropy = (x.abs() - L::from(680.)).if_positive(
        attenuate(o + x.abs().map(|v| v.min(2000.)), x.abs()),
        entropy,
    );
    // In the dilute tail form (p exp(−x/2))². Neither factor
    // goes subnormal before the density is formed.
    let tail = attenuate(p, L::from(0.5) * x.max(L::from(0.)));
    let norm = L::from(2. * PI * PI);
    let cold = x - L::from(680.);
    let dn = cold.if_positive(tail * (tail / norm), p * (p * f) / norm);
    let du = cold.if_positive(tail * (tail / norm * e), dn * e);
    [
        e,
        f,
        final_factor,
        f * final_factor,
        entropy,
        dn,
        du,
        du * (p / e) * (p / e) / L::from(3.),
    ]
}

pub(super) fn propagator<L: Real>(row: [L; 8]) -> [L; 8] {
    let [beta, w, xi, tau, ..] = row;
    let o = L::from(1.);
    let z = L::from(0.);
    let half = L::from(0.5);
    let a = -w * tau;
    let b = -w * (beta - tau);
    let scale = half / (-(-beta * w).map(f64::exp_m1));
    let gb = attenuate(scale / w, -a) + attenuate(scale / w, -b);
    let db = scale * exp_difference(b, a, w * L::from(2.).mul_add(tau, -beta));
    let dt = xi.if_positive(tau, beta - tau);
    let gf = -(-xi.abs() * dt).exp() / (o + (-beta * xi.abs()).exp());
    [gb, db, gf, -xi * gf, bose(beta * w), fermi(beta * xi), z, z]
}

pub(super) fn matsubara<L: Real>(row: [L; 8]) -> [L; 8] {
    let [beta, w, xi, n, ..] = row;
    let o = L::from(1.);
    let z = L::from(0.);
    let nu = L::from(TAU) * n / beta;
    let lambda = L::from(PI) * (n + n + o) / beta;
    let r = hypot(lambda, xi);
    [
        nu,
        lambda,
        o / (nu.sq() + w.sq()),
        -(xi / r) / r,
        -(lambda / r) / r,
        z,
        z,
        z,
    ]
}

pub(super) fn photon_gas<L: Real>(row: [L; 8]) -> [L; 8] {
    let [t, w, ..] = row;
    let x = w / t;
    let t3 = t.sq() * t;
    let n = L::from(2. * 1.202_056_903_159_594_2 / (PI * PI)) * t3;
    let heat = L::from(4. * PI * PI / 15.) * t3;
    let energy = heat * (t * L::from(0.25));
    let ordinary = (w * t / L::from(PI * PI)) * planck_factor(x) * (-x).exp();
    let tail = attenuate(w, L::from(0.5) * x);
    let cold = x - L::from(680.);
    let norm = L::from(PI * PI);
    let dn = cold.if_positive(tail * (tail / norm), ordinary);
    let du = cold.if_positive(tail * (tail / norm * w), w * dn);
    [
        n,
        energy,
        energy / L::from(3.),
        heat / L::from(3.),
        heat,
        dn,
        du,
        energy / L::from(4.),
    ]
}

pub(super) fn vacuum<L: Real>(row: [L; 8]) -> [L; 8] {
    let [a, s, ..] = row;
    let o = L::from(1.);
    let z = L::from(0.);
    let u = a * s * L::from(0.5);
    let v = u.sq();
    let sh = u.map(f64::sinh);
    let length = s * u.abs().if_positive(sh / u, o);
    let dt = length * u.map(f64::cosh);
    let dx = length * sh;
    let k = L::from(1. / (TAU * TAU));
    let w = -k / length.sq();
    let inertial = -k / s.sq();
    // The two Wightman functions share a pole. Subtract it analytically
    // at short times by expanding 1/u² − 1/sinh²(u) in u².
    let series = L::from(1. / 3.)
        + v * (L::from(-1. / 15.)
            + v * (L::from(2. / 189.)
                + v * (L::from(-1. / 675.)
                    + v * (L::from(2. / 10395.) - v * L::from(1382. / 58046625.)))));
    let diff = (L::from(0.01) - v).if_positive(k * L::from(0.25) * a.sq() * series, w - inertial);
    [dt, dx, length.sq(), w, inertial, diff, z, z]
}

pub(super) fn detector<L: Real>(row: [L; 8]) -> [L; 8] {
    let [a, gap, coupling, t, p, ..] = row;
    let z = L::from(0.);
    let temp = a / L::from(TAU);
    let x = a.if_positive(gap / temp, z);
    let norm = coupling.sq() / L::from(TAU);
    let ordinary = norm * temp * planck_factor(x) * (-x).exp();
    let up = (x - L::from(680.)).if_positive(attenuate(norm * gap, x), ordinary);
    let down = up + norm * gap;
    let rate = up + down;
    let q = a.if_positive(fermi(x), z);
    let (diff, factor) = imbalance(q, p, a, gap, true);
    let (population, dp, _) = relax(q, p, diff, rate * t);
    [up, down, rate, q, population, (gap / factor) * dp, temp, z]
}

pub(super) fn rindler<L: Real>(row: [L; 8]) -> [L; 8] {
    let [rho, k, t, gap, ..] = row;
    let lapse = k * rho;
    let acc = L::from(1.) / rho;
    let temp = acc / L::from(TAU);
    let y = k * t;
    [
        lapse,
        acc,
        temp,
        k / L::from(TAU),
        rho * y.map(f64::sinh),
        rho * y.map(f64::cosh),
        lapse * t,
        fermi(gap / temp),
    ]
}

pub(super) fn hawking<L: Real>(row: [L; 8]) -> [L; 8] {
    let [m, r, energy, ..] = row;
    let k = L::from(0.25) / m;
    let temp = k / L::from(TAU);
    let lapse = ((r - (m + m)) / r).sqrt();
    let acc = (m / r) / r / lapse;
    [
        k,
        temp,
        lapse,
        temp / lapse,
        acc,
        acc / L::from(TAU),
        energy / lapse,
        bose(energy / temp),
    ]
}

pub(super) fn area_law<L: Real>(row: [L; 8]) -> [L; 8] {
    let [m, dm, ..] = row;
    let k = L::from(4. * PI);
    let s = k * m.sq();
    [
        L::from(4.) * s,
        s,
        L::from(1. / (8. * PI)) / m,
        -(s + s),
        k * (m + dm).sq(),
        k * dm * (m + m + dm),
        k * dm * (m + m),
        L::from(0.),
    ]
}

pub(super) fn evaporation<L: Real>(row: [L; 8]) -> [L; 8] {
    let [m, c, alpha, f, ..] = row;
    let o = L::from(1.);
    // Work with the fraction of the time to the cut-off. Rationalise
    // both mass differences, even if the rounded current mass equals M₀.
    // Express the cubic in units of M₀³, which may itself lie beyond
    // the binary64 range even when the lifetime is representable.
    let r = c / m;
    let diff = (m - c) * (o + r + r.sq());
    let lifetime = (diff / alpha) * (m / L::from(3.)) * m;
    let rem = o - f;
    let root = m * (rem + f * r.sq() * r).map(f64::cbrt);
    let mt = f.if_positive(rem.if_positive(root, c), m);
    let z = mt / m;
    let emitted = f * diff / (o + z + z.sq());
    [
        lifetime,
        lifetime * f,
        mt,
        L::from(1. / (8. * PI)) / mt,
        (alpha / mt) / mt,
        emitted,
        -L::from(4. * PI) * emitted * (m + mt),
        rem * lifetime,
    ]
}
