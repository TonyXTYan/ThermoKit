//! Selected observables of the statistical mechanics experiments.
//! These functions evaluate exact laws, independently of the random samples.
use super::{bounded, finite, require, Output};
use std::f64::consts::PI;

const K: f64 = 1.380649e-23;
const H: f64 = 6.62607015e-34;
const C: f64 = 299792458.0;

/// Probability of the split, total entropy in kB and forward temperature
/// kB T_A / epsilon. There are n oscillators per solid.
pub fn einstein(n: f64, total: f64, a: f64) -> Output {
    require(
        bounded(n, 2., 128.)
            && bounded(total, 0., 512.)
            && bounded(a, 0., total)
            && [n, total, a].iter().all(|x| x.fract() == 0.),
        "invalid oscillator or quantum count",
    )?;
    let log_count = |n: f64, q: f64| -> f64 {
        (1..=q as u32)
            .map(|i| ((n - 1.) / f64::from(i)).ln_1p())
            .sum()
    };
    let entropy = log_count(n, a) + log_count(n, total - a);
    finite([
        (entropy - log_count(2. * n, total)).exp(),
        entropy,
        1. / ((n + a) / (1. + a)).ln(),
    ])
}

/// Entropy increments in kB for vacuum, distinct and identical gases.
pub fn mixing(n: f64, x: f64) -> Output {
    require(
        n > 0. && n.fract() == 0. && x > 0. && x < 1.,
        "invalid particle count or fraction",
    )?;
    finite([-n * x.ln(), -n * (x * x.ln() + (1. - x) * (-x).ln_1p()), 0.])
}

/// Six levels. T and gap/kB in K. Return Z, mean level and C/kB.
pub fn canonical(t: f64, gap: f64, g: f64) -> Output {
    require(
        t > 0. && gap > 0. && g >= 1. && g.fract() == 0.,
        "invalid level settings",
    )?;
    let x = gap / t;
    let (mut z, mut first, mut second) = (0., 0., 0.);
    for i in 0..6 {
        let j = f64::from(i);
        let weight = if i == 1 { g } else { 1. } * (-j * x).exp();
        z += weight;
        first += weight * j;
        second += weight * j * j;
    }
    let mean = first / z;
    finite([z, mean, x * x * (second / z - mean * mean)])
}

/// Radius in micrometres, viscosity in mPa s and time in seconds.
/// Return D in µm²/s, mean squared displacement in µm² and RMS in µm.
pub fn brownian(t: f64, r: f64, eta: f64, time: f64) -> Output {
    require(
        t > 0. && r > 0. && eta > 0. && time >= 0.,
        "invalid suspension",
    )?;
    let d = K * t * 1e21 / (6. * PI * r * eta);
    let msd = 4. * d * time;
    finite([d, msd, msd.sqrt()])
}

/// Square lattice. Local flip cost in J units, acceptance probability
/// and spontaneous bulk order in the zero-field limit.
pub fn ising(t: f64, s: f64, q: f64, h: f64) -> Output {
    require(
        t > 0. && s.abs() == 1. && q.abs() <= 4. && q % 2. == 0.,
        "invalid spin neighbourhood",
    )?;
    let delta = 2. * s * (q + h);
    let order = if t < 2. / 1.0_f64.asinh() {
        (1. - (2. / t).sinh().powi(-4)).max(0.).powf(0.125)
    } else {
        0.
    };
    finite([delta, (-delta / t).min(0.).exp(), order])
}

/// Mean BE, MB and FD populations in the common domain x=(E-mu)/kBT > 0.
pub fn occupations(x: f64) -> Output {
    require(x > 0., "energy must exceed chemical potential")?;
    finite([1. / x.exp_m1(), (-x).exp(), 1. / (x.exp() + 1.)])
}

/// Planck and Rayleigh–Jeans radiance per µm in W/(m² sr µm), and W/m² emitted.
pub fn radiation(t: f64, wavelength: f64) -> Output {
    require(t > 0. && wavelength > 0., "invalid blackbody settings")?;
    let l = wavelength * 1e-6;
    let b = 2. * H * C * C * 1e-6 / (l.powi(5) * (H * C / (l * K * t)).exp_m1());
    let flux = 2. * PI.powi(5) * (K * t).powi(4) / (15. * H.powi(3) * C * C);
    finite([b, 2. * C * K * t * 1e-6 / l.powi(4), flux])
}

/// Reduced van der Waals pressures at both endpoints and integral of
/// the raw isotherm. At coexistence this is p_sat times the volume span.
pub fn isotherm(t: f64, a: f64, b: f64) -> Output {
    require(t > 0. && a > 1. / 3. && b >= a, "invalid isotherm")?;
    let p = |v: f64| 8. * t / (3. * v - 1.) - 3. / v.powi(2);
    let area = 8. * t / 3. * (3. * (b - a) / (3. * a - 1.)).ln_1p() - 3. * (b - a) / (a * b);
    finite([p(a), p(b), area])
}

/// Grand-canonical square lattice with t = kBT/ε and mu = μ/ε. Return
/// conditional occupation, h/J and the bulk zero-field kBTc/ε.
pub fn lattice(t: f64, mu: f64, neighbours: f64) -> Output {
    require(
        bounded(t, 0.15, 1.2)
            && bounded(mu, -3., -1.)
            && bounded(neighbours, 0., 4.)
            && neighbours.fract() == 0.,
        "invalid lattice gas settings",
    )?;
    // The vacant site has unit weight. In this domain |log(weight)| ≤ 20.
    let weight = ((neighbours + mu) / t).exp();
    let coupling = 0.25; // J/ε
    let field = 4. * coupling + mu / 2.;
    finite([
        weight / (1. + weight),
        field / coupling,
        2. * coupling / 2.0_f64.sqrt().ln_1p(),
    ])
}
