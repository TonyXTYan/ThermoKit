import { settingKeys, gainOf } from "../js/live-engine.js";

// What each setting of the Stirling lab does, for whoever points at it.
const hotSide = { pancake:"the plate under the engine", syringes:"the syringe over the flame" }, coldSide = { pancake:"the plate on top", syringes:"the other syringe" };
const real = p => p.physics === "real";
const help = {
  physics: () => "<b>Ideal</b> air has the temperature of its wall at every moment, and a load takes exactly the work of each turn, so the engine always runs. <b>Real</b> gives heat too little time, adds friction and a generator, and lets the speed follow. The engine can then stop.",
  span: () => "How much of the run the plot shows. The <b>last 3 turns</b> let you compare the curves within a turn. Type how many of the <b>last seconds</b> to show. They fill the height, so you can see the wheel speed up and slow down within each turn. The <b>whole run</b> starts at the push. On a long run those swings merge into a band.",
  labels: () => "What is written on the engine. Tick any of them together. <b>Parts</b> names the pieces, <b>Volumes</b> gives the air in each space now, and <b>Heat and work</b> adds up from the start of the turn.",
  lead: p => p.drive === "syringes" ? "How far the hot piston is ahead of the cold one, as an angle of the shaft. Near 90° most of the air is hot while it expands and cold while it is squeezed, which is where the work comes from."
    : "How far the displacer is ahead of the power piston, as an angle of the shaft. Near 90° the air is hot while the piston moves out and cold while it moves in, which is where the work comes from.",
  inertia: () => "How hard it is to change the speed of the wheel. A heavy wheel carries the engine through compression and keeps the speed even, but takes longer to speed up. It does not change the work of an ideal turn.",
  hot: p => `The temperature of ${hotSide[p.drive] ?? "the hot end"}. Hotter air pushes harder while it expands, so each turn does more work.${real(p) ? " Below some temperature friction wins and the engine stops." : ""}`,
  cold: p => `The temperature of ${coldSide[p.drive] ?? "the cold end"}. Colder air is easier to squeeze, so each turn gives more work. The engine runs on the difference between the two sides.`,
  ratio: () => "The largest volume of the air divided by its smallest. More expansion gives more work from each turn.",
  regeneration: p => "The regenerator takes heat from air on its way to the cold side and gives it back on the way to the hot side. This is the share that it catches. At 0% the hot side has to warm all the air again every turn. "
    + (real(p) ? "More recovery needs less heat for the same work, and keeps the air hotter on the hot side, so the engine also runs more easily." : "More recovery does not change the P–v loop or the work here. It lowers the heat supplied, so the efficiency rises, up to the Carnot limit at 100%."),
  load: () => "How much current the generator gives. At 0% its circuit is open, so it does not hold the wheel back and makes no electricity. More load makes the wheel harder to turn, so the engine slows down. Near 100% the coil is almost short-circuited and keeps nearly all the power as heat. The most electricity comes from a load between the two.",
  friction: () => "How much the bearings, seals and pistons rub, compared with what this design starts with. Friction turns work into heat. It is largest when the parts hardly move, which is why an engine needs more to start than to keep running.",
  hotFilm: () => "How easily heat passes from the hot wall into the air, compared with what this design starts with. Poor transfer leaves the air cooler than the wall, so it pushes less hard. Fins, a thin gap and moving air improve it.",
  coldFilm: () => "How easily heat passes from the air into the cold wall, compared with what this design starts with. Poor transfer leaves the air warmer than the wall, so it takes more work to squeeze. Fins, a fan, water or ice improve it.",
  push: p => `The impulse that your hand gives the wheel when the engine starts from rest: a torque times the time it lasts. The same push makes a heavy wheel turn slower than a light one. Moving the slider starts the engine again. At Off it stands still and waits. <b>Kick</b> gives the wheel an impulse at any time${p.push ? ", this one" : " too"}. This wheel gains ${Math.round(gainOf(p))} rpm from it.`,
};
export function explain(key, p) {
  const [hot,cold,inertia] = settingKeys(p.drive) ?? ["hot","cold","inertia"];
  return help[{[hot]:"hot",[cold]:"cold",[inertia]:"inertia"}[key] ?? key]?.(p) ?? "";
}
