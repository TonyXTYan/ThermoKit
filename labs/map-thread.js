// The map of an engine, from threads of its own where a page may have them. Otherwise from
// this one, a little at a time between pictures. `code` is the worker as one script.
import { RunningMap } from "../js/live-engine.js";

// Leave a core for the page itself.
const threads = () => Math.max(1,Math.min(4,(globalThis.navigator?.hardwareConcurrency || 2)-1));
export class MapThread {
  #workers = []; #id = 0; #map = null; #timer = 0; #waiting = 0; #changed;
  constructor(code, changed, { Thread = globalThis.Worker, count = threads() } = {}) {
    this.#changed = changed;
    if (!code || !Thread) return;
    try {
      const url = URL.createObjectURL(new Blob([code],{ type:"text/javascript" }));
      for (let i=0;i<count;++i) {
        const worker = new Thread(url);
        worker.onmessage = ({ data }) => this.#take(data);
        worker.onerror = () => this.#alone();
        this.#workers.push(worker);
      }
    } catch { this.#alone(); }
  }
  get threads() { return this.#workers.length; }
  // Starts a map and returns it. Its columns come later, from left to right in the list.
  start(p, across, values, temperatures) {
    ++this.#id;
    this.#map = new RunningMap(p,across,values,temperatures);
    clearTimeout(this.#waiting);
    if (this.#workers.length) {
      // Each thread gets every so many columns, as those at one end take longer.
      const { length } = this.#workers;
      this.#workers.forEach((worker,i) => worker.postMessage({ id:this.#id, job:[p,across,values.filter((_,k) => k%length===i),temperatures] }));
      // Some pages may not start a thread and do not say so.
      this.#waiting = setTimeout(() => this.#alone(),8000);
    } else this.#step();
    return this.#map;
  }
  #take({ id, columns }) {
    if (id!==this.#id || !this.#workers.length) return;
    clearTimeout(this.#waiting);
    if (!columns.length) return;
    this.#map.columns.push(...columns);
    this.#map.columns.sort((a,b) => a.value-b.value);
    this.#changed();
  }
  #alone() {
    clearTimeout(this.#waiting);
    for (const worker of this.#workers.splice(0)) worker.terminate();
    if (this.#map && !this.#map.done) { this.#map.columns.length = 0; this.#step(); }
  }
  #step() {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => {
      const map = this.#map, had = map.columns.length;
      map.work(24);
      if (map.columns.length>had) this.#changed();
      if (!map.done) this.#step();
    });
  }
}
