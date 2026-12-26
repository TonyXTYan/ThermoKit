(* ThermoKit calculations for the reference domain in docs/rust.md.
   Exact constants allow symbolic manipulation. Temperatures in K, heat in
   and work out positive. Efficiencies supplied as percentages. *)
BeginPackage["ThermoKit`"]
LabResult::usage = "LabResult[id, inputs] gives the three reference quantities for a valid ThermoKit fixture. See docs/rust.md for input order and units.";
Begin["`Private`"]
gasR = 602214076 * 1380649 / 10^14;
airR = 287/1000;
cp = 7 airR/2;

(* P, U and compressibility. Write the virial series in the packing fraction. *)
gas[n_, t_, v_, dim_, model_, a_, b_] := Module[{z, thermal, attraction, p},
  z = n b/v;
  thermal = Switch[model, 0, 1, 1, 1/(1-z), 2, 1+z+z^2];
  attraction = If[model == 0, 0, a (n/v)^2];
  p = n gasR t thermal/v - attraction;
  {p, dim n gasR t/2 - attraction v, p v/(n gasR t)}
]

(* Rigid monatomic samples in thermal contact. f is the fraction of
   equilibration heat transferred. Each sample has capacity dim n R/2.
   The common factor dim R/2 cancels from the equilibrium temperature. *)
contact[ta_, tb_, na_, nb_, f_, dim_] := Module[{row = {ta,tb,na,nb,f,dim}, eq, a, b},
  (* Near equilibrium the two logarithms cancel to first order. For
     machine inputs form exact ratios before evaluating with guard digits. *)
  If[VectorQ[row, NumberQ] && AnyTrue[row, MachineNumberQ],
    Return[N[contact @@ (Rationalize[#,0] & /@ row), 40]]];
  eq = (na ta + nb tb)/(na + nb);
  a = (1-f) ta + f eq;
  b = (1-f) tb + f eq;
  {a, b, dim gasR (na Log[a/ta] + nb Log[b/tb])/2}
]

routes[n_, t_, dim_, pr_, vr_] := Module[{pv, du},
  pv = n gasR t;
  du = dim pv (pr vr-1)/2;
  {du + pv pr (vr-1), du + pv (vr-1), du}
]

reversible[n_, hot_, cold_, ratio_, reverse_] :=
  (1-2 reverse) n gasR Log[ratio] {hot, -cold, hot-cold}

(* One charge starts with P V = 50 J at 300 K. *)
engine[diesel_, ratio_, heat_] := Module[{cv, t2, t3, cutoff, t4, w},
  cv = 50/(300 (2/5));
  t2 = 300 ratio^(2/5);
  t3 = t2 + heat/(cv If[diesel == 1, 7/5, 1]);
  cutoff = If[diesel == 1, t3/t2, 1];
  t4 = t3 (cutoff/ratio)^(2/5);
  w = heat - cv (t4-300);
  {t3, w, w/heat}
]

(* Integrate the heat input weighted by (V/Vmax)^(gamma-1).
   The angle in this integral is the crank angle in radians. *)
fourStroke[diesel_, ratio_, heat_, advance_, duration_] :=
 Module[{a, width, v, reject, x},
  a = (360 - advance + 8 diesel) Degree;
  width = duration Degree;
  v[u_] := 1/ratio + (1-1/ratio) (1-Cos[u]+7/2-Sqrt[49/4-Sin[u]^2])/2;
  reject = If[heat == 0, 0, heat NIntegrate[
    Evaluate[Pi/2 Sin[Pi x] v[a+x width]^(2/5)], {x,0,1}]];
  {heat-reject, reject, 300 (ratio (1+reject/125)^(5/7)-1)/(ratio-1)}
]

stirling[hot_, cold_, ratio_, recovery_] := Module[{heat,w},
  heat = airR (hot Log[ratio] + 5 (hot-cold) (1-recovery/100)/2);
  w = airR (hot-cold) Log[ratio];
  {heat,w,w/heat}
]

(* Oxygen demand in moles per mole of fuel. Lower heating value uses vapour. *)
burn[hydrogen_, excess_] := Module[{o2, fuel, water, enthalpy, amount},
  {o2, fuel, water, enthalpy} = If[hydrogen == 1,
    {1/2, 2016/1000, 1, 241826/1000},
    {2, 16043/1000, 2, (393510 + 2*241826 - 74870)/1000}];
  amount = 1/(excess o2 (31998/1000 + 376/100 28014/1000));
  amount {fuel, water 18015/1000, 1000 enthalpy}
]

turbine[ratio_, compressor_, efficiency_, hydrogen_, excess_] :=
 Module[{q, k, drive, gross},
  q = Last[burn[hydrogen,excess]];
  k = ratio^(2/7);
  drive = cp 300 (k-1) 100/compressor;
  gross = (cp 300 + drive + q) (1-1/k) efficiency/100;
  {q, gross-drive, (gross-drive)/q}
]

jet[mach_,heat_,recovery_] := Module[{total, temp, exit, speed},
  total = (1+mach^2/5) recovery^(2/7)/100^(2/7);
  temp = (300 (1+mach^2/5)+heat/cp)/total;
  exit = Sqrt[5 (total-1)];
  speed = Sqrt[1400 airR] (exit Sqrt[temp] - mach Sqrt[300]);
  {exit,temp,speed}
]

rocket[variant_,crossfeed_,feed_] := Module[{split,through,pre,total},
  split = crossfeed/100;
  through = feed Switch[variant,0,(1+4 split)/5,1,(4+split)/5,2,1];
  total = feed (393510 + 2*241826 - 74870)/80000;
  pre = total split If[variant == 2, 2, 1];
  {through, pre, total-pre}
]

steam[a_,b_,c_,d_] := With[{q=c-b,w=(c-d)-(b-a)}, {q,w,w/q}]
chiller[a_,b_,c_] := With[{q=a-c,w=b-a}, {q,-w,q/w}]

tube[t_,pressure_,split_,separation_] := Module[{f,dt},
  f = split/100;
  dt = t (1-pressure^(-2/7)) separation/100;
  {t-(1-f) dt, t+f dt, cp f (1-f) dt}
]

gammaState[hot_,cold_,lead_,angle_] := Module[{travel, vh, vc, vp, p},
  travel[theta_,rod_] := rod + 23 (1-Cos[theta Degree]) -
    Sqrt[rod^2-(23 Sin[theta Degree])^2];
  vp = (20/26)^2 (12+travel[angle,144]);
  vh = (7+travel[angle+lead,102]) 3/(5*46);
  vc = (60+vp) 3/(5*46)-vh;
  p = airR/(vh/hot+vc/cold);
  {p, vh+vc, p (vh+vc)/airR}
]

LabResult[id_Integer, input_List] := Module[{a,b,c,d,e,f,g},
  If[id < 1 || id > 15, Return[$Failed]];
  (* The original five-argument contact model is three-dimensional. *)
  If[id == 15 && Length[input] == 5, Return[LabResult[15,Append[input,3]]]];
  If[id == 15 && Length[input] == 7 && Take[input,-2] == {0,0},
    Return[LabResult[15,Take[input,5]]]];
  With[{n = {7,6,7,3,5,4,5,2,3,3,4,3,4,4,6}[[id]]},
    If[Length[input] < n || Length[input] > 7 ||
       !And @@ (TrueQ[# == 0] & /@ Drop[input,n]), Return[$Failed]]];
  {a,b,c,d,e,f,g} = PadRight[input,7];
  If[id == 15 && !MemberQ[{2,3}, f], Return[$Failed]];
  With[{binary = Switch[id, 3, f, 4|5|8, a, 7, d, _, 0],
        choice = Switch[id, 1, e, 10, a, _, 0]},
    If[!MemberQ[{0,1}, binary] || !MemberQ[{0,1,2}, choice], Return[$Failed]]];
  Switch[id,
    1, gas[a,b,c,d,e,f,g], 2, routes[a,b,d,e,f],
    3, reversible[a,b,c,d,f], 4, engine[a,b,c],
    5, fourStroke[a,b,c,d,e], 6, stirling[a,b,c,d],
    7, turbine[a,b,c,d,e], 8, burn[a,b], 9, jet[a,b,c],
    10, rocket[a,b,c], 11, steam[a,b,c,d], 12, chiller[a,b,c],
    13, tube[a,b,c,d], 14, gammaState[a,b,c,d], 15, contact[a,b,c,d,e,f], _, $Failed]
]
End[]
EndPackage[]
