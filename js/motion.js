// The particles of the mixing lab in Rust (rust/motion/), as WebAssembly with SIMD.
// Each simulation has an instance of its own. Both functions give null where
// WebAssembly or its SIMD is missing, and the lab then uses JavaScript.
import { wasm } from "./motion-wasm.js";

let code;
function instance() {
  if (code===undefined) {
    try { code = new WebAssembly.Module(Uint8Array.from(atob(wasm),c=>c.charCodeAt(0))); } catch { code = null; }
  }
  try { return code && new WebAssembly.Instance(code).exports; } catch { return null; }
}
const columns = (run,at,count,many) => Array.from({length:many},(_,k)=>new Float64Array(run.memory.buffer,at+8*count*k,count));

/** The same as jsDiscs in discs.js, bit for bit. */
export function rustDiscs({count,na,cut,well,d,dims,cells},start) {
  const run = instance();
  if (!run) return null;
  const at = run.discs_new(count,na,cut,well,d,dims,...cells);
  // Rust keeps the seven numbers of a disc side by side.
  const memory = () => new Float64Array(run.memory.buffer,at,7*count);
  const write = state => { const m = memory(); state.forEach((a,k)=>{ for (let i=0;i<count;i++) m[7*i+k] = a[i]; }); };
  const read = () => { const m = memory(); return Array.from({length:dims===3 ? 7 : 5},(_,k)=>Array.from({length:count},(_,i)=>m[7*i+k])); };
  write(start);
  const pairs = () => {
    const length = run.discs_pairs(), from = run.discs_pair_list(length);
    return Array.from(new Uint32Array(run.memory.buffer,from,length));
  };
  return {
    engine:"Rust",
    settle:run.discs_settle,
    run:run.discs_run,
    kinetic:run.discs_kinetic,
    hits:() => run.discs_hits()>>>0,
    lines() {
      const m = memory(), all = new Float64Array(3*count);
      for (let i=0,k=0,n=0;i<count;i++,k+=7) { all[n++] = m[k]; all[n++] = m[k+2]; all[n++] = m[k+4]; }
      return all;
    },
    squares() {
      const m = memory(), v2 = new Float64Array(count);
      for (let i=0,k=0;i<count;i++,k+=7) v2[i] = m[k+2]*m[k+2]+m[k+3]*m[k+3]+m[k+6]*m[k+6];
      return v2;
    },
    left:run.discs_left,
    places(t) {
      const from = run.discs_places(t);
      const [u,v,w] = columns(run,from,count,dims).map(a=>a.slice());
      return {u,v,w};
    },
    save:() => ({state:read(),pairs:pairs()}),
    load({state,pairs},t) {
      const from = run.discs_pair_list(pairs.length);
      new Uint32Array(run.memory.buffer,from,pairs.length).set(pairs);
      write(state);
      return !!run.discs_load(t);
    },
  };
}

/** Free flight: how many are left of x, and how many lie in each pixel. */
export function rustFlight({u0,v0,du,dv,w0,dw}) {
  const run = instance(), count = u0.length, all = w0 ? [u0,v0,du,dv,w0,dw] : [u0,v0,du,dv];
  if (!run) return null;
  const at = run.flight_new(count,all.length);
  const refresh = () => columns(run,at,count,all.length).forEach((a,k)=>a.set(all[k]));
  refresh();
  return {
    refresh,
    left:run.flight_left,
    cloud(t,na,width,height,lens) {
      if (lens) new Float64Array(run.memory.buffer,run.flight_lens(),12).set(lens);
      const from = run.flight_cloud(t,na,width,height,!!lens), n = width*height;
      return [new Uint32Array(run.memory.buffer,from,n),new Uint32Array(run.memory.buffer,from+4*n,n)];
    },
  };
}
