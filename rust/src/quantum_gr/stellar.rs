//! Spherical hydrostatic equilibrium with G=c=1. The analytic R7 row is
//! an independent test of the uniform-density integration. The second
//! equation of state describes cold, non-interacting massive fermions.
//! Neither a pressure profile nor a mass-radius point establishes stability.
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug)]
pub struct Matter {
    pub energy: f64,
    pub pressure: f64,
}

/// x = p_F/(mc). Energy and pressure use the same scale
/// 4πg m⁴ c⁵/h³, including the spin degeneracy g. Energy includes rest mass.
pub fn cold_fermi(x: f64) -> Result<Matter, &'static str> {
    if !x.is_finite() || x < 0.0 {
        return Err("expected non-negative Fermi momentum");
    }
    let gamma = x.hypot(1.);
    let pressure = if x < 0.4 {
        // Direct subtraction in the antiderivative loses the x^5 leading
        // term. Integrate the convergent series of (1+u²)^(-1/2) instead.
        let mut term = 1.;
        let mut series = 1. / 5.;
        for k in 1..=20 {
            let j = 2. * k as f64;
            term *= -(j - 1.) * x * x / j;
            series += term / (j + 5.);
        }
        series * x.powi(5) / 3.
    } else {
        (x * gamma * (2. * x * x - 3.) + 3. * x.asinh()) / 24.
    };
    let energy = x.powi(3) * gamma / 3. - pressure;
    if !energy.is_finite() || !pressure.is_finite() || (x > 0. && pressure <= 0.) {
        return Err("Fermi equation of state outside numeric range");
    }
    Ok(Matter { energy, pressure })
}

/// Energy density unit set to one for a uniform star, or to the scale in
/// cold_fermi for the cold gas. Length and mass units are its inverse square
/// root after conversion to geometric units.
#[derive(Clone, Copy, Debug)]
pub enum MatterModel {
    Uniform { central_pressure: f64 },
    Fermi { central_momentum: f64 },
}

#[derive(Clone, Copy, Debug)]
pub struct Surface {
    pub radius: f64,
    pub mass: f64,
    pub accepted_steps: usize,
}

type State = [f64; 2];

impl MatterModel {
    // h = ∫ dp/(ε+p). In these coordinates the surface h=0 is a known endpoint.
    fn enthalpy(self) -> Result<f64, &'static str> {
        let h = match self {
            Self::Uniform {
                central_pressure: p,
            } if p > 0. => p.ln_1p(),
            Self::Fermi {
                central_momentum: x,
            } if x > 0. => (x * x).ln_1p() / 2.,
            _ => return Err("expected positive central parameter"),
        };
        if !h.is_finite() || h <= 0. {
            return Err("central enthalpy outside numeric range");
        }
        Ok(h)
    }

    fn matter(self, h: f64) -> Result<Matter, &'static str> {
        match self {
            Self::Uniform { .. } => Ok(Matter {
                energy: 1.,
                pressure: h.exp_m1(),
            }),
            Self::Fermi { .. } => cold_fermi((2. * h).exp_m1().sqrt()),
        }
    }

    // Independent variable = h_c - h. Evolve u=r² and v=m/r, using
    // m/r³ → 4πε_c/3 to remove the apparent singularity at the centre.
    fn rhs(self, h: f64, [u, v]: State) -> Result<State, &'static str> {
        let Matter {
            energy: e,
            pressure: p,
        } = self.matter(h.max(0.))?;
        let density = if u == 0. && v == 0. {
            4. * PI * e / 3.
        } else {
            v / u
        };
        if u < 0. || !(0.0..0.5).contains(&v) {
            return Err("invalid compactness");
        }
        let factor = (1. - 2. * v) / (density + 4. * PI * p);
        let du = 2. * factor;
        let dv = (4. * PI * e - density) * factor;
        if !du.is_finite() || !dv.is_finite() || du <= 0. {
            return Err("singular TOV step");
        }
        Ok([du, dv])
    }

    fn rk4(self, h: f64, state: State, step: f64) -> Result<State, &'static str> {
        let shift = |s: State, k: f64| [state[0] + s[0] * k, state[1] + s[1] * k];
        let half = step * 0.5;
        let k1 = self.rhs(h, state)?;
        let k2 = self.rhs(h - half, shift(k1, half))?;
        let k3 = self.rhs(h - half, shift(k2, half))?;
        let k4 = self.rhs(h - step, shift(k3, step))?;
        Ok(std::array::from_fn(|i| {
            state[i] + step * (k1[i] + 2. * k2[i] + 2. * k3[i] + k4[i]) / 6.
        }))
    }

    /// Integrate to zero pressure by fourth-order Runge–Kutta step doubling.
    /// The relative tolerance controls the local error estimate. It is not
    /// a certified bound on mass or radius. Check convergence by refinement.
    pub fn surface(self, tolerance: f64) -> Result<Surface, &'static str> {
        if !(1e-13..=1e-3).contains(&tolerance) {
            return Err("invalid local tolerance");
        }
        let mut h = self.enthalpy()?;
        let mut step = h.min(1.) / 32.;
        let mut state = [0., 0.];
        let mut accepted_steps = 0;
        for _ in 0..100000 {
            step = step.min(h);
            if step <= 0. || h - step == h {
                return Err("TOV step underflow");
            }
            let coarse = self.rk4(h, state, step)?;
            let mid = self.rk4(h, state, step / 2.)?;
            let fine = self.rk4(h - step / 2., mid, step / 2.)?;
            let error = (0..2)
                .map(|i| ((fine[i] - coarse[i]) / fine[i]).abs() / 15.)
                .fold(0., f64::max);
            if !error.is_finite() || fine[0] <= 0. || fine[1] <= 0. || fine[1] >= 0.5 {
                return Err("ill-conditioned TOV solution");
            }
            if error <= tolerance {
                state = fine;
                h -= step;
                accepted_steps += 1;
                if h == 0. {
                    let radius = state[0].sqrt();
                    return Ok(Surface {
                        radius,
                        mass: state[1] * radius,
                        accepted_steps,
                    });
                }
            }
            step *= (0.9 * (tolerance / error).powf(0.2)).clamp(0.1, 2.);
        }
        Err("TOV iteration limit")
    }
}
