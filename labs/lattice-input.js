// The SVG roots survive each redraw. Convert pointer positions through their
// actual viewBox transforms, including letterboxing on a narrow phone.
const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
export function latticeInput(stage,chart,current,change,redraw) {
  let drag, cursor;
  const point = (e,svg) => new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  function move(e) {
    if (!drag || e.pointerId !== drag.id || current().run !== drag.run) return;
    const {svg,run} = drag;
    const {x,y} = point(e,svg);
    if (svg === chart) {
      const temp = .15 + 1.05*(x-79)/410;
      const mu = -3 + 2*(258-y)/218;
      change({temp:+temp.toFixed(2),mu:Math.abs(mu+2)<.05 ? -2 : +mu.toFixed(2)});
      return;
    }
    const {size,brush,radius} = run.params;
    const cell = v => clamp(Math.floor((v-12)*size/288),0,size-1);
    const a = cell(x), b = cell(y), dx = a-(drag.a ?? a), dy = b-(drag.b ?? b);
    const steps = Math.max(1,Math.abs(dx),Math.abs(dy));
    const paint = run.frame.paint;
    for (let i=steps-1;i>=0;i--) {
      paint(Math.round(a-i*dx/steps), Math.round(b-i*dy/steps),radius,brush==="fill" ? 1 : 0);
    }
    drag.a = a;
    drag.b = b;
    run.seek(0);
    redraw();
  }
  for (const svg of [stage,chart]) {
    svg.addEventListener("pointerdown",e=>{
      const {run,plot} = current();
      if (run.demo.name!=="lattice" || !e.isPrimary || e.button!==0 || drag) return;
      const {x,y} = point(e,svg);
      if (svg===stage ? x<12 || y<12 || x>300 || y>300 :
          plot!=="phase" || x<70 || x>498 || y<31 || y>267) return;
      cursor = null;
      svg.setPointerCapture(e.pointerId);
      drag = {id:e.pointerId,svg,run};
      move(e);
    });
    svg.addEventListener("pointermove",move);
    svg.addEventListener("lostpointercapture",e=>{
      if (drag?.id!==e.pointerId) return;
      drag = null;
    });
  }

  // Keyboard painting uses the same brush and periodic edges as a finger.
  const arrows = {ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  stage.addEventListener("keydown",e=>{
    const {run} = current();
    if (run.demo.name!=="lattice" || !(Object.hasOwn(arrows,e.key) || e.key===" " || e.key==="Enter")) return;
    e.preventDefault();
    const {size,radius,brush} = run.params;
    cursor ??= [size/2,size/2];
    if (arrows[e.key]) cursor = cursor.map((v,i)=>(v+arrows[e.key][i]+size)%size);
    else {
      run.frame.paint(...cursor,radius,brush==="fill" ? 1 : 0);
      run.seek(0);
    }
    redraw();
  });
  stage.addEventListener("blur",()=>{ cursor = null; stage.querySelector(".paint-cursor")?.remove(); });
  function drawCursor({params:{size,radius}}) {
    if (cursor) {
      const scale = 288/size;
      const coords = cursor.map(v=>12+(v+.5)*scale);
      stage.insertAdjacentHTML("beforeend",'<circle class="paint-cursor" cx="'+coords[0]+'" cy="'+coords[1]
        +'" r="'+(radius+.5)*scale+'" stroke="var(--ink)" stroke-width="2" fill="none"/>');
    }
  }
  // A drag suspends the clock without overriding a separate Pause press.
  return {drawCursor, holding: run => drag?.run === run};
}
