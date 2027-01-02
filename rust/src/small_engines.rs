//! Two small Stirling engines that run in the open. Dimensions are those of the
//! drawings in js/pancake.js and js/syringes.js. Volumes are in mm³, so that
//! kPa·mm³ is 10⁻³ mJ. The charge appears as K = mR, in kPa·mm³/K, and is set
//! so that the mean pressure over a turn is that of the room.
use crate::{bounded, finite, require, Output};
use std::f64::consts::{PI, TAU};

const ROOM: f64 = 101.325;
const STEPS: usize = 192;

fn cylinder(radius: f64, height: f64, unit: f64) -> f64 {
    PI * radius * radius * height * unit.powi(3)
}

/// Distance of the wrist pin from its innermost point, and its rate.
fn slider(theta: f64, radius: f64, rod: f64) -> (f64, f64) {
    let (sin, cos) = theta.sin_cos();
    let axial = (rod * rod - (radius * sin).powi(2)).sqrt();
    (
        radius + rod - radius * cos - axial,
        radius * sin * (1.0 + radius * cos / axial),
    )
}

/// Hot and cold volume and their rates at a shaft angle.
struct Spaces([f64; 4]);

fn turn(hot: f64, cold: f64, angle: f64, recovery: f64, spaces: impl Fn(f64) -> Spaces) -> Output {
    // Periodic and smooth, so equal steps converge geometrically.
    let (mut mean, mut work, mut expansion) = (0.0, 0.0, 0.0);
    for i in 0..STEPS {
        let Spaces([h, c, dh, dc]) = spaces(TAU * i as f64 / STEPS as f64);
        let q = 1.0 / (h / hot + c / cold);
        mean += q;
        work += q * (dh + dc);
        expansion += q * dh;
    }
    let k = ROOM * STEPS as f64 / mean;
    let step = TAU / STEPS as f64;
    let (work, expansion) = (k * step * work, k * step * expansion);
    // Air changes direction where the ratio of the two volumes turns.
    let turning = |theta: f64| {
        let Spaces([h, c, dh, dc]) = spaces(theta);
        dh * c - dc * h
    };
    let fraction = |theta: f64| {
        let Spaces([h, c, ..]) = spaces(theta);
        (h / hot) / (h / hot + c / cold)
    };
    let (mut low, mut high) = (1.0_f64, 0.0_f64);
    for i in 0..STEPS {
        let mut a = TAU * i as f64 / STEPS as f64;
        let mut b = TAU * (i + 1) as f64 / STEPS as f64;
        let rising = turning(a) > 0.0;
        if rising == (turning(b) > 0.0) {
            continue;
        }
        for _ in 0..60 {
            let m = (a + b) / 2.0;
            if (turning(m) > 0.0) == rising {
                a = m;
            } else {
                b = m;
            }
        }
        let f = fraction(a);
        low = low.min(f);
        high = high.max(f);
    }
    require(high >= low, "no transfer of air")?;
    let heat = expansion + (1.0 - recovery / 100.0) * 3.5 * k * (hot - cold) * (high - low);
    let Spaces([h, c, ..]) = spaces(angle.to_radians());
    finite([k / (h / hot + c / cold), work / 1000.0, work / heat])
}

fn settings(lead: f64, angle: f64, recovery: f64) -> bool {
    bounded(lead, 60.0, 120.0) && bounded(angle, 0.0, 360.0) && bounded(recovery, 0.0, 100.0)
}

/// Pancake engine. Plate temperatures in K, crank lead and position in
/// degrees, recovery in %. Return pressure (kPa), net work (mJ) and efficiency.
pub fn pancake(hot: f64, cold: f64, lead: f64, angle: f64, recovery: f64) -> Output {
    require(
        bounded(hot, 305.0, 400.0) && bounded(cold, 265.0, 300.0) && settings(lead, angle, recovery),
        "outside pancake engine limits",
    )?;
    let phase = lead.to_radians();
    let (plate, bore) = (cylinder(95.0, 1.0, 0.6), cylinder(14.0, 1.0, 0.6));
    let beside = cylinder(95.0, 10.0, 0.6) - cylinder(90.0, 10.0, 0.6);
    let hole = cylinder(8.0, 6.0, 0.6);
    turn(hot, cold, angle, recovery, |theta| {
        let (x, dx) = slider(theta + phase, 12.0, 34.0);
        let (y, dy) = slider(theta, 12.0, 43.0);
        Spaces([
            plate * (3.0 + x),
            plate * (27.0 - x) + beside + hole + bore * (4.0 + y),
            plate * dx,
            bore * dy - plate * dx,
        ])
    })
}

/// Two-syringe alpha engine, with the same units. The hot piston is ahead and
/// the angle starts at the smallest volume, midway between the two cranks.
pub fn syringes(hot: f64, cold: f64, lead: f64, angle: f64, recovery: f64) -> Output {
    require(
        bounded(hot, 400.0, 700.0) && bounded(cold, 275.0, 350.0) && settings(lead, angle, recovery),
        "outside syringe engine limits",
    )?;
    let half = lead.to_radians() / 2.0;
    let bore = cylinder(15.0, 1.0, 0.5);
    let still = 4.0 * bore + cylinder(3.0, 14.0, 0.5);
    let pipe = cylinder(3.0, 70.0, 0.5) + 0.9 * cylinder(6.0, 26.0, 0.5);
    turn(hot, cold, angle, recovery, |theta| {
        let (x, dx) = slider(theta + half, 20.0, 90.0);
        let (y, dy) = slider(theta - half, 20.0, 90.0);
        Spaces([still + bore * x, still + pipe + bore * y, bore * dx, bore * dy])
    })
}
