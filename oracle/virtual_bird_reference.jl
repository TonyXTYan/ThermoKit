# Independent BigFloat reference; synthetic units, no apparatus data.
using Test
setprecision(BigFloat,384)
function node(T,A,C,K,L,t)
    if K==0
        d=-L*t/C
        return [T+d,d,zero(T),L*t,zero(T)]
    end
    z=K*t/C
    eq=A-L/K
    a=-expm1(-z)
    d=(K*(A-T)-L)/K*a
    it=eq*t+(T-eq)*a*C/K
    invt=eq==0 ? expm1(z)*C/(K*T) : log1p(eq/T*expm1(z))*C/(K*eq)
    entropy=K*(A*invt-2t+it/A)
    [T+d,d,C*d+L*t,L*t,entropy]
end
function drive(h,b,ch,cb,r,s,t)
    if b<=h || r==0 || s==0 || t==0
        return [h,b,zero(h),zero(h),zero(h)]
    end
    q=ch*cb/(ch+cb)*log(b/h)*(-expm1(-r*t*s*(b-h)))
    hn=h*exp(q/ch);bn=b*exp(-q/cb)
    [hn,bn,ch*(h-hn)+cb*(b-bn),q,s*(b-h)]
end
function hybrid(x)
    A,H,ch,cb,kh,kb,rate,L,r,s,tip,dwell,damp,h,b,wet,dt,n=x
    lift=time=rem=qa=qb=qe=ev=wo=dout=BigFloat(0)
    tips=BigFloat[];resets=0
    function thermalpart(t)
        v=rate*(1-H);w=v>0&&wet>0 ? min(t,wet/v) : BigFloat(0)
        used=v*w
        if w>0
            z=node(h,A,ch,kh,L*v,w);h=z[1];qa+=z[3];qe+=z[4];wet-=used;ev+=used
        end
        if t>w
            z=node(h,A,ch,kh,0,t-w);h=z[1];qa+=z[3]
        end
        z=node(b,A,cb,kb,0,t);b=z[1];qb+=z[3]
    end
    for _ in 1:Int(n)
        remaining=dt
        if rem>0
            q=min(rem,remaining);thermalpart(q);rem-=q;remaining-=q
            rem==0&&(resets+=1)
        end
        if remaining>0
            thermalpart(remaining)
            z=drive(h,b,ch,cb,r,s,remaining);h=z[1];b=z[2];lift+=z[3]
            if lift>=tip
                push!(tips,time+dt);wo+=lift*(1-damp);dout+=lift*damp;lift=0;rem=dwell
            end
        end
        time+=dt
    end
    [h,b,wet,lift,time,rem,qa,qb,qe,ev,wo,dout,length(tips),resets,tips[1:min(8,length(tips))]...]
end
@testset "Independent 384-bit virtual bird thermal/drive/hybrid" begin
    for line in eachline(joinpath(@__DIR__,"virtual-bird-fixtures.txt"))
        tag,ins,outs=split(line,'|');x=BigFloat.(parse.(Float64,split(ins,',')));y=parse.(Float64,split(outs,','));v=tag=="T" ? node(x...) : tag=="D" ? drive(x...) : hybrid(x)
        @test length(v)==length(y)
        for (a,b) in zip(v,y)
            @test isapprox(Float64(a),b;rtol=2e-10,atol=1e-88)
        end
    end
end
