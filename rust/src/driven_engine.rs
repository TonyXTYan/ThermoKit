//! Stirling engines that run by themselves after a push. SI units, and every
//! rate is per radian of the shaft. Dimensions are those of the drawings in
//! js/gamma.js, js/pancake.js and js/syringes.js.
//!
//! The common pressure fixes the share of the energy that each space holds, its
//! share of the volume x. So the state here is the energy and mass of all the air
//! with the mass in the hot space. The flow between the spaces is the one that
//! keeps the hot space at x U.
use crate::{bounded, finite, require, Output};
use std::f64::consts::{PI, TAU};

const R: f64 = 287.0;
const CV: f64 = 2.5 * R;
const CP: f64 = 3.5 * R;
const ROOM: f64 = 101_325.0;
/// Steps in a turn. An engine has stopped if it is below LEAST at the end of one.
const STEPS: usize = 720;
const LEAST: f64 = 1.2; // rad/s

#[derive(Clone, Copy, PartialEq)]
pub enum Drive {
    Gamma,
    Pancake,
    Syringes,
}

/// Settings of a run. Temperatures of the walls in K, lead in degrees, recovery
/// and generator load in %, push in turns a minute, heat transfer in W/(m² K).
#[derive(Clone, Copy)]
pub struct Settings {
    pub hot: f64,
    pub cold: f64,
    pub lead: f64,
    pub recovery: f64,
    pub load: f64,
    pub push: f64,
    pub film: f64,
}

/// A round bore: area of its end, and wall per volume.
#[derive(Clone, Copy)]
struct Bore {
    end: f64,
    wall: f64,
}

impl Bore {
    fn new(radius: f64, unit: f64) -> Self {
        let r = radius * unit;
        Bore {
            end: PI * r * r,
            wall: 2.0 / r,
        }
    }
}

struct Engine {
    drive: Drive,
    given: Settings,
    unit: f64,
    crank: f64,
    rods: [f64; 2],
    main: Bore,
    power: Bore,
    hot_dead: f64,
    /// Air at the head of the power bore, and cold air that no bore surrounds.
    head: f64,
    beside: f64,
    outside: f64,
    /// Share of the charge that leaks in a second at an excess of one atmosphere.
    leak: f64,
    inertia: f64,
    rated: f64,
    friction: f64,
    grip: f64,
    charge: f64,
}

struct Spaces {
    hot: f64,
    cold: f64,
    d_hot: f64,
    d_cold: f64,
    hot_area: f64,
    cold_area: f64,
}

/// Energy and mass of the air, mass in the hot space, warm and cool end of the
/// regenerator, energy of the wheel, work of the air and heat from the hot wall.
type State = [f64; 8];

/// Which way the air flows, as the signs of the rates at the last turn.
#[derive(Clone, Copy, PartialEq)]
struct Branch {
    to_hot: bool,
    outwards: bool,
}

struct Rates {
    state: State,
    flow: f64,
    excess: f64,
    /// How fast the air of the quicker space follows its wall.
    quick: f64,
}

fn along(y: &State, parts: &[(f64, &State)]) -> State {
    std::array::from_fn(|i| y[i] + parts.iter().map(|(w, k)| w * k[i]).sum::<f64>())
}

impl Engine {
    fn new(drive: Drive, given: Settings) -> Self {
        let disc = |radius: f64, height: f64, unit: f64| PI * radius * radius * height * unit.powi(3);
        let mut engine = match drive {
            Drive::Gamma => {
                // The drawing has the size that lets the displacer sweep 600 mL.
                let unit = (6e-4 / (PI * 26.0 * 26.0 * 46.0)).cbrt();
                Engine {
                    drive,
                    given,
                    unit,
                    crank: 23.0,
                    rods: [102.0, 144.0],
                    main: Bore::new(26.0, unit),
                    power: Bore::new(20.0, unit),
                    hot_dead: disc(26.0, 7.0, unit),
                    head: disc(20.0, 8.0, unit),
                    beside: disc(26.0, 7.0, unit) + disc(20.0, 4.0, unit),
                    outside: 0.0,
                    leak: 0.0,
                    inertia: 0.08,
                    rated: 900.0,
                    friction: 0.5,
                    grip: 6.0,
                    charge: 1e-3,
                }
            }
            Drive::Pancake => {
                let unit = 6e-4;
                Engine {
                    drive,
                    given,
                    unit,
                    crank: 12.0,
                    rods: [34.0, 43.0],
                    main: Bore::new(95.0, unit),
                    power: Bore::new(14.0, unit),
                    hot_dead: disc(95.0, 3.0, unit),
                    head: disc(14.0, 4.0, unit),
                    beside: disc(95.0, 13.0, unit) - disc(90.0, 10.0, unit) + disc(8.0, 6.0, unit),
                    outside: ROOM,
                    leak: 0.05,
                    inertia: 4e-4,
                    rated: 200.0,
                    friction: 1e-3,
                    grip: 4e-3,
                    charge: 0.0,
                }
            }
            Drive::Syringes => {
                let unit = 5e-4;
                let still = disc(15.0, 4.0, unit) + disc(3.0, 14.0, unit);
                Engine {
                    drive,
                    given,
                    unit,
                    crank: 20.0,
                    rods: [90.0, 90.0],
                    main: Bore::new(15.0, unit),
                    power: Bore::new(15.0, unit),
                    hot_dead: still,
                    head: 0.9 * disc(6.0, 26.0, unit),
                    beside: still + disc(3.0, 70.0, unit),
                    outside: ROOM,
                    leak: 0.05,
                    inertia: 6e-4,
                    rated: 400.0,
                    friction: 3.5e-3,
                    grip: 2e-2,
                    charge: 0.0,
                }
            }
        };
        if engine.charge == 0.0 {
            // Isothermal air of this mass has the pressure of the room on average.
            let n = 192;
            let sum: f64 = (0..n)
                .map(|i| {
                    let v = engine.spaces(TAU * i as f64 / n as f64);
                    1.0 / (v.hot / given.hot + v.cold / given.cold)
                })
                .sum();
            engine.charge = ROOM * n as f64 / (R * sum);
        }
        engine
    }

    fn swapped(&self) -> bool {
        self.given.hot < self.given.cold
    }

    /// Distance of a wrist pin from its innermost point in metres, and its rate.
    fn wrist(&self, angle: f64, rod: f64) -> (f64, f64) {
        let (sin, cos) = angle.sin_cos();
        let axial = (rod * rod - (self.crank * sin).powi(2)).sqrt();
        (
            self.unit * (self.crank * (1.0 - cos) + rod - axial),
            self.unit * self.crank * sin * (1.0 + self.crank * cos / axial),
        )
    }

    fn spaces(&self, theta: f64) -> Spaces {
        // With the first wall the colder one it turns the other way, and the angle counts so.
        let lead = self.given.lead.to_radians() * if self.swapped() { -1.0 } else { 1.0 };
        let ahead = if self.drive == Drive::Syringes { lead / 2.0 } else { lead };
        let (x, dx) = self.wrist(theta + ahead, self.rods[0]);
        let (y, dy) = self.wrist(theta + ahead - lead, self.rods[1]);
        let hot = self.hot_dead + self.main.end * x;
        let head = self.head + self.power.end * y;
        // Cold air on the far side of a displacer. An alpha engine has none.
        let far = match self.drive {
            Drive::Syringes => 0.0,
            _ => self.main.end * (2.0 * self.crank * self.unit - x),
        };
        let (hot_area, cold_area) = match self.drive {
            Drive::Pancake => (self.main.end, self.main.end),
            Drive::Gamma => (
                self.main.end + self.main.wall * hot,
                self.main.end + self.main.wall * far + self.power.end + self.power.wall * head,
            ),
            Drive::Syringes => (
                self.main.end + self.main.wall * hot,
                self.power.end + self.power.wall * head,
            ),
        };
        let d_hot = self.main.end * dx;
        let taken = if self.drive == Drive::Syringes { 0.0 } else { d_hot };
        Spaces {
            hot,
            cold: self.beside + head + far,
            d_hot,
            d_cold: self.power.end * dy - taken,
            hot_area,
            cold_area,
        }
    }

    fn start(&self) -> State {
        let Settings { hot, cold, push, .. } = self.given;
        let v = self.spaces(0.0);
        let share = (v.hot / hot) / (v.hot / hot + v.cold / cold);
        let energy = CV * self.charge * (share * hot + (1.0 - share) * cold);
        let wheel = self.inertia * (push * TAU / 60.0).powi(2) / 2.0;
        [energy, self.charge, share * self.charge, hot, cold, wheel, 0.0, 0.0]
    }

    fn rates(&self, theta: f64, y: &State, branch: Branch) -> Rates {
        let Settings { hot, cold, recovery, load, film, .. } = self.given;
        let [energy, mass, hot_mass, warm, cool, wheel, ..] = *y;
        let v = self.spaces(theta);
        let (volume, d_volume) = (v.hot + v.cold, v.d_hot + v.d_cold);
        let (x, dx) = (
            v.hot / volume,
            (v.d_hot * v.cold - v.d_cold * v.hot) / volume.powi(2),
        );
        let omega = (2.0 * wheel / self.inertia).sqrt();
        let pressure = 0.4 * energy / volume;
        let excess = pressure - self.outside;
        let (th, tc) = (
            x * energy / (CV * hot_mass),
            (1.0 - x) * energy / (CV * (mass - hot_mass)),
        );
        let heat = film * v.hot_area * (hot - th) / omega;
        let cooling = film * v.cold_area * (tc - cold) / omega;
        let lost = self.leak * self.charge * excess / (ROOM * omega);
        let carried = CP * lost * if branch.outwards { tc } else { hot.min(cold) };
        // Temperatures at which the air comes to the hot space and to the cold one.
        let e = recovery / 100.0;
        let (at_hot, at_cold) = if branch.to_hot {
            ((1.0 - e) * tc + e * warm, tc)
        } else {
            (th, (1.0 - e) * th + e * cool)
        };
        // The energy of the hot space is x U, and its rate has the flow on both
        // sides: (x U)' = heat − P Vₕ' + cₚ ṁ Tₕₒₜ, while U' has cₚ ṁ (Tₕₒₜ − T꜀ₒₗ).
        let outer = heat - cooling - carried - pressure * d_volume;
        let flow = (x * outer + energy * dx - heat + pressure * v.d_hot)
            / (CP * ((1.0 - x) * at_hot + x * at_cold));
        let given_back = CP * flow * (at_hot - at_cold);
        // Mean of the two ends, and half their difference. The air leaves at the
        // temperature of an end. At the other end it may come in off that.
        let capacity = 12.0 * self.charge * CP;
        let entry = if branch.to_hot { cool - tc } else { th - warm };
        let d_mean = -given_back / capacity;
        let d_half = 3.0 * e * CP * flow.abs() * entry / capacity;
        let u = omega / (self.rated * TAU / 60.0);
        let drag = self.friction * (0.7 + 0.3 * u + 1.5 * (-u / 0.15).exp())
            + self.grip * u * load / 100.0;
        Rates {
            state: [
                outer + given_back,
                -lost,
                flow,
                d_mean + d_half,
                d_mean - d_half,
                excess * d_volume - drag,
                pressure * d_volume,
                if self.swapped() { -cooling } else { heat },
            ],
            flow,
            excess,
            quick: film * (v.hot_area / hot_mass).max(v.cold_area / (mass - hot_mass)) / (CV * omega),
        }
    }

    /// One step of the fifth-order method of Dormand and Prince.
    fn step(&self, t: f64, y: &State, h: f64, branch: Branch) -> State {
        let rate = |c: f64, s: &State| self.rates(t + c * h, s, branch).state;
        let k1 = rate(0.0, y);
        let k2 = rate(0.2, &along(y, &[(h / 5.0, &k1)]));
        let k3 = rate(0.3, &along(y, &[(h * 3.0 / 40.0, &k1), (h * 9.0 / 40.0, &k2)]));
        let k4 = rate(
            0.8,
            &along(
                y,
                &[(h * 44.0 / 45.0, &k1), (-h * 56.0 / 15.0, &k2), (h * 32.0 / 9.0, &k3)],
            ),
        );
        let k5 = rate(
            8.0 / 9.0,
            &along(
                y,
                &[
                    (h * 19372.0 / 6561.0, &k1),
                    (-h * 25360.0 / 2187.0, &k2),
                    (h * 64448.0 / 6561.0, &k3),
                    (-h * 212.0 / 729.0, &k4),
                ],
            ),
        );
        let k6 = rate(
            1.0,
            &along(
                y,
                &[
                    (h * 9017.0 / 3168.0, &k1),
                    (-h * 355.0 / 33.0, &k2),
                    (h * 46732.0 / 5247.0, &k3),
                    (h * 49.0 / 176.0, &k4),
                    (-h * 5103.0 / 18656.0, &k5),
                ],
            ),
        );
        along(
            y,
            &[
                (h * 35.0 / 384.0, &k1),
                (h * 500.0 / 1113.0, &k3),
                (h * 125.0 / 192.0, &k4),
                (-h * 2187.0 / 6784.0, &k5),
                (h * 11.0 / 84.0, &k6),
            ],
        )
    }

    fn branch(&self, t: f64, y: &State, last: Branch) -> Branch {
        let now = self.rates(t, y, last);
        Branch {
            to_hot: now.flow > 0.0,
            outwards: self.leak > 0.0 && now.excess > 0.0,
        }
    }

    /// Move the state on. The rates have a kink where the air turns back, so a
    /// step ends there and the next one starts on the other branch.
    fn advance(&self, t: f64, y: &State, h: f64, branch: Branch) -> (State, Branch) {
        let (mut from, mut state, mut left, mut branch) = (t, *y, h, branch);
        // A step that ends just past a turn starts the next one clear of it. Four
        // turns are more than a half-degree holds, so the last rest is one step.
        for _ in 0..4 {
            let end = self.step(from, &state, left, branch);
            let after = self.branch(from + left, &end, branch);
            if after == branch {
                return (end, branch);
            }
            let (mut low, mut high) = (0.0, left);
            for _ in 0..30 {
                let middle = (low + high) / 2.0;
                let there = self.step(from, &state, middle, branch);
                if self.branch(from + middle, &there, branch) == branch {
                    low = middle;
                } else {
                    high = middle;
                }
            }
            state = self.step(from, &state, high, branch);
            branch = self.branch(from + high, &state, branch);
            from += high;
            left -= high;
            if left <= 0.0 {
                return (state, branch);
            }
        }
        let end = self.step(from, &state, left, branch);
        let branch = self.branch(from + left, &end, branch);
        (end, branch)
    }
}

/// The first two turns after a push. Return the energy of the wheel at their
/// end, the work of the air and the heat from the hotter wall, in mJ. An engine that
/// stops before is an error.
pub fn opening(drive: Drive, given: Settings) -> Output {
    let (hot, cold) = match drive {
        Drive::Gamma => ((500.0, 1500.0), (250.0, 450.0)),
        Drive::Pancake => ((305.0, 400.0), (265.0, 300.0)),
        Drive::Syringes => ((400.0, 700.0), (275.0, 350.0)),
    };
    require(
        bounded(given.hot.max(given.cold), hot.0, hot.1)
            && bounded(given.hot.min(given.cold), cold.0, cold.1)
            && bounded(given.lead, 60.0, 120.0)
            && bounded(given.recovery, 0.0, 100.0)
            && bounded(given.load, 0.0, 100.0)
            && bounded(given.push, 10.0, 300.0)
            && bounded(given.film, 1.0, 1000.0),
        "outside driven engine limits",
    )?;
    // Two syringes are the same engine from both sides, so name the hot one first.
    require(drive != Drive::Syringes || given.hot > given.cold, "the hot syringe comes first")?;
    let engine = Engine::new(drive, given);
    let mut y = engine.start();
    let width = TAU / STEPS as f64;
    let inwards = Branch {
        to_hot: true,
        outwards: false,
    };
    let mut branch = engine.branch(0.0, &y, inwards);
    for i in 0..2 * STEPS {
        let t = i as f64 * width;
        let quick = engine.rates(t, &y, branch).quick;
        // Short steps where the air follows its wall within a fraction of one.
        let parts = (quick * width / 0.1).ceil().clamp(1.0, 2000.0);
        let h = width / parts;
        for j in 0..parts as usize {
            (y, branch) = engine.advance(t + j as f64 * h, &y, h, branch);
        }
        let still = engine.inertia * LEAST * LEAST / 2.0;
        // This is false for a state that is not a number as well.
        require(y[5] >= still, "the engine stops within two turns")?;
    }
    finite([1e3 * y[5], 1e3 * y[6], 1e3 * y[7]])
}
