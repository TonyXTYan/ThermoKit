// How often the screen refreshes, how often the lab draws, and where the time goes.
const middle = list => [...list].sort((a,b)=>a-b)[list.length>>1];

export function frameMeter(element) {
  let last, busy = false, shown = 0, gaps = [], pictures = [], screen = 0;
  return {
    /** Call at each refresh of the screen. */
    refresh(now,playing) {
      // A busy page misses refreshes. Leave those gaps out: they say nothing of the screen.
      if (last!==undefined && now>last && !busy) gaps.push(now-last);
      last = now;
      busy = false;
      if (gaps.length>=20) {
        screen = Math.max(screen,1000/middle(gaps));
        gaps = [];
      }
      if (element.hidden || now-shown<400 || playing && !pictures.length) return;
      const time = (now-shown)/1000, n = pictures.length, mean = k => (pictures.reduce((s,p)=>s+p[k],0)/n).toFixed(1);
      if (shown) element.textContent = (screen ? "Screen "+screen.toFixed(0)+" Hz · " : "")
        +(n ? (n/time).toFixed(0)+" fps · moving "+mean(0)+" ms · drawing "+mean(1)+" ms" : "paused");
      shown = now;
      pictures = [];
    },
    /** Call after each new picture, with the milliseconds spent on each part. */
    picture(moving,drawing) {
      busy = moving+drawing>4;
      if (!element.hidden) pictures.push([moving,drawing]);
    },
  };
}
