// N particles on five floors with energies jΔ, theta = k_B T/Δ, hopping at random in contact with a bath.
// Particles that can be told apart hop from floor i to floor j at a rate proportional to a(i→j) = min(1, exp((i−j)/theta)).
// For identical bosons the rate also carries the factor 1 + n_j, the number already there plus one. Both chains
// obey detailed balance: the first settles to independent Boltzmann factors, the second gives every
// occupation vector the weight exp(−E/k_B T). A sealed crowd of bosons trades single quanta at a fixed energy instead.
import { bosons } from "./bosons.js";

export const floors = 5;
const tick = 10; // steps of the clock in a second
const tries = .12; // the chance that a particle tries to hop in one step
const memory = 60*tick;

/** The chance of n on the ground floor for particles that can be told apart. */
export function strangers(N,theta) {
  const weight = Array.from({length:floors},(_,j)=>Math.exp(-j/theta));
  const p = 1/weight.reduce((a,b)=>a+b,0);
  let ways = 1;
  const prob = Array.from({length:N+1},(_,n)=>{
    if (n) ways *= (N-n+1)/n;
    return ways*p**n*(1-p)**(N-n);
  });
  return {prob,mean:N*p,variance:N*p*(1-p)};
}

const occupations = at => at.reduce((ns,j)=>(ns[j]++,ns),Array(floors).fill(0));

export function crowd({N=12,theta=1,q=4,other="strangers"}={},{random}) {
  let law = bosons({N,theta,q}); // refuses settings that it can't use
  const sealed = other==="sealed";
  const top = () => Array(N).fill(floors-1);
  // The sealed crowd starts from the arrangement of its energy with the fewest on the ground floor.
  const shell = () => law.examples[0].flatMap((n,j)=>Array(n).fill(j));
  let a = top(), b = sealed ? shell() : top(), wasA = a, wasB = b;
  let step = 0, countA = Array(N+1).fill(0), countB = Array(N+1).fill(0);
  const ground = at => at.reduce((n,j)=>n+(j===0),0);
  let history = [];
  const mark = () => {
    history.push({a:ground(a),b:ground(b)});
    if (history.length>memory+1) history.shift();
  };
  mark();
  const downhill = (i,j) => j<=i ? 1 : Math.exp((i-j)/theta);
  const elsewhere = i => (i+1+Math.floor(random()*(floors-1)))%floors;

  function hop() {
    wasA = a.slice();
    wasB = b.slice();
    // N + 1 tries for each particle, each taken with (1 + n_j)/(N + 1), add up to the factor 1 + n_j.
    const ns = occupations(a);
    for (let k=0;k<N*(N+1);k++) {
      if (random()>=tries) continue;
      const who = Math.floor(random()*N), i = a[who], j = elsewhere(i);
      if (random()*(N+1)<(1+ns[j])*downhill(i,j)) { a[who] = j; ns[i]--; ns[j]++; }
    }
    if (sealed) {
      // One particle goes up a floor and another comes down one. The pairs of floors are drawn
      // evenly, whatever stands on them, so every arrangement of the energy is as likely as any other.
      for (let k=0;k<2*N;k++) {
        const up = Math.floor(random()*(floors-1)), down = 1+Math.floor(random()*(floors-1));
        const first = b.indexOf(up), second = b.findIndex((j,w)=>j===down && w!==first);
        if (first<0 || second<0) continue;
        b[first]++;
        b[second]--;
      }
    } else for (let k=0;k<N;k++) {
      if (random()>=tries) continue;
      const who = Math.floor(random()*N), i = b[who], j = elsewhere(i);
      if (random()<downhill(i,j)) b[who] = j;
    }
    step++;
    // Leave out the first three seconds, while the crowds come down.
    if (step>3*tick) { countA[ground(a)]++; countB[ground(b)]++; }
    mark();
  }
  const index = t => Math.floor(t*tick+1e-8);
  return {
    t:0,
    // The bath may change while the crowd stays where it is. The counts then start again.
    set(next,keys) {
      if (keys.some(k=>k!=="theta")) return false;
      theta = next.theta;
      law = bosons({N,theta,q});
      this.t = step = 0;
      countA = Array(N+1).fill(0);
      countB = Array(N+1).fill(0);
      history = [];
      mark();
      return true;
    },
    advance(by) {
      if (!(by>0)) return;
      this.t += by;
      while (step<index(this.t)) hop();
    },
    save() { return {t:this.t,theta,a:a.join(""),b:b.join(""),pa:wasA.join(""),pb:wasB.join(""),ca:countA.slice(),cb:countB.slice()}; },
    load(data) {
      const people = s => typeof s==="string" && s.length===N && /^[0-4]*$/.test(s) ? [...s].map(Number) : null;
      const tally = c => Array.isArray(c) && c.length===N+1 && c.every(n=>Number.isSafeInteger(n) && n>=0);
      const [na,nb,pa,pb] = [data?.a,data?.b,data?.pa,data?.pb].map(people);
      if (!(na && nb && pa && pb && Number.isFinite(data.t) && data.t>=0 && data.theta===theta && tally(data.ca) && tally(data.cb))) return false;
      if (sealed && nb.reduce((sum,j)=>sum+j,0)!==q) return false;
      [a,b,wasA,wasB] = [na,nb,pa,pb];
      countA = data.ca.slice();
      countB = data.cb.slice();
      this.t = data.t;
      step = index(this.t);
      history = [];
      mark();
      return true;
    },
    frame() {
      const part = Math.min(1,Math.max(0,this.t*tick-step));
      return {N,theta,q,other,law,strangers:strangers(N,theta),a:a.slice(),b:b.slice(),wasA,wasB,part,
        homeA:ground(a),homeB:ground(b),counted:Math.max(0,step-3*tick),countA:countA.slice(),countB:countB.slice(),
        time:step/tick,history:history.slice()};
    },
  };
}
