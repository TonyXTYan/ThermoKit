Get[FileNameJoin[{DirectoryName[$InputFileName],"Iapws95Water.wl"}]];
a=Iapws95State[500,838025/1000];b=Iapws95State[300,996556/1000];
near[x_,y_]:=Abs[x-y]<=10^-8 Abs[y];
report=TestReport[{
 VerificationTest[Length[Iapws95Coefficients["P"]],51],
 VerificationTest[Length[Iapws95Coefficients["G"]]+Length[Iapws95Coefficients["N"]],5],
 VerificationTest[near[a["Residual"][[1]],-3.42693206],True],
 VerificationTest[near[a["Pressure"],10000385.8],True],
 VerificationTest[near[a["Entropy"],2566.90919],True],
 VerificationTest[near[b["Pressure"],99241.8352],True],
 VerificationTest[Iapws95State[647.096,322],$Failed]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
