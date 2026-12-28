"""Glyph sources, splits by writer, and the photo-like scenes that the model learns from."""
import json, numpy as np
from numba import njit, prange
from normalize import normalize
import strokes as S

@njit(cache=True)
def draw(segs, width, size=64):
    """Rasterize segments (x0, y0, x1, y1 in pixels) with a round pen."""
    im = np.zeros((size, size), np.uint8)
    for k in range(len(segs)):
        ax, ay, bx, by = segs[k]
        dx = bx - ax; dy = by - ay; L = dx * dx + dy * dy
        for y in range(max(0, int(min(ay, by) - width)), min(size, int(max(ay, by) + width + 2))):
            for x in range(max(0, int(min(ax, bx) - width)), min(size, int(max(ax, bx) + width + 2))):
                t = 0.0 if L == 0 else min(1.0, max(0.0, ((x + .5 - ax) * dx + (y + .5 - ay) * dy) / L))
                d = np.hypot(x + .5 - ax - t * dx, y + .5 - ay - t * dy)
                v = min(1.0, max(0.0, width / 2 + .5 - d)) * 255
                if v > im[y, x]: im[y, x] = v
    return im

def raster(strokes, r, width=None):
    p = np.vstack(strokes); lo = p.min(0); hi = p.max(0); k = 44 / max(hi - lo)
    segs = np.vstack([np.hstack([q[:-1], q[1:]]) for q in strokes if len(q) > 1])
    c = np.tile((lo + hi) / 2, 2)
    return draw((segs - c) * k + 32, width or r.uniform(2, 6.5))

def synth(n, seed, other=False):
    r = np.random.default_rng(seed); X = np.empty((n, 64, 64), np.uint8); y = np.full(n, 10)
    for i in range(n):
        if not other: y[i] = r.integers(0, 10)
        X[i] = raster(S.child(S.odd(r) if other else S.digit(y[i], r), r), r)
    return X, y

def quickdraw(ext, a, b, seed):
    """Lines a..b of each doodle file. QuickDraw lines of the word 'line' are left out: many look like a 1."""
    r = np.random.default_rng(seed); X = []
    for f in ('squiggle', 'zigzag'):
        for l in open(f'{ext}/{f}.ndjson').read().split('\n')[a:b]:
            s = [np.array(q, float).T for q in json.loads(l)['drawing']]
            p = np.vstack(s)
            if (np.ptp(p, 0) < 60).any() or sum(len(q) for q in s) < 8: continue
            X.append(raster(s, r))
    return np.stack(X), np.full(len(X), 10)

def pendigits(ext, name, var, seed):
    import pyreadr
    d = pyreadr.read_r(f'{ext}/cran_nsdr/data/{name}.RData')[var].to_numpy().astype(float); r = np.random.default_rng(seed)
    X = [raster([S.curve(q[:16].reshape(8, 2) * [1, -1], 5)], r) for q in d]
    return np.stack(X), d[:, 16].astype(int)

def mnist(x):
    from scipy.ndimage import uniform_filter
    o = np.zeros((len(x), 64, 64), np.uint8); o[:, 4:60, 4:60] = x.repeat(2, 1).repeat(2, 2); return uniform_filter(o, (1, 3, 3))

def tidy(X):
    """Stretch the ink of a scan to the full range and make the paper 0."""
    f = X.astype(np.float32); lo = np.median(f, (1, 2), keepdims=True) + 6; hi = np.percentile(f, 99.5, (1, 2), keepdims=True)
    return (np.clip((f - lo) / np.maximum(hi - lo, 20), 0, 1) * 255).astype(np.uint8)

# Letters that look like a digit are no fair example of "no digit".
LOOKALIKE = set('oOQDlIiJjzZsSqgbBGyYTtUuVvhafPp')
SWISS_TEST = [5, 10, 15, 18, 23, 26, 28]
SWISS_VAL = [2, 8, 12, 17, 24, 29]

def sources(ext):
    """Return {split: {source: (X, y)}}. The digits of the three splits have different writers.

    NIST part 6 trains, part 7 validates, part 4 (high school) tests. MNIST comes from parts 0 to 4, so it is a test only.
    """
    m = np.load(ext + '/mnist.npz'); w = np.load(ext + '/swiss.npz'); s = np.load(ext + '/sd19.npz')
    wx = tidy(w['x']); wt = np.isin(w['w'], SWISS_TEST); wv = np.isin(w['w'], SWISS_VAL)
    dig = np.char.isdigit(s['c']); let = ~dig & ~np.isin(s['c'], list(LOOKALIKE))
    sy = np.where(dig, np.where(dig, s['c'], '0').astype(int), 10); p = s['part']; sx = s['x']
    pick = lambda q: (sx[q], sy[q])
    tr = dict(nist=pick(dig & (p == 6)), swiss=(wx[~wt & ~wv], w['y'][~wt & ~wv]),
              pen=pendigits(ext, 'pendigits.tra', 'pendigits.tra', 1), synth=synth(40000, 2),
              letters=pick(let & ~np.isin(p, [4, 7])), doodles=quickdraw(ext, 0, 7000, 3), odd=synth(12000, 4, True))
    va = dict(nist=pick(dig & (p == 7)), swiss=(wx[wv], w['y'][wv]), synth=synth(3000, 5),
              letters=pick(let & (p == 7)), doodles=quickdraw(ext, 7000, 8500, 6), odd=synth(2000, 7, True))
    te = dict(mnist=(mnist(m['x_test']), m['y_test'].astype(int)), swiss=(wx[wt], w['y'][wt]), nist=pick(dig & (p == 4)),
              pen=pendigits(ext, 'penndigits.tes', 'pendigits.tes', 8), synth=synth(4000, 9),
              letters=pick(let & (p == 4)), doodles=quickdraw(ext, 8500, 10700, 10), odd=synth(3000, 11, True))
    return dict(train=tr, val=va, test=te)

@njit(cache=True)
def paste(box, g, cx, cy, scale, rot, sx, sy, amp, elastic, ph):
    """Draw glyph g (64x64) into the box with a rotation, shear and wave."""
    n = box.shape[0]; ca = np.cos(rot); sa = np.sin(rot)
    for y in range(n):
        for x in range(n):
            u = (x + .5 - cx) / scale; v = (y + .5 - cy) / scale
            a = (ca * u + sa * v) / sx; b = (-sa * u + ca * v) / sy
            a -= amp * b
            a += elastic * np.sin(b * .11 + ph); b += elastic * np.sin(a * .12 + 2 * ph)
            a += 31.5; b += 31.5
            if a < 0 or b < 0 or a >= 63 or b >= 63: continue
            i = int(b); j = int(a); fb = b - i; fa = a - j
            q = (g[i, j] * (1 - fb) * (1 - fa) + g[i, j + 1] * (1 - fb) * fa + g[i + 1, j] * fb * (1 - fa) + g[i + 1, j + 1] * fb * fa) / 255
            if q > box[y, x]: box[y, x] = q

@njit(cache=True)
def line(box, x0, y0, x1, y1, width, ink):
    n = box.shape[0]; dx = x1 - x0; dy = y1 - y0; L = dx * dx + dy * dy + 1e-9
    for y in range(n):
        for x in range(n):
            t = min(1.0, max(0.0, ((x + .5 - x0) * dx + (y + .5 - y0) * dy) / L))
            v = min(1.0, max(0.0, width / 2 + .5 - np.hypot(x + .5 - x0 - t * dx, y + .5 - y0 - t * dy))) * ink
            if v > box[y, x]: box[y, x] = v

@njit(cache=True)
def extent(g):
    x0 = 64; x1 = 0; y0 = 64; y1 = 0
    for y in range(64):
        for x in range(64):
            if g[y, x] > 90:
                x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y)
    return (x0 + x1 + 1) / 2 - 32, (y0 + y1 + 1) / 2 - 32, max(8, x1 - x0 + 1, y1 - y0 + 1)

@njit(cache=True)
def scene(g, g2, kind, hard, seed):
    """kind 0: one glyph. 1: two next to each other. 2: crossed out. 3: one written over another. 4: badly cut off."""
    np.random.seed(seed); U = np.random.uniform
    n = np.random.randint(44, 69); box = np.zeros((n, n), np.float32)
    ex, ey, size = extent(g)
    part = U(.5, .9) if kind != 1 else U(.4, .6)
    k = n * part / size; lim = .26 * hard if kind != 4 else .26
    rot = U(-lim, lim) * (.5 if U(0, 1) < .5 else 1.)
    free = n * (1 - part) / 2 + .05 * n
    cx = n / 2 + U(-free, free) * .8; cy = n / 2 + U(-free, free) * .8
    if kind == 1: cx = n * U(.22, .32)
    if kind == 4:
        if U(0, 1) < .5: cx += np.sign(U(-1, 1)) * n * U(.45, .6)
        else: cy += np.sign(U(-1, 1)) * n * U(.45, .6)
    shear = U(-.3, .3) * hard; el = U(0, 1.3) * hard
    paste(box, g, cx - ex * k, cy - ey * k, k, rot, U(.8, 1.15), U(.85, 1.1), shear, el, U(0, 6.28))
    if kind == 1 or kind == 3:
        ex, ey, s2 = extent(g2); k2 = n * part * U(.85, 1.1) / s2
        c2 = cx + n * U(.36, .48) if kind == 1 else cx + n * U(-.08, .08)
        paste(box, g2, c2 - ex * k2, cy + n * U(-.08, .08) - ey * k2, k2, rot, U(.8, 1.1), U(.85, 1.1), shear, el, U(0, 6.28))
    if kind == 2:
        r = n * part * .6; way = np.random.randint(0, 4); pen = U(1.5, 4)
        for i in range(np.random.randint(1, 4) if way < 2 else np.random.randint(3, 8)):
            o = U(-.3, .3) * r
            if way == 0 or way == 2: line(box, cx - r, cy + r * U(.5, 1) + o, cx + r, cy - r * U(.5, 1) + o, pen, 1.)
            elif way == 1:
                line(box, cx - r, cy + r + o, cx + r, cy - r + o, pen, 1.); line(box, cx - r, cy - r + o, cx + r, cy + r + o, pen, 1.)
            else: line(box, cx + U(-r, r), cy + U(-r, r), cx + U(-r, r), cy + U(-r, r), pen, 1.)
    ink = U(.3, 1) if U(0, 1) < .6 else 1.
    box *= ink
    for s in range(4):
        if U(0, 1) < .22 * hard:
            a = U(-.01, .05) * n; b = a + U(-.03, .03) * n; p0 = U(-.2, .6) * n; p1 = p0 + U(.3, 1.2) * n
            if s % 2: a = n - a; b = n - b
            if s < 2: line(box, a, p0, b, p1, U(.8, 2.5), U(.2, .9))
            else: line(box, p0, a, p1, b, U(.8, 2.5), U(.2, .9))
    for s in range(np.random.randint(0, 4) if U(0, 1) < .4 * hard else 0):
        a = U(0, n); b = U(0, n); line(box, a, b, a + U(-2, 2), b + U(-2, 2), U(.6, 2.2), U(.2, .8))
    for _ in range(np.random.randint(0, 3 if n < 60 else 4)):
        t = box.copy()
        for y in range(n):
            for x in range(n):
                a = t[y, max(0, x - 1)] + 2 * t[y, x] + t[y, min(n - 1, x + 1)]
                q = max(0, y - 1); z = min(n - 1, y + 1)
                box[y, x] = (2 * a + t[q, max(0, x - 1)] + 2 * t[q, x] + t[q, min(n - 1, x + 1)] + t[z, max(0, x - 1)] + 2 * t[z, x] + t[z, min(n - 1, x + 1)]) / 16
    noise = U(0, .06) * hard
    for y in range(n):
        for x in range(n): box[y, x] = min(1., max(0., box[y, x] + np.random.normal(0, noise + 1e-9)))
    return box

@njit(cache=True, parallel=True)
def scenes(G, idx, idx2, kind, hard, seeds):
    out = np.zeros((len(idx), 28, 28), np.float32); ok = np.zeros(len(idx), np.uint8)
    for i in prange(len(idx)):
        b = scene(G[idx[i]], G[idx2[i]], kind[i], hard, seeds[i])
        ok[i], out[i] = normalize(b.ravel(), b.shape[1], b.shape[0])
    return out, ok
