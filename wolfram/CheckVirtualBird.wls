Get[FileNameJoin[{DirectoryName[$InputFileName],"VirtualDrinkingBird.wl"}]];
report=TestReport[{
 VerificationTest[VirtualBirdReferenceThermal[1,1,1,0,1/5,1/2],{9/10,-1/10,0,1/10,0}],
 VerificationTest[FullSimplify[VirtualBirdReferenceThermal[1/4,1,1/10,10,0,1][[5]]-(Log[4-3 Exp[-100]]/10-3(1-Exp[-100])/40)],0],
 VerificationTest[VirtualBirdReferenceDrive[1,1,1,2,3,2,1/10],{1,1,0,0}],
 VerificationTest[VirtualBirdReferenceEvent[1/10,1/5,1/4,1/3],{0,1/5,1/10,"tipped"}],
 VerificationTest[VirtualBirdReferenceEvent[1/10,1/20,1/4,1/3],{3/20,0,0,"upright"}]
}];
Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1],Exit[0]];
