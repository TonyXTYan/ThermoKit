use crate::{bounded, finite, require, Output};

const GAS: f64 = 6.02214076e23 * 1.380649e-23; // J/(mol K)
const REFERENCE: f64 = 300.; // K, where a band at rest counts as zero energy and entropy

/// The pull y on a chain, in kT over a link, at the share x of its full length:
/// coth y - 1/y = x. Since coth y > 1, y is below 1/(1-x).
fn tug(x: f64) -> f64 {
    let (mut low, mut high) = (0., 1. / (1. - x));
    for _ in 0..80 {
        let y = 0.5 * (low + high);
        if 1. / y.tanh() - 1. / y < x {
            low = y;
        } else {
            high = y;
        }
    }
    0.5 * (low + high)
}

/// A band of natural rubber, 90 mm long with two strands of 3 mm by 1 mm, as an
/// eight-chain network of `links` freely jointed links in a chain.
/// `stretch` is its length over that at rest at 300 K and `expansion` its
/// ordinary volume expansion in 1e-4/K.
/// Returns its pull (N), entropy (mJ/K) and internal energy (J).
pub fn band(links: f64, stretch: f64, t: f64, expansion: f64) -> Output {
    require(
        bounded(links, 4., 1000.)
            && stretch >= 1.
            && bounded(t, 100., 900.)
            && bounded(expansion, 0., 20.),
        "invalid rubber band settings",
    )?;
    let (length, area) = (0.09, 2. * 3e-3 * 1e-3);
    let volume = length * area;
    let heat = 1.8e6 * volume;
    // Two junctions move for each four chains, which halves the stiffness.
    let chains = 0.5 * 910. / (links * 0.1286) * GAS * volume;
    let slope = expansion * 1e-4 / 3.;
    let grown = 1. + slope * (t - REFERENCE);
    let e = (stretch / grown).max(1.);
    let share = ((e * e + 2. / e) / (3. * links)).sqrt();
    require(share < 0.9999, "the chains are not that long")?;
    let lost = |x: f64| {
        let y = tug(x);
        links * (x * y + (2. * y).ln() - y - (-(-2. * y).exp()).ln_1p())
    };
    let bias = tug(share) / (3. * share) * (e - 1. / (e * e));
    let swell = chains * t * bias * e * slope / grown;
    finite([
        chains * t * bias / (grown * length),
        1e3 * (heat * (t / REFERENCE).ln() - chains * (lost(share) - lost(links.sqrt().recip()))
            + swell),
        heat * (t - REFERENCE) + t * swell,
    ])
}
