//! Hard discs with an optional square well, from one event to the next.

const HEIGHT: f64 = 0.5;
const NONE: u32 = u32::MAX;
/// More than can lie between one and one and a half diameters.
const BONDS: usize = 16;

// What an event is, where it is not another disc.
const WALL_X: i32 = -1;
const CELL_X: i32 = -2;
const WALL_Y: i32 = -3;
const CELL_Y: i32 = -4;

#[derive(Clone, Copy)]
struct Event {
    when: f64,
    one: u32,
    two: i32,
    s1: u32,
    s2: u32,
}

pub struct Discs {
    count: usize,
    na: usize,
    walls: Option<f64>,
    well: bool,
    d2: f64,
    r2: f64,
    jump: f64,
    nx: usize,
    ny: usize,
    /// Of each disc x, y, vx, vy and the time at which they held.
    pub state: Vec<[f64; 5]>,
    stamp: Vec<u32>,
    column: Vec<u32>,
    row: Vec<u32>,
    head: Vec<u32>,
    next: Vec<u32>,
    prev: Vec<u32>,
    bonds: Vec<[u32; BONDS]>,
    bonded: Vec<u8>,
    heap: Vec<Event>,
    places: Vec<f64>,
    pub list: Vec<u32>,
}

fn cell(v: f64, n: usize) -> u32 {
    (v * n as f64).floor().max(0.).min((n - 1) as f64) as u32
}

impl Discs {
    pub fn new(count: usize, na: usize, cut: f64, well: f64, d: f64) -> Self {
        let reach = if well > 0. { 1.5 * d } else { d };
        let side = (1.01 * reach).max((2. * HEIGHT / count as f64).sqrt());
        let nx = (1. / side).floor().max(1.) as usize;
        let ny = (HEIGHT / side).floor().max(1.) as usize;
        Discs {
            count,
            na,
            walls: Some(cut),
            well: well > 0.,
            d2: d * d,
            r2: reach * reach,
            jump: 4. * well,
            nx,
            ny,
            state: vec![[0.; 5]; count],
            stamp: vec![0; count],
            column: vec![0; count],
            row: vec![0; count],
            head: vec![NONE; nx * ny],
            next: vec![NONE; count],
            prev: vec![NONE; count],
            bonds: vec![[NONE; BONDS]; count],
            bonded: vec![0; count],
            heap: Vec::with_capacity(4 * count + 64),
            places: vec![0.; 2 * count],
            list: Vec::new(),
        }
    }

    #[inline(always)]
    fn at(&self, i: usize) -> [f64; 5] {
        self.state[i]
    }

    fn push(&mut self, when: f64, one: usize, two: i32) {
        let event = Event {
            when,
            one: one as u32,
            two,
            s1: self.stamp[one],
            s2: if two < 0 { 0 } else { self.stamp[two as usize] },
        };
        let mut k = self.heap.len();
        self.heap.push(event);
        while k > 0 {
            let up = (k - 1) >> 1;
            if self.heap[up].when <= when {
                break;
            }
            self.heap[k] = self.heap[up];
            k = up;
        }
        self.heap[k] = event;
    }

    fn pop(&mut self) {
        let Some(event) = self.heap.pop() else { return };
        let heap = &mut self.heap[..];
        let last = heap.len();
        if last == 0 {
            return;
        }
        let mut k = 0;
        loop {
            let mut c = 2 * k + 1;
            if c >= last {
                break;
            }
            if c + 1 < last && heap[c + 1].when < heap[c].when {
                c += 1;
            }
            if heap[c].when >= event.when {
                break;
            }
            heap[k] = heap[c];
            k = c;
        }
        heap[k] = event;
    }

    fn has(&self, i: usize, j: usize) -> bool {
        self.bonds[i][..self.bonded[i] as usize].contains(&(j as u32))
    }
    fn bond(&mut self, i: usize, j: usize) -> bool {
        for (i, j) in [(i, j), (j, i)] {
            let k = self.bonded[i] as usize;
            if k == BONDS {
                return false;
            }
            self.bonds[i][k] = j as u32;
            self.bonded[i] += 1;
        }
        true
    }
    fn part(&mut self, i: usize, j: usize) {
        for (i, j) in [(i, j), (j, i)] {
            let last = self.bonded[i] as usize - 1;
            let k = self.bonds[i][..=last].iter().position(|&b| b == j as u32);
            self.bonds[i][k.unwrap()] = self.bonds[i][last];
            self.bonded[i] -= 1;
        }
    }

    fn enter(&mut self, i: usize) {
        let c = self.row[i] as usize * self.nx + self.column[i] as usize;
        let h = self.head[c];
        self.prev[i] = NONE;
        self.next[i] = h;
        if h != NONE {
            self.prev[h as usize] = i as u32;
        }
        self.head[c] = i as u32;
    }
    fn leave(&mut self, i: usize) {
        let (before, after) = (self.prev[i], self.next[i]);
        if before != NONE {
            self.next[before as usize] = after;
        } else {
            self.head[self.row[i] as usize * self.nx + self.column[i] as usize] = after;
        }
        if after != NONE {
            self.prev[after as usize] = before;
        }
    }

    #[inline(always)]
    fn meeting(&self, a: usize, b: usize) -> f64 {
        let (i, j) = if a < b { (a, b) } else { (b, a) };
        let [xi, yi, vxi, vyi, si] = self.at(i);
        let [xj, yj, vxj, vyj, sj] = self.at(j);
        let t = if si > sj { si } else { sj };
        let (wx, wy) = (vxj - vxi, vyj - vyi);
        let dx = xj + vxj * (t - sj) - xi - vxi * (t - si);
        let dy = yj + vyj * (t - sj) - yi - vyi * (t - si);
        let rv = dx * wx + dy * wy;
        let rr = dx * dx + dy * dy;
        let inside = self.well
            && (rr < self.r2 * (1. - 1e-9) || rr < self.r2 * (1. + 1e-9) && self.has(i, j));
        if rv >= 0. && !inside {
            return f64::INFINITY;
        }
        let vv = wx * wx + wy * wy;
        if rv < 0. {
            let hit = rv * rv - vv * (rr - if inside { self.d2 } else { self.r2 });
            if hit >= 0. {
                return t + ((-rv - hit.sqrt()) / vv).max(0.);
            }
            if !inside {
                return f64::INFINITY;
            }
        }
        t + ((-rv + (rv * rv - vv * (rr - self.r2)).max(0.).sqrt()) / vv).max(0.)
    }

    fn find(&mut self, i: usize) {
        let [x, y, vx, vy, since] = self.at(i);
        let (column, row) = (self.column[i] as usize, self.row[i] as usize);
        let (nx, ny) = (self.nx, self.ny);
        let (lo, hi) = match self.walls {
            Some(cut) if i >= self.na => (cut, 1.),
            Some(cut) => (0., cut),
            None => (0., 1.),
        };
        let (mut tx, mut ty) = (f64::INFINITY, f64::INFINITY);
        let (wx, wy) = (nx as f64, ny as f64);
        if vx > 0. {
            tx = (hi - x) / vx;
            if column < nx - 1 {
                tx = tx.min(((column + 1) as f64 / wx - x) / vx);
            }
        } else if vx < 0. {
            tx = (lo - x) / vx;
            if column > 0 {
                tx = tx.min((column as f64 / wx - x) / vx);
            }
        }
        if vy > 0. {
            ty = ((row + 1) as f64 * HEIGHT / wy - y) / vy;
        } else if vy < 0. {
            ty = (row as f64 * HEIGHT / wy - y) / vy;
        }
        let mut best = tx.min(ty);
        let mut what = if tx <= ty {
            let hit = if vx > 0. {
                hi <= (column + 1) as f64 / wx || column == nx - 1
            } else {
                lo >= column as f64 / wx || column == 0
            };
            if hit {
                WALL_X
            } else {
                CELL_X
            }
        } else if if vy > 0. { row == ny - 1 } else { row == 0 } {
            WALL_Y
        } else {
            CELL_Y
        };
        best += since;
        for r in row.saturating_sub(1)..=(row + 1).min(ny - 1) {
            for c in column.saturating_sub(1)..=(column + 1).min(nx - 1) {
                let mut j = self.head[r * nx + c];
                while j != NONE {
                    if j as usize != i {
                        let t = self.meeting(i, j as usize);
                        if t < best {
                            best = t;
                            what = j as i32;
                        }
                    }
                    j = self.next[j as usize];
                }
            }
        }
        self.push(best, i, what);
    }

    fn step(&mut self, i: usize, t: f64) {
        let by = t - self.state[i][4];
        self.state[i][0] += self.state[i][2] * by;
        self.state[i][1] += self.state[i][3] * by;
        self.state[i][4] = t;
        self.stamp[i] = self.stamp[i].wrapping_add(1);
    }

    fn collide(&mut self, i: usize, j: usize, t: f64) {
        self.step(i, t);
        self.step(j, t);
        let [xi, yi, vxi, vyi, _] = self.at(i);
        let [xj, yj, vxj, vyj, _] = self.at(j);
        let (mut dx, mut dy) = (xj - xi, yj - yi);
        let r = (dx * dx + dy * dy).sqrt();
        dx /= r;
        dy /= r;
        let v = (vxj - vxi) * dx + (vyj - vyi) * dy;
        let mut after = -v;
        if self.well {
            if !self.has(i, j) {
                assert!(self.bond(i, j));
                after = -(v * v + self.jump).sqrt();
            } else if v > 0. && v * v > self.jump {
                self.part(i, j);
                after = (v * v - self.jump).sqrt();
            }
        }
        let half = (after - v) / 2.;
        self.state[j][2] += half * dx;
        self.state[j][3] += half * dy;
        self.state[i][2] -= half * dx;
        self.state[i][3] -= half * dy;
        self.find(i);
        self.find(j);
    }

    fn sort(&mut self, t: f64) {
        self.head.fill(NONE);
        for i in 0..self.count {
            let [x, y, vx, vy, since] = self.at(i);
            self.column[i] = cell(x + vx * (t - since), self.nx);
            self.row[i] = cell((y + vy * (t - since)) / HEIGHT, self.ny);
            self.enter(i);
        }
    }
    fn plan(&mut self, t: f64) {
        self.heap.clear();
        self.sort(t);
        for i in 0..self.count {
            self.find(i);
        }
    }

    pub fn run(&mut self, end: f64) {
        while let Some(&Event {
            when,
            one,
            two,
            s1,
            s2,
        }) = self.heap.first()
        {
            if when > end {
                break;
            }
            let i = one as usize;
            let mine = s1 == self.stamp[i];
            let current = mine && (two < 0 || s2 == self.stamp[two as usize]);
            self.pop();
            if !current {
                if mine {
                    self.find(i);
                }
            } else if two >= 0 {
                self.collide(i, two as usize, when);
            } else {
                match two {
                    WALL_X | WALL_Y => {
                        self.step(i, when);
                        let k = if two == WALL_X { 2 } else { 3 };
                        self.state[i][k] = -self.state[i][k];
                    }
                    CELL_X => {
                        self.leave(i);
                        let on = self.state[i][2] > 0.;
                        self.column[i] = self.column[i].wrapping_add(if on { 1 } else { NONE });
                        self.enter(i);
                    }
                    _ => {
                        self.leave(i);
                        let on = self.state[i][3] > 0.;
                        self.row[i] = self.row[i].wrapping_add(if on { 1 } else { NONE });
                        self.enter(i);
                    }
                }
                self.find(i);
            }
        }
    }

    pub fn kinetic(&self) -> f64 {
        let n = self.count;
        let mut e = 0.;
        for i in 0..n {
            let (vx, vy) = (self.state[i][2], self.state[i][3]);
            e += vx * vx + vy * vy;
        }
        e / (2 * n) as f64
    }

    /// The discs are where JavaScript has placed them. Let each side settle
    /// behind its wall, then take the wall away at time 0.
    pub fn settle(&mut self, rest: f64, rounds: u32) {
        let n = self.count;
        if self.well {
            self.sort(0.);
            for i in 0..n {
                let (column, row) = (self.column[i] as usize, self.row[i] as usize);
                for r in row.saturating_sub(1)..=(row + 1).min(self.ny - 1) {
                    for c in column.saturating_sub(1)..=(column + 1).min(self.nx - 1) {
                        let mut j = self.head[r * self.nx + c];
                        while j != NONE {
                            let k = j as usize;
                            let (dx, dy) = (
                                self.state[i][0] - self.state[k][0],
                                self.state[i][1] - self.state[k][1],
                            );
                            if k > i && dx * dx + dy * dy < self.r2 {
                                assert!(self.bond(i, k));
                            }
                            j = self.next[k];
                        }
                    }
                }
            }
        }
        let start = self.kinetic();
        for _ in 0..rounds {
            self.plan(0.);
            self.run(rest);
            for i in 0..n {
                let by = rest - self.state[i][4];
                self.state[i][0] += self.state[i][2] * by;
                self.state[i][1] += self.state[i][3] * by;
                self.state[i][4] = 0.;
            }
            if self.well {
                let scale = (start / self.kinetic()).sqrt();
                for disc in &mut self.state {
                    disc[2] *= scale;
                    disc[3] *= scale;
                }
            }
        }
        self.walls = None;
        self.plan(0.);
    }

    pub fn left(&self, t: f64, x: f64, from: usize, to: usize) -> usize {
        (from..to)
            .filter(|&i| {
                let [at, _, vx, _, since] = self.at(i);
                (at + vx * (t - since)).min(1.).max(0.) < x
            })
            .count()
    }
    pub fn places(&mut self, t: f64) -> &[f64] {
        for i in 0..self.count {
            let [x, y, vx, vy, since] = self.at(i);
            self.places[i] = (x + vx * (t - since)).min(1.).max(0.);
            self.places[self.count + i] = ((y + vy * (t - since)) / HEIGHT).min(1.).max(0.);
        }
        &self.places
    }

    pub fn pairs(&mut self) -> usize {
        self.list.clear();
        for i in 0..self.count {
            let mut later: Vec<u32> = self.bonds[i][..self.bonded[i] as usize]
                .iter()
                .copied()
                .filter(|&j| j as usize > i)
                .collect();
            later.sort_unstable();
            for j in later {
                self.list.extend([i as u32, j]);
            }
        }
        self.list.len()
    }
    pub fn load(&mut self, t: f64) -> bool {
        self.bonded.fill(0);
        for pair in std::mem::take(&mut self.list).chunks_exact(2) {
            let (i, j) = (pair[0] as usize, pair[1] as usize);
            if i >= j || j >= self.count || !self.bond(i, j) {
                return false;
            }
        }
        self.walls = None;
        self.stamp.fill(0);
        self.plan(t);
        true
    }
}
