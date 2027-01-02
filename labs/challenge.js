// A game with the real Stirling engine: the highest efficiency that it keeps at a
// steady speed before the time is up, without breaking it.
export const roundTime = 90; // seconds
// What is given. The rest is for the player to set.
export const given = ["regeneration","friction","hotFilm","coldFilm","push"];
// Efficiencies that earn one, two and three stars, in percent.
export const stars = { syringes:[8,12,15], pancake:[.42,.5,.58], gamma:[6,9,11] };

// Electricity over heat in the last turns, or null while the engine is not steady. A
// wall that has just cooled gives little heat for a while, and a fast wheel has work in
// store. Neither counts: what goes in must come out within those turns.
export function steadyEfficiency(turns) {
  if (turns.length<12) return null;
  const sum = key => turns.reduce((all,turn) => all+turn[key],0), heat = sum("heatIn"), work = sum("work"), made = sum("electric");
  if (!(heat>0 && work>0) || Math.abs(heat-sum("heatOut")-work)>.04*heat || Math.abs(sum("wheel"))>.05*work) return null;
  return made/heat;
}

export class Challenge {
  constructor(drive, now) { Object.assign(this,{ drive, began:now, best:0, now:null, left:roundTime, over:"" }); }
  // `turns` are the budgets of the last turns. Returns whether anything is new to show.
  update(now, turns, broken) {
    if (this.over) return;
    this.left = Math.max(0,roundTime-(now-this.began)/1000);
    if (broken) { this.over = "broken"; this.now = null; return; }
    this.now = steadyEfficiency(turns);
    if (this.now!==null) this.best = Math.max(this.best,this.now);
    if (!this.left) this.over = "time";
  }
  // A broken engine scores nothing.
  get score() { return this.over==="broken" ? 0 : this.best; }
  get stars() { return stars[this.drive].filter(level => 100*this.score>=level).length; }
  get next() { return stars[this.drive].find(level => 100*this.score<level); }
  get words() {
    const percent = x => (100*x).toFixed(2)+"%", medal = "★".repeat(this.stars)+"☆".repeat(3-this.stars);
    if (this.over==="broken") return "It broke, so this round scores nothing. Hot pays, but not that hot.";
    if (this.over) return `${medal} You kept ${percent(this.best)}. ${this.next ? `The next star is at ${this.next}%.` : "That is every star."}`;
    return `${medal} ${this.now===null ? "Wait for a steady speed." : "Steady. This counts."}`;
  }
}
