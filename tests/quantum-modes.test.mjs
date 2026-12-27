import { test } from "node:test";
import assert from "node:assert/strict";
import { quantumMode, quantumGas, photonSpectrum } from "../js/quantum-modes.js";
import { radiation } from "../js/radiation.js";

function close(a,b,tol=1e-12) {
  assert.ok(Number.isFinite(a) && Math.abs(a-b)<=tol*Math.abs(b),a+" vs "+b);
}

test("geometric and Bernoulli laws at equal, filled and dilute levels",()=>{
  const bose = x=>quantumMode({statistics:"bose",x});
  const fermi = x=>quantumMode({statistics:"fermi",x});
  const x = Math.LN2;
  // Geometric law of ratio 1/2 and a two-state partition sum 1 + 1/2.
  close(bose(x).mean,1);
  close(bose(x).variance,2);
  close(bose(x).logZ,x);
  close(fermi(x).mean,1/3);
  close(fermi(x).variance,2/9);
  close(fermi(x).logZ,Math.log(1.5));
  close(fermi(0).mean,.5);
  close(fermi(0).variance,.25);
  close(fermi(0).logZ,x);
  close(fermi(-x).mean,2/3);
  close(fermi(-50).variance,Math.exp(-50));
  close(fermi(-1000).logZ,1000);
  close(bose(1e-16).mean,1e16);
  close(bose(1e-16).logZ,Math.log(1e16));
  for (const law of [bose,fermi]) {
    for (const key of ["mean","variance","logZ"]) {
      close(law(100)[key],Math.exp(-100));
      close(law(1000)[key],0);
    }
  }
});

test("a three-orbital gas agrees with sums over many-particle states",()=>{
  const levels = [{energy:1,degeneracy:2},{energy:3}];
  for (const statistics of ["bose","fermi"]) {
    const mu = statistics==="bose" ? 0 : 2, kT = .8;
    const gas = quantumGas({statistics,levels,mu,kT});
    // Each Bose tail decays at least as fast as exp(−1.25 n), so the
    // discarded second moment beyond 48 is below 1e-20 per mode.
    const max = statistics==="bose" ? 48 : 1;
    let z=0, first=0, second=0, energy=0;
    for (let i=0;i<=max;i++) for (let j=0;j<=max;j++) for (let k=0;k<=max;k++) {
      const N = i+j+k, E = i+j+3*k, w = Math.exp((mu*N-E)/kT);
      z += w;
      first += N*w;
      second += N*N*w;
      energy += E*w;
    }
    close(gas.logZ,Math.log(z));
    close(gas.meanNumber,first/z);
    close(gas.meanEnergy,energy/z);
    close(gas.numberVariance,second/z-(first/z)**2);
    close(gas.levels[0].mean*2+gas.levels[1].mean,gas.meanNumber);
    // At fixed temperature, kT times the response to mu gives Var N.
    const count = mu=>quantumGas({statistics,levels,mu,kT}).meanNumber;
    const d = 1e-5;
    close(kT*(count(mu+d)-count(mu-d))/(2*d),gas.numberVariance,1e-8);
  }
});

const h = 6.62607015e-34, c = 299792458, k = 1.380649e-23;

test("Planck density and radiance transform to the wavelength model with the Jacobian",()=>{
  for (const [T,wavelength] of [[5800,.5],[300,10],[500,75],[1700,.3]]) {
    const lambda = wavelength*1e-6, frequency = c/lambda;
    const p = photonSpectrum({T,frequency});
    close(p.meanEnergy,h*frequency*p.mean);
    close(p.density,8*Math.PI*frequency**2/c**3*p.meanEnergy);
    close(p.radiance,p.density*c/(4*Math.PI));
    close(p.radiance*c/lambda**2*1e-6,radiation({T,wavelength}).planck);
  }
});

test("integrated hemispherical flux matches Stefan–Boltzmann",()=>{
  const T = 4200, scale = k*T/h;
  // Midpoint integral over x = hν/(k_B T). Tail at x > 50 is < 1e-16
  // of the integral by integration of x³ exp(−x)/(1−exp(−50)).
  const integral = n=>{
    let sum = 0;
    for (let i=0;i<n;i++)
      sum += photonSpectrum({T,frequency:scale*50*(i+.5)/n}).radiance;
    return sum*Math.PI*scale*50/n;
  };
  const flux = 2*Math.PI**5*k**4*T**4/(15*h**3*c**2);
  close(integral(10000),flux,1e-11);
  close(integral(20000),flux,1e-12);
});

test("Rayleigh–Jeans limit and Wien tail remain stable",()=>{
  const T = 300;
  close(photonSpectrum({T,frequency:.01}).meanEnergy,k*T);
  // With high enough mode density the spectrum is representable even
  // when exp(−750) rounds to zero in double precision.
  const frequency = 1e25;
  const tail = photonSpectrum({T:h*frequency/(750*k),frequency});
  close(tail.mean,0);
  close(tail.radiance,(2*h*frequency**3/c**2*Math.exp(-375))*Math.exp(-375));
  close(photonSpectrum({T,frequency:1e25}).density,0);
});

test("invalid domains and unrepresentable moments fail explicitly",()=>{
  for (const x of [0,-1,Infinity,NaN,Number.MIN_VALUE])
    assert.throws(()=>quantumMode({statistics:"bose",x}),RangeError);
  assert.throws(()=>quantumMode({statistics:"fermi",x:Infinity}),RangeError);
  const args = {statistics:"bose",levels:[{energy:1}],mu:0,kT:1};
  for (const override of [{statistics:"other"},{levels:[]},{mu:1},{mu:NaN},{kT:0},{kT:Infinity},
    {levels:[{energy:1,degeneracy:1.5}]},{levels:[{energy:Infinity}]},{levels:[null]}])
    assert.throws(()=>quantumGas({...args,...override}),RangeError);
  for (const arg of [{T:-1,frequency:1},{T:1,frequency:0},{T:Infinity,frequency:1}])
    assert.throws(()=>photonSpectrum(arg),RangeError);
});
