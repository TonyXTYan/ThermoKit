import { ink, soft, hot, cold } from "./space.js";

// A barrel in pieces, some seconds after it burst. Each piece starts on the glass
// between the points `a` and `b`, flies out, falls and stays where it lands. They are
// the same pieces every time.
const noise = (i,k) => { const v = Math.sin(i*127.1+k*311.7)*43758.5453; return v-Math.floor(v); };
const pull = 330; // of gravity, in the units of the drawings
const usual = 54;
// `count` pieces, and `fine` times as large as those of a barrel.
export function shards(c, seconds, side, { a, b, radius, ground, count = usual, fine = 1 }) {
  const axis = b.map((v,i) => v-a[i]), long = Math.hypot(...axis), e = axis.map(v => v/long);
  // Two directions across the axis.
  const p = Math.abs(e[1])<.9 ? [0,1,0] : [1,0,0], dot = p[0]*e[0]+p[1]*e[1]+p[2]*e[2], q = p.map((v,i) => v-dot*e[i]), size = Math.hypot(...q), u = q.map(v => v/size);
  const w = [e[1]*u[2]-e[2]*u[1],e[2]*u[0]-e[0]*u[2],e[0]*u[1]-e[1]*u[0]], tone = side==="hot" ? hot : cold;
  const fly = Array.from({length:count},(_,i) => {
    const turned = 2*Math.PI*noise(i,1), part = (i+noise(i,2))/count, fast = 45+110*noise(i,4), slide = 70*(noise(i,5)-.5);
    const out = u.map((v,k) => v*Math.cos(turned)+w[k]*Math.sin(turned)), from = a.map((v,k) => v+axis[k]*part+radius*out[k]), go = out.map((v,k) => v*fast+e[k]*slide);
    go[2] += 70;
    const floor = ground+1, lands = from[2]<=floor ? 0 : (go[2]+Math.sqrt(go[2]**2+2*pull*(from[2]-floor)))/pull, t = Math.min(seconds,lands), down = seconds>=lands;
    const at = [from[0]+go[0]*t,from[1]+go[1]*t,Math.max(floor,from[2]+go[2]*t-pull*t*t/2)], lean = 2*Math.PI*noise(i,7), turn = lean+12*(noise(i,6)-.5)*t, large = fine*(2.5+5.5*noise(i,3)), corners = 3+(i%3===0);
    const points = Array.from({length:corners},(_,k) => {
      const angle = turn+2*Math.PI*(k+.6*noise(i,8+k))/corners, R = large*(.6+.6*noise(i,12+k)), x = R*Math.cos(angle), y = R*Math.sin(angle);
      return down ? [at[0]+x,at[1]+y,at[2]] : [at[0]+x,at[1]+y*Math.cos(lean),at[2]+y*Math.sin(lean)];
    });
    return c.line([...points,points[0]],ink,1.1,soft,'fill-opacity=".45"');
  }).join("");
  const [x,y] = c.pt(a.map((v,i) => (v+b[i])/2)), part = Math.min(1,seconds/.35);
  const flash = part<1 ? `<circle cx="${x}" cy="${y}" r="${(18+70*part).toFixed(1)}" fill="${tone}" fill-opacity="${(.5*(1-part)).toFixed(2)}" stroke="${tone}" stroke-width="3" stroke-opacity="${(1-part).toFixed(2)}"/>` : "";
  return `<g class="shards" pointer-events="none">${flash}${fly}</g>`;
}
