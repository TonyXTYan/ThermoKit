//! Small finite-dimensional systems beyond the qubit batches.
//!
//! Matrices are row-major with complex entries [real, imaginary]. Basis
//! vectors are columns. A two-measurement protocol uses U[final, initial].
//! Energies in [gibbs] and [work] already include β. For [correlation] and
//! [spectral_lines] pass energies and β separately, with ℏ = k_B = 1.
//! These scalar reference routines prioritise explicit domain and
//! normalisation checks over large-matrix throughput.
mod spectra;
pub use spectra::{correlation, spectral_lines, SpectralLine};

pub type Complex = [f64; 2];

fn norm2([x, y]: Complex) -> f64 {
    x * x + y * y
}

fn overlap(n: usize, left: impl Fn(usize) -> Complex, right: impl Fn(usize) -> Complex) -> Complex {
    let mut s = [0.; 2];
    for k in 0..n {
        let [a, b] = left(k);
        let [c, d] = right(k);
        s[0] += a * c + b * d;
        s[1] += b * c - a * d;
    }
    s
}

fn validate_unitary(n: usize, u: &[Complex]) -> Result<(), &'static str> {
    if n == 0
        || n.checked_mul(n) != Some(u.len())
        || u.iter()
            .flatten()
            .any(|x| !x.is_finite() || x.abs() > 1. + 1e-12)
    {
        return Err("invalid unitary shape or entry");
    }
    for i in 0..n {
        for j in 0..=i {
            let [x, y] = overlap(n, |k| u[k * n + i], |k| u[k * n + j]);
            if (x - f64::from(i == j)).abs().max(y.abs()) > 1e-12 {
                return Err("columns are not orthonormal");
            }
        }
    }
    Ok(())
}

// Retain the energy origin separately. Even a log partition function may
// round away the entire thermal contribution when the offset is large.
fn log_weights(levels: &[f64]) -> Result<(f64, f64, Vec<f64>), &'static str> {
    let base = levels.iter().copied().fold(f64::INFINITY, f64::min);
    if !base.is_finite() || levels.iter().any(|e| !(e - base).is_finite()) {
        return Err("empty or unrepresentable energy spectrum");
    }
    let ground = levels.iter().position(|&e| e == base).unwrap();
    let log_shifted = levels
        .iter()
        .enumerate()
        .filter(|(i, _)| *i != ground)
        .map(|(_, e)| (base - e).exp())
        .sum::<f64>()
        .ln_1p();
    Ok((
        base,
        log_shifted,
        levels.iter().map(|e| (base - e) - log_shifted).collect(),
    ))
}

/// A finite Gibbs state specified by a spectral decomposition. Repeated
/// energies are separate states, so degeneracies have their full weight.
#[derive(Debug)]
pub struct Gibbs {
    pub density: Vec<Complex>,
    pub probabilities: Vec<f64>,
    pub log_z: f64,
    pub entropy: f64,
}

pub fn gibbs(levels: &[f64], basis: &[Complex]) -> Result<Gibbs, &'static str> {
    let n = levels.len();
    validate_unitary(n, basis)?;
    let (base, shifted, logs) = log_weights(levels)?;
    let log_z = shifted - base;
    let probabilities: Vec<f64> = logs.iter().map(|x| x.exp()).collect();
    let entropy = logs.iter().zip(&probabilities).map(|(x, p)| -p * x).sum();
    let mut density = Vec::with_capacity(basis.len());
    for i in 0..n {
        for j in 0..n {
            density.push(overlap(
                n,
                |k| basis[i * n + k].map(|z| z * probabilities[k]),
                |k| basis[j * n + k],
            ));
        }
    }
    Ok(Gibbs {
        density,
        probabilities,
        log_z,
        entropy,
    })
}

impl Gibbs {
    /// Probabilities after resolving the given measurement basis. The
    /// Shannon entropy of these weights is the dephased state's entropy.
    pub fn measure(&self, basis: &[Complex]) -> Result<Vec<f64>, &'static str> {
        let n = self.probabilities.len();
        validate_unitary(n, basis)?;
        if self.density.len() != basis.len() {
            return Err("invalid state shape");
        }
        let mut p = vec![0.; n];
        for (k, pk) in p.iter_mut().enumerate() {
            let value = overlap(
                n,
                |i| {
                    overlap(
                        n,
                        |j| self.density[i * n + j],
                        |j| {
                            let [x, y] = basis[j * n + k];
                            [x, -y]
                        },
                    )
                },
                |i| basis[i * n + k],
            );
            if value[1].abs() > 1e-12 || !(-1e-12..=1. + 1e-12).contains(&value[0]) {
                return Err("invalid Born probability");
            }
            *pk = value[0].clamp(0., 1.);
        }
        Ok(p)
    }
}

/// Trace either side out of a pure state. The amplitudes are automatically
/// normalised. Unequal dimensions are allowed, as for a qubit and a qutrit.
pub fn reduce(
    state: &[Complex],
    a: usize,
    b: usize,
    keep_first: bool,
) -> Result<Vec<Complex>, &'static str> {
    if state.is_empty()
        || a.checked_mul(b) != Some(state.len())
        || !state.iter().flatten().all(|x| x.is_finite())
    {
        return Err("invalid joint state");
    }
    let max = state.iter().flatten().map(|x| x.abs()).fold(0., f64::max);
    if max == 0. {
        return Err("zero vector");
    }
    let (kept, traced) = if keep_first { (a, b) } else { (b, a) };
    let mut reduced = Vec::new();
    reduced
        .try_reserve_exact(kept.checked_mul(kept).ok_or("matrix too large")?)
        .map_err(|_| "matrix too large")?;
    let norm = state.iter().map(|v| norm2(v.map(|x| x / max))).sum::<f64>();
    let psi =
        |i: usize, k: usize| state[if keep_first { i * b + k } else { k * b + i }].map(|x| x / max);
    for i in 0..kept {
        for j in 0..kept {
            reduced.push(overlap(traced, |k| psi(i, k), |k| psi(j, k)).map(|x| x / norm));
        }
    }
    Ok(reduced)
}

/// A forward path and its paired reverse path. Logarithms retain very
/// rare thermal probabilities for which exponentiation would underflow.
#[derive(Debug)]
pub struct Path {
    pub initial: usize,
    pub final_level: usize,
    pub work_on: f64,
    pub log_forward: f64,
    pub log_reverse: f64,
}

#[derive(Debug)]
pub struct Protocol {
    pub paths: Vec<Path>,
    pub delta_free_energy: f64,
    pub mean_work: f64,
    pub log_jarzynski: f64,
}

/// Initial Gibbs ensemble, energy measurement, unitary, final measurement.
/// The reverse experiment starts from the final Gibbs law and uses U†.
/// Only paths in the common positive support appear.
pub fn work(
    initial: &[f64],
    final_levels: &[f64],
    unitary: &[Complex],
) -> Result<Protocol, &'static str> {
    let n = initial.len();
    if n != final_levels.len() {
        return Err("protocol dimension mismatch");
    }
    validate_unitary(n, unitary)?;
    let (ei, zi, pi) = log_weights(initial)?;
    let (ef, zf, pf) = log_weights(final_levels)?;
    let mut paths = Vec::new();
    let mut mean_work = 0.;
    let mut log_sum = f64::NEG_INFINITY;
    for i in 0..n {
        for j in 0..n {
            let [x, y] = unitary[j * n + i];
            if x == 0. && y == 0. {
                continue;
            }
            let log_transition = 2. * x.hypot(y).ln();
            let log_forward = pi[i] + log_transition;
            let log_reverse = pf[j] + log_transition;
            let work_on = final_levels[j] - initial[i];
            paths.push(Path {
                initial: i,
                final_level: j,
                work_on,
                log_forward,
                log_reverse,
            });
            mean_work += log_forward.exp() * work_on;
            // Cancel each initial energy symbolically, then restore the
            // difference of origins only once, after the log-sum-exp.
            let term = log_transition + (ef - final_levels[j]) - zi;
            log_sum = log_sum.max(term) + (-(log_sum - term).abs()).exp().ln_1p();
        }
    }
    let delta_free_energy = (ef - ei) + (zi - zf);
    log_sum -= ef - ei;
    if ![mean_work, log_sum, delta_free_energy]
        .iter()
        .all(|x| x.is_finite())
    {
        return Err("unrepresentable work ledger");
    }
    Ok(Protocol {
        paths,
        delta_free_energy,
        mean_work,
        log_jarzynski: log_sum,
    })
}
