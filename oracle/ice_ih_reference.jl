# Independent 512-bit complex Gibbs numerical derivatives and phase equality.
# Reuses direct IAPWS-95 formula from the parent's independent reference,
# not either production derivative recurrence or root path.
include(joinpath(@__DIR__,"iapws95_reference.jl"))
const ITT=big"273.16";const IPT=big"611.657";const IP0=BigFloat(101325);const IS0=big"-3327.33756492168"
const IG=BigFloat[big"-632020.233335886",big".655022213658955",big"-1.89369929326131e-8",big"3.39746123271053e-15",big"-5.56464869058991e-22"]
const IT1=complex(big".0368017112855051",big".0510878114959572");const IT2=complex(big".337315741065416",big".335449415919309")
const IR1=complex(big"44.7050716285388",big"65.6876847463481");const IR20=complex(big"-72.5974574329220",big"-78.1008427112870");const IR21=complex(big"-5.57107698030123e-5",big"4.64578634580806e-5");const IR22=complex(big"2.34801409215913e-11",big"-2.85651142904972e-11")
const MA=BigFloat[big"1195393.37",big"80818.3159",big"3338.26860"];const MB=BigFloat[3,big"25.75",big"103.75"]
const SA=BigFloat[big"-21.2144006",big"27.3203819",big"-6.10598130"];const SB=BigFloat[big".00333333333",big"1.20666667",big"1.70333333"]
function iceg(T,p)
    x=(p-IP0)/IPT;tau=T/ITT
    f(z)=(z-tau)*log(z-tau)+(z+tau)*log(z+tau)-2z*log(z)-tau^2/z
    sum(IG[i]*x^(i-1) for i=1:5)-IS0*T+ITT*real(IR1*f(IT1)+(IR20+IR21*x+IR22*x^2)*f(IT2))
end
function ice_ref_state(T,p)
    v=diffvec(iceg,T,p);g,gt,gp,gtt,gpp,gtp=v;h=g-T*gt
    [g,gp,gt,gpp,gtp,gtt,h,g-p*gp,h-p*gp,-gt,-T*gtt,1/gp,gtp/gp,-gtp/gpp,-gpp/gp,(gtp^2-gtt*gpp)/(gp*gtt)]
end
imelt(T)=IPT*(1+sum(a*(1-(T/ITT)^b) for(a,b) in zip(MA,MB)))
isub(T)=IPT*exp(sum(a*(T/ITT)^b for(a,b) in zip(SA,SB))/(T/ITT))
function isub_u(T)
    x=ITT/T;z=130/T
    sqrt(big"1.1e-5"^2+(big".01"*(x-1))^2+(T>130 ? big"4e-4"*(x-1-log(x)) : big"1.4e-4"+big".04"*(z-1-log(z)))^2)
end
function fluid_pg(T,rho)
    d=rho/RC;t=TC/T;r=residual(d,t);z=1+d*(residual(d+STEP,t)-residual(d-STEP,t))/(2STEP)
    rho*R*T*z,R*T*(ideal(d,t)+r+z)
end
function phase_ref(T,p,rho)
    F(p,r)=begin
        pf,gf=fluid_pg(T,r);[(pf-p)/(RC*R*T),(gf-iceg(T,p))/(R*T)]
    end
    h=big"1e-20"
    for _ in 1:20
        v=F(p,rho);if maximum(abs.(v))<big"1e-55";break;end
        a,b=(F(p+h,rho)-F(p-h,rho))/(2h);c,d=(F(p,rho+h)-F(p,rho-h))/(2h);det=a*d-b*c
        p+=(-d*v[1]+c*v[2])/det;rho+=(b*v[1]-a*v[2])/det
    end
    @assert maximum(abs.(F(p,rho)))<big"1e-45"
    fluid=state(T,rho);ice=ice_ref_state(T,p);ds=fluid[5]-ice[10];dh=fluid[6]-ice[7];dv=1/rho-ice[2]
    [p,rho,ice[1],fluid[3],dh,ds,dv,ds/dv]
end
@testset "Ice Ih 512-bit independent numerical derivatives and two-EOS roots" begin
 for line in eachline(joinpath(@__DIR__,"ice-ih-fixtures.txt"))
    k,ins,outs=split(line,'|');x=BigFloat.(parse.(Float64,split(ins,',')));y=parse.(Float64,split(outs,','));T,p=x
    result=if k=="I"
        ice_ref_state(T,p)
    elseif k=="B"
        fn=p==1 ? imelt : isub;v=fn(T);[v,(fn(T+STEP)-fn(T-STEP))/(2STEP),p==1 ? big".02" : isub_u(T),log(v/IPT)]
    else
        phase_ref(T,BigFloat(y[1])*big".999999",BigFloat(y[2])*big"1.000001")
    end
    for (a,b) in zip(result,y);@test isapprox(Float64(a),b;rtol=1e-12,atol=1e-12);end
 end
end
