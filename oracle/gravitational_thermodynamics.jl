# Independent 384-bit reference, no JS/Rust implementation imports.
using Test
setprecision(384)
const R=BigFloat(Float64(6.02214076e23*1.380649e-23))
function sphere(v)
 m,r,molar,g,f=v; amount=m/molar; U=-3g*m*m/(5r); K=-U/2; C=3amount*R/2; T=K/C
 [amount,g*m/(r*BigFloat(299792458)^2),m/(4big(pi)*r^3/3),K,U,-K,T,-C,C,r/(1+f),T*(1+f),-K*f,T*f,-r*f/(1+f),K*f,-2K*f]
end
function config(v)
 T,P,m,g,gamma=v[1:5];start=zero(T);segments=[]
 for i in 6:2:length(v)
  len,slope=v[i:i+1];push!(segments,(start,start+len,T,slope));start+=len;T-=len*slope
 end
 (v[1],P,m,g,gamma,segments)
end
function thermal_integral(c,a,b)
 lo=min(a,b);hi=max(a,b);s=zero(lo)
 for (x,y,T,L) in c[6]
  lower=max(x,lo);upper=min(y,hi);upper<=lower&&continue
  Ta=T-L*(lower-x);Tb=T-L*(upper-x)
  s+=iszero(L) ? (upper-lower)/Ta : log(Ta/Tb)/L
 end
 b<a ? -s : s
end
function ambient(c,z)
 T0,P,m,g,gamma,segments=c
 ix=findfirst(s->z<=s[2],segments);x,y,T,L=segments[ix];t=T-L*(z-x)
 lp=-m*g/R*thermal_integral(c,zero(z),z);logP=log(P)+lp;pressure=P*exp(lp);rho=pressure*m/(R*t)
 [t,pressure,logP,lp,expm1(lp),rho,log(rho),R*t/(m*g),(1-1/gamma)*m*g/R,-rho*g]
end
function parcel(c,a,b,t)
 _,_,m,g,gamma,_=c;B=ambient(c,b)
 lp=-m*g/R*thermal_integral(c,a,b);lt=(1-1/gamma)*lp;Tp=t*exp(lt);ratio=log(Tp/B[1]);rho=B[2]*m/(R*Tp)
 [Tp,rho,lp,lt,ratio,g*expm1(ratio)]
end
function heights(v)
 T,m,g,L,z=v; H=R*T/(m*g);x=L/H;f=exp(-x);Z=H*(-expm1(-x))
 mu=H*(1-(1+x)*f)/(1-f);m2=H^2*(2-(2+2x+x*x)*f)/(1-f)
 factor=exp(-z/H)
 [H,-z/H,factor,Z,log(factor/Z),factor/Z,-expm1(-z/H)/(-expm1(-x)),mu,m2-mu^2]
end
parsevec(s)=BigFloat.(parse.(Float64,split(s,',')))
@testset "Independent gravitational thermodynamics" begin
 for line in eachline(joinpath(@__DIR__,"gravitational-thermodynamics-fixtures.txt"))
  kind,name,raw,expected=split(line,'|');v=parsevec(raw);b=parsevec(expected)
  a=kind=="S" ? sphere(v) : kind=="A" ? ambient(config(v[1:end-1]),v[end]) : kind=="P" ? parcel(config(v[1:end-3]),v[end-2:end]...) : heights(v)
  @test length(a)==length(b)
  for (x,y) in zip(a,b)
   @test isapprox(Float64(x),Float64(y);rtol=1e-10,atol=1e-300)
  end
 end
end
