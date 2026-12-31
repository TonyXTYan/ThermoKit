(* Vendor Wolfram source only: ungrouped vectors, no real materials. *)
ClearAll[reference];
reference[d_Integer,n_Integer,base_,kt_]:=Module[{freq,es,x,p,den,l,u,zp,s,c,theta,deb},
 freq=DeleteCases[Tuples[Range[0,n-1],d],ConstantArray[0,d]];
 es=N[2 base Sqrt[Total[Sin[Pi #/n]^2]]& /@ freq,220];x=es/kt;p=Exp[-x];den=1-p;
 l=Total[-Log[den]];u=Total[es p/den];zp=Total[es]/2;s=l+Total[x p/den];c=Total[x^2 p/den^2];
 theta=If[d==3,N[base (6 Pi^2 Length[es]/n^d)^(1/3),220],0];
 deb=If[d==3,3 Length[es] NIntegrate[y^2 (theta y/kt)^2 Exp[-theta y/kt]/(1-Exp[-theta y/kt])^2,{y,0,1},WorkingPrecision->120],0];
 {Length[es],Min[es],Max[es],l,u,zp,-kt l,s,c,l-zp/kt,zp-kt l,c/Length[es],theta,deb}
];
rows=Import[FileNameJoin[{DirectoryName[$InputFileName],"periodic-acoustic-phonons-fixtures.txt"}],"CSV"];
report=TestReport[Map[Function[row,VerificationTest[And@@MapThread[Abs[#1-#2]<=10^-9 Max[Abs[#2],10^-180]+10^-12&, {reference[Round[row[[1]]],Round[row[[2]]],SetPrecision[row[[3]],220],SetPrecision[row[[4]],220]],Drop[row,4]}],True]],rows]];
Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
