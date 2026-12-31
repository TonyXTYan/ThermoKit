//! The slow loops of the Joule Box, for WebAssembly with SIMD128. `js/joule-box.js` has each of them in JavaScript too, and says
//! what they do; `tests/joule-kernel.test.mjs` holds the two against each other. All arrays of a box live in the memory of its own
//! instance of this module, so nothing is copied. `js/joule-kernel.js` sets that memory out.
#![no_std]
#![allow(clippy::missing_safety_doc, clippy::too_many_arguments)]

mod along;
mod bed;
mod gas;
mod pressure;

#[panic_handler]
fn stop(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

/// Room for `bytes` more, from the address that this gives, or 0. Call it once, before any view of the memory is made.
#[no_mangle]
pub extern "C" fn room(bytes: usize) -> usize {
    let pages = bytes.div_ceil(65536);
    let from = core::arch::wasm32::memory_grow(0, pages);
    if from == usize::MAX {
        0
    } else {
        from * 65536
    }
}
