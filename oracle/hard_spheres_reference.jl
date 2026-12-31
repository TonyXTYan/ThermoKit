# Independent exact rational iterative wall oracle and high-precision direct quadratic.
using Test, LinearAlgebra
function wall(L,r,m,x,v,t)
    lo=r;hi=L-r;remaining=t;counts=zeros(Int,2)
    while remaining>0 && v!=0
        k=v>0 ? 2 : 1
        d=((k==2 ? hi : lo)-x)/v
        if d>remaining
            x+=v*remaining;remaining=0;break
        end
        x=k==2 ? hi : lo;remaining-=d;counts[k]+=1;v=-v
    end
    x,v,2*m*abs(v).*counts
end
@testset "exact 3D wall and high-precision pair rows" begin
    for line in eachline(joinpath(@__DIR__,"hard-sphere-walls.txt"))
        a=Rational{BigInt}.(parse.(Float64,split(line)))
        for k in 1:3
            x,v,j=wall(a[1+k],a[5],a[6],a[6+k],a[9+k],a[13])
            @test x==a[13+k]
            @test v==a[16+k]
            @test j==a[19+2*k-1:19+2*k]
        end
    end
    setprecision(256) do
        for line in eachline(joinpath(@__DIR__,"hard-sphere-pairs.txt"))
            a=BigFloat.(parse.(Float64,split(line)));ma,mb,r=a[1:3];x=a[4:6]-a[7:9];u=a[10:12];v=a[13:15];w=u-v
            b=dot(x,w);aa=dot(w,w);cc=dot(x,x)-(2r)^2
            t=(-b-sqrt(b*b-aa*cc))/aa;n=(x+t*w)/(2r);j=-2dot(w,n)/(1/ma+1/mb)
            @test abs(t-a[17])<1e-12
            @test maximum(abs.(u+j*n/ma-a[18:20]))<1e-12
            @test maximum(abs.(v-j*n/mb-a[21:23]))<1e-12
        end
    end
end
