import assert from "node:assert/strict";
import { test } from "node:test";
import { gain, tails, backwards, throws, heatOf, passes, boltzmann } from "../js/chances.js";
import { randomFrom } from "../labs/kit/run.js";

const near = (a, b, tolerance, words="") => assert.ok(Math.abs(a-b)<=tolerance,`${a} vs ${b} ${words}`);

test("a packet multiplies the arrangements by e to the energy over kT", () => {
  near(gain(10,300),11.18,.01); near(gain(10,600),3.344,.001); near(gain(10,-600),1/gain(10,600),1e-12); assert.equal(gain(10,Infinity),1);
  // An ideal gas of N atoms has W ∝ U^(3N/2), and N oscillators with q quanta have (q + N − 1)!/(q!(N − 1)!).
  for (const T of [200,700]) {
    const N = 1e9, U = 1.5*N*boltzmann*T;
    near(Math.exp(1.5*N*Math.log1p(10/U)),gain(10,T),1e-6*gain(10,T));
    const e = 5, n = 1e8, q = Math.round(n/Math.expm1(e/(boltzmann*T)));
    near((q+n)/(q+1)*(q+n+1)/(q+2),gain(2*e,T),1e-5*gain(2*e,T));
  }
});

test("a head-on collision is drawn as Maxwell and momentum say", () => {
  const random = randomFrom(5), normal = () => Math.sqrt(-2*Math.log1p(-random()))*Math.cos(2*Math.PI*random());
  for (const [Ta,Tb,m,M] of [[600,300,4,40],[300,900,28,4],[500,500,4,64]]) {
    // Two velocities, weighted by how fast they meet, and the exact collision.
    let all = 0, back = 0, mean = 0, square = 0;
    const many = 600000;
    for (let i=0;i<many;i++) {
      const u = Math.sqrt(boltzmann*Ta/m)*normal(), v = Math.sqrt(boltzmann*Tb/M)*normal(), w = Math.abs(u-v), after = ((m-M)*u+2*M*v)/(m+M), Q = m*(u*u-after*after)/2;
      all += w; mean += w*Q; square += w*Q*Q; if (Q<0) back += w;
    }
    const { on, back:off } = tails(Ta,Tb,m,M);
    near(back/all,backwards(1,Ta,Tb,m,M),.004); near(mean/all,on-off,.03); near(square/all,2*(on**3+off**3)/(on+off),.25);
    near(on-off,passes(m,M)*boltzmann*(Ta-Tb),1e-12);
    // The exchange fluctuation theorem: Q and −Q differ by e to the Q (1/kTb − 1/kTa).
    near(1/off-1/on,1/(boltzmann*Tb)-1/(boltzmann*Ta),1e-12);
  }
});

test("heat that runs backwards dies out as hits are counted together", () => {
  const random = randomFrom(9);
  for (const n of [1,10,100]) {
    let seen = 0;
    const many = 200000/n;
    for (let i=0;i<many;i++) if (heatOf(throws(n,random),600,300,4,40)<0) seen++;
    const chance = backwards(n,600,300,4,40);
    near(seen/many,chance,4*Math.sqrt(chance*(1-chance)/many));
  }
  // Among 2n − 1 coins, by hand for two.
  const x = backwards(1,600,300,4,40);
  near(backwards(2,600,300,4,40),3*x*x*(1-x)+x**3,1e-12);
  near(backwards(1,600,300,4,4),1/3,1e-12); // equal masses: Tb/(Ta + Tb)
  for (const n of [1,10,1000]) { near(backwards(n,400,400,4,40),.5,1e-9); near(backwards(n,300,600,4,40)+backwards(n,600,300,40,4),1,1e-12); }
  assert.ok(backwards(1000,600,300,4,40)<1e-15);
});
