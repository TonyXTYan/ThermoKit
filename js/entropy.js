// Stars and bars. Keep integer multiplicities exact until taking logs or ratios.
export function multiplicity(n,q) {
  if (!Number.isSafeInteger(n) || n<1 || !Number.isSafeInteger(q) || q<0) throw new RangeError("Invalid oscillator or quantum count");
  let count = 1n;
  for (let i=1;i<=Math.min(n-1,q);i++) count = count*BigInt(n+q-i)/BigInt(i);
  return count;
}

// Two identical Einstein solids, energy measured above the zero-point level.
// Temperature is kB T/ε from the *forward* entropy difference for solid A.
export function einstein(n,total,a) {
  if (n<2 || n>128 || total>512) throw new RangeError("Outside the Einstein solid settings");
  const omega = multiplicity(n,a)*multiplicity(n,total-a);
  const probability = Number(omega)/Number(multiplicity(2*n,total));
  return {probability, entropy:Math.log(Number(omega)), temperature:1/Math.log1p((n-1)/(a+1))};
}

// Leading entropy per oscillator S/(N kB) in the thermodynamic limit at q/N = u.
export function largeSolid(u) {
  return (1+u)*Math.log1p(u) - (u===0 ? 0 : u*Math.log(u));
}

// Uniformly shuffled bars and stars at a given total, including empty sites.
function prepare(n,q,random) {
  const sites = Array(n).fill(0);
  for (let i=0; q;) {
    if (random() < q/(q+n-1-i)) {
      sites[i]++;
      q--;
    } else i++;
  }
  return sites;
}

// Pick an ordered cross-solid pair uniformly. If the donor is empty, retain
// the state and count that attempt too. This makes each move and its reverse
// equally likely, so the walk samples the uniform microcanonical ensemble.
export function exchange({n,share},{random}) {
  const total = 2*n, initial = Math.round(total*share/100);
  const splits = Array.from({length:total+1},(_,a)=>einstein(n,total,a));
  const counts = splits.map(()=>0);
  const sites = [prepare(n,initial,random), prepare(n,total-initial,random)];
  let a = initial, steps = 0, last = null;
  function attempt() {
    const donor = +(random()<.5), i = Math.floor(random()*n), j = Math.floor(random()*n);
    if (sites[donor][i]) {
      sites[donor][i]--;
      sites[1-donor][j]++;
      a += donor ? 1 : -1;
      last = { donor, indices:donor ? [j,i]:[i,j], step:steps+1 };
    }
    counts[a]++;
    steps++;
  }
  return {
    t:0,
    advance(by) {
      this.t += by;
      while (steps<Math.floor(this.t+1e-8)) attempt();
    },
    frame() {
      return {t:this.t,n,total,initial,a,b:total-a,splits,counts:[...counts],
        steps, sites:sites.map(row=>[...row]), last};
    },
  };
}
