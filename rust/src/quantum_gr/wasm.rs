//! Fixed, non-overlapping input and output buffers. No imports or callbacks.
//! The host writes rows of 8 doubles and reads results only on success.
use super::{Model, Row, SIMD_AVAILABLE};
use std::sync::Mutex;

const CAPACITY: usize = 256;
type Buffer = [Row; CAPACITY];

static INPUT: Mutex<Buffer> = Mutex::new([[0.; 8]; CAPACITY]);
static OUTPUT: Mutex<Buffer> = Mutex::new([[0.; 8]; CAPACITY]);

#[no_mangle]
pub extern "C" fn thermo_qg_input() -> *mut Row {
    INPUT.lock().unwrap().as_mut_ptr()
}
#[no_mangle]
pub extern "C" fn thermo_qg_output() -> *const Row {
    OUTPUT.lock().unwrap().as_ptr()
}
#[no_mangle]
pub extern "C" fn thermo_qg_capacity() -> usize {
    CAPACITY
}
#[no_mangle]
pub extern "C" fn thermo_qg_lanes() -> usize {
    if SIMD_AVAILABLE {
        2
    } else {
        1
    }
}

/// Reject invalid selectors and out-of-domain batches with −1. On success
/// report the number of rows evaluated in pairs, excluding the scalar tail.
#[no_mangle]
pub extern "C" fn thermo_qg_batch(code: f64, count: f64) -> i32 {
    let n = count as usize;
    if count != n as f64 || n > CAPACITY || code != code as usize as f64 {
        return -1;
    }
    let Some(model) = Model::from_code(code as usize) else {
        return -1;
    };
    let input = INPUT.lock().unwrap();
    let mut output = OUTPUT.lock().unwrap();
    model
        .batch(&input[..n], &mut output[..n], SIMD_AVAILABLE)
        .map_or(-1, |packed| packed as i32)
}
