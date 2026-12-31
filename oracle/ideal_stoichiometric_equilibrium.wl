(* Symbolic ideal binary mixture, source only vendor runtime unrun. *)
ClearAll[a,b,m,n,x,g,z,f,ext];
g=a Log[a/(a+b)]+b Log[b/(a+b)];
ext[v_] := -m D[v,a]+n D[v,b];
f=n (z-Log[1+Exp[z]])+m Log[1+Exp[z]];
report=TestReport[{
 VerificationTest[FullSimplify[ext[g]-(n Log[b/(a+b)]-m Log[a/(a+b)]),Assumptions->a>0&&b>0],0],
 VerificationTest[Together[ext[ext[g]]-(n a+m b)^2/(a b (a+b))],0],
 VerificationTest[ext[n a+m b],0],
 VerificationTest[FullSimplify[D[f,z]-(n+m Exp[z])/(1+Exp[z])],0],
 VerificationTest[FullSimplify[D[-f,z]+(n+m Exp[z])/(1+Exp[z])],0]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
