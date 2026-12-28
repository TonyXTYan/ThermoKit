import { settle } from "./kit/define.js";
import { temperatureKeys } from "./temperature.js";

// Follow openLab without starting a simulation. A choice can supply new
// defaults (Diesel), so compare each setting with what would open so far.
export function settingsLink(href, run, demo = run.demo) {
  const {params, demo: model} = run;
  const keys = Object.keys(model.params);
  const deferred = key => !model.stats && !model.system && temperatureKeys.includes(key);
  const query = new URLSearchParams();
  let opened = settle(model);
  for (const key of keys) {
    if (deferred(key) || params[key] === opened[key]) continue;
    query.set(key, params[key]);
    opened = settle(model, {[key]: params[key]}, opened);
  }
  // The gas model, amount and process set the temperature bounds. Both
  // Carnot reservoirs are applied together, with hot setting the cold limits.
  const temperatures = {};
  for (const key of keys) {
    if (!deferred(key) || params[key] === opened[key]) continue;
    temperatures[key] = params[key];
    query.set(key, params[key]);
    opened = settle(model, temperatures, opened);
  }
  const url = new URL(href);
  url.username = "";
  url.password = "";
  // Preserve only shared reading accessibility settings; remove unrelated query state.
  const reading = new URLSearchParams();
  for (const [key,allowed] of Object.entries({readingSize:["90","100","120","140","160"],readingMotion:["system","reduce","full"]})) {
    const values = url.searchParams.getAll(key);
    if (values.length===1&&allowed.includes(values[0])) reading.set(key,values[0]);
  }
  url.search = reading.toString();
  url.hash = demo.name + (query.size ? "?" + query : "");
  return url;
}
