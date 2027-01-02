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

(* Two small engines in the open. Volumes are in mm^3, so that kPa mm^3 is
   1/1000 mJ. mr is the charge times the gas constant. It is set so that the mean
   pressure over a turn is that of the room. Equal steps integrate a smooth
   periodic function with an error that falls geometrically. *)
wrist[theta_,radius_,rod_] := radius + rod - radius Cos[theta] -
  Sqrt[rod^2-(radius Sin[theta])^2];
wristRate[theta_,radius_,rod_] := radius Sin[theta] *
  (1 + radius Cos[theta]/Sqrt[rod^2-(radius Sin[theta])^2]);
barrel[radius_,height_,unit_] := Pi radius^2 height unit^3;
pancakeSpaces[phase_][theta_] := With[{plate=barrel[95,1,3/5],bore=barrel[14,1,3/5],
   x=wrist[theta+phase,12,34], dx=wristRate[theta+phase,12,34]},
  {plate (3+x), plate (27-x) + barrel[95,10,3/5]-barrel[90,10,3/5] +
    barrel[8,6,3/5] + bore (4+wrist[theta,12,43]),
   plate dx, bore wristRate[theta,12,43]-plate dx}];
syringeSpaces[phase_][theta_] := With[{bore=barrel[15,1,1/2],
   still=barrel[15,4,1/2]+barrel[3,14,1/2], a=theta+phase/2, b=theta-phase/2},
  {still + bore wrist[a,20,90], still + barrel[3,70,1/2] +
    9/10 barrel[6,26,1/2] + bore wrist[b,20,90],
   bore wristRate[a,20,90], bore wristRate[b,20,90]}];
(* Air turns back where the ratio of the volumes has an extremum. *)
ratioRate[{vh_,vc_,dvh_,dvc_}] := dvh vc - dvc vh;
hotShare[{vh_,vc_,dvh_,dvc_},hot_,cold_] := (vh/hot)/(vh/hot+vc/cold);
(* Halve the interval from lo to hi, where the rate has sign s at lo. *)
halve[spaces_,s_,{lo_,hi_}] := With[{mid=(lo+hi)/2},
  If[Sign[ratioRate[N[spaces[mid]]]] == s, {mid,hi}, {lo,mid}]];
extremum[spaces_,lo_,hi_] := Module[{s=Sign[ratioRate[N[spaces[lo]]]], pair={lo,hi}},
  Do[pair = halve[spaces,s,pair], {26}];
  First[pair]
]
(* Mathics counts evaluation steps across a whole batch, so allow more of them. *)
smallEngine[spaces_,hot_,cold_,angle_,recovery_] := Block[{$IterationLimit=10^7},
  smallTurn[spaces,hot,cold,angle,recovery]]
smallTurn[spaces_,hot_,cold_,angle_,recovery_] := Module[
  {n=96, angles, rows, inverse, mr, work, expansion, signs, places, shares, heat, now},
  angles = Table[N[2 Pi i/n],{i,0,n}];
  rows = Map[N[spaces[#]]&,angles];
  signs = Map[Sign[ratioRate[#]]&,rows];
  places = Select[Range[n], signs[[#]] != signs[[#+1]] &];
  If[Length[places] != 2, Return[$Failed]];
  shares = Table[hotShare[N[spaces[extremum[spaces,angles[[i]],angles[[i+1]]]]],hot,cold],
    {i,places}];
  rows = Most[rows];
  inverse = Map[1/(#[[1]]/hot+#[[2]]/cold)&,rows];
  mr = (101325/1000) n/Total[inverse];
  work = mr (2 Pi/n) Total[inverse (rows[[All,3]]+rows[[All,4]])];
  expansion = mr (2 Pi/n) Total[inverse rows[[All,3]]];
  heat = expansion + (1-recovery/100) 7/2 mr (hot-cold) Abs[shares[[1]]-shares[[2]]];
  now = spaces[angle Degree];
  {mr/(now[[1]]/hot+now[[2]]/cold), work/1000, work/heat}
]

(* Excitation energy excludes the common zero point. *)
solid[n_,q_,a_] := With[{w=Binomial[n+a-1,a] Binomial[n+q-a-1,q-a]},
  {w/Binomial[2 n+q-1,q],Log[w],1/Log[(n+a)/(a+1)]}]
mixing[n_,x_] := {-n Log[x],-n (x Log[x]+(1-x) Log[1-x]),0}
levels[t_,gap_,g_] := Module[{j=Range[0,5],weights,z,mu},
  weights = {1,g,1,1,1,1} Exp[-j gap/t];
  z = Total[weights];
  mu = Total[j weights]/z;
  {z,mu,(gap/t)^2 (Total[j^2 weights]/z-mu^2)}
]
kb = 1380649/10^29;
brownian[t_,r_,eta_,time_] := With[{d=kb t 10^21/(6 Pi eta r)},
  {d,4 d time,Sqrt[4 d time]}]
ising[t_,spin_,adj_,h_] := With[{delta=2 spin (adj+h)},
  {delta,Min[1,Exp[-delta/t]],If[t<2/ArcSinh[1],(1-Sinh[2/t]^(-4))^(1/8),0]}]
occupations[x_] := {1/(Exp[x]-1),Exp[-x],1/(Exp[x]+1)}
spectrum[t_,w_] := With[{c=299792458,h=662607015/10^42,l=w/10^6},
  {2 h c^2/(10^6 l^5 (Exp[h c/(l kb t)]-1)),2 c kb t/(10^6 l^4),
   2 Pi^5 (kb t)^4/(15 h^3 c^2)}]
rawPressure[t_,v_] := 8 t/(3 v-1)-3/v^2
isotherm[t_,a_,b_] := {rawPressure[t,a],rawPressure[t,b],
  8 t/3 Log[(3 b-1)/(3 a-1)] + 3/b-3/a}
(* At fixed neighbours the occupied site gains m bonds and one particle.
   Energies are in ε units. The equivalent Ising coupling is ε/4. *)
lattice[t_,mu_,m_] := With[{w=Exp[(m+mu)/t]},
  {w/(1+w), 2 (mu+2), 1/(2 Log[1+Sqrt[2]])}]

(* Thermal two-level system with a non-disturbing symmetric readout. *)
binaryEntropy[u_] := If[TrueQ[u == 0] || TrueQ[u == 1], 0, -u Log[u]-(1-u) Log[1-u]]
feedback[x_,error_] := With[{p=1/(1+Exp[x])},
  {p,binaryEntropy[error+(1-2 error) p]-binaryEntropy[error],x Max[0,p-error]}]
(* Subtract the staircase to turn strictly increasing indices into a
   sorted list of occupied orbitals, with repetitions allowed. *)
bosons[n_,t_,q_] := Module[{states,counts,energies,w,shell,mean,m},
  states = (#-Range[n]) & /@ Subsets[Range[n+4],{n}];
  counts = Count[#,0] & /@ states;
  energies = Total /@ states;
  w = Exp[-energies/t];
  mean = counts.w/Total[w];
  shell = Pick[counts,energies,q];
  m = Total[shell]/Length[shell];
  {mean,(counts-mean)^2 . w/Total[w],Total[(shell-m)^2]/Length[shell]}]

LabResult[id_Integer, input_List] := Module[{a,b,c,d,e,f,g},
  If[id < 1 || id > 28, Return[$Failed]];
  (* The original five-argument contact model is three-dimensional. *)
  If[id == 15 && Length[input] == 5, Return[LabResult[15,Append[input,3]]]];
  If[id == 15 && Length[input] == 7 && Take[input,-2] == {0,0},
    Return[LabResult[15,Take[input,5]]]];
  With[{n = {7,6,7,3,5,4,5,2,3,3,4,3,4,4,6,3,2,3,4,4,1,2,3,3,2,3,5,5}[[id]]},
    If[Length[input] < n || Length[input] > 7 ||
       !And @@ (TrueQ[# == 0] & /@ Drop[input,n]), Return[$Failed]]];
  {a,b,c,d,e,f,g} = PadRight[input,7];
  If[id == 15 && !MemberQ[{2,3}, f], Return[$Failed]];
  If[id == 24 && (TrueQ[a < 3/20 || a > 6/5 || b < -3 || b > -1] ||
      (NumberQ[c] && !MemberQ[Range[0,4],c])), Return[$Failed]];
  If[id == 25 && TrueQ[a <= 0 || a > 30 || b < 0 || b > 1/2], Return[$Failed]];
  If[id == 26 && (!IntegerQ[a] || !IntegerQ[c] ||
      TrueQ[a < 1 || a > 20 || b <= 0 || c < 0 || c > 4 a]), Return[$Failed]];
  With[{binary = Switch[id, 3, f, 4|5|8, a, 7, d, _, 0],
        choice = Switch[id, 1, e, 10, a, _, 0]},
    If[!MemberQ[{0,1}, binary] || !MemberQ[{0,1,2}, choice], Return[$Failed]]];
  Switch[id,
    1, gas[a,b,c,d,e,f,g], 2, routes[a,b,d,e,f],
    3, reversible[a,b,c,d,f], 4, engine[a,b,c],
    5, fourStroke[a,b,c,d,e], 6, stirling[a,b,c,d],
    7, turbine[a,b,c,d,e], 8, burn[a,b], 9, jet[a,b,c],
    10, rocket[a,b,c], 11, steam[a,b,c,d], 12, chiller[a,b,c],
    13, tube[a,b,c,d], 14, gammaState[a,b,c,d], 15, contact[a,b,c,d,e,f],
    16, solid[a,b,c], 17, mixing[a,b], 18, levels[a,b,c], 19, brownian[a,b,c,d],
    20, ising[a,b,c,d], 21, occupations[a], 22, spectrum[a,b], 23, isotherm[a,b,c],
    24, lattice[a,b,c], 25, feedback[a,b], 26, bosons[a,b,c],
    27, smallEngine[pancakeSpaces[c Degree],a,b,d,e],
    28, smallEngine[syringeSpaces[c Degree],a,b,d,e],
    _, $Failed]
]
End[]
EndPackage[]
