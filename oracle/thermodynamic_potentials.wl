(* Independent exact-symbolic reference, no dependency on JS/Rust.
   Wolfram runtime not executed locally; run wolframscript -file ... *)
ClearAll[t, v, n, c, t0, v0, s0, s, p, x, w, a, b, zA, zB, na, nb, z, m];
assume = t > 0 && v > 0 && n > 0 && c > 0 && t0 > 0 && v0 > 0 &&
  p > 0 && 0 < x < 1 && Element[{s, s0, w, a, b}, Reals];
entropy = s0 + c Log[t/t0] + Log[v/(n v0)];
tSV = t0 Exp[(s/n-s0-Log[v/(n v0)])/c];
tSP = t0 Exp[(s/n-s0-Log[t0/(p v0)])/(c+1)];
u = c n tSV; h = (c+1)n tSP;
f = n t (c-entropy);
g = n t (c+1-s0-(c+1)Log[t/t0]-Log[t0/(p v0)]);
mix = x a+(1-x)b+t(x Log[x]+(1-x)Log[1-x])+w x(1-x);
ma = a+t Log[x]+w(1-x)^2; mb = b+t Log[1-x]+w x^2;
check[expr_] := FullSimplify[expr, Assumptions -> assume];
hessian[expr_, vars_] := Table[D[expr, vars[[i]], vars[[j]]], {i, Length[vars]}, {j, Length[vars]}];
report = TestReport[{
 VerificationTest[check[D[u,s]==tSV],True],
 VerificationTest[check[D[u,v]==-n tSV/v],True],
 VerificationTest[check[D[u,n]==(c+1-s/n)tSV],True],
 VerificationTest[check[D[h,p]==n tSP/p],True],
 VerificationTest[check[D[f,t]==-n entropy],True],
 VerificationTest[check[D[g,p]==n t/p],True],
 VerificationTest[check[hessian[u,{s,v,n}]==Transpose[hessian[u,{s,v,n}]]],True],
 VerificationTest[check[mix+(1-x)D[mix,x]==ma],True],
 VerificationTest[check[mix-x D[mix,x]==mb],True],
 VerificationTest[check[D[mix,{x,2}]==t/(x(1-x))-2w],True],
 VerificationTest[FullSimplify[(zA^(na+1)zB^nb/((na+1)! nb!))/(zA^na zB^nb/(na! nb!))==zA/(na+1),
   Assumptions -> zA>0 && zB>0 && Element[{na,nb}, Integers] && na>=0 && nb>=0],True],
 VerificationTest[FullSimplify[z D[Log[(1+z)^m],z]==m z/(1+z),Assumptions -> z>0 && m>0],True]
}];
Print[report]; If[!TrueQ[report["ReportSucceeded"]], Exit[1]];
