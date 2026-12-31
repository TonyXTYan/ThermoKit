(* Vendor source only: fixed parent geometry normalization, independent
   two-directional linear solve and continuous thermal reference. *)
ClearAll[zoneGeometry,zoneRates,zoneTrace,parse];
zoneGeometry[phase_,lead_,spin_]:=Module[{rc,rd,th,hc,cc,dc,dr,rp,pc,pr,cl,duct,ca,pa,ann,base,slider,p,dp,d,dd,h,v,dh,dv},
 {rc,rd,th,hc,cc,dc,dr,rp,pc,pr,cl,duct}=N[Rationalize[{.04,.0395,.003,.001,.001,.0015,.02,.006,.0015,.02,.002,.0005},0],100];
 ca=Pi rc^2 1000;pa=Pi rp^2 1000;ann=Pi(rc-rd)(rc+rd)th 1000;base=ca(hc+cc+2 dc)+ann+duct+pa cl;
 slider[a_,r_,L_]:=Module[{u=Sin[a],root},root=Sqrt[L^2-r^2 u^2];{Sin[a/2]^2+r u^2/(2(L+root)),u(1+r Cos[a]/root)/2}];
 {p,dp}=slider[2 Pi phase,pc,pr];{d,dd}=slider[2 Pi phase+lead Pi/180,dc,dr];h=ca(hc+2 dc d)/base;v=(ca(cc+2 dc(1-d))+ann+duct+pa(cl+2 pc p))/base;dh=2 dc ca dd/base 2 Pi spin;dv=2 pc pa dp/base 2 Pi spin;{h,v,dh,dv-dh}];
zoneRates[data_,t_:0,temps_:Automatic]:=Module[{phase,lead,spin,hb,cb,kh,kc,C,eta,th,tc,tr,cv=3/2,cp=5/2,vh,vc,dh,dc,p,nh,nc,Qh,Qc,Ah,Bc,source,dest,exit,hs,he,hh,hc,dp,dn,reg,Sb,Sr,Sm},
 {phase,lead,spin,hb,cb,kh,kc,C,eta,th,tc,tr}=N[Rationalize[data,0],100];If[temps=!=Automatic,{th,tc,tr}=temps];
 {vh,vc,dh,dc}=zoneGeometry[phase+spin t,lead,spin];p=1/(vh/th+vc/tc);nh=p vh/th;nc=p vc/tc;Qh=kh(hb-th);Qc=kc(cb-tc);Ah=Qh-cp p dh;Bc=Qc-cp p dc;
 Do[{source,dest}=If[sg==1,{tc,th},{th,tc}];exit=source+eta(tr-source);hs=cp source;he=cp exit;{hh,hc}=If[sg==1,{he,hs},{hs,he}];{dp,dn}=LinearSolve[{{cv vh,-hh},{cv vc,hc}},{Ah,Bc}];If[sg dn>=0,Break[]],{sg,{1,-1}}];
 reg=cp(source-exit)Abs[dn];Sb=kh(hb-th)^2/(hb th)+kc(cb-tc)^2/(cb tc);Sr=cp Abs[dn](Log[exit/source]+(source-exit)/tr);Sm=cp Abs[dn](Log[dest/exit]+exit/dest-1);
 {vh,vc,dh,dc,p,nh,nc,Qh,Qc,p(dh+dc),dn,reg,dp,th(dp/p+dh/vh-dn/nh),tc(dp/p+dc/vc+dn/nc),reg/C,Sb,Sr,Sm,Abs[dn]}];
zoneTrace[data_]:=Module[{c=Take[data,12],dt=N[Rationalize[Last[data],0],100]/512,x,fun,t,a,b,d,e,z},
 x=Join[N[Rationalize[c[[10;;12]],0],100],ConstantArray[0,9]];
 fun[t0_,x0_]:=Module[{r=zoneRates[c,t0,x0[[1;;3]]]},Join[r[[14;;16]],r[[8;;12]],r[[17;;20]]]];
 Do[t=i dt;a=fun[t,x];b=fun[t+dt/2,x+dt a/2];d=fun[t+dt/2,x+dt b/2];e=fun[t+dt,x+dt d];x+=dt(a+2 b+2 d+e)/6,{i,0,511}];x];
parse[s_]:=ToExpression[StringReplace[StringSplit[s,","],RegularExpression["[eE]([+-]?[0-9]+)"]->"*^$1"]];
tests=Flatten[Table[Map[Function[row,Module[{f=StringSplit[row,"|"],got,want},got=fn[[2]][parse[f[[1]]]];want=parse[f[[2]]];VerificationTest[Max[Abs[got-want]/Map[Max[fn[[3]],Abs[#]]&,want]]<fn[[4]],True]]],StringSplit[Import[FileNameJoin[{DirectoryName[$InputFileName],fn[[1]]}],"Text"],"\n"]],{fn,{{"pancake-gamma-two-zone-rates.txt",zoneRates,10^-10,2 10^-9},{"pancake-gamma-two-zone-traces.txt",zoneTrace,1,2 10^-6}}}]];
report=TestReport[tests];Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
