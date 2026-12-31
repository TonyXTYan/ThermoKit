(* Independent finite allocation and relaxation reference. Vendor runtime unrun. *)
ClearAll[ref,parse];
ref[ll_,rr_,tt_,time_,n_,initial_,bb_,rate_]:=Module[{L,R,T,t,p0,bias,g,q,qr,r0,d,z,e,a,dt,p,r,D,g0,g1,mu,dist},
 {L,R,T,t,p0,bias,g}=N[Rationalize[{ll,rr,tt,time,initial,bb,rate},0],350];
 q=L/(L+R Exp[-bias]);qr=1-q;r0=1-p0;d=p0-q;z=g t;e=Exp[-z];a=1-e;dt=d e;p=p0 e+q a;r=r0 e+qr a;
 D[x_,y_]:=If[x==0,0,x Log[x/q]]+If[y==0,0,y Log[y/qr]];g0=n T D[p0,r0];g1=n T D[p,r];
 If[bias==0&&Rationalize[initial,0](Rationalize[ll,0]+Rationalize[rr,0])==Rationalize[ll,0],d=dt=g0=g1=0];
 mu=If[n==0||p==0||r==0,Indeterminate,If[d==0,0,T(Log[p/q]-Log[r/qr])]];
 dist[x_,y_]:=Table[Binomial[n,j] If[j==0,1,x^j] If[j==n,1,y^(n-j)],{j,0,n}];
 {{q,qr,p,r,d,dt,-n d a,-n g dt,mu,g0,g1,g0-g1,Log[L+R Exp[-bias]],n p r},dist[p,r],dist[q,qr]}];
parse[s_]:=ToExpression[StringReplace[StringSplit[s,","],{RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1","nan"->"Indeterminate"}]];
rows=StringSplit[Import[FileNameJoin[{DirectoryName[$InputFileName],"finite-ideal-reservoir-fixtures.txt"}],"Text"],"\n"];
tests=Map[Function[row,Module[{f=StringSplit[row,"|"],c,n,got,want,keep},c=parse[f[[1]]];n=First[parse[f[[2]]]];got=Flatten[ref[c[[1]],c[[2]],c[[3]],c[[4]],n,c[[5]],c[[6]],c[[7]]]];want=Join[parse[f[[3]]],parse[f[[4]]],parse[f[[5]]]];keep=Select[Range[Length[want]],want[[#]]=!=Indeterminate&];VerificationTest[Max[MapThread[Abs[#1-#2]/Max[10^-300,Abs[#2]]&,{got[[keep]],want[[keep]]}]]<10^-7,True]]],rows];
report=TestReport[tests];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
