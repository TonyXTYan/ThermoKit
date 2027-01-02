"""Reference for the Stirling engines that run by themselves, IDs 30 to 32.

The equations are set up here from the first law of each space, in internal
energies, and not in pressure as in js/engine-dynamics.js. SI units. The shaft
angle is the variable.

Each of the two spaces has one temperature, and both have the same pressure, so
U/V is the same in both. Air that changes sides passes the regenerator. Its rate
and the heat of a leak are continuous but have a kink where the flow turns. The
solver follows one branch of the equations until a turn, finds its angle, and
starts again there on the other branch. Every piece is then smooth. Extrapolated
midpoint steps (Gragg, Bulirsch and Stoer) converge fast on such pieces.

The first wall can also be the colder one. The engine then turns the other way, and
angles count in that direction: the displacer trails by the lead. Nothing here
changes its name, unlike in the lab, so this checks the lab's exchange of both spaces.
Two syringes are the same engine from both sides, as the lab counts the tube with
the colder one in either case. So they have the hot one first here.
"""
from mpmath import mp, mpf

DPS = 20
SEQUENCE = (2, 4, 6, 8, 10, 12, 14) # midpoint steps in each round, of order 14
STEPS = 36 # for a turn
PARTS = 8 # of a step, to look for turns of the flow
TOLERANCE = mpf("1e-11") # of the summed error estimates, relative or in J and rad/s


def _disc(radius, height, unit):
    return mp.pi*radius**2*height*unit**3


class Engine:
    R, cv, cp = mpf(287), mpf("717.5"), mpf("1004.5")
    room = mpf(101325)

    def __init__(self, drive, hot, cold, lead, recovery, load, push, film):
        # Dimensions as in the drawings, in units of `unit` metres.
        self.hot, self.cold, self.film = hot, cold, film
        self.share, self.s = recovery/100, load/100
        self.swapped = hot < cold
        if self.swapped and drive == "syringes":
            raise ValueError("The hot syringe comes first")
        phase = -mp.radians(lead) if self.swapped else mp.radians(lead)
        self.alpha = drive == "syringes"
        if drive == "gamma":
            crank, bore, neck = 23, 26, 20
            unit = mp.cbrt(mpf("6e-4")/(mp.pi*bore**2*2*crank))
            self.rods, dead = (102, 144), _disc(bore, 7, unit)
            self.head, rest = _disc(neck, 8, unit), _disc(neck, 4, unit)+dead
            wheel = ("0.08", 900, ".5", 6)
            self.outside, self.leak = mpf(0), mpf(0)
        elif drive == "pancake":
            crank, bore, neck, unit = 12, 95, 14, mpf("6e-4")
            self.rods, dead = (34, 43), _disc(bore, 3, unit)
            self.head = _disc(neck, 4, unit)
            rest = dead + _disc(bore, 10, unit)-_disc(90, 10, unit) + _disc(8, 6, unit)
            wheel = ("4e-4", 200, "1e-3", "4e-3")
            self.outside, self.leak = self.room, mpf(1)/20
        else:
            crank, bore, neck, unit = 20, 15, 15, mpf("5e-4")
            self.rods, dead = (90, 90), _disc(bore, 4, unit)+_disc(3, 14, unit)
            self.head = _disc(6, 26, unit)*mpf("0.9")
            rest = dead + _disc(3, 70, unit)
            wheel = ("6e-4", 400, "3.5e-3", "2e-2")
            self.outside, self.leak = self.room, mpf(1)/20
        self.crank, self.flat = crank, drive == "pancake"
        self.hot_dead, self.rest = dead, rest
        self.disc, self.neck = _disc(bore, 1, unit), _disc(neck, 1, unit)
        self.end, self.neck_end = mp.pi*(bore*unit)**2, mp.pi*(neck*unit)**2
        self.side, self.neck_side = 2/(bore*unit), 2/(neck*unit)
        self.angles = (phase/2, -phase/2) if self.alpha else (phase, mpf(0))
        self.inertia, rated, self.friction, self.grip = map(mpf, wheel)
        self.rated = rated*mp.pi/30
        self.push = push*mp.pi/30
        # The mass of the gamma engine's air is given. The open engines have as
        # much as gives isothermal air the pressure of the room on average.
        if drive == "gamma":
            self.mass = mpf("1e-3")
        else:
            n = 90
            volumes = (self.spaces(2*mp.pi*i/n) for i in range(n))
            self.mass = self.room*n/(self.R*sum(1/(v[0]/hot+v[1]/cold) for v in volumes))
        self.matrix = 12*self.mass*self.cp
        self.cache = {}

    def _travel(self, angle, rod):
        # How far the wrist pin is from its innermost point, and its rate.
        r, sin, cos = self.crank, mp.sin(angle), mp.cos(angle)
        axial = mp.sqrt(rod**2-(r*sin)**2)
        return r+rod-r*cos-axial, r*sin*(1+r*cos/axial)

    def spaces(self, angle):
        """Both volumes, their rates and the two areas that pass heat."""
        x, dx = self._travel(angle+self.angles[0], self.rods[0])
        y, dy = self._travel(angle+self.angles[1], self.rods[1])
        hot = self.hot_dead+self.disc*x
        head = self.head+self.neck*y
        beyond = 0 if self.alpha else self.disc*(2*self.crank-x)
        cold, dcold = self.rest+head+beyond, self.neck*dy
        if not self.alpha:
            dcold -= self.disc*dx
        if self.flat:
            areas = self.end, self.end
        else:
            areas = self.end+self.side*hot, self.end+self.neck_side*head
            if not self.alpha:
                areas = areas[0], areas[1]+self.side*beyond+self.neck_end
        return hot, cold, self.disc*dx, dcold, *areas

    def start(self):
        vh, vc, *_ = self.spaces(mpf(0))
        pressure = self.mass*self.R/(vh/self.hot+vc/self.cold)
        # Energies and masses of the two spaces, temperatures of the two ends of
        # the regenerator, shaft speed, work of the air, heat from the hot wall.
        return [pressure*vh*mpf("2.5"), pressure*vc*mpf("2.5"),
                pressure*vh/(self.R*self.hot), pressure*vc/(self.R*self.cold),
                self.hot, self.cold, self.push, mpf(0), mpf(0)]

    def rates(self, angle, y, branch):
        """Rates on one branch, then what changes sign where the branch ends.

        branch = (air flows to the hot space, air leaks out), as ±1.
        """
        key = mp.nstr(angle, 15)
        if key not in self.cache:
            self.cache[key] = self.spaces(angle)
        vh, vc, dvh, dvc, ah, ac = self.cache[key]
        uh, uc, mh, mc, warm, cool, omega, _, _ = y
        pressure = (uh+uc)/(vh+vc)*mpf("0.4")
        th, tc = uh/(self.cv*mh), uc/(self.cv*mc)
        heat = self.film*ah*(self.hot-th)/omega
        excess = pressure-self.outside
        lost = self.leak*self.mass*excess/(self.room*omega)
        # A perfect heat store with the share `share` of the flow.
        if branch[0] > 0:
            arrives, leaves = tc+self.share*(warm-tc), tc
        else:
            arrives, leaves = th, th-self.share*(th-cool)
        # Energy gained by each space apart from the flow between them.
        gain_h = heat-pressure*dvh
        gain_c = (self.film*ac*(self.cold-tc)/omega-pressure*dvc
                  - self.cp*lost*(tc if branch[1] > 0 else min(self.hot, self.cold)))
        # Uh Vc = Uc Vh at all times. Its rate gives the flow to the hot space.
        drive = gain_c*vh+uc*dvh-gain_h*vc-uh*dvc
        flow = drive/(self.cp*(arrives*vc+leaves*vh))
        # Heat equation of the matrix, T = cool + (warm - cool) x. Air that enters
        # warmer or colder than an end changes that end. Moments with 1 and 2x-1.
        mean = -flow*self.cp*(arrives-leaves)/self.matrix
        if branch[0] > 0:
            tilt = 3*flow*self.cp*self.share*(cool-tc)/self.matrix
        else:
            tilt = -3*flow*self.cp*self.share*(th-warm)/self.matrix
        u = omega/self.rated
        drag = (self.friction*(mpf("0.7")+mpf("0.3")*u+mpf("1.5")*mp.exp(-u/mpf("0.15")))
                + self.grip*u*self.s) # the load and the coil together
        torque = excess*(dvh+dvc)-drag
        return [gain_h+self.cp*flow*arrives, gain_c-self.cp*flow*leaves,
                flow, -flow-lost, mean+tilt, mean-tilt, torque/(self.inertia*omega),
                pressure*(dvh+dvc), self.film*ac*(self.cold-tc)/omega if self.swapped else heat], (drive, excess)

    def step(self, angle, y, width, branch):
        """One extrapolated step, and the change in its last round."""
        first = self.rates(angle, y, branch)[0]
        rows = []
        for n in SEQUENCE:
            h = width/n
            a, b = y, [u+h*v for u, v in zip(y, first)]
            for i in range(1, n):
                rate = self.rates(angle+i*h, b, branch)[0]
                a, b = b, [u+2*h*v for u, v in zip(a, rate)]
            rate = self.rates(angle+width, b, branch)[0]
            row = [[(u+v+h*w)/2 for u, v, w in zip(a, b, rate)]]
            for back, previous in zip(reversed(SEQUENCE[:len(rows)]), rows[-1] if rows else ()):
                weight = 1/(mpf(n)/back)**2
                row.append([(u-weight*v)/(1-weight) for u, v in zip(row[-1], previous)])
            rows.append(row)
        return rows[-1][-1], [abs(u-v) for u, v in zip(rows[-1][-1], rows[-1][-2])]


def _run(engine, steps):
    y, angle, grid = engine.start(), mpf(0), 2*mp.pi/steps
    error = [mpf(0)]*len(y)

    def sides(angle, y, branch):
        """Both positive as long as the state is on the side of the branch."""
        drive, excess = engine.rates(angle, y, branch)[1]
        return branch[0]*drive, branch[1]*excess if engine.leak else mpf(1)
    # Where the flow turns, both branches have the same rates. Elsewhere they give
    # it the same direction. So either of them tells on which side a state is.
    branch = tuple(1 if v > 0 else -1 for v in sides(angle, y, (1, 1)))
    for i in range(2*steps):
        stop, turns = (i+1)*grid, 0
        while angle < stop:
            _, _, _, _, hot_area, cold_area = engine.spaces(angle)
            quick = engine.film*max(hot_area/y[2], cold_area/y[3])/(engine.cv*y[6])
            left = stop-angle
            width = left/mp.ceil(left*quick)
            start, start_rate = sides(angle, y, branch), engine.rates(angle, y, branch)[0]
            while True:
                end, miss = engine.step(angle, y, width, branch)
                end_rate = engine.rates(angle+width, end, branch)[0]

                def along(part, j):
                    # The cubic curve through both ends of the step.
                    rest = 1-part
                    state = [rest**2*(1+2*part)*u+part**2*(1+2*rest)*v + part*rest*width*(rest*f-part*g)
                             for u, v, f, g in zip(y, end, start_rate, end_rate)]
                    return sides(angle+part*width, state, branch)[j]
                # The flow may turn twice in a step, so look at points in between.
                found = next(((k, j) for k in range(1, PARTS+1) for j in (0, 1)
                              if along(mpf(k)/PARTS, j) < 0), None)
                if found is None:
                    break
                k, turned = found
                if k > 1 or start[turned] > abs(along(mpf(1)/PARTS, turned))*mpf("1e-6"):
                    break
                width /= PARTS # It turned just before, so start clear of that.
                if width < mpf("1e-9"):
                    raise ArithmeticError("The flow keeps turning")
            if found:
                # First on the curve and then with real steps. An error δ in the
                # angle of a turn changes the state by about δ² only.
                low, high = mpf(k-1)/PARTS, mpf(k)/PARTS
                for _ in range(20):
                    at = (low+high)/2
                    low, high = (at, high) if along(at, turned) > 0 else (low, at)
                delta = mpf("1e-3")
                slope = (along(at+delta, turned)-along(at-delta, turned))/(2*delta)
                for _ in range(8):
                    state, miss = engine.step(angle, y, at*width, branch)
                    move = -sides(angle+at*width, state, branch)[turned]/slope
                    if abs(move) < mpf("1e-7"):
                        break
                    at += move
                else:
                    raise ArithmeticError("Unresolved turn of the flow")
                end, width = state, at*width
                branch = tuple(-v if j == turned else v for j, v in enumerate(branch))
                turns += 1
                if turns > 9 or not 0 < at < 2:
                    raise ArithmeticError("Unresolved turn of the flow")
            if end[6] <= mpf("1.2"):
                raise ValueError("The engine stops within two turns")
            y, error, angle = end, [u+v for u, v in zip(error, miss)], angle+width
            if stop-angle < mpf("1e-15"):
                angle = stop
    if any(e > TOLERANCE*max(1, abs(v)) for e, v in zip(error[6:], y[6:])):
        raise ArithmeticError("Unresolved engine motion")
    return 500*engine.inertia*y[6]**2, 1000*y[7], 1000*y[8]


def opening(drive, *inputs, steps=STEPS):
    """Energy of the wheel after two turns, work of the air and heat from the hotter wall, in mJ."""
    with mp.workdps(DPS):
        return _run(Engine(drive, *(mpf(x.p)/x.q for x in inputs)), steps)
