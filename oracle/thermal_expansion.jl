# Independent 384-bit reference for stored-input expansion and beam solve.
using Test
setprecision(BigFloat,384)
vals(s)=[x=="-" ? nothing : parse(Float64,x) for x in split(s,',')]
function law(v)
 f,t,r,a,b=v[1:5];m=a+b*((f+t)/2-r);[(t-f)*m,a+b*(f-r),a+b*(t-r),m]
end
const TM,AA,CC,DD,RHO=BigFloat.([3.983035,301.797,522528.9,69.34881,999.97495])
function water(t)
 u=t-TM;f=u^2*(t+AA)/(CC*(t+DD));d=2u*(t+AA)/(CC*(t+DD))+u^2*(DD-AA)/(CC*(t+DD)^2)
 [RHO*(1-f),d/(1-f),f]
end
function compare(a,b)
 @test length(a)==length(b)
 for (x,y) in zip(a,b)
   if y===nothing;@test x===nothing
   else;@test x!==nothing && abs(Float64(x)-y)<=max(abs(y)*4e-9,y==0 ? 1e-12 : 8*nextfloat(0.0));end
 end
end
@testset "90 thermal expansion reference fixtures, 384 bits" begin
 lines=readlines(joinpath(@__DIR__,"thermal-expansion-fixtures.txt"));@test length(lines)==90
 for line in lines
  f=split(line,'|');kind,name=f[1:2];v=BigFloat.(vals(f[3]));b=vals(f[4])
  @testset "$kind $name" begin
   if kind=="I"
    s,af,at,m=law(v);L,A,V,rho=v[6:9];lf=expm1(s);ar=expm1(2s);vf=expm1(3s)
    compare([s,af,at,m,lf,ar,vf,L*exp(s),A*exp(2s),V*exp(3s),L*lf,A*ar,V*vf,rho*exp(-3s),rho*V],b)
   elseif kind=="L"
    s,af,at,m=law(v);V,rho=v[6:7];vf=expm1(s);compare([s,af,at,m,vf,V*exp(s),V*vf,rho*exp(-s),rho*V],b)
   elseif kind=="W"
    t,u,V=v;a=water(t);r=water(u);fp=(r[3]-a[3])/(1-r[3]);compare([a[1],a[2],r[1],r[2],fp,1+fp,V*fp,V*(1+fp),V*a[1]],b)
   elseif kind=="F"
    l=law(v)[1];r=law(v[7:end])[1];bd=v[6];rd=v[12];compare([bd*exp(l),rd*exp(r),bd*expm1(l),rd*expm1(r),rd-bd,rd*exp(r)-bd*exp(l)],b)
   elseif kind=="C"
    th=expm1(law(v)[1]);E,i=v[6:7];m=i-th;compare([th,i,m,E*m,E*m*m/2],b)
   elseif kind=="B"
    e1=expm1(law(v)[1]);e2=expm1(law(v[8:end])[1]);t1,E1=v[6:7];t2,E2=v[13:14];L=v[15]
    A=E1*t1+E2*t2;B=(E2*t2^2-E1*t1^2)/2;D=(E1*t1^3+E2*t2^3)/3;N=E1*t1*e1+E2*t2*e2;M=(E2*t2^2*e2-E1*t1^2*e1)/2
    det=A*D-B*B;e0=(D*N-B*M)/det;k=(A*M-B*N)/det
    if e1==e2;e0=e1;k=0;end
    zb=B/A;neutral=e0+k*zb;ei=D-B*B/A
    stress=[E1*(e0-k*t1-e1),E1*(e0-e1),E2*(e0-e2),E2*(e0+k*t2-e2)]
    angle=k*L;X=k==0 ? L : sin(angle)/k;Y=k==0 ? 0 : (1-cos(angle))/k
    compare([e1,e2,e2-e1,zb,neutral,e0,k,ei,stress...,angle,X,Y,k==0 ? nothing : 1/abs(k)],b)
   else
    a,c,q,T,S,N=v;N=Int(N);dx=S/N;coords=[dx*j for j in -N:N];weights=[exp(-(a*x*x+c*x^3+q*x^4)/T)*(abs(j)==N ? big".5" : 1) for (j,x) in zip(-N:N,coords)]
    Z=sum(weights);mean=c==0 ? BigFloat(0) : sum(coords.*weights)/Z;sec=sum(coords.^2 .*weights)/Z;variance=sum((coords.-mean).^2 .*weights)/Z
    compare([mean,variance,sec,log(dx*Z),2max(weights[1],weights[end]),dx],b)
   end
  end
 end
 for alpha in BigFloat.([1e-21,1e-16]);s=10alpha;@test abs((cosh(s)-1)/(s*s/2)-1)<big"1e-28";end
end
