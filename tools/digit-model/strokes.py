"""Draw digits from strokes in the styles that Flemish children learn or use. y points down, size about 1."""
import numpy as np

def curve(pts, n=10):
    """Catmull-Rom line through the points."""
    p = np.asarray(pts, float)
    if len(p) < 3: return p
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    seg = [0.5 * (2 * q[i] + (q[i + 1] - q[i - 1]) * t + (2 * q[i - 1] - 5 * q[i] + 4 * q[i + 1] - q[i + 2]) * t ** 2
           + (3 * q[i] - q[i - 1] - 3 * q[i + 1] + q[i + 2]) * t ** 3) for i in range(1, len(q) - 2)]
    return np.vstack(seg + [p[-1:]])

def arc(cx, cy, rx, ry, a0, a1, n=24):
    a = np.radians(np.linspace(a0, a1, n))
    return np.stack([cx + rx * np.cos(a), cy + ry * np.sin(a)], 1)

def digit(d, r):
    """Return a list of strokes for digit d. r is a numpy Generator."""
    u = r.uniform; pick = lambda p: r.random() < p
    if d == 0:
        a = u(-150, -30); w = u(.2, .42)
        return [arc(.5, .5, w, .5, a, a + (1 if pick(.2) else -1) * u(325, 400))]
    if d == 1:
        x = u(.45, .7); lean = u(-.05, .2)
        stem = [(x, 0), (x - lean, 1)]
        k = r.random()
        if k < .2: return [np.array(stem)]
        ang = np.radians(u(22, 58)); L = u(.2, .8)
        tilt = np.arctan2(lean, 1)
        tip = (x - L * np.sin(ang + tilt), L * np.cos(ang + tilt))
        s = [np.array([tip, *stem])] if pick(.8) else [np.array([tip, (x + u(-.03, .03), u(-.02, .06))]), np.array(stem)]
        if k > .85: s.append(np.array([(x - lean - u(.15, .3), 1 + u(-.03, .03)), (x - lean + u(.15, .3), 1 + u(-.03, .03))]))
        return s
    if d == 2:
        w = u(.5, .75)
        top = [(0, u(.12, .32)), (w * .4, 0), (w * .95, u(.18, .3)), (w * .6, .62)]
        if pick(.35):
            return [curve(top + [(.08, .95), (u(-.08, .02), u(.8, .92)), (u(.12, .22), u(.8, .9)), (w * .6, 1), (w * 1.1, u(.85, 1))])]
        a = curve(top + [(0, 1)])
        return [np.vstack([a, curve([(0, 1), (w * .5, 1 + u(-.06, .04)), (w * u(1, 1.25), 1 + u(-.08, .04))])])]
    if d == 3:
        w = u(.5, .72); m = u(.4, .52)
        low = curve([(w * u(.25, .5), m), (w * .85, m + .1), (w, .74), (w * .6, 1), (0, u(.8, .95))])
        if pick(.2): return [np.vstack([[(0, 0), (w * .9, u(-.03, .04))], low])]
        up = curve([(u(0, .08), u(.05, .2)), (w * .5, 0), (w * .9, .2), (w * .7, m - .06), (w * u(.25, .5), m)])
        return [np.vstack([up, low])]
    if d == 4:
        w = u(.55, .8); m = u(.5, .72); x = w * u(.55, .85)
        if pick(.3):
            t = (x + u(-.05, .05), u(-.02, .06))
            return [np.array([t, (0, m), (w, m + u(-.05, .05))]), np.array([(x, u(-.02, .3)), (x + u(-.06, .06), 1)])]
        return [np.array([(w * u(.2, .55), 0), (0, m), (w * u(.95, 1.15), m + u(-.08, .06))]), np.array([(x + u(0, .08), u(.15, .5)), (x - u(-.04, .1), 1)])]
    if d == 5:
        w = u(.5, .7); m = u(.35, .48); x = u(.02, .14)
        body = np.vstack([[(x, 0)], curve([(x - .03, m), (w * .55, m - .08), (w, .66), (w * .65, .98), (-.02, u(.84, .96))])])
        gap = u(-.02, .08)
        if pick(.6): return [body, np.array([(x + gap, u(-.05, .03)), (w * u(.9, 1.25), u(-.08, .04))])]
        return [np.vstack([[(w * u(.9, 1.2), u(-.06, .04))], body])]
    if d == 6:
        w = u(.42, .62); t = w * u(.55, 1.1); y = u(.45, .58)
        return [curve([(t, 0), (w * .3, .25), (0, .68), (w * .4, 1), (w, .76), (w * .6, y), (u(0, .1), u(.68, .82))])]
    if d == 7:
        w = u(.5, .75); foot = w * u(.05, .55)
        bar = [(0, u(-.04, .08)), (w, 0)]
        s = [np.array(bar + [(foot, 1)])] if pick(.6) else [np.vstack([bar, curve([(w, 0), (w * .65 + foot * .2, .45), (foot, 1)])])]
        if pick(.2): s.append(np.array([(0, 0), (u(-.03, .03), u(.08, .18))]))
        if pick(.8):
            y = u(.42, .6); x = w + (foot - w) * y
            s.append(np.array([(x - u(.12, .3), y + u(-.04, .08)), (x + u(.12, .3), y + u(-.08, .04))]))
        return s
    if d == 8:
        w = u(.24, .36); m = u(.4, .52)
        if pick(.35):
            a = u(0, 360)
            return [arc(.5, m / 2, w * u(.7, .95), m / 2, a, a + 365), arc(.5, (1 + m) / 2, w, (1 - m) / 2, -90 + u(-40, 40), 280)]
        return [curve([(.5 + w * u(.4, .9), u(.05, .18)), (.5, 0), (.5 - w * .85, .2), (.5, m), (.5 + w, .75), (.5, 1), (.5 - w, .75), (.5, m), (.5 + w * .85, .22), (.5 + w * u(.2, .8), u(.02, .12))])]
    w = u(.42, .62); m = u(.4, .55)
    loop = arc(w / 2, m / 2, w / 2, m / 2, -30 + u(-15, 10), -390 + u(-25, 25))
    leg = [(w, u(.02, .12)), (w * u(.75, 1.05), 1)] if pick(.5) else curve([(w, .1), (w * 1.02, .6), (w * .7, .97), (u(-.08, .15), u(.82, .95))])
    return [np.vstack([loop, leg])] if pick(.7) else [loop, np.asarray(leg)]

def odd(r):
    """Return strokes that are no digit, or that a careful reader does not trust."""
    u = r.uniform; k = r.integers(0, 9)
    if k == 0:
        x = u(.5, .8); ang = np.radians(u(62, 72)); L = u(.4, .75)  # between a 1 and a 7
        return [np.array([(x - L * np.sin(ang), L * np.cos(ang)), (x, 0), (x - u(-.05, .15), 1)])]
    if k == 1:
        s = digit(int(r.choice([3, 4, 6, 7, 9])), r)  # mirrored
        return [np.asarray(p) * [-1, 1] for p in s]
    if k == 2: return [np.array([(0, .5 + u(-.15, .15)), (1, .5 + u(-.15, .15))])]
    if k == 3: return [np.array([(0, .5), (1, .5)]), np.array([(.5, 0), (.5, 1)])]
    if k == 4: return [np.array([(0, 0), (1, 1)]), np.array([(1, 0), (0, 1)])]
    if k == 5: return [np.array([(0, .3), (1, .3)]), np.array([(0, .7), (1, .7)])]
    if k == 6: return [curve(r.uniform(0, 1, (r.integers(5, 14), 2)), 6)]
    if k == 7:
        n = r.integers(5, 14); x = np.linspace(0, 1, n)
        return [np.stack([x, .5 + u(.15, .5) * np.where(np.arange(n) % 2, 1, -1)], 1)]
    return [np.array([(0, .5), (u(.25, .5), 1), (1, 0)])]

def child(strokes, r):
    """Add the wobble, tremor and wide or narrow shape of a young hand."""
    f = r.uniform(.8, 1.25); wob = r.uniform(0, .035); jit = r.uniform(0, .012)
    ph = r.uniform(0, 6.28, 4); fr = r.uniform(2, 7, 4); out = []
    for s in strokes:
        s = np.asarray(s, float)
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(s, axis=0).T))]
        t = np.linspace(0, d[-1], max(8, int(d[-1] / .05)))
        p = np.stack([np.interp(t, d, s[:, 0]), np.interp(t, d, s[:, 1])], 1)
        p[:, 0] = f * p[:, 0] + wob * np.sin(fr[0] * p[:, 1] * 2 + ph[0]) + wob * .5 * np.sin(fr[1] * t * 3 + ph[1])
        p[:, 1] += wob * np.sin(fr[2] * p[:, 0] * 2 + ph[2]) + wob * .5 * np.sin(fr[3] * t * 3 + ph[3])
        p += r.normal(0, jit, p.shape)
        if r.random() < .06 and len(p) > 12:
            c = r.integers(4, len(p) - 4); out += [p[:c], p[c + 1:]]; continue
        out.append(p)
        if r.random() < .06: out.append(p + r.normal(0, .025, 2))
    return out
