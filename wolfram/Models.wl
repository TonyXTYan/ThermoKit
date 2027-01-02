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

(* The same gases after a time, joined by a link of g watts per kelvin. *)
contactInTime[ta_, tb_, na_, nb_, g_, time_, dim_] := Module[{ca,cb},
  If[!MemberQ[{2,3}, dim], Return[$Failed]];
  {ca,cb} = dim gasR {na,nb}/2;
  contact[ta,tb,na,nb,1-Exp[-time g (ca+cb)/(ca cb)],dim]]

(* Molar energy, heat capacity and entropy above that at 300 K, at a fixed volume: 0 for a
   monatomic gas, 1 for nitrogen with one vibration of 3352 K and 2 for copper, which is
   Debye's solid of 343 K. The sums are Debye's integral term by term. *)
debyeIntegral[d_, x_] := Module[{last = Ceiling[90/x]},
  d! Zeta[d+1] + x^d Log[1-Exp[-x]] -
    Sum[Exp[-k x] Sum[d!/(d-j)! x^(d-j)/k^(j+1), {j,1,d}], {k,1,last}]]
body[kind_, t_, d_] := Module[{x, c, y, debye, s},
  If[!MemberQ[{0,1,2}, kind] || !MemberQ[{2,3}, d] || TrueQ[t < 50 || t > 1200], Return[$Failed]];
  If[kind == 0, Return[d gasR {t, 1, Log[t/300]}/2]];
  If[kind == 1,
    c = d-1/2; x = 3352/t; s[y_] := y/(Exp[y]-1) - Log[1-Exp[-y]];
    Return[gasR {c t + 3352/(Exp[x]-1), c + x^2 Exp[x]/(Exp[x]-1)^2, c Log[t/300] + s[x]-s[3352/300]}]];
  debye[y_] := d debyeIntegral[d,y]/y^d;
  s[y_] := (d+1) debye[y] - d Log[1-Exp[-y]];
  x = N[Rationalize[343/t,0],60];
  N[gasR {d t debye[x], d ((d+1) debye[x] - d x/(Exp[x]-1)), s[x]-s[N[343/300,60]]},40]]

(* A mole of magnets with two states that are gap kelvins apart. t can be negative. *)
magnets[gap_, t_] := Module[{x = N[Rationalize[gap/t,0],50]},
  If[TrueQ[gap <= 0], Return[$Failed]];
  gasR {gap/(Exp[x]+1), x^2 Exp[x]/(1+Exp[x])^2, Log[1+Exp[-x]] + x/(Exp[x]+1)}]

(* Head-on hits at two temperatures: the mean heat in zJ, the chance that n of them together
   carry heat from B to A as a sum over coins, and what a packet does on its way from A to B. *)
hits[ta_, tb_, ma_, mb_, n_, packet_] := Module[{k = 1380649/100000000, s, a, b, x, total},
  If[!IntegerQ[Round[n]] || TrueQ[n < 1 || n > 1000], Return[$Failed]];
  {a,b} = k {Rationalize[ta,0], Rationalize[tb,0]};
  s = 4 Rationalize[ma,0] Rationalize[mb,0]/(Rationalize[ma,0]+Rationalize[mb,0])^2;
  x = N[(1 - s (a-b)/Sqrt[s^2 (a-b)^2 + 4 s a b])/2, 60];
  total = 2 Round[n] - 1;
  {s (a-b), Sum[Binomial[total,j] x^j (1-x)^(total-j), {j,Round[n],total}],
   Exp[N[Rationalize[packet,0] (1/b-1/a),50]]}]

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
  (* Heating at Mach 1/5 costs total pressure, as Pt ~ Tt^(-7/250). *)
  (* The base goes in as a number, because an exact one overflows in Mathics. *)
  total = (1+mach^2/5) recovery^(2/7)/100^(2/7) N[1+heat/(300 cp (1+mach^2/5)),40]^(-1/125);
  temp = (300 (1+mach^2/5)+heat/cp)/total;
  exit = Sqrt[5 (total-1)];
  speed = Sqrt[1400 airR] (exit Sqrt[temp] - mach Sqrt[300]);
  {exit,temp,speed}
]

(* A running gas turbine at a share of its speed, with open guide vanes: the pressure ratio
   that the compressor makes, and the powers of compressor and turbine in MW. *)
shaft[speed_,flow_,ratio_,compressor_,turbine_,hot_] := Module[{share,u,head,full,rise,takes,drop,pace},
  share = flow/(10 speed);
  u = 5 share/2-1;
  head = 7/10+24/125 (1+3 u/2-u^3/2);
  full = N[ratio,40]^(2/7)-1;
  rise = 1+speed^2 head full;
  takes = 300 cp full/(compressor/100) speed^2 (1+9/10 (1-share));
  drop = 1-1/rise;
  pace = speed/Sqrt[hot drop/(1500 (1-1/(1+full)))];
  {rise^(7/2), flow takes/1000, flow cp hot drop turbine/100 pace (2-pace)/1000}
]

(* A ramjet in flight: an inlet of 1/10 m^2 in air of 300 K and 100 kPa, with a nozzle
   that suits the flow. The shocks follow MIL-E-5008B above Mach 1. Thrust and drag in N,
   and the share of the total pressure that the inlet keeps. *)
flight[mach_,heat_,recovery_,drag_] := Module[{kept,tau,ratio,hot,exit,u,flow},
  kept = recovery/100 If[TrueQ[mach > 1], 1-3/40 N[mach-1,40]^(27/20), 1];
  tau = N[1+mach^2/5,40];
  ratio = tau kept^(2/7) (1+heat/(300 cp tau))^(-1/125);
  hot = 300 tau+heat/cp;
  exit = Sqrt[2000 cp hot (1-1/ratio)];
  u = mach Sqrt[420000 airR];
  flow = 100/(300 airR) u/10;
  {flow (exit-u), flow u drag/2, kept}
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
(* Plate, bore and the rest of the cold air. Then bore, dead space and tube. *)
pancakeSizes = N[{barrel[95,1,3/5], barrel[14,1,3/5],
  barrel[95,10,3/5]-barrel[90,10,3/5]+barrel[8,6,3/5]}];
syringeSizes = N[{barrel[15,1,1/2], barrel[15,4,1/2]+barrel[3,14,1/2],
  barrel[3,70,1/2]+9/10 barrel[6,26,1/2]}];
pancakeSpaces[phase_][theta_] := With[{plate=pancakeSizes[[1]],bore=pancakeSizes[[2]],
   x=wrist[theta+phase,12,34], dx=wristRate[theta+phase,12,34]},
  {plate (3+x), plate (27-x) + pancakeSizes[[3]] + bore (4+wrist[theta,12,43]),
   plate dx, bore wristRate[theta,12,43]-plate dx}];
syringeSpaces[phase_][theta_] := With[{bore=syringeSizes[[1]],
   still=syringeSizes[[2]], a=theta+phase/2, b=theta-phase/2},
  {still + bore wrist[a,20,90], still + syringeSizes[[3]] + bore wrist[b,20,90],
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

(* Stirling engines that run by themselves after a push, in SI units and per
   radian of the shaft. One pressure means that the energy of the air is spread
   evenly over the volume of both spaces. The flow between them keeps it so. The
   run has kinks where the flow turns, so the steps end there. They are of order 8
   (Cooper and Verner, 1972), with 11 stages at only four angles. Block holds the
   settings and the values on the way. Mathics takes time for every operation, so
   numbers are decimals and powers replace roots and quotients.

   Scale of the drawing in m, crank, both rods, hot and cold bore, then volumes:
   hot space, head of the power bore, and the rest of the cold air. Then pressure
   outside, leak in 1/s, inertia, rated speed in rpm, friction and grip in N m. *)
drivenParts[1] = With[{s=(6/10^4/(Pi 26^2 46))^(1/3)}, {s,23,102,144,26,20,
  barrel[26,7,s], barrel[20,8,s], barrel[26,7,s]+barrel[20,4,s],
  0, 0, 8/100, 900, 1/2, 6}];
drivenParts[2] = With[{s=6/10^4}, {s,12,34,43,95,14,
  barrel[95,3,s], barrel[14,4,s], barrel[95,13,s]-barrel[90,10,s]+barrel[8,6,s],
  101325, 1/20, 4/10^4, 200, 1/1000, 4/1000}];
drivenParts[3] = With[{s=5/10^4}, With[{still=barrel[15,4,s]+barrel[3,14,s]}, {s,20,90,90,15,15,
  still, 9/10 barrel[6,26,s], still+barrel[3,70,s],
  101325, 1/20, 6/10^4, 400, 35/10^4, 2/100}]];

(* Inverse of the volume, hot and cold volume, their rates and both areas that
   pass heat. *)
drivenSpaces[angle_] := (
  sn = Sin[angle+ahead]; cs = crank Cos[angle+ahead]; ax = (long1+rr sn sn)^.5;
  a = arm1-cs-ax; dh = disc crank sn (1.+cs ax^-1.);
  sn = Sin[angle+behind]; cs = crank Cos[angle+behind]; ax = (long2+rr sn sn)^.5;
  top = head+neck (arm2-cs-ax); dc = neck crank sn (1.+cs ax^-1.);
  vh = hotDead+disc a; b = far (span-a); vc = rest+top+b;
  If[! alpha, dc = dc-dh];
  If[flat, areas = {end,end}, areas = {end+side vh, coldEnds+side b+neckSide top}];
  {(vh+vc)^-1., vh, vc, dh, dc, areas[[1]], areas[[2]]});

(* State: energy of the air in the hot and in the cold space, its mass in each, both
   ends of the regenerator and the energy of the wheel. Gives their rates and sets
   those of work and heat. toHot and out say on which smooth piece the run is:
   whether air flows to the hot space and whether it leaks out. *)
drivenRates[{iv_,vh_,vc_,dh_,dc_,ah_,ac_}, {uh_,uc_,mh_,mc_,warm_,cool_,wheel_}] := (
  p = .4 (uh+uc) iv; excess = p+inward;
  th = uh icv mh^-1.; tc = uc icv mc^-1.;
  slow = (half wheel^-1.)^.5; (* time for a radian *)
  work = p (dh+dc); heat = film slow ah (hot-th); lost = leak slow excess;
  paid = If[swapped, film slow ac (cold-tc), heat]; (* from the hotter wall *)
  If[toHot, atHot = all tc+eps warm; atCold = tc; entry = cool-tc,
    atHot = th; atCold = all th+eps cool; entry = warm-th];
  a = heat-p dh; b = film slow ac (cold-tc)-p dc-cpd lost If[out, tc, coolest];
  (* Keep uh vc = uc vh. The flow here carries the enthalpy of one kelvin. *)
  flow = (b vh+uc dh-a vc-uh dc) (atHot vc+atCold vh)^-1.;
  (* Moments of the heat equation of the matrix with 1 and with 2 x - 1. *)
  back = store flow (atCold-atHot); tilt = store tripled flow entry;
  speed = pace slow^-1.; f = icp flow;
  {a+flow atHot, b-flow atCold, f, -f-lost, back+tilt, back-tilt,
   excess (dh+dc)-drag speed-friction (.7+.3 speed+1.5 2.718281828459045^(rub speed))})

With[{q=N[Sqrt[21]]},
  tableau = N[{{1/2}, {1/4,1/4}, {1/7,(-7-3 q)/98,(21+5 q)/49},
    {(11+q)/84,(18+4 q)/63,(21-q)/252},
    {(5+q)/48,(9+q)/36,(-231+14 q)/360,(63-7 q)/80},
    {(10-q)/42,(-432+92 q)/315,(633-145 q)/90,(-504+115 q)/70,(63-13 q)/35},
    {1/14,(14-3 q)/126,(13-3 q)/63,1/9},
    {1/32,(91-21 q)/576,11/72,(-385-75 q)/1152,(63+13 q)/128},
    {1/14,1/9,(-733-147 q)/2205,(515+111 q)/504,(-51-11 q)/56,(132+28 q)/245},
    {(-42+7 q)/18,(-18+28 q)/45,(-273-53 q)/72,(301+53 q)/72,(28-28 q)/45,(49-7 q)/18},
    {1/20,49/180,16/45,49/180,1/20}}];
  nodes = N[{1/2,(7+q)/14,(7-q)/14,1}]];
(* The earlier stages that each one uses, and the node that it is at. *)
uses = {{1},{1,2},{1,2,3},{1,3,4},{1,3,4,5},{1,3,4,5,6},{1,5,6,7},{1,5,6,7,8},
  {1,5,6,7,8,9},{5,6,7,8,9,10},{1,8,9,10,11}};
places = {1,1,2,2,1,3,3,1,2,4};
(* Both are positive while the run stays on its piece. Use after drivenRates. *)
margins[] := {If[toHot,flow,-flow], If[closed,1.,If[out,excess,-excess]]};
(* From state at the angle t, where k1 and q1 are the rates, over the width w. Sets
   next, with its rates and margins, and the margins in the middle, from stage 9. *)
drivenStep[] := (
  stages = Map[drivenSpaces[t+w #]&,nodes];
  k = {k1}; q = {q1};
  Do[
    k = Append[k,drivenRates[stages[[places[[i]]]],
      Prepend[w tableau[[i]],1.].Prepend[k[[uses[[i]]]],state]]];
    q = Append[q,{work,paid}];
    If[i == 8, centre = margins[]],
    {i,10}];
  f = w tableau[[11]];
  next = state+f.k[[uses[[11]]]]; gain = f.q[[uses[[11]]]];
  last = drivenRates[stages[[4]],next]; q2 = {work,paid}; after = margins[]);
(* The cubic curve through both ends of the step, and the margins on it. *)
cubic[z_] := (f = 1.-z;
  {f f (1.+2. z),z z (1.+2. f),z f f w,-z z f w}.{state,next,k1,last});
curve[z_] := (drivenRates[drivenSpaces[t+z w],cubic[z]]; margins[]);
(* Where margin i vanishes on that curve between lo and hi, by false position, and how
   fast it falls in a whole step. *)
turning[i_,lo0_,hi0_,flo0_,fhi0_] := (
  {lo,hi,flo,fhi} = {lo0,hi0,flo0[[i]],fhi0[[i]]}; fall = (flo-fhi)/(hi-lo);
  Do[
    mid = lo+(hi-lo) flo/(flo-fhi);
    f = curve[mid][[i]];
    If[f > 0, lo = mid; flo = f; fhi = fhi/2, hi = mid; fhi = f; flo = flo/2],
    {3}];
  {mid,i,fall})
negative[list_] := Select[{1,2},list[[#]] < 0&];

drivenEngine[id_,settings_] := Block[{$IterationLimit=10^7,
   hot, cold, lead, eps, load, push, film, unit, crank, rod1, rod2, bore, pin,
   hotDead, head, rest, outside, leak, inertia, rated, friction, grip,
   alpha=(id == 3), flat=(id == 2), closed=(id == 1), all, disc, neck, end, side, neckSide,
   coldEnds, far, span, ahead, behind, rr, long1, long2, arm1, arm2, inward, half, pace,
   rub, drag, charge, store, tripled, icv=1/717.5, icp=1/1004.5, cpd=1004.5,
   toHot=True, out=False, sn, cs, ax, a, b, f, dh, dc, vh, vc, top, areas,
   p, excess, th, tc, slow, work, heat, paid, swapped, coolest, lost, atHot, atCold, entry, flow, back,
   tilt, speed, at, stages, k, q, next, gain, last, after, lo, hi, flo, fhi, mid,
   t=0., goal, w, state, totals={0.,0.}, k1, q1, q2, before, centre, short, again, turned,
   whole, extra, slope, fall},
  {hot,cold,lead,eps,load,push,film} = N[settings {1,1,Degree,1/100,1/100,Pi/30,1}];
  {unit,crank,rod1,rod2,bore,pin,hotDead,head,rest,outside,leak,inertia,rated,friction,grip} =
    N[drivenParts[id]];
  (* With the first wall the colder one the engine turns the other way. *)
  swapped = hot < cold; coolest = Min[hot,cold]; If[swapped, lead = -lead];
  all = 1.-eps; inward = -outside;
  end = N[Pi] (bore unit)^2; disc = unit end; side = 2./(bore unit);
  b = N[Pi] (pin unit)^2; neck = unit b; neckSide = 2./(pin unit);
  {far,coldEnds} = If[alpha,{0.,end},{disc,end+b}]; span = 2. crank;
  ahead = If[alpha,lead/2,lead]; behind = ahead-lead;
  rr = -crank^2; long1 = rod1^2; long2 = rod2^2; arm1 = crank+rod1; arm2 = crank+rod2;
  half = inertia/2; pace = 30/(N[Pi] rated); rub = -20/3.; drag = grip load;
  (* The open engines hold the air that has the pressure of the room on average. *)
  charge = If[closed, .001, 101325. 36/(287 Total[Table[
    With[{v=drivenSpaces[N[2 Pi i/36]]}, 1/(v[[2]]/hot+v[[3]]/cold)], {i,36}]])];
  store = 1/(12 charge cpd); tripled = 3 eps; leak = leak charge/101325;
  at = drivenSpaces[0.];
  a = at[[2]]/hot; b = at[[3]]/cold;
  state = {717.5 charge hot a/(a+b), 717.5 charge cold b/(a+b),
    charge a/(a+b), charge b/(a+b), hot, cold, half push^2};
  (* Either piece tells which way the air starts. *)
  drivenRates[at,state]; {toHot,out} = {flow > 0, !closed && excess > 0};
  k1 = drivenRates[at,state]; q1 = {work,paid}; before = margins[]; short = 1;
  Catch[
    Do[
      goal = N[2 Pi j/drivenPanels];
      While[goal-t > 10^-9,
        (* Short steps where the air follows its wall within a fraction of one. *)
        a = film slow icv Max[at[[6]]/state[[3]],at[[7]]/state[[4]]];
        w = (goal-t)/(short Ceiling[(goal-t) a]);
        drivenStep[];
        (* The flow may turn in this step, and even twice. *)
        turned = {};
        (* It turned just before this step and does so again at once. *)
        again = Or @@ Map[before[[#]] < -centre[[#]]/10^5&,negative[centre]];
        short = If[again,4 short,1];
        If[short > 10^6, Throw[$Failed]];
        Which[
          again, Null,
          negative[centre] != {}, turned = Map[turning[#,0.,.5,before,centre]&,negative[centre]],
          negative[after] != {}, turned = Map[turning[#,.5,1.,centre,after]&,negative[after]]];
        Which[
          again, Null,
          turned == {},
            {t,state,totals,at,k1,q1,before} = {t+w,next,totals+gain,stages[[4]],last,q2,after},
          True,
            (* End the step at the first turn. The rates are continuous, so an error d
               in the angle changes the run by about d^2. *)
            turned = First[Sort[turned]];
            whole = w; w = whole First[turned]; slope = turned[[3]]; turned = turned[[2]];
            drivenStep[];
            (* What is still missing is a small part of this step. *)
            flo = after[[turned]]; mid = whole flo/(slope w);
            fhi = curve[1.+mid][[turned]];
            If[Abs[flo-fhi] > Abs[fhi]/2, mid = mid flo/(flo-fhi)];
            state = cubic[1.+mid]; extra = mid w; t = t+w+extra;
            If[turned == 1, toHot = !toHot, out = !out];
            at = drivenSpaces[t]; k1 = drivenRates[at,state]; q1 = {work,paid};
            totals = totals+gain+extra (q1+q2)/2; before = margins[]]];
      If[state[[7]] < 1.44 half, Throw[$Failed]],
      {j,2 drivenPanels}];
    1000 {state[[7]],totals[[1]],totals[[2]]}]
]
drivenPanels = 12; (* for a turn *)

(* Excitation energy excludes the common zero point. *)
solid[n_,q_,a_] := With[{w=Binomial[n+a-1,a] Binomial[n+q-a-1,q-a]},
  {w/Binomial[2 n+q-1,q],Log[w],1/Log[(n+a)/(a+1)]}]
mixing[n_,x_] := {-n Log[x],-n (x Log[x]+(1-x) Log[1-x]),0}
(* Hard discs or spheres at filled fraction eta with a square well of depth w in kB T. *)
sphereExcess[eta_] := eta (4-3 eta)/(1-eta)^2
discExcess[eta_] := 9 eta/(8 (1-eta))-7 Log[1-eta]/8
discs[n_,x_,eta_,w_,reach_,3] := {n (sphereExcess[eta/x]-sphereExcess[eta]),
  2 Pi/3 (1-(reach^3-1) (Exp[w]-1)),-4 eta (reach^3-1) w Exp[w]}
discs[n_,x_,eta_,w_,reach_,2] := {n (discExcess[eta/x]-discExcess[eta]),
  Pi/2 (1-(reach^2-1) (Exp[w]-1)),-2 eta (reach^2-1) w Exp[w]}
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

(* One mole of a van der Waals gas: an insulated piston from size to last, then heat
   with the piston locked. Heat in, work by the gas and the change in energy in J. *)
byHand[start_,size_,last_,end_,dim_,a_,b_] := Module[{cv,middle,apart},
  If[!MemberQ[{2,3}, dim], Return[$Failed]];
  cv = dim gasR/2; apart = a (1/size-1/last);
  middle = start ((size-b)/(last-b))^(2/dim);
  {cv (end-middle), cv (start-middle)-apart, cv (end-start)+apart}];
(* One kilogram of air in the engines of the race: 0 Stirling, 1 Otto, 2 Diesel, 3 Brayton.
   Expansion gives q/100 of its ideal work, and compression takes 100/q times its own.
   Heat and work in kJ/kg, and efficiency. *)
raceEngine[engine_,hot_,cold_,q_,x_] := Module[{air,e,cv,cp,heat,work,power,squeezed,cutoff,end},
  air = 287/1000; e = q/100; cv = 5 air/2; cp = 7 air/2;
  If[engine == 0,
    work = e air hot Log[3]-air cold Log[3]/e;
    heat = e air hot Log[3]+(1-x/100) cv (hot-cold),
    power = If[engine == 3, 2/7, 2/5];
    squeezed = cold (1+(x^power-1)/e);
    cutoff = If[engine == 2, hot/squeezed, 1];
    end = hot (1-e (1-(cutoff/x)^power));
    heat = If[engine == 1, cv, cp] (hot-squeezed);
    work = heat-If[engine == 3, cp, cv] (end-cold)];
  {heat,work,work/heat}];
(* The same gas, insulated, whose load changes at once so that it ends at the size last.
   Its last temperature in K, the new load and the work against it in J. *)
suddenLoad[start_,size_,last_,dim_,a_,b_] := Module[{cv,slope,end,load},
  If[!MemberQ[{2,3}, dim], Return[$Failed]];
  cv = dim gasR/2; slope = gasR/(last-b);
  end = (cv start+a (1/last-1/size)+a (last-size)/last^2)/(cv+slope (last-size));
  load = slope end-a/last^2;
  {end, load, load (last-size)}];
(* One mole of an ideal gas whose piston goes to the size last in some seconds, while the
   walls conduct to a room. Its last temperature in K, heat in and work by the gas in J. *)
leakyStroke[start_,size_,last_,seconds_,conductance_,room_,dim_] := Module[{cv,pull,x,level,end,heat},
  If[!MemberQ[{2,3}, dim], Return[$Failed]];
  cv = dim gasR/2; pull = seconds conductance/cv; x = 2 Log[last/size]/dim+pull;
  If[TrueQ[x == 0], Return[{start,0,0}]];
  level = pull room/x; end = level+(start-level) Exp[-x];
  heat = seconds conductance (room-level-(start-level) (1-Exp[-x])/x);
  {end, heat, heat-cv (end-start)}];
LabResult[id_Integer, input_List] := Module[{a,b,c,d,e,f,g},
  If[id < 1 || id > 42, Return[$Failed]];
  (* The original five-argument contact model is three-dimensional. *)
  If[id == 15 && Length[input] == 5, Return[LabResult[15,Append[input,3]]]];
  If[id == 15 && Length[input] == 7 && Take[input,-2] == {0,0},
    Return[LabResult[15,Take[input,5]]]];
  With[{n = {7,6,7,3,5,4,5,2,3,3,4,3,4,4,6,3,2,3,4,4,1,2,3,3,2,3,6,5,5,7,7,7,7,6,7,7,3,2,6,5,4,6}[[id]]},
    If[Length[input] < n || Length[input] > 7 ||
       !And @@ (TrueQ[# == 0] & /@ Drop[input,n]), Return[$Failed]]];
  {a,b,c,d,e,f,g} = PadRight[input,7];
  If[id == 15 && !MemberQ[{2,3}, f], Return[$Failed]];
  If[id == 24 && (TrueQ[a < 3/20 || a > 6/5 || b < -3 || b > -1] ||
      (NumberQ[c] && !MemberQ[Range[0,4],c])), Return[$Failed]];
  If[id == 25 && TrueQ[a <= 0 || a > 30 || b < 0 || b > 1/2], Return[$Failed]];
  If[id == 26 && (!IntegerQ[a] || !IntegerQ[c] ||
      TrueQ[a < 1 || a > 20 || b <= 0 || c < 0 || c > 4 a]), Return[$Failed]];
  If[id == 27 && (!MemberQ[{2,3}, f] || TrueQ[a <= 0 || b <= 0 || b >= 1 || c <= 0 || c >= b || d < 0 || e < 1] ||
      (NumberQ[a] && !IntegerQ[a])), Return[$Failed]];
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
    27, discs[a,b,c,d,e,f],
    28, smallEngine[pancakeSpaces[N[c Degree]],a,b,d,e],
    29, smallEngine[syringeSpaces[N[c Degree]],a,b,d,e],
    30|31|32, drivenEngine[id-29,{a,b,c,d,e,f,g}],
    33, byHand[a,b,c,d,e,f,g],
    34, suddenLoad[a,b,c,d,e,f],
    35, leakyStroke[a,b,c,d,e,f,g],
    36, contactInTime[a,b,c,d,e,f,g], 37, body[a,b,c],
    38, magnets[a,b], 39, hits[a,b,c,d,e,f],
    40, If[MemberQ[{0,1,2,3},a], raceEngine[a,b,c,d,e], $Failed],
    41, flight[a,b,c,d],
    42, shaft[a,b,c,d,e,f],
    _, $Failed]
]
End[]
EndPackage[]
