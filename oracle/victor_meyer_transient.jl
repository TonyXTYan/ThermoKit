# Independent 1152-bit closed-form reference for the exact stored inputs.
using Test
setprecision(1152)
const R=BigFloat(Float64(6.02214076e23*1.380649e-23))
function fractions(x,c,l)
 y=c+l;C=exp(-x);F=-expm1(-x)
 V=x==y ? x*exp(-x) : x*(exp(-x)-exp(-y))/(y-x)
 y==0 && return [C,F,zero(x),zero(x),F]
 A=F-V
 [C,V,A*c/y,A*l/y,F]
end
function measurement(a)
 t,kv,kc,kl,kT,T,Tf,n0,mass,M,Tc,p=a
 C,V,A,L,F=fractions(t*kv,t*kc,t*kl)
 dT=(Tf-T)*(-expm1(-kT*t));Th=T+dT;n=mass/M
 unit=R*Tc/p;sample=n*A*unit;blank=n0*dT/Th*unit
 [dT,Th,n,C*n,V*n,A*n,L*n,sample,blank,sample+blank,V*n*R*Th/p]
end
stored(s)=BigFloat.(parse.(Float64,split(s)))
close(a,b)=abs(a-b)<=big"8e-13"*max(abs(a),abs(b),big"1e-300")
@testset "Independent transient displacement" begin
 for line in eachline(joinpath(@__DIR__,"victor-meyer-transient-fixtures.txt"))
  a=stored(line);p=fractions(a[1:3]...)
  for (x,y) in zip(p,a[4:end]); @test close(x,y);end
  @test abs(sum(p[1:4])-1)<big"1e-320"
 end
 for line in eachline(joinpath(@__DIR__,"victor-meyer-transient-measurements.txt"))
  a=stored(line);p=measurement(a[1:12])
  for (x,y) in zip(p,a[13:end]);@test close(x,y);end
 end
end
