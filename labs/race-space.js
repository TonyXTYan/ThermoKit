import { scene, ink, soft, paper, wall, hot, cold, label, round } from "./space.js";
import { solid } from "./solid.js";
import { engineNames } from "../js/race.js";

// Five hoists in a row. Each engine winds up its weight with the work it gets out of the
// same heat, and the dashed line is as high as any engine could lift it.
const gap = 94, floor = -84, deck = -28, tall = 196, block = 20;
const laneOf = i => (i-2)*gap;
// A small picture of each engine on its stand.
const shapes = {
  stirling(s, x) {
    const can = (u,tint) => s.turned({ at:[x+u,0,floor], axis:2, outer:[[0,0],[0,11],[38,11],[38,0]], tint })+s.turned({ at:[x+u,0,floor+38], axis:2, outer:[[0,0],[0,3],[10,3],[10,0]] });
    return s.turned({ at:[x-14,0,floor+10], axis:0, outer:[[0,0],[0,4],[28,4],[28,0]] })+can(-16,[hot,.35])+can(16,[cold,.35]);
  },
  otto:(s, x) => finned(s,x,17,32)+s.turned({ at:[x,0,floor+40], axis:2, outer:[[0,0],[0,6],[4,6],[4,3],[13,3],[13,0]], body:paper }),
  diesel:(s, x) => finned(s,x,14,42)+s.rod([x,0,floor+50],[x+13,0,floor+57],3,{ body:paper }),
  brayton:(s, x) => s.turned({ at:[x,0,floor+24], axis:0, outer:[[-32,0],[-32,20],[-8,11],[8,11],[32,21],[32,0]] })+s.turned({ at:[x-8,0,floor+24], axis:0, outer:[[0,11],[0,13],[16,13],[16,11]], tint:[hot,.5] }),
  rankine:(s, x) => s.turned({ at:[x-20,0,floor+30], axis:2, outer:[[0,0],[0,4],[24,4],[24,0]] })+s.turned({ at:[x-32,0,floor+20], axis:0, outer:[[0,0],[0,15],[36,15],[36,0]], tint:[hot,.3] })+s.turned({ at:[x+6,0,floor+20], axis:0, outer:[[0,0],[0,7],[26,18],[26,0]] }),
};
const finned = (s, x, r, h) => s.turned({ at:[x,0,floor], axis:2, outer:[[0,0],[0,r+4],[8,r+4],[8,r],...[0,1,2,3].flatMap(i => { const z = 8+(h-8)*(i+.45)/4; return [[z,r],[z,r+4],[z+2.5,r+4],[z+2.5,r]]; }),[h,r],[h,r+2],[h+8,r+2],[h+8,0]] });

export function raceSpace(f) {
  const { path, gas:g } = f, c = scene(f.camera,[0,0,20],900), s = solid(c);
  const left = laneOf(0)-44, right = laneOf(4)+44, up = part => deck+block+tall*part, line = up(path.limit);
  c.fit([[left,24,floor-26],[right,24,floor-26],[left,-24,up(1)],[right,-24,up(1)],[left,-24,floor-26],[right,24,up(1)]],486,262,255,142);
  const chosen = path.settings.pick, bar = [floor-24,floor-10], wide = 36;
  const lanes = path.entrants.map((it,i) => {
    const x = laneOf(i), lifted = g.heights[i]/path.heat, z = deck+tall*lifted, left = path.heat*g.given-g.heights[i], waste = g.gone[i], picked = it.id===chosen;
    const full = v => 2*wide*Math.max(0,v)/path.heat, edge = x-wide;
    // The heat that is still there, and the part of it that has gone to the cold side.
    const heat = s.box([edge,16,bar[0]],[x+wide,24,bar[1]],{ body:"var(--well)" })
      +(left>1 ? s.box([edge,15,bar[0]+2],[edge+full(left),25,bar[1]-2],{ body:hot, width:.8 }) : "")+(waste>1 ? s.box([edge,15,bar[0]+2],[edge+full(waste),26,bar[1]-2],{ body:cold, width:.8 }) : "");
    const short = path.limit-it.efficiency, missed = g.gap>0 && short>.002 ? s.box([x-17,-9,up(it.efficiency)],[x+17,9,up(it.efficiency+short*g.gap)],{ body:"var(--well)", tone:soft, width:1 }) : "";
    const mast = s.box([x-4,-22,floor],[x+4,-15,up(1)-6])+s.box([x-4,-22,up(1)-6],[x+4,6,up(1)]);
    const rope = z+block<up(1)-8 ? c.line([[x,0,up(1)-6],[x,0,z+block]],ink,1.6) : "";
    const weight = s.box([x-20,-11,z],[x+20,11,z+block],{ body:picked ? hot : wall });
    return `<g class="race-lane${picked ? " picked" : ""}" data-entrant="${it.id}" style="cursor:pointer">${mast}${rope}${missed}${weight}${shapes[it.id](s,x)}${heat}
      <path d="M${[[x-gap/2,24,floor-26],[x+gap/2,24,floor-26],[x+gap/2,-22,up(1)],[x-gap/2,-22,up(1)]].map(p => c.pt(p).join(" ")).join("L")}Z" fill="transparent"/></g>`;
  });
  // The lanes further away go first when the view turns.
  const order = c.eye[0]>0 ? lanes : [...lanes].reverse();
  const limit = `<g class="carnot-line" pointer-events="none">${c.line([[left,12,line],[right,12,line]],ink,2,"none",'stroke-dasharray="7 5"')}</g>`;
  const [u,v] = c.pt([right,12,line]), said = `Carnot limit · ${(100*path.limit).toFixed(1)}%`;
  const names = path.entrants.map((it,i) => { const [u,v] = c.pt([laneOf(i),24,floor-26]), on = it.id===chosen;
    return `<g class="lane-name" pointer-events="none" font-weight="${on ? 650 : 400}">${label(u,v+17,engineNames[it.id],ink,16)}${label(u,v+34,g.t>1 ? it.runs ? `${(g.heights[i]/path.heat*100).toFixed(0)}%` : "Stalled" : "",on ? hot : soft,16)}</g>`; }).join("");
  return { c, labels:[], description:`${said}. `+path.entrants.map(it => `${engineNames[it.id]} ${(100*it.efficiency).toFixed(1)}%`).join(", "),
    model:`${s.box([left,-26,floor-8],[right,14,floor])}${order.join("")}${limit}${label(Math.min(500,round(u)),round(v)-9,said,ink,17,"end")}${names}` };
}
