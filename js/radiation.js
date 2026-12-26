import { peakMicrons } from "./blackbody.js";

// Defining constants of the SI. Both polarisations are included in Bλ.
const h = 6.62607015e-34, c = 299792458, k = 1.380649e-23;
const sigma = 2*Math.PI**5*k**4/(15*h**3*c**2);

// Temperature in kelvin, wavelength in micrometres. Spectral radiance in
// W/(m² sr µm) and hemispherical radiant exitance in W/m².
export function radiation({T=5800,wavelength=.5}={}) {
  const peak = peakMicrons(T);
  if (!(Number.isFinite(wavelength) && wavelength>0)) throw new RangeError("Expected a positive wavelength");
  const lambda = wavelength*1e-6, x = h*c/(lambda*k*T);
  const rj = 2*c*k*T/lambda**4*1e-6;
  const ratio = x*Math.exp(-x)/-Math.expm1(-x);
  return {T,wavelength,peak,rj,planck:rj*ratio,ratio,flux:sigma*T**4};
}
