//! Water and gas in a porous bed. Its squares come as a list, and each has up to four faces: from `first[c]` to `first[c + 1]` in `to`,
//! which is the square on the other side, or -1 for water outside and -2 for gas.
struct Bed {
    first: *const i32,
    to: *const i32,
    way: *const i32,
    full: *const u8,
    g: *const f64,
    beyond: *const f64,
    press: *const f64,
    lead: *mut f64,
    air: *mut f64,
    thin: *const f64,
    diag: *mut f64,
    rest: *mut f64,
    dir: *mut f64,
    turned: *mut f64,
    psi: *mut f64,
    low: *const f64,
    k: *const f64,
}

unsafe fn bed(at: *const usize) -> Bed {
    let p = |n: usize| unsafe { *at.add(n) };
    Bed {
        first: p(0) as _,
        to: p(1) as _,
        way: p(2) as _,
        full: p(3) as _,
        g: p(4) as _,
        beyond: p(5) as _,
        press: p(6) as _,
        lead: p(7) as _,
        air: p(8) as _,
        thin: p(9) as _,
        diag: p(10) as _,
        rest: p(11) as _,
        dir: p(12) as _,
        turned: p(13) as _,
        psi: p(14) as _,
        low: p(15) as _,
        k: p(16) as _,
    }
}

/// Pressure of the gas in the pores of the first `ways` squares of `way`, by conjugate gradients, until no square is more than a pascal
/// off the balance of its faces. `at` lists where the arrays are.
#[no_mangle]
pub unsafe extern "C" fn bed_seep(at: *const usize, ways: usize) {
    let b = bed(at);
    let faces = |c: usize| unsafe { *b.first.add(c) as usize..*b.first.add(c + 1) as usize };
    let ways = core::slice::from_raw_parts(b.way as *const u32, ways);
    let (mut size, mut far) = (0.0, 0.0f64);
    for &c in ways {
        let c = c as usize;
        let (mut a, mut s) = (0.0, 0.0);
        for e in faces(c) {
            let d = *b.to.add(e);
            let f = if d >= 0 {
                let d = d as usize;
                if *b.full.add(d) != 0 {
                    0.0
                } else {
                    let (p, q) = (*b.thin.add(c), *b.thin.add(d));
                    *b.g.add(e) * if p < q { p } else { q }
                }
            } else if d == -2 {
                *b.g.add(e) * *b.thin.add(c)
            } else {
                0.0
            };
            *b.lead.add(e) = f;
            a += f;
            s += f
                * (if d < 0 {
                    *b.press.add(e)
                } else {
                    *b.air.add(d as usize)
                } - *b.air.add(c));
        }
        let by = if a > 0.0 { s / a } else { 0.0 };
        *b.diag.add(c) = a;
        *b.rest.add(c) = s;
        *b.dir.add(c) = by;
        size += s * by;
        if by.abs() > far {
            far = by.abs();
        }
    }
    let mut turn = 0;
    while turn < 300 && far > 1.0 {
        turn += 1;
        let mut along = 0.0;
        for &c in ways {
            let c = c as usize;
            let own = *b.dir.add(c);
            let mut s = *b.diag.add(c) * own;
            for e in faces(c) {
                let d = *b.to.add(e);
                if d >= 0 {
                    s -= *b.lead.add(e) * *b.dir.add(d as usize);
                }
            }
            *b.turned.add(c) = s;
            along += s * own;
        }
        if !(along > 0.0) {
            break;
        }
        let step = size / along;
        let mut next = 0.0;
        far = 0.0;
        for &c in ways {
            let c = c as usize;
            if !(*b.diag.add(c) > 0.0) {
                continue;
            }
            *b.air.add(c) += step * *b.dir.add(c);
            *b.rest.add(c) -= step * *b.turned.add(c);
            let by = *b.rest.add(c) / *b.diag.add(c);
            next += *b.rest.add(c) * by;
            if by.abs() > far {
                far = by.abs();
            }
        }
        let keep = next / size;
        size = next;
        for &c in ways {
            let c = c as usize;
            *b.dir.add(c) = (if *b.diag.add(c) > 0.0 {
                *b.rest.add(c) / *b.diag.add(c)
            } else {
                0.0
            }) + keep * *b.dir.add(c);
        }
    }
}

/// ψ of the water in the full squares, by over-relaxed sweeps one way and the other, to half a pascal.
#[no_mangle]
pub unsafe extern "C" fn bed_level(at: *const usize, n: usize) {
    let b = bed(at);
    let (mut turn, mut far) = (0, f64::INFINITY);
    while turn < 400 && far > 0.5 {
        far = 0.0;
        for q in 0..n {
            let c = if turn & 1 != 0 { n - 1 - q } else { q };
            if *b.full.add(c) == 0 {
                continue;
            }
            let (mut a, mut s) = (0.0, 0.0);
            let own = *b.psi.add(c);
            for e in *b.first.add(c) as usize..*b.first.add(c + 1) as usize {
                let d = *b.to.add(e);
                let other = if d < 0 {
                    *b.beyond.add(e)
                } else {
                    *b.psi.add(d as usize)
                };
                if d == -2 && other >= own {
                    continue;
                }
                let f = *b.g.add(e)
                    * if other > own {
                        if d >= 0 {
                            *b.k.add(d as usize)
                        } else {
                            1.0
                        }
                    } else {
                        *b.k.add(c)
                    };
                a += f;
                s += f * other;
            }
            let low = *b.low.add(c);
            let mut now = if a > 0.0 { s / a } else { low };
            if now < low {
                now = low;
            }
            let next = own + 1.5 * (now - own);
            *b.psi.add(c) = if next > low { next } else { low };
            let by = (now - own).abs();
            if by > far {
                far = by;
            }
        }
        turn += 1;
    }
}

/// How much of the water that wants to go over each face can, so that no square takes more than it has room for, nor gives more than it
/// has. Flow e takes `much[e]` from square `c[e]` to `d[e]`; -1 is outside. All water runs from high ψ to low, so a sweep that way carries
/// what is missing through the whole bed, and one the other way carries what doesn't fit.
#[no_mangle]
pub unsafe extern "C" fn bed_share(at: *const usize, n: usize, all: usize, dt: f64) {
    let psi = bed(at).psi;
    let p = |n: usize| unsafe { *at.add(17 + n) };
    let (c, d, much) = (p(0) as *const i32, p(1) as *const i32, p(2) as *const f64);
    let (in_at, from_at, into, from, down) = (
        p(3) as *mut u32,
        p(4) as *mut u32,
        p(5) as *mut u32,
        p(6) as *mut u32,
        p(7) as *mut u32,
    );
    let (come, leave, have, space, give, take) = (
        p(8) as *const f64,
        p(9) as *const f64,
        p(10) as *const f64,
        p(11) as *const f64,
        p(12) as *mut f64,
        p(13) as *mut f64,
    );
    core::ptr::write_bytes(in_at, 0, n + 2);
    core::ptr::write_bytes(from_at, 0, n + 2);
    for e in 0..all {
        if *c.add(e) >= 0 {
            *from_at.add(*c.add(e) as usize + 2) += 1;
        }
        if *d.add(e) >= 0 {
            *in_at.add(*d.add(e) as usize + 2) += 1;
        }
    }
    for q in 2..n + 2 {
        *from_at.add(q) += *from_at.add(q - 1);
        *in_at.add(q) += *in_at.add(q - 1);
    }
    for e in 0..all {
        let put = |list: *mut u32, ends: *mut u32, square: i32| {
            if square >= 0 {
                let end = ends.add(square as usize + 1);
                *list.add(*end as usize) = e as u32;
                *end += 1;
            }
        };
        put(from, from_at, *c.add(e));
        put(into, in_at, *d.add(e));
    }
    for q in 0..n {
        *give.add(q) = 1.0;
        *take.add(q) = 1.0;
    }
    let down = sort(down, p(14) as *mut u32, psi, n);
    let least = |a: f64, b: f64| if a < b { a } else { b };
    let (mut turn, mut off) = (0, 1.0);
    while turn < 50 && off > 1e-9 {
        off = 0.0;
        for &q in down.iter() {
            let q = q as usize;
            if !(*leave.add(q) > 0.0) {
                continue;
            }
            let mut sum = 0.0;
            for k in *in_at.add(q)..*in_at.add(q + 1) {
                let e = *into.add(k as usize) as usize;
                sum += *much.add(e)
                    * least(
                        if *c.add(e) < 0 {
                            1.0
                        } else {
                            *give.add(*c.add(e) as usize)
                        },
                        *take.add(q),
                    );
            }
            let to = least(*give.add(q), (*have.add(q) / dt + sum) / *leave.add(q));
            if *give.add(q) - to > off {
                off = *give.add(q) - to;
            }
            *give.add(q) = to;
        }
        for &q in down.iter().rev() {
            let q = q as usize;
            if !(*come.add(q) > 0.0) {
                continue;
            }
            let mut sum = 0.0;
            for k in *from_at.add(q)..*from_at.add(q + 1) {
                let e = *from.add(k as usize) as usize;
                sum += *much.add(e)
                    * least(
                        if *d.add(e) < 0 {
                            1.0
                        } else {
                            *take.add(*d.add(e) as usize)
                        },
                        *give.add(q),
                    );
            }
            let to = least(*take.add(q), (*space.add(q) / dt + sum) / *come.add(q));
            if *take.add(q) - to > off {
                off = *take.add(q) - to;
            }
            *take.add(q) = to;
        }
        turn += 1;
    }
}

/// The flows in the order of the ψ that they come from, highest first.
#[no_mangle]
pub unsafe extern "C" fn bed_sort(at: *const usize, all: usize) {
    let p = |n: usize| unsafe { *at.add(n) };
    let list = p(33) as *mut u32;
    let done = sort(list, p(31) as *mut u32, p(32) as *const f64, all);
    if done.as_ptr() != list {
        core::ptr::copy_nonoverlapping(done.as_ptr(), list, all);
    }
}
/// The numbers from 0 to n, from the highest key to the lowest and else as they are, by merging longer and longer runs. The answer is in `a` or `b`.
unsafe fn sort<'a>(mut a: *mut u32, mut b: *mut u32, key: *const f64, n: usize) -> &'a [u32] {
    for q in 0..n {
        *a.add(q) = q as u32;
    }
    let mut run = 1;
    while run < n {
        let mut start = 0;
        while start < n {
            let (mid, end) = ((start + run).min(n), (start + 2 * run).min(n));
            let (mut i, mut j) = (start, mid);
            for q in start..end {
                let left = i < mid
                    && (j >= end || *key.add(*a.add(i) as usize) >= *key.add(*a.add(j) as usize));
                *b.add(q) = if left {
                    i += 1;
                    *a.add(i - 1)
                } else {
                    j += 1;
                    *a.add(j - 1)
                };
            }
            start = end;
        }
        core::mem::swap(&mut a, &mut b);
        run *= 2;
    }
    core::slice::from_raw_parts(a, n)
}
