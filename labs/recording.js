// Only the live gallery records. Explicit finite runs for slides, stills
// and numerical tests use the same simulation with its ordinary clock.
import { Run, randomFrom } from "./kit/run.js";

const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));

// The kit's mulberry32 increments its internal state by this constant on
// every draw. Keep the cursor alongside the model so replay never depends
// on how many animation frames elapsed or how often someone scrubbed.
function stream(seed) {
  let state = seed, next = randomFrom(seed);
  return {
    random() {
      state = (state + 0x6d2b79f5) >>> 0;
      return next();
    },
    get state() { return state; },
    restore(s) { state = s; next = randomFrom(s); },
  };
}

function recorder(demo, params, seed) {
  const {step,end} = demo.clock;
  const capacity = Math.round(end/step);
  const stride = Math.ceil(capacity/32);
  // Match the sampling grids in the models, including 20 ms intervals.
  const rate = 1/step;
  const tolerance = step<1 || demo.name==="entropy" ? 1e-8 : 1e-9;
  const index = t => Math.floor(t*rate + Math.max(tolerance, Number.EPSILON*t*rate));
  const at = i => +(i*step).toFixed(6);
  const rng = stream(seed);
  const sim = demo.simulate(params,rng);
  let latest = 0, points = [], point0 = 0, checkpoints = [], begin = 0;
  // Readings can go back further than the states that one can return to.
  const shown = () => Math.max(0,latest-capacity);
  const first = () => Math.max(begin,shown());
  const mark = () => ({data:sim.save(),state:rng.state});

  // The recorder retains small scalar traces separately from the sparse
  // checkpoints. Full microstates are needed only every 'stride' samples.
  function restart() {
    latest = begin = index(sim.t);
    points = [];
    point0 = latest;
    checkpoints = [mark()];
  }
  restart();
  // A change by hand starts a new future from here. Keep the readings of the past.
  function touched() {
    latest = begin = index(sim.t);
    // A lab may start its clock again with the first thing that one does.
    if (latest<point0 || latest===0) return restart();
    points = points.slice(0,latest-point0+1);
    checkpoints = [mark()];
  }

  const cursor = x => Number.isInteger(x) && x>=0 && x<=0xffffffff;
  function load({data,state}) {
    if (!cursor(state) || !sim.load(data)) return false;
    rng.restore(state);
    return true;
  }

  function collect() {
    const f = sim.frame();
    const samples = f.history ?? f.trace;
    if (!samples) return;
    const from = latest - samples.length + 1;
    const kept = from>shown() ? points.slice(Math.max(0,shown()-point0),from-point0) : [];
    points = kept.concat(samples.slice(Math.max(0,shown()-from)));
    point0 = Math.max(shown(),kept.length ? point0 : from);
  }

  function move(to) {
    const old = index(sim.t), target = index(to);
    // A backwards move, or a large jump through recorded time, starts
    // at the closest saved state on the left. Keep the future intact.
    if (to < sim.t || (target-old>stride && old<latest)) {
      const saved = checkpoints.findLast(c => index(c.data.t)<=target);
      if (!saved || !load(saved)) throw new Error("Missing recording checkpoint");
    }
    // Store at most one window plus the preceding checkpoint, even for
    // fast-forward. The random generator is never reseeded at rollover.
    let next = index(checkpoints.at(-1).data.t)+stride;
    while (next <= target) {
      sim.advance(at(next)-sim.t);
      sim.t = at(next);
      checkpoints.push(mark());
      if (checkpoints.length>34) checkpoints.shift();
      next += stride;
    }
    if (to>sim.t) {
      sim.advance(to-sim.t);
      sim.t = to;
    }
    if (target>latest) {
      latest = target;
      collect();
      while (checkpoints.length>1 && index(checkpoints[1].data.t)<=first()) checkpoints.shift();
    }
  }

  function frame() {
    const f = sim.frame();
    // Hide the future while scrubbing, without discarding its checkpoints.
    if (points.length) {
      const past = points.slice(0,index(sim.t)-point0+1);
      if (f.history) f.history = past;
      else f.trace = past;
    }
    if (f.paint) {
      const {paint,restore} = f;
      f.paint = (...args) => { paint(...args); restart(); };
      f.restore = (...args) => {
        if (!restore(...args)) return false;
        restart();
        return true;
      };
    }
    f.window = [at(shown()), at(shown()+capacity)];
    return f;
  }

  return {
    get end() { return Infinity; },
    get t() { return sim.t; },
    get start() { return at(first()); },
    get head() { return at(latest); },
    get cursor() { return at(index(sim.t)); },
    get span() { return end; },
    get count() { return checkpoints.length; },
    destroy() { sim.destroy?.(); },
    set(settings,keys) {
      if (!sim.set?.(settings,keys)) return false;
      if (["temp","mu","theta"].some(k => keys.includes(k))) restart();
      // What a visitor changes while the run goes on keeps the past in sight.
      if (demo.changes?.some(k => keys.includes(k))) touched();
      return true;
    },
    seek(t) {
      move(clamp(t,at(first()),at(latest+capacity)));
    },
    advance(by) { if (Number.isFinite(by)) move(sim.t+by); },
    frame,
    touch(change) {
      if (!sim.touch?.(change)) return false;
      touched();
      return true;
    },
    write(options) {
      const kept = sim.keep?.();
      if (kept) {
        // Nothing but the whole state brings back a gas changed by hand. `next` is where chance goes on.
        const whole = JSON.stringify({...kept,next:rng.state});
        if (whole.length<=32768) options.set("edited",whole);
        return;
      }
      if (latest>index(sim.t)) options.set("latest",this.head);
      if (checkpoints[0].data.t>0) {
        // A longer one would be refused on opening. Without it the link
        // opens at the end of the first window.
        const saved = JSON.stringify(checkpoints[0]);
        if (saved.length<=32768) options.set("checkpoint",saved);
      }
    },
    open(options) {
      const edited = options.get("edited");
      if (edited && edited.length<=32768 && sim.revive) {
        try {
          const {next,...state} = JSON.parse(edited);
          if (sim.revive(state)) {
            if (cursor(next)) rng.restore(next);
            return restart();
          }
        } catch { /* Ignore malformed data. */ }
      }
      // Bound work for arbitrary URLs. A generated link names the checkpoint
      // at most one stride before the oldest accessible sample.
      const requested = Number(options.get("t"));
      const t = Number.isFinite(requested) ? Math.max(0,requested) : 0;
      const tail = Number(options.get("latest"));
      const head = Number.isFinite(tail) ? Math.max(t,tail) : t;
      const raw = options.get("checkpoint");
      if (raw && raw.length<=32768) {
        try {
          const saved = JSON.parse(raw), time = saved?.data?.t;
          if (Number.isFinite(time) && time>0 && time<=t && time<=1e12
              && at(index(time))===time && index(head)-index(time)>=capacity
              && index(head)-index(time)<capacity+stride && load(saved)) restart();
        } catch { /* Ignore malformed checkpoint data. */ }
      }
      const limit = latest+capacity+stride-1;
      const until = index(head)<=limit ? head : at(limit);
      move(until);
      move(clamp(t,at(first()),until));
    },
  };
}

// Run owns parameter validation, the frame cache and reset semantics.
export function galleryRun(demo,settings,{seed}={}) {
  if (!demo.stats || demo.static) return new Run(demo,settings,{seed});
  seed ??= Math.floor(Math.random()*2**32);
  let recording;
  const live = {...demo,simulate(params) {
    recording = recorder(demo,params,seed);
    return recording;
  }};
  const run = new Run(live,settings,{seed});
  Object.defineProperty(run,"recording",{get:()=>recording});
  return run;
}
