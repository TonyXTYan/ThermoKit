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

// One sweep means L² uniformly random proposals with replacement. Each
// proposal has a symmetric reverse, so Metropolis acceptance yields the
// Boltzmann weight ratio. Measure after a fixed number of *proposals*,
// including rejections, to avoid bias towards frequently flipping states.
export function squareIsing({ size, temp, field, start }, random) {
  if (!Number.isInteger(size) || size < 3 || size > 128 || !Number.isFinite(temp)
      || temp <= 0 || !Number.isFinite(field) || !["random", "up", "down"].includes(start)) {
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
  let bonds = 0, moment = 0;
  for (let i = 0; i < n; i++) {
    bonds -= spin[i] * (spin[right[i]] + spin[below[i]]);
    moment += spin[i];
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
    initial: read(null),
    snapshot: () => spin.slice(),
    sweep() {
      let accepted = 0;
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
