# Independent exact binary rational first-contact then whole-crossing reference.
using Test
setprecision(BigFloat,384)
ex(x)=Rational{BigInt}(Float64(x))
# Julia Rational -> Float64 may round numerator before division. Exact dyadic
# numerators fit within 2400 bits under the admitted domain.
rr(x)=Float64(x)
rr(x::Rational{BigInt})=setprecision(BigFloat,2400) do
    Float64(BigFloat(numerator(x))/BigFloat(denominator(x)))
end
function axis(L,x,v,t)
    l,p,u,dt=ex.((L,x,v,t))
    if (u>0&&p==l)||(u<0&&p==0)
        return nothing
    end
    if u==0||dt==0
        return (p,u,0,0,p==0||p==l)
    end
    first=u>0 ? (l-p)/u : -p/u
    minus=plus=0
    if dt<first
        p+=u*dt
    else
        after=dt-first;period=l/abs(u);sub=floor(BigInt,after/period);rem=after-sub*period;n=Int(sub)+1;far=(n+1)÷2;near=n÷2
        plus,minus=u>0 ? (far,near) : (near,far)
        isodd(n)&&(u=-u);p=u>0 ? abs(u)*rem : l-abs(u)*rem
    end
    if p!=0&&p!=l&&(rr(p)==0||rr(p)==rr(l))
        return nothing
    end
    (p,u,minus,plus,p==0||p==l)
end
function fold(L,p,v,E,t)
    a=[axis(L[i],p[i],v[i],t) for i in 1:3]
    any(isnothing,a)&&return nothing
    counts=[n for z in a for n in (z[3],z[4])];e=ex(E);imp=[2e*abs(ex(v[(i+1)÷2]))*n for (i,n) in enumerate(counts)]
    wall=[imp[2i]-imp[2i-1] for i in 1:3];change=[e*(a[i][2]-ex(v[i])) for i in 1:3]
    @test all(==(0),wall.+change)
    [counts,[q[1] for q in a],[q[2] for q in a],imp,wall,change,[Int(q[5]) for q in a]]
end
function ensemble(L,photons,t)
    counts=zeros(BigInt,6);totals=zeros(Rational{BigInt},6);change=zeros(Rational{BigInt},3);E=zero(Rational{BigInt});esq=E;expected=zeros(Rational{BigInt},3);env=zeros(Rational{BigInt},3)
    for (p,v,e) in photons
        a=fold(L,p,v,e,t);counts+=a[1];totals+=a[4];change+=a[6];en=ex(e);E+=en;esq+=en^2
        for i in 1:3
            expected[i]+=en*ex(v[i])^2;env[i]+=2en*abs(ex(v[i]))
        end
    end
    lx=ex.(L);V=prod(lx);areas=[prod(lx[j] for j in 1:3 if j!=i) for i in 1:3];pressure=[totals[i]/(areas[(i+1)÷2]*ex(t)) for i in 1:6];expected./=V;env./=areas.*ex(t)
    [counts...,totals...,change...,E,pressure...,expected...,env...,E/(3V),sqrt(BigFloat(esq)*4/45)/BigFloat(V)]
end
function planck(kmax,u)
    weights=[inv(BigFloat(k)^3) for k in 1:kmax];Z=sum(weights);target=BigFloat(u[1])*Z;c=BigFloat(0);k=kmax
    for i in 1:kmax
        c+=weights[i]
        if target<c
            k=i;break
        end
    end
    # Independent finite sums and Apéry constant from exact mpmath-independent decimal.
    zeta3=BigFloat("1.202056903159594285399738161511449990764986292340498881842271555341838205786313090186455870")
    [k,-sum(log.(BigFloat.(u[2:4])))/k,3sum(weights./(1:kmax))/Z,3BigFloat(pi)^4/(90zeta3),1/(2BigFloat(kmax+1)^2*zeta3),1/(2BigFloat(kmax)^2*zeta3)]
end
function isotropic(u,v)
    a,b=BigFloat.((u,v));z=2a-1;r=2sqrt(a*(1-a))
    b==0&&return [r,0,z];b==BigFloat(".25")&&return[0,r,z];b==BigFloat(".5")&&return[-r,0,z];b==BigFloat(".75")&&return[0,-r,z]
    [r*cos(2BigFloat(pi)*b),r*sin(2BigFloat(pi)*b),z]
end
@testset "Independent exact first-contact photon ray and sampling" begin
    for line in eachline(joinpath(@__DIR__,"photon-wall-fixtures.txt"))
        tag,ins,outs=split(line,'|');x=parse.(Float64,split(ins,','));y=parse.(Float64,split(outs,','))
        if tag=="F"||tag=="R"
            a=fold(x[1:3],x[4:6],x[7:9],x[10],x[11])
            if tag=="R"
                @test isnothing(a);continue
            end
            @test !isnothing(a);v=rr.(vcat(a...));@test v==y;continue
        elseif tag=="P"
            photons=[(x[6+7i:8+7i],x[9+7i:11+7i],x[12+7i]) for i in 0:Int(x[5])-1]
            v=ensemble(x[1:3],photons,x[4])
        elseif tag=="S"
            v=planck(Int(x[1]),x[2:5])
        else
            v=isotropic(x...)
        end
        @test length(v)==length(y)
        for(a,b)in zip(v,y)
            @test isapprox(rr(a),b;rtol=1e-10,atol=tag=="D" ? 1e-100 : 2nextfloat(0.0))
        end
    end
end
