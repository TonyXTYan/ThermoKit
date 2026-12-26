import { isingCritical, packSites, unpackSites } from "./ising.js";
import { latticeKernel } from "./lattice-kernel.js";

export const latticeWindow = 600;
const word = 2**32;
// A restored stream must have room for the recorded interval and a replay.
const validOffset = n => Number.isSafeInteger(n) && n >= 0 && Number.isSafeInteger(n + 2*latticeWindow);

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
  let live, backend = null, record;
  const cells = prepare(params, random);
  let step = 0, origin = null, history = [];
  const thresholds = new Uint32Array(5);
  function bath() {
    for (let k=0;k<5;k++) thresholds[k] = Math.round(latticeLaw(params.temp,params.mu,k).fill * 2**31);
  }
  bath();
  function measure() {
    record = null;
    history.push(count(cells)/cells.length);
    if (history.length > latticeWindow + 1) history.shift();
  }
  measure();
  const recent = () => history.slice(history.length - Math.min(step,60));
  const preparation = () => ({step, cells:cells.slice(), history:history.slice(), backend});
  const initial = preparation();
  let reset = initial;
  function rebase(offset = (origin ?? 0) + step) {
    origin = offset;
    backend = null;
    sim.t = step = 0;
    history = [];
    measure();
    reset = preparation();
  }
  function paint(x,y,radius,value) {
    for (let j = -radius; j <= radius; j++) {
      for (let i = -radius; i <= radius; i++) {
        if (i*i + j*j <= radius*radius) cells[((y+j+size)%size)*size + (x+i+size)%size] = value;
      }
    }
    rebase();
  }
  // Keep the original 32-bit URL field and add the high word only when needed.
  function snapshot() {
    if (origin === null) return null;
    const offset = origin + reset.step, epoch = Math.floor(offset / word);
    return {grid:packSites(reset.cells), origin:offset >>> 0, ...(epoch ? {epoch} : {})};
  }
  function restore(code, low, epoch = 0) {
    if (!Number.isInteger(low) || low < 0 || low >= word || !Number.isInteger(epoch) || epoch < 0) return false;
    const offset = epoch * word + low;
    const grid = unpackSites(code, cells.length);
    if (!grid || !validOffset(offset)) return false;
    cells.set(grid);
    rebase(offset);
    return true;
  }
  const sim = {
    t: 0,
    destroy() { live?.close(); },
    save() {
      const counts = recent().map(rho => Math.round(rho*cells.length));
      return { t:step, grid:packSites(cells), origin, counts, backend };
    },
    load(data) {
      if (!data) return false;
      const {t, origin:offset, counts, backend:last} = data;
      if (!Number.isSafeInteger(t) || t < 0 || (offset !== null && !validOffset(offset))
          || !validOffset(t + (offset ?? 0)) || ![null,"CPU","WebGL 2"].includes(last)
          || !Array.isArray(counts) || counts.length !== Math.min(t,60)
          || counts.some(v => !Number.isInteger(v) || v < 0 || v > cells.length)) return false;
      const grid = unpackSites(data.grid, cells.length);
      if (!grid || (t && counts.at(-1) !== count(grid))) return false;
      cells.set(grid);
      this.t = step = t;
      backend = last;
      record = null;
      history = t ? counts.map(v => v/cells.length) : [count(cells)/cells.length];
      // A shared checkpoint may omit the original painting. In that case
      // this grid is the earliest preparation available for replay.
      if (offset === null) reset = initial;
      else if (origin !== offset || t <= reset.step) reset = preparation();
      origin = offset;
      return true;
    },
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
        record = null;
        backend = reset.backend;
        cells.set(reset.cells);
        history = reset.history.slice();
        this.t = step = reset.step;
      }
      this.advance(Math.max(0,t - this.t));
    },
    advance(by) {
      this.t += by;
      const end = Math.floor(this.t+1e-9);
      if (end <= step) return;
      // Long jumps are cheaper on the CPU than reading back each pass.
      const fastForward = end - step >= 5;
      const kernel = params.compute === "auto" && !fastForward ? (live ??= latticeKernel(size,true)) : cpu;
      while (step < end) {
        kernel.sweep(cells, thresholds, seed, (origin ?? 0) + step);
        step++;
        measure();
      }
      backend = kernel.accelerated ? "WebGL 2" : "CPU";
    },
    frame() {
      if (!record) {
        const window = recent();
        const mean = window.length ? window.reduce((a,b) => a+b,0)/window.length : 0;
        const sigma = window.length < 2 ? null :
          Math.sqrt(window.reduce((a,b) => a+(b-mean)**2,0)/window.length);
        const rho = history.at(-1);
        record = { step, rho, sigma, n:window.length, history:history.slice(), cells:cells.slice(),
          correlation:correlations(cells,size,rho), backend, paint, restore, snapshot:snapshot() };
      }
      return { ...record, ...latticeLaw(params.temp,params.mu,2) };
    },
  };
  return sim;
}
