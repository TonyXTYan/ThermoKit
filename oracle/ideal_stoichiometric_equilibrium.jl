# Independent BigFloat direct ideal mixture equilibrium reference.
using Test
function parts(z)
    z==Inf && return (big(0.),big(1.),-BigFloat(Inf),big(0.))
    z==-Inf && return (big(1.),big(0.),big(0.),-BigFloat(Inf))
    la=-log1p(exp(z));lb=-log1p(exp(-z))
    exp(la),exp(lb),la,lb
end
function reactionref(p)
    setprecision(1900) do
        m,n,I,kT,a,b,z0=BigFloat.(p)
        delta(z)=let (_,_,la,lb)=parts(z);n*(b+lb)-m*(a+la) end
        z=big(0.)
        if m==n
            z=a-b
        else
            for _ in 1:150
                x,y,la,lb=parts(z);dz=clamp(delta(z)/(n*x+m*y),-100,100);zz=z-dz
                zz==z && break
                z=zz
            end
        end
        x,y,la,lb=parts(z);x0,y0,la0,lb0=parts(z0)
        N=I/(n*x+m*y);N0=I/(n*x0+m*y0)
        gap=N0*kT*((iszero(x0) ? 0 : x0*(la0-la))+(iszero(y0) ? 0 : y0*(lb0-lb)))
        E=(N*y-N0*y0)/n
        d=isfinite(z0) ? delta(z0) : BigFloat(Inf)
        deriv=isfinite(z0) ? n*x0+m*y0 : BigFloat(Inf)
        curv=iszero(x0)||iszero(y0) ? BigFloat(Inf) : (n*x0+m*y0)^2/(N0*x0*y0)
        Float64.([z,x,y,N*x,N*y,E,gap,d,deriv,curv])
    end
end
@testset "independent stoichiometric equilibrium" begin
    for line in eachline(joinpath(@__DIR__,"ideal-stoichiometric-fixtures.txt"))
        p=parse.(Float64,split(line,","));a=reactionref(p[1:7])
        for (x,y) in zip(a,p[8:end])
            @test isequal(x,y) || (isfinite(x)&&isfinite(y)&&abs(x-y)<=max(2nextfloat(0.),1e-10*max(abs(x),abs(y))))
        end
    end
end
