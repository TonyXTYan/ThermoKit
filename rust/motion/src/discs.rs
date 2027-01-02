//! Hard discs with an optional square well, from one event to the next.

const HEIGHT: f64 = 0.5;
const NONE: u32 = u32::MAX;
/// More than can lie between one and one and a half diameters, in three dimensions too.
const BONDS: usize = 32;

// What an event is, where it is not another disc.
const WALL_X: i32 = -1;
const CELL_X: i32 = -2;
const WALL_Y: i32 = -3;
const CELL_Y: i32 = -4;
const WALL_Z: i32 = -5;
const CELL_Z: i32 = -6;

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
    gap: f64,
    /// Meetings of two hard cores since the partition opened or a state was loaded.
    pub hits: u32,
    well: bool,
    d2: f64,
    r2: f64,
    jump: f64,
    dims: usize,
    nx: usize,
    ny: usize,
    nz: usize,
    /// Of each disc x, y, vx, vy, the time at which they held, z and vz.
    pub state: Vec<[f64; 7]>,
    stamp: Vec<u32>,
    column: Vec<u32>,
    row: Vec<u32>,
    layer: Vec<u32>,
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
    pub fn new(
        count: usize,
        na: usize,
        cut: f64,
        well: f64,
        d: f64,
        dims: usize,
        cells: [usize; 3],
    ) -> Self {
        let reach = if well > 0. { 1.5 * d } else { d };
        let [nx, ny, nz] = cells;
        Discs {
            count,
            na,
            walls: Some(cut),
            hits: 0,
            gap: if na > 0 && na < count { d / 2. } else { 0. },
            well: well > 0.,
            d2: d * d,
            r2: reach * reach,
            jump: 4. * well,
            dims,
            nx,
            ny,
            nz,
            state: vec![[0.; 7]; count],
            stamp: vec![0; count],
            column: vec![0; count],
            row: vec![0; count],
            layer: vec![0; count],
            head: vec![NONE; nx * ny * nz],
            next: vec![NONE; count],
            prev: vec![NONE; count],
            bonds: vec![[NONE; BONDS]; count],
            bonded: vec![0; count],
            heap: Vec::with_capacity(4 * count + 64),
            places: vec![0.; dims * count],
            list: Vec::new(),
        }
    }

    #[inline(always)]
    fn at(&self, i: usize) -> [f64; 7] {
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

    fn cell_of(&self, i: usize) -> usize {
        (self.layer[i] as usize * self.ny + self.row[i] as usize) * self.nx
            + self.column[i] as usize
    }
    fn enter(&mut self, i: usize) {
        let c = self.cell_of(i);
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
            {
                let c = self.cell_of(i);
                self.head[c] = after;
            }
        }
        if after != NONE {
            self.prev[after as usize] = before;
        }
    }

    #[inline(always)]
    fn meeting(&self, a: usize, b: usize) -> f64 {
        let (i, j) = if a < b { (a, b) } else { (b, a) };
        let [xi, yi, vxi, vyi, si, zi, vzi] = self.at(i);
        let [xj, yj, vxj, vyj, sj, zj, vzj] = self.at(j);
        let t = if si > sj { si } else { sj };
        let (wx, wy, wz) = (vxj - vxi, vyj - vyi, vzj - vzi);
        let dx = xj + vxj * (t - sj) - xi - vxi * (t - si);
        let dy = yj + vyj * (t - sj) - yi - vyi * (t - si);
        let dz = zj + vzj * (t - sj) - zi - vzi * (t - si);
        let rv = dx * wx + dy * wy + dz * wz;
        let rr = dx * dx + dy * dy + dz * dz;
        let inside = self.well
            && (rr < self.r2 * (1. - 1e-9) || rr < self.r2 * (1. + 1e-9) && self.has(i, j));
        if rv >= 0. && !inside {
            return f64::INFINITY;
        }
        let vv = wx * wx + wy * wy + wz * wz;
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

    /// Nothing acts through the partition while it is closed.
    fn apart(&self, i: usize, j: usize) -> bool {
        self.walls.is_some() && (i < self.na) != (j < self.na)
    }

    fn find(&mut self, i: usize) {
        let [x, y, vx, vy, since, z, vz] = self.at(i);
        let (column, row) = (self.column[i] as usize, self.row[i] as usize);
        let layer = self.layer[i] as usize;
        let (nx, ny, nz) = (self.nx, self.ny, self.nz);
        let (lo, hi) = match self.walls {
            Some(cut) if i >= self.na => (cut + self.gap, 1.),
            Some(cut) => (0., cut - self.gap),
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
        let mut tz = f64::INFINITY;
        let deep = nz as f64;
        if vz > 0. {
            tz = ((layer + 1) as f64 * HEIGHT / deep - z) / vz;
        } else if vz < 0. {
            tz = (layer as f64 * HEIGHT / deep - z) / vz;
        }
        if tz < best {
            best = tz;
            let hit = if vz > 0. { layer == nz - 1 } else { layer == 0 };
            what = if hit { WALL_Z } else { CELL_Z };
        }
        best += since;
        for l in layer.saturating_sub(1)..=(layer + 1).min(nz - 1) {
            for r in row.saturating_sub(1)..=(row + 1).min(ny - 1) {
                for c in column.saturating_sub(1)..=(column + 1).min(nx - 1) {
                    let mut j = self.head[(l * ny + r) * nx + c];
                    while j != NONE {
                        if j as usize != i && !self.apart(i, j as usize) {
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
        }
        self.push(best, i, what);
    }

    fn step(&mut self, i: usize, t: f64) {
        let by = t - self.state[i][4];
        self.state[i][0] += self.state[i][2] * by;
        self.state[i][1] += self.state[i][3] * by;
        self.state[i][5] += self.state[i][6] * by;
        self.state[i][4] = t;
        self.stamp[i] = self.stamp[i].wrapping_add(1);
    }

    fn collide(&mut self, i: usize, j: usize, t: f64) {
        self.step(i, t);
        self.step(j, t);
        let [xi, yi, vxi, vyi, _, zi, vzi] = self.at(i);
        let [xj, yj, vxj, vyj, _, zj, vzj] = self.at(j);
        let (mut dx, mut dy, mut dz) = (xj - xi, yj - yi, zj - zi);
        let r = (dx * dx + dy * dy + dz * dz).sqrt();
        dx /= r;
        dy /= r;
        dz /= r;
        let v = (vxj - vxi) * dx + (vyj - vyi) * dy + (vzj - vzi) * dz;
        let mut after = -v;
        if self.well {
            if !self.has(i, j) {
                assert!(self.bond(i, j));
                after = -(v * v + self.jump).sqrt();
            } else if v > 0. && v * v > self.jump {
                self.part(i, j);
                after = (v * v - self.jump).sqrt();
            } else if v < 0. {
                self.hits = self.hits.wrapping_add(1);
            }
        } else {
            self.hits = self.hits.wrapping_add(1);
        }
        let half = (after - v) / 2.;
        self.state[j][2] += half * dx;
        self.state[j][3] += half * dy;
        self.state[i][2] -= half * dx;
        self.state[i][3] -= half * dy;
        self.state[j][6] += half * dz;
        self.state[i][6] -= half * dz;
        self.find(i);
        self.find(j);
    }

    fn sort(&mut self, t: f64) {
        self.head.fill(NONE);
        for i in 0..self.count {
            let [x, y, vx, vy, since, z, vz] = self.at(i);
            self.layer[i] = cell((z + vz * (t - since)) / HEIGHT, self.nz);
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
                    WALL_X | WALL_Y | WALL_Z => {
                        self.step(i, when);
                        let k = match two {
                            WALL_X => 2,
                            WALL_Y => 3,
                            _ => 6,
                        };
                        self.state[i][k] = -self.state[i][k];
                    }
                    CELL_X => {
                        self.leave(i);
                        let on = self.state[i][2] > 0.;
                        self.column[i] = self.column[i].wrapping_add(if on { 1 } else { NONE });
                        self.enter(i);
                    }
                    CELL_Z => {
                        self.leave(i);
                        let on = self.state[i][6] > 0.;
                        self.layer[i] = self.layer[i].wrapping_add(if on { 1 } else { NONE });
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
        self.kinetic_of(0, self.count)
    }
    fn kinetic_of(&self, from: usize, to: usize) -> f64 {
        let mut e = 0.;
        for &[_, _, vx, vy, _, _, vz] in &self.state[from..to] {
            e += vx * vx + vy * vy + vz * vz;
        }
        e / (self.dims * (to - from)) as f64
    }

    /// At time 0, every pair in reach is bound unless the partition is between them.
    fn bind(&mut self) {
        let n = self.count;
        self.sort(0.);
        for i in 0..n {
            let (column, row) = (self.column[i] as usize, self.row[i] as usize);
            let layer = self.layer[i] as usize;
            let [x, y, _, _, _, z, _] = self.at(i);
            for l in layer.saturating_sub(1)..=(layer + 1).min(self.nz - 1) {
                for r in row.saturating_sub(1)..=(row + 1).min(self.ny - 1) {
                    for c in column.saturating_sub(1)..=(column + 1).min(self.nx - 1) {
                        let mut j = self.head[(l * self.ny + r) * self.nx + c];
                        while j != NONE {
                            let k = j as usize;
                            let (dx, dy) = (x - self.state[k][0], y - self.state[k][1]);
                            let dz = z - self.state[k][5];
                            if k > i && !self.apart(i, k) && dx * dx + dy * dy + dz * dz < self.r2 {
                                if !self.has(i, k) {
                                    assert!(self.bond(i, k));
                                }
                            }
                            j = self.next[k];
                        }
                    }
                }
            }
        }
    }

    /// The discs are where JavaScript has placed them. Let each side settle
    /// behind its wall, then take the wall away at time 0.
    pub fn settle(&mut self, rest: f64, rounds: u32) {
        let n = self.count;
        if self.well {
            self.bind();
        }
        let sides: Vec<(usize, usize)> = [(0, self.na), (self.na, n)]
            .into_iter()
            .filter(|(a, b)| b > a)
            .collect();
        let start: Vec<f64> = sides.iter().map(|&(a, b)| self.kinetic_of(a, b)).collect();
        for _ in 0..rounds {
            self.plan(0.);
            self.run(rest);
            for i in 0..n {
                let by = rest - self.state[i][4];
                self.state[i][0] += self.state[i][2] * by;
                self.state[i][1] += self.state[i][3] * by;
                self.state[i][5] += self.state[i][6] * by;
                self.state[i][4] = 0.;
            }
            if self.well {
                for (&(a, b), start) in sides.iter().zip(&start) {
                    let scale = (start / self.kinetic_of(a, b)).sqrt();
                    for disc in &mut self.state[a..b] {
                        disc[2] *= scale;
                        disc[3] *= scale;
                        disc[6] *= scale;
                    }
                }
            }
        }
        // Lift it. Pairs across it that are in reach now attract each other.
        self.walls = None;
        if self.well {
            self.bind();
        }
        self.hits = 0;
        self.plan(0.);
    }

    pub fn left(&self, t: f64, x: f64, from: usize, to: usize) -> usize {
        (from..to)
            .filter(|&i| {
                let [at, _, vx, _, since, _, _] = self.at(i);
                (at + vx * (t - since)).min(1.).max(0.) < x
            })
            .count()
    }
    pub fn places(&mut self, t: f64) -> &[f64] {
        for i in 0..self.count {
            let [x, y, vx, vy, since, z, vz] = self.at(i);
            if self.dims == 3 {
                self.places[2 * self.count + i] = ((z + vz * (t - since)) / HEIGHT).min(1.).max(0.);
            }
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
        self.hits = 0;
        self.plan(t);
        true
    }
}
