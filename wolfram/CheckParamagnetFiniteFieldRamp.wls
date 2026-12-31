Get[FileNameJoin[{DirectoryName[$InputFileName],"ParamagnetFiniteFieldRamp.wl"}]];
q=ParamagnetFiniteFieldRampReference[{1,-1,0,4/5,10,2,1024}];
r=ParamagnetFiniteFieldRampReference[{-1,2,4,-1/2,3,2,128}];
report=TestReport[{
 VerificationTest[Abs[q[[6]]-32]<10^-80&&q[[7]]==0&&q[[2]]==0,True,TestID->"isolated field ramp"],
 VerificationTest[Abs[r[[5]]-r[[6]]-r[[7]]]<10^-70,True,TestID->"first law"],
 VerificationTest[ParamagnetFiniteFieldRampReference[{1,9,1,0,1,1,8}],$Failed,TestID->"bounded domain"]
}];Print[report];Exit[If[TrueQ[report["ReportSucceeded"]],0,1]];
