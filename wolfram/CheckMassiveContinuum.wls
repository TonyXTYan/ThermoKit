Get[FileNameJoin[{DirectoryName[$InputFileName],"MassiveContinuum.wl"}]];
r=TestReport[{
 VerificationTest[ContinuumReference["boltzmann",3,0]["DensityReduced"],1],
 VerificationTest[ContinuumReference["boltzmann",3,0]["EnergyDensityReduced"],3/2],
 VerificationTest[ContinuumReference["fermi",2,0]["DensityReduced"],Log[2]],
 VerificationTest[FullSimplify[ContinuumReference["bose",2,Log[1/2]]["DensityReduced"]],Log[2]],
 VerificationTest[ContinuumBose3CriticalReference[]["CriticalDensityReduced"],Zeta[3/2]],
 VerificationTest[ContinuumBose3CriticalReference[]["EntropyDensityReduced"],5 Zeta[5/2]/2]
}];
Print[r];If[TrueQ[r["ReportSucceeded"]],Exit[0],Exit[1]];
