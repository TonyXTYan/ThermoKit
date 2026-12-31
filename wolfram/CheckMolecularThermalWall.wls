Get[FileNameJoin[{DirectoryName[$InputFileName],"MolecularThermalWall.wl"}]];
r=TestReport[{VerificationTest[ThermalOutgoingVelocity[1,1,0,{1/2,1/2,1/4}],{Sqrt[2 Log[2]],0,Sqrt[2 Log[2]]}],
VerificationTest[ThermalWallLedger[2,{-1,2,3},{1,2,3},0],{0,{4,0,0},4}]}];
Print[r];If[TrueQ[r["ReportSucceeded"]],Exit[0],Exit[1]];
