use std::f64::consts::{FRAC_PI_2, LN_2};
use thermokit::quantum_gr::finite::{correlation, spectral_lines, Complex};
use thermokit::quantum_gr::{Model, SIMD_AVAILABLE};

const ZERO: Complex = [0.; 2];
const ONE: Complex = [1., 0.];
const FLIP: [Complex; 4] = [ZERO, ONE, ONE, ZERO];

fn close(x: f64, y: f64) {
    assert!((x - y).abs() <= 2e-13 * y.abs().max(1e-300), "{x} vs {y}");
}

fn check(z: Complex, expected: Complex) {
    close(z[0], expected[0]);
    close(z[1], expected[1]);
}

#[test]
fn arbitrary_complex_operators_and_reversed_order() {
    let levels = [0., 1.];
    let beta = 2. * LN_2;
    let a = [[1., 2.], [2., -1.], [1., 3.], [-1., 0.]];
    let b = [[1., 1.], [4., 0.], [0., 1.], [-1., 1.]];
    // Gibbs probabilities (4,1)/5. The diagonal gives (−3+11i)/5.
    // Before thermal weighting, the rotating terms are −2+i and 12−4i.
    for (tau, expected) in [(0., [0.2, 2.2]), (LN_2, [3.4, 1.]), (beta, [8.6, -0.8])] {
        check(
            correlation(&levels, beta, &a, &b, FRAC_PI_2, tau).unwrap(),
            expected,
        );
    }
    for tau in [0., 0.1, 0.9, beta] {
        let f = correlation(&levels, beta, &a, &b, -0.7, tau).unwrap();
        check(
            f,
            correlation(&levels, beta, &b, &a, 0.7, beta - tau).unwrap(),
        );
        check(
            f,
            correlation(&[1e15, 1e15 + 1.], beta, &a, &b, -0.7, tau).unwrap(),
        );
    }
}

#[test]
fn degeneracies_sum_rule_and_fluctuation_dissipation() {
    let e = [1., 0., 1., 2.];
    #[rustfmt::skip]
    let a = [
        ONE,       [1., 1.],  [1., 2.], [2., -1.],
        [1., -1.], [-2., 0.], [0., 2.], [-3., 0.],
        [1., -2.], [0., -2.], ZERO,     ONE,
        [2., 1.],  [-3., 0.], ONE,      [3., 0.],
    ];
    let lines = spectral_lines(&e, LN_2, &a).unwrap();
    // p = (2,4,2,1)/9. The two transitions within the E = 1 block
    // contribute 20/9 to the elastic line, in addition to the diagonal 27/9.
    assert_eq!(lines.len(), 5);
    let mut reconstructed = ZERO;
    for (k, line) in lines.iter().enumerate() {
        assert_eq!(line.omega, k as f64 - 2.);
        close(line.weight, [1., 2., 47. / 9., 4., 4.][k]);
        let reverse = lines[4 - k].weight;
        close(reverse, (-LN_2 * line.omega).exp() * line.weight);
        close(line.noise, (line.weight + reverse) / 2.);
        close(line.loss, (line.weight - reverse) / 2.);
        close(line.loss, line.noise * (0.5 * LN_2 * line.omega).tanh());
        let (s, c) = (line.omega * 0.3).sin_cos();
        let w = line.weight * (-line.omega * 0.2).exp();
        reconstructed[0] += w * c;
        reconstructed[1] += w * s;
    }
    check(
        correlation(&e, LN_2, &a, &a, 0.3, 0.2).unwrap(),
        reconstructed,
    );
    // diag(A²) = (13,19,10,24).
    close(lines.iter().map(|l| l.weight).sum(), 146. / 9.);
    check(
        correlation(&e, LN_2, &a, &a, 0., 0.).unwrap(),
        [146. / 9., 0.],
    );
    assert_eq!(
        lines,
        spectral_lines(&e.map(|x| x - 1e15), LN_2, &a).unwrap()
    );
}

#[test]
fn qubit_batch_and_oscillator_thermal_ratios() {
    let rows = [
        [1.3, 1.6, -0.4, 0.15, 0., 0., 0., 0.],
        [1., 1.1, 1e16, 0., 0., 0., 0., 0.],
        [100., 2., -5., 50., 0., 0., 0., 0.],
        [1e-20, 1., 2., 0., 0., 0., 0., 0.],
        [1., 0., 3., 0.9, 0., 0., 0., 0.],
    ];
    let mut kms = [[0.; 8]; 5];
    Model::Kms.batch(&rows, &mut kms, SIMD_AVAILABLE).unwrap();
    for ([beta, gap, time, tau, ..], y) in rows.into_iter().zip(kms) {
        let levels = [0., gap];
        for (k, t) in [0., tau, beta].into_iter().enumerate() {
            check(
                correlation(&levels, beta, &FLIP, &FLIP, time, t).unwrap(),
                [y[2 * k], y[2 * k + 1]],
            );
        }
        let lines = spectral_lines(&levels, beta, &FLIP).unwrap();
        if gap == 0. {
            assert_eq!(lines.len(), 1);
            assert_eq!(lines[0].omega, 0.);
            close(lines[0].noise, 1.);
            assert_eq!(lines[0].loss, 0.);
            continue;
        }
        assert_eq!(lines.len(), 3);
        assert_eq!(lines[1].weight, 0.);
        let rates = Model::DetailedBalance
            .evaluate(&[beta, gap, 3., 0.3, 0., 0., 0., 0.])
            .unwrap();
        close(3. * lines[0].weight, rates[1]);
        close(3. * lines[2].weight, rates[2]);
        // Line weights and oscillator densities have distinct units.
        // Detailed balance and FDT give the same dimensionless ratios.
        let response = Model::Response
            .evaluate(&[beta, 2., 1., gap, 0., 0., 0., 0.])
            .unwrap();
        close(lines[0].weight / lines[2].weight, response[3] / response[2]);
        close(lines[2].loss / lines[2].noise, response[1] / response[4]);
    }
}

#[test]
fn cold_strip_and_small_asymmetry() {
    let a = [ZERO, ZERO, ONE, ZERO];
    let b = [ZERO, ONE, ZERO, ZERO];
    for beta in [1e3, 1e308] {
        check(correlation(&[0., 2.], beta, &a, &b, 0., beta).unwrap(), ONE);
        check(correlation(&[0., 2.], beta, &a, &b, 0., 0.).unwrap(), ZERO);
    }
    let large = [ZERO, ZERO, ZERO, [1e250, 0.]];
    // Neither exp(−1000) nor 10^500 is representable on its own.
    let expected = (500. * 10_f64.ln() - 1000.).exp();
    close(
        spectral_lines(&[0., 1.], 1000., &large).unwrap()[1].weight,
        expected,
    );
    check(
        correlation(&[0., 1.], 1000., &large, &large, 0., 0.).unwrap(),
        [expected, 0.],
    );
    let small = [ZERO, ZERO, ZERO, [1e-300, 0.]];
    let large = [ZERO, ZERO, ZERO, [1e300, 0.]];
    check(
        correlation(&[0., 1.], 200., &small, &large, 0., 0.).unwrap(),
        [(-200_f64).exp(), 0.],
    );
    let tau = 0.5 - f64::EPSILON / 4.;
    let z = correlation(&[0., 1.], 1., &FLIP, &FLIP, FRAC_PI_2, tau).unwrap();
    close(z[1], (0.5 - tau).sinh() / 0.5_f64.cosh());
    let lines = spectral_lines(&[0., 1.], 1e-25, &FLIP).unwrap();
    assert_eq!(lines[0].weight, lines[2].weight);
    close(lines[2].loss, 0.25e-25);
}

#[test]
fn trace_keeps_the_first_thermal_correction() {
    let beta: f64 = 1e-18;
    let identity = [ONE, ZERO, ZERO, ONE];
    for scale in [1., 1e18] {
        let a = [[scale, 0.], ZERO, ZERO, [-scale, 0.]];
        check(
            correlation(&[0., 1.], beta, &a, &identity, 0., 0.).unwrap(),
            [scale * (beta / 2.).tanh(), 0.],
        );
    }
    // Two upward transitions with opposite amplitudes give p₀ − p₁.
    let a = [ZERO, ONE, ZERO, ZERO, ZERO, [-1., 0.], ZERO, ZERO, ZERO];
    let b = [ZERO, ZERO, ZERO, ONE, ZERO, ZERO, ZERO, ONE, ZERO];
    check(
        correlation(&[0., 1., 2.], beta, &a, &b, 0., 0.).unwrap(),
        [beta / 3., 0.],
    );
    // Even after division by Z, the unattenuated product can overflow.
    let a = [ZERO, ZERO, ZERO, [f64::MAX, 0.]];
    let b = [ZERO, ZERO, ZERO, [2., 0.]];
    let [re, _] = correlation(&[0., 1.], 0.4, &a, &b, 0., 0.).unwrap();
    close(re / f64::MAX, 2. / (1. + 0.4_f64.exp()));
    let large = [1.65e308, 0.];
    let a = [large, ZERO, ZERO, large];
    check(
        correlation(&[0., 1.], 0.4, &a, &identity, 0., 0.).unwrap(),
        large,
    );
}

#[test]
fn long_time_resolves_the_low_part_of_a_gap() {
    // The gap rounds to one but the phase is t − 1, with an exactly
    // representable time t = 2^54. Only the upward transition contributes.
    let time = 2_f64.powi(54);
    let levels = [1. / time, 1.];
    let a = [ZERO, ONE, ZERO, ZERO];
    let b = [ZERO, ZERO, ONE, ZERO];
    let (s, c) = time.sin_cos();
    let (u, v) = 1_f64.sin_cos();
    let expected = [c * v + s * u, s * v - c * u];
    check(
        correlation(&levels, 100., &a, &b, time, 0.).unwrap(),
        expected,
    );
    check(
        correlation(&levels, 100., &b, &a, -time, 100.).unwrap(),
        expected,
    );
}

#[test]
fn diagonal_traces_retain_small_terms_and_need_no_rotation() {
    // In the degenerate case the uniform trace contains a small remainder.
    // With distinct levels the off-diagonal phase products can overflow.
    let a = [
        [1e18, 0.],
        ZERO,
        ZERO,
        ZERO,
        ONE,
        ZERO,
        ZERO,
        ZERO,
        [-1e18, 0.],
    ];
    let b = [ONE, ZERO, ZERO, ZERO, ONE, ZERO, ZERO, ZERO, ONE];
    // (1 + 2 exp(−β) − 3 exp(−2β))/Z = 4β/3 + O(β²).
    let trace_free = [ONE, ZERO, ZERO, ZERO, [2., 0.], ZERO, ZERO, ZERO, [-3., 0.]];
    let beta = 1e-25;
    let tiny = correlation(&[0., 1., 2.], beta, &trace_free, &b, 0., 0.).unwrap();
    check([tiny[0] / beta, tiny[1] / beta], [4. / 3., 0.]);
    check(
        correlation(&[0.; 3], 1., &a, &b, 0., 0.).unwrap(),
        [1. / 3., 0.],
    );
    check(
        correlation(&[0., 2., 4.], 1., &b, &b, f64::MAX, 0.).unwrap(),
        ONE,
    );
}

#[test]
fn invalid_arguments_and_numeric_range() {
    for beta in [0., -1., f64::NAN, f64::INFINITY] {
        assert!(spectral_lines(&[1.], beta, &[ONE]).is_err());
    }
    assert!(spectral_lines(&[], 1., &[]).is_err());
    assert!(spectral_lines(&[0., f64::NAN], 1., &FLIP).is_err());
    assert!(spectral_lines(&[-f64::MAX, f64::MAX], 1., &FLIP).is_err());
    assert!(spectral_lines(&[0.], 1., &[[1., 1e-30]]).is_err());
    assert!(spectral_lines(&[0.], 1., &[[1e300, 0.]]).is_err());
    let e = [0., 2.];
    assert!(spectral_lines(&e, 1., &[ZERO, [0., 1.], [0., 1.], ZERO]).is_err());
    for bad in [&FLIP[..3], &[ZERO, ONE, [0., f64::INFINITY], ZERO]] {
        assert!(spectral_lines(&e, 1., bad).is_err());
        assert!(correlation(&e, 1., bad, &FLIP, 0., 0.).is_err());
        assert!(correlation(&e, 1., &FLIP, bad, 0., 0.).is_err());
    }
    for tau in [-0.1, 1.1, f64::NAN] {
        assert!(correlation(&e, 1., &FLIP, &FLIP, 0., tau).is_err());
    }
    for time in [f64::MAX, f64::NAN, f64::INFINITY] {
        assert!(correlation(&e, 1., &FLIP, &FLIP, time, 0.).is_err());
    }
}
