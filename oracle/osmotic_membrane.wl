(* Exact symbolic osmotic reference. Runtime not available locally. *)
ClearAll[q, l, r, a, b, rt, kl, kr, ext, gain, star, z, i, n, v];
d = ext+kl(l-q)-kr(r+q)-rt(a/(l-q)-b/(r+q));
phi = -ext q+(kl(l-q)^2+kr(r+q)^2)/2-rt(a Log[l-q]+b Log[r+q]);
assume = -r<q<l && kl>=0 && kr>=0 && a>=0 && b>=0 && rt>0 && gain>=0;
lin = (z+gain kl star)/(1+gain kl);
report = TestReport[{
 VerificationTest[FullSimplify[D[phi,q]==-d,Assumptions->assume],True],
 VerificationTest[FullSimplify[D[d,q]==-(kl+kr+rt(a/(l-q)^2+b/(r+q)^2)),Assumptions->assume],True],
 VerificationTest[FullSimplify[(l-q)+(r+q)==l+r],True],
 VerificationTest[FullSimplify[rt i n/v==i(rt n/v),Assumptions->v>0],True],
 VerificationTest[FullSimplify[D[d,q]<=0,Assumptions->assume],True],
 VerificationTest[FullSimplify[D[q-gain d,q]>0,Assumptions->assume],True],
 VerificationTest[FullSimplify[lin-z==gain kl(star-lin),Assumptions->gain>=0&&kl>=0],True],
 VerificationTest[FullSimplify[lin-star==(z-star)/(1+gain kl),Assumptions->gain>=0&&kl>=0],True]
}];
Print[report]; If[!TrueQ[report["ReportSucceeded"]],Exit[1]];
