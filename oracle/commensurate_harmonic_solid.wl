(* Exact polynomial coefficient and positive-temperature product reference.
   Vendor kernel is not executed in this PR. *)
ClearAll[cc,canonical,parse];
cc[w_,q_]:=Module[{p=Join[{1},ConstantArray[0,q]],a},Do[a=ConstantArray[0,q+1];Do[a[[j+k v+1]]+=p[[j+1]],{j,0,q},{k,0,Quotient[q-j,v]}];p=a,{v,w}];p];
canonical[w_,q_,t_]:=Module[{tt=N[Rationalize[t,0],410],z,o,l,u,c,s,p,tail,upper,zp,n=cc[w,q]},z=Exp[-w/tt];o=z/(1-z);l=-Total[Log[1-z]];u=Total[w o];c=Total[(w/tt)^2 z/(1-z)^2];s=l+u/tt;p=Total[n Exp[-Range[0,q]/tt-l]];tail=1-p;upper=Min[1,Total[Exp[-Map[#(Quotient[q,Length[w]#]+1)&,w]/tt]]];zp=Total[w]/2;{l,u,c,s,p,tail,upper,l-zp/tt,zp-tt l}];
parse[s_]:=ToExpression[StringReplace[StringSplit[s,","],RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1"]];
rows=StringSplit[Import[FileNameJoin[{DirectoryName[$InputFileName],"commensurate-harmonic-fixtures.txt"}],"Text"],"\n"];
tests=Map[Function[row,Module[{f=StringSplit[row,"|"],w,q,n,m,a,b,k,e,got},w=parse[f[[2]]];q=ToExpression[f[[3]]];If[f[[1]]=="S",k=ToExpression[f[[4]]];n=ToExpression[f[[5]]];m=parse/@StringSplit[f[[6]],";"];a=cc[Take[w,k],q];b=cc[Drop[w,k],q];VerificationTest[And[Last[cc[w,q]]==n,Table[With[{other=cc[Delete[w,i],q],v=w[[i]]},Table[other[[q-v j+1]],{j,0,Quotient[q,v]}]],{i,Length[w]}]==m,a Reverse[b]==parse[f[[7]]]],True],e=parse[f[[5]]];got=canonical[w,q,ToExpression[StringReplace[f[[4]],RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1"]]];VerificationTest[Max[Abs[got-e]/Map[Max[10^-300,Abs[#]]&,e]]<10^-10,True]]]],rows];
report=TestReport[tests];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
