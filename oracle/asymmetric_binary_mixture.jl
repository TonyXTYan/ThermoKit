# Independent BigFloat state and bounded high-precision two-branch coexistence.
using Test
const EDGE=big"0.0000000000009094947017729282379150390625"
function params(c,a)
    all(x->x isa Real && !(x isa Bool) && isfinite(x),(c,a))&&-4<=c<=8&&-2<=a<=2&&all(x->x==0||abs(x)>=1e-100,(c,a))||throw(ArgumentError("parameters"))
end
g(x,c,a)=x==0||x==1 ? BigFloat(0) : x*log(x)+(1-x)*log1p(-x)+c*x*(1-x)+a*x*(1-x)*(2x-1)
gp(x,c,a)=log(x)-log1p(-x)+c*(1-2x)+a*(6x*(1-x)-1)
gpp(x,c,a)=1/x+1/(1-x)-2c+6a*(1-2x)
g3(x,a)=-1/x^2+1/(1-x)^2-12a
muB(x,c,a)=log1p(-x)+c*x^2+a*x^2*(4x-3)
function mix_state(x,c,a)
    params(c,a);x isa Real&&!(x isa Bool)&&isfinite(x)&&0<=x<=1&&(x==0||x>=1e-100)||throw(ArgumentError("composition"))
    x,c,a=BigFloat.((x,c,a))
    if x==0 || x==1
        return [0,x==0 ? nothing : 0,x==1 ? nothing : 0,nothing,nothing,0,x,1-x]
    end
    v=g(x,c,a);s=gp(x,c,a);ma=log(x)+c*(1-x)^2+a*(1-x)^2*(4x-1);mb=muB(x,c,a)
    [v,ma,mb,s,gpp(x,c,a),a*x*(1-x)*(2x-1),exp(ma),exp(mb)]
end
function bisect(f,l,r,increasing)
    fl=f(l);fr=f(r)
    fl==0&&return l;fr==0&&return r
    (increasing ? fl<0&&fr>0 : fl>0&&fr<0) || throw(ArgumentError("bracket"))
    for j in 1:112
        m=(l+r)/2;v=f(m);v==0&&return m
        if (v>0)==increasing;r=m;else;l=m;end
    end
    (l+r)/2
end
function mix_coexist(c,a)
    params(c,a);c,a=BigFloat.((c,a));xm=bisect(x->g3(x,a),EDGE,1-EDGE,true);mn=gpp(xm,c,a)
    abs(mn)<=big"1e-7"*(1+abs(c)+abs(a))&&return [2,xm,mn,nothing,nothing,nothing,nothing,nothing]
    mn>0&&return [0,xm,mn,nothing,nothing,nothing,nothing,nothing]
    l=bisect(x->gpp(x,c,a),EDGE,xm,false);r=bisect(x->gpp(x,c,a),xm,1-EDGE,true)
    lo=gp(r,c,a);hi=gp(l,c,a)
    phases(s)=(bisect(x->gp(x,c,a)-s,EDGE,l,true),bisect(x->gp(x,c,a)-s,r,1-EDGE,true))
    balance(s)=begin x,y=phases(s);muB(y,c,a)-muB(x,c,a) end
    s=bisect(balance,lo,hi,false);x,y=phases(s)
    [1,xm,mn,l,r,x,y,s]
end
if abspath(PROGRAM_FILE)==@__FILE__
setprecision(BigFloat,384) do
@testset "Independent binary state and coexistence" begin
    n=0
    for line in eachline(joinpath(@__DIR__,"asymmetric-binary-mixture-fixtures.txt"))
        f=split(line);a=parse.(Float64,f[2:end]);p=f[1]=="S" ? mix_state(a[1:3]...) : mix_coexist(a[1:2]...);ans=f[1]=="S" ? a[4:end] : a[3:end];n+=1
        for(x,y) in zip(p,ans)
            if isnan(y);@test x===nothing
            else;tol=1e-7*max(abs(y),1e-100)+(f[1]=="C" ? 1e-22 : 1e-100);@test x!==nothing && abs(x-y)<=tol;end
        end
    end
    @test n==409
    @test_throws ArgumentError mix_state(-1.,1.,0.)
end
end
end
