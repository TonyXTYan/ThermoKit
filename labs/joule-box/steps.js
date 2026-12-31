// One step of a box as the page sees it, whichever thread it is in: { t, clock, before, after, burst, now }, with what every sensor reads after it.
import { samplePot } from "./brew.js";
import { KINDS } from "../../js/joule-sensors.js";

/** The readings of all sensors now: { id, x, y, value } with where each one is, in squares. */
export const readings = ({ box }, sensors) => sensors.map(({ id, kind, x, y }) => ({ id, x, y, value: KINDS[kind].read(box, box.at(x, y)) }));

/** Goes on by one step. `heat()` is what the hand's brush gives in it. `before` and `after` count what has been done by hand or by the plate, so that a change by hand between two steps shows. */
export function stepped(run, sensors, heat = () => {}) {
  const { box } = run, before = box.touched;
  heat();
  run.step();
  const burst = box.events.find((it) => it.kind === "burst");
  return { t: box.heatTime, clock: box.t, before, after: box.touched, burst: burst ? burst.strain : 0, now: readings(run, sensors), ...(run.cup ? { pot: samplePot(run) } : {}) };
}
