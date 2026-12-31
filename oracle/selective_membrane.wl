(* Independent exact-stored-input high-precision reference. Vendor WL unrun. *)
ClearAll[bisect,reference];
bisect[f_,lo_,hi_]:=Module[{l=lo,r=hi,m},If[!TrueQ[f[l]<=0<=f[r]],Return[$Failed]];Do[m=(l+r)/2;If[f[m]<0,l=m,r=m],{400}];(l+r)/2];
reference[v_List]:=Module[{l,r,a,b,t,k,m,g,pl,pr,q,s,dt,rt,h,f,d,j,q1,s1,rg=N[Rationalize[8.31446261815324,0],100],eps=10^-12},
 {l,r,a,b,t,k,m,g,pl,pr,q,s,dt}=N[Rationalize[v,0],100]; rt=rg*t;h=1000g/(10^6 N[Rationalize[.01,0],100]);
 f[x_,y_]:=-(pl-pr)x+h((l-x)^2+(r+x)^2)/2+rt((a-y)Log[(a-y)/(l-x)]-(a-y)+(b+y)Log[(b+y)/(r+x)]-(b+y));
 d[x_]:=pl-pr+h(l-r-2x)-rt((a-s)/(l-x)-(b+s)/(r+x));
 q1=If[k==0,q,bisect[#-q-dt k d[#]&,-r+b+s+eps,l-a+s-eps]];
 j[x_]:=Log[(a-x)/(l-q1)]-Log[(b+x)/(r+q1)];
 s1=If[m==0,s,bisect[#-s-dt m j[#]&,Max[-b+eps,a-(l-q1)],Min[a-eps,r+q1-b]]];
 {q1,s1,f[q1,s]-f[q,s],f[q1,s1]-f[q1,s],f[q1,s1]-f[q,s]}];
rows=StringSplit[Import[FileNameJoin[{DirectoryName[$InputFileName],"selective-membrane-fixtures.txt"}],"Text"],"\n"];
parse[s_]:=ToExpression[StringReplace[StringSplit[s,","],RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1"]];
tests=Map[Function[row,Module[{parts=StringSplit[row,";"],v,e},v=parse[parts[[1]]];e=parse[parts[[2]]];VerificationTest[Max[Abs[N[reference[v]]-e]/Map[Max[10^-14,Abs[#]]&,e]]<10^-10,True]]],rows];
report=TestReport[tests];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
