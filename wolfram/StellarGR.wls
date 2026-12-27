(* Optional R7 checks. Run with wolframscript -file or mathics -q -f.
   A static spherical perfect fluid has G=c=1. The uniform-density
   solution is a benchmark. The cold gas is a separate matter model.
   Neither calculation tests stability. *)
$IterationLimit = 1000000;
fail[reason_] := (Print["R7 failure  ", reason]; Quit[1]);
assertions = 0;
check[name_, ok_] := If[TrueQ[ok], assertions++, fail[name]];

(* For constant energy density e, regularity and dm/dr = 4 Pi r^2 e
   give m = 4 Pi r^3 e/3. In x = r Sqrt[8 Pi e/3] and p = P/e, the
   TOV equation below is regular at x=0, and 2m/r = x^2. *)
slope[x_, p_] := -x (1+p) (1+3 p)/(2 (1-x^2));
surface[central_, h_] := Module[
    {p=N[central], x=0., k1, k2, k3, k4, next, a, b, c, t},
  (* Advance in scaled radius until the first sign change. The exact
     compactness is never used to choose the integration interval. *)
  While[x+h < 1.,
    k1 = h slope[x,p];
    k2 = h slope[x+h/2,p+k1/2];
    k3 = h slope[x+h/2,p+k2/2];
    k4 = h slope[x+h,p+k3];
    next = p+(k1+2 k2+2 k3+k4)/6;
    If[!TrueQ[next < p], fail["non-decreasing pressure"]];
    If[next <= 0., Break[]];
    x += h;
    p = next
  ];
  If[!TrueQ[x+h < 1. && p > 0. >= next], fail["surface not bracketed"]];
  (* Hermite interpolation on the last step, using the pressure
     derivatives at both endpoints. Start Newton at the secant root. *)
  a = k1;
  b = 3 (next-p)-2 a-h slope[x+h,next];
  c = 2 (p-next)+a+h slope[x+h,next];
  t = p/(p-next);
  Do[t -= (p+t (a+t (b+t c)))/(a+t (2 b+3 t c)), {4}];
  If[!TrueQ[0 <= t <= 1 && Abs[p+t (a+t (b+t c))] < 10^-13],
    fail["surface location"]];
  (x+t h)^2
];

(* Invert the Schwarzschild central pressure formula only for the
   comparison. For p_c=1/3 this gives C=5/9. *)
Do[
  exact = 1-((1+central)/(1+3 central))^2;
  coarse = Abs[surface[central,1./24]-exact];
  fine = Abs[surface[central,1./192]-exact];
  check[{"compactness",central,fine}, fine < 10^-9];
  check[{"refinement",central,coarse,fine}, 256 fine < coarse],
  {central,{1/10,1/3,3/4}}];

(* Independent momentum-space quadrature for a massive free Fermi gas
   at T=0. Set x=p_F/(mc) and divide energy density (including rest
   energy) and pressure by the common factor 4 Pi g m^4 c^5/h^3.
   Substitute u=Sinh[t] in the integrals of u^2 Sqrt[1+u^2] and
   u^4/(3 Sqrt[1+u^2]) to resolve both ends of the momentum range. *)
Do[
  energy = N[(x Sqrt[1+x^2] (1+2 x^2)-ArcSinh[x])/8,40];
  pressure = N[(x Sqrt[1+x^2] (2 x^2-3)+3 ArcSinh[x])/24,40];
  directE = NIntegrate[Sinh[t]^2 Cosh[t]^2,{t,0,ArcSinh[x]}];
  directP = NIntegrate[Sinh[t]^4/3,{t,0,ArcSinh[x]}];
  check[{"Fermi energy",x}, Abs[directE/energy-1] < 10^-8];
  check[{"Fermi pressure",x}, Abs[directP/pressure-1] < 10^-8],
  {x,{1/5,1,20}}];

If[assertions =!= 12, fail["incomplete checks"]];
Print["QGR-STELLAR-PASS ", assertions];
Quit[0];
