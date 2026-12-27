//! In-process timing for batches with the same input as the accelerator.
//! Each sample measures a full batch, including validation, without CSV I/O.
use std::hint::black_box;
use std::io::{self, BufRead};
use std::time::Instant;
use thermokit::quantum_gr::{Model, Row};

fn main() {
    let model = Model::from_code(std::env::args().nth(1).unwrap().parse().unwrap()).unwrap();
    let n = model.shape().0;
    let input: Vec<Row> = io::stdin()
        .lock()
        .lines()
        .map(|line| {
            let line = line.unwrap();
            let mut row = [0.; 8];
            let values: Vec<f64> = line.split(',').map(|v| v.parse().unwrap()).collect();
            row[..n].copy_from_slice(&values);
            row
        })
        .collect();
    let mut output = vec![[0.; 8]; input.len()];
    let mut scalar = output.clone();
    let loops = (2048 / input.len().max(1)).max(1);
    for simd in [false, true] {
        for sample in 0..=33 {
            let repeats = if sample == 0 { 1 } else { loops };
            let start = Instant::now();
            for _ in 0..repeats {
                let paired = model
                    .batch(black_box(&input), black_box(&mut output), simd)
                    .unwrap();
                assert_eq!(paired, if simd { input.len() & !1 } else { 0 });
                black_box(&output);
            }
            let ns = start.elapsed().as_nanos() as f64 / repeats as f64;
            if sample == 0 || sample > 3 {
                println!("{ns}");
            }
        }
        if simd {
            assert_eq!(scalar, output);
        } else {
            scalar.clone_from(&output);
        }
    }
}
