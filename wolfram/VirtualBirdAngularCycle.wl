(* Independent normalized angular implicit root and thermal reference.
   Vendor source only; no real substance or apparatus model. *)
ClearAll[angularRef,angularNode,angularHybrid];
angularRef[data_]:=Module[{g,s,I0,dam,load,a,w,f,dt,A,c,G,fn,d,omega,den,center,rad,lo,hi,m,e,K,U,dK,dU,mid},
 {g,s,I0,dam,load,a,w,f,dt}=N[Rationalize[data,0],260];A=g-s f;c=dam+load;
 G[x_]:=A Sin[a+x/2] Sinc[x/2];fn[x_]:=x(1+c dt/(2 I0))-dt w+dt^2 G[x]/(2 I0);
 If[dt==0,d=0;omega=w,den=1+c dt/(2 I0);center=dt w/den;rad=dt^2 Abs[A]/(2 I0 den);lo=center-rad;hi=center+rad;Do[m=(lo+hi)/2;If[fn[m]==0,lo=hi=m;Break[],If[fn[m]>0,hi=m,lo=m]],{400}];d=(lo+hi)/2;omega=2 d/dt-w];
 e=a+d;K=I0 omega^2/2;U=g(1-Cos[e])+s f(1+Cos[e]);dK=I0(omega^2-w^2)/2;dU=A(Cos[a]-Cos[e]);mid=If[dt==0,0,d/dt];
 {e,omega,d,-A Sin[e],U,K,dK,dU,dam dt mid^2,load dt mid^2}];
angularNode[T_,A_,C_,K_,S_,t_]:=Module[{z=K t/C},T+(K(A-T)-S)t/C If[z==0,1,(1-Exp[-z])/z]];
angularHybrid[data_]:=Module[{h,b,wet,a,w,f,dt,rh,phase,ambient,ch,cb,kh,kb,evap,latent,rate,sens,g,s,I0,dam,load,tip,reset,er,wt,used,qe,ht,bt,Qh,Qb,price,capacity,work=0,paid=0,time,se,tr,h1,b1,wk,e,omega,d,torque,U,K,dK,dU,D,W,release=0,event=0},
 {h,b,wet,a,w,f,dt,rh,phase}=N[Rationalize[data,0],260];
 {ambient,ch,cb,kh,kb,evap,latent,rate,sens,g,s,I0,dam,load,tip,reset}=N[Rationalize[{1.,1.,2.,.8,1.,.18,2.,3.,2.,.025,.08,.1,.025,.01,1.1,.2},0],260];
 er=evap(1-rh);wt=If[er==0,0,Min[dt,wet/er]];used=er wt;qe=latent used;
 ht=angularNode[h,ambient,ch,kh,latent er,wt];ht=angularNode[ht,ambient,ch,kh,0,dt-wt];bt=angularNode[b,ambient,cb,kb,0,dt];Qh=ch(ht-h)+qe;Qb=cb(bt-b);
 price=2 s Cos[a/2]^2;capacity=price(1-f);
 If[phase==0&&capacity>0&&bt>ht,time=dt;Do[se=ch cb/(ch+cb) Log[bt/ht];tr=se(1-Exp[-rate time sens (bt-ht)]);h1=ht Exp[tr/ch];b1=bt Exp[-tr/cb];wk=-ch(h1-ht)-cb(b1-bt);
 If[wk<=capacity,If[wk>0,ht=h1;bt=b1;f+=wk/price;work=paid=wk];Break[]];time*=N[Rationalize[.9,0],260]capacity/wk,{16}]];
 {e,omega,d,torque,U,K,dK,dU,D,W}=angularRef[{g,s,I0,dam,load,a,w,f,dt}];
 If[phase==0&&Abs[e]>=tip,release=2 s f Cos[e/2]^2;f=0;phase=1;event=1,If[phase==1&&(Abs[e]<=reset||a e<=0),phase=0;event=2]];
 {ht,bt,wet-used,e,omega,f,phase,event,Qh,Qb,qe,work,paid,D,W,release}];
