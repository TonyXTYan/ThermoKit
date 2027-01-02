//! The particles of the mixing lab. `js/discs.js` and `js/flight.js` have the same steps in JavaScript and say what
//! they do. Only operations that IEEE 754 rounds correctly are used here, in the same order, so the two give the same
//! bits. `tests/motion.test.mjs` holds them against each other. Each simulation has its own instance of this module.

mod discs;
mod flight;

pub use discs::Discs;
pub use flight::Flight;

use core::ptr::addr_of_mut;

static mut DISCS: Option<Discs> = None;
static mut FLIGHT: Option<Flight> = None;

// An instance is used from one thread, and JavaScript makes the simulation before it asks for anything else.
#[allow(static_mut_refs)]
fn discs() -> &'static mut Discs {
    unsafe { (*addr_of_mut!(DISCS)).as_mut().unwrap() }
}
#[allow(static_mut_refs)]
fn flight() -> &'static mut Flight {
    unsafe { (*addr_of_mut!(FLIGHT)).as_mut().unwrap() }
}

/// Room for seven numbers of each disc: x, y, vx, vy, the time at which they held, z and vz.
#[no_mangle]
pub extern "C" fn discs_new(
    count: usize,
    na: usize,
    cut: f64,
    well: f64,
    d: f64,
    dims: usize,
    nx: usize,
    ny: usize,
    nz: usize,
) -> *mut f64 {
    unsafe { *addr_of_mut!(DISCS) = Some(Discs::new(count, na, cut, well, d, dims, [nx, ny, nz])) };
    discs().state.as_mut_ptr().cast()
}
#[no_mangle]
pub extern "C" fn discs_settle(rest: f64, rounds: u32) {
    discs().settle(rest, rounds);
}
#[no_mangle]
pub extern "C" fn discs_run(end: f64) {
    discs().run(end);
}
#[no_mangle]
pub extern "C" fn discs_kinetic() -> f64 {
    discs().kinetic()
}
/// Meetings of two hard cores since time 0 or the last load.
#[no_mangle]
pub extern "C" fn discs_hits() -> u32 {
    discs().hits
}
/// Write u, v and in three dimensions w at time t after each other.
#[no_mangle]
pub extern "C" fn discs_places(t: f64) -> *const f64 {
    discs().places(t).as_ptr()
}
/// How many of the discs from..to are left of x.
#[no_mangle]
pub extern "C" fn discs_left(t: f64, x: f64, from: usize, to: usize) -> usize {
    discs().left(t, x, from, to)
}
/// Write the bonded pairs i < j in order, and give how many numbers that is.
#[no_mangle]
pub extern "C" fn discs_pairs() -> usize {
    discs().pairs()
}
#[no_mangle]
pub extern "C" fn discs_pair_list(length: usize) -> *mut u32 {
    let list = &mut discs().list;
    list.resize(length, 0);
    list.as_mut_ptr()
}
/// Take the state and the pairs that JavaScript has written. False if a disc would have too many bonds.
#[no_mangle]
pub extern "C" fn discs_load(t: f64) -> bool {
    discs().load(t)
}

/// Room for columns of `count` numbers: the places u and v at the start, their velocities, and in three dimensions the
/// place w and its velocity.
#[no_mangle]
pub extern "C" fn flight_new(count: usize, columns: usize) -> *mut f64 {
    unsafe { *addr_of_mut!(FLIGHT) = Some(Flight::new(count, columns)) };
    flight().state.as_mut_ptr()
}
#[no_mangle]
pub extern "C" fn flight_left(t: f64, x: f64, from: usize, to: usize) -> usize {
    flight().left(t, x, from, to)
}
/// The number of particles in each pixel, for the first `na` and then for the others.
#[no_mangle]
pub extern "C" fn flight_cloud(
    t: f64,
    na: usize,
    width: usize,
    height: usize,
    lens: bool,
) -> *const u32 {
    flight().cloud(t, na, width, height, lens).as_ptr()
}
/// Room for the twelve numbers of a lens. `see` in js/flight.js says what they are.
#[no_mangle]
pub extern "C" fn flight_lens() -> *mut f64 {
    flight().lens.as_mut_ptr()
}
