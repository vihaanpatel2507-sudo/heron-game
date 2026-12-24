# Redraws one moment of the 3D scene as vector art for the chat background: trace4.py day|dusk|night
# Smooth colour underneath (gradients), light and shade over it as clear shapes, then the gate, flowers, maple and samurai cut out one by one.
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
name = sys.argv[1]; VW, VH = 1920, 1200; S = 960, 600
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
LUM = np.array([.2126, .7152, .0722])
src = open('trace3.py').read(); exec(src[src.index('def kmeans'):src.index('# 1. Soft ground tone')])
L = lambda s: Image.open(f'mid/k_{name}_{s}.png').convert('RGB')
raw = {k: np.asarray(L(k)).astype(float) for k in 'abcdef'}
M = np.asarray(Image.open('mid/k_mask.png').convert('L')) > 128
x = (np.arange(1920) + .5) / 1920; calm = sm(.03, .30, x) * sm(.99, .66, x); calm = np.maximum(calm, .6 * sm(.26, .16, x))[None, :, None]
soft = nd.gaussian_filter(raw['b'] @ LUM / 255, 60)
def quieten(a):
    a = a / 255; goal = .31; b = a * (1 + ((np.minimum(1, goal / np.maximum(soft, .01)))[..., None] - 1) * calm); l = b @ LUM; knee = goal - .05
    held = np.where(l < knee, l, knee + .16 * (1 - np.exp(-(l - knee) / .16))) / np.maximum(l, 1e-3)
    return np.clip(b * (1 + (held[..., None] - 1) * calm) * 255, 0, 255)
im = {k: quieten(v) for k, v in raw.items()}
if name == 'day':
    for v in im.values(): v *= 1 + (np.array([.80, 1., 1.24]) - 1) * (calm * ~M[..., None])
half = lambda a: np.asarray(Image.fromarray(a.astype(np.uint8)).resize(S, Image.LANCZOS)).astype(float)
hm = lambda m: np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize(S, Image.BOX)) > 120
land = hm(M); A, B = half(im['a']), half(im['b'])
grassy = nd.binary_opening(nd.binary_closing(np.abs(half(raw['b']) - half(raw['a'])).max(2) > 5, iterations=2), iterations=1); r, n = nd.label(grassy); z = np.bincount(r.ravel()); z[0] = 0; grassy = r == z.argmax()
grassy = nd.binary_fill_holes(grassy | (np.arange(600)[:, None] > 560)); grassy[:, :5] = grassy[:, 5:6]; grassy[:, -5:] = grassy[:, -6:-5]; far = land & ~grassy; seen = np.arange(960)[None] > 72
defs = ''
def ground(tag, a, mask, rows, cols, blur, clip):
    """A smooth sheet of colour taken only from inside `mask`, and what it looks like as pixels."""
    global defs
    w = mask.astype(float); den = nd.gaussian_filter(w, blur) + 1e-6; g = np.stack([nd.gaussian_filter(a[..., i] * w, blur) / den for i in range(3)], 2)
    at = nd.distance_transform_edt(den < .02, return_distances=False, return_indices=True); g = g[tuple(at)]
    ys = np.nonzero(mask.any(1))[0]; y0, y1 = ys.min(), ys.max() + 1; edges = np.linspace(y0, y1, rows); us = np.linspace(0, 959, cols)
    pick = np.array([[g[int(min(e, 599)), int(u)] for u in us] for e in edges]); pick = np.array([[[int(v) for v in p] for p in q] for q in pick], float)
    body = ''
    for j in range(rows):
        defs += f'<linearGradient id="{tag}{j}">' + ''.join(f'<stop offset="{i / (cols - 1):.2g}" stop-color="{hexed(pick[j, i])}"/>' for i in range(cols)) + '</linearGradient>'
        if j == 0: body += f'<rect y="{y0 * 2:.0f}" width="1920" height="{1200 - y0 * 2:.0f}" fill="url(#{tag}0)"/>'; continue
        a0, a1 = edges[j - 1] * 2, edges[j] * 2
        defs += f'<linearGradient id="{tag}f{j}" x2="0" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset="{(a1 - a0) / (a1 - a0 + 6):.3f}" stop-color="#fff"/></linearGradient><mask id="{tag}m{j}"><rect y="{a0:.0f}" width="1920" height="{a1 - a0 + 6:.0f}" fill="url(#{tag}f{j})"/><rect y="{a1:.0f}" width="1920" height="1200" fill="#fff"/></mask>'
        body += f'<rect y="{a0:.0f}" width="1920" height="{1200 - a0:.0f}" fill="url(#{tag}{j})" mask="url(#{tag}m{j})"/>'
    yy = np.arange(600); jj = np.clip(np.searchsorted(edges, yy) - 1, 0, rows - 2); t = np.clip((yy - edges[jj]) / (edges[jj + 1] - edges[jj]), 0, 1)
    full = np.stack([np.array([np.interp(np.arange(960), us, pick[j, :, i]) for j in range(rows)]) for i in range(3)], 2)
    sheet = full[jj] * (1 - t)[:, None, None] + full[jj + 1] * t[:, None, None]
    if clip: defs += f'<clipPath id="{tag}c"><path clip-rule="evenodd" d="{outline(mask, .8, 2)}"/></clipPath>'; body = f'<g clip-path="url(#{tag}c)">{body}</g>'
    return body, sheet
def shade(a, sheet, mask, levels, least, eps, smooth_by):
    """Light and shade as nested clear shapes over the smooth sheet."""
    base = sheet @ LUM + 1; ratio = nd.gaussian_filter(a @ LUM + 1, smooth_by) / base; out = ''
    for side, lv in ((-1, [l for l in levels if l < 1]), (1, [l for l in levels if l > 1])):
        done = 1.
        for l in (sorted(lv, reverse=True) if side < 0 else sorted(lv)):
            m = mask & ((ratio < l) if side < 0 else (ratio > l))
            for v in (True, False):
                r, n = nd.label(m == v); z = np.bincount(r.ravel()); z[0] = least; small = (z < least)[r] & (r > 0); m = m ^ small
            m &= mask
            if m.sum() < least: continue
            aim = (l + (l * .86 if side < 0 else l * 1.12)) / 2; step = aim / done; done = aim
            if side < 0: tone = '#04070c'; op = min(.75, 1 - step)
            else:
                c = a[m].mean(0); top = np.minimum(255, c * 255 / max(c.max(), 1) * .97); tone = hexed(top); b0 = (sheet[m] @ LUM).mean() * done / step; op = min(.7, max(.03, (step - 1) * b0 / max(5, top @ LUM - b0)))
            out += f'<path fill="{tone}" opacity="{op:.2f}" d="{outline(m, eps, 2)}"/>'
    return f'<g fill-rule="evenodd">{out}</g>'
CUT = {'day': 12, 'dusk': 26, 'night': 9}[name]
smooth = lambda a, n: np.stack([nd.median_filter(a[..., i], n) for i in range(3)], 2)
def cutout(top, under, least, colours, small, eps, limit=None, grow=0, full=False):
    d = np.abs(raw[top] - raw[under]).max(2) > (min(CUT, 9) if full else CUT); r, n = nd.label(nd.binary_closing(d, iterations=1)); z = np.bincount(r.ravel()); z[0] = 0; d = (z > least)[r]
    if limit is not None: d &= limit
    if not full: return paint(smooth(half(im[top]), 3) if top != 'd' else half(im[top]), hm(d), colours, small, eps, 2, 1)
    r, n = nd.label(nd.binary_opening(nd.binary_closing(d, iterations=4), iterations=2)); z = np.bincount(r.ravel()); z[0] = 0; m = nd.binary_fill_holes(r == z.argmax())
    ys, xs = np.nonzero(m); y0, x0 = ys.min(), xs.min(); s = np.s_[y0:ys.max() + 1, x0:xs.max() + 1]
    return f'<g transform="translate({x0} {y0})">' + paint(smooth(im[top][s], 7), m[s], colours, small, eps, 1, 1.6) + '</g>'
night = name == 'night'
skyb, sheet0 = ground('s', A, ~land, 5, 8, 14, False)
clouds = shade(A, sheet0, ~land & (np.arange(600)[:, None] < 330), (.90, 1.10), 90, .9, 1.6) if not night else ''
stars = ''
if night:
    rng = np.random.default_rng(8)
    for _ in range(150):
        u, v = rng.random(), rng.random() ** 1.3 * .32
        if not land[int(v * 600), int(u * 960)]: stars += f'<circle cx="{u * 1920:.0f}" cy="{v * 1200:.0f}" r="{.6 + 1.1 * rng.random() ** 3:.1f}" opacity="{.25 + .6 * rng.random():.2f}"/>'
    stars = f'<g fill="#dfe7ff">{stars}</g>'
landb, sheet1 = ground('l', A, far, 8, 10, 11, True)
fieldb, sheet2 = ground('g', B, grassy, 6, 8, 13, True)
def fit(fn, tries, cap):
    for t in tries:
        s = fn(*t)
        if len(s) < cap: return s
    return s
LV = (.55, .7, .82, .92, 1.07, 1.17, 1.32, 1.6) if name == 'dusk' else (.45, .62, .78, .9, 1.12, 1.3, 1.6, 2.1)
relief = fit(lambda least, eps, sg: shade(A, sheet1, far & seen, LV, least, eps, sg), ((20, .65, .6), (28, .75, .8), (40, .85, 1), (60, .95, 1.2), (80, 1.05, 1.4), (110, 1.15, 1.7), (150, 1.25, 2), (200, 1.4, 2.4), (260, 1.5, 2.8)), 23500)
clump = fit(lambda least, eps, sg: shade(B, sheet2, grassy & seen, (.6, .82, 1.22, 1.6), least, eps, sg), ((40, .9, 1.1), (60, 1, 1.5), (90, 1.2, 2), (140, 1.4, 2.6), (190, 1.5, 3)), 5500)
rng = np.random.default_rng(4); blades = {}; top = np.where(grassy.any(0), grassy.argmax(0), 599) / 600.
for s in np.sort(rng.random(290) ** .8):
    x = .07 + .93 * rng.random(); h0 = max(top[int(x * 959)], np.median(top) - .01); y = h0 + .02 + (1.06 - h0) * s; tall = (.025 + .13 * s) * (.7 + .6 * rng.random()); bend = tall * (.1 + .5 * rng.random()) * (1 if rng.random() < .8 else -.7)
    q = im['b'][int(np.clip(y - tall * .55, h0 + .01, .995) * 1200), int(np.clip(x + bend * .3, 0, .999) * 1920)]
    q = np.rint(np.minimum(q * (.85 + .75 * rng.random()), 235) / 9) * 9; w = 1.3 + 4 * s; X, Y = x * VW, y * VH; hx, hy = bend * VW * .5, tall * VH
    blades.setdefault((round(s * 9), hexed(q)), []).append(f'M{X:.0f} {Y:.0f}q{hx * .1:.0f}-{hy * .6:.0f} {hx:.0f}-{hy:.0f}q{-hx * .7:.0f} {hy * .4:.0f}{-hx + w * 1.4:+.0f} {hy:.0f}z')
grass = lambda lo, hi: ''.join(f'<path fill="{c}" d="{"".join(v)}"/>' for (k, c), v in sorted(blades.items()) if lo <= k < hi).replace(' -', '-')
gate = fit(lambda k, s, e: cutout('c', 'b', 200, k, s, e), ((8, 8, .5), (7, 12, .6), (7, 18, .7), (6, 26, .8), (6, 36, .9)), 8000)
flowers = fit(lambda k, s, e: cutout('d', 'c', 14, k, s, e), ((5, 6, .6), (4, 9, .7), (4, 13, .8), (3, 18, .9), (3, 26, 1)), 6500)
maple = fit(lambda k, s, e: cutout('e', 'd', 60, k, s, e, (np.arange(1920)[None] < 1000) & (np.arange(1920)[None] > 144)), ((7, 7, .55), (6, 9, .6), (5, 12, .7), (5, 16, .8), (4, 20, .9), (4, 28, 1)), 11000)
samurai = fit(lambda k, s, e: cutout('f', 'e', 400, k, s, e, np.arange(1920)[None] > 1250, full=True), ((22, 14, .7), (20, 20, .8), (18, 28, .9), (16, 40, 1), (14, 60, 1.1), (13, 90, 1.25), (12, 130, 1.4)), 24500)
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="150 0 1770 {VH}" preserveAspectRatio="xMidYMid slice"><defs>{defs}</defs>{skyb}{stars}{clouds}{landb}{relief}{fieldb}{clump}{grass(0, 5)}{gate}{flowers}{maple}{samurai}{grass(5, 99)}</svg>'
open(f'mid/{name}.svg', 'w').write(svg)
print(name, len(svg), dict(defs=len(defs), relief=len(relief), clump=len(clump), grass=len(grass(0, 99)), gate=len(gate), flowers=len(flowers), maple=len(maple), samurai=len(samurai), clouds=len(clouds)))
