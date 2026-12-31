(* Independent exact symbolic/analytic virtual reference; normalized units. *)
ClearAll[VirtualBirdReferenceThermal,VirtualBirdReferenceDrive,VirtualBirdReferenceEvent];
VirtualBirdReferenceThermal[t0_,a_,c_,k_,sink_,t_] := Module[{d,z,te,it,ivt,se},
 If[k==0,Return[{t0-sink t/c,-sink t/c,0,sink t,0}]];
 z=k t/c;te=a-sink/k;d=(te-t0)(1-Exp[-z]);
 it=te t+(t0-te)(1-Exp[-z]) c/k;
 ivt=If[te==0,(Exp[z]-1)c/(k t0),Log[1+te/t0(Exp[z]-1)]c/(k te)];
 se=k(a ivt-2t+it/a);
 {t0+d,d,c d+sink t,sink t,se}
];
VirtualBirdReferenceDrive[h_,b_,ch_,cb_,r_,s_,t_] := Module[{q,hn,bn},
 If[b<=h||r==0||s==0||t==0,Return[{h,b,0,0}]];
 q=ch cb/(ch+cb) Log[b/h] (1-Exp[-r t s (b-h)]);
 hn=h Exp[q/ch];bn=b Exp[-q/cb];
 {hn,bn,ch(h-hn)+cb(b-bn),q}
];
VirtualBirdReferenceEvent[old_,work_,tip_,damp_] := With[{raised=old+work},
 If[raised>=tip,{0,raised(1-damp),raised damp,"tipped"},{raised,0,0,"upright"}]
];
