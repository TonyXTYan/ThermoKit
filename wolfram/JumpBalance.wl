BeginPackage["ThermoKit`"]
JumpBalance::usage = "JumpBalance[p,forward,reverse] takes the initial probability of state zero and two {target,proposal,acceptance} triples. It gives both realised jumps, both deficits, current and stationary probability of state zero.";
Begin["`Private`"]
probabilityQ[x_] := NumericQ[x] && TrueQ[0 <= x <= 1]
JumpBalance[p_, {tf_,qf_,af_}, {tr_,qr_,ar_}] := Module[{f,r,scale=2^54},
  If[!And @@ (probabilityQ /@ {p,tf,qf,af,tr,qr,ar}), Return[$Failed]];
  f = Min[tf, qf af];
  r = Min[tr, qr ar];
  If[(f == 0 && tf > 0 && qf > 0 && af > 0) ||
     (r == 0 && tr > 0 && qr > 0 && ar > 0), Return[$Failed]];
  {f, r, tf-f, tr-r, (p (scale f)-(1-p) (scale r))/scale,
    If[f+r == 0, Missing["NotUnique"], r/(f+r)]}
]
JumpBalance[___] := $Failed
End[]
EndPackage[]
