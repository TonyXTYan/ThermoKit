# Independent raw-density numerical-Jacobian high precision solve using
# inherited complete decimal IAPWS reference (also re-runs parent suite).
include(joinpath(@__DIR__,"iapws95_reference.jl"))
@testset "upper-subcritical 42 full EOS roots" begin
    for line in eachline(joinpath(@__DIR__,"iapws95-upper-subcritical-fixtures.txt"))
        t,outs=split(line,'|');T=BigFloat(parse(Float64,t));y=parse.(Float64,split(outs,','))
        z=coex(T,BigFloat(y[2])*big"1.00001",BigFloat(y[3])*big"0.99999")
        for (a,b) in zip(z,y)
            @test isapprox(Float64(a),b;rtol=1e-12,atol=1e-12)
        end
    end
end
