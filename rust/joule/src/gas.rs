//! The flow of the gas in one step, conduction of heat, and what each square comes to from its energy. All of it gives the same numbers
//! as the JavaScript, to the last bit, apart from the pressure itself. For that the powers come from JavaScript's own Math.
use crate::along::{along, along_vent, Kind};
use crate::pressure::{pressure_over, pressure_polish, pressure_solve};
use core::arch::wasm32::*;

const G: f64 = 9.80665;
const GAMMA: f64 = 1.4;
const WATER: u8 = 2;
const FIELDS: usize = 28;

#[link(wasm_import_module = "Math")]
extern "C" {
    fn exp(x: f64) -> f64;
    fn expm1(x: f64) -> f64;
    fn log(x: f64) -> f64;
    fn pow(x: f64, y: f64) -> f64;
}
fn root2(x: f64) -> f64 {
    f64x2_extract_lane::<0>(f64x2_sqrt(f64x2_splat(x)))
}
/// The temperature at which e + aT + bT²/2 = 0.
fn root(e: f64, a: f64, b: f64) -> f64 {
    if e < 0.0 {
        -2.0 * e / (a + root2(a * a - 2.0 * b * e))
    } else {
        0.1
    }
}

/// What a kind of matter is like: `has` is 1 for a solid, 2 for a liquid, 3 for both. What it lacks is NaN.
#[repr(C)]
struct Matter {
    has: f64,
    tm: f64,
    melt: f64,
    se: f64,
    sa: f64,
    sb: f64,
    le: f64,
    la: f64,
    lb: f64,
    tb: f64,
    tc: f64,
    solid: f64,
    liquid: f64,
}

struct Gas {
    w: usize,
    h: usize,
    f: [*mut f64; FIELDS],
    out: *const u8,
    mat: *const u8,
    wet: *const u8,
    vit: *const u8,
    matter: *const Matter,
    kinds: *mut Kind,
    count: usize, // of gases. The mist stands after them
    pushx: *mut f64,
    pushy: *mut f64,
    ratio: *mut f64,
    guess: *mut f64,
    seeps: *mut f64,
    rough: *mut u8,
    list: *mut u32,
}
// Where each field stands in `f`, and in the list that `js/joule-kernel.js` sends.
const U: usize = 0;
const T: usize = 1;
const M: usize = 2;
const FOG: usize = 3;
const VG: usize = 4;
const P: usize = 5;
const PHAT: usize = 6;
const UX: usize = 7;
const UY: usize = 8;
const KX: usize = 9;
const KY: usize = 10;
const CAP: usize = 11;
const BEND: usize = 12;
const X: usize = 13;
const FX: usize = 14;
const FY: usize = 15;
const WX: usize = 16;
const WY: usize = 17;
const RHS: usize = 18;
const GASE: usize = 19;
const PART: usize = 20;
const D: usize = 21;
const CV: usize = 22;
const RHO: usize = 23;
const OPEN: usize = 24;
const K: usize = 25;
const WIND: usize = 26;
const MELTS: usize = 27;

static mut GAS: Option<Gas> = None;
static mut SCALE: f64 = 1.0;

/// As `along_setup`. `list` has the fields, then `out`, `mat`, `wet` and `vit`. `matter` and `kinds` are tables that JavaScript fills in.
#[no_mangle]
pub unsafe extern "C" fn gas_setup(
    at: usize,
    w: usize,
    h: usize,
    list: *const usize,
    matter: usize,
    kinds: usize,
    scale: f64,
) -> usize {
    let n = w * h;
    let mut to = at;
    let mut take = |bytes: usize| {
        let here = to;
        to += (bytes + 15) & !15;
        here
    };
    let s = [8 * n, 8 * n, 8 * n, 8 * n, 8 * n, n, 4 * n].map(&mut take);
    if at != 0 {
        let p = |i: usize| unsafe { *list.add(i) };
        SCALE = scale;
        GAS = Some(Gas {
            w,
            h,
            f: core::array::from_fn(|i| p(i) as *mut f64),
            out: p(FIELDS) as _,
            mat: p(FIELDS + 1) as _,
            wet: p(FIELDS + 2) as _,
            vit: p(FIELDS + 3) as _,
            matter: matter as _,
            kinds: kinds as _,
            count: 0,
            pushx: s[0] as _,
            pushy: s[1] as _,
            ratio: s[2] as _,
            guess: s[3] as _,
            seeps: s[4] as _,
            rough: s[5] as _,
            list: s[6] as _,
        });
    }
    to - at
}
/// How many gases there are now. Their table has been filled in.
#[no_mangle]
pub unsafe extern "C" fn gas_kinds(count: usize) {
    if let Some(s) = &mut *core::ptr::addr_of_mut!(GAS) {
        s.count = count;
    }
}
#[no_mangle]
pub unsafe extern "C" fn gas_list() -> *const u32 {
    (*core::ptr::addr_of!(GAS))
        .as_ref()
        .map_or(core::ptr::null(), |s| s.list)
}
#[no_mangle]
pub unsafe extern "C" fn gas_seeps() -> *const f64 {
    (*core::ptr::addr_of!(GAS))
        .as_ref()
        .map_or(core::ptr::null(), |s| s.seeps)
}

unsafe fn gas() -> &'static mut Gas {
    match &mut *core::ptr::addr_of_mut!(GAS) {
        Some(s) => s,
        None => unreachable(),
    }
}
impl Gas {
    unsafe fn at(&self, f: usize, i: usize) -> f64 {
        *self.f[f].add(i)
    }
    unsafe fn put(&self, f: usize, i: usize, v: f64) {
        *self.f[f].add(i) = v
    }
    unsafe fn add(&self, f: usize, i: usize, v: f64) {
        *self.f[f].add(i) += v
    }
    unsafe fn is_out(&self, i: usize) -> bool {
        *self.out.add(i) != 0
    }
    unsafe fn gases(&self) -> &'static mut [Kind] {
        core::slice::from_raw_parts_mut(self.kinds, self.count)
    }
    unsafe fn mist(&self) -> &'static mut Kind {
        &mut *self.kinds.add(self.count)
    }

    /// T, melted fraction, heat capacity and pressure from U and what is there.
    #[inline(always)]
    unsafe fn settle(&self, i: usize) {
        let (mut e, mut a, mut b, mut nr) = (-self.at(U, i), 0.0, 0.0, 0.0);
        for k in self.gases().iter() {
            let m = *k.m.add(i);
            if m > 0.0 {
                e += m * k.e;
                a += m * k.a;
                b += m * k.b;
                nr += m * k.r;
            }
        }
        let f = self.at(FOG, i);
        if f > 0.0 {
            let k = self.mist();
            e += f * k.e;
            a += f * k.a;
        }
        let (kind, m) = (*self.mat.add(i), self.at(M, i));
        let t;
        let mut x = 0.0;
        if kind != 0 && m > 0.0 {
            let it = &*self.matter.add(kind as usize);
            if it.has != 3.0 || *self.vit.add(i) != 0 {
                let liquid = it.has != 1.0;
                x = if liquid { 1.0 } else { 0.0 };
                a += m * if liquid { it.la } else { it.sa };
                b += m * if liquid { it.lb } else { it.sb };
                t = root(e + m * if liquid { it.le } else { it.se }, a, b);
            } else {
                let tm = it.tm;
                let solid = e
                    + a * tm
                    + b * tm * tm / 2.0
                    + m * (it.se + it.sa * tm + it.sb * tm * tm / 2.0);
                if solid >= 0.0 {
                    // colder than it takes to be at the melting point
                    a += m * it.sa;
                    b += m * it.sb;
                    t = if solid == 0.0 {
                        tm
                    } else {
                        root(e + m * it.se, a, b)
                    };
                } else {
                    let melted = -solid / (m * it.melt + 1e-300);
                    if melted < 1.0 {
                        a += m * it.sa;
                        b += m * it.sb;
                        t = tm;
                        x = melted;
                    } else {
                        a += m * it.la;
                        b += m * it.lb;
                        t = root(e + m * it.le, a, b);
                        x = 1.0;
                    }
                }
            }
        } else {
            if !(a > 0.0) {
                self.put(P, i, 0.0);
                self.put(CAP, i, 0.0);
                self.put(BEND, i, 0.0);
                self.put(X, i, 0.0);
                return;
            } // nothing at all: it keeps the temperature it had
            t = root(e, a, b);
        }
        self.put(X, i, x);
        self.put(T, i, t);
        self.put(CAP, i, a + b * t);
        self.put(BEND, i, b);
        let v = self.at(VG, i);
        self.put(P, i, if v > 0.0 { nr * t / v } else { 0.0 });
    }

    /// The flow carries itself along: each face takes the speed that stood where its gas comes from.
    unsafe fn drift(&self, dt: f64, dx: f64) {
        let (w, h, n) = (self.w, self.h, self.w * self.h);
        let (ux, uy, nx, ny) = (self.f[UX], self.f[UY], self.f[FX], self.f[FY]);
        let (c, wide, tall, far) = (dt / dx, w as f64 - 1.001, h as f64 - 1.001, 6.0 / SCALE);
        core::ptr::write_bytes(nx, 0, n);
        core::ptr::write_bytes(ny, 0, n);
        let within = |x: f64, low: f64, high: f64| {
            if x > high {
                high
            } else if x < low {
                low
            } else {
                x
            }
        };
        for y in 1..h - 1 {
            for x in 1..w {
                let i = y * w + x;
                let (a, b) = (*ux.add(i), *uy.add(i));
                for c2 in 0..2 {
                    if self.at(if c2 == 1 { WY } else { WX }, i) == 0.0 {
                        continue;
                    }
                    let (u, v) = if c2 == 1 {
                        (
                            if x + 1 < w {
                                (a + *ux.add(i + 1) + *ux.add(i - w) + *ux.add(i - w + 1)) / 4.0
                            } else {
                                0.0
                            },
                            b,
                        )
                    } else {
                        (
                            a,
                            (b + *uy.add(i - 1) + *uy.add(i + w) + *uy.add(i + w - 1)) / 4.0,
                        )
                    };
                    if u == 0.0 && v == 0.0 {
                        continue;
                    }
                    let (px, py) = (
                        x as f64 - within(u * c, -far, far),
                        y as f64 - within(v * c, -far, far),
                    );
                    let (px, py) = (
                        if px < 0.0 {
                            0.0
                        } else if px > wide {
                            wide
                        } else {
                            px
                        },
                        if py < 0.0 {
                            0.0
                        } else if py > tall {
                            tall
                        } else {
                            py
                        },
                    );
                    let (ix, iy) = (px as i32, py as i32);
                    let (p, q, at, f) = (
                        px - ix as f64,
                        py - iy as f64,
                        ix as usize + iy as usize * w,
                        if c2 == 1 { uy } else { ux },
                    );
                    *(if c2 == 1 { ny } else { nx }).add(i) = (1.0 - q)
                        * ((1.0 - p) * *f.add(at) + p * *f.add(at + 1))
                        + q * ((1.0 - p) * *f.add(at + w) + p * *f.add(at + w + 1));
                }
            }
        }
        for i in w..2 * w {
            if *ny.add(i) == 0.0 {
                *ny.add(i) = *uy.add(i);
            }
        }
        core::ptr::copy_nonoverlapping(nx, ux, n);
        core::ptr::copy_nonoverlapping(ny, uy, n);
    }
    unsafe fn masses(&self) {
        let rho = self.f[RHO];
        core::ptr::write_bytes(rho, 0, self.w * self.h);
        for k in self.gases().iter() {
            let mut i = 0;
            while i < self.w * self.h {
                v128_store(
                    rho.add(i) as *mut v128,
                    f64x2_add(
                        v128_load(rho.add(i) as *const v128),
                        v128_load(k.m.add(i) as *const v128),
                    ),
                );
                i += 2;
            }
        }
    }
    /// The part of a face that is open.
    unsafe fn less(&self, i: usize, j: usize) -> f64 {
        let (a, b) = (self.at(OPEN, i), self.at(OPEN, j));
        if a < b {
            a
        } else {
            b
        }
    }
    /// What the kind m loses and gains over the faces.
    unsafe fn carry(&self, it: &mut Kind) {
        let (w, n, d, m) = (self.w, self.w * self.h, self.f[CV], it.m);
        core::ptr::write_bytes(d, 0, n);
        for (f, by) in [(self.f[FX], 1), (self.f[FY], w)] {
            for j in by..n {
                let s = *f.add(j);
                if s != 0.0 {
                    let q = s * *m.add(if s > 0.0 { j - by } else { j });
                    *d.add(j - by) -= q;
                    *d.add(j) += q;
                }
            }
        }
        for i in 0..n {
            let q = *d.add(i);
            if q == 0.0 {
                continue;
            }
            if self.is_out(i) {
                it.vent += q;
            } else {
                let now = *m.add(i) + q;
                *m.add(i) = if now < 1e-20 { 0.0 } else { now };
            } // less is far below rounding, and slow to compute with
        }
    }
}

/// Everything before the pressure. Gives how many squares have grains that gas seeps through, and lists them. JavaScript then says for each how easily.
#[no_mangle]
pub unsafe extern "C" fn gas_start(dt: f64, dx: f64, full: f64) -> usize {
    let s = gas();
    let n = s.w * s.h;
    s.drift(dt, dx);
    s.masses();
    let mut grains = 0;
    for i in 0..n {
        let (v, out) = (s.at(VG, i), s.is_out(i));
        if v > 0.0 {
            s.put(RHO, i, (s.at(RHO, i) + s.at(FOG, i)) / v);
            s.put(OPEN, i, if v < full { v / full } else { 1.0 });
        } else {
            s.put(RHO, i, 0.0);
            s.put(OPEN, i, 0.0);
        }
        s.put(D, i, if v > 0.0 && !out { v / dt } else { 0.0 });
        let rough = *s.mat.add(i) != 0 && *s.wet.add(i) == 0 && v > 0.0;
        *s.rough.add(i) = rough as u8;
        if rough {
            *s.list.add(grains) = i as u32;
            grains += 1;
        }
        // The gas's own cp/cv, where there is any.
        let (mut r, mut c, t) = (0.0, 0.0, s.at(T, i));
        for k in s.gases().iter() {
            let m = *k.m.add(i);
            if m > 0.0 {
                r += m * k.r;
                c += m * (k.a + k.b * t);
            }
        }
        *s.ratio.add(i) = if c > 0.0 { 1.0 + r / c } else { GAMMA };
        if *s.out.add(i) == 1 {
            s.put(PHAT, i, s.at(P, i));
        } else if s.at(OPEN, i) == 0.0 {
            s.put(PHAT, i, 0.0);
        } else if !(s.at(PHAT, i) > 0.0) {
            s.put(PHAT, i, s.at(P, i));
        }
    }
    grains
}

/// The pressure, the speeds that it gives, and what they carry. Gives the number of rounds; `gas_result` has the rest.
#[no_mangle]
pub unsafe extern "C" fn gas_go(dt: f64, dx: f64, area: f64, full: f64, vent: f64) -> u32 {
    let s = gas();
    let (w, h, n) = (s.w, s.h, s.w * s.h);
    let ways = [
        (1, s.f[UX], s.f[WX], s.pushx, s.f[FX], s.f[KX]),
        (w, s.f[UY], s.f[WY], s.pushy, s.f[FY], s.f[KY]),
    ];
    for (c, &(by, u, face, push, ..)) in ways.iter().enumerate() {
        let fall = if c == 1 { G * dt } else { 0.0 };
        for j in by..n {
            let i = j - by;
            if s.at(OPEN, i) == 0.0
                || s.at(OPEN, j) == 0.0
                || (s.is_out(i) && s.is_out(j))
                || (c == 0 && j % w == 0)
            {
                *u.add(j) = 0.0;
                *face.add(j) = 0.0;
                *push.add(j) = 0.0;
                continue;
            }
            let mut r = (s.at(RHO, i) + s.at(RHO, j)) / 2.0;
            if r < 0.02 {
                r = 0.02;
            }
            let mut seep = 1.0;
            let (a, b) = (*s.rough.add(i) != 0, *s.rough.add(j) != 0);
            if a || b {
                let (a, b) = (
                    if a { *s.seeps.add(i) } else { 1.0 },
                    if b { *s.seeps.add(j) } else { 1.0 },
                );
                seep = 1.0 / (1.0 + dt * 1.8e-5 / ((if a < b { a } else { b }) * r));
                // Darcy
            }
            *u.add(j) = (*u.add(j) + fall) * seep;
            *push.add(j) = seep * dt / (r * dx);
        }
    }
    // Gas that crosses a face takes γ p of the side that it leaves out of that square's p V, with p as it is at the end of the step.
    // That p is what is being solved for, so where it comes out far from the first guess, once more.
    let phat = s.f[PHAT];
    let mut rounds = 0;
    let good = full * 0.5 / dt;
    for turn in 0..3 {
        core::ptr::copy_nonoverlapping(phat, s.guess, n);
        for i in 0..n {
            s.put(RHS, i, s.at(D, i) * s.at(P, i));
        }
        for &(by, u, face, push, ..) in &ways {
            for j in by..n {
                let g = *push.add(j);
                if g == 0.0 {
                    continue;
                }
                let i = j - by;
                let (a, b) = (*s.guess.add(i), *s.guess.add(j));
                let v = *u.add(j) - g * (b - a);
                let from = if v > 0.0 { i } else { j };
                let c = *s.ratio.add(from)
                    * area
                    * s.less(i, j)
                    * if turn > 0 || (a - b).abs() > 0.05 * a {
                        *s.guess.add(from)
                    } else {
                        (a + b) / 2.0
                    };
                *face.add(j) = c * g;
                let flow = c * *u.add(j);
                s.add(RHS, i, -flow);
                s.add(RHS, j, flow);
            }
        }
        let most = good / 0.01; // the first guesses need not be so good
        rounds += pressure_solve(most * most * n as f64, (turn > 0) as u32);
        let mut far = 0.0;
        for i in 0..n {
            if s.at(OPEN, i) > 0.0 && !s.is_out(i) {
                let g = *s.guess.add(i);
                let d = (*phat.add(i) - g).abs() / (g + 1.0);
                if d > far {
                    far = d;
                }
            }
        }
        if far < 0.03 {
            break;
        }
    }
    rounds += pressure_polish(good * good * n as f64);
    // Speeds at the end of the step, and the volume that crosses each face.
    let part = s.f[PART];
    core::ptr::write_bytes(part, 0, n);
    let mut far = 0.0;
    for i in 0..n {
        if s.at(OPEN, i) > 0.0 && !s.is_out(i) {
            let (p, d) = (s.at(P, i), (s.at(P, i) - *phat.add(i)).abs());
            if d > far * p {
                far = d / p;
            }
        }
    }
    for &(by, u, _, push, ..) in &ways {
        for j in by..n {
            let g = *push.add(j);
            if g == 0.0 {
                continue;
            }
            let i = j - by;
            let mut v = *u.add(j) - g * (*phat.add(j) - *phat.add(i));
            if v > 100.0 || v < -100.0 {
                let (a, b) = (s.at(T, i), s.at(T, j));
                let c = 20.0 * root2(if a < b { a } else { b });
                if v > c {
                    v = c;
                } else if v < -c {
                    v = -c;
                }
            } // no faster than sound
            *u.add(j) = v;
            let q = area * s.less(i, j) * v * dt;
            if q > 0.0 {
                *part.add(i) += q;
            } else {
                *part.add(j) -= q;
            }
        }
    }
    let mut most = 0.0;
    for i in 0..n {
        let q = *part.add(i);
        if q != 0.0 && !s.is_out(i) && q > most * s.at(VG, i) {
            most = q / s.at(VG, i);
        }
    }
    let mut gone = vent;
    EDDIES = 0;
    for k in 0..=s.count {
        (*s.kinds.add(k)).vent = 0.0;
    }
    if most > 0.5 || far > 0.05 {
        EDDIES = along(s.kinds, s.count + 1, dt, area, dx, vent);
        gone = along_vent();
    } else {
        // Energy of the gas alone, and what it takes along when it leaves: with the work p dV that it does on what is ahead of it. What
        // stays behind has spread without heat, T ∝ (1 − share)^(γ − 1).
        let mist = s.mist();
        for i in 0..n {
            let q = *part.add(i);
            let share = if s.is_out(i) || q == 0.0 {
                0.0
            } else {
                q / s.at(VG, i)
            };
            let (mut e, mut a, mut b, mut r) = (0.0, 0.0, 0.0, 0.0);
            for k in s.gases().iter() {
                let m = *k.m.add(i);
                if m > 0.0 {
                    e += m * k.e;
                    a += m * k.a;
                    b += m * k.b;
                    r += m * k.r;
                }
            }
            if s.at(OPEN, i) == 0.0 {
                s.put(GASE, i, e);
                continue;
            }
            let (t, f) = (s.at(T, i), s.at(FOG, i));
            let pv = r * t;
            e += a * t
                + b * t * t / 2.0
                + if f > 0.0 {
                    f * (mist.e + mist.a * t)
                } else {
                    0.0
                };
            if share > 0.02 {
                let g1 = r / (a + b * t);
                e += pv / g1 * ((1.0 - exp((1.0 + g1) * log(1.0 - share))) / share - 1.0);
            } else {
                e += pv;
            }
            s.put(GASE, i, e);
        }
        // The share of the square it leaves that crosses each face.
        for &(by, u, face, _, f, _) in &ways {
            for j in by..n {
                let v = *u.add(j);
                *f.add(j) = if *face.add(j) == 0.0 || v == 0.0 {
                    0.0
                } else {
                    area * s.less(j - by, j) * v * dt / s.at(VG, if v > 0.0 { j - by } else { j })
                };
            }
        }
        for (c, &(by, _, _, _, f, k)) in ways.iter().enumerate() {
            for j in by..n {
                let q = *f.add(j);
                if q == 0.0 {
                    continue;
                }
                let i = j - by;
                let from = if q > 0.0 { i } else { j };
                let (e, oi, oj) = (s.at(GASE, from) * q, s.is_out(i), s.is_out(j));
                let (mut down, mut high) = (0.0, 0.0);
                if c == 1 {
                    down = q * s.at(RHO, from) * s.at(VG, from) * G * dx;
                } // what gravity does goes to the speed, and so to `ky`
                if oi || oj {
                    high = q
                        * s.at(RHO, from)
                        * s.at(VG, from)
                        * G
                        * dx
                        * (h as f64 - 2.0 - ((if c == 1 && oi { i } else { j }) / w) as f64);
                }
                if oi {
                    gone += e + high;
                } else {
                    s.add(U, i, -e);
                }
                if oj {
                    gone -= e + high;
                } else {
                    s.add(U, j, e);
                }
                if c == 1 {
                    *k.add(j) += down;
                }
            }
        }
        s.carry(mist);
        for k in s.gases() {
            s.carry(k);
        }
    }
    // Kinetic energy comes out of the warmth on both sides of a face, and goes back there.
    s.masses();
    for i in 0..n {
        s.put(
            RHO,
            i,
            if s.at(OPEN, i) > 0.0 {
                (s.at(RHO, i) + s.at(FOG, i)) / s.at(VG, i)
            } else {
                0.0
            },
        );
    }
    for &(by, u, _, _, _, k) in &ways {
        for j in by..n {
            let (had, v) = (*k.add(j), *u.add(j));
            if had == 0.0 && v == 0.0 {
                continue;
            }
            let i = j - by;
            let now = if v == 0.0 {
                0.0
            } else {
                (s.at(RHO, i) + s.at(RHO, j)) / 4.0 * full * s.less(i, j) * v * v
            };
            let q = had - now;
            *k.add(j) = now;
            let heavy = |i: usize| unsafe {
                if s.is_out(i) {
                    0.0
                } else {
                    s.at(RHO, i) * s.at(VG, i) + s.at(M, i)
                }
            }; // by mass
            let (a, b) = (heavy(i), heavy(j));
            if a + b > 0.0 {
                s.add(U, i, q * a / (a + b));
                s.add(U, j, q * b / (a + b));
            } else {
                gone -= q;
            }
        }
    }
    GONE = gone;
    rounds
}
static mut EDDIES: usize = 0;
static mut GONE: f64 = 0.0;
/// Of the last `gas_go`: 0 the energy that has left the box, added to `vent`; 1 how many squares stand in eddies; 2 what the pressure leaves over.
#[no_mangle]
pub unsafe extern "C" fn gas_result(which: u32) -> f64 {
    match which {
        0 => GONE,
        1 => EDDIES as f64,
        _ => pressure_over(),
    }
}

/// Every square with gas comes to rest with the energy that it has now.
#[no_mangle]
pub unsafe extern "C" fn gas_settle() {
    let s = gas();
    for i in 0..s.w * s.h {
        if s.at(OPEN, i) > 0.0 && !s.is_out(i) {
            s.settle(i);
        }
    }
}
/// The next pair from square `i` on whose pressures are far apart, in one of four passes; the number of squares if there is none.
#[no_mangle]
pub unsafe extern "C" fn gas_uneven(pass: usize, from: usize) -> usize {
    let s = gas();
    let (w, n) = (s.w, s.w * s.h);
    let (by, odd) = (if pass < 2 { 1 } else { w }, pass & 1);
    let end = n - w - 1;
    let mut i = from;
    while i < end {
        let (a, b) = (s.at(P, i), s.at(P, i + by));
        let d = a - b;
        if !(d < 0.05 * a && d > -0.05 * b)
            && (if by == 1 { i % w } else { i / w }) & 1 == odd
            && s.at(VG, i) > 0.0
            && s.at(VG, i + by) > 0.0
        {
            return i;
        }
        i += 1;
    }
    n
}
/// The next wisp of gas from square `i` on that holds less heat than passes through its faces.
#[no_mangle]
pub unsafe extern "C" fn gas_thin(from: usize, most: f64) -> usize {
    let s = gas();
    let (w, n) = (s.w, s.w * s.h);
    let mut i = from;
    while i < n - w {
        if *s.mat.add(i) == 0 && !s.is_out(i) {
            let c = s.at(CAP, i);
            if c > 0.0 && !(3.0 * c > 4.0 * (8.2e-5 * s.at(T, i) * s.at(WIND, i) * most)) {
                return i;
            }
        }
        i += 1;
    }
    n
}

// --- conduction --------------------------------------------------------------------------------------------------

impl Gas {
    /// Density of what fills a square, with water's own dependence on temperature.
    unsafe fn dense(&self, i: usize) -> f64 {
        let kind = *self.mat.add(i);
        if kind == 0 {
            return 0.0;
        }
        let (it, t) = (&*self.matter.add(kind as usize), self.at(T, i));
        if *self.wet.add(i) != 0 && !it.liquid.is_nan() {
            if kind == WATER {
                return it.liquid * (1.0 - 9.297173e-6 * pow((t - 277.18).abs(), 1.894816));
            } // Gebhart & Mollendorf (1977): densest at 4.03 °C
            return it.liquid
                * (1.0 - 1e-3 * (t / (if it.tm.is_nan() { it.tb } else { it.tm }) - 1.0));
            // others: lighter as they warm
        }
        if it.solid.is_nan() {
            it.liquid
        } else {
            it.solid
        }
    }
    /// How much better a liquid square l carries heat to its neighbour j than when it stands still. The JavaScript says why.
    unsafe fn stir(&self, l: usize, j: usize) -> f64 {
        let (it, tl, tj) = (
            &*self.matter.add(*self.mat.add(l) as usize),
            self.at(T, l),
            self.at(T, j),
        );
        let film = |n: f64| unsafe {
            let f = n * SCALE;
            if f > 1.0 {
                f
            } else {
                1.0
            }
        };
        if it.tb.is_nan() {
            return 1.0;
        }
        if *self.mat.add(j) == *self.mat.add(l) {
            if *self.wet.add(j) == 0 {
                return if tl - it.tm > 2.0 { film(8.0) } else { 1.0 };
            }
            if j + 1 == l || l + 1 == j {
                return 30.0;
            }
            let (up, low) = (l.min(j), l.max(j));
            if *self.mat.add(l) == WATER {
                // the same without its powers, wherever that is clear
                let (a, b) = (
                    (self.at(T, up) - 277.18).abs(),
                    (self.at(T, low) - 277.18).abs(),
                );
                if a >= b {
                    return 1.0;
                }
                if a > 1.0 && b - a > 0.01 {
                    return 1000.0;
                }
            }
            return if self.dense(up) > self.dense(low) * (1.0 + 1e-7) {
                1000.0
            } else {
                1.0
            };
        }
        if *self.mat.add(j) == 0 {
            return 1.0;
        }
        let over = tj - tl;
        if tl > it.tb - 3.0 && over > 0.0 {
            let mut least = 27.0 / 32.0 * it.tc - it.tb;
            if least == 0.0 || least.is_nan() {
                least = 150.0;
            }
            let f = (over - least) / (0.6 * least);
            return film(if f < 0.0 {
                160.0
            } else if f < 1.0 {
                160.0 - 156.5 * f
            } else {
                3.5
            });
        }
        if over > 2.0 || over < -2.0 {
            film(8.0)
        } else {
            1.0
        }
    }
}
/// Heat passes between neighbours for a time t on the heat clock. `bath` is the temperature of walls that conduct, or 0. Gives the heat from it; `gas_given` has the entropy that it gave.
#[no_mangle]
pub unsafe extern "C" fn gas_conduct(
    t: f64,
    depth: f64,
    steps: u32,
    bath: f64,
    heat: f64,
    given: f64,
) -> f64 {
    let s = gas();
    let (w, h, n) = (s.w, s.h, s.w * s.h);
    let (mut heat, mut given) = (heat, given);
    let mut fastest = 0.0;
    for i in 0..n {
        let kind = *s.mat.add(i);
        s.put(
            MELTS,
            i,
            if kind != 0 && *s.vit.add(i) == 0 {
                let it = &*s.matter.add(kind as usize);
                if it.has == 3.0 {
                    it.tm
                } else {
                    0.0
                }
            } else {
                0.0
            },
        );
        if kind != 0 && s.at(CAP, i) > 0.0 {
            let f = s.at(K, i) / s.at(CAP, i);
            if f > fastest {
                fastest = f;
            }
        }
    }
    // Metals need several rounds in a step. What gas and poor conductors pass on is small in one, and goes in the first.
    let up = |x: f64| f64x2_extract_lane::<0>(f64x2_ceil(f64x2_splat(x)));
    let times = up(2.0 * fastest * depth * t)
        .max(1.0)
        .min(up(8.0 / (SCALE * SCALE)));
    for round in 0..times as u32 {
        for c in 0..4 {
            let pass = if (round + steps) & 1 != 0 { 3 - c } else { c };
            let (across, odd) = (pass < 2, pass & 1);
            let by = if across { 1 } else { w };
            for y in 1..h - 1 {
                if !across && y & 1 != odd {
                    continue;
                }
                let end = y * w + w - 1;
                let mut i = y * w + 1;
                if across && i & 1 != odd {
                    i += 1;
                }
                while i < end {
                    s.pair(i, i + by, t, depth, times, round == 0);
                    i += if across { 2 } else { 1 };
                }
            }
        }
        if bath > 0.0 {
            for i in 0..n {
                if *s.out.add(i) != 2 {
                    continue;
                }
                for j in [i.wrapping_sub(1), i + 1, i.wrapping_sub(w), i + w] {
                    if j >= n || s.is_out(j) || !(s.at(CAP, j) > 0.0) || !(s.at(K, j) > 0.0) {
                        continue;
                    }
                    let q = s.at(CAP, j)
                        * (bath - s.at(T, j))
                        * -expm1(-2.0 * depth * s.at(K, j) * t / times / s.at(CAP, j));
                    s.add(U, j, q);
                    heat += q;
                    given += q / bath;
                    s.settle(j);
                }
            }
        }
    }
    for i in 0..n {
        if !s.is_out(i) && s.at(CAP, i) > 0.0 {
            s.settle(i);
        }
    }
    GIVEN = given;
    heat
}
static mut GIVEN: f64 = 0.0;
#[no_mangle]
pub unsafe extern "C" fn gas_given() -> f64 {
    GIVEN
}

impl Gas {
    #[inline(always)]
    unsafe fn pair(&self, i: usize, j: usize, t: f64, depth: f64, times: f64, first: bool) {
        let (a, b) = (self.at(K, i), self.at(K, j));
        if a == 0.0 || b == 0.0 {
            return;
        }
        let d = self.at(T, i) - self.at(T, j);
        if d < 1e-4 && d > -1e-4 {
            return;
        }
        let (ci, cj) = (self.at(CAP, i), self.at(CAP, j));
        let c = ci * cj / (ci + cj);
        if !(c > 0.0) {
            return;
        }
        // Half a square of one in series with half a square of the other: 1/g = 1/(2ka) + 1/(2kb), for a depth of 1.
        let mut f = 2.0 * depth * t / c;
        let (wi, wj, mi, mj) = (
            *self.wet.add(i),
            *self.wet.add(j),
            *self.mat.add(i),
            *self.mat.add(j),
        );
        if wi != wj && mi == mj {
            f *= if wi != 0 {
                a * self.stir(i, j)
            } else {
                b * self.stir(j, i)
            };
        }
        // ice melts at its surface, so the heat need not go into it
        else if wi != 0 || wj != 0 {
            let (p, q) = (
                a * if wi != 0 {
                    self.stir(i, j)
                } else {
                    self.at(WIND, i)
                },
                b * if wj != 0 {
                    self.stir(j, i)
                } else {
                    self.at(WIND, j)
                },
            );
            f *= p * q / (p + q);
        } else if (mi == 0) != (mj == 0) {
            let (p, q) = (a * self.at(WIND, i), b * self.at(WIND, j));
            f *= p * q / (p + q);
        } else {
            f *= a * b / (a + b);
        }
        if f > 0.25 {
            f /= times;
        } else if !first {
            return;
        }
        let mut q = c
            * d
            * if f < 0.01 {
                f * (1.0 - f / 2.0)
            } else {
                1.0 - exp(-f)
            };
        let (ti, tj, mi, mj) = (
            self.at(T, i) - q / ci,
            self.at(T, j) + q / cj,
            self.at(MELTS, i),
            self.at(MELTS, j),
        );
        // A heat capacity changes on the way, which counts where a wisp of gas cools by a thousand kelvins.
        if d > 20.0 || d < -20.0 {
            let (bi, bj) = (self.at(BEND, i), self.at(BEND, j));
            self.put(CAP, i, ci - bi * q / ci);
            self.put(CAP, j, cj + bj * q / cj);
            q *= if ci < cj {
                1.0 - bi * q / (2.0 * ci * ci)
            } else {
                1.0 + bj * q / (2.0 * cj * cj)
            };
        }
        self.add(U, i, -q);
        self.add(U, j, q);
        if mi != 0.0 && (self.at(T, i) - mi) * (ti - mi) <= 0.0 {
            self.settle(i);
        } else {
            self.put(T, i, ti);
        }
        if mj != 0.0 && (self.at(T, j) - mj) * (tj - mj) <= 0.0 {
            self.settle(j);
        } else {
            self.put(T, j, tj);
        }
    }
}
