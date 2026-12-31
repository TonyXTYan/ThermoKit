Get[FileNameJoin[{DirectoryName[$InputFileName],"VirtualBirdAngularCycle.wl"}]];
ClearAll[parse];parse[s_]:=ToExpression[StringReplace[StringSplit[s,","],RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1"]];
tests=Flatten[Table[Map[Function[row,Module[{f=StringSplit[row,"|"],got,want},got=fun[[2]][parse[f[[1]]]];want=parse[f[[2]]];VerificationTest[Max[Abs[got-want]/Map[Max[10^-300,Abs[#]]&,want]]<10^-8,True]]],StringSplit[Import[FileNameJoin[{DirectoryName[$InputFileName],"..","oracle",fun[[1]]}],"Text"],"\n"]],{fun,{{"virtual-bird-angular-mechanics.txt",angularRef},{"virtual-bird-angular-hybrid.txt",angularHybrid}}}]];
report=TestReport[tests];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
