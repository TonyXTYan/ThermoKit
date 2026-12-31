// The moka pot's fixed instruments. Moving a visitor's sensor must not splice two different places into one trace.
import { pressureAt, temperatureAt } from "../../js/joule-sensors.js";
import { Log } from "./log.js";

/** The first pressure sensor and thermometer of a fresh pot, in the boiler. The gauge reads absolute pressure in Pa.
 *  The collecting area is the same one that turns off the plate. Water still inside the column has not arrived. */
export function samplePot({ box, cup, fine, gauges, probes }) {
  const middle = (cm) => Math.floor((cm + 0.5) * fine);
  const at = ([x, up]) => box.at(middle(x), box.h - 1 - middle(up));
  const { water, coffee } = cup();
  return { water, coffee, pressure: pressureAt(box, at(gauges[0])).p, temperature: temperatureAt(box, at(probes[0])) };
}

/** A repeat starts with the same grid and random stream. The visitor can still draw, like in any other scene.
 *  A saved box has its current random state but no record of the earlier steps. Never infer a first arrival from that. */
export class Brew {
  constructor(run, seed, previous = null) {
    const { box, fine } = run;
    this.start = seed ? { W: box.w / fine, H: box.h / fine, seed } : null;
    this.power = box.platePower;
    this.previous = previous;
    this.first = null;
    this.log = new Log(4, 240);
    this.take(box.heatTime, box.t, samplePot(run));
    this.log.close();
  }
  take(t, clock, { pressure, water, coffee }) {
    if (this.start && this.first === null && water > 0 && coffee > 0) this.first = t;
    this.log.take({ t, clock }, [{ id: 0, value: pressure }]);
  }
  points() {
    const log = this.log.copy();
    log.close();
    return log.points;
  }
  comparison() { return { points: this.points(), first: this.first, power: this.power }; }
  copy() { return Object.assign(Object.create(Brew.prototype), this, { log: this.log.copy() }); }
}
