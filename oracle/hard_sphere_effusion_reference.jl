# Independent exact rational axis-normal face/rim/crossing reference.
using Test, LinearAlgebra
const R=Rational{BigInt}
function reff(a)
    code=Int(a[1]);r,m=a[2:3];x=a[4:6];v=a[7:9];dt=a[10]
    if code==14
        t=(10-x[1])/v[1];return t,x+t*v,v,zeros(R,3)
    elseif code==1
        t=(10-r-x[1])/v[1];n=R[-1,0,0]
    else
        edge=code-10;k=edge<2 ? 3 : 2;b=iseven(edge) ? R(4) : R(6)
        y=x[k]-b;h2=r*r-y*y;h=R(isqrt(numerator(h2)),isqrt(denominator(h2)));@assert h*h==h2
        t=(10-h-x[1])/v[1];n=zeros(R,3);n[1]=-h/r;n[k]=y/r
    end
    vp=v-2dot(v,n)*n;out=x+t*v+(dt-t)*vp
    t,out,vp,m*(vp-v)
end
@testset "exact axis-normal 3D aperture references" begin
    for line in eachline(joinpath(@__DIR__,"hard-sphere-effusion-fixtures.txt"))
        a=parse.(Float64,split(line));t,x,v,j=reff(R.(a))
        @test Float64(t)==a[11]
        for (g,r) in zip(vcat(x,v,j),a[13:end]);@test abs(Float64(g)-r)<=2eps(max(1.,abs(r)));end
    end
end
