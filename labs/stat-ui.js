import { equations } from "./stat-tex.js";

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
    if (spec.options) {
      const buttons = spec.options.map(([v,title])=>`<button value="${v}">${title}</button>`).join("");
      return `<div class="control"><span id="${id}-label">${spec.label}</span>
        <div class="stat-options" id="${id}" role="group" aria-labelledby="${id}-label">${buttons}</div></div>`;
    }
    return `<div class="control"><div><label for="${id}">${spec.label}</label><output for="${id}"></output></div>
      <input id="${id}" type="range" data-stat="${key}" min="${spec.min}" max="${spec.max}" step="${spec.step}"></div>`;
  }).join("");
  for (const button of controls.querySelectorAll("button")) {
    button.onclick = () => change({[button.parentNode.id.slice(5)]:button.value});
  }
}

export function statSync({demo,params}) {
  for (const [k,spec] of Object.entries(demo.params)) {
    const field = $("#stat-"+k);
    const wrapper = field.closest(".control");
    wrapper.hidden = !!spec.when && !spec.when(params);
    const disabled = !!spec.off?.(params);
    if (spec.options) {
      for (const b of field.children) {
        b.setAttribute("aria-pressed",b.value===String(params[k]));
        b.disabled = disabled;
      }
    } else {
      const [lo,hi] = spec.limits?.(params) ?? [spec.min,spec.max];
      field.min = lo;
      field.max = hi;
      field.value = params[k];
      field.disabled = disabled;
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

export function statRender(run,plot,showMath,updateValues) {
  const {demo} = run;
  const frame = {...run.frame,params:run.params,plot,light:$("#stage").dataset.theme==="light"};
  const info = demo.info(frame,plot);
  const stage = $("#stage"), chart = $("#chart");
  stage.innerHTML = demo.pictures.stage(frame);
  stage.dataset.view = "flat";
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
    const {step} = drag.demo.params[key];
    const value = +(Math.round(at(point(e).x)/step)*step).toFixed(2);
    change({[key]:value});
  }
  svg.addEventListener("pointerdown", event => {
    const {demo,plot,params} = current();
    if (!demo.stats || !demo.inspect || !event.isPrimary || event.button!==0) return;
    const {x,y} = point(event);
    const mapping = demo.inspect(svg.id,plot,x,y,params);
    if (!mapping) return;
    drag = {...mapping,id:event.pointerId,demo};
    svg.setPointerCapture(drag.id);
    update(event);
  });
  svg.addEventListener("pointermove",update);
  svg.addEventListener("lostpointercapture",()=>{drag=undefined;});
}
