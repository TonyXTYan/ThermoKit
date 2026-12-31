Get[FileNameJoin[{DirectoryName[$InputFileName],"SyntheticTokenTruncation.wl"}]];
r=TestReport[{VerificationTest[SyntheticTokenSupport[{0,0,0,0},1,3,1/2],{{0,1},{1/2,1/2},Log[2],-Log[2],Log[2]}],
VerificationTest[SyntheticTokenSupport[{0,1,1},1,1,1][[1]],{1}]}];
Print[r];If[TrueQ[r["ReportSucceeded"]],Exit[0],Exit[1]];
