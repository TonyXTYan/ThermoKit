Get[FileNameJoin[{DirectoryName[$InputFileName],"Molecular3DPreparation.wl"}]];
ClearAll[parse];parse[s_]:=ToExpression[StringReplace[StringSplit[s,","],RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1"]];
rows=StringSplit[Import[FileNameJoin[{DirectoryName[$InputFileName],"..","oracle","molecular-3d-preparation-fixtures.txt"}],"Text"],"\n"];
tests=Map[Function[row,Module[{f=StringSplit[row,"|"],box,c,g,got,want,n,scale,ok},box=parse[f[[1]]];c=parse[f[[2]]];g=parse/@StringSplit[f[[3]],";"];n=Total[g[[All,1]]];got=prepReference[box,g,c[[1]],c[[2]],c[[3]],c[[4]]];
 If[f[[4]]=="R",VerificationTest[got===$Failed,True],
 want=If[n==0,{parse[f[[4]]],{},{},parse[f[[-1]]]},{parse[f[[4]]],parse[f[[5]]],parse[f[[6]]],parse[f[[7]]]}];
 scale=Max[10^-8,Max[Sqrt[g[[All,4]]/g[[All,2]]]]];ok=got=!=$Failed&&got[[1]]===want[[1]]&&Length[got[[2]]]==Length[want[[2]]]&&And@@Thread[Abs[got[[2]]-want[[2]]]<10^-10]&&And@@Thread[Abs[got[[3]]-want[[3]]]<2 10^-12 scale]&&And@@MapThread[Abs[#1-#2]<2 10^-12 Max[1,Abs[#2],scale]&,{got[[4]],want[[4]]}];VerificationTest[ok,True]]]],rows];
report=TestReport[tests];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
