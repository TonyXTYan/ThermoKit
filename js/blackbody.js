// Second radiation constant hc/k_B in nm·K, from the SI defining constants.
const c2 = 6.62607015e-34 * 299792458 / 1.380649e-23 * 1e9;
const xPeak = 4.965114231744276;

function check(T) {
  if (!Number.isFinite(T) || T <= 0) throw new RangeError("Expected a positive temperature in kelvin");
}

/** Peak of Planck radiance per unit wavelength, in micrometres.
 * Differentiating Bλ gives 5(1 − exp(−x)) = x with x = hc/(λ k_B T). */
export function peakMicrons(T) {
  check(T);
  return c2 / (1000 * xPeak * T);
}

/** Bλ(T) divided by its peak at the same temperature. At fixed T,
 * Planck's law is proportional to x⁵/(exp(x) − 1) for x = hc/(λ k_B T). */
export function relativeRadiance(T, microns) {
  check(T);
  if (!Number.isFinite(microns) || microns <= 0) throw new RangeError("Expected a positive wavelength");
  const x = c2 / (1000 * microns * T);
  // Use exp(−x) so cold, short-wavelength samples decay to zero safely.
  const tail = Math.exp(-x);
  if (x === 0 || tail === 0) return 0;
  return (x / xPeak) ** 5 * Math.expm1(xPeak) * tail / -Math.expm1(-x);
}

// Analytic fit to the CIE 1931 2° observer, with wavelength in nm.
// Wyman, Sloan & Shirley (2013), https://research.nvidia.com/labs/rtr/publication/wyman2013simple/
function observer(nm) {
  const g = (centre, left, right) => {
    const x = (nm - centre) * (nm < centre ? left : right);
    return Math.exp(-0.5 * x * x);
  };
  return [
    1.056 * g(599.8, .0264, .0323) + .362 * g(442, .0624, .0374) - .065 * g(501.1, .049, .0382),
    .821 * g(568.8, .0213, .0247) + .286 * g(530.9, .0613, .0322),
    1.217 * g(437, .0845, .0278) + .681 * g(459, .0385, .0725),
  ];
}

// In the far red the fitted x function decays too quickly relative to y,
// making cold spectra appear green. Hold x/y at its red maximum on our grid.
const [redX, redY] = observer(640);
const samples = Array.from({ length: 81 }, (_, i) => {
  const nm = 380 + 5 * i;
  const [x, y, z] = observer(nm);
  return [nm, nm > 640 ? y * redX / redY : x, y, z];
});

/** Illustrative blackbody hue at T kelvin. The brightest sRGB channel is
 * always 255, even when the visible part of the spectrum is negligible. */
export function blackbodyRGB(T) {
  check(T);
  let X = 0, Y = 0, Z = 0;
  for (const [nm, x, y, z] of samples) {
    // Bλ ∝ λ⁻⁵/(exp(c₂/(λT)) − 1). Factor out the same exponential at
    // 780 nm from every sample so the coldest spectrum stays representable.
    const power = (780 / nm) ** 5 * Math.exp((c2 / 780 - c2 / nm) / T) / -Math.expm1(-c2 / nm / T);
    X += power * x;
    Y += power * y;
    Z += power * z;
  }
  // XYZ to linear sRGB, gamut clipping and the IEC 61966-2-1 transfer curve.
  const rgb = [
    3.2406 * X - 1.5372 * Y - .4986 * Z,
    -.9689 * X + 1.8758 * Y + .0415 * Z,
    .0557 * X - .204 * Y + 1.057 * Z,
  ];
  const peak = Math.max(...rgb);
  return rgb.map(channel => {
    const v = Math.max(0, channel / peak);
    return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055));
  });
}
