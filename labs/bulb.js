// A small bulb on the generator. Its light goes with the electric power of the engine.
import { resistance } from "../js/engine-dynamics.js";
import { ink, soft, paper, wall, repeat } from "./space.js";
import { padColour } from "./running-gear.js";
import { shards } from "./shards.js";

const turn = 2*Math.PI, warm = "#ffdf9a";
// The power, in watts, at which the bulb of each engine is as bright as the page can be.
export const rated = { gamma:8, pancake:.006, syringes:.06 };
// What reaches the bulb at this speed, without what the coil itself turns into heat.
export function bulbPower(live, rpm) {
  const omega = Math.abs(rpm)*turn/60, { rig, set } = live.engine;
  return resistance(rig,set,omega).electric*omega;
}
// How bright that looks, where 1 is as bright as white. The eye, like the numbers of a
// colour, goes with about the square root of the light. Beyond 1 it takes an HDR screen,
// and on any screen the light fills more of the page.
export const brightness = (drive, watts) => (Math.max(0,watts)/rated[drive])**(1/2.2);
export const powerText = watts => watts>=.9995 ? watts.toFixed(1)+" W" : watts>=.00995 ? Math.round(1e3*watts)+" mW" : (1e3*watts).toFixed(1)+" mW";

// The bulb in the scene `c`, in its holder on the ground at `place`, with two wires from
// `from`. Without a load one of them ends before it gets there.
export function bulb(c, place, from, on, melted) {
  const [x,y,z] = place, k = c.zoom(), { line, tube, pt } = c, R = 10*k;
  const wire = side => {
    const end = [x-5*side,y-5,z+2], start = [from[0]+4*side,from[1],z+1], bend = [(start[0]+end[0])/2,Math.min(start[1],end[1])-3*side,z+1];
    if (on || side<0) return line([start,bend,end],soft,1.8);
    const part = (a,b,t) => a.map((u,i) => u+(b[i]-u)*t), loose = part(bend,end,.35);
    return line([start,bend,loose,[loose[0],loose[1],z+9]],soft,1.8)+c.pin([loose[0],loose[1],z+10],2.4,paper);
  };
  const [u,v] = pt([x,y,z+21]), base = pt([x,y,z+10]), way = [u-base[0],v-base[1]], far = Math.hypot(...way) || 1;
  // The glass, with a short neck towards the holder whichever way one looks.
  const neck = far>R*.5 ? `<path d="M${[[-4,1],[-3,0],[3,0],[4,1]].map(([s,t]) => [base[0]+way[0]*t*.55-way[1]/far*s*k,base[1]+way[1]*t*.55+way[0]/far*s*k].map(n => n.toFixed(2)).join(" ")).join("L")}" fill="${wall}" stroke="${ink}" stroke-width="1.3"/>` : "";
  return `<g class="bulb">${repeat(2,i => wire(i ? 1 : -1))}${tube([x,y,z],[x,y,z+10],2,8,6,ink,wall,1)}${neck}
    ${melted ? `<path d="M${[[-.45,.75],[-.62,.35],[-.36,.5],[-.2,.12],[-.02,.52],[.22,.2],[.34,.55],[.6,.3],[.45,.75]].map(([a,b]) => `${(u+a*R).toFixed(1)} ${(v+b*R).toFixed(1)}`).join("L")}Z" fill="${wall}" stroke="${ink}" stroke-width="1.2"/></g>` : `<circle cx="${u}" cy="${v}" r="${R.toFixed(2)}" fill="${wall}" fill-opacity=".55" stroke="${ink}" stroke-width="1.5"/>
    <path d="M${(u-4*k).toFixed(2)} ${(v+3*k).toFixed(2)}l${2*k} ${-5*k}l${2*k} ${4*k}l${2*k} ${-4*k}l${2*k} ${5*k}" fill="none" stroke="${soft}" stroke-width="1.2"/></g>`}`;
}
// The same as a part of an engine, for `c.order`. Only an engine with a generator has one.
export const lit = (c, f, place, from) => f.live ? [[place,bulb(c,place,from,(f.params ?? f.live.params).load>0,f.live.bulb.melted)]] : [];
// The glass once it has melted and burst, some seconds ago: a cloud of tiny pieces.
export const splinters = (c, [x,y,z], seconds) => shards(c,seconds,"hot",{ a:[x,y,z+14], b:[x,y,z+28], radius:8, ground:z, count:110, fine:.34 });
// How much light falls at a distance from the bulb, in radii of its glass: it thins out as
// one over the square of the distance, from the surface of the glass on.
export const spread = (light, distance) => light/Math.max(1,distance)**2;
// How bright each part of the light looks, by its distance ρ in radii of the glass times the
// square root of its power. In these units the light is the same at any power, 1/ρ², so one
// picture of it serves for all, larger or smaller. Equal steps in the logarithm.
const far = 1/Math.sqrt(.006);
function stops(pale) {
  const tone = pale ? "#ffd15c" : "#ffdf9a", steps = 14, near = .4;
  return Array.from({length:steps+1},(_,i) => near*(far/near)**(i/steps)).map(d => [d/far,d<.5 ? "#ffffff" : tone,(pale ? .7 : .9)*Math.min(1,1/d**2)**(1/2.2)*(1-(d/far)**2)]);
}
export const glareSize = 400; // of that picture, in pixels
export const glareImage = pale => `radial-gradient(circle closest-side,${stops(pale).map(([at,tone,alpha]) => `${tone}${Math.round(255*alpha).toString(16).padStart(2,"0")} ${(100*at).toFixed(2)}%`).join()})`;
export const glareReach = (R, level) => R*far*level**1.1; // the radius of all of it
// The lit glass. `level` is its brightness, so `level` to the power 2.2 is its light.
export function bulbLight([x,y], R, level, pale, T=300) {
  if (level<.02) return "";
  const shine = Math.min(1,level), tone = pale ? "#ffd15c" : "#ffdf9a", disc = (r,fill,opacity) => `<circle cx="${x}" cy="${y}" r="${(R*r).toFixed(2)}" fill="${fill}" opacity="${opacity.toFixed(3)}"/>`;
  return `<g class="bulb-light" pointer-events="none">${disc(.93,tone,shine)}${disc(.55,"#fff",shine*shine)}${T>500 ? disc(1,padColour(T),Math.min(.8,(T-500)/500)) : ""}</g>`;
}
// Its glare as a part of a picture to save. The page has a layer of its own for it.
export const glareSvg = ([x,y], R, level, pale) => level<.02 ? "" : `<defs><radialGradient id="bulb-halo">${stops(pale).map(([at,tone,alpha]) => `<stop offset="${at.toFixed(4)}" stop-color="${tone}" stop-opacity="${Math.max(0,alpha).toFixed(3)}"/>`).join("")}</radialGradient></defs><circle cx="${x}" cy="${y}" r="${glareReach(R,level).toFixed(1)}" fill="url(#bulb-halo)"/>`;
