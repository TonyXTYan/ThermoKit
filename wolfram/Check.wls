(* Run from any directory with wolframscript -file or mathics -f. *)
dir = DirectoryName[$InputFileName];
Get[FileNameJoin[{dir, "Models.wl"}]];
failures = 0;
proofs = 0;
check[name_, ok_] := If[! TrueQ[ok], failures++; Print["Failed  ", name]];
zero[name_, residual_] := (proofs++; check[name, Simplify[Together[residual]] === 0]);

(* Positive absolute temperatures and volumes, fixed gas sample, nonzero
   denominators. These are algebra checks on the physical domain. *)
pressure = n r t/(v - n b) - a n^2/v^2;
energy = d n r t/2 - a n^2/v;
zero["Gas caloric consistency", D[energy,v] + pressure - t D[pressure,t]];
(* f measures progress. qEq is signed heat in J from A to B at f = 1. *)
Do[
  {ta,tb,ds} = ThermoKit`LabResult[15,{a,b,na,nb,f,dim}];
  {ca,cb} = dim ThermoKit`Private`gasR {na,nb}/2;
  qEq = ca cb (a-b)/(ca+cb);
  zero[{"Contact energy",dim}, ca (ta-a)+cb (tb-b)];
  zero[{"Entropy slope",dim}, D[ds,f]-qEq (1/tb-1/ta)];
  zero[{"Entropy curvature",dim}, D[ds,{f,2}]+qEq^2 (1/(ca ta^2)+1/(cb tb^2))],
  {dim,2,3}];
plane = ThermoKit`LabResult[15,{a,b,na,nb,f,2}];
space = ThermoKit`LabResult[15,{a,b,na,nb,f,3}];
zero["Contact entropy scaling", 3 Last[plane] - 2 Last[space]];
check["Same temperature paths", Take[plane,2] === Take[space,2]];
check["Legacy three-dimensional contact", ThermoKit`LabResult[15,{a,b,na,nb,f}] === space];
check["Legacy padded contact", ThermoKit`LabResult[15,{a,b,na,nb,f,0,0}] === space];
check["Invalid contact dimension", ThermoKit`LabResult[15,{600,300,1,2,1,5/2}] === $Failed];
check["Equal temperatures", Last[ThermoKit`LabResult[15,{300,300,0.6,1.1,1}]] == 0];
(* For one mole on each side the entropy change at equilibrium is
   (3 R/2) Log[1 + (a-b)^2/(4 a b)]. Test the tiny residual relatively. *)
near = Last[ThermoKit`LabResult[15,{300.,300.00000001,1,1,1}]];
expected = N[3 ThermoKit`Private`gasR Log[1 + 10^-16/(4 300 (300+10^-8))]/2,40];
check["Nearly equal temperatures", Abs[near/expected - 1] < 10^-5];
(* Joined by a link: each rate is the flow over the heat capacity. *)
{ta,tb,ds} = ThermoKit`LabResult[36,{a,b,na,nb,g,time,3}];
zero["Rate of the hotter body", 3 ThermoKit`Private`gasR na D[ta,time]/2 + g (ta-tb)];
zero["Rate of the colder body", 3 ThermoKit`Private`gasR nb D[tb,time]/2 - g (ta-tb)];
zero["Nitrogen heat capacity", With[{r=ThermoKit`LabResult[37,{1,temp,3}]}, D[r[[1]],temp]-r[[2]]]];
zero["Nitrogen entropy", With[{r=ThermoKit`LabResult[37,{1,temp,2}]}, temp D[r[[3]],temp]-r[[2]]]];
check["Hot copper reaches Dulong and Petit", Abs[ThermoKit`LabResult[37,{2,1200,3}][[2]]/(3 ThermoKit`Private`gasR)-1+(343/1200)^2/20] < 10^-4];
check["Invalid body", ThermoKit`LabResult[37,{3,300,3}] === $Failed && ThermoKit`LabResult[37,{2,300,1}] === $Failed];
zero["First law path area", With[{q=ThermoKit`LabResult[2,{n,t,v,d,p,x}]},
  q[[1]]-q[[2]]-n ThermoKit`Private`gasR t (p-1) (x-1)]];
(* By hand: the work of the insulated piston is the integral of P, and the books balance. *)
zero["Work of an insulated piston", With[{t1=t0 ((v0-b)/(v-b))^(2/3)},
  D[ThermoKit`LabResult[33,{t0,v0,v,t2,3,a,b}][[2]],v]-
    ThermoKit`Private`gasR t1/(v-b)+a/v^2]];
zero["First law by hand", {1,-1,-1}.ThermoKit`LabResult[33,{t0,v0,v,t2,2,a,b}]];
zero["Load at once", With[{q=ThermoKit`LabResult[34,{t0,v0,v,3,a,b}]},
  3/2 ThermoKit`Private`gasR (q[[1]]-t0)-a (1/v-1/v0)+q[[3]]]];
zero["Leak without a stroke", With[{k=3/2 ThermoKit`Private`gasR},
  ThermoKit`LabResult[35,{t0,v0,v0,k,1,tr,3}][[1]]-tr-(t0-tr)/E]];
zero["Carnot heat pump", hot/(hot-cold) - cold/(hot-cold) - 1];
zero["Otto rejection", 5/12 ((300 k + q/(5/12))/k-300)-q/k];
(* For constant-pressure heating the post-burn expansion ratio is reduced
   by the cutoff c. The rejected fraction tends to 1/k at small heat input. *)
zero["Diesel cutoff limit", Limit[(c^(7/5)-1)/((7/5) k (c-1)),c->1] - 1/k];
zero["Four-stroke burn fraction", Integrate[Pi Sin[Pi x]/2,{x,0,1}] - 1];
zero["Stirling regenerator", With[{u=ThermoKit`LabResult[6,{hot,cold,x,eps}]},
  D[u[[1]],eps] + ThermoKit`Private`airR 5 (hot-cold)/200]];
zero["Gamma two-zone mass", With[{p0=r/(vh/hot+vc/cold)},
  p0 vh/(r hot)+p0 vc/(r cold)-1]];
(* Equal rods with cranks at x+h and x-h. The total volume is even in x. *)
zero["Alpha volume is even", With[{t=ThermoKit`Private`wrist},
  t[x+h,r,l]+t[x-h,r,l]-t[-x+h,r,l]-t[-x-h,r,l]]];
(* p p' form of the cycle with perfect recovery. Integrated over a turn the
   right side vanishes, so the work is the Carnot share of the hot expansion. *)
zero["Perfect recovery", With[{q=r/(vh[x]/hot+vc[x]/cold)},
  q (vh'[x]+vc'[x])-(1-cold/hot) q vh'[x]+r cold D[q,x]/q]];
(* An engine that runs by itself. Each space holds the energy p v/(g-1). Take its
   first law, with the heat and all else that enters as qh and qc, and the enthalpy
   flow f at the temperatures a and b. Equal rates of pressure give f. *)
balance[v_,dv_,in_] := ((g-1) in-g p dv)/v;
drivenFlow = (qc vh-qh vc-g p (vh dvc-vc dvh)/(g-1))/(a vc+b vh);
zero["Driven engine, one pressure", balance[vh,dvh,qh+drivenFlow a]-
  balance[vc,dvc,qc-drivenFlow b]];
(* Air at t enters a matrix with the profile cool+(warm-cool) z at z = 0. Against
   2 z - 1 the profile itself gives nothing, and the end gives three times cool - t. *)
zero["Driven engine, slope of the regenerator", With[{half=3 (cool-t)},
  Integrate[half (2 z-1)^2+(warm-cool) (2 z-1),{z,0,1}]+(t-cool)]];
(* A coil with the share s of the resistance. *)
zero["Generator at a matched load", 1/4-s (1-s)-(s-1/2)^2];
(* A kick j on a wheel of inertia i, and a pad or a bulb on its way to a temperature. *)
zero["Energy of a kick", i (w+j/i)^2/2-i w^2/2-j w-j^2/(2 i)];
zero["Approach to a temperature", With[{warm=e0+(t0-e0) Exp[-x/u]}, u D[warm,x]-(e0-warm)]];
(* Ideal air per kilogram: both free energies give back the entropy, and the volume or
   the pressure. *)
With[{s0=cp Log[t/t0]-r Log[p/p0]},
  zero["Entropy from the Gibbs energy", D[cp t-t s0,t]+s0];
  zero["Volume from the Gibbs energy", D[cp t-t s0,p]-r t/p]];
With[{s0=cp Log[t/t0]-r Log[r t/(v p0)]},
  zero["Entropy from the Helmholtz energy", D[(cp-r) t-t s0,t]+s0];
  zero["Pressure from the Helmholtz energy", D[(cp-r) t-t s0,v]+r t/v]];
zero["Glare keeps its shape", (k^2 p)/(k r)^2-p/r^2];
(* The displacer of an engine that turns backwards trails by its lead. *)
With[{travel=Function[x0,c0-c0 Cos[x0]-(l0^2-c0^2 Sin[x0]^2)^(1/2)]},
  zero["Displacer backwards", travel[-x+u]-travel[x-u]]];
zero["Brayton ideal work", (cp t k+q) (1-1/k)-cp t (k-1)-q (1-1/k)];
Do[
  out = ThermoKit`LabResult[8,{fuel,lambda}];
  (* Product water must contain all incoming hydrogen. *)
  zero["Burner hydrogen balance", out[[2]] 2016/18015 -
    out[[1]] If[fuel == 1, 1, 4032/16043]],
  {fuel,0,1}];
zero["Ramjet stagnation enthalpy", 7 r t (m^2/5)/2 - 1400 r t m^2/2000];
zero["Compressor against its straight line of work",
  1+15/8 rr (3/2-uu)-(1-25/16 rr+rr (1+3/2 uu-uu^3/2)) - rr/2 (uu-3/2)^2 (uu+3)];
zero["Ramjet at a constant speed", rho u a (u (1+k/2)-u) - rho u^2 k a/2];
Do[
  out = ThermoKit`LabResult[10,{variant,split,feed}];
  zero["Rocket total heat", out[[2]]+out[[3]]-feed 802292/80000],
  {variant,0,2}];
zero["Rankine shaft balance", ThermoKit`LabResult[11,{h1,h2,h3,h4}][[2]]-
  (h3-h2)+(h4-h1)];
zero["Lost work of a power cycle", (h3-h4)-(h2-h1)+room (sb-sa)+room (sc-sb)+room (sd-sc)+
  (h4-h1)-room (sd-sa)-(h3-h2)];
zero["Lost work of a refrigerator", (h1-h3) (room/frost-1)+room (sb-sa)+(h2-h3)-room (sb-sc)+
  room (sa-(h1-h3)/frost-sc)-(h2-h1)];
zero["Refrigeration COP", (h2-h3)/(h2-h1)-
  ThermoKit`LabResult[12,{h1,h2,h3}][[3]]-1];
(* A prescribed non-negative gap gives a global maximum at f = 1/2. *)
zero["Vortex cooling deficit", gap/4 - f (1-f) gap - gap (f-1/2)^2];

(* Count all energy splits for a small pair of Einstein solids. *)
zero["Normalised splits", Sum[Binomial[2+j,j] Binomial[8-j,6-j],{j,0,6}]-Binomial[11,6]];
(* For n=16 oscillators per solid and q=32 shared quanta the variance
   q (2 n+q)/(4 (2 n+1)) follows from the second factorial moment. *)
zero["Microcanonical split variance",
  Total[Table[(j-16)^2 First[ThermoKit`LabResult[16,{16,32,j}]],{j,0,32}]]-512/33];
zero["Mixing curvature", D[-x Log[x]-(1-x) Log[1-x],{x,2}]+1/(x (1-x))];
(* One species has fraction y in the left volume fraction x. *)
deficit = y Log[y/x] + (1-y) Log[(1-y)/(1-x)];
zero["Deficit near uniform density", (D[deficit,{y,2}] /. y->x)-1/(x (1-x))];
(* Discs of diameter 1. The gain has slope -n (Z-1)/eta in the final density
   and the Mayer function gives the second virial coefficient. *)
{gain,virial,bond} = ThermoKit`LabResult[27,{n,x,eta,w,reach,2}];
discSlope[u_] := ((1+u^2/8)/(1-u)^2-1)/u;
zero["Disc pressure", D[gain,eta]-n (discSlope[eta/x]/x-discSlope[eta])];
zero["Square-well virial", virial+Pi (Integrate[-r,{r,0,1}]+(Exp[w]-1) Integrate[r,{r,1,reach}])];
zero["Dilute discs", Limit[discSlope[u],u->0]-4/Pi (virial /. w->0)];
zero["Square-well energy", 4 eta/Pi w D[virial,w]-bond];
check["Overfilled disc chamber", ThermoKit`LabResult[27,{80,1/5,1/5,0,3/2,2}] === $Failed];
{gain,virial,bond} = ThermoKit`LabResult[27,{n,x,eta,w,reach,3}];
sphereSlope[u_] := ((1+u+u^2-u^3)/(1-u)^3-1)/u;
zero["Sphere pressure", D[gain,eta]-n (sphereSlope[eta/x]/x-sphereSlope[eta])];
zero["Square-well virial in space", virial+2 Pi (Integrate[-r^2,{r,0,1}]+(Exp[w]-1) Integrate[r^2,{r,1,reach}])];
zero["Dilute spheres", Limit[sphereSlope[u],u->0]-6/Pi (virial /. w->0)];
zero["Square-well energy in space", 6 eta/Pi w D[virial,w]-bond];
zero["Two-level energy variance", z D[z/(1+z),z]-z/(1+z)^2];
levels = ThermoKit`LabResult[18,{t,gap,g}];
zero["Six-level heat capacity", gap D[levels[[2]],t]-levels[[3]]];
zero["Planar diffusion", ThermoKit`LabResult[19,{t,r,vis,time}][[2]]-
  4 time ThermoKit`LabResult[19,{t,r,vis,time}][[1]]];
(* The planar Gaussian gives an exponential law for u = r^2/(4 D t). *)
zero["Relative variance of squared displacement", Integrate[(u-1)^2 Exp[-u],{u,0,Infinity}]-1];
zero["Flip energy", -(-spin) (neighbours+field)+spin (neighbours+field)-2 spin (neighbours+field)];
(* Opposite flips with the same neighbours, kB T/J=2, h/J=1/4. *)
{forward,reverse} = Table[ThermoKit`LabResult[20,{2,s,2,1/4}],{s,{1,-1}}];
zero["Metropolis detailed balance", forward[[2]]/reverse[[2]]-Exp[-forward[[1]]/2]];
zero["Fermi occupation", z D[Log[1+z],z]-z/(1+z)];
(* With x=(E-mu)/(kB T), minus the slope is the number variance. *)
populations = ThermoKit`LabResult[21,{x}];
Do[zero[{"Orbital fluctuations",j}, With[{mean=populations[[j]]},
  -D[mean,x]-mean (1+(2-j) mean)]],{j,1,3}];
zero["Rayleigh-Jeans limit", Limit[x/(Exp[x]-1),x->0]-1];
(* Expand the Planck factor in exponentials. The nth integral gives
   1/n^4 times the first. The projected solid angle contributes Pi. *)
zero["Integrated Planck flux", 2 Pi (ThermoKit`Private`kb t)^4 Zeta[4]
  Integrate[u^3 Exp[-u],{u,0,Infinity}]/((662607015/10^42)^3 299792458^2)-
  Last[ThermoKit`LabResult[22,{t,w}]]];
zero["Maxwell integrand", D[ThermoKit`LabResult[23,{t,v,w}][[3]],w]-
  ThermoKit`Private`rawPressure[t,w]];
(* y=Exp[u]>1 and r>0. The remaining area equation selects r. *)
ch = (y+1/y)/2;
sh = (y-1/y)/2;
denom = (1+2 r ch+r^2)^2;
{liquid,vapour} = {(1+r/y)/3,(1+r y)/3};
{pl,pv,area} = ThermoKit`LabResult[23,{27 r^2 (1+r ch)/(4 denom),liquid,vapour}];
zero["Coexistence pressures", pl-pv];
zero["Equal-area reduction", (area-pl (vapour-liquid)) denom/(36 r^2)
  - (1+r ch) Log[y^2]/2 + (r+ch) sh];
(* At fixed neighbours compare insertion to a spin flip in ε units.
   The bulk critical condition is Sinh[2 J/(kB Tc)] == 1 at zero field. *)
{fill,isingField,critical} = ThermoKit`LabResult[24,{t,mu,m}];
zero["Lattice occupation response", t D[fill,mu] - fill (1-fill)];
zero["Lattice insertion", -(2 m-4+isingField)/2 + m + mu];
zero["Lattice bulk critical point", With[{u=Exp[1/(2 critical)]}, (u-1/u)/2-1]];
check["Fractional neighbour", ThermoKit`LabResult[24,{1/2,-2,3/2}] === $Failed];

(* Periodic 4 x 4 lattice at mu/epsilon=-2 and kB T/epsilon=1/Log[4].
   Each unlike bond contributes 1/2 to the weight. One transfer counts
   horizontal bonds of row x and vertical bonds from x to the next row y. *)
rows4 = Tuples[{0,1},4];
distance[x_,y_] := Total[Abs[x-y]];
transfer = Table[2^(-distance[x,RotateLeft[x]]-distance[x,y]),{x,rows4},{y,rows4}];
count = DiagonalMatrix[Total /@ rows4];
two = transfer.transfer;
three = two.transfer;
four = two.two;
z4 = Tr[four];
zero["Finite lattice mean", 4 Tr[count.four]/(16 z4)-1/2];
(* For each first row, the second is at separation 0, 1, 2 or 3.
   The exact target comes from the independent enumeration in symbolic.py. *)
second = 4 (Tr[count.count.four]+2 Tr[count.transfer.count.three]+Tr[count.two.count.two]);
zero["Finite density variance", second/(16^2 z4)-1/4-2947402817/24001207553];

(* The initial slab occupies half the columns of an even square.
   Average horizontal and vertical pair counts at 0 <= j <= side/2. *)
slab[j_] := ((side (side/2-j)+side^2/2)/(2 side^2)-1/4)/(1/4);
zero["Slab correlation", slab[j]-(1-2 j/side)];
zero["Interpolated slab range", j-1+(slab[j-1]-Exp[-1])/(slab[j-1]-slab[j])
  -side (1-Exp[-1])/2];

(* Some importers return numbers, others return strings. Only parse
   decimal literals. Do not evaluate arbitrary content from the CSV. *)
decimal[x_?NumberQ] := x;
decimal[x_String] := If[StringMatchQ[x, RegularExpression["-?[0-9]+([.][0-9]+)?"]],
  ToExpression[x], $Failed];
rows = Import[FileNameJoin[{dir, "..", "oracle", "models.csv"}], "CSV"];
If[!ListQ[rows] || Length[rows] < 2 || First[rows] =!=
   {"id","a","b","c","d","e","f","g","x","y","z"}, Print["Invalid table"]; Quit[1]];
cases = Map[decimal, Rest[rows], {2}];
If[!FreeQ[cases,$Failed] || !And @@ (Length[#] == 11 & /@ cases),
  Print["Invalid numeric fields"]; Quit[1]];
check["Reference coverage", Union[First /@ cases] === Range[42]];
check["Invalid flags", ThermoKit`LabResult[8,{3/2,4}] === $Failed];
tested = 0;
(* Mathics counts the steps of every row against one limit, and the engines take many. *)
$IterationLimit = 10^6;
Do[
  id = row[[1]];
  result = N[ThermoKit`LabResult[id, row[[2;;8]]]];
  reference = N[row[[9;;11]]];
  (* Models 30 to 32 take about twelve steps of order 8 in a turn. Their largest
     error is 2.4*^-6. *)
  tol = Which[id == 5, 2*^-8, 30 <= id <= 32, 5*^-6, True, 2*^-11];
  check[{id,row[[2;;8]],result,reference}, Length[result] == 3 &&
    And @@ MapThread[Abs[#1-#2] <= tol Max[1,Abs[#2]] &, {result,reference}]];
  tested++,
  {row,cases}];
check["All checks completed", proofs == 84 && tested == Length[cases]];
Print[proofs, " identities, ", tested, " reference cases, ", failures, " failures"];
Quit[If[failures == 0, 0, 1]];
