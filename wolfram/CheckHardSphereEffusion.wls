Get[FileNameJoin[{DirectoryName[$InputFileName],"HardSphereEffusion.wl"}]];
r=TestReport[{VerificationTest[EffusionCrossClearance[10,{8,5,5},{1,0,0},1/4,{4,6,4,6}],{3/4,3/4,3/4,3/4}],
VerificationTest[EffusionReflect[{1,0,0},{-3/5,4/5,0}],{7/25,24/25,0}],
VerificationTest[EffusionRetire[{{4,2},{7,3},{2,1}},{7}],{{{4,2},{2,1}},{{7,3}}}]}];
Print[r];If[TrueQ[r["ReportSucceeded"]],Exit[0],Exit[1]];
