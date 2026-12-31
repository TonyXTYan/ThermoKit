Get[FileNameJoin[{DirectoryName[$InputFileName],"MicrostatesParamagnet.wl"}]];
r=MicrostateReference[{{0,2,0},{2,0,0},{0,0,2}},{True,True,True},0,2,{0,1,0},{1,1,4}];
s=SpinReference[-Log[2],Log[2],1,1,1,0,1,3/5];
report=TestReport[{
 VerificationTest[r["Reachable"],{0,1}],VerificationTest[r["History"],{0,1,0,1}],
 VerificationTest[r["Distribution"],{0,1,0}],VerificationTest[r["Residual"],{0,0,0}],
 VerificationTest[FullSimplify[s["MeanSpin"]],3/5],
 VerificationTest[FullSimplify[s["WorkOn"]],6 Log[2]/5],
 VerificationTest[s["HeatIn"],0],
 VerificationTest[MicrostateReference[{{0,2},{1,1}},{True,False},0,2,{}, {1,0}],$Failed]
}];
Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
