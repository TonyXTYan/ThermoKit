Get[FileNameJoin[{DirectoryName[$InputFileName],"IceIhReference.wl"}]];
a=IceIhStateReference[27316/100,611657/1000];b=IceIhStateReference[100,10^8];
near[x_,y_,tol_:10^-8]:=Abs[x-y]<=tol Abs[y];
report=TestReport[{
 VerificationTest[near[a["Gibbs"],.611784135],True],
 VerificationTest[near[a["gp"],.00109085812737],True],
 VerificationTest[near[a["Cp"],2096.78431622],True],
 VerificationTest[near[b["Gibbs"],-222296.513088],True],
 VerificationTest[near[b["Density"],941.678203297],True],
 VerificationTest[near[N[IceIhMelt[260],40],138268000,10^-6],True],
 VerificationTest[near[N[IceIhSub[230],40],8.94735,4 10^-7],True],
 VerificationTest[IceIhMelt[27316/100],611657/1000],
 VerificationTest[IceIhSub[27316/100],611657/1000],
 VerificationTest[IceIhStateReference[90,1],$Failed]
}];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
