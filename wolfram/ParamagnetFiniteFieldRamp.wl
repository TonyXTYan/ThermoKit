(* Independent high precision absolute-coordinate interpolated panel reference.
   Input: {x0,x1,relaxation,m0,spins,kT,panels}. *)
ClearAll[ParamagnetFiniteFieldRampReference];
ParamagnetFiniteFieldRampReference[row_List] := Module[
 {x0,x1,z,m,n,kt,p,dx,h,a,b,c,r,avg,q0,q1,delta,offset,u,w,q,h2,ent,scale},
 If[Length[row]!=7||!VectorQ[row,NumericQ],Return[$Failed]];
 {x0,x1,z,m,n,kt,p}=N[Map[Rationalize[#,0]&,row],100];
 If[!TrueQ[-8<=x0<=8&&-8<=x1<=8&&0<=z<=10^4&&-1<=m<=1&&1<=n<=1024&&n==Round[n]&&10^-30<=kt<=10^30&&1<=p<=4096&&p==Round[p]],Return[$Failed]];
 If[AnyTrue[{x0,x1,z,m},Function[x,x!=0&&Abs[x]<10^-30]],Return[$Failed]];
 p=If[x0==x1||z==0,1,Round[p]];dx=x1-x0;r=m;avg=m;
 If[z!=0,
 h=z/p;a=1-Exp[-h];b=1-a/h;c=1/2-b/h;avg=0;q0=Tanh[x0];
 Do[q1=Tanh[x0+dx j/p];avg+=((1-b)r+(b-c)q0+c q1)/p;
    r=(1-a)r+(a-b)q0+b q1;q0=q1,{j,1,p}]];
 delta=r-m;offset=avg-m;u=-(dx m+x1 delta);w=-dx avg;q=-x1 delta+dx offset;scale=n kt;
 h2[t_]:=If[t==0,0,-t Log[t]-(1-t)Log[1-t]];
 ent[t_]:=h2[(1-Abs[t])/2];
 {r,delta,avg,offset,scale u,scale w,scale q,scale(Log[Cosh[x0]]-Log[Cosh[x1]]),ent[r]-ent[m]-q}
]
