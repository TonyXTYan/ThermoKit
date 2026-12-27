use thermokit::quantum_gr::finite;
use thermokit::quantum_gr::stellar::{cold_fermi, MatterModel};
use thermokit::quantum_gr::{Model, Row, SIMD_AVAILABLE};

fn close(a: f64, b: f64) {
    assert!((a - b).abs() <= 1e-12 * (1. + b.abs()), "{a} vs {b}");
}

#[test]
fn complex_gibbs_and_dephasing() {
    let c = std::f64::consts::FRAC_1_SQRT_2;
    let basis = [[c, 0.], [c, 0.], [0., c], [0., -c]];
    let h = 3f64.ln() * 0.5;
    let row = Model::Gibbs
        .evaluate(&[h, h, 0., h, 0., 0., 0., 0.])
        .unwrap();
    let thermal = finite::gibbs(&[0., h * 2.], &basis).unwrap();
    for (a, b) in [
        (thermal.density[0][0], row[0]),
        (thermal.density[1][0], row[1]),
        (thermal.density[1][1], row[2]),
        (thermal.density[3][0], row[3]),
        (thermal.log_z, row[4]),
        (thermal.entropy, row[6]),
    ] {
        close(a, b);
    }
    close(row[2], -0.25);
    close(row[5], 0.625);
    close(thermal.measure(&basis).unwrap()[0], 0.75);
    let z = [[1., 0.], [0.; 2], [0.; 2], [1., 0.]];
    close(thermal.measure(&z).unwrap()[1], 0.5);
    assert!(thermal.entropy < 2f64.ln());
    let shifted = finite::gibbs(&[300., 300. + h * 2.], &basis).unwrap();
    close(shifted.entropy, thermal.entropy);
    close(shifted.log_z, thermal.log_z - 300.);
    assert!(finite::gibbs(&[0., 1.], &[[1., 0.]; 4]).is_err());
}

#[test]
fn unequal_marginals_keep_complex_orientation() {
    let zero = [0., 0.];
    let v = [[1., 0.], [0., 2.], zero, zero, zero, [0., 1.]];
    let a = finite::reduce(&v, 2, 3, true).unwrap();
    let b = finite::reduce(&v, 2, 3, false).unwrap();
    assert_eq!((a.len(), b.len()), (4, 9));
    close(a[0][0], 5. / 6.);
    close(a[3][0], 1. / 6.);
    close(b[1][1], -1. / 3.);
    close(b[3][1], 1. / 3.);
    close(b[8][0], 1. / 6.);
    assert!(finite::reduce(&v, 3, 3, false).is_err());
    assert!(finite::reduce(&[zero; 4], 2, 2, false).is_err());
}

#[test]
fn adjoint_transition_is_not_forward_replay() {
    let mut u = [[0.; 2]; 9];
    for j in 0..3 {
        u[((j + 1) % 3) * 3 + j] = [0., 1.];
    }
    let p = finite::work(&[0., 2f64.ln(), 3f64.ln()], &[0., 4f64.ln(), 5f64.ln()], &u).unwrap();
    close(p.log_jarzynski, -p.delta_free_energy);
    assert!(p.mean_work > p.delta_free_energy);
    assert_eq!(p.paths.len(), 3);
    for path in p.paths {
        assert_eq!((path.initial + 1) % 3, path.final_level);
        assert_eq!(u[path.initial * 3 + path.final_level], [0., 0.]);
        close(
            path.log_forward - path.log_reverse,
            path.work_on - p.delta_free_energy,
        );
    }
    let c = std::f64::consts::FRAC_1_SQRT_2;
    let drive = [[c, 0.], [c, 0.], [c, 0.], [-c, 0.]];
    for gap in [3f64.ln(), 1000.] {
        let p = finite::work(&[0., gap], &[0., 2f64.ln()], &drive).unwrap();
        close(p.log_jarzynski.exp(), 1.5 / (1. + (-gap).exp()));
    }
}

#[test]
fn scalar_tail_and_domain() {
    let mut input = Vec::<Row>::new();
    for n in 0..=257 {
        let mut scalar = vec![[0.; 8]; n];
        let mut paired = scalar.clone();
        assert_eq!(Model::Tolman.batch(&input, &mut scalar, false), Ok(0));
        if SIMD_AVAILABLE {
            assert_eq!(Model::Tolman.batch(&input, &mut paired, true), Ok(n & !1));
            assert_eq!(scalar, paired);
        }
        input.push([1., 3. + n as f64, 8., 300., 50., 60., 3., -2.]);
    }
    assert!(Model::Tolman.batch(&input, &mut [], false).is_err());
    for m in Model::ALL {
        for x in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
            assert!(m.evaluate(&[x; 8]).is_err());
        }
    }
    assert!(Model::Interior
        .evaluate(&[8. / 9., 0., 0., 0., 0., 0., 0., 0.])
        .is_err());
    assert!(Model::Damping
        .evaluate(&[0., 1e-200, 0., 0.5, 0.5, 0., 0., 0.])
        .is_err());
}

#[test]
fn pressure_and_surface_of_uniform_stars() {
    for compact in [0.005, 0.1, 5. / 9., 0.8, 0.88] {
        let p = Model::Interior
            .evaluate(&[compact, 0., 0., 0., 0., 0., 0., 0.])
            .unwrap()[2];
        let star = MatterModel::Uniform {
            central_pressure: p,
        };
        let radius = (3. * compact / (8. * std::f64::consts::PI)).sqrt();
        let mass = 0.5 * compact * radius;
        let coarse = star.surface(1e-6).unwrap();
        let fine = star.surface(1e-11).unwrap();
        assert!((fine.radius / radius - 1.).abs() < 1e-8);
        assert!((fine.mass / mass - 1.).abs() < 1e-8);
        assert!((fine.mass / mass - 1.).abs() <= (coarse.mass / mass - 1.).abs() + 1e-12);
    }
}

#[test]
fn cold_matter_against_momentum_quadrature_and_radial_integration() {
    // Regenerate these independent checks with oracle/quantum_gr/stellar.py.
    let rows = include_str!("../../oracle/quantum_gr/stellar.csv");
    assert_eq!(rows.lines().count(), 7);
    for line in rows.lines() {
        let (kind, values) = line.split_once(',').unwrap();
        let [x, a, b]: [f64; 3] = values
            .split(',')
            .map(|v| v.parse().unwrap())
            .collect::<Vec<_>>()
            .try_into()
            .unwrap();
        match kind {
            "gas" => {
                let m = cold_fermi(x).unwrap();
                close(m.energy / a, 1.);
                close(m.pressure / b, 1.);
            }
            "surface" => {
                let star = MatterModel::Fermi {
                    central_momentum: x,
                };
                let coarse = star.surface(1e-6).unwrap();
                let fine = star.surface(1e-11).unwrap();
                assert!((fine.radius / a - 1.).abs() < 1e-8, "{fine:?}");
                assert!((fine.mass / b - 1.).abs() < 1e-8, "{fine:?}");
                assert!((fine.mass / b - 1.).abs() < (coarse.mass / b - 1.).abs());
            }
            _ => panic!("unknown stellar reference"),
        }
    }
}

#[test]
fn separated_energy_scales_and_rare_paths() {
    let identity = [[1., 0.], [0.; 2], [0.; 2], [1., 0.]];
    let singular = Model::Gibbs
        .evaluate(&[6.4e17, 3.6e17, 4.8e17, 0., 0., 0., 0., 0.])
        .unwrap();
    close(singular[4], 0.);
    close(singular[7], 0.);
    let product = Model::Reduction
        .evaluate(&[1., 0., 0., 0., 0., 0., 1e-8, 0.])
        .unwrap();
    close(product[7] / ((1.0 - 1e-16_f64.ln()) * 1e-16), 1.);
    for gap in [40., 1e16, 1e17] {
        let p = finite::work(&[0., gap], &[0., 1.], &identity).unwrap();
        close(p.log_jarzynski, -p.delta_free_energy);
        let row = Model::Gibbs
            .evaluate(&[gap, 1., 0., 0., 0., 0., 0., 0.])
            .unwrap();
        close(row[4], -1.);
        close(row[7], 1.);
        if gap == 40. {
            close(row[0] / (1.0_f64 - gap).exp(), 1.);
            let small = finite::gibbs(&[gap, 0.], &identity).unwrap();
            close(small.log_z / (-gap).exp(), 1.);
        }
    }
    let p = finite::work(&[1e16, 1e16 + 2.], &[1e16, 1e16 + 6.], &identity).unwrap();
    close(
        p.delta_free_energy,
        (-2.0_f64).exp().ln_1p() - (-6.0_f64).exp().ln_1p(),
    );
    close(p.log_jarzynski, -p.delta_free_energy);
}

#[test]
fn small_signals_survive_large_multipliers() {
    let p = Model::Otto
        .evaluate(&[2., 1., 3., 1., f64::from_bits(1), 0., 0., 0.])
        .unwrap();
    close(p[0], 1. / (1. + (2.0_f64 / 3.).exp()));
    assert_eq!(p[0], p[1]);
    let q = Model::Erasure
        .evaluate(&[0.99999, 0.00001, 1e5, 0., 0., 0., 0., 0.])
        .unwrap();
    assert!(q[3].abs() < 1e-10);
    let q = Model::Erasure
        .evaluate(&[0.5, 0.49999999, 1e8, 0., 0., 0., 0., 0.])
        .unwrap();
    close(q[3] / (2e8 * (0.5_f64 - 0.49999999).powi(2)), 1.);
    let r = Model::Transfer
        .evaluate(&[1., 300., 1e-100, 0., 0., 0., 0., 0.])
        .unwrap();
    close(
        r[2] / (2. * 1.380649e-23 * 300. * 1e-200 / 299792458_f64.powi(2)),
        1.,
    );
}
