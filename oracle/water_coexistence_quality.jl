# Independent 512-bit parent raw-density numerical-Jacobian / Ice Ih complex
# differentiator, then a separate weighted-mass mixture reference.
include(joinpath(@__DIR__,"ice_ih_reference.jl"))
function endpoints_quality(k::Int,T,pseed,lseed,rseed)
 @assert k in 0:2
 if k==0
    z=coex(T,lseed*big"1.00001",rseed*big"0.99999")
    p,l,r=z[1:3];a,b=state(T,l),state(T,r)
    return p,l,r,[1/l,a[4],a[5]],[1/r,b[4],b[5]]
 end
 z=phase_ref(T,pseed*big".999999",rseed*big"1.000001")
 p,r=z[1:2];a,b=ice_ref_state(T,p),state(T,r);l=1/a[2]
 p,l,r,[a[2],a[9],a[10]],[1/r,b[4],b[5]]
end
function mixture_quality(p,l,r,a,b,T,X,m)
 @assert 0<=X<=1 && m>0
 v,u,s=(1-X).*a+X.*b;h=u+p*v;g=h-T*s
 [p,l,r,v,u,h,s,g,X*b[1]/v,1/v,m*v,m*u,m*h,m*s,m*(1-X),m*X]
end
@testset "Independent numerical phase roots and lever-rule mixtures" begin
 cache=Dict()
 for line in eachline(joinpath(@__DIR__,"water-coexistence-quality-fixtures.txt"))
    row=parse.(Float64,split(line,','));k=Int(row[1]);T,X,m=BigFloat.(row[2:4]);ref=row[5:end]
    p,l,r,a,b=get!(cache,(k,row[2])) do
      endpoints_quality(k,T,BigFloat.(ref[1:3])...)
    end
    out=mixture_quality(p,l,r,a,b,T,X,m)
    for (i,(x,y)) in enumerate(zip(out,ref))
      floor=i in (5,6,8) ? 1e-12 : i==7 ? 1e-14 : i in (12,13) ? 1e-12*Float64(m) : i==14 ? 1e-14*Float64(m) : 0.0
      @test abs(Float64(x)-y)<=max(1e-11*abs(y),floor)
    end
 end
end
