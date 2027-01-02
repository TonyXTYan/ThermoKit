"""Numerical references for the fixed lab cases. No JavaScript imports.

Pass the seven padded input columns as decimal strings. The contract uses
the lab units and conventions in docs/sympy.md. Model 5 uses quadrature and
models 30 to 32 solve differential equations. All other models start from exact decimal constants and SymPy expressions.
"""
import mpmath as mp
import sympy as s

from driven_engine import opening


R_MOLAR = s.Rational("6.02214076e23") * s.Rational("1.380649e-23")
R_AIR = s.Rational("0.287")
CP_AIR = 7 * R_AIR / 2
GAMMA = s.Rational(7, 5)


def _gas(n, temp, size, dim, model, a, b):
    molar = size/n
    if model == 0:
        a = b = 0
    packing = b/molar
    if model == 1:
        pressure = R_MOLAR*temp/(molar-b) - a/molar**2
    elif model in (0, 2):
        pressure = R_MOLAR*temp*(1+packing+packing**2)/molar - a/molar**2
    else:
        raise ValueError("Unknown equation of state")
    energy = n*(dim*R_MOLAR*temp/2 - a/molar)
    return pressure, energy, pressure*molar/(R_MOLAR*temp)


def _paths(n, temp, size, dim, p, v, _):
    # For ideal gas at the four corners T scales as PV.
    cv = dim*n*R_MOLAR/2
    cp = cv + n*R_MOLAR
    return (temp*(cv*(p-1) + cp*p*(v-1)),
            temp*(cp*(v-1) + cv*v*(p-1)), cv*temp*(p*v-1))


def _by_hand(start, size, last, end, dim, a, b):
    # One mole of a van der Waals gas. T (V-b)^(2/d) is constant while the insulated
    # piston moves. Then the piston is locked and heat changes T alone.
    cv = dim*R_MOLAR/2
    middle = start*((size-b)/(last-b))**(2/dim)
    heat = cv*(end-middle)
    work = cv*(start-middle) - a*(1/size-1/last)
    return heat, work, cv*(end-start) + a*(1/size-1/last)


def _race(engine, hot, cold, quality, setting, *_):
    # One kilogram of air in the engines of the race: 0 Stirling with a regenerator, 1 Otto,
    # 2 Diesel and 3 Brayton. Compression takes 1/e of its ideal work, and expansion gives e.
    if engine not in (0, 1, 2, 3) or not 0 < cold < hot:
        raise ValueError("Unknown engine or temperatures")
    e, cv = quality/100, 5*R_AIR/2
    if engine == 0:
        out, back = e*R_AIR*hot*s.log(3), R_AIR*cold*s.log(3)/e
        heat = out + (1-setting/100)*cv*(hot-cold)
        return heat, out-back, (out-back)/heat
    power = 1-1/GAMMA if engine == 3 else GAMMA-1
    squeezed = cold + cold*(setting**power-1)/e
    # Heat enters at constant volume in the Otto engine, and at constant pressure otherwise.
    cutoff = hot/squeezed if engine == 2 else 1
    end = hot - e*hot*(1-(cutoff/setting)**power)
    heat = (cv if engine == 1 else CP_AIR)*(hot-squeezed)
    waste = (CP_AIR if engine == 3 else cv)*(end-cold)
    return heat, heat-waste, 1-waste/heat


def _sudden_load(start, size, last, dim, a, b, _):
    # One mole of an insulated van der Waals gas. The energy that the new load takes and
    # the pressure of the gas at rest are both linear in the last T and in the load.
    end, load = s.symbols("end load")
    spent = dim*R_MOLAR*(end-start)/2 - a/last + a/size + load*(last-size)
    found = s.solve([spent, R_MOLAR*end/(last-b) - a/last**2 - load], [end, load])
    return found[end], found[load], found[load]*(last-size)


def _leaky_stroke(start, size, last, seconds, conductance, room, dim):
    # One mole of an ideal gas. In the share f of the time, V = size (last/size)^f and
    # dT/df = -x T + pull room. Take the mean of T by integrating the exact solution.
    cv, f = dim*R_MOLAR/2, s.symbols("f")
    pull = seconds*conductance/cv
    x = 2*s.log(last/size)/dim + pull
    if x == 0:
        return start, s.Integer(0), s.Integer(0)
    level = pull*room/x
    temp = level + (start-level)*s.exp(-x*f)
    mean = level + (start-level)*(1-s.exp(-x))/x
    end = temp.subs(f, 1)
    heat = seconds*conductance*(room-mean)
    return end, heat, heat - cv*(end-start)


def _carnot(n, hot, cold, ratio, initial_size, reverse, dim):
    # T V^(2/d) constant on both ideal gas adiabats. Derive the heat
    # on each isotherm via its two corner volumes.
    a, b = initial_size, initial_size*ratio
    c, d = (v*(hot/cold)**(dim/2) for v in (b, a))
    signed_nR = (-1 if reverse else 1)*n*R_MOLAR
    q_hot = signed_nR*hot*s.log(b/a)
    q_cold = signed_nR*cold*s.log(d/c)
    return q_hot, q_cold, q_hot+q_cold


def _engine(diesel, compression, heat, *_):
    # The trapped sample has P1 V1 = 50 J, T1 = 300 K. Use the closed
    # air-standard efficiency expressions, independently of leg tracking.
    cv = 50 / ((GAMMA-1)*300)
    k = compression**(GAMMA-1)
    rise = heat/(cv*GAMMA if diesel else cv)
    if diesel:
        cutoff = 1 + rise/(300*k)
        eta = 1 - (cutoff**GAMMA-1)/(GAMMA*k*(cutoff-1))
    else:
        eta = 1 - 1/k
    return 300*k+rise, heat*eta, eta


def _four_stroke(diesel, compression, heat, advance, duration, *_):
    # Average the thermal rejection factor (V/V_BDC)^(gamma-1) directly
    # against the differential heat release. Integrate in crank radians,
    # splitting at TDC where applicable. Use no cached Simpson panels.
    with mp.workdps(65):
        ratio, energy, trigger, width = (mp.mpf(str(s.N(v, 70)))
                                         for v in (compression, heat, advance, duration))
        start = mp.radians((8 if diesel else 0) - trigger)
        width = mp.radians(width)
        end = start + width
        rod = mp.mpf("3.5")

        def kernel(angle):
            axial = mp.cos(angle) + mp.sqrt(rod**2 - mp.sin(angle)**2)
            volume = 1 - (1 - 1/ratio)*(axial - (rod-1))/2
            rate = mp.pi/(2*width)*mp.sin(mp.pi*(angle-start)/width)
            return volume**mp.mpf("0.4") * rate

        breaks = [start, 0, end] if start < 0 < end else [start, end]
        rejected = energy*mp.quad(kernel, breaks)
        # Blowdown at fixed volume followed by the periodic fresh intake.
        mass_ratio = (1 + rejected/125)**(mp.mpf(5)/7)
        residual = 300*(ratio*mass_ratio-1)/(ratio-1)
        return tuple(s.Float(mp.nstr(v, 60), 55) for v in (energy-rejected, rejected, residual))


def _stirling(hot, cold, ratio, recovery, *_):
    work = R_AIR*(hot-cold)*s.log(ratio)
    extra = (CP_AIR-R_AIR)*(hot-cold)*(1-recovery/100)
    heat = R_AIR*hot*s.log(ratio) + extra
    return heat, work, work/heat


def _combustion(hydrogen, excess, *_):
    # Per mole of fuel. Use g/mol for molecular masses and kJ/mol for
    # lower heating value, then divide by inlet air mass in kg.
    fuel, water, oxygen, lhv = (
        ("2.016", 1, s.Rational(1, 2), "241.826") if hydrogen
        else ("16.043", 2, 2, "802.292")
    )
    air = excess*oxygen*(s.Rational("31.998") + s.Rational("3.76")*s.Rational("28.014"))
    return s.Rational(fuel)/air, s.Rational("18.015")*water/air, 1000*s.Rational(lhv)/air


def _brayton(ratio, compressor, turbine, hydrogen, excess, *_):
    heat = _combustion(hydrogen, excess)[2]
    k = ratio**(R_AIR/CP_AIR)
    drive = 300*CP_AIR*(k-1)/(compressor/100)
    inlet_h = 300*CP_AIR + drive + heat
    gross = inlet_h*(1-1/k)*turbine/100
    work = gross - drive
    return heat, work, work/heat


def _ramjet(mach, heat, recovery, *_):
    # Use the mechanical energy equation at ambient exit pressure, then
    # recover exit Mach from the velocity and the local speed of sound.
    speed = mach*s.sqrt(1000*GAMMA*R_AIR*300)
    h0 = 300*CP_AIR + speed**2/2000
    # Heating at Mach 0.2 costs total pressure, as Pt ~ Tt^(-gamma M^2/2).
    heating = ((h0+heat)/h0)**(-GAMMA*s.Rational(1, 25)/2)
    pressure_ratio = (h0/(300*CP_AIR))**(CP_AIR/R_AIR) * recovery/100 * heating
    temp = (h0+heat)/CP_AIR * pressure_ratio**(-R_AIR/CP_AIR)
    exit_speed = s.sqrt(2000*(h0+heat-CP_AIR*temp))
    return exit_speed/s.sqrt(1000*GAMMA*R_AIR*temp), temp, exit_speed-speed


def _shaft(speed, flow, ratio, compressor, turbine, hot, *_):
    # A running gas turbine at a share of its speed, with open guide vanes. The head of
    # the compressor is a cubic in the flow, and its work a straight line, as in Moore and
    # Greitzer (1986). The turbine is best with blades at half the speed of the gas.
    share = flow/(10*speed)
    u = share/s.Rational(2, 5) - 1
    head = s.Rational(7, 10) + s.Rational(24, 125)*(1 + 3*u/2 - u**3/2)
    full = ratio**(R_AIR/CP_AIR) - 1
    rise = 1 + speed**2*head*full
    squeeze = 300*CP_AIR*full/(compressor/100)*speed**2*(1 + s.Rational(9, 10)*(1-share))
    drop = 1 - 1/rise
    pace = speed/s.sqrt(hot*drop/(1500*(1 - 1/(1+full))))
    work = CP_AIR*hot*drop*turbine/100*pace*(2-pace)
    return rise**(CP_AIR/R_AIR), flow*squeeze/1000, flow*work/1000


def _flight(mach, heat, recovery, drag, *_):
    # A ramjet with an inlet of 0.1 m^2 in air of 300 K and 100 kPa, whose nozzle
    # suits the flow. The shocks follow MIL-E-5008B above Mach 1.
    shock = 1 - s.Rational(3, 40)*(mach-1)**s.Rational(27, 20) if mach > 1 else 1
    kept = recovery/100*shock
    speed = mach*s.sqrt(1000*GAMMA*R_AIR*300)
    h0 = 300*CP_AIR + speed**2/2000
    pressure_ratio = (h0/(300*CP_AIR))**(CP_AIR/R_AIR)*kept*((h0+heat)/h0)**(-GAMMA/50)
    exit_speed = s.sqrt(2000*(h0+heat)*(1 - pressure_ratio**(-R_AIR/CP_AIR)))
    flow = 100/(R_AIR*300)*speed/10
    return flow*(exit_speed-speed), flow*speed*drag/2, kept


def _staged(variant, crossfeed, feed, *_):
    # Formula masses rounded to 16 g and 64 g per stoichiometric batch.
    # Each preburner consumes fraction f of a matched batch (f < 1/2).
    f = crossfeed/100
    if variant == 0:
        through, burnt = feed*(1+4*f)/5, f
    elif variant == 1:
        through, burnt = feed*(4+f)/5, f
    elif variant == 2:
        through, burnt = feed, 2*f
    else:
        raise ValueError("Unknown staging variant")
    total = feed*s.Rational("802.292")/80
    return through, total*burnt, total*(1-burnt)


def _rankine(h1, h2, h3, h4, *_):
    # Enthalpies are supplied inputs. These checks do not solve for steam
    # properties, pump compressibility or the isentropic turbine state.
    work = (h3-h4) - (h2-h1)
    return h3-h2, work, work/(h3-h2)


def _refrigeration(h1, h2, h3, *_):
    # h4 = h3 for the ideal throttle. Shaft work is signed outwards.
    cooling = h1-h3
    return cooling, h1-h2, cooling/(h2-h1)


def _vortex(inlet, pressure, split, separation, *_):
    cold_share = split/100
    span = inlet*(1-pressure**(-R_AIR/CP_AIR))*separation/100
    cooling = CP_AIR*span*cold_share*(1-cold_share)
    return (inlet-cooling/(CP_AIR*cold_share),
            inlet+cooling/(CP_AIR*(1-cold_share)), cooling)


def _gamma(hot, cold, lead, angle, *_):
    # Mechanical dimensions in drawing units. Convert axial distances
    # into specific volumes by assigning 0.6 m³/kg to the displacer stroke.
    def travel(degrees, rod):
        theta = degrees*s.pi/180
        return rod+23 - 23*s.cos(theta) - s.sqrt(rod**2 - (23*s.sin(theta))**2)
    scale = s.Rational("0.6")/46
    position = travel(angle+lead, 102)
    vh = scale*(7+position)
    vc = scale*(7+46-position + s.Rational(20, 26)**2*(8+4+travel(angle, 144)))
    total = vh + vc
    temp = total/(vh/hot + vc/cold)
    return R_AIR*temp/total, total, temp


def _small_engine(hot, cold, lead, angle, recovery, alpha):
    """Pressure (kPa) at one angle, then work (mJ) and efficiency over a turn.

    Lengths are the dimensions of each drawing and volumes are in mm³, so that
    kPa·mm³ is 10⁻³ mJ. The charge appears only as K = mR, in kPa·mm³/K.
    """
    with mp.workdps(70):
        H, C, eps = (mp.mpf(x.p)/x.q for x in (hot, cold, recovery/100))
        phase = mp.pi*mp.mpf(lead.p)/lead.q/180
        at = mp.pi*mp.mpf(angle.p)/angle.q/180
        def cylinder(radius, height, unit):
            return mp.pi*mp.mpf(radius)**2*mp.mpf(height)*mp.mpf(unit)**3
        def slider(theta, radius, rod):
            # Distance of the wrist from its innermost point, and its rate.
            axial = mp.sqrt(rod**2-(radius*mp.sin(theta))**2)
            return (radius+rod-radius*mp.cos(theta)-axial,
                    radius*mp.sin(theta)*(1+radius*mp.cos(theta)/axial))
        if alpha:
            tip = cylinder(3, 14, "0.5")
            still = cylinder(15, 4, "0.5") + tip
            bore = cylinder(15, 1, "0.5")
            pipe = cylinder(3, 70, "0.5") + cylinder(6, 26, "0.5")*mp.mpf("0.9")
            def volumes(theta):
                x, dx = slider(theta+phase/2, 20, 90)
                y, dy = slider(theta-phase/2, 20, 90)
                return still+bore*x, still+pipe+bore*y, bore*dx, bore*dy
        else:
            plate, bore = cylinder(95, 1, "0.6"), cylinder(14, 1, "0.6")
            beside = cylinder(95, 10, "0.6") - cylinder(90, 10, "0.6")
            hole = cylinder(8, 6, "0.6")
            def volumes(theta):
                x, dx = slider(theta+phase, 12, 34)
                y, dy = slider(theta, 12, 43)
                return (plate*(3+x), plate*(3+24-x)+beside+hole+bore*(4+y),
                        plate*dx, bore*dy-plate*dx)
        # The integrands are smooth and periodic. Equal steps converge
        # geometrically, which the doubled count confirms.
        def turn(n):
            rows = [volumes(2*mp.pi*i/n) for i in range(n)]
            inverse = [1/(h/H+c/C) for h, c, _, _ in rows]
            K = mp.mpf("101.325")*n/sum(inverse)
            step = 2*mp.pi/n
            work = K*step*sum(q*(dh+dc) for q, (_, _, dh, dc) in zip(inverse, rows))
            heat = K*step*sum(q*dh for q, (_, _, dh, _) in zip(inverse, rows))
            return K, work, heat
        K, work, expansion = turn(160)
        if max(abs(a-b) for a, b in zip((K, work, expansion), turn(320))) > mp.mpf("1e-45"):
            raise ArithmeticError("Unresolved engine integral")
        # The hot mass fraction turns where Vh'/Vh = Vc'/Vc.
        def turning(theta):
            h, c, dh, dc = volumes(theta)
            return dh*c-dc*h
        def fraction(theta):
            h, c, _, _ = volumes(theta)
            return (h/H)/(h/H+c/C)
        n = 90
        grid = [2*mp.pi*i/n for i in range(n+1)]
        roots = [mp.findroot(turning, (a, b), solver="anderson", tol=mp.mpf("1e-90"))
                 for a, b in zip(grid, grid[1:]) if turning(a)*turning(b) < 0]
        if len(roots) != 2:
            raise ArithmeticError("Expected one transfer each way")
        span = abs(fraction(roots[0])-fraction(roots[1]))
        heat = expansion + (1-eps)*mp.mpf("3.5")*K*(H-C)*span
        h, c, _, _ = volumes(at)
        return tuple(s.Float(mp.nstr(v, 60), 55)
                     for v in (K/(h/H+c/C), work/1000, work/heat))


def _pancake(hot, cold, lead, angle, recovery, *_):
    return _small_engine(hot, cold, lead, angle, recovery, False)


def _syringes(hot, cold, lead, angle, recovery, *_):
    return _small_engine(hot, cold, lead, angle, recovery, True)


def _driven(drive):
    limits = {"gamma": (500, 1500, 250, 450), "pancake": (305, 400, 265, 300),
              "syringes": (400, 700, 275, 350)}[drive]

    def run(hot, cold, lead, recovery, load, push, film):
        a, b, c, d = limits
        # Either wall can be the hotter one.
        if not (a <= max(hot, cold) <= b and c <= min(hot, cold) <= d and 60 <= lead <= 120 and 0 <= recovery <= 100
                and 0 <= load <= 100 and 10 <= push <= 300 and film > 0):
            raise ValueError("Outside driven engine limits")
        return tuple(s.Rational(mp.nstr(v, 15)) for v in opening(
            drive, hot, cold, lead, recovery, load, push, film))
    return run


def _contact(a, b, na, nb, f, dim, _):
    if not (150 <= a <= 900 and 150 <= b <= 900 and 0 <= f <= 1
            and s.Rational(1, 2) <= na <= 4 and s.Rational(1, 2) <= nb <= 4):
        raise ValueError("Outside thermal contact limits")
    # Solve for the state from the remaining temperature gap and fixed
    # total energy. Integrate dS = C dT/T in each rigid chamber.
    ca, cb = dim*na*R_MOLAR/2, dim*nb*R_MOLAR/2
    A, B, T = s.symbols("A B T", positive=True)
    temps = s.solve([ca*(A-a) + cb*(B-b), A-B - (1-f)*(a-b)], [A, B])
    ds = s.integrate(ca/T, (T, a, temps[A])) + s.integrate(cb/T, (T, b, temps[B]))
    return temps[A], temps[B], ds


def _contact_in_time(a, b, na, nb, link, t, dim):
    if link <= 0 or t < 0:
        raise ValueError("Outside heat flow limits")
    # Solve the two linear rate equations for the temperatures.
    ca, cb = dim*na*R_MOLAR/2, dim*nb*R_MOLAR/2
    rates = s.Matrix([[-link/ca, link/ca], [link/cb, -link/cb]])
    decay = s.simplify(rates.trace())
    # One eigenvalue is zero, so exp(Mt) = 1 + M (exp(-rate t) - 1)/(-rate).
    now = (s.eye(2) + rates*(s.exp(decay*t) - 1)/decay)*s.Matrix([a, b])
    return now[0], now[1], ca*s.log(now[0]/a) + cb*s.log(now[1]/b)


def _body(kind, temp, dim, *_):
    """Molar energy, heat capacity and entropy above 300 K at a fixed volume."""
    if kind not in (0, 1, 2) or not 50 <= temp <= 1200:
        raise ValueError("Outside the range of the bodies")
    T = s.symbols("T", positive=True)
    if kind < 2:
        energy = dim*R_MOLAR*T/2
        if kind == 1:  # turning, and one vibration of 3352 K
            energy = (2*dim-1)*R_MOLAR*T/2 + R_MOLAR*3352/(s.exp(3352/T)-1)
        heat = energy.diff(T)
        with mp.workdps(60):
            gain = mp.quad(s.lambdify(T, heat/T, "mpmath"), mp.linspace(300, mp.mpf(temp.p)/temp.q, 9))
        return energy.subs(T, temp), heat.subs(T, temp), s.Float(mp.nstr(gain, 50), 50)
    # Debye: dim modes for each atom, with a density that grows as the (dim-1)th power up to
    # 343 K. Integrate the energy, heat capacity and entropy of the single modes.
    with mp.workdps(60):
        d, Td, R = int(dim), mp.mpf(343), mp.mpf(R_MOLAR.p)/R_MOLAR.q

        def over(mode, at):
            return d*R*d*mp.quad(lambda u: u**(d-1)*mode(u*Td/at), mp.linspace(0, 1, 5))

        def entropy(at):
            return over(lambda x: x/mp.expm1(x) - mp.log(-mp.expm1(-x)) if x else mp.mpf(0), at)

        at = mp.mpf(temp.p)/temp.q
        energy = at*over(lambda x: x/mp.expm1(x) if x else mp.mpf(1), at)
        heat = over(lambda x: (x/mp.expm1(x))**2*mp.exp(x) if x else mp.mpf(1), at)
        return tuple(s.Float(mp.nstr(v, 50), 50) for v in (energy, heat, entropy(at)-entropy(mp.mpf(300))))


def _spins(gap, temp, *_):
    """A mole of magnets with two states, from the partition function. T may be negative."""
    if gap <= 0 or temp == 0:
        raise ValueError("Outside the range of the magnets")
    T = s.symbols("T", real=True, nonzero=True)
    log_z = s.log(1+s.exp(-gap/T))
    energy = R_MOLAR*T**2*log_z.diff(T)
    return energy.subs(T, temp), energy.diff(T).subs(T, temp), (R_MOLAR*log_z+energy/T).subs(T, temp)


def _hits(ta, tb, ma, mb, n, packet, *_):
    """Heat in head-on hits from the integral over both Maxwell distributions."""
    if min(ta, tb, ma, mb) <= 0 or n not in range(1, 1001):
        raise ValueError("Outside the range of the hits")
    k = s.Rational("1.380649e-2")
    with mp.workdps(60):
        a, b, m, w = (mp.mpf(v.p)/v.q for v in (k*ta, k*tb, ma, mb))
        # In units of its own width, each velocity is one axis of a plane. The speed of approach
        # is r g cos(t) and the heat r^2 times this form, for an angle t from the line of approach.
        su, sv = mp.sqrt(a/m), mp.sqrt(b/w)
        g = mp.hypot(su, sv)
        def form(t):
            u = su*(su*mp.cos(t) + sv*mp.sin(t))/g
            v = sv*(-sv*mp.cos(t) + su*mp.sin(t))/g
            after = ((m-w)*u + 2*w*v)/(m+w)
            return m*(u*u - after*after)/2
        # Weighted by cos(t) and r^2 exp(-r^2/2) dr. The heat has one sign on each side of a root.
        zero = mp.findroot(form, mp.atan2(-(su**2*m-sv**2*w), 2*mp.sqrt(m*w)*su*sv), tol=mp.mpf(10)**-100)
        ends = [-mp.pi/2, zero, mp.pi/2]
        mean = 3*mp.quad(lambda t: form(t)*mp.cos(t), ends)/2
        one = mp.quad(mp.cos, [-mp.pi/2, zero])/2 if form((zero-mp.pi/2)/2) < 0 else mp.quad(mp.cos, [zero, mp.pi/2])/2
        # Forward and backward heats are exponential. Their sums over n hits are Gamma variables.
        back = mp.betainc(int(n), int(n), 0, one, regularized=True)
    return s.Float(mp.nstr(mean, 50), 50), s.Float(mp.nstr(back, 50), 50), s.exp(packet*(1/(k*tb)-1/(k*ta)))


# Statistical mechanics references. Only observables are shared between
# implementations. Sampling algorithms have separate distribution tests.
KB = s.Rational("1.380649e-23")


def _solid(n, total, a, *_):
    def count(sites, energy):
        return s.binomial(sites + energy - 1, energy)
    w = count(n, a)*count(n, total-a)
    return w/count(2*n, total), s.log(w), 1/s.log(count(n, a+1)/count(n, a))


def _mixing(n, x, *_):
    # Isothermal reversible routes to the same ideal-gas end states.
    return n*s.log(1/x), n*x*s.log(1/x)+n*(1-x)*s.log(1/(1-x)), s.Integer(0)


def _discs(n, x, eta, well, reach, dim, *_):
    # Integrate the pressure of hard discs or spheres from the final to the initial
    # density, and the Mayer function of the square well over the plane
    # or space.
    t, r, beta = s.symbols("t r beta", positive=True)
    pressure = (1+t**2/8)/(1-t)**2 if dim == 2 else (1+t+t**2-t**3)/(1-t)**3
    primitive = s.integrate(s.apart(s.cancel((pressure-1)/t), t), t)
    # Both endpoints lie in (0, 1), so take the real branch of the logarithm.
    primitive = primitive.subs(s.log(t-1), s.log(1-t))
    gain = n*(primitive.subs(t, eta/x)-primitive.subs(t, eta))
    ring = r if dim == 2 else 2*r**2
    virial = -s.pi*(s.integrate(-ring, (r, 0, 1))
                    + s.integrate((s.exp(beta)-1)*ring, (r, 1, reach)))
    # E/(N kB T) = beta ε d(n B2)/d(beta ε), with n d^2 = 4 eta/pi or n d^3 = 6 eta/pi.
    energy = (4 if dim == 2 else 6)*eta/s.pi*beta*virial.diff(beta)
    return gain, virial.subs(beta, well), energy.subs(beta, well)


def _canonical(T, gap, g, *_):
    beta = s.Symbol("beta", positive=True)
    Z = sum(s.exp(-i*gap*beta) for i in range(6)) + (g-1)*s.exp(-gap*beta)
    mean = -s.log(Z).diff(beta)/gap
    capacity = s.log(Z).diff(beta, 2)*beta**2
    return [f.subs(beta, 1/T) for f in [Z, mean, capacity]]


def _diffusion(T, radius, eta, t, *_):
    D = KB*T*10**21/(6*s.pi*eta*radius)
    return D, 4*D*t, s.sqrt(4*D*t)


def _magnet(temp, spin, neighbours, field, *_):
    before = -spin*(neighbours+field)
    delta = -2*before
    tc = 2/s.asinh(1)
    m = (1-s.sinh(2/temp)**-4)**s.Rational(1,8) if temp < tc else s.Integer(0)
    return delta, s.Min(1,s.exp(-delta/temp)), m


def _occupations(x, *_):
    z = s.Symbol("z", positive=True)
    return [(z*s.log(Z).diff(z)).subs(z,s.exp(-x)) for Z in (1/(1-z), s.exp(z), 1+z)]


def _radiation(T, wavelength, *_):
    h, c, lam = s.Rational("6.62607015e-34"), 299792458, wavelength/10**6
    planck = 2*h*c**2 / (lam**5*(s.exp(h*c/(lam*KB*T))-1))
    classical = 2*c*KB*T / lam**4
    flux = 2*s.pi*KB**4*T**4*s.pi**4 / (15*h**3*c**2)
    return planck/10**6, classical/10**6, flux


def _phases(temp, a, b, *_):
    v = s.Symbol("v", positive=True)
    p = 8*temp/(3*v-1)-3/v**2
    return p.subs(v,a), p.subs(v,b), s.integrate(p,(v,a,b))


def _lattice(temp, mu, neighbours, *_):
    if not (s.Rational("0.15") <= temp <= s.Rational("1.2") and -3 <= mu <= -1
            and neighbours in range(5)):
        raise ValueError("Invalid lattice gas settings")
    # Sum over the two states at fixed neighbours. Differentiate the
    # conditional grand partition function with respect to μ/ε.
    u, h = s.symbols("u h", real=True)

    def energy(n):
        return -n*neighbours-u*n

    partition = sum(s.exp(-energy(n)/temp) for n in (0,1))
    fill = temp*s.log(partition).diff(u).subs(u,mu)
    # Match insertion to a −1 → +1 spin flip, with J/ε = 1/4.
    coupling = s.Rational(1,4)
    flip = -2*coupling*(2*neighbours-4+h)
    field = s.solve(flip-(energy(1)-energy(0)).subs(u,mu), h)[0]
    return fill, field, 2*coupling/s.log(1+s.sqrt(2))


def _feedback(x, error, *_):
    if not (0 < x <= 30 and 0 <= error <= s.Rational(1,2)):
        raise ValueError("Invalid readout settings")
    p = 1/(1+s.exp(x))
    # Compute information directly from the joint distribution.
    joint = [[(1-p)*(1-error),(1-p)*error],[p*error,p*(1-error)]]
    info = sum(value*s.log(value/(sum(row)*(joint[0][j]+joint[1][j])))
               for row in joint for j, value in enumerate(row) if value != 0)
    return p, info, x*max(0,joint[1][1]-joint[0][1])


def _bosons(n, theta, q, *_):
    from itertools import combinations_with_replacement
    if not (n in range(1,21) and theta > 0 and q in range(4*n+1)):
        raise ValueError("Invalid five-orbital settings")
    # A sorted list of occupied orbital indices labels a Fock state.
    states = [(row.count(0),sum(row)) for row in combinations_with_replacement(range(5),int(n))]
    def moments(weights):
        z = sum(weights)
        mean, second = (sum(w*k**j for w, (k, _) in zip(weights,states))/z for j in (1,2))
        return mean, second-mean**2
    canonical = moments([s.exp(-energy/theta) for _,energy in states])
    fixed = moments([s.Integer(int(energy == q)) for _,energy in states])
    return *canonical, fixed[1]


MODELS = {
    1: _gas, 2: _paths, 3: _carnot, 4: _engine, 5: _four_stroke, 6: _stirling,
    7: _brayton, 8: _combustion, 9: _ramjet, 10: _staged, 11: _rankine,
    12: _refrigeration, 13: _vortex, 14: _gamma, 15: _contact,
    16: _solid, 17: _mixing, 18: _canonical, 19: _diffusion, 20: _magnet,
    21: _occupations, 22: _radiation, 23: _phases, 24: _lattice, 25: _feedback, 26: _bosons,
    27: _discs,
    28: _pancake, 29: _syringes,
    30: _driven("gamma"), 31: _driven("pancake"), 32: _driven("syringes"),
    33: _by_hand, 34: _sudden_load, 35: _leaky_stroke,
    36: _contact_in_time, 37: _body,
    38: _spins, 39: _hits,
    40: _race,
    41: _flight,
    42: _shaft,
}


def evaluate(model_id: int, params: list[str]):
    """Evaluate a valid input row and round its three outputs to 50 digits."""
    if len(params) != 7 or model_id not in MODELS:
        raise ValueError("Expected a model ID and seven input columns")
    inputs = [s.Rational(value) for value in params]
    flags = {3: 5, 4: 0, 5: 0, 7: 3, 8: 0}
    if model_id in flags and inputs[flags[model_id]] not in (0, 1):
        raise ValueError("Expected a binary flag")
    dimensions = {1: 3, 2: 3, 3: 6, 15: 5, 27: 5, 33: 4, 34: 3, 35: 6, 36: 6, 37: 2}
    if model_id in dimensions and inputs[dimensions[model_id]] not in (2, 3):
        raise ValueError("Expected two or three dimensions")
    values = MODELS[model_id](*inputs)
    result = tuple(s.N(value, 50) for value in values)
    if not all(value.is_real and value.is_finite for value in result):
        raise ValueError(f"Non-physical output in model {model_id}")
    return result
