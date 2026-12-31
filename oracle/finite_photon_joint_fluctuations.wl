(* Vendor high precision reference; runtime not assumed installed. *)
ClearAll[ref,parse];
ref[ll_,tt_,cap_,rows_]:=Module[{L=N[Rationalize[ll,0],100],t=N[Rationalize[tt,0],100],mu=ConstantArray[0,5],cov=ConstantArray[0,{5,5}],sample=ConstantArray[0,{Length[rows],5}],offset=0,n,g,y,r,x,f,a,m},
 Do[n={i,j,k};g=Count[n,_?(#>0&)]-1;If[g>=1,y=n/L;r=Total[y^2];x=Sqrt[r]/t;f=1/(Exp[x]-1);a=Join[{1,x},x y^2/r];mu+=g f a;cov+=g f(1+f) Outer[Times,a,a];
 Do[m=Sum[Floor[-Log[1-N[Rationalize[rows[[h,offset+p]],0],100]]/x],{p,g}];sample[[h]]+=m a,{h,Length[rows]}];offset+=g],{i,0,cap},{j,0,cap},{k,0,cap}];{mu,cov,sample}];
parse[s_]:=If[s=="",{},ToExpression[StringReplace[StringSplit[s,","],{RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1","-inf"->"-Infinity"}]]];
rows=StringSplit[Import[FileNameJoin[{DirectoryName[$InputFileName],"finite-photon-joint-fixtures.txt"}],"Text"],"\n"];
tests=Map[Function[row,Module[{f=StringSplit[row,"|"],got,want,g,state,uniforms},g=2 First[parse[f[[3]]]]^3+3 First[parse[f[[3]]]]^2;state=First[parse[f[[7]]]];uniforms=Table[state=Mod[1664525 state+1013904223,2^32];(state+1/2)/2^32,{3},{g}];got=Flatten[ref[parse[f[[1]]],First[parse[f[[2]]]],First[parse[f[[3]]]],uniforms]];want=Join[parse[f[[4]]],parse[f[[5]]],parse[f[[8]]]];VerificationTest[Length[got]==Length[want]&&Max[Abs[got-want]/Map[Max[10^-300,Abs[#]]&,want]]<10^-10,True]]],rows];
report=TestReport[tests];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
