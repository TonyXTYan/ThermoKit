Get[FileNameJoin[{DirectoryName[$InputFileName],"FiniteCapacityPistonWall.wl"}]];
p={1,1,1,300,400,280,20,2,0,2};
r=FiniteCapacityPistonWallReference[p];
report=TestReport[{
 VerificationTest[Abs[r[[10]]+r[[11]]]<10^-70,True,TestID->"isolated energy"],
 VerificationTest[r[[15]]>0,True,TestID->"isolated entropy production"],
 VerificationTest[FiniteCapacityPistonWallReference[{1,1,2,300,400,280,20,2,3,0}],$Failed,TestID->"zero time volume change rejected"],
 VerificationTest[With[{x=FiniteCapacityPistonWallReference[{1,1,4,300,400,280,20,0,0,1}]},Abs[x[[1]]-300/4^(2/3)]<10^-70&&Abs[x[[2]]-400]<10^-70],True,TestID->"insulated limit"]
}];
Print[report];Exit[If[TrueQ[report["ReportSucceeded"]],0,1]];
