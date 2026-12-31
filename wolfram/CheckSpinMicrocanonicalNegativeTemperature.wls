Get[FileNameJoin[{DirectoryName[$InputFileName],"SpinMicrocanonicalNegativeTemperature.wl"}]];
top=SpinMicrocanonicalReference[120,120];mid=SpinMicrocanonicalReference[120,60];e=SpinExchangeReference[4,4,4];p=BoundedCanonicalBetaReference[120,100];q=BoundedCanonicalBetaReference[120,-100];
report=TestReport[{
 VerificationTest[top[[2]],2^120,TestID->"exact cumulative count"],
 VerificationTest[top[[8,2]]<0&&top[[9,2]]>0,True,TestID->"shell versus volume sign"],
 VerificationTest[mid[[8,3]]==0,True,TestID->"zero centered beta"],
 VerificationTest[e[[1]]==70&&e[[2]]==70&&e[[6]]=={2},True,TestID->"exact exchange"],
 VerificationTest[Abs[p[[1]]-q[[2]]]<10^-250&&Abs[p[[7]]+q[[7]]]<10^-250,True,TestID->"signed canonical mirror"]
}];Print[report];Exit[If[TrueQ[report["ReportSucceeded"]],0,1]];
