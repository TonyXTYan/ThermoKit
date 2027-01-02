import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { icon } from "../labs/ui/icons.js";
import { buttonsOf, press, onPick, ticksOf, setTicks, onTick } from "../labs/ui/choices.js";
import { sliderRow, numberRow, menuRow, buttonRow } from "../labs/ui/settings.js";
import { tipPlace } from "../labs/ui/help.js";
import { paceControl, within } from "../labs/ui/pace.js";
import { SteadyWidths, switchRows } from "../labs/ui/readings.js";
import { labs } from "../labs/models.js";

// As much of an element as the controls use.
const element = (more = {}) => ({ attributes:{}, listeners:{}, setAttribute(k,v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k] ?? null; },
  addEventListener(name,act) { this.listeners[name] = act; }, ...more });
const row = (...values) => {
  const buttons = values.map(value => element({ value }));
  return element({ buttons, querySelectorAll: () => buttons });
};

test("no control knows a lab by name", () => {
  const folder = new URL("../labs/ui/",import.meta.url);
  for (const file of readdirSync(folder)) {
    const code = readFileSync(new URL(file,folder),"utf8");
    for (const { name } of labs) assert.ok(!code.includes(`"${name}"`),file+" names "+name);
    assert.doesNotMatch(code,/from "\.\.\//,file+" takes something from outside the folder");
  }
});

test("a row of buttons presses the picked one and reports a pick once", () => {
  assert.equal(buttonsOf([["a","One"],["b","Two","More"]]),'<button value="a">One</button><button value="b" title="More">Two</button>');
  const group = row("0.5","1","2"), picked = [];
  press(group,.5);
  assert.deepEqual(group.buttons.map(b => b.attributes["aria-pressed"]),["true","false","false"]);
  onPick(group,value => picked.push(value));
  group.listeners.click({ target:{ closest:() => group.buttons[2] } });
  group.listeners.click({ target:{ closest:() => null } });
  group.listeners.click({ target:{ closest:() => ({ value:"1", disabled:true }) } });
  assert.deepEqual(picked,["2"]);
});

test("tick boxes go together", () => {
  assert.match(ticksOf([["parts","Parts"]]),/<input type="checkbox" value="parts"> Parts/);
  const group = row("parts","volumes","energy");
  setTicks(group,["parts","energy"]);
  assert.deepEqual(group.buttons.map(b => b.checked),[true,false,true]);
  let now;
  onTick(group,names => { now = names; });
  group.buttons[0].checked = false;
  group.listeners.change();
  assert.deepEqual(now,["energy"]);
});

test("every settings row names its field, and help and notes only show when asked for", () => {
  const given = { id:"x", wrapper:"x-control", label:"Pressure", options:[["a","A"]], min:0, max:1, step:.1, most:100 };
  for (const make of [sliderRow,numberRow,menuRow]) {
    assert.match(make(given),/<label for="x">Pressure<\/label>/);
    assert.doesNotMatch(make(given),/data-help|undefined|with-button/);
    assert.match(make({ ...given, help:"p", note:"<small>n</small>" }),/data-help="p".*<small>n<\/small><\/div>$/s);
  }
  assert.match(buttonRow(given),/role="group" aria-labelledby="x-title"/);
  assert.match(sliderRow({ ...given, beside:"<button>Kick</button>" }),/<div class="with-button"><input[^>]*><button>/);
});

test("a tip stays inside the window", () => {
  const room = [1000,700], size = [300,120];
  assert.deepEqual(tipPlace({ left:20, right:320, top:100, bottom:140 },size,room),[334,100]);
  assert.deepEqual(tipPlace({ left:680, right:980, top:690, bottom:730 },size,room),[366,572]);
  for (const at of [{ left:5, right:385, top:600, bottom:690 },{ left:5, right:385, top:20, bottom:60 }]) {
    const [x,y] = tipPlace(at,size,[390,700]);
    assert.ok(x>=8 && x+300<=382 && y>=8 && y+120<=692,`${x} ${y}`);
  }
});

test("playback speed takes presets and any number in range", () => {
  const own = element({ parentElement:{ classList:{ toggle(name,on) { this[name] = on; } } } });
  const box = Object.assign(row("","","",""),{ querySelector:() => own });
  globalThis.document = { activeElement:null };
  let pace = { now:1, choices:[.5,1,2,10], names:["½×","1×","2×","10×"], least:.1, most:20, says:String };
  const show = paceControl(box,() => pace);
  show();
  assert.deepEqual(box.buttons.map(b => b.attributes["aria-pressed"]),["false","true","false","false"]);
  own.valueAsNumber = 3;
  own.oninput();
  assert.equal(pace.now,3);
  assert.equal(own.parentElement.classList.chosen,true);
  own.valueAsNumber = 900;
  own.oninput();
  assert.equal(pace.now,3);
  own.onchange();
  assert.equal(pace.now,20);
  assert.equal(within(pace,0),.1);
  pace = null;
  show();
  assert.equal(box.hidden,true);
  delete globalThis.document;
});

test("readings keep the room of their longest value, and start again in another lab", () => {
  const widths = new SteadyWidths(), path = {}, rows = v => [["P","Pressure",v,"kPa"]];
  assert.deepEqual(widths.of("a",rows("1.00"),path,part => rows(part>.5 ? "1000.00" : "1.00")),[7]);
  assert.deepEqual(widths.of("a",rows("1.00"),path,() => assert.fail("sampled twice")),[7]);
  assert.deepEqual(widths.of("b",rows("1.00"),{},() => rows("2.00")),[4]);
});

test("a switch keeps its button while its value changes", () => {
  const made = [];
  const list = { children:made, querySelectorAll:() => made, set innerHTML(_) { made.length = 0; const button = element(); made.push({ querySelector:() => button, lastElementChild:{}, button }); } };
  const look = on => () => ({ on, colour:"--ink" });
  switchRows(list,[["q","Heat","1 J"]],look(false),key => "turn:"+key);
  const first = made[0].button;
  switchRows(list,[["q","Heat","2 J"]],look(true),key => "turn:"+key);
  assert.equal(made[0].button,first);
  assert.equal(first.attributes["aria-pressed"],"true");
  assert.equal(made[0].lastElementChild.textContent,"2 J");
});

test("icons come by name", () => {
  assert.match(icon("play"),/^<svg aria-hidden="true"/);
  assert.throws(() => icon("constructor"),RangeError);
});
