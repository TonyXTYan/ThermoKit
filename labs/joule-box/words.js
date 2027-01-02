// What each tool, material and setting does, for whoever points at it. Temperatures and limits come from the data that the model uses, so they can't drift apart.
import { CELL } from "../../js/joule-chemistry.js";
import { COAL, COPPER, DRYICE, ETHANOL, GLASS, H2, IRON, LEAD, MAGNESIUM, METHANE, NITROGEN, SPIRIT, STONE, WATER, gases, matter } from "../../js/joule-data.js";
import { INKS } from "./hands.js";

const C = (T, step = 1) => `${Math.round((T - 273.15) / step) * step} °C`.replace("-", "−"), at = (ink) => `${INKS.find(([id]) => id === ink)[3].toFixed(0)} °C`.replace("-", "−");
const melts = (kind) => C(matter[kind].Tm), boils = (kind) => C(matter[kind].Tb), once = (n, d) => ["", "", "half", "a third", "a quarter", "a fifth", "a sixth"][Math.round(d / n)];

/** The tools, as [what it does, what else is worth knowing]. */
export const TOOL_WORDS = {
  heat: ["Warms what is under the brush for as long as you hold it. Strength sets the power.", "Solids and liquids take nearly all of it. Air alone takes little."],
  cool: ["Takes heat away from what is under the brush for as long as you hold it. Strength sets the power."],
  blow: ["Lets air in, up to 20 atm.", "The pressure only builds up where the gas can’t get away. In the open it makes a wind."],
  suck: ["Pumps gas out, down to a twentieth of an atmosphere.", "Water boils at room temperature when enough of it is gone."],
  t: ["Put it on a square to follow its temperature in the graph.", "Drag it to move it. Drop it outside the box to take it away."],
  erase: ["Rubs out what is under it and leaves air. A press on a sensor takes that away.", "Undo brings it back."],
  fire: ["Holds a burner’s flame there for as long as you press. It lights what can burn.", "Rockets and fuses need only a touch."],
  p: ["Put it in gas or in still liquid to follow the pressure.", "In a solid it reads nothing."],
};
/** The materials, in the same way. */
export const INK_WORDS = {
  sand: [`Dry grains at ${at("sand")}. They fall, and rest in a slope.`, "They hold air between them, so heat hardly gets through."],
  water: [`Water at ${at("water")}. Freezes at ${melts(WATER)} and boils at ${boils(WATER)} at normal pressure.`],
  ice: [`Ice at ${at("ice")}. Melts at ${melts(WATER)}, and takes a lot of heat for that.`],
  stone: [`Basalt at ${at("stone")}. Melts to lava at ${melts(STONE)}.`],
  lava: [`Molten stone at ${at("lava")}. It gives off a lot of heat as it sets.`],
  copper: [`A metal at ${at("copper")}, and the best conductor of heat here. Melts at ${melts(COPPER)}.`],
  iron: [`A metal at ${at("iron")}. Conducts heat ${once(matter[IRON].solid.k, matter[COPPER].solid.k)} as well as copper. Melts at ${melts(IRON)}.`],
  hotiron: [`Iron at ${at("hotiron")}. It glows, and boils water that touches it.`],
  lead: [`A heavy metal at ${at("lead")}. Melts at only ${melts(LEAD)}.`],
  glass: [`Bursts if the pressure on one side is too high: ${(matter[GLASS].brittle / 1e5).toFixed(1)} bar more for each centimetre of it. Softens at about ${C(matter[GLASS].Tm, 10)}.`],
  nitrogen: [`Liquid nitrogen at ${boils(NITROGEN)}. It boils as soon as it touches anything warmer.`, "The mist over it is water from the air."],
  dryice: [`Solid carbon dioxide at ${at("dryice")}. It turns straight to gas, and never melts here.`],
  ethanol: [`Ethanol, a liquid that burns. Boils at ${boils(ETHANOL)}, and its vapour catches fire at about ${C(gases[SPIRIT].ignites, 10)}.`],
  wood: [`Wood at ${at("wood")}. Heat turns it into a gas that burns.`, "Here all of it goes that way, and no charcoal is left over."],
  coal: [`Glows and burns from about ${C(matter[COAL].ignites, 10)}, where air reaches it.`],
  coffee: ["Ground coffee. Water seeps through it and dissolves part of it. The grounds fall like sand, and don’t burn here."],
  sieve: ["Metal with holes. Gas and water pass, and grains don’t."],
  embers: [`Charcoal at ${at("embers")}, hot enough to light a fire.`],
  hydrogen: [`A very light gas. Catches fire at about ${C(gases[H2].ignites, 5)}, and burns to water.`, "It fills only squares that are free."],
  plate: ["Heats or cools what stands on it, with the power that the Hot plate slider sets."],
  wall: ["Lets nothing through, heat included."],
  rocket: ["Climbs when it is lit, and bursts into stars. Each has a colour of its own.", "It brings its own oxygen, so it needs no air."],
  star: ["A grain that burns with a coloured flame, in one of five colours, and needs no air.", "Metal salts make the colours in real ones."],
  powder: ["Burns in a flash, and needs no air for it. Shut in, its gas builds up a lot of pressure."],
  fuse: ["Burns along its length and lights what it touches. Draw a line of it, and light one end with Fire."],
  methane: [`The gas of a cooker, lighter than air. Catches fire at about ${C(gases[METHANE].ignites, 10)}.`, "It fills only squares that are free."],
  magnesium: [`A metal that burns with a bright white flame from about ${C(matter[MAGNESIUM].ignites, 10)}, and leaves white smoke.`],
  cathode: ["The minus side of a battery. In water, hydrogen comes off it.", "It needs an Electrode + in the same water."],
  anode: ["The plus side of a battery. In water, oxygen comes off it, half as much as hydrogen."],
};
/** The settings, by what stands beside them. */
export const SETTING_WORDS = {
  Shape: ["What the brush reaches: a circle, a rectangle, or all of one kind that hangs together with the square you press.", "It works for materials, the eraser, heat, air and fire. The outline in the picture shows it before you press."],
  Brush: ["How wide the brush is. Materials, heat, air and fire each keep a size of their own."],
  Height: ["How high the rectangle is."],
  Strength: ["How much the brush gives or takes in a second, shared out over all that is under it."],
  "Heat clock": ["How much faster heat moves than things fall. At 1× both are to scale, and a kettle takes as long as in a kitchen.", "It slows down by itself while much steam forms."],
  "Hot plate": ["The power of all hot plates and heaters in the box. Below zero they cool."],
  Voltage: [`What the battery puts between the electrodes. Water comes apart from about ${CELL.least.toFixed(1)} volts on, and more volts drive more current.`, "The water counts as thin lye, since pure water hardly conducts."],
  "Weight on the lid": ["How hard the lid presses, on top of the air outside. Water under more weight boils at a higher temperature."],
  Edge: ["What the edge of the box lets through: air and heat, nothing at all, or heat alone. Entropy can only grow in the one that lets nothing through."],
  Look: ["Colours and paper of the picture. What happens in the box stays the same."],
  Show: ["What the colours stand for: the materials, the temperature, the pressure of the gas, or where there is oxygen to burn with."],
  Sensors: ["Whether each sensor in the picture shows its number, or what it reads."],
  Panel: ["On which side of the picture this panel stands."],
  Canvas: ["The shape of the picture. A box that you haven’t touched starts over in the new shape."],
  Box: ["How large the box is. A larger one has more squares to work out. Another size starts over."],
  Squares: ["How finely each centimetre is cut. Finer squares show more and take longer, and the heat and the masses stay as they are. Another size starts over."],
  Engine: ["What works out the box. Rust is quick everywhere. The GPU, the graphics card, takes over the pressure, which can help in a large box. JavaScript is slow, and works in any browser.", "All three follow the same laws. Auto measures Rust and the GPU in a large box and keeps the quicker."],
  Drawing: ["What puts the picture on the screen. HDR needs the GPU, the graphics card. The canvas works everywhere."],
  HDR: ["Draws lava, embers and flames brighter than white, as they are in life. It takes a screen with room above white, and a browser that lets a page use it."],
  Highlights: ["How much brighter than white the hottest things may be. The screen may stop sooner."],
  Glow: ["How far light spreads round what is hot. It is only how the picture looks: the box works out the heat that shines."],
  Frames: ["How many pictures there are in a second. Screen follows your screen, up to 120 and more. Fewer leave more time for the box."],
  Readout: ["Shows how many pictures there are in a second, how long a step takes, and what does the work."],
};

const of = (all, name) => (Object.hasOwn(all, name) ? all[name] : undefined), from = (title, words) => words && { title, text: words[0], more: words[1] };
/** The words for a key: "ink:water", "tool:heat" or "setting:Edge". */
export function explain(key, tools) {
  const [kind, name] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
  if (kind === "tool") return from(tools?.find(([id]) => id === name)?.[1] ?? name, of(TOOL_WORDS, name));
  if (kind === "ink") return from(INKS.find(([id]) => id === name)?.[1] ?? name, of(INK_WORDS, name));
  return from(name, of(SETTING_WORDS, name));
}
/** The words for a tool or a material, whichever it is, in one line. For a finger, which can't point. */
export const inkLine = (ink) => { const [text, more] = TOOL_WORDS[ink] ?? INK_WORDS[ink] ?? [""]; return [text, more].filter(Boolean).join(" "); };
