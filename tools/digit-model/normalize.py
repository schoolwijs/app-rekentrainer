"""The same definition as normalize() in digit-model.js. test_parity.py compares the two."""
import numpy as np
from numba import njit

@njit(cache=True)
def normalize(ink, w, h):
    """Return (ok, 28x28 float32). ok is False for an empty box."""
    out = np.zeros((28, 28), np.float32)
    n = w * h
    hi = 0.0
    for y in range(h - 1):
        for x in range(w - 1):
            i = y * w + x
            m = (float(ink[i]) + float(ink[i + 1]) + float(ink[i + w]) + float(ink[i + w + 1])) / 4
            if m > hi: hi = m
    if hi < 0.12: return False, out
    cut = 0.4 * hi
    part = np.zeros(n, np.int32)
    stack = np.empty(n, np.int32)
    area = np.zeros(n + 1, np.int32)
    drop = np.zeros(n + 1, np.uint8)
    count = 0; biggest = 0
    bx = 0.07 * w; by = 0.07 * h
    for s in range(n):
        if part[s] != 0 or ink[s] < cut: continue
        count += 1
        part[s] = count; stack[0] = s; top = 1; size = 0
        x0 = w; x1 = -1; y0 = h; y1 = -1
        while top > 0:
            top -= 1; i = stack[top]; size += 1
            x = i % w; y = i // w
            if x < x0: x0 = x
            if x > x1: x1 = x
            if y < y0: y0 = y
            if y > y1: y1 = y
            for yy in range(max(0, y - 1), min(h, y + 2)):
                for xx in range(max(0, x - 1), min(w, x + 2)):
                    j = yy * w + xx
                    if part[j] == 0 and ink[j] >= cut:
                        part[j] = count; stack[top] = j; top += 1
        area[count] = size
        if x1 < bx or y1 < by or x0 >= w - bx or y0 >= h - by: drop[count] = 1
        elif size > biggest: biggest = size
    if biggest < 0.003 * n: return False, out
    x0 = w; x1 = -1; y0 = h; y1 = -1
    keep = np.zeros(n, np.uint8)
    for i in range(n):
        c = part[i]
        if c == 0 or drop[c] or area[c] < 0.05 * biggest: continue
        x = i % w; y = i // w
        if x < x0: x0 = x
        if x > x1: x1 = x
        if y < y0: y0 = y
        if y > y1: y1 = y
        for yy in range(max(0, y - 1), min(h, y + 2)):
            for xx in range(max(0, x - 1), min(w, x + 2)):
                keep[yy * w + xx] = 1
    side = max(x1 - x0 + 1, y1 - y0 + 1)
    step = side / 20
    left = (x0 + x1 + 1) / 2 - 14 * step
    upper = (y0 + y1 + 1) / 2 - 14 * step
    peak = 0.0
    for r in range(28):
        ya = max(0.0, upper + r * step); yb = min(float(h), upper + (r + 1) * step)
        for c in range(28):
            xa = max(0.0, left + c * step); xb = min(float(w), left + (c + 1) * step)
            total = 0.0
            if yb > ya and xb > xa:
                for y in range(int(ya), min(h, int(np.ceil(yb)))):
                    wy = min(yb, y + 1) - max(ya, y)
                    for x in range(int(xa), min(w, int(np.ceil(xb)))):
                        i = y * w + x
                        if keep[i]: total += float(ink[i]) * wy * (min(xb, x + 1) - max(xa, x))
            v = total / (step * step)
            out[r, c] = v
            if v > peak: peak = v
    if peak <= 0: return False, out
    for r in range(28):
        for c in range(28):
            out[r, c] = min(1.0, out[r, c] / (0.9 * peak))
    return True, out
