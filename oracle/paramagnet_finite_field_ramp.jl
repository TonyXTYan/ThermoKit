# Independent 512-bit absolute-coordinate exact interpolated panel recurrence.
using Test
function ramp_reference(row)
    length(row)==7&&all(x->x isa Real && !(x isa Bool) && isfinite(x),row)||throw(ArgumentError("numeric input"))
    x0,x1,z,m,n,kt,p=BigFloat.(row)
    -8<=x0<=8&&-8<=x1<=8&&0<=z<=1e4&&-1<=m<=1&&1<=n<=1024&&isinteger(n)&&1e-30<=kt<=1e30&&1<=p<=4096&&isinteger(p)&&all(x->x==0||abs(x)>=1e-30,(x0,x1,z,m))||throw(ArgumentError("domain"))
    setprecision(BigFloat,512) do
        x0,x1,z,m,n,kt,p=BigFloat.(row);P=x0==x1||z==0 ? 1 : Int(p)
        dx=x1-x0;a=0;b=0;c=0;r=m;avg=m
        if z!=0
            h=z/P;a=-expm1(-h);b=1-a/h;c=big".5"-b/h;avg=BigFloat(0);q0=tanh(x0)
            for j=1:P
                q1=tanh(x0+dx*j/P);avg+=((1-b)*r+(b-c)*q0+c*q1)/P;r=(1-a)*r+(a-b)*q0+b*q1;q0=q1
            end
        end
        D=r-m;I=avg-m;scale=n*kt;u=-(dx*m+x1*D);work=-dx*avg;q=-x1*D+dx*I
        h2(p)=p==0 ? BigFloat(0) : -p*log(p)-(1-p)*log1p(-p)
        ent(v)=h2((1-abs(v))/2)
        out=[r,D,avg,I,u*scale,work*scale,q*scale,(log(cosh(x0))-log(cosh(x1)))*scale,ent(r)-ent(m)-q]
        B=(dx/P)^2/8;at=-expm1(-z);bt=z==0 ? BigFloat(0) : 1-at/z;dm=B*at;di=B*bt;bu=abs(x1)*dm;bw=abs(dx)*di;bq=bu+bw
        bounds=[dm,dm,di,di,bu*scale,bw*scale,bq*scale,0,h2(min(big".5",dm/2))+bq]
        out,bounds
    end
end
if abspath(PROGRAM_FILE)==@__FILE__
@testset "Paramagnet 160 exact panel and continuous bound comparisons" begin
    n=0
    for line in eachline(joinpath(@__DIR__,"paramagnet-finite-field-ramp-fixtures.txt"))
        a=parse.(Float64,split(line));out,bounds=ramp_reference(a[1:7]);n+=1
        for (x,b,c,p) in zip(out,bounds,a[8:16],a[17:25])
            @test abs(x-p)<=1e-12*abs(p)+1e-85
            @test abs(x-c)<=b+1e-12*max(abs(x),abs(c))+1e-85
        end
    end
    @test n==160
    @test_throws ArgumentError ramp_reference([1.,2.])
end
end
