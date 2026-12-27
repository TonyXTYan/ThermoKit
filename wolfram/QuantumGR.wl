(* Quantum and relativistic thermodynamics. See docs/quantum-gr-models.md
   for the ordering, units, assumptions and valid domain of each family.
   This package is independent of the gallery and its model numbering. *)

BeginPackage["ThermoKit`QuantumGR`"]
QGRResult::usage = "QGRResult[id, inputs] evaluates a list of observables for a quantum (1-7) or relativistic (8-14) model. Invalid inputs give $Failed. Use integers or rational numbers to retain all input digits.";
Begin["`Private`"]

(* Exact constants in SI. Spectra use ordinary frequency. *)
planckH = 662607015/10^42;
boltzmann = 1380649/10^29;
light = 299792458;

(* Carry guard digits through temperature tails and nearly degenerate states.
   Preserve machine inputs as dyadic rationals before forming differences. *)
exact[x_Real] := Module[{d},
  If[TrueQ[Sign[x] == 0], Return[0]];
  d = RealDigits[Abs[x], 2];
  Sign[x] Total[d[[1]] 2^(d[[2]]-Range[Length[d[[1]]]])]
]
exact[x_] := x;
realInput[x_] := IntegerQ[x] || Head[x] === Rational || Head[x] === Real ||
  (NumericQ[x] && Head[N[x,40]] === Real);
validState[p_, x_, y_] := 0 <= p <= 1 && x^2 + y^2 <= p (1-p);
(* Reciprocal at the cold end, 2 ArcTanh[(1-x)/(1+x)] = -Log[x]
   near one. Avoid subtracting an exponential from unity in both tails. *)
surprisal[x_] := If[TrueQ[x <= 1/2], Log[1/x], 2 ArcTanh[(1-x)/(1+x)]];
information[x_] := If[TrueQ[x == 0], 0, x surprisal[x]];
binary[p_] := information[p]+information[1-p];
logOnePlus[x_] := 2 ArcTanh[x/(2+x)];
fermi[x_] := 1/(1+Exp[x]);
bose[x_] := Exp[-x/2]/(2 Sinh[x/2]);
density[p_, x_, y_] := {{p, x+I y},{x-I y, 1-p}};
entropy[rho_] := With[{d=Det[rho]}, binary[2 d/(1+Sqrt[1-4 d])]];

(* Q1. Exponentiate the complex Hermitian matrix in the traceless
   energy convention. For entropy use the eigenvalue gap.
   This avoids cancellation of log Z against the mean at low temperature. *)
gibbs[a_, b_, x_, y_] := Module[{h, w, z, rho, mean, gap, tail, origin},
  h = {{a,x+I y},{x-I y,b}};
  origin = (a+b)/2;
  w = N[MatrixExp[origin IdentityMatrix[2]-h], 65];
  z = Re[Tr[w]];
  rho = w/z;
  mean = Re[Tr[rho.h]];
  gap = Sqrt[(a-b)^2+4 (x^2+y^2)];
  tail = Exp[-gap];
  {Re[rho[[1,1]]], Re[rho[[1,2]]], Im[rho[[1,2]]], Re[rho[[2,2]]],
    Log[z]-origin, Re[Tr[rho.rho]], logOnePlus[tail]+gap tail/(1+tail), mean}
]

(* Q2. The trace against the + projector determines the two
   probabilities after pinching in the measurement basis. *)
dephasing[p_, x_, y_, u_, v_, w_, q_] := Module[{r, proj, b, s, d},
  If[!TrueQ[validState[p,x,y] && u^2+v^2+w^2>0 && 0<q<1], Return[$Failed]];
  r = density[p,x,y];
  proj = (IdentityMatrix[2]+{{w,u-I v},{u+I v,-w}}/Sqrt[u^2+v^2+w^2])/2;
  b = Re[Tr[proj.r]];
  s = entropy[r];
  d = binary[b];
  {s, Tr[r.r], b, d, d-s, -s+b surprisal[q]+(1-b) surprisal[1-q]}
]

(* Q3. Rows index subsystem A, columns subsystem B. Trace each index
   separately so the upper off-diagonal has the correct complex phase. *)
traces[parts__] := Module[{amp, a, b, z},
  amp = Partition[(#[[1]]+I #[[2]]&) /@ Partition[{parts},2],2];
  a = amp.ConjugateTranspose[amp];
  z = Tr[a];
  If[!TrueQ[z>0], Return[$Failed]];
  a = a/z;
  b = (Transpose[amp].Conjugate[amp])/z;
  {a[[1,1]],Re[a[[1,2]]],Im[a[[1,2]]],b[[1,1]],Re[b[[1,2]]],
    Im[b[[1,2]]],Tr[a.a],entropy[a]}
]

(* Q4. Generalised amplitude damping. The second basis state is excited. *)
channel[p_, x_, y_, q_, survival_] := Module[{ops, r, out, e},
  If[!TrueQ[validState[p,x,y] && 0<=q<=1 && 0<=survival<=1], Return[$Failed]];
  ops = {Sqrt[1-q] {{1,0},{0,Sqrt[survival]}},
    Sqrt[1-q] {{0,Sqrt[1-survival]},{0,0}},
    Sqrt[q] {{Sqrt[survival],0},{0,1}}, Sqrt[q] {{0,0},{Sqrt[1-survival],0}}};
  r = density[1-p,x,y];
  out = Total[(#.r.ConjugateTranspose[#]&) /@ ops];
  e = out[[2,2]];
  {e,Re[out[[1,2]]],Im[out[[1,2]]],Tr[out.out],entropy[out],e-p}
]

(* Q5. Two energy measurements. Work is positive on the system.
   Combine Boltzmann and work exponents before evaluating rare paths. *)
work[di_, df_, flip_] := Module[{zi, ei, ef, transition, prob, w, avg, free, jar},
  If[!TrueQ[di>=0 && df>=0 && 0<=flip<=1], Return[$Failed]];
  zi = 1+Exp[-di];
  ei = {0,0,di,di};
  ef = {0,df,0,df};
  transition = {1-flip,flip,flip,1-flip};
  prob = transition Exp[-ei]/zi;
  w = ef-ei;
  avg = prob.w;
  free = logOnePlus[Exp[-di]]-logOnePlus[Exp[-df]];
  jar = Total[transition Exp[-ei-w]]/zi;
  Join[prob,{avg,free,jar,avg-free}]
]

(* Q6. Solve the simultaneous population balances at the periodic point.
   Heat enters the working substance and positive work leaves it. *)
otto[dh_, dc_, th_, tc_, rh_, rc_] := Module[{p, qh, qc},
  If[!TrueQ[dh>=dc>0 && th>=tc>0 && 0<=rh<=1 && 0<=rc<=1 && rh+rc>0],
    Return[$Failed]];
  p = LinearSolve[{{1,rc-1},{rh-1,1}}, {rc fermi[dc/tc],rh fermi[dh/th]}];
  qh = dh (p[[2]]-p[[1]]);
  qc = dc (p[[1]]-p[[2]]);
  Join[p,{qh,qc,qh+qc,-qh/th-qc/tc}]
]

(* Q7. Entropy in nats. This is a bound on heat to the bath for unitary
   driving of an initially uncorrelated memory and Gibbs bath. *)
erasure[p_, e_, theta_] := Module[{s,t},
  If[!TrueQ[0<=p<=1 && 0<=e<=1/2 && theta>0], Return[$Failed]];
  s = binary[p];
  t = binary[e];
  {s,t,s-t,theta (s-t)}
]

(* R1. Rest-frame volume element d^3p and z = mc^2/(k_B T).
   The partition integral is K2(z)/z before shifting away the rest energy.
   Its log derivatives give the first two energy cumulants. Use
   <1/gamma> = K1/K2 to compute pressure from the momentum flux.
   For speed the change of variable s = gamma-1 leaves s(s+2) Exp[-z s]. *)
juttner[z_] := Module[{norm, ratio, mean, heat, pressure, speed},
  If[!TrueQ[1/1000<=z<=10000], Return[$Failed]];
  norm = N[Exp[z] BesselK[2,z]/z, 65];
  ratio = N[BesselK[1,z]/BesselK[2,z], 65];
  mean = ratio+3/z;
  heat = 3+z^2 (1-ratio^2)-3 z ratio;
  pressure = z (mean-ratio)/3;
  speed = 2 (z+1)/(z^3 norm);
  {norm,z (mean-1),heat,pressure,speed}
]

(* R2. Two static probes outside 2M. An independent cycle ledger
   compares redshifted heat with the local Clausius sum. *)
clock[m_, r_] := Sqrt[1-2 m/r];
probes[m_, ra_, rb_, t_, da_, db_, qa_, qb_] := Module[{a,b,ta,tb},
  If[!TrueQ[m>=0 && ra>2 m && rb>2 m && t>0 && da>=0 && db>=0], Return[$Failed]];
  a = clock[m,ra];
  b = clock[m,rb];
  ta = t/a;
  tb = t/b;
  {ta,tb,fermi[da/ta],fermi[db/tb],a qa+b qb,qa/ta+qb/tb,-da/ta,-db/tb}
]

(* R3. Energy and chemical potential include rest mass and use kelvin.
   The local Fermi argument uses the same clock for both denominators. *)
klein[m_, r_, t_, mu_, energy_] := Module[{a,x},
  If[!TrueQ[m>=0 && r>2 m && t>0 && energy>=0], Return[$Failed]];
  a = clock[m,r];
  x = (energy-mu/a)/(t/a);
  {t/a,mu/a,x,fermi[x],-Max[0,x]-logOnePlus[Exp[-Abs[x]]]}
]

(* R4. Independently evaluate the wavelength form, then convert the
   density per metre to a density per micrometre. *)
planck[t_, nu_] := (2 planckH nu^3/light^2) bose[planckH nu/(boltzmann t)];
transfer[g_, t_, nu_] := Module[{l, wl},
  If[!TrueQ[g>0 && t>0 && nu>0], Return[$Failed]];
  l = light/(g nu);
  wl = 2 planckH light^2/l^5 bose[planckH light/(l boltzmann g t)];
  {g nu,g t,planck[t,nu],planck[g t,g nu],wl/10^6,g^4}
]

(* R5. Integrate the two-polarisation mode law with Gamma(s) Zeta(s)
   for s = 3,4. The Euler relation gives entropy at zero photon potential. *)
cosmic[a_, t_, nu_] := Module[{tf,freq,scale,n,u},
  If[!TrueQ[a>0 && t>0 && nu>0], Return[$Failed]];
  tf = t/a;
  freq = nu/a;
  scale = 8 Pi (boltzmann tf/(planckH light))^3;
  n = scale Gamma[3] Zeta[3];
  u = scale boltzmann tf Gamma[4] Zeta[4];
  {tf,freq,bose[planckH freq/(boltzmann tf)],a^-3,a^-4,n,u,4 u/(3 tf)}
]

(* R6. The heat capacity refers to the family of virialised equilibria,
   even if the supplied point has a non-zero residual. *)
virial[n_, theta_, b_, r_] := Module[{kin, pot},
  If[!TrueQ[n>0 && theta>0 && b>0 && r>0], Return[$Failed]];
  kin = 3 n theta/2;
  pot = -b/r;
  {kin,pot,kin+pot,2 kin+pot,-pot/(3 n),pot/2,-3 n/2,b/(2 kin)}
]

(* R7. Rationalise both root differences in the incompressible solution.
   Evaluate the pressure derivative from hydrostatic balance. *)
interior[c_, x_] := Module[{surface,radial,p,denominator},
  If[!TrueQ[0<c<8/9 && 0<=x<=1], Return[$Failed]];
  surface = Sqrt[1-c];
  radial = Sqrt[1-c x^2];
  denominator = (8-c (9-x^2))/(3 surface+radial);
  p = c (1-x^2)/((radial+surface) denominator);
  {x^3,denominator/2,p,-c x (1+p) (1+3 p)/(2 radial^2),
    c (3 surface+1)/((1+surface) (8-9 c)),radial}
]

functions = {gibbs,dephasing,traces,channel,work,otto,erasure,
  juttner,probes,klein,transfer,cosmic,virial,interior};
arity = {4,7,8,5,3,6,3,1,8,5,3,3,4,2};
QGRResult[id_Integer, inputs_List] := Module[{v},
  If[!TrueQ[1<=id<=Length[functions]] || Length[inputs]=!=arity[[id]] ||
     !VectorQ[inputs,realInput], Return[$Failed]];
  v = functions[[id]] @@ (exact /@ inputs);
  If[v===$Failed, $Failed, N[v,40]]
]
QGRResult[_,_] := $Failed;

End[]
EndPackage[]
