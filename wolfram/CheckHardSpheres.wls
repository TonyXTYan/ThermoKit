Get[FileNameJoin[{DirectoryName[$InputFileName],"HardSpheres.wl"}]];
r=TestReport[{VerificationTest[HardSpherePair[1,1,{1,0,0},{0,0,0},{-1,0,0}],{{0,0,0},{1,0,0}}],
VerificationTest[HardSphereWall[1,1/8,1,1/4,1/2,5/4],{7/8,-1/2,{0,1}}]}];
Print[r];If[TrueQ[r["ReportSucceeded"]],Exit[0],Exit[1]];
