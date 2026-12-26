import { latticeKernel } from "./lattice-kernel.js";

// Ferromagnetic square lattice. Energies and the uniform field are in units
// of the coupling J > 0, temperature in J/kB. Spins are +1 or −1.
export const isingCritical = 2 / Math.asinh(1);

// Spontaneous magnetisation in one symmetry-broken phase, in the limit of
// infinite size then vanishing positive field (Yang, Phys. Rev. 85, 808).
export function spontaneous(temp) {
  if (!(temp > 0)) throw new RangeError("Temperature must be positive");
  return temp < isingCritical ? Math.max(0, 1 - Math.sinh(2 / temp) ** -4) ** .125 : 0;
}

export const flipCost = (spin, neighbours, field) => 2 * spin * (neighbours + field);
export const acceptance = (delta, temp) => delta <= 0 ? 1 : Math.exp(-delta / temp);

// Both the magnet and lattice gas pack six sites per URL-safe character.
// A set bit denotes a positive spin or an occupied site.
const digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export function packSites(cells) {
  let code = "";
  for (let i = 0; i < cells.length; i += 6) {
    let bits = 0;
    for (let k = 0; k < 6; k++) if (cells[i+k] > 0) bits |= 1 << k;
    code += digits[bits];
  }
  return code;
}

export function unpackSites(code, n) {
  if (typeof code !== "string" || code.length !== Math.ceil(n/6)) return null;
  const cells = new Uint8Array(n);
  for (let i = 0; i < n; i += 6) {
    const bits = digits.indexOf(code[i/6]);
    if (bits < 0 || (i+6 > n && bits >> (n-i))) return null;
    for (let k = 0; k < 6 && i+k < n; k++) cells[i+k] = (bits >> k) & 1;
  }
  return cells;
}

// At fixed neighbours the two Boltzmann weights are exp(±(q+h)/T).
// In the binary grid k neighbours are positive, hence q = 2k − 4.
export function spinThresholds(temp, field) {
  return Uint32Array.from({length:5}, (_, k) =>
    Math.round(2**31 / (1 + Math.exp(-2 * (2*k - 4 + field) / temp))));
}

// A Metropolis sweep means L² uniformly random proposals with replacement. Each
// proposal has a symmetric reverse, so Metropolis acceptance yields the
// Boltzmann weight ratio. Measure after a fixed number of *proposals*,
// including rejections, to avoid bias towards frequently flipping states.
export function squareIsing({ size, temp, field, start, sampler = "metropolis", compute = "cpu" }, random) {
  if (!Number.isInteger(size) || size < 3 || size > 128 || !Number.isFinite(temp)
      || temp <= 0 || !Number.isFinite(field) || !["random", "up", "down"].includes(start)
      || !["metropolis","bath"].includes(sampler) || !["cpu","auto"].includes(compute)) {
    throw new RangeError("Invalid Ising lattice settings");
  }
  const n = size ** 2, spin = new Int8Array(n);
  const right = new Int32Array(n), left = new Int32Array(n);
  const above = new Int32Array(n), below = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    spin[i] = start === "random" ? (random() < .5 ? 1 : -1) : start === "up" ? 1 : -1;
    right[i] = (i + 1) % size ? i + 1 : i + 1 - size;
    left[right[i]] = i;
    below[i] = (i + size) % n;
    above[below[i]] = i;
  }
  // Store integer bond energy and signed spin count separately. Each
  // undirected bond appears once in the initial energy.
  let bonds, moment;
  function recount() {
    bonds = moment = 0;
    for (let i = 0; i < n; i++) {
      bonds -= spin[i] * (spin[right[i]] + spin[below[i]]);
      moment += spin[i];
    }
  }
  recount();
  // The optional heat bath redraws each site once per sweep, in two
  // independent sets. Draw the counter seed after preparing the spins so
  // both methods begin from exactly the same grid for a fixed lab seed.
  const bath = sampler === "bath";
  const cpu = bath && latticeKernel(size);
  const seed = bath && Math.floor(random() * 2**32);
  const thresholds = bath && spinThresholds(temp, field);
  const bits = bath && Uint8Array.from(spin, s => s > 0);
  let live, backend = null, sweepIndex = 0;
  function close() {
    live?.close();
    live = null;
  }
  const table = new Float64Array(18);
  for (const s of [-1, 1]) {
    for (let q = -4; q <= 4; q += 2) {
      table[(s === 1 ? 13 : 4) + q] = acceptance(flipCost(s, q, field), temp);
    }
  }
  const read = accepted => ({
    m: moment / n, up: (moment + n) / 2, energy: (bonds - field * moment) / n, accepted,
  });
  return {
    close,
    get backend() { return backend; },
    setCompute(value) {
      if (value === "cpu") close();
      compute = value;
    },
    initial: read(null),
    snapshot: () => spin.slice(),
    grid: () => packSites(spin),
    restore(grid, flips, step = 0) {
      const restored = unpackSites(grid, n);
      if (!restored) return null;
      if (bath) bits.set(restored);
      sweepIndex = step;
      backend = null;
      for (let i = 0; i < n; i++) spin[i] = 2 * restored[i] - 1;
      recount();
      return read(flips == null ? null : flips / n);
    },
    sweep(fastForward = false) {
      let accepted = 0;
      if (bath) {
        // Keep every observation on long seeks without per-sweep readback.
        const kernel = compute === "auto" && !fastForward ? (live ??= latticeKernel(size,true)) : cpu;
        kernel.sweep(bits, thresholds, seed, sweepIndex++);
        backend = kernel.accelerated ? "WebGL 2" : "CPU";
        for (let i = 0; i < n; i++) {
          const next = 2*bits[i] - 1;
          if (next !== spin[i]) accepted++;
          spin[i] = next;
        }
        recount();
        return read(accepted / n);
      }
      for (let j = 0; j < n; j++) {
        const i = Math.floor(random() * n), s = spin[i];
        const q = spin[right[i]] + spin[left[i]] + spin[above[i]] + spin[below[i]];
        if (random() < table[(s === 1 ? 13 : 4) + q]) {
          bonds += 2 * s * q;
          moment -= 2 * s;
          spin[i] = -s;
          accepted++;
        }
      }
      return read(accepted / n);
    },
  };
}
