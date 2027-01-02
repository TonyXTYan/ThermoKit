import { components } from "./texcast.js";

// Representative stills use the slide renderer's own short-lived runs.
// Keep the two grid samples on the CPU and leave the live lab untouched.
export const frames = {
  temperature:{time:.12}, "first-law":{picture:"card",time:1.6}, carnot:{picture:"pv",time:2.8},
  engines:{time:.6}, race:{time:2.9}, "four-stroke":{time:1.95}, stirling:{drive:"syringes",time:.5},
  brayton:{time:1.5}, ramjet:{time:2.4}, "staged-combustion":{time:3.35},
  rankine:{time:1.5}, refrigeration:{time:2.5}, vortex:{time:1.5},
  entropy:{time:25}, mixing:{compute:"js",time:1.1}, boltzmann:{time:15}, brownian:{time:2,zoom:"3"},
  ising:{compute:"cpu",time:24}, lattice:{compute:"cpu",time:40}, quantum:{time:50},
  radiation:{picture:"chart"}, phases:{volume:2.6}, bosons:{time:8},
};
// Centre the apparatus after removing the side readings and captions.
export const crop = {
  "ideal-gas":"0 8 420 306", engines:"95 18 320 278", race:"40 9 430 269", "four-stroke":"4 12 373 286",
  ising:"0 0 370 314", lattice:"0 0 370 314", ramjet:"28 20 452 237",
  "first-law":"0 0 510 314", carnot:"40 10 460 293", radiation:"36 20 464 273",
};
const palette = Object.fromEntries("paper ink text soft mid edge well line panel grid trough accent blue strong work stored"
  .split(" ").map(name => [name, "var(--"+name+")"]));
const stills = components({light:palette, dark:palette});

export function thumbnails(labs, cards) {
  const theme = document.documentElement.dataset.theme;
  const template = document.createElement("template");
  for (const [i,card] of cards.entries()) {
    if (card.dataset.preview === theme) continue;
    const {name} = labs[i];
    const svg = stills["thermokit-"+name].svg({theme,...frames[name]}, {width:510,height:314});
    template.innerHTML = svg;
    const image = template.content.firstElementChild;
    image.setAttribute("aria-hidden","true");
    image.setAttribute("focusable","false");
    if (crop[name]) image.setAttribute("viewBox", crop[name]);
    image.querySelectorAll("title,desc,text,.note,.stage-band,.jet-readings").forEach(el=>el.remove());
    image.querySelector(".head-detail")?.setAttribute("transform","translate(-144 136) scale(1.8)");
    // Keep fine diagram lines legible at a fraction of their original size.
    for (const line of image.querySelectorAll("[stroke-width]")) {
      const width = Number(line.getAttribute("stroke-width"));
      if (width > 0 && width < 3) line.setAttribute("stroke-width",width*1.5);
    }
    // No live targets or simulation selectors inside a navigation link.
    for (const el of image.querySelectorAll("[tabindex],[class],[role]")) {
      el.removeAttribute("tabindex");
      el.removeAttribute("class");
      el.removeAttribute("role");
    }
    card.querySelector("svg")?.remove();
    card.prepend(image);
    card.dataset.preview = theme;
  }
}
