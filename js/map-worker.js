// Works out the map of where an engine runs in a thread of its own, so that the page
// keeps drawing. Each message starts a new map and ends the one before.
import { RunningMap } from "./live-engine.js";

let latest = 0;
self.onmessage = ({ data:{ id, job } }) => {
  latest = id;
  self.postMessage({ id, columns:[] }); // it works
  const map = new RunningMap(...job);
  let sent = 0;
  // Look for a newer job now and then.
  const go = () => {
    if (id!==latest) return;
    map.work(40);
    if (map.columns.length>sent) { self.postMessage({ id, columns:map.columns.slice(sent) }); sent = map.columns.length; }
    if (!map.done) setTimeout(go);
  };
  go();
};
