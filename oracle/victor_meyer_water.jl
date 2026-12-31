# Independent 384-bit reference. IAPWS SR1-86(1992) equations1–3.
using Test
setprecision(384)
const R=BigFloat(Float64(6.02214076e23*1.380649e-23))
const TC=BigFloat(Float64(647.096));const TT=BigFloat(Float64(273.16));const PC=BigFloat(22064000);const RHOC=BigFloat(322)
const A=BigFloat[big"-7.85951783",big"1.84408259",big"-11.7866497",big"22.6807411",big"-15.9618719",big"1.80122502"]
const AP=BigFloat[1,big"1.5",3,big"3.5",4,big"7.5"]
const B=BigFloat[big"1.99274064",big"1.09965342",big"-.510839303",big"-1.75493479",big"-45.5170352",big"-674694.450"]
const BP=BigFloat.([1,2,5,16,43,110])./3
const C=BigFloat[big"-2.03150240",big"-2.68302940",big"-5.38626492",big"-17.2991605",big"-44.7586581",big"-63.9201063"]
const CP=BigFloat.([2,4,8,18,37,71])./6
function water(T)
 tau=(TC-T)/TC;f=sum(a*tau^p for(a,p) in zip(A,AP));df=sum(a*p*tau^(p-1) for(a,p) in zip(A,AP));lp=TC*f/T
 p=PC*exp(lp);dl=-TC*f/T^2-df/T;dp=p*dl
 ld=RHOC*(1+sum(b*tau^q for(b,q) in zip(B,BP)));vd=RHOC*exp(sum(c*tau^q for(c,q) in zip(C,CP)));dv=1/vd-1/ld
 [tau,p,lp,PC-p,dp,dl,ld,vd,1/ld,1/vd,dv,dp*dv,T*dp*dv]
end
function pressure(p)
 wet,T,P,h,rho,g=p[1:6];head=rho*g*h;gas=P+head;wat=wet==1 ? water(T)[2] : zero(T);der=wet==1 ? water(T)[5] : zero(T)
 [head,gas,wat,gas-wat,der]
end
function forward(p)
 wet,T,P,h,rho,g,m,H,Hp,fv,fc,M=p;w=pressure(p);head,gas,waterP,dry,der=w
 n=m/M;vap=n*fv;rec=vap*fc;V=rec*R*T/dry
 vcat(w,[n,vap,rec,n-vap,vap-rec,vap*R*H/Hp,V,V*waterP/(R*T),fv*fc==0 ? zero(M) : M/(fv*fc),fv*fc==0 ? zero(M) : M])
end
function uncertainty(p)
 wet,T,P,h,rho,g,m,H,Hp,fv,fc,V=p[1:12];sig=p[13:end];head,gas,w,dry,der=pressure(p);n=dry*V/(R*T);M=m*fv*fc/n
 grad=[1/m,-1/V,1/T+der/dry,-1/dry,-rho*g/dry,-g*h/dry,-rho*h/dry,1/fv,1/fc,wet==1 ? 1/dry : zero(T)]
 terms=grad.*sig;rel=sqrt(sum(terms.^2));dp=sqrt(sig[4]^2+(rho*g*sig[5])^2+(g*h*sig[6])^2+(rho*h*sig[7])^2+(der*sig[3])^2+sig[10]^2)
 vcat([M,M/(fv*fc),n,rel,M*rel,dp],grad,terms)
end
function inverse(p)
 lo=TT;hi=TC
 for _=1:180
  mid=(lo+hi)/2
  if water(mid)[2]<p;lo=mid;else;hi=mid;end
 end
 (lo+hi)/2
end
parsevec(s)=BigFloat.(parse.(Float64,split(s,',')))
@testset "Independent water and Victor Meyer reference" begin
 for line in eachline(joinpath(@__DIR__,"victor-meyer-water-fixtures.txt"))
  k,n,raw,expected=split(line,'|');v=parsevec(raw);b=parsevec(expected)
  a=k=="S" ? water(v[1]) : k=="I" ? [inverse(v[1])] : k=="F" ? forward(v) : uncertainty(v)
  @test length(a)==length(b)
  for (x,y) in zip(a,b)
   @test isapprox(Float64(x),Float64(y);rtol=1e-10,atol=1e-100)
  end
 end
end
