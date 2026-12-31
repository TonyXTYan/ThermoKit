# Independent 1280-bit reference. No runtime implementation imports.
using Test
setprecision(1280)
function inputs(v)
 stat=Int(v[1]);kt,c=v[2:3];levels=[(v[i],v[i+1]) for i in 4:2:length(v)];e0=minimum(first.(levels))
 stat,kt,c,levels,e0
end
function orbital(stat,x)
 z=exp(-x)
 if stat==0
  n=1/expm1(x);v=z/(-expm1(-x))^2;l=-log(-expm1(-x));s=x*n+l;hole=zero(x)
 elseif stat==1
  n=z/(1+z);hole=1/(1+z);v=n*hole;l=log1p(z);s=log1p(exp(-abs(x)))+abs(x)/(1+exp(abs(x)))
 else
  n=z;v=n;l=n;s=n*(1+x);hole=zero(x)
 end
 n,v,l,s,hole
end
function calc(v,c=nothing)
 stat,kt,coordinate,levels,e0=inputs(v);c===nothing&&(c=coordinate)
 mu=stat==0 ? -exp(c) : c
 modes=[(e,g,orbital(stat,(e-e0)/kt-mu)...) for (e,g) in levels]
 N=sum(g*n for (e,g,n,v,l,s,h) in modes)
 varN=sum(g*v for (e,g,n,v,l,s,h) in modes)
 holes=sum(g*h for (e,g,n,v,l,s,h) in modes)
 U=sum(g*n*e for (e,g,n,v,l,s,h) in modes);Ur=sum(g*n*(e-e0) for (e,g,n,v,l,s,h) in modes)
 EV=sum(g*v*e^2 for (e,g,n,v,l,s,h) in modes);ERV=sum(g*v*(e-e0)^2 for (e,g,n,v,l,s,h) in modes)
 cov=sum(g*v*(e-e0) for (e,g,n,v,l,s,h) in modes)
 center=sum(g*v*(e-e0)/kt for (e,g,n,v,l,s,h) in modes)/varN
 C=sum(g*v*((e-e0)/kt-center)^2 for (e,g,n,v,l,s,h) in modes)
 S=sum(g*s for (e,g,n,v,l,s,h) in modes);L=sum(g*l for (e,g,n,v,l,s,h) in modes)
 frac=sum(g*n for (e,g,n,v,l,s,h) in modes if e==e0)/N
 [N,log(N),holes,holes>0 ? log(holes) : zero(N),varN,log(varN),varN/kt,Ur,U,EV,ERV,cov,C,S,L,-L*kt,frac,mu]
end
function root(v)
 stat,kt,target,levels,e0=inputs(v)
 if stat==2
  return log(target/sum(g*exp(-(e-e0)/kt) for (e,g) in levels))
 end
 capacity=sum(last.(levels));holes=stat==1&&target>capacity/2;wanted=holes ? capacity-target : target
 function metric(c)
  mu=stat==0 ? -exp(c) : c
  sum(g*orbital(stat,(e-e0)/kt-mu)[holes ? 5 : 1] for (e,g) in levels)
 end
 lo,hi=stat==0 ? (BigFloat(-40),log(BigFloat(1e6))) : (BigFloat(-1e6),BigFloat(1e6))
 for _=1:220
  mid=(lo+hi)/2;r=metric(mid)-wanted
  r==0&&return mid
  if (r<0)!=(stat==0||holes);lo=mid;else;hi=mid;end
 end
 (lo+hi)/2
end
const KB=big"1.380649e-23";const HP=big"6.62607015e-34";const CL=BigFloat(299792458);const Z3=big"1.202056903159594285399738161511449990764986292340498881792271555"
function photon(v)
 T,V=v;hbar=HP/(2big(pi));u=(big(pi)^2/15)*(KB*T)^4/(hbar^3*CL^3)
 nd=(2Z3/big(pi)^2)*(KB*T)^3/(hbar^3*CL^3)
 U=u*V;N=nd*V;Cv=4U/T
 [u,u/3,U,nd,N,4U/(3T),-U/3,U/(3KB*T),Cv,CL*u/4,KB*T*T*Cv,N*big(pi)^2/(6Z3)]
end
parsevec(s)=BigFloat.(parse.(Float64,split(s,',')))
@testset "Independent grand quantum and photon equilibrium" begin
 for line in eachline(joinpath(@__DIR__,"quantum-photon-fixtures.txt"))
  kind,name,raw,expected=split(line,'|');v=parsevec(raw);ref=parsevec(expected)
  if kind=="F"
   a=calc(v)
  elseif kind=="R"
   c=root(v);a=vcat([c],calc(v,c))
  elseif kind=="P"
   a=photon(v)
  else
   t,V,F=v;ratio=(V/F)^(one(t)/3);a=[t*ratio,photon([t,V])[3]*(1-ratio)]
  end
  @test length(a)==length(ref)
  for (x,y) in zip(a,ref)
   @test isapprox(Float64(x),Float64(y);rtol=2e-10,atol=1e-322)
  end
 end
end
