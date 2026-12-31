# Dependency-free implementation of shifted response recurrence + fixture check.
using LinearAlgebra, Test
const RR=8.31446261815324
const EE=8192eps(Float64)
function signed(raw,error)
    raw=raw==0 ? 0.0 : raw
    (;raw,value=error==0 || abs(raw)>10000error ? raw : nothing,error)
end
term(x)=signed(x,EE*abs(x))
times(x,k)=signed(x.raw*k,abs(k)*(x.error+EE*abs(x.raw)))
function combine(xs...)
    raw=0.;c=0.;err=0.;scale=0.
    for x in xs
        y=raw+x.raw;c+=abs(raw)>=abs(x.raw) ? (raw-y)+x.raw : (x.raw-y)+raw
        raw=y;err+=x.error;scale+=abs(x.raw)
    end
    signed(raw+c,err+EE*scale)
end
function response(a,g,w,b)
    M=zeros(6,6);M[1,1]=-2a/3-g;M[1,2]=g;M[2,1]=w;M[2,2]=-w-b;M[1,3]=1;M[2,4]=1;M[5,1]=1;M[6,2]=1
    sh=max(0.,-M[1,1],-M[2,2]);M+=sh*I
    s=max(0,ceil(Int,log2(max(1.,maximum(sum(M,dims=2))))));sc=2.0^s;M/=sc
    acc=Matrix{Float64}(I,6,6);t=copy(acc)
    for k in 1:24
        t=t*M/k;acc+=t
    end
    acc*=exp(-sh/sc);for k=1:s;acc=acc*acc;end
    acc
end
function finiteCapacityWall(p)
    length(p)==10 || throw(ArgumentError("length"))
    lo=[1e-6,1e-9,1e-9,.01,.01,.01,1e-6,0.,0.,0.];hi=[1e6,1e9,1e9,1e6,1e6,1e6,1e12,1e12,1e12,1e6]
    for i in 1:10
        x=p[i];x isa Real && !(x isa Bool) && isfinite(x) && lo[i]<=x<=hi[i] && (x==0 || abs(x)>=1e-100) || throw(ArgumentError("range"))
    end
    n,V0,V1,Tg,Tw,Ta,Cw,Kg,Kb,dt=Float64.(p);Cg=1.5n*RR
    a=abs(V1-V0)<=.5V0 ? log1p((V1-V0)/V0) : log(V1/V0);g=Kg*dt/Cg;w=Kg*dt/Cw;b=Kb*dt/Cw
    abs(a)<=10 && max(g,w,b)<=128 && !(dt==0 && V0!=V1) && all(x->x==0 || x>=1e-100,(g,w,b)) || throw(ArgumentError("path"))
    A=response(a,g,w,b);fg=combine(term(-2a*Tg/3),term(g*(Tw-Tg)));fw=combine(term(w*(Tg-Tw)),term(b*(Ta-Tw)))
    weight(i)=combine(times(fg,A[i,3]),times(fw,A[i,4]))
    dg=weight(1);dw=weight(2);ig=weight(5);iw=weight(6);T1=Tg+dg.raw;W1=Tw+dw.raw
    isfinite(T1) && isfinite(W1) && T1>max(0,100dg.error) && W1>max(0,100dw.error) || throw(ArgumentError("temperature"))
    work=times(combine(term(Tg),ig),n*RR*a);q=times(combine(term(Tw-Tg),iw,times(ig,-1)),Kg*dt);qb=times(combine(term(Ta-Tw),times(iw,-1)),Kb*dt);dug=times(dg,Cg);duw=times(dw,Cw)
    lg=log1p(dg.raw/Tg);lw=log1p(dw.raw/Tw)
    sg=Kg==0 ? signed(0.,0.) : combine(times(signed(lg,dg.error/T1+EE*abs(lg)),Cg),term(n*RR*a))
    sw=times(signed(lw,dw.error/W1+EE*abs(lw)),Cw);sb=times(qb,-1/Ta);st=combine(sg,sw,sb)
    st.value!==nothing && st.value<0 && throw(ArgumentError("entropy"))
    (T1,W1,Tg+ig.raw,Tw+iw.raw,dg,dw,work,q,qb,dug,duw,sg,sw,sb,st)
end
if abspath(PROGRAM_FILE)==@__FILE__
@testset "Independent direct absolute matrix exp" begin
    n=0
    for line in eachline(joinpath(@__DIR__,"finite-capacity-piston-wall-fixtures.txt"))
        a=parse.(Float64,split(line));p=finiteCapacityWall(a[1:10]);n+=1
        for (x,y) in zip(p,a[11:end])
            if x isa Real
                @test abs(x-y)<=2e-8*max(abs(y),1e-90)
            elseif x.value===nothing
                @test abs(x.raw-y)<=1000x.error+1e-90
            else
                @test abs(x.value-y)<=2e-7*max(abs(y),1e-90)
            end
        end
    end
    @test n==360
    @test_throws ArgumentError finiteCapacityWall([1.,1.,2.,300.,400.,280.,20.,2.,3.,0.])
end
end
