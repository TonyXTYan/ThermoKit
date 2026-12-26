use thermokit::lattice::sweep;

const UNIT: u32 = 1 << 31;
const MAX: u64 = (1 << 53) - 1;

#[test]
fn deterministic_rules_read_only_the_other_colour() {
    // A fresh grid per half-sweep gives an independent reference for
    // in-place updates, including both periodic seams.
    let n = 18;
    for target in 0..5 {
        let mut cells: Vec<u8> = (0..n * n)
            .map(|i| u8::from((i * i + 17 * i) % 107 < 54))
            .collect();
        let mut expected = cells.clone();
        for colour in 0..2 {
            let before = expected.clone();
            for (i, v) in expected.iter_mut().enumerate() {
                let (x, y) = (i % n, i / n);
                if (x + y) % 2 == colour {
                    let at = |a: usize, b: usize| before[a % n + n * (b % n)];
                    let k = at(x + n - 1, y) + at(x + 1, y) + at(x, y + n - 1) + at(x, y + 1);
                    *v = u8::from(k as usize == target);
                }
            }
        }
        let mut limits = [0; 5];
        limits[target] = UNIT;
        sweep(n, &mut cells, limits, 0, 0, 1).unwrap();
        assert_eq!(cells, expected);
    }
}

#[test]
fn strict_draw_and_both_counter_words() {
    let mut cells = [0; 64];
    // JS fixture for site 0, seed 0 and counter 0. Equality leaves it empty.
    for (p, bit) in [(1_918_103_641, 0), (1_918_103_642, 1)] {
        sweep(8, &mut cells, [p; 5], 0, 0, 1).unwrap();
        assert_eq!(cells[0], bit);
    }
    let limits = [UNIT / 2; 5];
    let mut high = cells;
    sweep(8, &mut cells, limits, u32::MAX, 0, 1).unwrap();
    sweep(8, &mut high, limits, u32::MAX, 1 << 32, 1).unwrap();
    assert_ne!(cells, high);

    let start = (1 << 32) - 7;
    let mut batch = cells;
    let limits = [1, UNIT / 4, UNIT / 2, 3 * (UNIT / 4), UNIT - 1];
    sweep(8, &mut batch, limits, u32::MAX, start, 17).unwrap();
    for t in start..start + 17 {
        sweep(8, &mut cells, limits, u32::MAX, t, 1).unwrap();
    }
    assert_eq!(cells, batch);
}

#[test]
fn invalid_sweeps_leave_the_grid_untouched() {
    let mut cells = [1; 64];
    for (side, p, step, count) in [
        (7, 0, 0, 1),
        (10, 0, 0, 1),
        (usize::MAX, 0, 0, 1),
        (8, UNIT + 1, 0, 1),
        (8, 0, MAX, 1),
        (8, 0, 1, u64::MAX),
        (8, 0, u64::MAX, 2),
    ] {
        assert!(sweep(side, &mut cells, [p; 5], 0, step, count).is_err());
        assert_eq!(cells, [1; 64]);
    }
    sweep(8, &mut cells, [0; 5], 0, MAX, 0).unwrap();
    assert_eq!(cells, [1; 64]);
    cells[63] = 2;
    let before = cells;
    for count in [0, 1] {
        assert!(sweep(8, &mut cells, [0; 5], 0, 0, count).is_err());
        assert_eq!(cells, before);
    }
}
