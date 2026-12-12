"""Calculations for Generative Modeling, sections 1, 4, 6–11, 15 and 18–19.

Run with Python 3.10+ and the standard library:
    python generative_modeling.py

Optional CPU check with PyTorch 2.1+:
    python generative_modeling.py --torch

All inputs are fixed. The checks use analytic distributions and finite
differences. They require no datasets, network access or model training.
Time t runs from noise to data. The DDPM index k runs the other way.
"""

import argparse
from math import exp, isclose, log, sqrt, tanh
from statistics import NormalDist

NORMAL = NormalDist()


def check(value, expected, tol=1e-10):
    if not isclose(value, expected, abs_tol=tol, rel_tol=tol):
        raise AssertionError(f"Expected {expected}, received {value}")


def pairing_and_coupling():
    """Section 1. Compute expectations over the two signs exactly."""
    xs = (-2.0, 2.0)
    paired = [sum((x-y)**2 for x, y in zip(xs, targets))/2
              for targets in (xs, xs[::-1])]
    check(paired[0], 0)
    check(paired[1], 16)
    # The two independent within-component noises contribute variance twice.
    constant = sum(x*x for x in xs)/2 + 0.5**2
    independent = sum((x-y)**2 for x in xs for y in xs)/4 + 2*0.5**2
    check(constant, 4.25)
    check(independent, 8.5)
    print(f"1  Paired MSE {paired}, constant {constant}, independent {independent}")

    # Section 4. Scale and shift only the second coordinate.
    a, b = 1.0, 2.0
    u, w = a, 2**a * b + a
    recovered = (w-u) / 2**u
    check(w, 5)
    check(recovered, b)
    print(f"4  Output ({u}, {w}), recovered b={recovered}, log density shift {-a*log(2):.6f}")


def diffusion():
    """Sections 6–8. Adjacent observations with signal amplitudes 0.8 and 0.6."""
    prev, a, y = 0.8, 0.6, 1.0
    prev_b2, b = 1-prev**2, sqrt(1-a*a)
    alpha = (a/prev)**2
    beta = 1-alpha
    check(alpha*prev_b2 + beta, b*b)
    # Gaussian component variance and posterior mean of its sign.
    var = a*a/4 + b*b
    sign = tanh(2*a*y/var)
    score = (2*a*sign-y)/var
    noise = -b*score
    clean = (y-b*noise)/a
    # Posterior moments by completing the square and by noise prediction.
    precision = alpha/beta + 1/prev_b2
    mean = (sqrt(alpha)*y/beta + prev*clean/prev_b2)/precision
    post_var = beta*prev_b2/(b*b)
    check(post_var, 1/precision)
    check(mean, (y-beta*noise/b)/sqrt(alpha))
    ddim = prev*clean + sqrt(prev_b2)*noise
    check(mean, prev*clean + sqrt(prev_b2-post_var)*noise)
    check(noise, -0.1245, 5e-5)
    print(f"6-8  Score {score:.5f}, noise {noise:.5f}, clean {clean:.5f}")
    print(f"     DDIM {ddim:.5f}, DDPM {mean:.5f} + {sqrt(post_var):.5f} * xi")


def variance(t):
    return (1-t)**2 + t*t/4


def cdf(x, t):
    """CDF of (1-t)Z + tX for the independent training pair."""
    sd = sqrt(variance(t))
    return (NORMAL.cdf((x-2*t)/sd) + NORMAL.cdf((x+2*t)/sd))/2


def quantile(p, t):
    """Invert the mixture CDF by bisection for the moderate quantiles here."""
    if not 0 < p < 1 or not 0 <= t <= 1:
        raise ValueError("Require 0 < p < 1 and 0 <= t <= 1")
    if p == 0.5:
        return 0.0
    left, right = -12.0, 12.0
    for _ in range(65):
        mid = (left + right)/2
        if cdf(mid, t) < p:
            left = mid
        else:
            right = mid
    return (left + right)/2


def velocity(x, t):
    """Section 9. Marginal velocity, conditioning on position and time."""
    q = variance(t)
    return ((1.25*t-1)*x + 2*(1-t)*tanh(2*t*x/q))/q


def euler(z, steps):
    if steps < 1:
        raise ValueError("At least one step is required")
    x = z
    for i in range(steps):
        x += velocity(x, i/steps)/steps
    return x


def derivative(f, x, h=1e-5):
    return (f(x+h)-f(x-h))/(2*h)


def transport_path():
    """Sections 9–10 and 15. Compare an Euler rollout with rank transport."""
    z = 1.0
    rank = NORMAL.cdf(z)
    path = lambda t: quantile(rank, t)
    goal = path(1)
    check(goal, 2.237616424623541)
    check(path(0.125), 0.91307, 5e-6)
    print(f"9-10  Start {z}, initial velocity {velocity(z, 0)}, endpoint {goal:.8f}")
    print("      Steps     Euler endpoint     Absolute error")
    for n in (1, 2, 4, 8, 16, 32, 64, 256, 1024):
        x = euler(z, n)
        print(f"      {n:5d}       {x:12.8f}       {abs(x-goal):12.8f}")
    for p in (0.05, 0.3, 0.55, rank, 0.95):
        for t in (0.1, 0.5, 0.8):
            x = quantile(p, t)
            check(cdf(x, t), p)
            check(velocity(x, t), derivative(lambda s: quantile(p, s), t), 2e-7)
    for x in (-2.0, -1.0, 0.0, 1.0, 2.0):
        check(euler(x, 1), 0)
    # Hold r fixed and move the start of the chord along the same trajectory.
    t, r = 0.25, 0.875
    chord = lambda s: (path(r)-path(s))/(r-s)
    check(chord(t), velocity(path(t), t)+(r-t)*derivative(chord, t), 2e-7)
    print(f"15  Position at t=1/8 {path(.125):.6f}, full mean velocity {goal-z:.6f}")


def conversions():
    """Section 11. Recover data and noise targets from a straight training pair."""
    x, z = 2.0, -0.4
    for t in (0.0, 0.1, 0.5, 0.9, 1.0):
        y = t*x + (1-t)*z
        u = x-z
        check(y+(1-t)*u, x)
        check(y-t*u, z)
        if t < 1:  # A clean prediction cannot be divided by 1-t at t=1.
            pred = x+0.125
            check(((pred-y)/(1-t)-u)**2, (pred-x)**2/(1-t)**2)
    print("11  Data/noise round trips and clean-to-velocity loss weights passed")


def sinkhorn(g, ref, eps):
    """Tiny uniform-mass example with moderate costs. Larger costs need log scaling."""
    n, m = len(g), len(ref)
    plan = [[exp(-(x-y)**2/(2*eps)) for y in ref] for x in g]
    for _ in range(200):
        plan = [[v/(n*sum(row)) for v in row] for row in plan]
        cols = [sum(col) for col in zip(*plan)]
        plan = [[v/(m*c) for v, c in zip(row, cols)] for row in plan]
        if max(abs(sum(row)-1/n) for row in plan) < 1e-12:
            return plan
    raise ArithmeticError("Sinkhorn iteration did not satisfy the marginals")


def transport_gradients():
    """Sections 18–19. Freeze the plans and W-Flow targets before differentiating."""
    g, y, h = (-1., 1.), (-2., 2.), (-1., 1.)
    eps, eta, batch = 2/log(3), 0.25, len(g)
    p, q = sinkhorn(g, y, eps), sinkhorn(g, h, eps)
    check(p[0][0], .45)
    check(q[0][0], .375)
    print("18  First plan rows", [round(v, 4) for v in p[0]], [round(v, 4) for v in q[0]])
    for i, x in enumerate(g):
        def cost(a, row, ref):
            return sum(m*(a-b)**2/2 for m, b in zip(row, ref))

        def barycenter(row, ref):
            return sum(m*b for m, b in zip(row, ref))/sum(row)

        v = barycenter(p[i], y)-barycenter(q[i], h)
        target = x+eta*v
        # Terms independent of the coordinate being differentiated drop out.
        priming = lambda a: cost(a, p[i], y)-cost(a, q[i], h)
        wflow = lambda a: (a-target)**2/batch
        gp, gw = -derivative(priming, x), -derivative(wflow, x)
        check(gp, v/batch)
        check(gw, 2*eta*v/batch)
        check(gp, .55*x)
        print(f"19  g={x:+.0f}, V={v:+.3f}, negative gradients {gp:+.3f} and {gw:+.3f}")


def torch_jvp():
    """Section 15. On the path y_s = z*s^2, u(x,t,r) = x*(t+r)/t^2 for t>0."""
    import torch
    t, r, x = [torch.tensor(v, dtype=torch.float64) for v in (0.25, 0.875, 0.125)]
    v = 2*x/t
    u = lambda state, now, end: state*(now+end)/now.square()
    tangent = (v, torch.ones_like(t), torch.zeros_like(r))
    value, du = torch.func.jvp(u, (x, t, r), tangent)
    fd = derivative(lambda h: u(x+h*v, t+h, r).item(), 0, 1e-6)
    check(du.item(), fd, 1e-8)
    check(du.item(), (x/t.square()).item())
    check(value.item(), (v+(r-t)*du).item())
    print(f"15  PyTorch {torch.__version__}, JVP {du.item():.8f}, finite difference {fd:.8f}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--torch", action="store_true", help="also run the CPU JVP check")
    args = parser.parse_args()
    pairing_and_coupling()
    diffusion()
    transport_path()
    conversions()
    transport_gradients()
    if args.torch:
        torch_jvp()
    print("All requested checks passed.")


if __name__ == "__main__":
    main()
