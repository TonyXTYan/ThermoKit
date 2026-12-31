# Independent high precision direct evaluation and central differences.
# Exact decimal numerical constants from IAPWS R6-95(2018), Tables 1–2.
using Test
setprecision(512)
const IAP=Dict{Char,Vector{Vector{BigFloat}}}()
for line in eachline(joinpath(@__DIR__,"iapws95-coefficients.txt"))
    if isempty(line)||startswith(line,"#");continue;end
    w=split(line);push!(get!(IAP,only(w[1]),Vector{BigFloat}[]),parse.(BigFloat,w[2:end]))
end
const R=big"461.51805";const TC=big"647.096";const RC=BigFloat(322)
function ideal(d,t)
    i=IAP['I'];log(d)+i[1][1]+i[2][1]*t+i[3][1]*log(t)+sum(n*log1p(-exp(-g*t)) for (n,g) in i[4:end])
end
function residual(d,t)
    sum(n*d^di*t^ti*(c==0 ? 1 : exp(-d^c)) for(n,di,ti,c) in IAP['P'])+
    sum(n*d^di*t^ti*exp(-alpha*(d-eps)^2-beta*(t-gamma)^2) for(n,di,ti,alpha,beta,gamma,eps) in IAP['G'])+
    sum(n*d*((1-t+A*((d-1)^2)^(1/(2*beta)))^2+B*((d-1)^2)^a)^b*exp(-C*(d-1)^2-D*(t-1)^2) for(n,a,b,B,C,D,A,beta) in IAP['N'])
end
const STEP=big"1e-35"
function diffvec(f,d,t)
    h=STEP;b=f(d,t);dp=f(d+h,t);dm=f(d-h,t);tp=f(d,t+h);tm=f(d,t-h)
    [b,(dp-dm)/(2h),(tp-tm)/(2h),(dp-2b+dm)/h^2,(tp-2b+tm)/h^2,(f(d+h,t+h)-f(d+h,t-h)-f(d-h,t+h)+f(d-h,t-h))/(4h^2)]
end
function state(T,rho)
    d=rho/RC;t=TC/T
    i=diffvec(ideal,d,t);r=diffvec(residual,d,t)
    phi=i[1]+r[1];pt=i[3]+r[3];ptt=i[5]+r[5];z=1+d*r[2];k=1+2d*r[2]+d^2*r[4]
    cv=-R*t^2*ptt;thermal=z-d*t*r[6]
    [rho*R*T*z,R*T*phi,R*T*(phi+z),R*T*t*pt,R*(t*pt-phi),R*T*(t*pt+z),cv,cv+R*thermal^2/k,R*T*k,rho*R*thermal,i...,r...]
end
function f(T,l,v)
    d1=l/RC;d2=v/RC;t=TC/T
    z(d)=1+d*(residual(d+STEP,t)-residual(d-STEP,t))/(2STEP)
    g(d)=ideal(d,t)+residual(d,t)+z(d)
    [d1*z(d1)-d2*z(d2),g(d1)-g(d2)]
end
function coex(T,l,v)
    # Raw density numerical Jacobian, independent of production log-coordinate
    # analytic Jacobian and damping. Seed supplied near expected solution;
    # the Python fixture solve uses independent ancillary densities.
    h=big"1e-20"
    for _ in 1:20
        F=f(T,l,v);if maximum(abs.(F))<big"1e-55";break;end
        a,b=(f(T,l+h,v)-f(T,l-h,v))/(2h);c,d=(f(T,l,v+h)-f(T,l,v-h))/(2h)
        det=a*d-b*c
        l+=(-d*F[1]+c*F[2])/det;v+=(b*F[1]-a*F[2])/det
    end
    @assert maximum(abs.(f(T,l,v)))<big"1e-45"
    L=state(T,l);V=state(T,v);ds=V[5]-L[5];dh=V[6]-L[6];dv=1/v-1/l
    [V[1],l,v,L[6],V[6],L[5],V[5],dh,ds,dv,ds/dv]
end
@testset "IAPWS95 independent finite difference reference" begin
 for line in eachline(joinpath(@__DIR__,"iapws95-water-fixtures.txt"))
    k,ins,outs=split(line,'|');x=BigFloat.(parse.(Float64,split(ins,',')));y=parse.(Float64,split(outs,','))
    result=k=="C" ? coex(x[1],BigFloat(y[2])*big"1.00001",BigFloat(y[3])*big"0.99999") : state(x[1],x[2])
    for (a,b) in zip(result,y);@test isapprox(Float64(a),b;rtol=1e-12,atol=1e-12);end
 end
end
