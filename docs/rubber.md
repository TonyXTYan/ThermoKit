# The rubber band lab

Open [the lab](https://tonyxtyan.github.io/ThermoKit/lab/#rubber), take the ring and pull. Everything follows from one
free energy, in [`js/rubber.js`](../js/rubber.js). [`js/rubber-run.js`](../js/rubber-run.js) lets time pass and
[`js/chain.js`](../js/chain.js) moves the one chain that is drawn up close.

## The band

A chain of N stiff links has the same energy in any shape. Its entropy is k times the logarithm of the number of shapes
that reach from one end to the other. For the share x of its full length it loses

$$s(x)=N\left[x\,y+\ln\frac{y}{\sinh y}\right],\qquad \coth y-\frac1y=x .$$

The network is the eight-chain model of E. M. Arruda and M. C. Boyce (*J. Mech. Phys. Solids* **41**, 389, 1993). In a
band that is λ times as long and keeps its volume, every chain has the share $x=\sqrt{(\lambda^2+2/\lambda)/(3N)}$. So

$$F(\lambda,T)=C\,T\left(1-\ln\frac{T}{T_0}\right)+\nu kT\,w(\lambda),\qquad w(\lambda)=s(x)-s(1/\sqrt N).$$

The pull is its slope along the length, the entropy its slope along T. Three things follow for ideal chains.

- The pull is proportional to T. Under a fixed weight the band gets shorter when it is heated.
- A slow stretch leaves the energy as it is. All the work leaves as heat.
- A quick stretch leaves the entropy as it is, so $T_2=T_1\exp(\nu k\,\Delta w/C)$: the band warms.

ν is half the number of chains, because the junctions move too (the phantom network). With few links in use this is the
Gaussian network, with a pull in proportion to $\lambda-1/\lambda^2$. That is the dashed grey curve in **Force**.

**Ordinary expansion** replaces λ by $\lambda/g$ with $g=1+\alpha(T-T_0)/3$. Then the energy depends on the length too,
and below 1.07 times its length the band slackens when it is heated.

| Number | Value | From |
|---|---|---|
| Length of a link | 0.934 nm | C. Svaneborg and R. Everaers, [arXiv:1808.03509](https://arxiv.org/abs/1808.03509), at 298 K |
| Mass of a link | 128.6 g/mol | The same |
| Density | 910 kg/m³ | The same |
| Heat capacity | 1.8 MJ/(m³ K) | Z. Xie, G. Sebald and D. Guyomar, [arXiv:1604.02686](https://arxiv.org/abs/1604.02686) |
| Volume expansion α | 6.6 × 10⁻⁴ /K | L. A. Wood and G. M. Martin, *J. Res. NBS* **68A**, 259 (1964), between their 6.5 for raw and 6.4 for cured rubber, rounded up |
| Size of the band | 90 × 3 × 1 mm, two strands | Chosen |
| Heat through its surface | 10, 50 or 600 W/(m² K) | Estimates for still air, a fan and water |

## The chain up close

The simulation turns two links at a time about their sum. That holds both ends and favours no shape, so the chain visits
all shapes that its ends allow. Nothing in it is a spring. **Links** compares where its links point with
$p(c)\propto e^{yc}$, the theory for a long chain. A real link turns many millions of times in a second. The drawing is
slowed down, upright and much larger than the band beside it.

## The fridge

Twelve bands run from the rim of a wheel to a point below its middle. A band is longest at the top, in the room, and
shortest at the bottom. The box covers the half where the bands get shorter. In a turn a band is stretched and gives
heat to the room, then shortens and takes heat from the box. Its loop in the temperature and entropy plot runs the other
way round from an engine's.

At 2 turns a minute the box ends about 1.2 K below the room. It holds 20 J/K and 0.1 W/K leaks in, both chosen for the
lab. Ben Krasnow's [wheel of bands](https://hackaday.com/2016/08/25/a-refrigerator-cooled-by-rubber-bands) was a couple
of degrees colder after five minutes. A machine with thin foils of natural rubber kept up 4.1 K (C. Ludwig and others,
[*J. Phys. Energy* **6**, 015009](https://doi.org/10.1088/2515-7655/ad0cff)).

The second law allows at most $T_{box}/(T_{room}-T_{box})$ joules of heat for a joule of work. This wheel moves far less,
because heat only flows across gaps in temperature and the bands carry warmth into the box.

## Where it stops being right

- Natural rubber partly crystallises from about four times its length. That gives off heat: at seven times the length
  real bands warm by 6 to 12 K, where this one warms by about 6 K. It also makes the way back differ from the way out.
- Friction inside the rubber, the small energy of turning bonds and breaking are left out.
- The fridge has no friction in its bearings, and its box and bands each have one temperature.

## How it is checked

[The tests](../tests/rubber.test.mjs) compare the pull and the entropy with slopes of the free energy, and run the chain
against the theory. They add up work, heat and entropy for bands, weights and wheels, and try random settings that change
on the way. [Lean](../lean/ThermoKit/Rubber.lean) proves that a slow stretch gives all its work off as heat, that a quick
one keeps the entropy, and the limit on the fridge. [SymPy, Rust and the Wolfram Language](verification.md) repeat the
pull, the entropy and the energy.
