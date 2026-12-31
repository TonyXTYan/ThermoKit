Get[FileNameJoin[{DirectoryName[$InputFileName],"VdwThermodynamicResponse.wl"}]];
a=ReducedVdwPotentialReference[3/2,2,3,3/2];
b=ReducedVdwPotentialReference[1,1,1,3/2];
report=TestReport[{
 VerificationTest[Abs[a["H"]-a["U"]-a["p"]*6]<10^-80,True,TestID->"enthalpy"],
 VerificationTest[Abs[a["G"]-a["F"]-a["p"]*6]<10^-80,True,TestID->"Gibbs Legendre"],
 VerificationTest[b["p"]==1&&b["pV"]==0&&b["GHessian"]===Null,True,TestID->"critical singular response"],
 VerificationTest[ReducedVdwPotentialReference[1,1/3,1,1],$Failed,TestID->"excluded volume"]
}];Print[report];Exit[If[TrueQ[report["ReportSucceeded"]],0,1]];
