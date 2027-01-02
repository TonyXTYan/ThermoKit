use thermokit::cycles::Ignition::*;
use thermokit::gas::{Dimension::*, Equation::*};
use thermokit::{cycles, evaluate, flow, gas, statistics, steam};

fn near(x: f64, expected: f64, tol: f64) {
    assert!(
        (x - expected).abs() <= tol,
        "got {x}, expected {expected} within {tol}"
    );
}

#[test]
fn checked_reference_triples() {
    let mut seen = [false; 42];
    for (i, line) in include_str!("../../oracle/models.csv")
        .lines()
        .enumerate()
        .skip(1)
    {
        let mut fields = line.split(',');
        let id: u32 = fields.next().unwrap().parse().unwrap();
        let numbers: Vec<f64> = fields.map(|v| v.parse().unwrap()).collect();
        assert_eq!(numbers.len(), 10);
        let result = evaluate(id, numbers[..7].try_into().unwrap()).unwrap();
        for (x, y) in result.iter().zip(&numbers[7..]) {
            let err = (x - y).abs() / y.abs().max(1.0);
            assert!(err <= 2e-11, "line {} got {x}, expected {y}", i + 1);
        }
        seen[id as usize - 1] = true;
    }
    assert!(seen.into_iter().all(|x| x));
}

#[test]
fn invalid_values_and_fractional_selectors_are_rejected() {
    for id in 1..=42 {
        assert!(evaluate(id, [f64::NAN; 7]).is_err());
        assert!(evaluate(id, [f64::INFINITY; 7]).is_err());
    }
    for id in [0, 43, u32::MAX] {
        assert!(evaluate(id, [0.0; 7]).is_err());
    }
    for (id, p) in [
        (16, [2.5, 4., 1., 0., 0., 0., 0.]),
        (38, [900., 0., 0., 0., 0., 0., 0.]),
        (39, [600., 300., 4., 40., 1.5, 10., 0.]),
        (39, [600., 300., 4., 40., 1001., 10., 0.]),
        (17, [10., 1., 0., 0., 0., 0., 0.]),
        (18, [300., 100., 1.5, 0., 0., 0., 0.]),
        (19, [300., 0., 1., 1., 0., 0., 0.]),
        (20, [1., 1., 3., 0., 0., 0., 0.]),
        (21, [0.; 7]),
        (22, [300., -1., 0., 0., 0., 0., 0.]),
        (23, [1., 0.3, 1., 0., 0., 0., 0.]),
        (24, [0.5, -2., 1.5, 0., 0., 0., 0.]),
        (24, [0.5, -2., 5., 0., 0., 0., 0.]),
        (24, [0.5, -0.9, 1., 0., 0., 0., 0.]),
        (24, [0.1, -2., 1., 0., 0., 0., 0.]),
        (25, [1., 0.51, 0., 0., 0., 0., 0.]),
        (26, [3., 1., 1.5, 0., 0., 0., 0.]),
        (26, [3., 1., 13., 0., 0., 0., 0.]),
        (27, [80.5, 0.5, 0.05, 0., 1.5, 2., 0.]),
        (27, [80., 0.2, 0.2, 0., 1.5, 2., 0.]),
        (27, [80., 0.5, 0.05, -0.1, 1.5, 2., 0.]),
        (27, [80., 0.5, 0.05, 1., 0.9, 2., 0.]),
        (27, [80., 0.5, 0.05, 1., 1.5, 4., 0.]),
        (1, [1., 300., 24., 3., 1.1, 0., 0.]),
        (2, [1., 300., 24., 2.5, 2., 2., 0.]),
        (3, [1., 600., 300., 2., 10., 0.1, 3.]),
        (4, [-1., 10., 700., 0., 0., 0., 0.]),
        (5, [2., 10., 700., 8., 54., 0., 0.]),
        (6, [900., 300., 2., 101., 0., 0., 0.]),
        (7, [10., 85., 90., 0.5, 3.2, 0., 0.]),
        (8, [0., 0.99, 0., 0., 0., 0., 0.]),
        (9, [2., 800., 101., 0., 0., 0., 0.]),
        (10, [2.1, 10., 5., 0., 0., 0., 0.]),
        (11, [100., 100., 2500., 2000., 0., 0., 0.]),
        (12, [300., 300., 250., 0., 0., 0., 0.]),
        (13, [300., 1., 50., 50., 0., 0., 0.]),
        (14, [900., 300., 90., 361., 0., 0., 0.]),
        (15, [300., 600., 2., 1., 1.01, 2., 0.]),
        (15, [300., 600., 2., 1., 1., 2.5, 0.]),
        (15, [300., 600., 2., 1., 1., 4., 0.]),
        (30, [499., 300., 90., 80., 20., 100., 120.]),
        (30, [900., 300., 90., 80., 20., 100., 0.]),
        (31, [360., 293., 59., 80., 20., 100., 10.]),
        (32, [550., 305., 90., 80., 101., 100., 60.]),
        (34, [4., 1400., 310., 100., 10., 0., 0.]),
        (34, [1., 700., 310., 100., 20., 0., 0.]),
        (33, [300., 12., 24., 0., 3., 0., 0.]),
        (33, [300., 12., 24., 600., 2.5, 0., 0.]),
        (33, [300., 1., 24., 600., 3., 900., 1.2]),
        (34, [300., 12., 24., 2.5, 0., 0., 0.]),
        (34, [300., 12., 4.8, 3., 0., 0., 0.]),
        (34, [300., 12., 1., 3., 900., 1.2, 0.]),
        (35, [300., 12., 24., -1., 4., 300., 3.]),
        (35, [300., 12., 24., 1., 4., 0., 3.]),
        (36, [600., 300., 1., 2., 0., 10., 3.]),
        (36, [600., 300., 1., 2., 0.8, -1., 3.]),
        (36, [600., 300., 1., 2., 0.8, 10., 2.5]),
        (37, [1.5, 300., 3., 0., 0., 0., 0.]),
        (37, [3., 300., 3., 0., 0., 0., 0.]),
        (37, [2., 20., 3., 0., 0., 0., 0.]),
        (37, [2., 300., 1., 0., 0., 0., 0.]),
        // These stop within two turns.
        (30, [1200., 450., 120., 100., 0., 10., 120.]),
        (31, [400., 265., 90., 100., 50., 10., 10.]),
        (32, [700., 275., 120., 100., 0., 10., 60.]),
    ] {
        assert!(
            evaluate(id, p).is_err(),
            "accepted invalid id {id} settings"
        );
    }
}

#[test]
fn driven_wheel_pays_for_friction_and_generator() {
    // The room takes no net work in whole turns. So what the wheel had and the
    // work of the air, less what the wheel has left, went to friction and the
    // generator. Without a load only friction is left, and its torque stays
    // between the least and the most that its law allows for these speeds.
    let turns = 4. * std::f64::consts::PI;
    for (id, p, inertia, friction) in [
        (30, [900., 300., 90., 80., 0., 100., 120.], 0.08, 0.5),
        (31, [360., 293., 90., 80., 0., 100., 10.], 4e-4, 1e-3),
        (32, [550., 305., 90., 80., 0., 100., 60.], 6e-4, 3.5e-3),
    ] {
        let start = 500. * inertia * (p[5] * std::f64::consts::PI / 30.).powi(2);
        let lost = |load: f64| {
            let mut q = p;
            q[4] = load;
            let [wheel, work, heat] = evaluate(id, q).unwrap();
            assert!(heat > work.max(0.));
            start + work - wheel
        };
        let rubbed = lost(0.) / (1e3 * friction * turns);
        assert!(rubbed > 0.7 && rubbed < 2.2, "friction of {id} was {rubbed}");
        assert!(lost(50.) > lost(0.) && lost(100.) > lost(50.));
    }
}

#[test]
fn lattice_matches_ising_flip_rates() {
    for t in [0.15, 0.55, 0.6, 1.2] {
        for mu in [-3., -2.35, -2., -1.5, -1.] {
            for m in [0., 1., 2., 3., 4.] {
                let [fill, field, critical] = statistics::lattice(t, mu, m).unwrap();
                let holes = statistics::lattice(t, -4. - mu, 4. - m).unwrap();
                near(fill + holes[0], 1., 1e-15);
                near((0.5 / critical).sinh(), 1., 1e-15);
                // In J units T is four times larger. At stationarity the
                // two Metropolis rates imply the same conditional mean.
                let q = 2. * m - 4.;
                let [cost, insert, _] = statistics::ising(4. * t, -1., q, field).unwrap();
                let remove = statistics::ising(4. * t, 1., q, field).unwrap()[1];
                near(cost / 4., -m - mu, 1e-15);
                near(fill, insert / (insert + remove), 1e-15);
            }
        }
    }
}

#[test]
fn lattice_conditionals_from_the_full_grand_ensemble() {
    // Enumerate all 4×4 periodic configurations, counting each bond
    // once. Group their weights by the neighbourhood of site (0,0).
    let (t, mu) = (0.6, -2.12);
    let mut weights = [[0.; 2]; 5];
    for state in 0..(1_u32 << 16) {
        let site = |x: u32, y: u32| (state >> (4 * (y % 4) + x % 4)) & 1;
        let mut bonds = 0;
        for y in 0..4 {
            for x in 0..4 {
                bonds += site(x, y) * (site(x + 1, y) + site(x, y + 1));
            }
        }
        let m = site(1, 0) + site(3, 0) + site(0, 1) + site(0, 3);
        let grand = -f64::from(bonds) - mu * f64::from(state.count_ones());
        weights[m as usize][site(0, 0) as usize] += (-grand / t).exp();
    }
    for (m, [empty, occupied]) in weights.into_iter().enumerate() {
        let fill = statistics::lattice(t, mu, m as f64).unwrap()[0];
        near(fill, occupied / (empty + occupied), 2e-12);
    }
}

#[test]
fn excluded_volume_and_ideal_limit() {
    for dim in [Plane, Space] {
        for model in [VanDerWaals { a: 0., b: 0. }, Virial { a: 0., b: 0. }] {
            assert_eq!(
                gas::state(1., 300., 24., dim, model),
                gas::state(1., 300., 24., dim, Ideal)
            );
        }
        for model in [VanDerWaals { a: 0., b: 1. }, Virial { a: 0., b: 1. }] {
            assert!(gas::state(1., 300., 1., dim, model).is_err());
            assert!(gas::state(1., 300., 0.5, dim, model).is_err());
        }
        assert!(gas::state(1., 1., 1., dim, Virial { a: 50., b: 0. }).is_err());
    }
}

#[test]
fn path_area_and_reversed_carnot_cycle() {
    for dim in [Plane, Space] {
        let [q1, q2, _] = gas::first_law(1., 300., 24., dim, 1.5, 0.8).unwrap();
        near(q1 - q2, -0.1 * gas::R * 300., 1e-11);
        let fwd = gas::carnot(1., 600., 300., 2., 10., false, dim).unwrap();
        let rev = gas::carnot(1., 600., 300., 2., 10., true, dim).unwrap();
        assert_eq!(fwd.map(|x| -x), rev);
        near(fwd[2] / fwd[0], 0.5, 1e-14);
        assert!(gas::carnot(1., 300., 300., 2., 10., false, dim).is_err());
    }
}

#[test]
fn thermal_contact_in_both_directions() {
    assert_eq!(
        evaluate(15, [600., 300., 1., 2., 0.5, 0., 0.]),
        gas::contact(600., 300., 1., 2., 0.5)
    );
    for (a, b) in [
        (150., 900.),
        (900., 150.),
        (450., 450.),
        (300., 300.00000001),
    ] {
        let mut previous = 0.;
        for i in 0..=100 {
            let f = i as f64 / 100.;
            let [ta, tb, ds] = gas::contact(a, b, 0.5, 4., f).unwrap();
            let [ta2, tb2, ds2] = gas::contact_in_dimension(a, b, 0.5, 4., f, Plane).unwrap();
            near(ta2, ta, 1e-12);
            near(tb2, tb, 1e-12);
            near(ds2, ds * 2. / 3., 1e-12);
            near(0.5 * ta + 4. * tb, 0.5 * a + 4. * b, 1e-11);
            near(ta - tb, (1. - f) * (a - b), 1e-12);
            assert!(ds >= previous);
            if i > 0 && a != b {
                assert!(ds > 0.);
            }
            previous = ds;
        }
    }
    // For equal capacities, combine the temperatures inside a single log.
    // Even a tiny gap should give an accurate positive entropy increment.
    let (a, b) = (300., 300.00000001);
    let ds = gas::contact(a, b, 1., 1., 1.).unwrap()[2];
    let exact = 1.5 * gas::R * ((a - b).powi(2) / (4. * a * b)).ln_1p();
    near(ds / exact, 1., 1e-14);
    let ds2 = gas::contact_in_dimension(a, b, 1., 1., 1., Plane).unwrap()[2];
    near(ds2 / exact, 2. / 3., 1e-14);
    assert!(gas::contact(600., 300., 0., 1., 0.5).is_err());
    assert!(gas::contact(0., 300., 1., 2., 0.5).is_err());
}

#[test]
fn cycles_at_the_limits() {
    for ratio in [8., 10., 20.] {
        let [_, _, eta] = cycles::air_standard(Petrol, ratio, 750.).unwrap();
        near(eta, 1.0 - ratio.powf(-0.4), 1e-14);
        for kind in [Petrol, Diesel] {
            assert_eq!(
                cycles::four_stroke(kind, ratio, 0., 30., 80.).unwrap(),
                [0., 0., 300.]
            );
            let [w, rejected, residual] = cycles::four_stroke(kind, ratio, 900., 30., 80.).unwrap();
            near(w + rejected, 900., 1e-10);
            assert!(w > 0.0 && rejected > 0.0 && residual > 300.);
        }
    }
    let [_, _, efficiency] = cycles::stirling(900., 300., 2., 100.).unwrap();
    near(efficiency, 1.0 - 300.0 / 900., 1e-14);
    for a in 0..=360 {
        let [p, v, t] = cycles::gamma(900., 300., 90., a as f64).unwrap();
        assert!(p > 0.0 && v > 0.0 && t > 300.0 && t < 900.0);
        near(p * v, 0.287 * t, 1e-12);
    }
}

#[test]
fn ideal_flow_limits_and_conservation() {
    for ratio in [2., 10., 25.] {
        let [_, _, eta] = flow::brayton(ratio, 100., 100., flow::Fuel::Methane, 3.2).unwrap();
        near(eta, 1.0 - ratio.powf(-2.0 / 7.0), 1e-14);
    }
    for mach in [1., 2., 4.] {
        assert_eq!(flow::ramjet(mach, 0., 100.).unwrap(), [mach, 300., 0.]);
        assert!(flow::ramjet(mach, 0., 80.).unwrap()[2] < 0.);
    }
    for split in [10., 50., 90.] {
        let [cold, hot, cooling] = flow::vortex(300., 10., split, 100.).unwrap();
        let f = split / 100.;
        near(f * cold + (1. - f) * hot, 300., 1e-12);
        near(cooling, 1.0045 * f * (300. - cold), 1e-12);
    }
}

#[test]
fn external_property_flashes() {
    // The direct HEOS CoolProp 7.2.0 flashes underlying tests/fluids.test.mjs.
    // Water includes wet and dry exhaust. The extra interpolation error is
    // much larger than floating-point roundoff in the cycle balance alone.
    for (boiler, cond, sh, eta, expected) in [
        (250., 40., 100., 85., 0.30189874),
        (160., 60., 200., 70., 0.164706883),
        (300., 30., 0., 100., 0.389233382),
    ] {
        near(
            steam::water(boiler, cond, sh, eta).unwrap()[2],
            expected,
            1e-6,
        );
    }
    for (evap, cond, eta, expected) in [
        (-10., 40., 80., 3.22357673),
        (-30., 55., 60., 1.00240463),
        (10., 25., 100., 17.36686075),
    ] {
        let [heat, work, cop] = steam::r134a(evap, cond, eta).unwrap();
        assert!(work < 0. && heat > 0.);
        near(cop, expected, 1e-5);
    }
    assert!(steam::water(159., 30., 0., 100.).is_err());
    assert!(steam::r134a(-30., 56., 80.).is_err());
}
