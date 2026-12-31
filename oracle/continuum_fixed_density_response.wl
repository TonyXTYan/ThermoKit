(* Independent high-precision PolyLog response, vendor kernel unrun. *)
ClearAll[g,ref,parse];
g[stat_,s_,eta_]:=Switch[stat,"bose",Re[PolyLog[#,Exp[eta]]&/@{s,s+1,s-1}],"fermi",Re[-PolyLog[#,-Exp[eta]]&/@{s,s+1,s-1}],_,ConstantArray[Exp[eta],3]];
ref[stat_,d_,x_,cond_]:=Module[{s=d/2,e=N[Rationalize[x,0],100],a,b,r,D,v,dp,cv,ks,cp},If[cond,D=e;e=0;a=N[Zeta[s],100];b=N[Zeta[s+1],100];r=0,{a,b,r}=g[stat,s,e];D=a;r=a/r];v=b/D;dp=(s+1)v-s r;cv=s dp;ks=(1+1/s)v;cp=If[cond,Null,cv+dp^2/r];{v,(s+1)v-e,cv,cp,dp,r,ks,If[cond,Null,1/r],1/ks,If[cond,Null,dp/r],e-v,e-s r,-s r}];
parse[x_]:=If[x=="null",Null,ToExpression[StringReplace[x,RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1"]]];
rows=StringSplit[Import[FileNameJoin[{DirectoryName[$InputFileName],"continuum-fixed-density-fixtures.txt"}],"Text"],"\n"];
tests=Map[Function[row,Module[{f=StringSplit[row,"|"],got,e},got=ref[f[[2]],parse[f[[3]]],parse[f[[4]]],f[[1]]=="D"];e=parse/@StringSplit[f[[5]],","];VerificationTest[And@@MapIndexed[Function[{p,i},If[p[[2]]===Null,p[[1]]===Null,If[MemberQ[{11,12},First[i]]&&Abs[p[[2]]]<10^-10,Abs[p[[1]]-p[[2]]]<10^-10,Abs[p[[1]]-p[[2]]]<=Max[10^-90,2*10^-8 Abs[p[[2]]]]]]],Transpose[{got,e}]],True]]],rows];
report=TestReport[tests];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
