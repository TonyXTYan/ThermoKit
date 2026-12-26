import { isingCritical } from "./ising.js";
import { latticeKernel } from "./lattice-kernel.js";

// Grand energy in units of the nearest-neighbour attraction ε.
// Adding a particle changes (E − μN)/ε by −(k + μ/ε).
export function latticeLaw(temp, mu, neighbours) {
  if (!(temp > 0) || !Number.isFinite(temp) || !Number.isFinite(mu)
      || !Number.isInteger(neighbours) || neighbours < 0 || neighbours > 4) {
    throw new RangeError("Invalid temperature, chemical potential or neighbour count");
  }
  return { fill: 1 / (1 + Math.exp(-(neighbours + mu) / temp)),
    field: 2 * (mu + 2), critical: isingCritical / 4 };
}

function count(cells) {
  let total = 0;
  for (const value of cells) total += value;
  return total;
}

// Instantaneous connected correlations, averaged over the two lattice axes.
// The mean is measured on this same torus. The first crossing estimates a
// domain scale, with no assumption of an exponential decay or equilibrium.
export function correlations(cells, size, rho = count(cells) / cells.length) {
  if (rho === 0 || rho === 1) return { values: [], length: null };
  const values = [1];
  let length = null;
  for (let r = 1; r <= size/2; r++) {
    let sum = 0;
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i]) continue;
      sum += cells[i + r - (i % size + r >= size ? size : 0)]
        + cells[(i + r * size) % cells.length];
    }
    const c = (sum / (2*cells.length) - rho*rho) / (rho*(1-rho));
    const prev = values.at(-1);
    if (length == null && c <= Math.exp(-1)) length = r - 1 + (prev - Math.exp(-1))/(prev - c);
    values.push(c);
  }
  return { values, length };
}

// Share just the preparation and random stream offset. Six sites per
// URL-safe character, with a fixed length even for a random mixture.
const digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function encode(cells) {
  let code = "";
  for (let i = 0; i < cells.length; i += 6) {
    let bits = 0;
    for (let k = 0; k < 6; k++) bits |= cells[i+k] << k;
    code += digits[bits];
  }
  return code;
}

function prepare({size,start,density,extent}, random) {
  return Uint8Array.from({length:size*size}, (_,i) => {
    const x = i % size + .5, y = Math.floor(i / size) + .5;
    if (start === "random") return random() < density / 100;
    if (start === "slab") return x < size/2;
    if (start === "drop" || start === "bubble") {
      const inside = Math.hypot(x-size/2,y-size/2) <= size * extent / 100;
      return start === "drop" ? inside : !inside;
    }
    return start === "liquid";
  });
}

export function latticeSimulation(params, {random}) {
  const size = params.size, seed = Math.floor(random() * 2**32);
  const cpu = latticeKernel(size);
  let live, backend, record;
  const cells = prepare(params, random);
  let resetCells = cells.slice(), offset = 0, edited = false, history = [];
  const thresholds = new Uint32Array(5);
  function bath() {
    for (let k=0;k<5;k++) thresholds[k] = Math.round(latticeLaw(params.temp,params.mu,k).fill * 2**31);
  }
  bath();
  function measure() {
    record = null;
    history.push(count(cells)/cells.length);
  }
  measure();
  function rebase() {
    offset = (offset + history.length - 1) >>> 0;
    backend = null;
    edited = true;
    resetCells = cells.slice();
    sim.t = 0;
    history = [];
    measure();
  }
  function paint(x,y,radius,value) {
    for (let j = -radius; j <= radius; j++) {
      for (let i = -radius; i <= radius; i++) {
        if (i*i + j*j <= radius*radius) cells[((y+j+size)%size)*size + (x+i+size)%size] = value;
      }
    }
    rebase();
  }
  function restore(code, origin) {
    if (code?.length !== Math.ceil(cells.length/6) || /[^A-Za-z0-9_-]/.test(code)
        || !Number.isInteger(origin) || origin < 0 || origin > 0xffffffff) return false;
    for (let i=0;i<cells.length;i++) cells[i] = (digits.indexOf(code[Math.floor(i/6)]) >> (i%6)) & 1;
    rebase();
    offset = origin;
    return true;
  }
  const sim = {
    t: 0,
    destroy() { live?.close(); },
    set(next,keys) {
      if (keys.some(k => !["temp","mu","compute"].includes(k))) return false;
      if (next.compute !== params.compute) {
        live?.close();
        live = backend = record = null;
      }
      params = next;
      if (keys.includes("temp") || keys.includes("mu")) {
        bath();
        if (this.t > 0) rebase();
      }
      return true;
    },
    seek(t) {
      if (t < this.t) {
        backend = null;
        cells.set(resetCells);
        history = [];
        this.t = 0;
        measure();
      }
      this.advance(t - this.t);
    },
    advance(by) {
      this.t += by;
      const end = Math.floor(this.t+1e-9);
      if (end < history.length) return;
      // A seek needs a reading at every sweep. For long jumps it is cheaper
      // to keep the entire history on the CPU than to read back each pass.
      const fastForward = end - history.length >= 4;
      const kernel = params.compute === "auto" && !fastForward ? (live ??= latticeKernel(size,true)) : cpu;
      while (history.length <= end) {
        kernel.sweep(cells, thresholds, seed, (offset+history.length-1) >>> 0);
        measure();
      }
      backend = kernel.accelerated ? "WebGL 2" : "CPU";
    },
    frame() {
      if (!record) {
        const window = history.slice(Math.max(1,history.length-60));
        const mean = window.length ? window.reduce((a,b) => a+b,0)/window.length : 0;
        const sigma = window.length < 2 ? null :
          Math.sqrt(window.reduce((a,b) => a+(b-mean)**2,0)/window.length);
        const rho = history.at(-1);
        record = { rho, sigma, n:window.length, history:history.slice(), cells:cells.slice(),
          correlation:correlations(cells,size,rho), backend, paint, restore,
          snapshot:edited ? {grid:encode(resetCells), origin:offset} : null };
      }
      return { ...record, ...latticeLaw(params.temp,params.mu,2) };
    },
  };
  return sim;
}
