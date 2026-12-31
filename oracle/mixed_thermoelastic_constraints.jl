# Independent 512-bit direct stiffness matrix solve for exact stored inputs.
using LinearAlgebra, Test
function mixedThermoelasticReference(row)
    length(row)==19 || throw(ArgumentError("length"))
    all(x->x isa Real && !(x isa Bool) && isfinite(x),row) || throw(ArgumentError("numeric"))
    setprecision(BigFloat,512) do
        y,nu,t0,t1=BigFloat.(row[1:4]);1e3<=y<=1e13 && -.8<=nu<=.49 && all(x->x==0 || abs(x)>=big"1e-100",(nu,)) && 1<=t0<=2000 && 1<=t1<=2000 || throw(ArgumentError("domain"))
        laws=[BigFloat.(row[5+3i:7+3i]) for i in 0:2];flags=row[14:16];all(x->x==0 || x==1,flags) || throw(ArgumentError("flags"))
        imposed=BigFloat.(row[17:19]);all(x->abs(x)<=.01 && (x==0 || abs(x)>=big"1e-100"),imposed) || throw(ArgumentError("strain"))
        logs=BigFloat[]
        for (a,b,r) in laws
            1<=r<=2000 && (a==0 || 1e-30<=abs(a)<=.01) && (b==0 || 1e-30<=abs(b)<=1e-4) && max(abs(a+b*(t0-r)),abs(a+b*(t1-r)))<=.02 || throw(ArgumentError("law"))
            push!(logs,(t1-t0)*(a+b*((t0+t1)/2-r)))
        end
        thermal=expm1.(logs);G=y/(2(1+nu));K=y/(3(1-2nu));l=K-2G/3;C=fill(l,3,3)+2G*I
        locked=findall(x->x==1,flags);free=findall(x->x==0,flags);mechanical=zeros(BigFloat,3)
        mechanical[locked]=imposed[locked]-thermal[locked]
        if !isempty(free);mechanical[free]=C[free,free]\(-C[free,locked]*mechanical[locked]);end
        total=thermal+mechanical;total[locked]=imposed[locked]
        maximum(abs,thermal)<=.01 && maximum(abs,total)<=.01 && maximum(abs,mechanical)<=.02 || throw(ArgumentError("small strain"))
        stress=C*mechanical;stress[free].=0
        tr=sum(mechanical);energy=dot(mechanical,stress)/2
        distortional=G*sum((mechanical.-tr/3).^2);volumetric=K*tr^2/2
        [logs;thermal;mechanical;total;stress;tr;sum(total);sum(stress)/3;distortional;volumetric;energy]
    end
end
if abspath(PROGRAM_FILE)==@__FILE__
@testset "500 independent 512-bit thermoelastic cases" begin
    n=0
    for line in eachline(joinpath(@__DIR__,"mixed-thermoelastic-constraints-fixtures.txt"))
        a=parse.(Float64,split(line));p=mixedThermoelasticReference(a[1:19]);n+=1
        for (x,y) in zip(p,a[20:end]);@test abs(x-y)<=2e-8*max(abs(y),1e-105);end
    end
    @test n==500
    @test_throws ArgumentError mixedThermoelasticReference([1.,2.])
end
end
