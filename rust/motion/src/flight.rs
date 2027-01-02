//! Free flight between elastic walls, in units of the box in both directions.

pub struct Flight {
    count: usize,
    pub state: Vec<f64>,
    pixels: Vec<u32>,
}

#[inline(always)]
fn bounce(x: f64) -> f64 {
    1. - (x - 2. * (x / 2.).floor() - 1.).abs()
}

impl Flight {
    pub fn new(count: usize) -> Self {
        Flight {
            count,
            state: vec![0.; 4 * count],
            pixels: Vec::new(),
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

    pub fn cloud(&mut self, t: f64, na: usize, width: usize, height: usize) -> &[u32] {
        let n = self.count;
        self.pixels.clear();
        self.pixels.resize(2 * width * height, 0);
        let (u, rest) = self.state.split_at(n);
        let (v, rest) = rest.split_at(n);
        let (du, dv) = rest.split_at(n);
        let (first, second) = self.pixels.split_at_mut(width * height);
        let fill = |pixels: &mut [u32], from: usize, to: usize| {
            for (((u, v), du), dv) in u[from..to]
                .iter()
                .zip(&v[from..to])
                .zip(&du[from..to])
                .zip(&dv[from..to])
            {
                let column = ((bounce(u + t * du) * width as f64) as usize).min(width - 1);
                let row = ((bounce(v + t * dv) * height as f64) as usize).min(height - 1);
                pixels[row * width + column] += 1;
            }
        };
        fill(first, 0, na);
        fill(second, na, n);
        &self.pixels
    }
}
