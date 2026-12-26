//! Lattice gas and Ising heat bath on an even, periodic square. The integer
//! thresholds and random stream follow js/lattice-kernel.js exactly.

use crate::require;

const MAX_SIDE: usize = 128;
const MAX_STEP: u64 = (1 << 53) - 1; // Largest safe integer in JavaScript.
const A: u32 = 0x9e37_79b1;
const B: u32 = 0x85eb_ca77;

fn mix(mut x: u32) -> u32 {
    x = (x ^ (x >> 16)).wrapping_mul(A);
    x = (x ^ (x >> 15)).wrapping_mul(B);
    x ^ (x >> 16)
}

/// Update a row-major binary grid in place. Each threshold is the
/// probability of filling a site with k occupied neighbours in units
/// of 2^-31, for k = 0..=4. The first sweep uses counter `step`.
pub fn sweep(
    side: usize,
    cells: &mut [u8],
    thresholds: [u32; 5],
    seed: u32,
    step: u64,
    count: u64,
) -> Result<(), &'static str> {
    require(
        (8..=MAX_SIDE).contains(&side) && side % 2 == 0 && cells.len() == side * side,
        "invalid lattice dimensions",
    )?;
    require(
        thresholds.iter().all(|&p| p <= 1 << 31),
        "invalid fill threshold",
    )?;
    require(
        step <= MAX_STEP && count <= MAX_STEP - step,
        "invalid sweep counter",
    )?;
    require(cells.iter().all(|&v| v <= 1), "invalid site occupancy")?;

    let offset = mix(seed.wrapping_add(0x6a09_e667));
    for t in step..step + count {
        let key = mix((t as u32).wrapping_add(offset)) ^ seed ^ mix((t >> 32) as u32);
        // All four neighbours belong to the other colour, even across
        // each seam. No change in this pass affects a later draw in it.
        for colour in 0..2 {
            for y in 0..side {
                let row = y * side;
                let above = (y + side - 1) % side * side;
                let below = (y + 1) % side * side;
                let limit = |cells: &[u8], x: usize| {
                    let left = if x == 0 { side - 1 } else { x - 1 };
                    let right = if x + 1 == side { 0 } else { x + 1 };
                    let k = cells[row + left]
                        + cells[row + right]
                        + cells[above + x]
                        + cells[below + x];
                    thresholds[k as usize]
                };
                let mut x = (y & 1) ^ colour;
                #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
                while x + 6 < side {
                    let cols = [x, x + 2, x + 4, x + 6];
                    let bits = draw_four((row + x) as u32, key, cols.map(|j| limit(cells, j)));
                    for (j, bit) in cols.into_iter().zip(bits) {
                        cells[row + j] = bit;
                    }
                    x += 8;
                }
                // Also covers the tail when the width is not a multiple of eight.
                while x < side {
                    let i = row + x;
                    let draw = mix(mix(i as u32) ^ key) >> 1;
                    cells[i] = u8::from(draw < limit(cells, x));
                    x += 2;
                }
            }
        }
    }
    Ok(())
}

// Four sites of the same colour. SIMD128 has no indexed gather or
// scatter, so the caller reads the neighbours and writes the four bytes.
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
fn draw_four(i: u32, key: u32, [a, b, c, d]: [u32; 4]) -> [u8; 4] {
    use core::arch::wasm32::*;

    fn mix4(mut x: v128) -> v128 {
        x = u32x4_mul(v128_xor(x, u32x4_shr(x, 16)), u32x4_splat(A));
        x = u32x4_mul(v128_xor(x, u32x4_shr(x, 15)), u32x4_splat(B));
        v128_xor(x, u32x4_shr(x, 16))
    }

    let sites = u32x4(i, i + 2, i + 4, i + 6);
    let draws = u32x4_shr(mix4(v128_xor(mix4(sites), u32x4_splat(key))), 1);
    let bits = v128_and(u32x4_lt(draws, u32x4(a, b, c, d)), u32x4_splat(1));
    [
        u32x4_extract_lane::<0>(bits) as u8,
        u32x4_extract_lane::<1>(bits) as u8,
        u32x4_extract_lane::<2>(bits) as u8,
        u32x4_extract_lane::<3>(bits) as u8,
    ]
}

#[cfg(target_arch = "wasm32")]
mod wasm {
    use super::{sweep, MAX_SIDE};
    use std::sync::Mutex;

    // One fixed scratch grid per instance. There are no imports or
    // callbacks, so only the host or one active sweep accesses it.
    static GRID: Mutex<[u8; MAX_SIDE * MAX_SIDE]> = Mutex::new([0; MAX_SIDE * MAX_SIDE]);

    #[no_mangle]
    pub extern "C" fn thermo_lattice_cells() -> *mut u8 {
        GRID.lock().unwrap().as_mut_ptr()
    }

    #[no_mangle]
    pub extern "C" fn thermo_lattice_lanes() -> u32 {
        if cfg!(target_feature = "simd128") {
            4
        } else {
            1
        }
    }

    #[no_mangle]
    pub extern "C" fn thermo_lattice(
        side: f64,
        seed: f64,
        step: f64,
        count: f64,
        p0: f64,
        p1: f64,
        p2: f64,
        p3: f64,
        p4: f64,
    ) -> bool {
        let limits = [p0, p1, p2, p3, p4];
        if side != (side as usize) as f64
            || side > MAX_SIDE as f64
            || seed != (seed as u32) as f64
            || step != (step as u64) as f64
            || count != (count as u64) as f64
            || limits.iter().any(|&p| p != (p as u32) as f64)
        {
            return false;
        }
        let n = side as usize;
        let mut grid = GRID.lock().unwrap();
        sweep(
            n,
            &mut grid[..n * n],
            limits.map(|p| p as u32),
            seed as u32,
            step as u64,
            count as u64,
        )
        .is_ok()
    }
}
