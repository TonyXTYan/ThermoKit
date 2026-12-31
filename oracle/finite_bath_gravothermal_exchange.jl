# Independent 640-bit evaluation for binary64 stored inputs.
using Test
function finitebathref(s::Float64,c::Float64,b::Float64,r::Float64,t::Float64)
    all(isfinite,(s,c,b,r,t)) && s in (-1.,1.) && .1<=c<=10 && .1<=b<=10 && (r==0 || 1e-30<=r<=2) && (t==0 || 1e-30<=t<=100) || throw(DomainError((s,c,b,r,t)))
    setprecision(640) do
        S,C,B,R,T=BigFloat.((s,c,b,r,t))
        k=-S-1/C;x=R*T*k
        J=(1-B)*(iszero(k) ? R*T : expm1(x)/k)
        ts=1-S*J;tb=B+J/C
        .1<=ts<=11 && .01<=tb<=100 || throw(DomainError(J))
        delta=(1-B)*exp(x)
        entropy=S*log1p(-S*J)+C*log1p(J/(C*B))
        [J,ts,tb,entropy,R*k,delta,iszero(delta) ? -Inf : log(abs(delta))]
    end
end
@testset "finite-bath gravothermal reference" begin
    for line in eachline(joinpath(@__DIR__,"finite-bath-gravothermal-fixtures.txt"))
        p=parse.(Float64,split(line,","))
        a=Float64.(finitebathref(p[1:5]...))
        for (v,w) in zip(a,p[6:end])
            @test isequal(v,w) || (isfinite(v)&&isfinite(w)&&abs(v-w)<=1e-12*max(abs(v),abs(w),1e-300))
        end
    end
    @test_throws DomainError finitebathref(-1.,0.,1.,.1,1.)
    @test_throws DomainError finitebathref(-1.,10.,.1,2.,100.)
end
