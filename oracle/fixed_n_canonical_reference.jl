# Independent exhaustive fixed-number sector enumeration, 900-bit BigFloat.
using Test
setprecision(BigFloat,900)
function reference(stat,levels,N,kT)
    e=BigFloat.(first.(levels));g=Int.(last.(levels));emin=minimum(e);x=(e.-emin)./BigFloat(kT);L=length(g)
    counts=Vector{Vector{Int}}();energies=BigFloat[];weights=BigFloat[]
    function walk(prefix,left)
        i=length(prefix)+1
        if i>L
            if left==0
                energy=sum(prefix.*x);weight=exp(-energy)
                for (k,d) in zip(prefix,g)
                    weight*=stat=="bose" ? binomial(big(d+k-1),k) : stat=="fermi" ? binomial(big(d),k) : BigFloat(big(d)^k)/factorial(big(k))
                end
                push!(counts,prefix);push!(energies,energy);push!(weights,weight)
            end
            return
        end
        for k in 0:(stat=="fermi" ? min(left,g[i]) : left)
            walk([prefix;k],left-k)
        end
    end
    walk(Int[],N)
    z=sum(weights);p=weights./z
    m=[sum(p[j]*counts[j][i] for j in eachindex(p)) for i in 1:L]
    u=sum(p.*energies);v=sum(p.*(energies.-u).^2)
    c=[sum(p[k]*(counts[k][i]-m[i])*(counts[k][j]-m[j]) for k in eachindex(p)) for i in 1:L,j in 1:L]
    logz=log(z);ab=logz-N*emin/BigFloat(kT);U=BigFloat(kT)*u+N*emin
    [logz,ab,U,u,v,logz+u,m...,[c[i,i] for i in 1:L]...,[c[i,j] for i in 1:L for j in 1:L]...]
end
@testset "Independent exact canonical occupation enumeration" begin
    for line in eachline(joinpath(@__DIR__,"fixed-n-canonical-fixtures.txt"))
        stat,ins,outs=split(line,'|');x=parse.(Float64,split(ins,','));y=parse.(Float64,split(outs,','));N=Int(x[1]);T=x[2];levels=[(x[i],Int(x[i+1])) for i in 3:2:length(x)]
        v=reference(stat,levels,N,T)
        @test length(v)==length(y)
        for (a,b) in zip(v,y)
            @test isapprox(Float64(a),b;rtol=2e-10,atol=1e-220)
        end
    end
end
