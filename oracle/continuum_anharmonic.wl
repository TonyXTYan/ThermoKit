(* Vendor Wolfram source reference; direct signed-domain high-precision quadrature. *)
ClearAll[continuumReference];
continuumReference[aa_,bb_,cc_,tt_] := Module[{a,b,c,t,l,A,B,C,u,r,z,m,m2,e,e2,ye},
 {a,b,c,t}=SetPrecision[{aa,bb,cc,tt},90];
 If[!(a>0&&c>0&&t>0&&9 b^2<32 a c),Return[$Failed]];
 l=Min[Sqrt[t/a],(t/c)^(1/4)];{A,B,C}={a l^2/t,b l^3/t,c l^4/t};
 u[x_?NumericQ]:=A x^2+B x^3+C x^4;
 r[k_,j_]:=NIntegrate[x^k u[x]^j Exp[-u[x]],{x,-48,-8,-2,0,2,8,48},WorkingPrecision->80,AccuracyGoal->60,PrecisionGoal->55];
 {z,m,m2,e,e2,ye}={r[0,0],r[1,0],r[2,0],r[0,1],r[0,2],r[1,1]};
 {m,m2,e,e2,ye}={m,m2,e,e2,ye}/z;
 If[b==0,m=0;ye=0];
 {l,z,Log[l z],l m,l^2(m2-m^2),e,e2-e^2,l(ye-m e)/t}
];
rows=Import[FileNameJoin[{DirectoryName[$InputFileName],"continuum-anharmonic-fixtures.txt"}],"CSV"];
report=TestReport[Map[Function[row,VerificationTest[
 And@@MapThread[Abs[#1-#2]<=10^-8 Max[Abs[#2],10^-75]&, {continuumReference@@Take[row,4],Drop[row,4]}], True]],rows]];
Print[report];If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
