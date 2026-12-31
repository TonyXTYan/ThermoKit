Get[FileNameJoin[{DirectoryName[$InputFileName],"HardSpherePartition.wl"}]];
r=TestReport[{VerificationTest[PartitionNormalPair[1,2,{1,1/2,-1/4},0],{{-1/3,1/2,-1/4},2/3,-4/3}],
VerificationTest[PartitionContactTime[-1,3,5,1/4,1,0],7/4],
VerificationTest[PartitionStop[2,2],{-2,-8}]}];
Print[r];If[TrueQ[r["ReportSucceeded"]],Exit[0],Exit[1]];
