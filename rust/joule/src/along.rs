//! A fast wind crosses several squares in a step. What each square ends up with, taken in the order in which the wind goes. The kinds
//! of gas, and the mist, go with the same wind, so they stand side by side and are worked out two at a time.
use core::arch::wasm32::*;

const G: f64 = 9.80665;

/// One kind: where its masses are, and its coefficients.
#[repr(C)]
pub struct Kind {
    pub m: *mut f64,
    _pad: usize,
    pub a: f64,
    pub b: f64,
    pub r: f64,
    pub e: f64,
    pub vent: f64, // what goes out of the box is counted here
}
struct Wind {
    w: usize,
    h: usize,
    vg: *const f64,
    t: *const f64,
    u: *mut f64,
    speed: [*const f64; 2],
    face: [*const f64; 2],
    f: [*mut f64; 2],
    ky: *mut f64,
    leaves: *const f64,
    open: *const f64,
    out: *const u8,
    side: *mut f64,
    start: *mut f64,
    a: *mut f64,
    b: *mut f64,
    r: *mut f64,
    warmth: *mut f64,
    takes: *mut f64,
    temp: *mut f64,
    into: *mut f64,
    order: *mut u32,
    wait: *mut i32,
    on: *mut u8,
}
static mut WIND: Option<Wind> = None;
static mut VENT: f64 = 0.0;

/// Scratch room from `at`, and how many bytes it takes; with `at` = 0 it only counts. `list` has where the box's arrays are.
#[no_mangle]
pub unsafe extern "C" fn along_setup(
    at: usize,
    w: usize,
    h: usize,
    kinds: usize,
    list: *const usize,
) -> usize {
    let n = w * h;
    let mut to = at;
    let mut take = |bytes: usize| {
        let here = to;
        to += (bytes + 15) & !15;
        here
    };
    let wide = 8 * n * ((kinds + 1) & !1);
    let s: [usize; 13] = [
        wide,
        wide,
        8 * n,
        8 * n,
        8 * n,
        8 * n,
        8 * n,
        8 * n,
        8 * n,
        4 * n,
        4 * n,
        n,
        0,
    ]
    .map(&mut take);
    if at != 0 {
        let p = |i: usize| unsafe { *list.add(i) };
        WIND = Some(Wind {
            w,
            h,
            vg: p(0) as _,
            t: p(1) as _,
            u: p(2) as _,
            speed: [p(3) as _, p(4) as _],
            face: [p(5) as _, p(6) as _],
            f: [p(7) as _, p(8) as _],
            ky: p(9) as _,
            leaves: p(10) as _,
            open: p(11) as _,
            out: p(12) as _,
            side: s[0] as _,
            start: s[1] as _,
            a: s[2] as _,
            b: s[3] as _,
            r: s[4] as _,
            warmth: s[5] as _,
            takes: s[6] as _,
            temp: s[7] as _,
            into: s[8] as _,
            order: s[9] as _,
            wait: s[10] as _,
            on: s[11] as _,
        });
    }
    to - at
}
/// The energy that has left the box with the last wind, added to `start`.
pub unsafe fn along_vent() -> f64 {
    VENT
}

fn root(x: f64) -> f64 {
    f64x2_extract_lane::<0>(f64x2_sqrt(f64x2_splat(x)))
}

/// Gives how many squares stand in eddies.
#[inline(never)]
pub unsafe fn along(
    kinds: *mut Kind,
    count: usize,
    dt: f64,
    area: f64,
    dx: f64,
    vent: f64,
) -> usize {
    let Some(s) = &*core::ptr::addr_of!(WIND) else {
        return 0;
    };
    let (w, n) = (s.w, s.w * s.h);
    let kinds = core::slice::from_raw_parts_mut(kinds, count);
    let (fx, fy) = (s.f[0], s.f[1]);
    let wide = (count + 1) & !1;
    core::ptr::write_bytes(s.on, 0, n);
    for (c, by) in [(0, 1), (1, w)] {
        for j in by..n {
            let u = *s.speed[c].add(j);
            if *s.face[c].add(j) == 0.0 || u == 0.0 {
                *s.f[c].add(j) = 0.0;
                continue;
            }
            let (i, a, b) = (j - by, *s.open.add(j - by), *s.open.add(j));
            *s.f[c].add(j) = area * (if a < b { a } else { b }) * u * dt;
            *s.on.add(i) = 1;
            *s.on.add(j) = 1;
        }
    }
    // What stands there, and the least that it can end up as.
    for i in 0..n {
        let at = i * wide;
        let on = *s.on.add(i) != 0;
        let (t, v) = (
            *s.t.add(i),
            if *s.out.add(i) != 0 {
                *s.vg.add(i)
            } else {
                *s.vg.add(i) + *s.leaves.add(i)
            },
        );
        let mut sum = 0.0;
        for (k, it) in kinds.iter().enumerate() {
            let q = *it.m.add(i);
            *s.start.add(at + k) = q;
            *s.side.add(at + k) = if on { q / v } else { 0.0 };
            if on {
                sum += q * (it.a * t + it.b * t * t / 2.0);
            }
        }
        if wide > count {
            *s.start.add(at + count) = 0.0;
            *s.side.add(at + count) = 0.0;
        }
        *s.warmth.add(i) = sum;
        *s.into.add(i) = if on && *s.out.add(i) == 0 {
            1.0 / v
        } else {
            0.0
        };
    }
    // A square can be worked out once all that blow into it are. That puts them in order, apart from eddies, which take a few turns.
    let (wait, order) = (s.wait, s.order);
    core::ptr::write_bytes(wait, 0, n);
    for (f, by) in [(fx, 1), (fy, w)] {
        for j in by..n {
            let q = *f.add(j);
            if q != 0.0 {
                *wait.add(if q > 0.0 { j } else { j - by }) += 1;
            }
        }
    }
    let (mut head, mut tail, mut loops) = (0, 0, usize::MAX);
    for i in 0..n {
        if *s.on.add(i) != 0 && *wait.add(i) == 0 {
            *order.add(tail) = i as u32;
            tail += 1;
        }
    }
    for i in 0..n {
        if *s.out.add(i) != 0 && *s.on.add(i) != 0 && *wait.add(i) > 0 {
            *wait.add(i) = -1_000_000_000;
            *order.add(tail) = i as u32;
            tail += 1;
        }
    } // the outside waits for nothing
    let mut next = w;
    loop {
        while head < tail {
            let i = *order.add(head) as usize;
            head += 1;
            let mut go = |j: usize| {
                *wait.add(j) -= 1;
                if *wait.add(j) == 0 {
                    *order.add(tail) = j as u32;
                    tail += 1;
                }
            };
            if *fx.add(i) < 0.0 {
                go(i - 1);
            }
            if i + 1 < n && *fx.add(i + 1) > 0.0 {
                go(i + 1);
            }
            if i >= w && *fy.add(i) < 0.0 {
                go(i - w);
            }
            if i + w < n && *fy.add(i + w) > 0.0 {
                go(i + w);
            }
        }
        while next < n && !(*s.on.add(next) != 0 && *wait.add(next) > 0) {
            next += 1;
        }
        if next >= n {
            break;
        }
        if loops == usize::MAX {
            loops = tail;
        }
        *wait.add(next) = -1_000_000_000;
        *order.add(tail) = next as u32;
        tail += 1;
    }
    let eddies = loops != usize::MAX;
    // In later turns only a square into which something new blows is worked out again.
    let fresh = s.on;
    let tell = |i: usize| unsafe {
        if *fx.add(i) < 0.0 {
            *fresh.add(i - 1) = 2;
        }
        if *fx.add(i + 1) > 0.0 {
            *fresh.add(i + 1) = 2;
        }
        if *fy.add(i) < 0.0 {
            *fresh.add(i - w) = 2;
        }
        if *fy.add(i + w) > 0.0 {
            *fresh.add(i + w) = 2;
        }
    };
    let (mut turn, mut from, mut far) = (0, 0, 1.0f64);
    let get = |p: *const f64| unsafe { v128_load(p as *const v128) };
    while turn < 10 && far > 1e-3 {
        far = 0.0;
        for o in from..tail {
            let i = *order.add(o) as usize;
            let part = *s.into.add(i);
            if part == 0.0 || (turn > 0 && *fresh.add(i) != 2) {
                continue;
            }
            if eddies {
                *fresh.add(i) = 1;
            }
            let mut new = 0.0;
            let (l, e, u, d) = (*fx.add(i), -*fx.add(i + 1), *fy.add(i), -*fy.add(i + w));
            let at = s.side.add(i * wide);
            let mut k = 0;
            while k < wide {
                let here = at.add(k);
                let mut sum = get(s.start.add(i * wide + k));
                if l > 0.0 {
                    sum = f64x2_add(sum, f64x2_mul(f64x2_splat(l), get(here.sub(wide))));
                }
                if e > 0.0 {
                    sum = f64x2_add(sum, f64x2_mul(f64x2_splat(e), get(here.add(wide))));
                }
                if u > 0.0 {
                    sum = f64x2_add(sum, f64x2_mul(f64x2_splat(u), get(here.sub(w * wide))));
                }
                if d > 0.0 {
                    sum = f64x2_add(sum, f64x2_mul(f64x2_splat(d), get(here.add(w * wide))));
                }
                sum = f64x2_mul(sum, f64x2_splat(part));
                if eddies {
                    let by = f64x2_sub(sum, get(here));
                    for (by, sum) in [
                        (f64x2_extract_lane::<0>(by), f64x2_extract_lane::<0>(sum)),
                        (f64x2_extract_lane::<1>(by), f64x2_extract_lane::<1>(sum)),
                    ] {
                        if by > new * (sum + 1e-3) {
                            new = by / (sum + 1e-3);
                        }
                    }
                }
                v128_store(here as *mut v128, sum);
                k += 2;
            }
            if new > 1e-4 {
                tell(i);
                if new > far {
                    far = new;
                }
            }
        }
        if !eddies {
            break;
        }
        from = loops;
        turn += 1;
    }
    // Their warmth goes the same way.
    let warm = |i: usize, sum: f64| unsafe {
        // T from the warmth that stays and leaves
        let leaves = *s.leaves.add(i);
        let v = *s.vg.add(i) + leaves;
        let (a, b) = (*s.a.add(i) * v + *s.r.add(i) * leaves, *s.b.add(i) * v);
        if !(a > 0.0) || !(sum > 0.0) {
            0.0
        } else {
            2.0 * sum / (a + root(a * a + 2.0 * b * sum))
        }
    };
    let takes =
        |i: usize, t: f64| unsafe { (*s.a.add(i) + *s.r.add(i)) * t + *s.b.add(i) * t * t / 2.0 };
    for i in 0..n {
        let (mut a, mut b, mut r) = (0.0, 0.0, 0.0);
        for (k, it) in kinds.iter().enumerate() {
            let q = *s.side.add(i * wide + k);
            if q > 0.0 {
                a += q * it.a;
                b += q * it.b;
                r += q * it.r;
            }
        }
        *s.a.add(i) = a;
        *s.b.add(i) = b;
        *s.r.add(i) = r;
        if *s.on.add(i) == 0 {
            continue;
        }
        let t = if *s.out.add(i) != 0 {
            *s.t.add(i)
        } else {
            warm(i, *s.warmth.add(i))
        };
        *s.temp.add(i) = t;
        *s.takes.add(i) = takes(i, t);
    }
    (turn, from, far) = (0, 0, 1.0);
    while turn < 10 && far > 1e-3 {
        far = 0.0;
        for o in from..tail {
            let i = *order.add(o) as usize;
            if *s.into.add(i) == 0.0 || (turn > 0 && *fresh.add(i) != 2) {
                continue;
            }
            if eddies {
                *fresh.add(i) = 1;
            }
            let mut sum = *s.warmth.add(i);
            let q = *fx.add(i);
            if q > 0.0 {
                sum += q * *s.takes.add(i - 1);
            }
            let q = *fx.add(i + 1);
            if q < 0.0 {
                sum -= q * *s.takes.add(i + 1);
            }
            let q = *fy.add(i);
            if q > 0.0 {
                sum += q * *s.takes.add(i - w);
            }
            let q = *fy.add(i + w);
            if q < 0.0 {
                sum -= q * *s.takes.add(i + w);
            }
            let t = warm(i, sum);
            let by = (t - *s.temp.add(i)).abs();
            *s.temp.add(i) = t;
            *s.takes.add(i) = takes(i, t);
            if by > 0.03 {
                if eddies {
                    tell(i);
                }
                if by > far * 300.0 {
                    far = by / 300.0;
                }
            }
        }
        if !eddies {
            break;
        }
        from = loops;
        turn += 1;
    }
    // Then it moves, each amount from one side of a face to the other.
    let mut gone = vent;
    for (c, by) in [(0, 1), (1, w)] {
        for j in by..n {
            let q = *s.f[c].add(j);
            if q == 0.0 {
                continue;
            }
            let i = j - by;
            let from = if q > 0.0 { i } else { j };
            let (oi, oj) = (*s.out.add(i) != 0, *s.out.add(j) != 0);
            let (mut mass, mut energy) = (0.0, q * *s.takes.add(from));
            for (k, it) in kinds.iter_mut().enumerate() {
                let dm = q * *s.side.add(from * wide + k);
                if dm == 0.0 {
                    continue;
                }
                mass += dm;
                energy += dm * it.e;
                if oi {
                    it.vent -= dm;
                } else {
                    *it.m.add(i) -= dm;
                }
                if oj {
                    it.vent += dm;
                } else {
                    *it.m.add(j) += dm;
                }
            }
            let high = if oi || oj {
                mass * G * dx * (s.h as f64 - 2.0 - ((if c == 1 && oi { i } else { j }) / w) as f64)
            } else {
                0.0
            };
            if oi {
                gone += energy + high;
            } else {
                *s.u.add(i) -= energy;
            }
            if oj {
                gone -= energy + high;
            } else {
                *s.u.add(j) += energy;
            }
            if c == 1 {
                *s.ky.add(j) += mass * G * dx;
            }
        }
    }
    for it in kinds.iter() {
        for i in 0..n {
            if *it.m.add(i) < 1e-20 {
                *it.m.add(i) = 0.0;
            }
        }
    }
    VENT = gone;
    if eddies {
        tail - loops
    } else {
        0
    }
}
