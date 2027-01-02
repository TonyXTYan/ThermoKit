import { equations } from "./stat-tex.js";
import { cloud } from "./cloud.js";
import { buttonsOf, press, onPick } from "./ui/choices.js";
import { sliderRow, numberRow } from "./ui/settings.js";

const $ = selector => document.querySelector(selector);

// Build a fresh set of chart buttons in the shared view switcher. Keeping
// these independent of the engine buttons allows short, lab-specific keys.
export function statViews(demo, select, change) {
  for (const button of document.querySelectorAll(".views .stat-plot")) button.remove();
  const presets = $("#stat-presets");
  presets.hidden = !demo.presets;
  presets.replaceChildren();
  $("#resample").hidden = !demo.stats || demo.static;
  $("#stat-actions").replaceChildren();
  $("#stat-actions").hidden = !demo.moves;
  if (!demo.stats) return;
  if (demo.credit) $("#compare").innerHTML = demo.credit;
  for (const [i,key] of demo.plots.entries()) {
    const button = document.createElement("button");
    button.className = "stat-plot";
    button.value = key;
    button.textContent = demo.plotLabels[i];
    button.setAttribute("aria-controls","plot");
    button.onclick = () => select(key);
    $(".views").append(button);
  }
  for (const [name,params] of demo.presets ?? []) {
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => change(params);
    presets.append(button);
  }
}

export function statControls(demo,change) {
  const controls = $("#controls");
  controls.innerHTML = Object.entries(demo.params).map(([key,spec]) => {
    const id = "stat-"+key;
    if (spec.options) return `<div class="control"><span id="${id}-label">${spec.label}</span>
      <div class="stat-options" id="${id}" role="group" aria-labelledby="${id}-label">${buttonsOf(spec.options)}</div></div>`;
    const note = spec.hint ? `<small id="${id}-hint"></small>` : "";
    // A range over many powers of ten: an exact number, and a slider on a log scale.
    if (spec.log) return numberRow({ id, label:spec.label, step:spec.step, most:1000, scale:spec.label+", log scale", note });
    return sliderRow({ id, label:spec.label, min:spec.min, max:spec.max, step:spec.step, data:` data-stat="${key}"`, note });
  }).join("");
  for (const [key,spec] of Object.entries(demo.params)) if (spec.log) bindLog(key,spec,change);
  for (const row of controls.querySelectorAll(".stat-options")) onPick(row,value => change({[row.id.slice(5)]:value}));
}

const bounds = (spec,params) => spec.limits?.(params) ?? [spec.min,spec.max];
function bindLog(key,spec,change) {
  const field = $("#stat-"+key), slider = $("#stat-"+key+"-slider");
  field.onchange = () => {
    if (field.value && Number.isFinite(field.valueAsNumber)) change({[key]:field.valueAsNumber});
    field.value = field.dataset.now;
  };
  field.onkeydown = event => { if (event.key==="Enter") field.blur(); };
  slider.oninput = () => {
    const lo = +field.min, hi = +field.max, v = lo*(hi/lo)**(slider.value/1000);
    change({[key]:+v.toPrecision(2)});
  };
}

export function statSync({demo,params}) {
  for (const [k,spec] of Object.entries(demo.params)) {
    const field = $("#stat-"+k);
    const wrapper = field.closest(".control");
    wrapper.hidden = !!spec.when && !spec.when(params);
    const disabled = !!spec.off?.(params);
    if (spec.options) {
      press(field,params[k]);
      for (const b of field.children) b.disabled = disabled;
    } else {
      const [lo,hi] = bounds(spec,params);
      field.min = lo;
      field.max = hi;
      field.value = params[k];
      field.disabled = disabled;
      if (spec.hint) $("#stat-"+k+"-hint").textContent = spec.hint(params);
      if (spec.log) {
        field.dataset.now = params[k];
        const slider = $("#stat-"+k+"-slider"), place = 1000*Math.log(params[k]/lo)/Math.log(hi/lo);
        // Leave the thumb where the hand holds it while the value rounds.
        if (document.activeElement!==slider || Math.abs(slider.value-place)>25) slider.value = place;
        slider.setAttribute("aria-valuetext",params[k]);
        continue;
      }
      const value = [spec.text(params[k],params),spec.unit].filter(Boolean).join(" ");
      field.setAttribute("aria-valuetext",value);
      wrapper.querySelector("output").textContent = value;
    }
  }
  for (const [i,button] of [...$("#stat-presets").children].entries()) {
    const match = Object.entries(demo.presets[i][1]).every(([k,v])=>params[k]===v);
    button.setAttribute("aria-pressed",match);
  }
}

// The moves that a game offers now. A button keeps its node while its place in the row stays,
// so that it can be pressed again and again from the keyboard.
export function statActions(list,act) {
  const row = $("#stat-actions"), focused = row.contains(document.activeElement);
  while (row.children.length>list.length) row.lastElementChild.remove();
  for (const [i,[key,title]] of list.entries()) {
    const button = row.children[i] ?? row.appendChild(document.createElement("button"));
    if (button.textContent!==title) button.textContent = title;
    button.onclick = () => act(key);
  }
  if (focused && !row.contains(document.activeElement)) row.firstElementChild?.focus();
}

export function statRender(run,plot,showMath,updateValues,camera) {
  const {demo} = run;
  const frame = {...run.frame,params:run.params,plot,light:$("#stage").dataset.theme==="light",canvas:!!demo.pictures.cloud,camera};
  const info = demo.info(frame,plot);
  const stage = $("#stage"), chart = $("#chart");
  stage.innerHTML = demo.pictures.stage(frame);
  stage.dataset.view = camera ? (camera.perspective ? "3d" : "depth") : "flat";
  cloud(stage,demo.pictures.cloud?.(frame));
  stage.setAttribute("aria-label",info.description);
  stage.removeAttribute("aria-describedby");
  chart.innerHTML = demo.pictures.chart(frame,plot);
  chart.setAttribute("aria-label",demo.title+" · "+demo.plotLabels[demo.plots.indexOf(plot)]);
  showMath($("#equation"),equations[demo.name]);
  showMath($("#substitution"),info.substitution);
  updateValues($("#readings"),info.variables.map(([symbol,label,value])=>[symbol,label,String(value),""]));
  $("#legend").innerHTML = info.legend.map(([label,colour])=>
    `<span><i style="border-color:${colour}"></i>${label}</span>`).join("");
  $("#caption").textContent = info.caption;
  $("#internal").replaceChildren();
  $(".balance h2").textContent = demo.resultTitle;
  $(".balance span").textContent = "";
  $("#energy").setAttribute("aria-label",demo.resultTitle);
  $("#energy").innerHTML = info.rows.map(([title,value])=>
    `<div><dt>${title}</dt><dd>${value}</dd></div>`).join("");
  $(".numbers p").textContent = info.note;
  $("#compare").hidden = !demo.credit;
  $("#try p").textContent = demo.tryIt;
  if (demo.static) return;
  const {start,head,cursor,span} = run.recording;
  $("#previous").disabled = cursor<=start;
  $("#next").disabled = false;
  const slider = $("#time"), moment = $("#moment");
  slider.min = start;
  slider.max = head;
  slider.value = cursor;
  // Occupation and level experiments include one preparation at t = 0.
  const shift = demo.clock.unit==="batches" ? 1 : 0;
  const count = cursor+shift;
  const singular = {batches:"batch",sweeps:"sweep",attempts:"attempt",crossings:"crossing"};
  const unit = count===1 ? singular[demo.clock.unit] ?? demo.clock.unit : demo.clock.unit;
  const range = (start+shift)+"–"+(head+shift);
  $("#record-range").textContent = "Recorded "+range;
  $("#step-unit").textContent = unit;
  moment.min = start+shift;
  moment.max = +(head+span+shift).toFixed(6);
  moment.step = demo.clock.step;
  moment.title = "Jump to a position from "+moment.min+" to "+moment.max;
  moment.setAttribute("aria-label","Jump to position in "+demo.clock.unit);
  if (document.activeElement!==moment) moment.value = count;
  slider.setAttribute("aria-label","Recorded "+demo.clock.unit);
  slider.setAttribute("aria-valuetext",count+" "+unit+" · recorded "+range);
}

// A gesture uses the same scale as the diagram. Capture on the persistent
// SVG, since setting a value replaces its child nodes.
export function bindInspection(svg, current, change) {
  let drag;
  const point = e => new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  function update(e) {
    if (drag?.id!==e.pointerId || drag.demo!==current().demo) return;
    const {key,at} = drag;
    const {step} = drag.demo.params[key], {x,y} = point(e);
    const value = +(Math.round(at(x,y)/step)*step).toFixed(2);
    change({[key]:value});
  }
  svg.addEventListener("pointerdown", event => {
    const {demo,plot,params,frame} = current();
    if (!demo.stats || !(demo.inspect || demo.grabs) || !event.isPrimary || event.button!==0) return;
    const {x,y} = point(event);
    const mapping = demo.grabs ? demo.grabs(svg.id,plot,x,y,params,frame) : demo.inspect(svg.id,plot,x,y,params);
    if (!mapping) return;
    drag = {...mapping,id:event.pointerId,demo};
    svg.setPointerCapture(drag.id);
    update(event);
  });
  svg.addEventListener("pointermove",update);
  svg.addEventListener("lostpointercapture",()=>{
    // A hand that lets go can change a setting too.
    const {done,demo} = drag ?? {};
    drag = undefined;
    if (done && demo===current().demo) change(done);
  });
  // Show where there is something to take hold of.
  svg.addEventListener("pointermove",event => {
    const {demo,plot,params,frame} = current();
    if (!demo.grabs) return svg.style.removeProperty("cursor");
    const {x,y} = point(event);
    svg.style.cursor = drag ? "grabbing" : demo.grabs(svg.id,plot,x,y,params,frame) ? "grab" : "";
  });
}
