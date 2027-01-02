//! The pressure at the end of a step: conjugate gradients with a multigrid cycle to begin each round.
//!
//! Every square belongs to one of two colours, as on a chessboard, and all its neighbours to the other. Here each colour has an array
//! of its own, in which the neighbours of four squares side by side also lie side by side. The rounds run in single precision, on what
//! is still missing. What the answer leaves over is worked out in double precision before and after, so it is as good as asked for.
use core::arch::wasm32::*;

#[link(wasm_import_module = "card")]
extern "C" {
    /// Rounds on the graphics card (js/joule-card.js), until what is left over is less than `enough`. It adds what it finds to the
    /// pressures, and gives the number of rounds, or 0 where it can't. `fresh` says that the weights are new.
    fn solve(fresh: u32, enough: f64) -> u32;
}

const PAD: usize = 4;
const LEVELS: usize = 16;

type Two = [*mut f32; 2];
#[derive(Clone, Copy)]
struct Level {
    w: usize,
    h: usize,
    row: usize, // floats from one row to the next. The last four of each row are always zero
    left: Two,
    right: Two,
    up: Two,
    down: Two,
    inv: Two, // one over the weight of a square with its neighbours, or 0 where there is nothing to solve
    x: Two,
    b: Two,
    // The same weights as whole rows in double precision, to build the next level from.
    own: *mut f64,
    wx: *mut f64,
    wy: *mut f64,
}
const NONE: Two = [core::ptr::null_mut(); 2];
const EMPTY: Level = Level {
    w: 0,
    h: 0,
    row: 0,
    left: NONE,
    right: NONE,
    up: NONE,
    down: NONE,
    inv: NONE,
    x: NONE,
    b: NONE,
    own: core::ptr::null_mut(),
    wx: core::ptr::null_mut(),
    wy: core::ptr::null_mut(),
};

struct Solver {
    count: usize,
    levels: [Level; LEVELS],
    s: Two, // V/dt of each square, by which its own pressure resists
    p: Two,
    ap: Two,
    d: Two,
    line: *mut f32,
    // The box's own arrays.
    x: *mut f64,
    b: *const f64,
    out: *const u8,
    sum: *mut f64,
    left: *mut f64,
    queue: *mut u32,
    mark: *mut u8,
    ends: *mut u32,
    pockets: usize,
    card: bool, // whether the rounds run on the graphics card
    pr: *mut f64,
    pp: *mut f64,
    pq: *mut f64,
    over: f64,
}
static mut S: Solver = Solver {
    count: 0,
    levels: [EMPTY; LEVELS],
    s: NONE,
    p: NONE,
    ap: NONE,
    d: NONE,
    line: core::ptr::null_mut(),
    x: core::ptr::null_mut(),
    b: core::ptr::null(),
    out: core::ptr::null(),
    sum: core::ptr::null_mut(),
    left: core::ptr::null_mut(),
    queue: core::ptr::null_mut(),
    mark: core::ptr::null_mut(),
    ends: core::ptr::null_mut(),
    pockets: 0,
    card: false,
    pr: core::ptr::null_mut(),
    pp: core::ptr::null_mut(),
    pq: core::ptr::null_mut(),
    over: 0.0,
};

/// Hands out the scratch room, or with `at` = 0 only counts it.
struct Room(usize, usize);
impl Room {
    fn take(&mut self, bytes: usize) -> usize {
        let at = self.0 + self.1;
        self.1 += (bytes + 15) & !15;
        at
    }
    fn whole(&mut self, n: usize) -> *mut f64 {
        self.take(8 * n) as *mut f64
    }
    fn two(&mut self, l: &Level) -> Two {
        let size = 4 * ((l.h + 2) * l.row + 2 * PAD);
        [0, 1].map(|_| (self.take(size) + 4 * (l.row + PAD)) as *mut f32)
    }
}

/// Sets the scratch room out from `at`, and gives how many bytes it takes. With `at` = 0 it only counts. All of it must start as zeros.
/// The box has `w` × `h` squares, its edge included. `x`, `b`, `own`, `wx`, `wy` and `out` are its own arrays.
#[no_mangle]
pub unsafe extern "C" fn pressure_setup(
    at: usize,
    w: usize,
    h: usize,
    x: *mut f64,
    b: *const f64,
    own: *mut f64,
    wx: *mut f64,
    wy: *mut f64,
    out: *const u8,
) -> usize {
    let s = &mut *core::ptr::addr_of_mut!(S);
    let mut room = Room(at, 0);
    let (mut lw, mut lh, n) = (w, h, w * h);
    s.count = 0;
    loop {
        let mut l = Level {
            w: lw,
            h: lh,
            row: (((lw + 1) / 2 + 3) & !3) + PAD,
            ..EMPTY
        };
        l.left = room.two(&l);
        l.right = room.two(&l);
        l.up = room.two(&l);
        l.down = room.two(&l);
        l.inv = room.two(&l);
        l.x = room.two(&l);
        l.b = room.two(&l);
        if s.count == 0 {
            l.own = own;
            l.wx = wx;
            l.wy = wy;
        } else {
            let n = lw * lh + lw + 1;
            l.own = room.whole(n);
            l.wx = room.whole(n);
            l.wy = room.whole(n);
        }
        s.levels[s.count] = l;
        s.count += 1;
        if lw <= 6 || lh <= 6 || s.count == LEVELS {
            break;
        }
        lw = (lw + 1) / 2;
        lh = (lh + 1) / 2;
    }
    let top = s.levels[0];
    s.s = room.two(&top);
    s.p = room.two(&top);
    s.ap = room.two(&top);
    s.d = room.two(&top);
    s.line = room.take(4 * (w + 16)) as *mut f32;
    s.sum = room.whole(n);
    s.left = room.whole(n);
    s.pr = room.whole(n);
    s.pp = room.whole(n);
    s.pq = room.whole(n);
    s.queue = room.take(4 * n) as *mut u32;
    s.ends = room.take(4 * (n + 1)) as *mut u32;
    s.mark = room.take(n) as *mut u8;
    s.x = x;
    s.b = b;
    s.out = out;
    room.1
}

/// Whether the rounds run on the graphics card from here on. What they leave over is worked out here all the same, in double precision.
#[no_mangle]
pub unsafe extern "C" fn pressure_card(on: u32) {
    (*core::ptr::addr_of_mut!(S)).card = on != 0;
}
/// Where the card finds what it needs: of level `n` its width, its height and its weights, and of the box one over the sum of them, what is left over, and the pressures.
#[no_mangle]
pub unsafe extern "C" fn pressure_place(n: usize, which: u32) -> usize {
    let s = &*core::ptr::addr_of!(S);
    if n >= s.count {
        return 0;
    }
    let l = &s.levels[n];
    match which {
        0 => l.w,
        1 => l.h,
        2 => l.own as usize,
        3 => l.wx as usize,
        4 => l.wy as usize,
        5 => s.sum as usize,
        6 => s.left as usize,
        _ => s.x as usize,
    }
}

unsafe fn get(p: *mut f32, i: isize) -> v128 {
    v128_load(p.offset(i) as *const v128)
}
unsafe fn put(p: *mut f32, i: isize, v: v128) {
    v128_store(p.offset(i) as *mut v128, v)
}

/// The weights of the neighbours of square `i` of colour `c`, in a row whose squares of that colour start at `o`, times what stands in them.
#[inline(always)]
unsafe fn round(l: &Level, c: usize, x: *mut f32, i: isize, o: isize) -> v128 {
    let row = l.row as isize;
    let a = f32x4_mul(get(l.left[c], i), get(x, i + o - 1));
    let b = f32x4_mul(get(l.right[c], i), get(x, i + o));
    let u = f32x4_mul(get(l.up[c], i), get(x, i - row));
    let d = f32x4_mul(get(l.down[c], i), get(x, i + row));
    f32x4_add(f32x4_add(a, b), f32x4_add(u, d))
}
/// The weights times how far the square, with `own` in it, stands above its neighbours. Its own weight is a hundred thousand times less than
/// theirs, so a sum of them all would lose it in single precision.
#[inline(always)]
unsafe fn apart(l: &Level, c: usize, x: *mut f32, own: v128, i: isize, o: isize) -> v128 {
    let row = l.row as isize;
    let a = f32x4_mul(get(l.left[c], i), f32x4_sub(own, get(x, i + o - 1)));
    let b = f32x4_mul(get(l.right[c], i), f32x4_sub(own, get(x, i + o)));
    let u = f32x4_mul(get(l.up[c], i), f32x4_sub(own, get(x, i - row)));
    let d = f32x4_mul(get(l.down[c], i), f32x4_sub(own, get(x, i + row)));
    f32x4_add(f32x4_add(a, b), f32x4_add(u, d))
}
/// Squares of one colour take what their neighbours, which are all of the other, ask for.
unsafe fn sweep(l: &Level, c: usize) {
    let (x, from, b, inv) = (l.x[c], l.x[1 - c], l.b[c], l.inv[c]);
    for y in 0..l.h {
        let (start, o) = ((y * l.row) as isize, ((y + c) & 1) as isize);
        let mut i = start;
        while i < start + (l.row - PAD) as isize {
            put(
                x,
                i,
                f32x4_mul(f32x4_add(get(b, i), round(l, c, from, i, o)), get(inv, i)),
            );
            i += 4;
        }
    }
}
/// One multigrid cycle from nothing: sweep, solve what is left on a grid of half the size, and sweep back.
unsafe fn cycle(s: &Solver, n: usize) {
    let l = &s.levels[n];
    let wide = (l.row - PAD) as isize;
    if n + 1 == s.count {
        for c in 0..2 {
            core::ptr::write_bytes(l.x[c], 0, l.h * l.row);
        }
        for _ in 0..8 {
            sweep(l, 0);
            sweep(l, 1);
        }
        for _ in 0..8 {
            sweep(l, 1);
            sweep(l, 0);
        }
        return;
    }
    // Where all others are zero, the first colour needs none of them, and after the second only the first has anything left over.
    let mut i = 0;
    while i < (l.h * l.row) as isize {
        put(l.x[0], i, f32x4_mul(get(l.b[0], i), get(l.inv[0], i)));
        i += 4;
    }
    sweep(l, 1);
    let m = &s.levels[n + 1];
    let line = s.line;
    for y in 0..m.h {
        let (first, at) = ((2 * y * l.row) as isize, (y * m.row) as isize);
        let two = 2 * y + 1 < l.h;
        let mut i = 0;
        while i < wide {
            let mut sum = round(l, 0, l.x[1], first + i, 0);
            if two {
                sum = f32x4_add(sum, round(l, 0, l.x[1], first + l.row as isize + i, 1));
            }
            put(line, i, sum);
            i += 4;
        }
        put(line, wide, f32x4_splat(0.0));
        let (even, odd) = (m.b[y & 1], m.b[1 - (y & 1)]);
        let mut i = 0;
        while i < (m.row - PAD) as isize {
            let (a, b) = (
                get(line, 2 * i),
                if 2 * i + 4 <= wide {
                    get(line, 2 * i + 4)
                } else {
                    f32x4_splat(0.0)
                },
            );
            put(even, at + i, i32x4_shuffle::<0, 2, 4, 6>(a, b));
            put(odd, at + i, i32x4_shuffle::<1, 3, 5, 7>(a, b));
            i += 4;
        }
    }
    cycle(s, n + 1);
    // Only the first colour, since the second is worked out afresh from it.
    for y in 0..m.h {
        let (first, at) = ((2 * y * l.row) as isize, (y * m.row) as isize);
        let (even, odd) = (m.x[y & 1], m.x[1 - (y & 1)]);
        let mut i = 0;
        while 2 * i < wide {
            let (a, b) = (get(even, at + i), get(odd, at + i));
            put(line, 2 * i, i32x4_shuffle::<0, 4, 1, 5>(a, b));
            put(line, 2 * i + 4, i32x4_shuffle::<2, 6, 3, 7>(a, b));
            i += 4;
        }
        for y in 2 * y..(2 * y + 2).min(l.h) {
            let start = if y & 1 == 0 {
                first
            } else {
                first + l.row as isize
            };
            let mut i = 0;
            while i < wide {
                let on = f32x4_gt(get(l.inv[0], start + i), f32x4_splat(0.0));
                put(
                    l.x[0],
                    start + i,
                    f32x4_add(get(l.x[0], start + i), v128_and(on, get(line, i))),
                );
                i += 4;
            }
        }
    }
    sweep(l, 1);
    sweep(l, 0);
}

unsafe fn sum4(v: v128) -> f64 {
    let t = f64x2_add(
        f64x2_promote_low_f32x4(v),
        f64x2_promote_low_f32x4(i32x4_shuffle::<2, 3, 0, 1>(v, v)),
    );
    f64x2_extract_lane::<0>(t) + f64x2_extract_lane::<1>(t)
}

/// What the pressures leave over, in double precision, and its square summed.
#[inline(never)]
unsafe fn residual(s: &mut Solver) -> f64 {
    let l = s.levels[0];
    let (w, h) = (l.w, l.h);
    let mut all = f64x2_splat(0.0);
    for y in 1..h - 1 {
        let mut i = y * w;
        let end = i + w;
        while i + 2 <= end {
            let at = |p: *const f64, i: usize| unsafe { v128_load(p.add(i) as *const v128) };
            let own = at(s.sum, i);
            let mut a = f64x2_mul(own, at(s.x, i));
            a = f64x2_sub(a, f64x2_mul(at(l.wx, i), at(s.x, i - 1)));
            a = f64x2_sub(a, f64x2_mul(at(l.wx, i + 1), at(s.x, i + 1)));
            a = f64x2_sub(a, f64x2_mul(at(l.wy, i), at(s.x, i - w)));
            a = f64x2_sub(a, f64x2_mul(at(l.wy, i + w), at(s.x, i + w)));
            let r = v128_and(f64x2_gt(own, f64x2_splat(0.0)), f64x2_sub(at(s.b, i), a));
            v128_store(s.left.add(i) as *mut v128, r);
            all = f64x2_add(all, f64x2_mul(r, r));
            i += 2;
        }
        if i < end {
            *s.left.add(i) = 0.0;
        } // the last one is the edge
    }
    f64x2_extract_lane::<0>(all) + f64x2_extract_lane::<1>(all)
}

/// Splits whole rows by colour.
#[inline(never)]
unsafe fn split(l: &Level, from: *const f64, to: Two) {
    for y in 0..l.h {
        for c in 0..2 {
            let (o, t, f) = ((y + c) & 1, to[c].add(y * l.row), from.add(y * l.w));
            let n = (l.w - o + 1) / 2;
            let mut k = 0;
            while k + 2 <= n && 2 * k + o + 4 <= l.w {
                let (a, b) = (
                    v128_load(f.add(2 * k + o) as *const v128),
                    v128_load(f.add(2 * k + o + 2) as *const v128),
                );
                v128_store64_lane::<0>(
                    f32x4_demote_f64x2_zero(i64x2_shuffle::<0, 2>(a, b)),
                    t.add(k) as *mut u64,
                );
                k += 2;
            }
            while k < n {
                *t.add(k) = *f.add(2 * k + o) as f32;
                k += 1;
            }
        }
    }
}
#[inline(never)]
unsafe fn join(l: &Level, from: Two, add_to: *mut f64) {
    for y in 1..l.h - 1 {
        for c in 0..2 {
            let (o, f, t) = ((y + c) & 1, from[c].add(y * l.row), add_to.add(y * l.w));
            for k in 0..(l.w - o + 1) / 2 {
                *t.add(2 * k + o) += *f.add(k) as f64;
            }
        }
    }
}

/// Sets up the weights of every level from those of the box. `again` says that the same faces are open as last time.
pub unsafe fn pressure_solve(most: f64, again: u32) -> u32 {
    let s = &mut *core::ptr::addr_of_mut!(S);
    let top = s.levels[0];
    let (w, n) = (top.w, top.w * top.h);
    for y in 0..top.h {
        for i in y * w..(y + 1) * w {
            *s.sum.add(i) = if *s.out.add(i) != 0 {
                0.0
            } else {
                *top.own.add(i)
                    + *top.wx.add(i)
                    + *top.wy.add(i)
                    + *top.wx.add(i + 1)
                    + *top.wy.add(i + w)
            };
        }
    }
    if again == 0 {
        find(s, w, n);
    }
    pockets(s, w);
    build(s);
    polish(s, most)
}
/// Goes on from there, until what is left over is less than `most`, as the sum of its squares. Gives the number of rounds.
pub unsafe fn pressure_polish(most: f64) -> u32 {
    polish(&mut *core::ptr::addr_of_mut!(S), most)
}
/// What was left over after the last one.
pub unsafe fn pressure_over() -> f64 {
    (*core::ptr::addr_of!(S)).over
}

#[inline(never)]
unsafe fn build(s: &mut Solver) {
    for n in 0..s.count {
        let l = s.levels[n];
        if n > 0 {
            let f = s.levels[n - 1];
            let cells = l.w * l.h;
            for p in [l.own, l.wx, l.wy] {
                core::ptr::write_bytes(p, 0, cells);
            }
            for y in 0..f.h {
                for x in 0..f.w {
                    let (i, j) = (y * f.w + x, (y >> 1) * l.w + (x >> 1));
                    if n == 1 {
                        if !(*s.sum.add(i) > 0.0) {
                            continue;
                        }
                        // A face to the outside holds the pressure, as extra weight on the square itself. Here no square is at the edge.
                        let mut own = *f.own.add(i);
                        if *s.out.add(i - 1) != 0 {
                            own += *f.wx.add(i);
                        } else if x & 1 == 0 {
                            *l.wx.add(j) += *f.wx.add(i) / 2.0;
                        }
                        if *s.out.add(i - f.w) != 0 {
                            own += *f.wy.add(i);
                        } else if y & 1 == 0 {
                            *l.wy.add(j) += *f.wy.add(i) / 2.0;
                        }
                        if *s.out.add(i + 1) != 0 {
                            own += *f.wx.add(i + 1);
                        }
                        if *s.out.add(i + f.w) != 0 {
                            own += *f.wy.add(i + f.w);
                        }
                        *l.own.add(j) += own;
                    } else {
                        *l.own.add(j) += *f.own.add(i);
                        if x > 0 && x & 1 == 0 {
                            *l.wx.add(j) += *f.wx.add(i) / 2.0;
                        }
                        if y > 0 && y & 1 == 0 {
                            *l.wy.add(j) += *f.wy.add(i) / 2.0;
                        }
                    }
                }
            }
        }
        for y in 0..l.h {
            for x in 0..l.w {
                let (i, c, k) = (y * l.w + x, (x + y) & 1, y * l.row + (x >> 1));
                let (left, up) = (*l.wx.add(i), *l.wy.add(i));
                let right = if x + 1 < l.w { *l.wx.add(i + 1) } else { 0.0 };
                let down = if y + 1 < l.h { *l.wy.add(i + l.w) } else { 0.0 };
                let sum = if n == 0 {
                    *s.sum.add(i)
                } else {
                    *l.own.add(i) + left + up + right + down
                };
                let on = if sum > 0.0 { 1.0 } else { 0.0 };
                *l.left[c].add(k) = (on * left) as f32;
                *l.right[c].add(k) = (on * right) as f32;
                *l.up[c].add(k) = (on * up) as f32;
                *l.down[c].add(k) = (on * down) as f32;
                *l.inv[c].add(k) = if sum > 0.0 { (1.0 / sum) as f32 } else { 0.0 };
                if n == 0 {
                    *s.s[c].add(k) = (on * *l.own.add(i)) as f32;
                }
            }
        }
    }
}

#[inline(never)]
unsafe fn polish(s: &mut Solver, most: f64) -> u32 {
    let top = s.levels[0];
    let (all, row) = ((top.h * top.row) as isize, top.row);
    let mut rounds = 0;
    let mut left = residual(s);
    let mut fresh = 1;
    while s.card && left > most && rounds < 60 {
        let n = solve(fresh, (most * 0.8).max(left * 1e-9));
        if n == 0 {
            break; // the loop below goes on from here
        }
        rounds += n;
        fresh = 0;
        let was = left;
        left = residual(s);
        if !(left < was * 0.25) {
            break;
        }
    }
    while left > most && rounds < 60 {
        split(&top, s.left, top.b);
        for c in 0..2 {
            core::ptr::write_bytes(s.d[c], 0, top.h * row);
        }
        // Single precision holds about seven digits, so after some of them the double one looks again.
        let enough = (most * 0.8).max(left * 1e-9);
        let (mut rz, mut n) = (0.0, 0);
        let (r, z) = (top.b, top.x);
        while left > enough && rounds < 60 {
            cycle(s, 0);
            let mut now = 0.0;
            for c in 0..2 {
                for y in 0..top.h {
                    let (mut i, mut t) = ((y * row) as isize, f32x4_splat(0.0));
                    let end = i + (row - PAD) as isize;
                    while i < end {
                        t = f32x4_add(t, f32x4_mul(get(r[c], i), get(z[c], i)));
                        i += 4;
                    }
                    now += sum4(t);
                }
            }
            if !(now > 0.0) {
                break;
            }
            let beta = f32x4_splat(if n > 0 { (now / rz) as f32 } else { 0.0 });
            rz = now;
            for c in 0..2 {
                let mut i = 0;
                while i < all {
                    put(
                        s.p[c],
                        i,
                        f32x4_add(get(z[c], i), f32x4_mul(beta, get(s.p[c], i))),
                    );
                    i += 4;
                }
            }
            let mut along = 0.0;
            for c in 0..2 {
                for y in 0..top.h {
                    let (mut i, mut t, o) =
                        ((y * row) as isize, f32x4_splat(0.0), ((y + c) & 1) as isize);
                    let end = i + (row - PAD) as isize;
                    while i < end {
                        let own = get(s.p[c], i);
                        let a = f32x4_add(
                            f32x4_mul(get(s.s[c], i), own),
                            apart(&top, c, s.p[1 - c], own, i, o),
                        );
                        put(s.ap[c], i, a);
                        t = f32x4_add(t, f32x4_mul(a, own));
                        i += 4;
                    }
                    along += sum4(t);
                }
            }
            if !(along > 0.0) {
                break;
            }
            let alpha = f32x4_splat((rz / along) as f32);
            left = 0.0;
            for c in 0..2 {
                for y in 0..top.h {
                    let (mut i, mut t) = ((y * row) as isize, f32x4_splat(0.0));
                    let end = i + (row - PAD) as isize;
                    while i < end {
                        put(
                            s.d[c],
                            i,
                            f32x4_add(get(s.d[c], i), f32x4_mul(alpha, get(s.p[c], i))),
                        );
                        let v = f32x4_sub(get(r[c], i), f32x4_mul(alpha, get(s.ap[c], i)));
                        put(r[c], i, v);
                        t = f32x4_add(t, f32x4_mul(v, v));
                        i += 4;
                    }
                    left += sum4(t);
                }
            }
            rounds += 1;
            n += 1;
        }
        join(&top, s.d, s.x);
        let was = left;
        left = residual(s);
        if n == 0 || !(was.is_finite()) {
            break;
        }
    }
    s.over = left;
    rounds
}

// --- small closed pockets ----------------------------------------------------------------------------------------

/// Small closed pockets each have a pressure of their own: which squares they have. All in one line, with where each ends.
#[inline(never)]
unsafe fn find(s: &mut Solver, w: usize, n: usize) {
    let l = s.levels[0];
    let (mark, queue) = (s.mark, s.queue);
    core::ptr::write_bytes(mark, 0, n);
    let mut tail = 0;
    let reach = |mut head: usize, mut tail: usize| unsafe {
        while head < tail {
            let i = *queue.add(head) as usize;
            head += 1;
            let mut go = |open: f64, j: usize| {
                if open > 0.0 && *mark.add(j) == 0 {
                    *mark.add(j) = 1;
                    *queue.add(tail) = j as u32;
                    tail += 1;
                }
            };
            go(*l.wx.add(i), i.wrapping_sub(1));
            go(*l.wx.add(i + 1), i + 1);
            if i >= w {
                go(*l.wy.add(i), i - w);
            }
            if i + w < n {
                go(*l.wy.add(i + w), i + w);
            }
        }
        tail
    };
    for i in 0..n {
        if *s.out.add(i) == 1 {
            *mark.add(i) = 1;
            *queue.add(tail) = i as u32;
            tail += 1;
        }
    }
    reach(0, tail); // all that is open to the outside
    s.pockets = 0;
    tail = 0;
    *s.ends = 0;
    for i in w..n - w {
        if *mark.add(i) != 0 || !(*s.sum.add(i) > 0.0) {
            continue;
        }
        *mark.add(i) = 1;
        *queue.add(tail) = i as u32;
        let end = reach(tail, tail + 1);
        if end - tail > 60 {
            continue;
        } // a big one is solved with the rest
        tail = end;
        s.pockets += 1;
        *s.ends.add(s.pockets) = tail as u32;
    }
}
/// They are solved by themselves, since on a coarser grid they would mix with what is round them.
#[inline(never)]
unsafe fn pockets(s: &mut Solver, w: usize) {
    let l = s.levels[0];
    let (x, b, sum, own, r, p, q) = (s.x, s.b, s.sum, l.own, s.pr, s.pp, s.pq);
    let times = |v: *mut f64, j: usize| unsafe {
        *l.wx.add(j) * *v.add(j - 1)
            + *l.wx.add(j + 1) * *v.add(j + 1)
            + *l.wy.add(j) * *v.add(j - w)
            + *l.wy.add(j + w) * *v.add(j + w)
    };
    for n in 0..s.pockets {
        let (from, to) = (*s.ends.add(n) as usize, *s.ends.add(n + 1) as usize);
        let its = core::slice::from_raw_parts(s.queue.add(from), to - from);
        if let [j] = its {
            let j = *j as usize;
            *x.add(j) = *b.add(j) / *sum.add(j);
        } else {
            // The mean first: what passes between its squares cancels in the sum over all of them.
            let (mut off, mut all, mut rz) = (0.0, 0.0, 0.0);
            for &j in its {
                let j = j as usize;
                off += *b.add(j) - *own.add(j) * *x.add(j);
                all += *own.add(j);
            }
            for &j in its {
                *x.add(j as usize) += off / all;
            }
            for &j in its {
                let j = j as usize;
                *r.add(j) = *b.add(j) - *sum.add(j) * *x.add(j) + times(x, j);
                *p.add(j) = 0.0;
            }
            for turn in 0..150 {
                let (mut now, mut far, mut along) = (0.0, 0.0f64, 0.0);
                for &j in its {
                    let j = j as usize;
                    let (e, d) = (*r.add(j), (*r.add(j) / *own.add(j)).abs());
                    now += e * e / *sum.add(j);
                    if d > far {
                        far = d;
                    }
                }
                if far < 0.3 {
                    break;
                }
                let beta = if turn > 0 { now / rz } else { 0.0 };
                rz = now;
                for &j in its {
                    let j = j as usize;
                    *p.add(j) = *r.add(j) / *sum.add(j) + beta * *p.add(j);
                }
                for &j in its {
                    let j = j as usize;
                    let a = *sum.add(j) * *p.add(j) - times(p, j);
                    *q.add(j) = a;
                    along += *p.add(j) * a;
                }
                if !(along > 0.0) {
                    break;
                }
                let alpha = rz / along;
                for &j in its {
                    let j = j as usize;
                    *x.add(j) += alpha * *p.add(j);
                    *r.add(j) -= alpha * *q.add(j);
                }
            }
            for &j in its {
                *p.add(j as usize) = 0.0;
            }
        }
        for &j in its {
            *sum.add(j as usize) = 0.0;
        }
    }
}
