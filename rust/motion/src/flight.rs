//! Free flight between elastic walls, in units of the box in every direction.

pub struct Flight {
    count: usize,
    pub state: Vec<f64>,
    pixels: Vec<u32>,
    pub lens: [f64; 12],
}

#[inline(always)]
fn bounce(x: f64) -> f64 {
    1. - (x - 2. * (x / 2.).floor() - 1.).abs()
}

impl Flight {
    pub fn new(count: usize, columns: usize) -> Self {
        Flight {
            count,
            state: vec![0.; columns * count],
            pixels: Vec::new(),
            lens: [0.; 12],
        }
    }

    pub fn left(&self, t: f64, x: f64, from: usize, to: usize) -> usize {
        let u = &self.state[from..to];
        let du = &self.state[2 * self.count + from..2 * self.count + to];
        u.iter()
            .zip(du)
            .map(|(u, du)| (bounce(u + t * du) < x) as u64)
            .sum::<u64>() as usize
    }

    pub fn cloud(&mut self, t: f64, na: usize, width: usize, height: usize, lens: bool) -> &[u32] {
        let n = self.count;
        self.pixels.clear();
        self.pixels.resize(2 * width * height, 0);
        let column = |k: usize| &self.state[k * n..(k + 1) * n];
        let (u, v, du, dv) = (column(0), column(1), column(2), column(3));
        let (first, second) = self.pixels.split_at_mut(width * height);
        let (w, h) = (width as f64, height as f64);
        let mut count = |i: usize, p: f64, q: f64| {
            let k = (q as usize).min(height - 1) * width + (p as usize).min(width - 1);
            if i < na {
                first[k] += 1;
            } else {
                second[k] += 1;
            }
        };
        if !lens {
            for (i, (((u, v), du), dv)) in u.iter().zip(v).zip(du).zip(dv).enumerate() {
                count(i, bounce(u + t * du) * w, bounce(v + t * dv) * h);
            }
            return &self.pixels;
        }
        let [x, y, xu, xv, xw, yu, yv, yw, zu, zv, zw, near] = self.lens;
        let deep = column(4).iter().zip(column(5));
        for (i, ((((u, v), du), dv), (w0, dw))) in
            u.iter().zip(v).zip(du).zip(dv).zip(deep).enumerate()
        {
            let a = bounce(u + t * du) - 0.5;
            let b = bounce(v + t * dv) - 0.5;
            let c = bounce(w0 + t * dw) - 0.5;
            let k = 1. / (1. - (zu * a + zv * b + zw * c) * near);
            let p = x + (xu * a + xv * b + xw * c) * k;
            let q = y + (yu * a + yv * b + yw * c) * k;
            if p >= 0. && p < w && q >= 0. && q < h {
                count(i, p, q);
            }
        }
        &self.pixels
    }
}
