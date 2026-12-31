Get[FileNameJoin[{DirectoryName[$InputFileName],"AsymmetricBinaryMixture.wl"}]];
p=AsymmetricBinodalReference[3,1];q=AsymmetricBinodalReference[3,-1];
report=TestReport[{
 VerificationTest[p[[1]],"coexistence",TestID->"coexistence"],
 VerificationTest[Abs[p[[6]]+q[[7]]-1]<10^-40,True,TestID->"mirror"],
 VerificationTest[Abs[AsymmetricBinaryStateReference[p[[6]],3,1][[2]]-AsymmetricBinaryStateReference[p[[7]],3,1][[2]]]<10^-40,True,TestID->"equal chemical potential"],
 VerificationTest[First[AsymmetricBinodalReference[2,0]],"critical-unresolved",TestID->"critical guard"],
 VerificationTest[AsymmetricBinaryStateReference[0,3,1][[2]],Null,TestID->"absent component"]
}];Print[report];Exit[If[TrueQ[report["ReportSucceeded"]],0,1]];
