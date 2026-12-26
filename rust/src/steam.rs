//! Steady-flow water and refrigerant cycles. State numbers start at the
//! pump or compressor inlet. All enthalpies are in kJ/kg on one datum.
use crate::{finite, require, Output};

/// Rankine heat input (kJ/kg), net work (kJ/kg) and thermal efficiency.
/// Assumes positive pump work, positive net output and heat rejection.
pub fn rankine(h1: f64, h2: f64, h3: f64, h4: f64) -> Output {
    let heat = h3 - h2;
    let work = (h3 - h4) - (h2 - h1);
    require(
        h2 > h1 && h4 > h1 && work > 0.0 && heat > work,
        "invalid Rankine enthalpy ordering",
    )?;
    finite([heat, work, work / heat])
}

/// Vapour compression with isenthalpic expansion (h4 = h3). Return cooling
/// (kJ/kg), signed net work (negative, kJ/kg) and cooling COP.
pub fn refrigeration(h1: f64, h2: f64, h3: f64) -> Output {
    require(
        h2 > h1 && h1 > h3,
        "invalid refrigeration enthalpy ordering",
    )?;
    let heat = h1 - h3;
    let work = h1 - h2;
    finite([heat, work, -heat / work])
}

struct Table {
    start: f64,
    step: f64,
    grid: &'static [f64],
    sat: &'static [&'static [f64]],
    excess: &'static [&'static [f64]],
}

include!(concat!(env!("OUT_DIR"), "/tables.rs"));

// Lagrange interpolation of four neighbouring samples. The saturation
// temperature grid is regular, the superheat grid has unequal increments.
fn cubic(x: f64, xs: [f64; 4], ys: [f64; 4]) -> f64 {
    let mut result = 0.0;
    for i in 0..4 {
        let mut term = ys[i];
        for j in 0..4 {
            if i != j {
                term *= (x - xs[j]) / (xs[i] - xs[j]);
            }
        }
        result += term;
    }
    result
}

fn sample(rows: &[&[f64]], index: f64, col: usize) -> f64 {
    let base = (index as usize).saturating_sub(1).min(rows.len() - 4);
    cubic(
        index - base as f64,
        [0.0, 1.0, 2.0, 3.0],
        std::array::from_fn(|i| rows[base + i][col]),
    )
}

struct Saturation {
    data: &'static Table,
    index: f64,
    kelvin: f64,
    hf: f64,
    sf: f64,
    hg: f64,
    sg: f64,
}

impl Table {
    fn at(&'static self, celsius: f64) -> Saturation {
        let index = (celsius - self.start) / self.step;
        let read = |col| sample(self.sat, index, col);
        let kelvin = celsius + 273.15;
        let hf = read(1);
        let sf = read(2);
        let hg = read(self.sat[0].len() - 2);
        // The two saturated phases have equal Gibbs free energy.
        let sg = sf + (hg - hf) / kelvin;
        Saturation {
            data: self,
            index,
            kelvin,
            hf,
            sf,
            hg,
            sg,
        }
    }
}

impl Saturation {
    /// Four nodes of (superheat, Δh, Δs) relative to saturated vapour.
    fn nodes(&self, first: usize) -> [[f64; 3]; 4] {
        std::array::from_fn(|i| {
            let j = first + i;
            if j == 0 {
                return [0.0; 3];
            }
            let col = 3 * (j - 1);
            let read = |k| sample(self.data.excess, self.index / 2.0, k);
            [self.data.grid[j], read(col), read(col + 1)]
        })
    }

    fn superheated(&self, delta: f64) -> (f64, f64) {
        let grid = self.data.grid;
        let next = grid.partition_point(|&t| t < delta);
        let points = self.nodes(next.saturating_sub(2).min(grid.len() - 4));
        let read = |j: usize| cubic(delta, points.map(|p| p[0]), points.map(|p| p[j]));
        (self.hg + read(1), self.sg + read(2))
    }

    /// Isentropic outlet. In the wet region use the exact tie line. In
    /// superheated vapour invert the interpolated entropy by bisection.
    fn isentropic_h(&self, s: f64) -> Result<f64, &'static str> {
        require(s >= self.sf, "entropy below the saturation table")?;
        if s <= self.sg {
            return Ok(self.hf + self.kelvin * (s - self.sf));
        }
        let mut lo = 0.0;
        let mut hi = *self.data.grid.last().unwrap();
        require(
            s <= self.superheated(hi).1,
            "entropy above the superheat table",
        )?;
        for _ in 0..48 {
            let mid = (lo + hi) / 2.0;
            if self.superheated(mid).1 < s {
                lo = mid;
            } else {
                hi = mid;
            }
        }
        Ok(self.superheated((lo + hi) / 2.0).0)
    }
}

/// Compute [rankine] directly from water boiler and condenser saturation
/// settings (°C), superheat (K) and turbine efficiency (%). Uses the lab's
/// first pressure correction to the isentropic pump work.
pub fn water(boiler: f64, condenser: f64, superheat: f64, turbine: f64) -> Output {
    use crate::bounded;
    require(
        bounded(boiler, 160.0, 300.0)
            && bounded(condenser, 30.0, 60.0)
            && bounded(superheat, 0.0, 200.0)
            && bounded(turbine, 70.0, 100.0),
        "outside steam settings",
    )?;
    let high = WATER.at(boiler);
    let low = WATER.at(condenser);
    let dp = sample(WATER.sat, high.index, 0) - sample(WATER.sat, low.index, 0);
    let vf = sample(WATER.sat, low.index, 3);
    let beta = sample(WATER.sat, low.index, 5);
    let h2 = low.hf + vf * dp * (1.0 - beta * dp / 2.0);
    let (h3, s3) = high.superheated(superheat);
    let h4 = h3 - (h3 - low.isentropic_h(s3)?) * turbine / 100.0;
    rankine(low.hf, h2, h3, h4)
}

/// Compute [refrigeration] directly from R134a evaporator and condenser
/// saturation settings (°C) and compressor efficiency (%).
pub fn r134a(evaporator: f64, condenser: f64, compressor: f64) -> Output {
    use crate::bounded;
    require(
        bounded(evaporator, -30.0, 10.0)
            && bounded(condenser, 25.0, 55.0)
            && bounded(compressor, 60.0, 100.0),
        "outside refrigeration settings",
    )?;
    let low = R134A.at(evaporator);
    let high = R134A.at(condenser);
    let h2 = low.hg + (high.isentropic_h(low.sg)? - low.hg) * 100.0 / compressor;
    refrigeration(low.hg, h2, high.hf)
}
