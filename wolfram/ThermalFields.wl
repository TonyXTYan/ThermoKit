(* Headless models E1-H5. See docs/thermal-fields-models.md for input and
   output order and physical assumptions. c = hbar = k_B = 1, G = 1 for
   H3-H5. Frequencies are angular, entropy in nats, heat into the system. *)
BeginPackage["ThermoKit`ThermalFields`"]
ThermalFieldResult::usage = "ThermalFieldResult[id, inputs] returns numerical observables for a thermal field model (15-31), or $Failed outside its domain. Supply the occupied slots only. Use integers or rationals for exact inputs.";
Begin["`Private`"]

(* Keep a floating-point input's binary value, especially before subtracting
   nearby energies or radii. Reading the fractional bits separately also
   preserves a half-integer mode index just below 2^52 in Mathics. *)
exact[x_Real] := Module[{frac=Abs[FractionalPart[x]],digits,exponent},
  If[Sign[frac] == 0, Return[IntegerPart[x]]];
  {digits,exponent} = RealDigits[frac,2];
  IntegerPart[x]+Sign[x] FromDigits[digits,2] 2^(exponent-Length[digits])
];
exact[x_] := x;
realInput[x_] := IntegerQ[x] || Head[x] === Rational || Head[x] === Real ||
  (NumericQ[x] && Head[N[x,40]] === Real);
(* Evaluate a completed radicand before extracting the root. This also
   avoids symbolic factorisation of very large exact ratios. *)
workingDigits = 100;
root[x_] := Sqrt[N[x,workingDigits]];

fermi[x_] := 1/(1+Exp[x]);
bose[x_] := Exp[-x/2]/(2 Sinh[x/2]);
(* Express 1-exp(-x) and log(a/b) without losing their small deviations
   from zero. Use the ordinary logarithm far from equal fluxes. *)
relaxed[x_] := 2 Exp[-x/2] Sinh[x/2];
logRatio[a_,b_] := Which[2 a<b,-Log[b/a],a>2 b,Log[a/b],
  True,2 ArcTanh[(a-b)/(a+b)]];
offset[x_,p_] := If[x < 1, (1-2 p-Tanh[x/2])/2, fermi[x]-p];
population[p_,q_,u_] := p Exp[-u]+q relaxed[u];

(* E1. The two spectral lines have equal weights halfway up the KMS
   strip. Measure imaginary time from that line and normalise by Z. *)
kms[beta_,gap_,t_,tau_] := Module[{half, phase, sample},
  If[!TrueQ[beta>0 && gap>=0 && 0<=tau<=beta], Return[$Failed]];
  half = beta gap/2;
  phase = gap t;
  sample[h_] := {Cos[phase] Cosh[h], Sin[phase] Sinh[h]}/Cosh[half];
  Join[sample[half],sample[half-gap tau],sample[-half]]
];

(* E2. The affinity is the difference between the log odds of the
   unexcited state and their Gibbs value. The supplied rate is u+d. *)
balance[beta_,gap_,rate_,p_] := Module[{x,up,down,current,affinity},
  If[!TrueQ[beta>0 && gap>=0 && rate>0 && 0<p<1], Return[$Failed]];
  x = beta gap;
  up = rate fermi[x];
  down = rate fermi[-x];
  current = rate offset[x,p];
  affinity = logRatio[1-p,p]-x;
  {fermi[x],up,down,up (1-p),down p,current,affinity,current affinity}
];

(* E3. In the (ground, excited) basis the ge coherence rotates with
   positive phase. The two jumps attenuate it at half the population
   rate. Allow the same binary64 norm tolerance as the other backends. *)
master[beta_,gap_,rate_,t_,p_,x_,y_] := Module[{u,phase,coh,q,pop,delta,norm},
  If[!TrueQ[beta>0 && gap>=0 && rate>0 && t>=0 && 0<=p<=1 &&
      x^2+y^2 <= p (1-p) (1+2^-50)^2], Return[$Failed]];
  u = rate t;
  phase = gap t;
  coh = Exp[-u/2] {{Cos[phase],-Sin[phase]},{Sin[phase],Cos[phase]}}.{x,y};
  q = fermi[beta gap];
  pop = population[p,q,u];
  delta = offset[beta gap,p];
  norm = (x^2+y^2) Exp[-u];
  {pop,coh[[1]],coh[[2]],gap delta relaxed[u],(1-pop)^2+pop^2+2 norm,
    root[delta^2 Exp[-2 u]+norm],rate delta Exp[-u]}
];

(* E4. Split the commutator spectral function into positive and negative
   frequency spectra with a common even prefactor and opposite exponents. *)
response[beta_,w0_,eta_,w_] := Module[{r,den,x,even,forward,reverse},
  If[!TrueQ[beta>0 && w0>0 && eta>0], Return[$Failed]];
  r = w0^2-w^2;
  den = r^2+(eta w)^2;
  x = beta w/2;
  even = If[w==0,2 eta/beta,eta w/Sinh[x]]/den;
  forward = even Exp[x];
  reverse = even Exp[-x];
  {r/den,eta w/den,forward,reverse,even Cosh[x],-2 x}
];

(* K1. Boost the two non-negative null components E +/- px separately.
   Their product is the transverse mass squared, including on a null ray.
   For small boosts the direct momentum formula preserves tiny drifts.
   Transform the fluid rapidity as well for the second scalar product. *)
boost[p_,b_] := p {Exp[-b],Exp[b]};
distribution[m_,px_,pt_,y_,b_,beta_,mu_] := Module[
  {mt2,en,large,ray,prime,fluid,momentum,energy,rest,restPrime,excess,logWeight},
  If[!TrueQ[m>=0 && pt>=0 && m+Abs[px]+pt>0 && beta>0 && mu<=m],
    Return[$Failed]];
  mt2 = m^2+pt^2;
  en = root[mt2+px^2];
  large = en+Abs[px];
  ray = If[px>=0,{large,mt2/large},{mt2/large,large}];
  prime = boost[ray,b];
  fluid = boost[ray,y];
  momentum[h_,pair_] := If[Abs[h]<1,px Cosh[h]-en Sinh[h],(pair[[1]]-pair[[2]])/2];
  energy = Total[prime]/2;
  rest = Total[fluid]/2;
  restPrime = Total[boost[prime,y-b]]/2;
  excess = mt2-mu^2;
  logWeight = -beta If[mu>0,
    (excess+momentum[y,fluid]^2)/(rest+mu),rest-mu];
  {en,energy,momentum[b,prime],rest,restPrime,energy/en,logWeight,Exp[logWeight]}
];

(* K2. Boost the rest tensor in the t,x plane. Contract its mixed
   components in the rest frame to avoid large cancelling terms. *)
stress[n_,en_,p_,y_] := Module[{lorentz,tensor,mixed},
  If[!TrueQ[n>=0 && en>0 && 0<=p<=en], Return[$Failed]];
  lorentz = {{Cosh[y],Sinh[y]},{Sinh[y],Cosh[y]}};
  tensor = lorentz.DiagonalMatrix[{en,p}].Transpose[lorentz];
  mixed = {en,-p,-p,-p};
  Join[n First[lorentz],First[tensor],{tensor[[2,2]],p,Total[mixed],mixed.mixed}]
];

(* K3. The quadratic terms in the transferred density cancel between
   the two directions. Thus the product imbalance decays at rate w N.
   Interpolate between positive densities even for depleted beams. *)
collision[a_,b_,c_,d_,w_,t_,m_,p_] := Module[{f,n,diff,u,eq,flux},
  If[!TrueQ[Min[a,b,c,d,w,p]>0 && t>=0 && m>=0], Return[$Failed]];
  f = {a,b,c,d};
  n = Total[f];
  diff = a b-c d;
  u = w n t;
  eq = f+{-1,-1,1,1} diff/n;
  flux = w diff;
  Join[f Exp[-u]+eq relaxed[u],
    {flux,flux logRatio[a b,c d],n root[m^2+p^2],diff relaxed[u]/n}]
];

(* K4. One spin state. Compute entropy as x f + log Z for a mode.
   For a filled Fermi sea count holes instead, using particle-hole
   symmetry. For soft bosons retain the gap by rationalising E-mu. *)
gas[m_,p_,t_,mu_,s_] := Module[{en,x,f,final,h,entropy,dn},
  If[!TrueQ[m>=0 && p>=0 && m+p>0 && t>0 &&
      (s == -1 || (s == 1 && mu<=m && (mu<m || p>0)))], Return[$Failed]];
  en = root[m^2+p^2];
  x = If[mu>0,(m^2+p^2-mu^2)/(en+mu),en-mu]/t;
  If[s==1,
    f = bose[x];
    final = 1+f;
    entropy = x f+If[x<1,x/2+Log[1/(2 Sinh[x/2])],2 ArcTanh[1/(2 Exp[x]-1)]],
    f = fermi[x];
    final = fermi[-x];
    h = Abs[x];
    entropy = h fermi[h]+2 ArcTanh[1/(2 Exp[h]+1)]];
  dn = p^2 f/(2 Pi^2);
  {en,f,final,f final,entropy,dn,en dn,p^2 dn/(3 en)}
];

(* F1. The periodic and antiperiodic kernels use one-sided values at
   both ends of the interval. xi is measured from the chemical potential. *)
propagators[beta_,w_,xi_,tau_] := Module[{h,den,g},
  If[!TrueQ[beta>0 && w>0 && 0<=tau<=beta], Return[$Failed]];
  h = beta/2-tau;
  den = 2 Sinh[beta w/2];
  g = -Exp[h xi]/(2 Cosh[beta xi/2]);
  {Cosh[w h]/(w den),-Sinh[w h]/den,g,-xi g,bose[beta w],fermi[beta xi]}
];

(* F2. Fourier convention exp(+i frequency tau). Invert the two free
   equations of motion on their respective frequency lattices. *)
matsubara[beta_,w_,xi_,n_] := Module[{nu,lambda},
  If[!TrueQ[beta>0 && w>0 && IntegerQ[n] && Abs[n]<2^52], Return[$Failed]];
  nu = 2 n Pi/beta;
  lambda = (2 n+1) Pi/beta;
  Join[{nu,lambda,1/(nu^2+w^2)},-{xi,lambda}/(xi^2+lambda^2)]
];

(* F3. The two transverse polarisations give 2 times the spherical
   phase-space measure. Its Planck moments are Gamma(k) Zeta(k). *)
photons[t_,w_] := Module[{density,n,u,dn},
  If[!TrueQ[t>0 && w>=0], Return[$Failed]];
  density = 2 (4 Pi)/(2 Pi)^3;
  n = density t^3 Gamma[3] Zeta[3];
  u = density t^4 Gamma[4] Zeta[4];
  dn = If[w==0,0,density w^2 bose[w/t]];
  {n,u,u/3,4 u/(3 t),4 u/t,dn,w dn,u/4}
];

(* F4. Use the half-angle chord for the interval. At small z = a s,
   (W_a-W_0)/|W_0| is z^2/12 to leading order. For each decade of 1/|z|
   carry two extra digits through the vacuum subtraction. *)
vacuum[a_,s_] := Module[{z,interval,base,value,digits,diff},
  If[!TrueQ[a>=0 && s!=0], Return[$Failed]];
  base = -1/(4 Pi^2 s^2);
  If[a==0,Return[{s,0,s^2,base,base,0}]];
  z = a s;
  interval = (2 Sinh[z/2]/a)^2;
  value = -1/(4 Pi^2 interval);
  digits = workingDigits+2 IntegerLength[Floor[1/Abs[z]]];
  diff = N[value,digits]-N[base,digits];
  {Sinh[z]/a,a interval/2,interval,value,base,diff}
];

(* H1. The spontaneous part fixes down-up. Take the zero-gap limit at
   fixed acceleration separately from the inertial vacuum limit. *)
detector[a_,gap_,coupling_,t_,p_] := Module[{temp,scale,up,down,rate,q,delta,u},
  If[!TrueQ[a>=0 && gap>=0 && a+gap>0 && coupling>0 && t>=0 && 0<=p<=1],
    Return[$Failed]];
  temp = a/(2 Pi);
  scale = coupling^2/(2 Pi);
  up = scale Which[a==0,0,gap==0,temp,True,gap bose[gap/temp]];
  down = up+scale gap;
  rate = up+down;
  q = If[a==0,0,fermi[gap/temp]];
  delta = If[a==0,-p,offset[gap/temp,p]];
  u = rate t;
  {up,down,rate,q,population[p,q,u],gap delta relaxed[u],temp}
];

(* H2. The Euclidean boost angle has period 2 Pi. The lapse converts
   the coordinate period to the local inverse temperature. *)
wedge[rho_,k_,t_,gap_] := Module[{lapse,period},
  If[!TrueQ[rho>0 && k>0 && gap>=0], Return[$Failed]];
  lapse = k rho;
  period = 2 Pi/k;
  {lapse,1/rho,1/(lapse period),1/period,rho Sinh[k t],rho Cosh[k t],
    lapse t,fermi[gap lapse period]}
];

(* H3-H5. Schwarzschild mass, radius and time in Planck units. The same
   lapse redshifts both local energy and local temperature. *)
hawking[m_] := 1/(8 Pi m);
entropyBH[m_] := Pi (2 m)^2;
exterior[m_,r_,energy_] := Module[{gravity,temp,lapse,acc},
  If[!TrueQ[m>0 && r>2 m && energy>0], Return[$Failed]];
  gravity = 1/(4 m);
  temp = hawking[m];
  lapse = root[(r-2 m)/r];
  acc = gravity (2 m/r)^2/lapse;
  {gravity,temp,lapse,temp/lapse,acc,acc/(2 Pi),energy/lapse,bose[energy/temp]}
];
areaLaw[m_,dm_] := Module[{s,temp},
  If[!TrueQ[m>0 && m+dm>0], Return[$Failed]];
  s = entropyBH[m];
  temp = hawking[m];
  {4 s,s,temp,-m/temp,entropyBH[m+dm],4 Pi dm (2 m+dm),dm/temp}
];

(* H5. Only the evolution up to the cut-off is modelled. Invert the
   cubic loss law for the emitted mass before taking the area difference. *)
evaporation[m_,cut_,alpha_,f_] := Module[{lostCube,limit,now,emitted},
  If[!TrueQ[m>cut>0 && alpha>0 && 0<=f<=1], Return[$Failed]];
  lostCube = m^3-cut^3;
  limit = lostCube/(3 alpha);
  now = N[(1-f) m^3+f cut^3,workingDigits]^(1/3);
  emitted = f lostCube/(m^2+m now+now^2);
  {limit,f limit,now,hawking[now],alpha/now^2,emitted,
    -4 Pi emitted (m+now),(1-f) limit}
];

models = {kms,balance,master,response,distribution,stress,collision,gas,
  propagators,matsubara,photons,vacuum,detector,wedge,exterior,areaLaw,evaporation};
arity = {4,4,7,4,7,4,8,5,4,4,2,2,5,4,3,2,4};
ThermalFieldResult[id_Integer, inputs_List] := Module[{i=id-14,values},
  If[!TrueQ[1<=i<=Length[models]] || Length[inputs]=!=arity[[i]] ||
      !VectorQ[inputs,realInput], Return[$Failed]];
  values = models[[i]] @@ (exact /@ inputs);
  If[values===$Failed,$Failed,N[N[values,workingDigits],64]]
];
ThermalFieldResult[_,_] := $Failed;

End[]
EndPackage[]
