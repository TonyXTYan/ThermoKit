//! A unit-variance Ornstein–Uhlenbeck mode. Time is in damping times.
#[derive(Clone, Copy, Debug)]
pub enum Method {
    Euler,
    Heun,
    Midpoint,
    Exact,
}

#[derive(Clone, Copy, Debug)]
pub struct Step {
    pub a: f64,
    pub noise_variance: f64,
    /// The unique limiting variance when strictly contractive in exact arithmetic.
    pub variance: Option<f64>,
}

/// Coefficients of X' = a X + b ξ with independent, centred unit noise.
/// Heun reuses the same increment in both stages. The noise variance is b².
pub fn thermal_step(method: Method, s: f64) -> Result<Step, &'static str> {
    super::require(s.is_finite() && s > 0., "expected a positive finite step")?;
    let half = 1. - s / 2.;
    let (a, noise_variance, variance) = match method {
        Method::Euler => (1. - s, 2. * s, (s < 2.).then(|| 1. / half)),
        Method::Heun => (
            1. - s * half,
            2. * s * half * half,
            (s < 2.).then(|| 4. * half / (4. * half + s * s)),
        ),
        Method::Midpoint => {
            let (u, num) = if s > 2. {
                (2. / s, 8. / s)
            } else {
                (s / 2., 2. * s)
            };
            let a = half / (1. + s / 2.);
            (a, num / (1. + u).powi(2), Some(1.))
        }
        Method::Exact => ((-s).exp(), -(-2. * s).exp_m1(), Some(1.)),
    };
    super::require(
        a.is_finite() && noise_variance.is_finite(),
        "step coefficient overflows",
    )?;
    Ok(Step {
        a,
        noise_variance,
        variance,
    })
}

/// Fields 0..3 give a, b², stability (0 or 1), and the limiting variance.
/// Invalid inputs and absent variances return NaN.
#[cfg(target_arch = "wasm32")]
#[no_mangle]
pub extern "C" fn thermo_thermal_step(method: f64, field: f64, s: f64) -> f64 {
    let method = match method {
        0. => Method::Euler,
        1. => Method::Heun,
        2. => Method::Midpoint,
        3. => Method::Exact,
        _ => return f64::NAN,
    };
    let Ok(step) = thermal_step(method, s) else {
        return f64::NAN;
    };
    match field {
        0. => step.a,
        1. => step.noise_variance,
        2. => {
            if step.variance.is_some() {
                1.
            } else {
                0.
            }
        }
        3. => step.variance.unwrap_or(f64::NAN),
        _ => f64::NAN,
    }
}

#[cfg(test)]
mod tests {
    use super::{thermal_step, Method::*};
    #[test]
    fn fixed_points_and_limits() {
        for (method, v) in [
            (Euler, 4. / 3.),
            (Heun, 12. / 13.),
            (Midpoint, 1.),
            (Exact, 1.),
        ] {
            let step = thermal_step(method, 0.5).unwrap();
            assert_eq!(step.variance, Some(v));
            assert!((step.a * step.a * v + step.noise_variance - v).abs() < 1e-15);
            assert_eq!(thermal_step(method, 1e-100).unwrap().noise_variance, 2e-100);
            for s in [-1., 0., f64::NAN, f64::INFINITY] {
                assert!(thermal_step(method, s).is_err());
            }
        }
        let s = 2. + 2_f64.powi(-26);
        assert_eq!(thermal_step(Midpoint, s).unwrap().a, -1. / 268435457.);
        for method in [Euler, Heun] {
            assert!(thermal_step(method, 2.).unwrap().variance.is_none());
            assert!(thermal_step(method, f64::MAX).is_err());
        }
        assert!(thermal_step(Midpoint, f64::MAX).unwrap().noise_variance > 0.);
    }
}
