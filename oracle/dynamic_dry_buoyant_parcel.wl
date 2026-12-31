(* Independent direct temperature physical ODE, fixed high precision RK4.
   Vendor kernel source only; no runtime claim. *)
ClearAll[reference,parse];
reference[a_List]:=Module[{ts,p0,m,g,gamma,h1,l1,h2,l2,h0,t0,v0,heat,drag,duration,cp,adiabatic,ta,rhs,y,n,dt,k1,k2,k3,k4,h,T,tt,ell,z,span,p,rho,rg=N[Rationalize[8.31446261815324,0],60],thick,L},
 {ts,p0,m,g,gamma,h1,l1,h2,l2,h0,t0,v0,heat,drag,duration}=N[Rationalize[a,0],60];cp=gamma/(gamma-1) rg/m;adiabatic=g/cp;
 ta[h_]:=If[h<=h1,ts-l1 h,ts-l1 h1-l2(h-h1)];
 rhs[{z_,v_,T_,Q_,D_,G_}]:=Module[{t=ta[h0+z],q},q=cp heat(t-T);{v,g(T/t-1)-drag v,-adiabatic(T/t)v+heat(t-T),q,drag v^2,Abs[q]}];
 y={0,v0,t0,0,0,0};n=Ceiling[duration/(1/400)];dt=duration/n;
 Do[k1=rhs[y];k2=rhs[y+dt k1/2];k3=rhs[y+dt k2/2];k4=rhs[y+dt k3];y+=dt(k1+2k2+2k3+k4)/6,{n}];
 h=h0+y[[1]];T=y[[3]];tt=ts;ell=0;z=0;
 Do[{thick,L}=pair;span=Min[thick,Max[0,h-z]];ell+=-g m/rg If[L==0,span/tt,-Log[1-L span/tt]/L];If[h<=z+thick,Break[]];tt-=L thick;z+=thick,{pair,{{h1,l1},{h2,l2}}}];
 p=p0 Exp[ell];rho=p m/(rg T);Join[y,{p,rho}]];
parse[s_]:=ToExpression[StringReplace[StringSplit[s,","],RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1"]];
rows=StringSplit[Import[FileNameJoin[{DirectoryName[$InputFileName],"dynamic-dry-parcel-fixtures.txt"}],"Text"],"\n"];
tests=Map[Function[row,Module[{f=StringSplit[row,";"],a,b,r},a=parse[f[[1]]];b=parse[f[[2]]];r=reference[a];VerificationTest[Max[Abs[r-b]/Map[Max[1,Abs[#]]&,b]]<2*10^-6,True]]],rows];
(* Exact stored-anchor mathematical admission, independent of interior ODE. *)
valid[ls_,h_,z_,v_,w_]:=Module[{a=Rationalize[{h,z,v,w},0],top=Total[Rationalize[ls,0]]},0<=a[[1]]+a[[2]]<=top&&-500<=a[[3]]+a[[4]]<=500];
boundary=Flatten[Table[With[{z=v*10^-6}, {VerificationTest[valid[{10000.},10000.,z,v,0.],False],VerificationTest[valid[{10000.},10000.,-z,-v,0.],True],VerificationTest[valid[{10000.},0.,-z,-v,0.],False],VerificationTest[valid[{10000.},0.,z,v,0.],True]}],{v,{1.*^-10,1.*^-9,1.*^-8}}]];
boundary=Join[boundary,{VerificationTest[valid[{10000.,1.+2.^-52},10001.,1.*^-16,0.,0.],True],VerificationTest[valid[{10000.,1.5-2.^-52},10001.5,0.,0.,0.],False],VerificationTest[valid[{10000.},1.,0.,500.,1.*^-16],False],VerificationTest[valid[{10000.},1.,0.,-500.,-1.*^-16],False],VerificationTest[valid[{10000.},1.,0.,500.,-1.*^-16],True],VerificationTest[valid[{10000.},1.,0.,-500.,1.*^-16],True]}];
tests=Join[tests,boundary];
report=TestReport[tests];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
