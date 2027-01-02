// A run that stays on the plot while the settings change, so that two can be compared.
import { comesTo } from "./outcomes.js";

const loops = ["pv","ts","ph","potential","lost"];
const drawn = { race:["split","sweep","size"], carnot:["pv","ts","potential","lost"], engines:["pv","ts","potential","lost"], "four-stroke":["timing",...loops], brayton:loops, combustion:["ts","potential","lost"], ramjet:["ts","potential","lost"],
  "staged-combustion":["potential"], rankine:loops, refrigeration:loops, vortex:["ts","potential","lost"] };
export const keepable = (lab, plot) => !!drawn[lab]?.includes(plot);

const say = (p, value) => p.options ? p.options.find(([key]) => key===String(value))?.[1] ?? value : p.text ? p.text(value) : `${Number(Number(value).toFixed(2))}${p.unit ? " "+p.unit : ""}`;
/** What differs between the kept run and this one, and what each comes to. */
export function compared(demo, lab, kept, params, path) {
  const was = comesTo(lab,kept.path,kept.params), now = comesTo(lab,path,params);
  const changed = Object.keys(demo.params).filter(key => key!=="colour" && String(kept.params[key])!==String(params[key]));
  const settings = changed.slice(0,2).map(key => `${demo.params[key].label} ${say(demo.params[key],kept.params[key])}`).join(", ")+(changed.length>2 ? ` and ${changed.length-2} more` : "");
  return { settings:changed.length ? settings : "Change a setting to compare", name:now.name, was:was.name===now.name ? was.text : `${was.name} ${was.text}`, now:now.text, same:!changed.length };
}

// For a link: key:value pairs with commas between them.
export const keptText = params => Object.entries(params).filter(([,value]) => ["string","number"].includes(typeof value)).map(([key,value]) => key+":"+value).join(",");
export function keptFrom(text, demo) {
  const params = {};
  for (const pair of text.split(",")) {
    const at = pair.indexOf(":"), key = pair.slice(0,at), value = pair.slice(at+1), p = Object.hasOwn(demo.params,key) ? demo.params[key] : null;
    if (!p) continue;
    if (p.options ? p.options.some(([name]) => name===value) : value!=="" && Number.isFinite(Number(value))) params[key] = p.options ? value : Number(value);
  }
  return Object.keys(params).length ? params : null;
}
