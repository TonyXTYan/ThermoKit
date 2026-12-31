(* Independent Wolfram Language absolute-state exact/multiprecision reference.
   Input order: n,V0,V1,Tg,Tw,Ta,Cw,Kg,Kb,dt; SI. *)
ClearAll[FiniteCapacityPistonWallReference];
FiniteCapacityPistonWallReference[p_List] := Module[
 {n,v0,v1,tg,tw,ta,cw,kg,kb,dt,cg,a,g,w,b,m,t1,w1,d,ag,aw,q,qb,work,sg,sw,sb,r},
 If[Length[p]!=10 || !VectorQ[p,NumericQ],Return[$Failed]];
 {n,v0,v1,tg,tw,ta,cw,kg,kb,dt}=N[Map[Rationalize[#,0]&,p],100];
 r=N[Rationalize[8.31446261815324,0],100];
 If[!TrueQ[And@@MapThread[LessEqual,{N[{1/10^6,1/10^9,1/10^9,1/100,1/100,1/100,1/10^6,0,0,0},100],{n,v0,v1,tg,tw,ta,cw,kg,kb,dt},N[{10^6,10^9,10^9,10^6,10^6,10^6,10^12,10^12,10^12,10^6},100]}]],Return[$Failed]];
 If[AnyTrue[{n,v0,v1,tg,tw,ta,cw,kg,kb,dt},Function[x,x!=0&&Abs[x]<10^-100]],Return[$Failed]];
 cg=3 n r/2;a=Log[v1/v0];g=kg dt/cg;w=kg dt/cw;b=kb dt/cw;
 If[Abs[a]>10 || Max[g,w,b]>128 || AnyTrue[{g,w,b},Function[x,x!=0&&x<10^-100]] || (dt==0 && v0!=v1),Return[$Failed]];
 m={{-2 a/3-g,g,0,0,0},{w,-w-b,b,0,0},{0,0,0,0,0},{1,0,0,0,0},{0,1,0,0,0}};
 {t1,w1,d,ag,aw}=MatrixExp[m].{tg,tw,ta,0,0};
 q=kg dt (aw-ag);qb=kb dt (ta-aw);work=n r a ag;
 sg=If[kg==0,0,cg Log[t1/tg]+n r a];sw=cw Log[w1/tw];sb=-qb/ta;
 {t1,w1,ag,aw,t1-tg,w1-tw,work,q,qb,cg(t1-tg),cw(w1-tw),sg,sw,sb,sg+sw+sb}
]
