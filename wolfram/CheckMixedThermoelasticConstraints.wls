Get[FileNameJoin[{DirectoryName[$InputFileName],"MixedThermoelasticConstraints.wl"}]];
p=Join[{10^11,3/10,293,303},Flatten[ConstantArray[{1/10^5,0,293},3]],{1,0,0,0,0,0}];
r=MixedThermoelasticConstraintsReference[p];
report=TestReport[{
VerificationTest[Abs[r[[13]]+10^11 r[[4]]]<10^-70,True,TestID->"uniaxial stress"],
VerificationTest[r[[14]]==0&&r[[15]]==0,True,TestID->"traction-free axes"],
VerificationTest[Abs[r[[21]]-10^11 r[[4]]^2/2]<10^-70,True,TestID->"strain energy"],
VerificationTest[MixedThermoelasticConstraintsReference[ReplacePart[p,2->1/2]],$Failed,TestID->"incompressible excluded"]
}];
Print[report];Exit[If[TrueQ[report["ReportSucceeded"]],0,1]];
