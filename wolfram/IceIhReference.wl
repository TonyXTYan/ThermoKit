(* International Association for the Properties of Water and Steam, IAPWS
   R10-06(2009) Ice Ih Eq.1, Tables1-4, and R14-08(2011) Eqs1,6,7.
   https://iapws.org/public/documents/S1atB/Ice-Rev2009.pdf
   https://iapws.org/public/documents/MdUFK/MeltSub2011.pdf
   Independent optional exact-decimal complex symbolic reference. *)
IceIhGibbs[T_,p_] := Module[{tt=27316/100,pt=611657/1000,p0=101325,x,tau,g0,s0,t1,t2,r1,r20,r21,r22,f},
 x=(p-p0)/pt;tau=T/tt;
 g0={-632020233335886/10^9,655022213658955/10^15,-189369929326131/10^22,339746123271053/10^29,-556464869058991/10^36};
 s0=-332733756492168/10^11;
 t1=(368017112855051+510878114959572 I)/10^16;
 t2=(337315741065416+335449415919309 I)/10^15;
 r1=(447050716285388+656876847463481 I)/10^13;
 r20=(-725974574329220-781008427112870 I)/10^13;
 r21=(-557107698030123+464578634580806 I)/10^19;
 r22=(234801409215913-285651142904972 I)/10^25;
 f[z_]:=(z-tau)Log[z-tau]+(z+tau)Log[z+tau]-2 z Log[z]-tau^2/z;
 Sum[g0[[j+1]] x^j,{j,0,4}]-s0 T+tt Re[r1 f[t1]+(r20+r21 x+r22 x^2) f[t2]]
 ];
IceIhStateReference[T_?NumericQ,p_?NumericQ] := Module[{x,y,g,gt,gp,gtt,gpp,gtp,h,f,u},
 If[!(100<=T<=27316/100&&0<=p<=10^8),Return[$Failed]];
 g=ComplexExpand[IceIhGibbs[x,y]];
 {g,gt,gp,gtt,gpp,gtp}=N[{g,D[g,x],D[g,y],D[g,{x,2}],D[g,{y,2}],D[g,x,y]}/.{x->T,y->p},40];
 h=g-T gt;f=g-p gp;u=h-p gp;
 <|"Gibbs"->g,"gT"->gt,"gp"->gp,"gTT"->gtt,"gTp"->gtp,"gpp"->gpp,"Entropy"->-gt,"Enthalpy"->h,"InternalEnergy"->u,"Helmholtz"->f,"Cp"->-T gtt,"Density"->1/gp|>
 ];
IceIhMelt[T_] := Module[{theta=T/(27316/100),a={119539337/100,808183159/10000,333826860/100000},b={3,103/4,415/4}},
 (611657/1000)(1+Total[MapThread[#1(1-theta^#2)&,{a,b}]])]
IceIhSub[T_] := Module[{theta=T/(27316/100),a={-212144006/10000000,273203819/10000000,-610598130/100000000},b={333333333/10^11,120666667/10^8,170333333/10^8}},
 (611657/1000) Exp[Total[MapThread[#1 theta^#2&,{a,b}]]/theta]]
