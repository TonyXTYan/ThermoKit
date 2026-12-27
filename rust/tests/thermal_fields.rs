//! Cross-model tests for batch selectors 15–31, in natural units.
use std::f64::consts::{LN_2, PI, TAU};
use thermokit::quantum_gr::{Model, Row, SIMD_AVAILABLE};
use Model::*;

fn input(args: &[f64]) -> Row {
    let mut row = [0.; 8];
    row[..args.len()].copy_from_slice(args);
    row
}

fn calc(model: Model, args: &[f64]) -> Row {
    assert_eq!(model.shape().0, args.len());
    let result = model.evaluate(&input(args)).unwrap();
    assert!(result[model.shape().1..].iter().all(|&x| x == 0.));
    result
}

fn close(x: f64, y: f64) {
    assert!((x - y).abs() <= 1e-12 * (1. + y.abs()), "{x} vs {y}");
}

fn relative(x: f64, y: f64) {
    assert!((x / y - 1.).abs() < 1e-11, "{x} vs {y}");
}

#[test]
fn thermal_lines_measure_the_detector_temperature() {
    // Unit Unruh temperature, βΔ = log 2. The upward rate samples
    // the bath's negative-frequency line.
    let p = 0.85;
    let probe = calc(Detector, &[TAU, LN_2, 0.7, 1.3, p]);
    let clock = calc(Rindler, &[1. / TAU, 0.9, 1.3 * TAU / 0.9, LN_2]);
    let rates = calc(DetailedBalance, &[1., LN_2, probe[2], p]);
    let response = calc(Response, &[1., 2., 0.3, LN_2]);
    let strip = calc(Kms, &[1., LN_2, PI / (2. * LN_2), 0.5]);
    close(clock[2], 1.);
    close(clock[6], 1.3);
    close(clock[7], 1. / 3.);
    close(probe[3], clock[7]);
    close(probe[0], rates[1]);
    close(probe[1], rates[2]);
    close(probe[1] / probe[0], 2.);
    close(response[2] / response[3], probe[1] / probe[0]);
    close(strip[1], (probe[1] - probe[0]) / probe[2]);
    close(strip[3], 0.);
    close(strip[5], -strip[1]);
    let state = calc(MasterEquation, &[1., LN_2, probe[2], clock[6], p, 0., 0.]);
    close(state[0], probe[4]);
    close(state[3], probe[5]);
    assert!(state[3] < 0. && rates[7] > 0.);
}

#[test]
fn master_equation_composes_and_agrees_with_damping() {
    let evolve = |p, x, y, t| calc(MasterEquation, &[1.4, 1.1, 0.6, t, p, x, y]);
    let a = evolve(0.4, 0.2, -0.3, 0.35);
    let b = evolve(a[0], a[1], a[2], 0.75);
    let total = evolve(0.4, 0.2, -0.3, 1.1);
    for i in [0, 1, 2, 4, 5, 6] {
        close(total[i], b[i]);
    }
    close(total[3], a[3] + b[3]);
    let q = calc(DetailedBalance, &[1.4, 1.1, 0.6, 0.4])[0];
    let old = calc(Damping, &[0.4, 0.2, -0.3, q, (-0.66_f64).exp()]);
    let (s, c) = 1.21_f64.sin_cos();
    close(total[0], old[0]);
    close(total[1], c * old[1] - s * old[2]);
    close(total[2], c * old[2] + s * old[1]);
    close(total[3], 1.1 * old[5]);
    close(total[4], old[3]);
}

#[test]
fn observer_changes_compose_on_the_mass_shell() {
    for (m, x, pt) in [(0., 1., 0.), (0., -2., 0.), (1., -0.2, 1.5)] {
        let a = calc(Distribution, &[m, x, pt, 0.8, 1.1, 0.5, -0.4]);
        let b = calc(Distribution, &[m, a[2], pt, -0.3, -0.6, 0.5, -0.4]);
        let c = calc(Distribution, &[m, x, pt, 0.8, 0.5, 0.5, -0.4]);
        for i in [1, 2, 3, 4, 6, 7] {
            close(b[i], c[i]);
        }
        close(a[5] * b[5], c[5]);
        close(a[1], a[2].hypot(pt).hypot(m));
    }
}

#[test]
fn exact_four_beam_flow_conserves_energy_and_loses_affinity() {
    let evolve = |f: &[f64], t| calc(Collision, &[f[0], f[1], f[2], f[3], 0.3, t, 3., 4.]);
    let mut state = [4., 2., 3., 1.];
    let final_state = evolve(&state, 2.);
    let mut prev = f64::INFINITY;
    let mut transfer = 0.;
    for _ in 0..8 {
        let next = evolve(&state, 0.25);
        close(next[6], 50.);
        close(next[0] - next[1], 2.);
        close(next[2] - next[3], 2.);
        assert!(0. < next[5] && next[5] < prev);
        prev = next[5];
        transfer += next[7];
        state.copy_from_slice(&next[..4]);
    }
    for i in 0..4 {
        close(final_state[i], state[i]);
    }
    close(final_state[7], transfer);
}

#[test]
fn massless_moments_recover_blackbody_and_fermi_factors() {
    // Simpson quadrature over p/T in [0,48]. At the zero endpoint both
    // densities vanish by continuity, while the Bose occupation diverges.
    let n = 16384;
    let h = 48. / n as f64;
    let gas = calc(PhotonGas, &[1., 2.]);
    for (species, number, energy) in [(1., 1., 1.), (-1., 0.75, 0.875)] {
        let rows: Vec<Row> = (1..=n)
            .map(|i| input(&[0., i as f64 * h, 1., 0., species]))
            .collect();
        let mut out = vec![[0.; 8]; n];
        let packed = QuantumGas.batch(&rows, &mut out, SIMD_AVAILABLE).unwrap();
        assert_eq!(packed, if SIMD_AVAILABLE { n } else { 0 });
        let moment = |k: usize| {
            2. * h / 3.
                * out
                    .iter()
                    .enumerate()
                    .map(|(i, y)| {
                        let weight = if i + 1 == n {
                            1.
                        } else if i % 2 == 0 {
                            4.
                        } else {
                            2.
                        };
                        weight * y[k]
                    })
                    .sum::<f64>()
        };
        close(moment(5), number * gas[0]);
        close(moment(6), energy * gas[1]);
        close(moment(7), energy * gas[2]);
        let lab = calc(StressEnergy, &[moment(5), moment(6), moment(7), 1.7]);
        close(lab[6], 0.);
        close(lab[7], 4. / 3. * moment(6).powi(2));
    }
}

#[test]
fn thermal_green_functions_obey_their_boundary_conditions() {
    let b = 1.7;
    let a = calc(Propagator, &[b, 2., -0.8, 0.]);
    let z = calc(Propagator, &[b, 2., -0.8, b]);
    close(a[0], z[0]);
    close(z[1] - a[1], 1.);
    close(z[2] + a[2], -1.);
    close(z[2], -a[5]);
    for n in [0., 1., 2., 6.] {
        let even = calc(Matsubara, &[b, 2., -0.8, n]);
        let rev = calc(Matsubara, &[b, 2., -0.8, -n - 1.]);
        close(even[1], -rev[1]);
        close(even[3], rev[3]);
        close(even[4], -rev[4]);
        close(even[1] - even[0], PI / b);
    }
}

#[test]
fn vacuum_subtraction_matches_accelerated_thermometer() {
    for a in [0., 1., TAU, 10.] {
        let vacuum = calc(Vacuum, &[a, 1e-60]);
        let t = calc(Detector, &[a, 2., 0.3, 0., 0.2])[6];
        close(vacuum[5], t * t / 12.);
        if a > 0. {
            let zero = calc(Detector, &[a, 0., 0.3, 0.5, 0.2]);
            close(zero[0], zero[1]);
            close(zero[2], 0.09 * t / PI);
        }
    }
}

#[test]
fn static_horizon_and_prescribed_radiative_loss() {
    let m = 2.;
    let alpha = 1. / (15360. * PI);
    let static_hole = calc(Hawking, &[m, 4. * m, 0.05]);
    let clocks = calc(
        Tolman,
        &[
            m,
            4. * m,
            8. * m,
            static_hole[1],
            static_hole[6],
            0.1,
            0.,
            0.,
        ],
    );
    close(clocks[0], static_hole[3]);
    close(static_hole[5] / static_hole[3], 0.25);
    let initial = calc(AreaLaw, &[m, -1.]);
    let radiation = calc(PhotonGas, &[static_hole[1], 0.]);
    let start = calc(Evaporation, &[m, 1., alpha, 0.]);
    let end = calc(Evaporation, &[m, 1., alpha, 1.]);
    relative(start[4], initial[0] * radiation[7]);
    close(start[3], static_hole[1]);
    close(end[2], 1.);
    close(end[5], 1.);
    close(end[6], initial[5]);
    close(end[3], 2. * start[3]);
    close(end[4], 4. * start[4]);
    close(end[7], 0.);
    assert!(initial[3] < 0.);
}

#[test]
fn resolved_residuals_survive_a_large_rate_or_gap() {
    // At the exact dyadic inputs, evaluating J = Γ/(1+exp(βΔ)) − Γp
    // and Q = Δ(q−p)(1−exp(−Γt)) at 360 digits gives these residuals.
    // Both pairs of separately rounded end values coincide.
    let balance = calc(
        DetailedBalance,
        &[
            3.564749970188775e-15,
            6.734735903268725e16,
            1.2365681679269216e121,
            5.4463118798854495e-105,
        ],
    );
    relative(balance[5], -0.0009424932680274336);
    relative(balance[7], 1.318973116445316e-23);
    let probe = calc(
        Detector,
        &[
            116924307368561.66,
            4909225606111555.,
            1e-6,
            2.,
            2.689162843584575e-115,
        ],
    );
    relative(probe[5], 1.0448164401475524e-118);
    let edge = calc(QuantumGas, &[1e-20, 1., 1e-40, 1., -1.]);
    relative(edge[1], 1. / (1. + 0.5_f64.exp()));
    let rest = calc(
        Distribution,
        &[1., 0.2526123168081683, 0., 0.25, 0., 2e34, 1.],
    );
    relative(rest[7], 0.7485742653467341);
}

#[test]
fn scale_separated_endpoints_and_small_spectral_tails() {
    // These are limits of representable ratios. The mass cubes, spectral
    // occupations and twice the time can lie outside the floating range.
    for (m, alpha) in [(1e104, 1e50), (1e-110, 1e-220)] {
        let out = calc(Evaporation, &[m, 0.1 * m, alpha, 0.25]);
        relative(out[0] / m * (alpha / m) / m, 0.999 / 3.);
        relative(out[2] / m, 0.75025_f64.cbrt());
    }
    // Compute rates before scaling by an exponentially small population.
    // Fix the rounded exp(−681) input independently of the host libm.
    let p = 1.7597777562830093e-296;
    let flux = calc(DetailedBalance, &[681., 1., 1e308, p]);
    let initial = calc(MasterEquation, &[681., 1., 1e308, 0., p, 0., 0.]);
    relative(flux[5], 0.00011773131810206188);
    relative(flux[5], initial[6]);
    let tail = calc(MasterEquation, &[1300., 1., 1e308, 0., 0., 0., 0.]);
    let half = (-650_f64).exp();
    relative(tail[6], (1e308 * half) * half);
    let slow = calc(MasterEquation, &[1., 1., 1e300, 7.5e-298, 0.8, 0., 0.]);
    relative(slow[6], -1.0099061137050629e-26);
    // Scaling the gap and acceleration together leaves Δ/T unchanged.
    let fast = calc(Detector, &[1e308, 1e308, 1e-154, 1., 0.00185]);
    let normal = calc(Detector, &[1., 1., 1., 1., 0.00185]);
    relative(fast[5] / 1e308, normal[5]);
    let end = calc(Propagator, &[1e308, 1e-308, 1e-308, 1e308]);
    close(end[1], 0.5);
    let edge = calc(Kms, &[1e308, 1e-308, 1e308, 1e308]);
    close(edge[3], edge[5]);
    let photon = calc(PhotonGas, &[1e10, 7.5e12]);
    let single = calc(QuantumGas, &[0., 7.5e12, 1e10, 0., 1.]);
    relative(photon[6], 8.128728481533336e-289);
    relative(single[6], photon[6] / 2.);
    relative(single[7], single[6] / 3.);
}

#[test]
fn every_selector_validates_the_whole_batch_before_writing() {
    let inputs: [&[f64]; 17] = [
        &[1., 1., 1., 0.],
        &[1., 1., 1., 0.5],
        &[1., 1., 1., 1., 0.5, 0., 0.],
        &[1., 1., 1., 0.],
        &[1., 0., 0., 0., 1., 1., 0.],
        &[1., 3., 1., 0.],
        &[1., 2., 3., 4., 1., 0., 0., 1.],
        &[1., 1., 1., 0., -1.],
        &[1., 1., 0., 0.],
        &[1., 1., 0., -1.],
        &[1., 0.],
        &[1., 0.2],
        &[1., 1., 1., 0., 0.],
        &[1., 1., 0., 0.],
        &[1., 3., 1.],
        &[1., 0.],
        &[2., 1., 1., 1.],
    ];
    for (offset, args) in inputs.iter().enumerate() {
        let model = Model::from_code(15 + offset).unwrap();
        let mut rows = [input(args); 3];
        let mut values = [[0.; 8]; 3];
        let scalar = calc(model, args);
        let packed = model.batch(&rows, &mut values, SIMD_AVAILABLE).unwrap();
        assert_eq!(packed, if SIMD_AVAILABLE { 2 } else { 0 });
        assert_eq!(values, [scalar; 3]);
        for i in 0..8 {
            rows[2][i] = if i >= args.len() { 1. } else { f64::NAN };
            let untouched = [[42.; 8]; 3];
            let mut dst = untouched;
            assert!(model.batch(&rows, &mut dst, SIMD_AVAILABLE).is_err());
            assert_eq!(dst, untouched);
            rows[2] = rows[0];
        }
    }
    assert!(Model::from_code(32).is_none());
}
