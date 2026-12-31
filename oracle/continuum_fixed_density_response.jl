# Reuse actual independent parent 256-bit GL32 quadrature (Newton nodes).
include(joinpath(@__DIR__,"massive_continuum_reference.jl"))
const Z3=big"2.61237534868548834334856756792407163057080065240006340757332825"
const Z5=big"1.34148725725091717975676969334861213662303762950598651125379673"
function response_reference(stat,d,e;density=nothing)
 s=BigFloat(d)/2
 if density===nothing
  A,B,R,_=direct(stat,d,e);D=A;r=A/R
 else
  A=Z3;B=Z5;D=density;r=BigFloat(0)
 end
 v=B/D;dp=(s+1)*v-s*r;cv=s*dp;ks=(1+1/s)*v;S=(s+1)*v-e;F=e-v;mt=e-s*r
 cp=iszero(r) ? nothing : cv+dp^2/r
 [v,S,cv,cp,dp,r,ks,iszero(r) ? nothing : 1/r,1/ks,iszero(r) ? nothing : dp/r,F,mt,-s*r]
end
@testset "Independent fixed-density response" begin
 for ln in eachline(joinpath(@__DIR__,"continuum-fixed-density-fixtures.txt"))
  kind,stat,ds,xs,ys=split(ln,'|');d=parse(Int,ds);x=BigFloat(parse(Float64,xs));expected=split(ys,',')
  got=kind=="C" ? response_reference(stat,d,x) : response_reference(stat,d,BigFloat(0);density=x)
  for (i,(x,y)) in enumerate(zip(got,expected))
   if y=="null";@test x===nothing;else
    t=parse(Float64,y)
    if i in (11,12)&&abs(t)<1e-10;@test abs(Float64(x)-t)<1e-10
    else;@test abs(Float64(x)-t)<=max(abs(t)*2e-8,1e-90);end
   end
  end
 end
 for ln in eachline(joinpath(@__DIR__,"continuum-fixed-density-derivatives.txt"))
  stat,ds,es,_,cs=split(ln,'|');d=parse(Int,ds);e=BigFloat(parse(Float64,es))
  @test isapprox(Float64(response_reference(stat,d,e)[3]),parse(Float64,cs);rtol=2e-8)
 end
end
