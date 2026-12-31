(* Vendor source: independent exact seed replay, stored coordinate separation,
   high precision Maxwell reference. Not a many-body equilibrium sampler. *)
ClearAll[prepStep,prepBlock,prepClear,prepReference];
prepStep[s_]:=Module[{v=s,mask=2^32-1},v=BitXor[v,BitAnd[BitShiftLeft[v,13],mask]];v=BitXor[v,BitShiftRight[v,17]];BitAnd[BitXor[v,BitShiftLeft[v,5]],mask]];
prepBlock[s_]:=Module[{a=Rest[NestList[prepStep,s,4]]},{(a+1/2)/2^32,Last[a]}];
prepClear[x_,r_,y_,s_,margin_]:=Total[(Rationalize[x,0]-Rationalize[y,0])^2]>(Rationalize[r,0]+Rationalize[s,0]+Rationalize[margin,0])^2;
prepReference[box_,groups_,seed0_,attempts_,mode_,com_]:=Catch[Module[{margin=512 2.^-52 Max[box],ps={},vol={0.,0.,0.},n,m,r,t,sp,side,lo,hi,width,x,v,placed={},seed=seed0,tries=0,p,i,found,u,low,high,sigma,a,b,mass,center,energy,before,after,e0,e1,removed,drift},
 Do[{n,m,r,t,sp,side}=g;If[n>0,lo={If[mode==1&&side==1,box[[1]] .5,0.],0.,0.};hi={If[mode==1&&side==-1,box[[1]] .5,box[[1]]],box[[2]],box[[3]]};width=hi-lo;
 If[Min[width]<=2(r+margin),Throw[$Failed,"packing"]];vol[[side+2]]+=n (4 Pi/3) r^3;If[vol[[side+2]]>(Times@@width) (1+512 2.^-52),Throw[$Failed,"packing"]];
 Do[AppendTo[ps,{Length[ps]+1,m,r,t,sp,side,lo,hi}],{n}]],{g,groups}];
 x=ConstantArray[0.,{Length[ps],3}];v=x;
 Do[p=ps[[i]];found=False;Do[{u,seed}=prepBlock[seed];tries++;low=(p[[7]]+p[[3]])+margin;high=(p[[8]]-p[[3]])-margin;
 x[[i]]=low+(high-low) N[u[[1;;3]],MachinePrecision];
 If[And@@Table[p[[6]]!=ps[[j,6]]||prepClear[x[[i]],p[[3]],x[[j]],ps[[j,3]],margin],{j,placed}],AppendTo[placed,i];found=True;Break[]],{attempts}];If[!found,Throw[$Failed,"packing"]],{i,SortBy[Range[Length[ps]],{-ps[[#,3]],#}&]}];
 Do[p=ps[[i]];{u,seed}=prepBlock[seed];u=N[u,100];sigma=Sqrt[N[Rationalize[p[[4]],0]/Rationalize[p[[2]],0],100]];a=sigma Sqrt[-2 Log[u[[1]]]];b=sigma Sqrt[-2 Log[u[[3]]]];v[[i]]={a Cos[2 Pi u[[2]]],a Sin[2 Pi u[[2]]],b Cos[2 Pi u[[4]]]}, {i,Length[ps]}];
 mass=Total[If[ps=={}, {},N[Rationalize[ps[[All,2]],0],100]]];center[]:=If[mass==0,{0,0,0},Sum[N[Rationalize[ps[[j,2]],0],100] v[[j]],{j,Length[ps]}]/mass];energy[]:=Sum[N[Rationalize[ps[[j,2]],0],100] Total[v[[j]]^2]/2,{j,Length[ps]}];
 before=center[];e0=energy[];removed=If[com==1,before,{0,0,0}];If[com==1,v=(#-removed)&/@v];after=center[];e1=energy[];drift=mass Total[removed^2]/2;
 {{seed,tries,tries+Length[ps]},Flatten[x],Flatten[v],Join[before,after,{e0,e1,drift}]}],"packing"];
