//! Selected observables of the statistical mechanics experiments.
//! These functions evaluate exact laws, independently of the random samples.
use crate::gas::Dimension;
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

/// Hard discs or spheres that finally fill a fraction eta of the box, with a
/// square well of depth `well` in kB T out to `reach` diameters. Return the
/// entropy in kB that their volume adds to a free expansion from volume fraction
/// x, the second virial coefficient over the squared or cubed diameter, and the
/// energy per particle in kB T to second virial order.
pub fn discs(n: f64, x: f64, eta: f64, well: f64, reach: f64, space: Dimension) -> Output {
    require(
        n > 0. && n.fract() == 0. && x > 0. && x < 1. && eta > 0. && eta < x,
        "invalid particle count, fraction or density",
    )?;
    require(well >= 0. && reach >= 1., "invalid square well")?;
    let (order, half, excess): (i32, f64, fn(f64) -> f64) = match space {
        Dimension::Plane => (2, 0.5, |e| {
            1.125 * e / (1. - e) - 0.875 * (-e).ln_1p()
        }),
        Dimension::Space => (3, 2. / 3., |e| e * (4. - 3. * e) / (1. - e).powi(2)),
    };
    let ring = reach.powi(order) - 1.;
    finite([
        n * (excess(eta / x) - excess(eta)),
        half * std::f64::consts::PI * (1. - ring * well.exp_m1()),
        -2. * f64::from(order - 1) * eta * ring * well * well.exp(),
    ])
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

/// Thermal excitation probability, information in nats and mean work
/// out in kBT for an optimal conditional swap on a noisy binary report.
pub fn feedback(x: f64, error: f64) -> Output {
    require(
        x > 0. && x <= 30. && bounded(error, 0., 0.5),
        "invalid gap or bit error",
    )?;
    let bias = (x / 2.).tanh(); // 1-2p, including gaps for which p rounds to 1/2
    let p = if x < 1. {
        (1. - bias) / 2.
    } else {
        1. / (1. + x.exp())
    };
    let contrast = 1. - 2. * error;
    let shift = p * contrast;
    let report = error + shift;
    // h(r)-h(e) = (r-e) log((1-r)/r) + D(e || r). The KL terms
    // have opposite linear parts. Remove them before rounding.
    let kl_term = |z: f64| {
        if z <= -1. {
            1.
        } else if z.abs() < 0.01 {
            let tail = 1. / 30. + z * (-1. / 42. + z / 56.);
            z * z * (0.5 + z * (-1. / 6. + z * (1. / 12. + z * (-1. / 20. + z * tail))))
        } else {
            (1. + z) * z.ln_1p() - z
        }
    };
    let information = shift * (bias * contrast / report).ln_1p()
        + report * kl_term(-shift / report)
        + (1. - report) * kl_term(shift / (1. - report));
    let gain = if p <= error {
        0.
    } else if x < 1. {
        (contrast - bias) / 2.
    } else {
        p - error
    };
    finite([p, information, x * gain])
}

/// Ground population mean and variance at fixed kBT/Δ, then variance
/// at fixed E/Δ. Enumerate each occupation of five orbitals once.
pub fn bosons(n: f64, temp: f64, q: f64) -> Output {
    require(
        bounded(n, 1., 20.)
            && n.fract() == 0.
            && temp.is_finite()
            && temp > 0.
            && bounded(q, 0., 4. * n)
            && q.fract() == 0.,
        "invalid five-orbital settings",
    )?;
    // Incremental central moments keep the variance small at low T.
    let mut stats = [[0.; 3]; 2];
    let n = n as usize;
    for a in 0..=n {
        for b in 0..=n - a {
            for c in 0..=n - a - b {
                for d in 0..=n - a - b - c {
                    let ground = (n - a - b - c - d) as f64;
                    let energy = (a + 2 * b + 3 * c + 4 * d) as f64;
                    let weights = [(-energy / temp).exp(), if energy == q { 1. } else { 0. }];
                    for ([sum, mean, m2], w) in stats.iter_mut().zip(weights) {
                        if w > 0. {
                            *sum += w;
                            let delta = ground - *mean;
                            *mean += delta * w / *sum;
                            *m2 += w * delta * (ground - *mean);
                        }
                    }
                }
            }
        }
    }
    let [[z, mean, m2], [count, _, shell]] = stats;
    finite([mean, m2 / z, shell / count])
}
