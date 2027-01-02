"""Independent exact checks of ThermoKit's model equations. See docs/sympy.md."""
from collections import Counter
import json
from pathlib import Path
import subprocess

import sympy as s


counts = Counter()


def check(lab, claim, residual):
    """Reject a non-zero residual, including an expression left undecided."""
    result = s.simplify(residual)
    if result != 0:
        raise AssertionError(f"{lab} {claim} gave {result}")
    counts[lab] += 1


def gas_equations():
    lab = "ideal-gas"
    T, V, n, R, a, b, d = s.symbols("T V n R a b d", positive=True)
    rho = n / V
    ideal = rho * R * T
    vdw = ideal / (1 - b*rho) - a*rho**2
    virial = ideal * (1 + (b - a/(R*T))*rho + b**2*rho**2)
    check(lab, "third virial", vdw.series(n, 0, 4).removeO() - virial)

    # At fixed amount, write S = n R (d/2 ln(T/T0) + F(V)). Additive
    # constants in F cancel. Require V > nb, T > 0. The ODE of an adiabat
    # follows from T dS = dU + P dV, using dT/dV = -2 T F'(V)/d.
    V0, T0 = s.symbols("V0 T0", positive=True)
    for model, pressure, attraction, F in [
        ("ideal", ideal, 0, s.log(V/V0)),
        ("vdw", vdw, a, s.log((V-n*b)/(V0-n*b))),
        ("virial", virial, a, s.log(V/V0) - b*rho - (b*rho)**2/2),
    ]:
        U = d*n*R*T/2 - attraction*n**2/V
        S = n*R*(d*s.log(T/T0)/2 + F)
        check(lab, model + " caloric consistency", T*pressure.diff(T) - pressure - U.diff(V))
        # Helmholtz free energy generates both the pressure and entropy.
        A = U - T*S
        check(lab, model + " pressure from A", -A.diff(V) - pressure)
        check(lab, model + " entropy from A", -A.diff(T) - S)
        W = n*R*T*(F - F.subs(V, V0)) + attraction*n**2*(1/V - 1/V0)
        check("first-law", model + " isothermal work", W.diff(V) - pressure)
        check("first-law", model + " adiabatic work",
              U.diff(V) - U.diff(T)*2*T*F.diff(V)/d + pressure)
    for dim in [2, 3]:
        temp = T0 * (V0/V)**s.Rational(2, dim)
        check(lab, f"{dim}D ideal adiabat", (dim*n*R*temp/2).diff(V) + n*R*temp/V)

    # Two routes through opposite corners of the same pressure-volume rectangle.
    P, p, v = s.symbols("P p v", positive=True)
    q_first = d*V*(p-P)/2 + (d+2)*p*(v-V)/2
    q_last = (d+2)*P*(v-V)/2 + d*v*(p-P)/2
    check("first-law", "ideal route difference", q_first - q_last - (p-P)*(v-V))
    # For any state function U the isochoric and isobaric increments telescope.
    U = s.Function("U")

    def heat(p1, v1, p2, v2):
        return U(p2, v2) - U(p1, v1) + p1*(v2-v1)

    check("first-law", "general route difference",
          heat(P, V, p, V) + heat(p, V, p, v)
          - heat(P, V, P, v) - heat(P, v, p, v) - (p-P)*(v-V))

    # A path by hand: the insulated piston, then heat with the piston locked. The closed
    # form of the van der Waals adiabat follows from dU = -P dV.
    for dim in [2, 3]:
        temp = T0*((V0-n*b)/(V-n*b))**s.Rational(2, dim)
        check("first-law", f"{dim}D van der Waals adiabat",
              (dim*n*R*temp/2 - a*n**2/V).diff(V) + n*R*temp/(V-n*b) - a*n**2/V**2)
    T1, T2 = s.symbols("T1 T2", positive=True)
    push, warm = -(U(T1, v) - U(T0, V)), U(T2, v) - U(T1, v)
    check("first-law", "insulated push, then locked heat", warm - push - (U(T2, v) - U(T0, V)))

    # A load that changes at once: the last temperature that the lab uses balances the books
    # and gives the gas the pressure of the load.
    for dim in [2, 3]:
        c, slope = dim*n*R/2, n*R/(v-n*b)
        last = (c*T0 - a*n**2*(v-V)/(V*v) + a*n**2*(v-V)/v**2)/(c + slope*(v-V))
        load = slope*last - a*n**2/v**2
        check("first-law", f"{dim}D load at once",
              c*(last-T0) - a*n**2*(1/v-1/V) + load*(v-V))
    # Between leaking walls: the temperature solves its equation, and the heat and the work
    # of the piston add up to the change of energy.
    f, x, pull, room, c = s.symbols("f x pull room c", positive=True)
    temp = pull*room/x + (T0-pull*room/x)*s.exp(-x*f)
    check("first-law", "leak in time", temp.diff(f) + x*temp - pull*room)
    mean = s.integrate(temp, (f, 0, 1))
    check("first-law", "leak over a stroke",
          c*(temp.subs(f, 1)-T0) - c*pull*(room-mean) + c*(x-pull)*mean)
    check("first-law", "mean temperature of a stroke",
          mean - T0*(1-s.exp(-x))/x - pull*room*(1-(1-s.exp(-x))/x)/x)


def distributions():
    lab = "ideal-gas"
    # Canonical, non-relativistic particles with separable kinetic energy.
    # Integrate the radial measure using x = speed / sigma, sigma² = RT/M.
    x, R, T, M = s.symbols("x R T M", positive=True)
    sigma = s.sqrt(R*T/M)
    for d, area, mean in [(2, 2*s.pi, s.sqrt(s.pi/2)), (3, 4*s.pi, s.sqrt(8/s.pi))]:
        density = area*x**(d-1)*s.exp(-x**2/2) / (2*s.pi)**s.Rational(d, 2)
        def moment(k):
            return s.integrate((sigma*x)**k*density, (x, 0, s.oo))
        check(lab, f"{d}D speed normalisation", moment(0) - 1)
        check(lab, f"{d}D mean speed", moment(1) - sigma*mean)
        check(lab, f"{d}D equipartition", M*moment(2)/2 - d*R*T/2)
        check(lab, f"{d}D mode", density.diff(x)/density - ((d-1)/x - x))

    # Wavelength Planck spectrum in x = hc/(lambda k_B T). The non-zero
    # root of the numerator gives the peak used by blackbody.js.
    radiance = x**5/(s.exp(x)-1)
    check(lab, "Wien peak equation",
          x*(1-s.exp(-x))*radiance.diff(x)/radiance - (5*(1-s.exp(-x))-x))


def thermal_contact():
    lab = "temperature"
    # For fixed size (area or volume) and amount, U = C T, C = d n R / 2.
    U, Ca, Cb, a, b = s.symbols("U Ca Cb a b", positive=True)
    entropy = Ca*s.log(U/(Ca*a))
    check(lab, "inverse temperature at fixed size", entropy.diff(U) - 1/(U/Ca))

    # Positive Q passes from A to B. The allowed interval is -Cb b < Q < Ca a.
    Q, f = s.symbols("Q f", real=True)
    ta, tb = a-Q/Ca, b+Q/Cb
    ds = entropy.subs(U, Ca*ta) + Cb*s.log(tb/b)
    check(lab, "total energy", Ca*(ta-a) + Cb*(tb-b))
    check(lab, "entropy slope", ds.diff(Q) - (1/tb - 1/ta))
    check(lab, "strict concavity", ds.diff(Q, 2) + 1/(Ca*ta**2) + 1/(Cb*tb**2))

    # Equilibrium maximises S. For 0 <= f <= 1, dS/df is non-negative
    # for either sign of the initial temperature difference.
    q_eq = s.solve(ds.diff(Q), Q)[0]
    check(lab, "equilibrium temperature", ta.subs(Q, q_eq) - (Ca*a+Cb*b)/(Ca+Cb))
    A, B = ta.subs(Q, f*q_eq), tb.subs(Q, f*q_eq)
    check(lab, "temperature gap", A-B - (1-f)*(a-b))
    check(lab, "entropy production", ds.subs(Q, f*q_eq).diff(f)
          - Ca*Cb*(1-f)*(a-b)**2/((Ca+Cb)*A*B))

    # At the same progress, removing one of three translational degrees
    # of freedom scales both heat capacities by 2/3. Compare both paths.
    ratio = s.Rational(2, 3)
    plane = {Ca: ratio*Ca, Cb: ratio*Cb}
    check(lab, "planar heat transfer", q_eq.subs(plane) - ratio*q_eq)
    check(lab, "planar temperature", A.subs(plane) - A)
    gain = ds.subs(Q, f*q_eq)
    check(lab, "planar entropy gain", gain.subs(plane) - ratio*gain)


def contact_in_time():
    lab = "temperature"
    Ca, Cb, G, t, a, b, T = s.symbols("Ca Cb G t a b T", positive=True)
    # The link carries G (Ta - Tb). The difference dies away with one time constant.
    fall = s.exp(-G*(Ca+Cb)*t/(Ca*Cb))
    end = (Ca*a+Cb*b)/(Ca+Cb)
    ta, tb = end + Cb*(a-b)*fall/(Ca+Cb), end - Ca*(a-b)*fall/(Ca+Cb)
    check(lab, "heat out of A", Ca*ta.diff(t) + G*(ta-tb))
    check(lab, "heat into B", Cb*tb.diff(t) - G*(ta-tb))
    check(lab, "start", (ta-a).subs(t, 0)**2 + (tb-b).subs(t, 0)**2)
    made = Ca*s.log(ta/a) + Cb*s.log(tb/b)
    check(lab, "entropy made in time", made.diff(t) - G*(ta-tb)**2/(ta*tb))

    # Nitrogen turns about two axes in space and one in the plane, and vibrates.
    R, V, d = s.symbols("R V d", positive=True)
    x = V/T
    U = (d-s.Rational(1, 2))*R*T + R*V/(s.exp(x)-1)
    S = (d-s.Rational(1, 2))*R*s.log(T) + R*(x/(s.exp(x)-1) - s.log(1-s.exp(-x)))
    check(lab, "nitrogen heat capacity", U.diff(T) - (d-s.Rational(1, 2))*R - R*x**2*s.exp(x)/(s.exp(x)-1)**2)
    check(lab, "nitrogen entropy", T*S.diff(T) - U.diff(T))
    # Debye's function D has the derivative d (1/(e^y - 1) - D/y) in d dimensions.
    D = s.Function("D")
    y = s.symbols("y", positive=True)
    slope = d*(1/(s.exp(y)-1) - D(y)/y)
    U, S = d*R*D(y)/y, R*((d+1)*D(y) - d*s.log(1-s.exp(-y)))
    heat = d*R*((d+1)*D(y) - d*y/(s.exp(y)-1))
    def warm(f):  # d/dT at y = V/T, in units of 1/V
        return -y**2*f.diff(y).subs(D(y).diff(y), slope)
    check(lab, "Debye heat capacity", s.expand(warm(U) - heat))
    check(lab, "Debye entropy", s.expand(warm(S)/y - heat))

    # A head-on collision of an atom with one of another mass.
    m, w, u, v = s.symbols("m w u v", positive=True)
    after = ((m-w)*u + 2*w*v)/(m+w)
    other = ((w-m)*v + 2*m*u)/(m+w)
    check(lab, "collision momentum", m*(u-after) + w*(v-other))
    check(lab, "collision energy", m*(u**2-after**2) + w*(v**2-other**2))
    given = m*(u**2-after**2)/2
    check(lab, "collision transfer", given - 4*m*w/(m+w)**2*(m*u**2/2-w*v**2/2) + 2*m*w*(m-w)*u*v/(m+w)**2)


def temperature_by_hand_and_chance():
    lab = "temperature"
    # A torch or dry ice holds its temperature, so it is the partner with endless heat capacity.
    C, M, G, t, T, tool = s.symbols("C M G t T tool", positive=True)
    now = tool + (T-tool)*s.exp(-G*t/C)
    check(lab, "heat from a tool", C*now.diff(t) - G*(tool-now))
    fall, end = s.exp(-G*(C+M)*t/(C*M)), (C*T+M*tool)/(C+M)
    check(lab, "a tool is an endless body", s.limit(end + M*(T-tool)*fall/(C+M), M, s.oo) - now)

    # A packet e changes Omega of N atoms by (1 + e/U)^(3N/2), with U = 3 N k T/2.
    e, k, N = s.symbols("e k N", positive=True)
    check(lab, "arrangements of a large gas", s.limit((1+e/(3*N*k*T/2))**(3*N/2), N, s.oo) - s.exp(e/(k*T)))
    # The motion in a plane, m (x^2 + y^2)/2, of a Maxwell distribution.
    m, r, E = s.symbols("m r E", positive=True)
    plane = m/(2*s.pi*k*T)*s.exp(-m*r**2/(2*k*T))*2*s.pi*r
    check(lab, "energy of one atom", (plane/(m*r)).subs(r, s.sqrt(2*E/m)) - s.exp(-E/(k*T))/(k*T))
    check(lab, "its mean", s.integrate(E*s.exp(-E/(k*T))/(k*T), (E, 0, s.oo)) - k*T)

    # Heat in a head-on hit is exponential both ways, with the means p and q. Its transform is
    # that of h r^2/2 + c r z with r^2/2 exponential and z normal.
    a, b, z = s.symbols("a b z", positive=True)
    h, c = z*(a-b), s.sqrt(2)*s.sqrt(z*a*b)
    p, q = (s.sqrt(h**2+2*c**2)+h)/2, (s.sqrt(h**2+2*c**2)-h)/2
    i = s.symbols("i")
    check(lab, "heat of a hit", s.expand((1-i*p)*(1+i*q) - (1-i*h-i**2*c**2/2)))
    check(lab, "backward heat", 1/q - 1/p - (1/b - 1/a))

    # Magnets with two states: the entropy of arrangements gives the temperature on both sides of a half.
    R, gap, share = s.symbols("R gap p", positive=True)
    S = -R*(share*s.log(share) + (1-share)*s.log(1-share))
    beta = S.diff(share)/(R*gap)
    check(lab, "temperature of magnets", s.expand_log(beta - s.log((1-share)/share)/gap, force=True))
    check(lab, "magnets turned over", s.expand_log(beta + beta.subs(share, 1-share), force=True))
    U = R*gap/(s.exp(gap/T)+1)
    check(lab, "heat capacity of magnets", U.diff(T) - (R*(gap/(2*T)/s.cosh(gap/(2*T)))**2).rewrite(s.exp))


def reservoirs():
    # H > C > 0, positive entropy transfer ds, two fixed-temperature baths.
    H, C, ds, generated, q_in = s.symbols("H C ds Sgen Qin", positive=True)
    hot, rejected = H*ds, C*ds
    work = hot - rejected
    check("carnot", "reversible efficiency", work/hot - (1-C/H))
    check("carnot", "reversed cooling COP", rejected/work - C/(H-C))
    check("carnot", "reversed heating COP", hot/work - H/(H-C))
    # Clausius balance for an arbitrary cyclic engine. Loss is C times
    # the entropy generated, so eta cannot exceed Carnot when Sgen >= 0.
    q_out = s.Symbol("Qout")
    loss = s.solve(s.Eq(q_out/C - q_in/H, generated), q_out)[0]
    check("carnot", "irreversible work deficit", q_in*(1-C/H) - (q_in-loss) - C*generated)


def piston_engines():
    # k is the isentropic compression temperature ratio. Heat capacities
    # include the whole trapped charge. gamma = g > 1.
    k, g, cutoff, Q, cv, T = s.symbols("k g cutoff Q cv T", positive=True)
    otto_exit = (k*T+Q/cv)/k
    check("engines", "Otto heat rejected", cv*(otto_exit-T) - Q/k)
    diesel_exit = k*T*cutoff * cutoff**(g-1)/k
    diesel_in = g*cv*k*T*(cutoff-1)
    fraction = (cutoff**g-1)/(g*k*(cutoff-1))
    check("engines", "Diesel rejection fraction", cv*(diesel_exit-T)/diesel_in - fraction)
    check("engines", "small Diesel heat input", s.limit(fraction, cutoff, 1) - 1/k)

    # Changes of flywheel energy, atmospheric work and useful shaft work.
    x = s.Symbol("x", real=True)
    V, u, omega = (s.Function(key, positive=True)(x) for key in ("volume", "energy", "omega"))
    inertia, P, P0, load = s.symbols("I P P0 load", positive=True)
    K = inertia*omega**2/2
    torque = (P-P0)*V.diff(x)-load
    accel = torque/inertia
    check("engines", "angular acceleration per crank angle",
          K.diff(x).subs(omega.diff(x), accel/omega) - torque)

    lab = "four-stroke"
    full, supply, ratio, compression = s.symbols("Vmax Ts B c", positive=True)
    factor = (V/full)**(g-1)
    check(lab, "closed cylinder integrating factor",
          (u*factor).diff(x) - factor*(u.diff(x)+(g-1)*u*V.diff(x)/V))
    rate = s.pi*s.sin(s.pi*x)/2
    check(lab, "normalised burn", s.integrate(rate, (x, 0, 1))-1)
    check(lab, "burn fraction", s.integrate(rate, (x, 0, x)) - (1-s.cos(s.pi*x))/2)
    # Exhaust blowdown reduces trapped mass by B^(-1/g). With c>1,
    # clearance gas plus fresh charge must reproduce the next residual.
    residual = supply*(ratio**(1/g)-1/compression)/(1-1/compression)
    trapped = P0*full*(1/(compression*residual) + (1-1/compression)/supply)
    check(lab, "periodic mass after blowdown", trapped*ratio**(-1/g) - P0*full/residual)
    # Constant-pressure intake. Use total enthalpy entering with fresh air.
    H = g*P0*(V-full/compression)/(g-1)
    check(lab, "intake work", (H - P0*(V-full/compression)/(g-1)).diff(x) - P0*V.diff(x))


def stirling():
    lab = "stirling"
    x = s.Symbol("angle", real=True)
    R, cv, H, C, ratio, recovery = s.symbols("R cv H C ratio epsilon", positive=True)
    r, length = s.symbols("r length", positive=True)
    pin = -r*s.cos(x)
    wrist = pin - s.sqrt(length**2-r**2*s.sin(x)**2)
    check(lab, "rigid rod", (wrist-pin)**2 + (r*s.sin(x))**2 - length**2)
    check(lab, "normalised slider rate",
          wrist.diff(x)/(2*r) - s.sin(x)*(1+r*s.cos(x)/(pin-wrist))/2)

    # Arbitrary varying specific volumes, both gas spaces isothermal.
    vh, vc = (s.Function(key, positive=True)(x) for key in ("vh", "vc"))
    pressure = R/(vh/H + vc/C)
    hot_fraction = pressure*vh/(R*H)
    check(lab, "gamma mean temperature",
          C + (H-C)*hot_fraction - pressure*(vh+vc)/R)
    check(lab, "gamma mass transfer", hot_fraction.diff(x) -
          H*C*(vh.diff(x)*(vh+vc) - vh*(vh+vc).diff(x))/(C*vh+H*vc)**2)
    # The last term integrates to zero on a closed cycle. Thus the two
    # P dv integrals obey W = eta_Carnot * integral(P dv_hot).
    check(lab, "gamma perfect regeneration",
          pressure*((vh+vc).diff(x) - (1-C/H)*vh.diff(x)) + R*C*pressure.diff(x)/pressure)

    # A displacer moves air without changing the total. In an alpha engine with
    # equal rods and cranks at x +- h, the total is the same at x and -x.
    still, sweep, small = s.symbols("still sweep small", positive=True)
    lift, out = (s.Function(key)(x) for key in ("lift", "out"))
    check(lab, "displacer keeps the total", (
        (still+sweep*lift) + (still+sweep*(1-lift)+small*out)).diff(x) - small*out.diff(x))
    half = s.Symbol("half", real=True)
    travel = lambda a: length+r-r*s.cos(a)-s.sqrt(length**2-r**2*s.sin(a)**2)
    total = travel(x+half)+travel(x-half)
    check(lab, "alpha volume is even", total-total.subs(x,-x))
    # A steady pressure of the room on a piston does no net work in a turn.
    check(lab, "room pressure over a turn", travel(2*s.pi+half)-travel(half))

    loss = (1-recovery)*cv*(H-C)
    heat = R*H*s.log(ratio) + loss
    rejected = R*C*s.log(ratio) + loss
    check(lab, "ideal regenerator balance", heat - rejected - R*(H-C)*s.log(ratio))
    check(lab, "ideal regenerator entropy generation",
          rejected/C - heat/H - (1-recovery)*cv*(H-C)**2/(H*C))


def stirling_extras():
    """What hands, the bulb and the plots of the Stirling engine add."""
    lab = "stirling"
    inertia, impulse, speed, k, tau = s.symbols("I J omega k tau", positive=True)
    gain = s.integrate(impulse/tau/inertia, (s.Symbol("t"), 0, tau))
    check(lab, "a kick is torque times time", gain - impulse/inertia)
    check(lab, "energy of a kick", inertia*(speed+gain)**2/2 - inertia*speed**2/2
          - impulse*speed - impulse**2/(2*inertia))
    # A pad that cools, or a bulb that takes a steady power.
    t, start, end = s.symbols("t T_0 T_end", positive=True)
    warm = end+(start-end)*s.exp(-t/tau)
    check(lab, "approach to a temperature", tau*warm.diff(t) - (end-warm))
    check(lab, "approach starts at the temperature there", warm.subs(t, 0) - start)
    # Ideal air per kilogram with zero entropy at T0 and P0.
    T, P, R, cv, T0, P0, v = s.symbols("T P R c_v T_0 P_0 v", positive=True)
    entropy = (cv+R)*s.log(T/T0) - R*s.log(P/P0)
    gibbs = (cv+R)*T - T*entropy
    check(lab, "entropy from the Gibbs energy", gibbs.diff(T) + entropy)
    check(lab, "volume from the Gibbs energy", gibbs.diff(P) - R*T/P)
    at_volume = entropy.subs(P, R*T/v)
    free = cv*T - T*at_volume
    check(lab, "entropy from the Helmholtz energy", free.diff(T) + at_volume)
    check(lab, "pressure from the Helmholtz energy", free.diff(v) + R*T/v)
    enthalpy, inner = (cv+R)*T, cv*T
    check(lab, "temperature from the enthalpy", enthalpy.diff(T) - T*entropy.diff(T))
    check(lab, "temperature from the internal energy", inner.diff(T) - T*at_volume.diff(T))
    # Light through a sphere round the bulb does not depend on its radius.
    r, power = s.symbols("r p", positive=True)
    check(lab, "light through every sphere", 4*s.pi*r**2*(power/(4*s.pi*r**2)) - power)
    check(lab, "glare keeps its shape", k**2*power/(k*r)**2 - power/r**2)
    # The generator gives the most at a given speed where half of the resistance is outside.
    share, grip = s.symbols("share grip", positive=True)
    check(lab, "best share of the coil", (grip*share*(1-share)).diff(share).subs(share, s.Rational(1, 2)))
    # Travel of a slider, and the same engine turned backwards.
    x, lead, crank = s.symbols("x phi r_c", real=True, positive=True)
    rod = s.Symbol("L", positive=True)
    travel = lambda a: crank+rod-crank*s.cos(a)-s.sqrt(rod**2-crank**2*s.sin(a)**2)
    check(lab, "the displacer trails when it turns backwards", travel(-x+lead) - travel(x-lead))
    check(lab, "its rate changes sign", travel(-x+lead).diff(x) - travel(x-lead).diff(x))


def driven_stirling():
    """An engine that runs by itself, with rates per radian of the shaft."""
    lab = "stirling"
    x = s.Symbol("angle", real=True)
    cv, R, heat_h, heat_c, leak = s.symbols("cv R Q_h Q_c leak", real=True, positive=True)
    gamma, cp = 1+R/cv, cv+R
    p, vh, vc = (s.Function(key, positive=True)(x) for key in ("p", "vh", "vc"))
    rate, flow = s.symbols("rate flow", real=True)
    arrives, leaves = s.symbols("arrives leaves", positive=True)
    # A space at one temperature holds m cv T = P V cv/R. Its first law has the heat
    # of the wall, the enthalpy of the air that enters and the work.
    energy = lambda v: (p*v*cv/R).diff(x).subs(p.diff(x), rate)
    hot_law = energy(vh) - (heat_h + cp*flow*arrives - p*vh.diff(x))
    cold_law = energy(vc) - (heat_c - cp*flow*leaves - leak - p*vc.diff(x))
    # The closed form of the lab, for a flow that is positive towards the hot space.
    k = gamma/(gamma-1)
    h = (heat_h - k*p*vh.diff(x))/vh
    c = (heat_c - leak - k*p*vc.diff(x))/vc
    found = (c-h)/(cp*(arrives/vh + leaves/vc))
    common = {flow: found, rate: (gamma-1)*(h + cp*found*arrives/vh)}
    check(lab, "shared pressure rate, hot space", hot_law.subs(common))
    check(lab, "shared pressure rate, cold space", cold_law.subs(common))

    # A share of the air passes a matrix with a straight profile. Integrate the heat
    # equation C T' = -share m' cp dT/dx, with the heat that air brings to the end
    # where it enters, against 1 and 2z - 1. First towards the hot end, z = 1.
    C, share, tc, th, warm, cool, z = s.symbols("C share tc th warm cool z", positive=True)
    m = s.Symbol("m", positive=True)
    slope = (cool+(warm-cool)*z).diff(z)
    d_mean, d_half = s.symbols("d_mean d_half")
    stored = C*(d_mean + d_half*(2*z-1))
    for name, way, at, entry, given in [
        ("towards the hot space", 1, 0, tc-cool, tc+share*(warm-tc)-tc),
        ("towards the cold space", -1, 1, th-warm, th-share*(th-cool)-th),
    ]:
        # What the air gains is what the matrix loses.
        mean = -m*cp*given/C
        half = 3*m*cp*share*(cool-tc if way > 0 else th-warm)/C
        for weight, which in [(s.Integer(1), "energy"), (2*z-1, "tilt")]:
            right = s.integrate(-way*share*m*cp*slope*weight, (z, 0, 1))
            right += share*m*cp*entry*weight.subs(z, at)
            left = s.integrate(stored*weight, (z, 0, 1))
            check(lab, f"regenerator {which} {name}",
                  (left-right).subs({d_mean: mean, d_half: half}))

    # Energy of both spaces and the matrix changes by heat, work and leak only.
    matrix = -cp*flow*(arrives-leaves)
    check(lab, "energy of air and regenerator", (energy(vh)+energy(vc)+matrix
          - (heat_h+heat_c-p*(vh+vc).diff(x)-leak)).subs(common))

    # Without heat, leak or regenerator and with one temperature the air is adiabatic.
    pressure = common[rate].subs({heat_h: 0, heat_c: 0, leak: 0, leaves: arrives})
    check(lab, "adiabatic limit", pressure/p + gamma*(vh+vc).diff(x)/(vh+vc))
    # With perfect heat transfer each space stays at the temperature of its wall. The
    # flow is then the rate of the hot mass of the ideal engine.
    H, K, mass = s.symbols("H K mass", positive=True)
    ideal = mass*R/(vh/H+vc/K)
    hot_mass = ideal*vh/(R*H)
    inflow = hot_mass.diff(x)
    walls = {heat_h: (ideal*vh*cv/R).diff(x) + ideal*vh.diff(x) - cp*inflow*arrives,
             heat_c: (ideal*vc*cv/R).diff(x) + ideal*vc.diff(x) + cp*inflow*leaves, leak: 0}
    check(lab, "isothermal limit", (found.subs(walls).subs(p, ideal)-inflow).doit())

    # A magnet with coupling b turns in a circuit of coil r and load l.
    b, r, load, omega, inertia = s.symbols("b r load omega inertia", positive=True)
    current = b*omega/(r+load)
    part = r/(r+load)
    grip = b**2*omega/r # torque of a short circuit
    check(lab, "power of the load", current**2*load - omega*grip*part*(1-part))
    check(lab, "heat of the coil", current**2*r - omega*grip*part**2)
    check(lab, "matched load", s.Rational(1, 4)-part*(1-part)-(part-s.Rational(1, 2))**2)


def turbine():
    # k = (P2/P1)^(R/cp), with k>1 and efficiencies in (0, 1].
    k, cp, T, Q, compressor, turbine_eta = s.symbols("k cp T Q ec et", positive=True)
    t2 = T*(1+(k-1)/compressor)
    t3 = t2 + Q/cp
    t4 = t3*(1-(1-1/k)*turbine_eta)
    net = cp*((t3-t4) - (t2-T))
    check("brayton", "steady flow balance", net - (Q-cp*(t4-T)))
    check("brayton", "ideal compressor and turbine",
          net.subs({compressor: 1, turbine_eta: 1})/Q - (1-1/k))
    # Ratios inside log(T_actual/T_isentropic) exceed one in lossy stages.
    check("brayton", "compressor entropy factor",
          t2/(k*T) - 1 - (1-compressor)*(k-1)/(compressor*k))
    check("brayton", "turbine entropy factor", t4/(t3/k) - 1 - (1-turbine_eta)*(k-1))
    # A running compressor. Its head touches the straight line of its work at u = 3/2.
    u, rise, pace = s.symbols("u rise pace", positive=True)
    head = 1 - 25*rise/16 + rise*(1 + 3*u/2 - u**3/2)
    check("brayton", "compressor against its line of work",
          1 + 15*rise/8*(s.Rational(3, 2)-u) - head - rise/2*(u-s.Rational(3, 2))**2*(u+3))
    check("brayton", "blades at half the speed of the gas", (pace*(2-pace)).diff(pace).subs(pace, 1))

    lam, carbon, hydrogen, nitrogen, oxygen = s.symbols("lambda C H N O", positive=True)
    # Independent atom labels make equality here a polynomial balance of
    # each species of atom, irrespective of how masses are rounded.
    for c, h in [(1, 4), (0, 2)]:
        o2 = c + s.Rational(h, 4)
        ballast = s.Rational(376, 100)*lam*o2*2*nitrogen
        feed = c*carbon + h*hydrogen + lam*o2*2*oxygen + ballast
        products = (c*(carbon+2*oxygen) + h*(2*hydrogen+oxygen)/2
                    + (lam-1)*o2*2*oxygen + ballast)
        check("combustion", f"C{c}H{h} atom balance", feed-products)
        air = lam*o2*2*oxygen + ballast
        stoich = air/(lam*(c*carbon+h*hydrogen))
        check("combustion", f"C{c}H{h} product mass per kg air",
              products/air - (1 + 1/(stoich*lam)))
    # Water leaves as vapour. Use the stated NIST formation enthalpies
    # (kJ/mol) to validate the per-mole LHV constants in sympy_models.py.
    check("combustion", "methane LHV",
          s.Rational("393.51") + 2*s.Rational("241.826") - s.Rational("74.87") - s.Rational("802.292"))


def lost_work():
    """What comes out and T0 times the entropy made in each step are what goes in."""
    T0, cold, warm = s.symbols("T0 cold warm", positive=True)
    h1, h2, h3, h4, s1, s2, s3, s4 = s.symbols("h1:5 s1:5", real=True)
    steps = T0*(s2-s1) + T0*(s3-s2) + T0*(s4-s3)
    thrown = (h4-h1) - T0*(s4-s1)
    for lab in ("brayton", "rankine"):
        check(lab, "lost work", (h3-h4)-(h2-h1) + steps + thrown - (h3-h2))
    # A valve keeps h, and the evaporator boils at one temperature.
    valve = {h4: h3, s4: s1-(h1-h3)/cold}
    fridge = ((h1-h4)*(T0/cold-1) + T0*(s2-s1) + (h2-h3)-T0*(s2-s3) + T0*(s4-s3) - (h2-h1))
    check("refrigeration", "lost work of a refrigerator", fridge.subs(valve))
    pump = ((h2-h3)*(1-cold/warm) + cold*(s2-s1) + cold*((h2-h3)/warm-(s2-s3)) + cold*(s4-s3) - (h2-h1))
    check("refrigeration", "lost work of a heat pump", pump.subs(valve))

    # A jet that leaves at u9 from air at u0, in m/s with h in kJ/kg.
    u0, u9, h0, h9, s0, s9, slow = s.symbols("u0 u9 h0 h9 s0 s9 slow", real=True)
    heat = h9-h0 + (u9**2-u0**2)/2000
    check("ramjet", "lost work", u0*(u9-u0)/1000 + T0*(slow-s0) + T0*(s9-slow)
          + (u9-u0)**2/2000 + h9-h0-T0*(s9-s0) - heat)

    # Air at T could still do cp(T - T0) - T0 s. The tube mixes no energy away.
    cp, f, inlet, outlet, hot = s.symbols("cp f inlet outlet hot", positive=True)
    si, sc, sh = s.symbols("si sc sh", real=True)
    worth = lambda T, entropy: cp*(T-T0) - T0*entropy
    balance = {hot: (inlet-f*outlet)/(1-f)}
    check("vortex", "lost work", (f*worth(outlet, sc) + (1-f)*worth(hot, sh)
          + T0*(f*sc+(1-f)*sh-si) - worth(inlet, si)).subs(balance))

    cv, t4, Q = s.symbols("cv t4 Q", positive=True)
    made = T0*cv*s.log(t4/T0)
    check("engines", "lost work", (Q-cv*(t4-T0)) + made + (cv*(t4-T0)-made) - Q)


def propulsion():
    R, T, M, Q, p = s.symbols("R T M Q p", positive=True)
    cp = 7*R/2
    factor = 1 + M**2/5
    speed_sq = 1000*s.Rational(7, 5)*R*T*M**2
    check("ramjet", "stagnation enthalpy in kJ/kg", cp*T*(factor-1) - speed_sq/2000)
    # p = Pt,exit/Pambient > 1, matched nozzle, negligible fuel mass.
    exit_mach_sq = 5*(p**(R/cp)-1)
    check("ramjet", "nozzle pressure recovery", (1+exit_mach_sq/5)**(cp/R) - p)
    exit_temp = (T*factor + Q/cp)/(1+exit_mach_sq/5)
    exit_speed_sq = 1000*s.Rational(7, 5)*R*exit_temp*exit_mach_sq
    check("ramjet", "burner and nozzle energy",
          cp*(exit_temp-T) + (exit_speed_sq-speed_sq)/2000 - Q)
    # Heating at a fixed Mach number. With Tt as the variable, T and u**2 go as Tt, and
    # the momentum equation dP = -rho u du gives the total pressure.
    Tt, start = s.symbols("Tt start", positive=True)
    static = Tt/factor
    total = p*(Tt/start)**(-s.Rational(7, 10)*M**2)
    pressure = total*factor**(-cp/R)
    flow = s.sqrt(1000*s.Rational(7, 5)*R*static)*M
    check("ramjet", "momentum along the burner",
          pressure.diff(Tt) + pressure/(R*static)*flow*flow.diff(Tt)/1000)
    check("ramjet", "no thrust without heat or losses",
          exit_speed_sq.subs({p: factor**(cp/R), Q: 0}) - speed_sq)
    # In flight. The speed stays where the exhaust is faster by half the drag coefficient.
    rho, u, area, drag = s.symbols("rho u area drag", positive=True)
    exhaust = u*(1+drag/2)
    check("ramjet", "level flight at a constant speed",
          rho*u*area*(exhaust-u) - rho*u**2*drag*area/2)
    # What passes through an area at Mach M goes as Pt/sqrt(Tt) times M/(1+M^2/5)^3.
    check("ramjet", "mass flow through a throat",
          p*factor**(-cp/R)/(R*Tt/factor)*M*s.sqrt(1000*s.Rational(7, 5)*R*Tt/factor)
          - s.sqrt(1400/R)*p/s.sqrt(Tt)*M/factor**3)

    fuel, oxidant, f, energy = s.symbols("fuel oxidant f energy", positive=True)
    for name, sf, so in [("fuel", 0, f), ("oxidiser", f, 0), ("full", f, f)]:
        upper, lower = (1-sf)*fuel+so*oxidant, sf*fuel+(1-so)*oxidant
        check("staged-combustion", name + " mass routing", upper + lower - fuel - oxidant)
        # For f < 1/2, oxygen limits the upper branch and fuel limits
        # the lower one. The stoichiometric O2/CH4 mass ratio is 4.
        early = energy*5*(oxidant*so/4 + fuel*sf)
        # The main chamber burns the remaining stoichiometric charge.
        # Use its unsplit equivalent fraction to check the preburn ledger.
        branches = 2 if name == "full" else 1
        main = energy*(1-branches*f)*(fuel+oxidant)
        check("staged-combustion", name + " heat release",
              (early + main - energy*(fuel+oxidant)).subs(oxidant, 4*fuel))


def real_fluids():
    h1, h2, h3, h4, h_ideal = s.symbols("h1 h2 h3 h4 h_s")
    vf, dp, kappa, T, eta = s.symbols("vf dp kappa T eta", positive=True)
    # Isentropic pump dh = v dp, with linearised liquid volume.
    pump = vf*dp*(1-kappa*dp/2)
    check("rankine", "liquid compressibility correction", pump.diff(dp) - vf*(1-kappa*dp))
    check("rankine", "heat and shaft work",
          (h3-h2) - (h4-h1) - ((h3-h4)-(h2-h1)))
    work = (h3-h4) - (h2-h1)
    check("rankine", "turbine work sensitivity",
          work.subs(h4, h3-eta*(h3-h_ideal)).diff(eta) - (h3-h_ideal))

    cooling = h1-h4
    check("refrigeration", "heating minus cooling COP with isenthalpic valve",
          ((h2-h3)-cooling).subs(h4, h3)/(h2-h1) - 1)
    check("refrigeration", "compressor efficiency dependence",
          (cooling/(h2-h1)).subs(h2, h1+(h_ideal-h1)/eta) - eta*cooling/(h_ideal-h1))
    # At phase coexistence g_f = g_g, implying h_fg = T s_fg.
    # With a two-phase outlet, h and s therefore yield the same quality.
    sf, sg, hf, hg, s_in, x = s.symbols("sf sg hf hg s_in x")
    latent = s.solve(s.Eq(hf-T*sf, hg-T*sg), sg)[0]-sf
    h_wet = hf + x*(hg-hf)
    check("rankine", "saturated mixture isentropic expansion",
          h_wet.subs(x, (s_in-sf)/latent) - hf - T*(s_in-sf))
    check("refrigeration", "valve mixture entropy",
          (x*latent).subs(x, (h3-hf)/(hg-hf)) - (h3-hf)/T)


def vortex():
    f, gap, T, cp, R, pressure = s.symbols("f gap T cp R p", positive=True)
    cold, hot = T-(1-f)*gap, T+f*gap
    cooling = cp*f*(T-cold)
    check("vortex", "outlet balance", f*cold + (1-f)*hot - T)
    check("vortex", "cooling slope", cooling.diff(f) - cp*(1-2*f)*gap)
    check("vortex", "maximum cooling at half split",
          cp*gap/4 - cooling - cp*gap*(f-s.Rational(1, 2))**2)
    # Factor the ideal drop out of the entropy balance. Both outlet
    # temperatures are >= T_is, so a weighted sum of logarithms is >= 0.
    isentropic = T*pressure**(-R/cp)
    check("vortex", "isentropic reference", cp*s.log(T/isentropic) - R*s.log(pressure))
    epsilon = s.Symbol("separation", positive=True)
    check("vortex", "cold temperature lower bound",
          cold.subs(gap, epsilon*(T-isentropic)) - isentropic
          - (1-epsilon+f*epsilon)*(T-isentropic))


def statistical_mechanics():
    # Einstein solid. A neighbouring quantum changes the multiplicity
    # by exactly the factor used for the finite temperature difference.
    q,n = s.symbols("q n", integer=True, positive=True)
    w = s.binomial(q+n-1,q)
    check("entropy", "neighbour ratio", s.expand_func(w.subs(q,q+1)/w) - (q+n)/(q+1))
    u = s.Symbol("u", positive=True)
    limit = (1+u)*s.log(1+u)-u*s.log(u)
    check("entropy", "limiting slope", limit.diff(u)-s.log((1+u)/u))
    # Mark the share A in (1-y x)^(-n) (1-x)^(-n). Two y derivatives
    # at y=1 give the factorial moment after extracting [x^q], q >= 2.
    factorial = n*(n+1)*s.binomial(2*n+q-1,q-2)/s.binomial(2*n+q-1,q)
    check("entropy", "variance of the split",
          factorial + q/2 - (q/2)**2 - q*(q+2*n)/(4*(2*n+1)))

    x = s.Symbol("x", positive=True)
    h = -x*s.log(x)-(1-x)*s.log(1-x)
    check("mixing", "equal fractions", h.subs(x,s.Rational(1,2))-s.log(2))
    check("mixing", "strict concavity on (0,1)", h.diff(x,2)+1/(x*(1-x)))
    # y is the fraction of one species in a region of volume fraction x.
    y = s.Symbol("y", positive=True)
    deficit = y*s.log(y/x)+(1-y)*s.log((1-y)/(1-x))
    check("mixing", "zero deficit slope at uniform density", deficit.diff(y).subs(y,x))
    check("mixing", "deficit curvature at uniform density",
          deficit.diff(y,2).subs(y,x) - 1/(x*(1-x)))
    # Hard discs with a square well. Lengths in diameters, w is the depth in kB T
    # and e the area fraction, so the number density is 4e/pi.
    e,w,r,l = s.symbols("e w r l", positive=True)
    free = s.Rational(9,8)*e/(1-e)-s.Rational(7,8)*s.log(1-e)
    pressure = (1+e**2/8)/(1-e)**2
    check("mixing", "disc free energy gives the pressure", e*free.diff(e)-(pressure-1))
    virial = s.pi/2*(1-(l**2-1)*(s.exp(w)-1))
    mayer = s.integrate(-r,(r,0,1))+s.integrate((s.exp(w)-1)*r,(r,1,l))
    check("mixing", "second virial coefficient of a square well", -s.pi*mayer-virial)
    check("mixing", "dilute hard discs", s.limit(free/e,e,0)-4/s.pi*virial.subs(w,0))
    bond = -2*e*(l**2-1)*w*s.exp(w)
    check("mixing", "bond energy from the virial", 4*e/s.pi*w*virial.diff(w)-bond)
    # Two gases of equal discs share one density before and after.
    check("mixing", "disc volume cancels between equal densities",
          (h-free)+x*free+(1-x)*free-h)
    # Spheres: Carnahan-Starling, and the same well in space. n d^3 = 6e/pi.
    free = e*(4-3*e)/(1-e)**2
    pressure = (1+e+e**2-e**3)/(1-e)**3
    check("mixing", "sphere free energy gives the pressure", e*free.diff(e)-(pressure-1))
    virial = 2*s.pi/3*(1-(l**3-1)*(s.exp(w)-1))
    mayer = s.integrate(-r**2,(r,0,1))+s.integrate((s.exp(w)-1)*r**2,(r,1,l))
    check("mixing", "second virial coefficient in space", -2*s.pi*mayer-virial)
    check("mixing", "dilute hard spheres", s.limit(free/e,e,0)-6/s.pi*virial.subs(w,0))
    check("mixing", "bond energy in space", 6*e/s.pi*w*virial.diff(w)+4*e*(l**3-1)*w*s.exp(w))
    # Statistics over time. Contact values follow from the pressures: Z = 1+2eg, 1+4eg.
    check("mixing", "contact value of discs",
          1+2*e*(1-7*e/16)/(1-e)**2-(1+e**2/8)/(1-e)**2)
    check("mixing", "contact value of spheres", 1+4*e*(1-e/2)/(1-e)**3-pressure)
    v,T,D,t,c = s.symbols("v T D t c", positive=True)
    plane = v*s.exp(-v**2/(2*T))/T
    space = s.sqrt(2/s.pi)*v**2*s.exp(-v**2/(2*T))/T**s.Rational(3,2)
    check("mixing", "mean speed in the plane", s.integrate(v*plane,(v,0,s.oo))-s.sqrt(s.pi*T/2))
    check("mixing", "mean speed in space", s.integrate(v*space,(v,0,s.oo))-s.sqrt(8*T/s.pi))
    # Half the mean speed along one axis, for thermal and for equal speeds.
    check("mixing", "thermal flux",
          s.integrate(v*s.exp(-v**2/2)/s.sqrt(2*s.pi),(v,0,s.oo))-1/s.sqrt(2*s.pi))
    check("mixing", "flux of equal speeds in the plane",
          s.integrate(s.sqrt(2)*s.cos(c),(c,-s.pi/2,s.pi/2))/(2*s.pi)-s.sqrt(2)/s.pi)
    # Straight flight that turns into diffusion with a memory of D.
    path = 2*D*(t-D*(1-s.exp(-t/D)))
    check("mixing", "displacement obeys Langevin", path.diff(t,2)+path.diff(t)/D-2)
    check("mixing", "displacement starts straight", s.limit(path/t**2,t,0)-1)
    # An even start between two walls, one apart: a cosine series.
    k = s.symbols("k", integer=True, positive=True)
    overlap = s.integrate(v*s.cos((2*k-1)*s.pi*v),(v,0,1))
    check("mixing", "displacement between walls", overlap+2/((2*k-1)**2*s.pi**2))
    check("mixing", "walls leave a sixth", s.Rational(1,6)
          -16/s.pi**4*s.summation(1/(2*k-1)**4,(k,1,s.oo)))
    # The last of n particles to cross back. Each side leaves at the same rate.
    n = s.symbols("n", positive=True)
    check("mixing", "both gases leave at one rate", (n*x)/x-(n*(1-x))/(1-x))

    # z = exp(-gap/kT). The log derivative generates energy cumulants.
    z,g = s.symbols("z g", positive=True)
    weights = [1,g*z,z**2,z**3,z**4,z**5]
    Z = sum(weights)
    mean = sum(i*w for i,w in enumerate(weights))/Z
    second = sum(i*i*w for i,w in enumerate(weights))/Z
    check("boltzmann", "mean energy", z*s.log(Z).diff(z)-mean)
    check("boltzmann", "fluctuations", z*mean.diff(z)-(second-mean**2))
    # Gibbs entropy counts each degenerate state separately.
    degeneracies = [1,g,1,1,1,1]
    entropy = -sum(w/Z*s.log(w/(mult*Z)) for w,mult in zip(weights,degeneracies))
    check("boltzmann", "canonical entropy", s.expand_log(entropy)-s.log(Z)+mean*s.log(z))

    D,t,r = s.symbols("D t r", positive=True)
    radial = r/(2*D*t)*s.exp(-r*r/(4*D*t))
    check("brownian", "normalised radial density", s.integrate(radial,(r,0,s.oo))-1)
    check("brownian", "observed mean square", s.integrate(r*r*radial,(r,0,s.oo))-4*D*t)
    check("brownian", "variance of squared displacement",
          s.integrate((r*r-4*D*t)**2*radial,(r,0,s.oo)) - (4*D*t)**2)

    spin,neighbours,field = s.symbols("spin neighbours field", real=True)
    local = -spin*(neighbours+field)
    check("ising", "single flip", local.subs(spin,-spin)-local-2*spin*(neighbours+field))
    check("ising", "critical coupling", s.sinh(s.log(1+s.sqrt(2))).rewrite(s.exp)-1)
    # Hold the four neighbours fixed. The conditional second moment is one.
    up = s.exp((neighbours+field)/t)
    moment = (up-1/up)/(up+1/up)
    check("ising", "conditional field response", t*moment.diff(field) - (1-moment**2))
    for name, partition, occupancy, sign in [
        ("Bose", 1/(1-z), z/(1-z), 1), ("Maxwell", s.exp(z), z, 0), ("Fermi", 1+z, z/(1+z), -1)
    ]:
        check("quantum", name, z*s.log(partition).diff(z)-occupancy)
        # G(y) generates occupation probabilities, with 0 < z < 1.
        generating = partition.subs(z,z*y)/partition
        variance = generating.diff(y,2).subs(y,1) + occupancy - occupancy**2
        check("quantum", name+" variance", variance - occupancy*(1+sign*occupancy))

    check("radiation", "classical limit", s.limit(x/(s.exp(x)-1),x,0)-1)
    scaled = x**5/(s.exp(x)-1)
    check("radiation", "Wien stationary point", scaled.diff(x)*x/scaled-5+x/(1-s.exp(-x)))
    # Expand 1/(exp(x)-1) in positive exponentials and integrate each term.
    integral = s.integrate(x**3*s.exp(-n*x),(x,0,s.oo))
    check("radiation", "Stefan–Boltzmann integral", s.summation(integral,(n,1,s.oo))-s.pi**4/15)

    v = s.Symbol("v", positive=True)
    p = 8*t/(3*v-1)-3/v**2
    for i in (1,2):
        check("phases", "critical derivative", p.diff(v,i).subs({v:1,t:1}))
    check("phases", "Maxwell area primitive", (8*t/3*s.log(3*v-1)+3/v).diff(v)-p)
    # With y = exp(u) > 1, solve the common-pressure condition first.
    c = (y+1/y)/2
    liquid, vapour = (1+r/y)/3, (1+r*y)/3
    sat = s.solve(p.subs(v,liquid)-p.subs(v,vapour),t)[0]
    denom = (1+2*r*c+r**2)**2
    check("phases", "coexistence temperature", sat - 27*r**2*(1+r*c)/(4*denom))
    check("phases", "common pressure", p.subs({v:liquid,t:sat})-27*(r**2-1)/denom)
    # The log volume ratio in the primitive is 2 log(y).
    area = 16*sat*s.log(y)/3 + 3/vapour-3/liquid - 27*(r**2-1)*(vapour-liquid)/denom
    sh = (y-1/y)/2
    check("phases", "Maxwell area reduction",
          area*denom/(36*r**2) - ((1+r*c)*s.log(y)-(r+c)*sh))

    # Square lattice. Each end of a bond carries one quarter of the
    # chemical term. Compare its grand energy in units of J = ε/4.
    a,b,mu,m = s.symbols("a b mu m", real=True)
    spin_a,spin_b,h = 2*a-1,2*b-1,2*(mu+2)
    bond = -a*b - mu*(a+b)/4
    ising = -spin_a*spin_b - h*(spin_a+spin_b)/4
    check("lattice", "Ising field and offset", 4*bond - ising + 1 + mu)
    # m occupied neighbours held fixed. The variance of a binary
    # occupation is p(1−p), giving the conditional response to μ.
    partition = 1+s.exp((mu+m)/t)
    fill = 1/(1+s.exp(-(mu+m)/t))
    check("lattice", "conditional occupation", t*s.log(partition).diff(mu) - fill)
    check("lattice", "conditional response", t*fill.diff(mu) - fill*(1-fill))
    check("lattice", "particle-hole symmetry", fill + fill.subs({mu:-4-mu, m:4-m}) - 1)
    # The bulk zero-field critical point obeys Ising self-duality at K = J/kBT.
    critical = 1/(2*s.asinh(1))
    coupling = s.Rational(1,4)/critical
    check("lattice", "critical temperature in ε units",
          s.tanh(coupling).rewrite(s.exp) - s.exp(-2*coupling))


def finite_lattice():
    # Exact 4 × 4 torus. At t=1/log(4), μ=-2, a state with N particles
    # and B occupied bonds weighs 4^(B-2N). Scale by 4^16 for integer sums.
    sites = range(16)
    bonds = [(i,4*(i//4)+(i+1)%4) for i in sites] + [(i,(i+4)%16) for i in sites]
    weights = Counter()
    for state in range(1 << 16):
        count = state.bit_count()
        pairs = sum((state >> i) & (state >> j) & 1 for i,j in bonds)
        weights[count] += 4**(16+pairs-2*count)
    # z = exp((μ+2)/t) shifts the potential away from symmetry.
    z = s.Symbol("z", positive=True)
    partition = sum(w*z**k for k,w in weights.items())
    rho = sum(k*w*z**k for k,w in weights.items())/(16*partition)
    second = sum(k*k*w*z**k for k,w in weights.items())/(256*partition)
    check("lattice", "finite mean at symmetry", rho.subs(z,1)-s.Rational(1,2))
    check("lattice", "grand-canonical response", z*rho.diff(z)-16*(second-rho**2))
    # Cross-check against the row transfer matrix in wolfram/Check.wls.
    check("lattice", "finite density variance",
          (second-rho**2).subs(z,1)-s.Rational(2947402817,24001207553))

    # Half-filled vertical slab, even L and axial distance 0 <= r <= L/2.
    # Count the occupied pairs along x and y before subtracting the mean.
    L,r = s.symbols("L r", positive=True)
    pairs_x, pairs_y = L*(L/2-r), L**2/2
    corr = ((pairs_x+pairs_y)/(2*L**2)-s.Rational(1,4))/s.Rational(1,4)
    check("lattice", "slab correlation", corr-(1-2*r/L))
    prev = corr.subs(r,r-1)
    crossing = r-1+(prev-s.exp(-1))/(prev-corr)
    check("lattice", "slab domain scale", crossing - L*(1-s.exp(-1))/2)


def finite_ensembles():
    p, e, x = s.symbols("p e x", positive=True)
    # A report of 1 triggers the swap. Compute work from conditional
    # probabilities, weighting by the frequency of that report.
    r = p*(1-e)+(1-p)*e
    conditional = p*(1-e)/r
    check("feedback", "conditional swap work", r*x*(2*conditional-1)-x*(p-e))
    check("feedback", "blind report", (conditional-p).subs(e,s.Rational(1,2)))

    c, g, q, t = s.symbols("c g q t", positive=True)
    w = s.exp(-q/t)
    check("bosons", "conditioning", c*w/(g*w)-c/g)
    # N = 2, E = 2Δ: |1,0,1,0,0> and |0,2,0,0,0>.
    z = s.Symbol("z", positive=True)
    generating = (1+z)*s.exp(-2/t)
    variance = z*s.diff(z*s.diff(s.log(generating),z),z)
    check("bosons", "two-boson variance", variance.subs(z,1)-s.Rational(1,4))


def race():
    # Compression by the ideal adiabat multiplies the absolute temperature by u.
    H, C, u, rho, k, q, w, l = s.symbols("H C u rho k Q W l", positive=True)
    limit = 1-C/H
    check("race", "work below the limit", C*((q-w)/C-q/H) - (q*limit-w))
    check("race", "Otto and Brayton efficiency", 1-(H/u-C)/(H-C*u) - (1-1/u))
    check("race", "distance to the limit", limit-(1-1/u) - (H-C*u)/(H*u))
    check("race", "Stirling with a perfect regenerator", (H*l-C*l)/(H*l) - limit)
    # The Diesel engine heats at constant pressure from rho = 1 to rho, and its exhaust is
    # rho^gamma times as hot as its intake.
    ratio = s.Symbol("r", positive=True)
    check("race", "Diesel exhaust", rho*C*ratio**k*(rho/ratio)**k - C*rho**(k+1))
    # Losses: dividing the work of compression by e and multiplying that of expansion
    # by e leaves the first law as it was.
    e = s.Symbol("e", positive=True)
    squeezed, end = C+C*(u-1)/e, H-e*H*(1-1/u)
    check("race", "work with losses", (H-squeezed)-(end-C) - (e*H*(1-1/u)-C*(u-1)/e))


def main():
    counts.clear()
    gas_equations()
    distributions()
    thermal_contact()
    contact_in_time()
    temperature_by_hand_and_chance()
    reservoirs()
    piston_engines()
    stirling()
    stirling_extras()
    driven_stirling()
    turbine()
    propulsion()
    lost_work()
    real_fluids()
    vortex()
    race()
    statistical_mechanics()
    finite_lattice()
    finite_ensembles()

    # Consult the JavaScript registry for names only. A new or renamed lab
    # must have an explicit independent derivation before this can pass.
    registry = subprocess.check_output([
        "node", "--input-type=module", "-e",
        "import {labs} from './labs/models.js'; console.log(JSON.stringify(labs.map(l=>l.name)))",
    ], cwd=Path(__file__).resolve().parents[1])
    names = json.loads(registry)
    if set(names) != counts.keys():
        raise AssertionError(f"Lab coverage mismatch {set(names) ^ counts.keys()}")
    for name in names:
        print(f"{name:20} {counts[name]}")
    print(f"{sum(counts.values())} identities across {len(names)} labs")


if __name__ == "__main__":
    main()
