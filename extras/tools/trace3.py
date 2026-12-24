# Redraws one frame of the 3D scene as pure vector art for the chat background: trace3.py day|dusk|night
# Needs mid/n_NAME.png (all), n_NAME_nohero.png and n_NAME_bare.png (no samurai, no maple).
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
name = sys.argv[1]; VW, VH = 1920, 1200; S = 960, 600
load = lambda s: Image.open(f'mid/n_{name}{s}.png').convert('RGB')
full, nohero, bare = load(''), load('_nohero'), load('_bare')
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
LUM = np.array([.2126, .7152, .0722])

def quieten(im, soft):
    """The same dimming behind the words as the moving scene: only as far as each part's own brightness needs."""
    a = np.asarray(im).astype(float) / 255; H, W, _ = a.shape; x = (np.arange(W) + .5) / W
    calm = sm(.03, .30, x) * sm(.93, .70, x); calm = np.maximum(calm, .6 * sm(.26, .16, x))[None, :, None]
    goal = .31; down = np.minimum(1, goal / np.maximum(soft, .01)) ** 1.0
    b = a * (1 + (down[..., None] - 1) * calm); l = b @ LUM; knee = goal - .05
    held = np.where(l < knee, l, knee + .16 * (1 - np.exp(-(l - knee) / .16))) / np.maximum(l, 1e-3)
    b = b * (1 + (held[..., None] - 1) * calm)
    return np.clip(b * 255, 0, 255)
soft = nd.gaussian_filter(np.asarray(bare).astype(float) @ LUM / 255, 60)
full, nohero, bare = (quieten(i, soft) for i in (full, nohero, bare))
half = lambda a: np.asarray(Image.fromarray(a.astype(np.uint8)).resize(S, Image.LANCZOS)).astype(float)

def kmeans(x, k):
    rng = np.random.default_rng(3); s = x[rng.choice(len(x), min(12000, len(x)), replace=False)]
    c = s[np.argsort(s @ LUM)[np.linspace(0, len(s) - 1, k).astype(int)]]
    for _ in range(22):
        l = ((s[:, None] - c[None]) ** 2).sum(2).argmin(1)
        c = np.array([s[l == i].mean(0) if (l == i).any() else c[i] for i in range(k)])
    return c
def clean(lab, least):
    """Specks smaller than `least` join whatever lies nearest."""
    drop = np.zeros(lab.shape, bool)
    for v in np.unique(lab):
        r, n = nd.label(lab == v)
        if n: drop |= (np.bincount(r.ravel()) < least)[r] & (r > 0)
    if drop.all(): return lab
    at = nd.distance_transform_edt(drop, return_distances=False, return_indices=True)
    return lab[tuple(at)]
def loops(mask):
    m = np.pad(mask, 1); nxt = {}; add = lambda p, q: nxt.setdefault(p, []).append(q)
    ys, xs = np.nonzero(m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)))
    for y, x in zip(ys.tolist(), xs.tolist()):
        X, Y = x - 1, y - 1
        if not m[y - 1, x]: add((X, Y), (X + 1, Y))
        if not m[y, x + 1]: add((X + 1, Y), (X + 1, Y + 1))
        if not m[y + 1, x]: add((X + 1, Y + 1), (X, Y + 1))
        if not m[y, x - 1]: add((X, Y + 1), (X, Y))
    while nxt:
        s = next(iter(nxt)); p = s; path = [p]
        while True:
            q = nxt[p].pop()
            if not nxt[p]: del nxt[p]
            if q == s: break
            path.append(q); p = q
        yield path
def simple(path, eps):
    p = np.array(path, float); q = (np.roll(p, 1, 0) + p * 2 + np.roll(p, -1, 0)) / 4; n = len(q)
    if n < 6: return q
    keep = np.zeros(n, bool); far = int(((q - q[0]) ** 2).sum(1).argmax()); keep[[0, far, n - 1]] = True; st = [(0, far), (far, n - 1)]
    while st:
        i, j = st.pop()
        if j - i < 2: continue
        d = q[j] - q[i]; L = np.hypot(*d) or 1e-9; v = q[i + 1:j] - q[i]; k = np.abs(d[0] * v[:, 1] - d[1] * v[:, 0]) / L; m = int(k.argmax())
        if k[m] > eps: keep[i + 1 + m] = True; st += [(i, i + 1 + m), (i + 1 + m, j)]
    return q[keep]
hexed = lambda c: '#%02x%02x%02x' % tuple(int(max(0, min(255, round(v)))) for v in c)
def outline(mask, eps, k):
    d = ''
    for lp in loops(mask):
        q = np.rint(simple(lp, eps) * k).astype(int)
        if len(q) >= 3: d += 'M%d %d' % tuple(q[0]) + 'l' + ' '.join('%d %d' % tuple(v) for v in np.diff(q, axis=0)) + 'z'
    return d.replace(' -', '-')
def paint(a, mask, colours, least, eps, k, stroke):
    """Flat shapes, biggest colour first, each drawn a hair wide so no seams show."""
    if mask.sum() < 50: return ''
    c = kmeans(a[mask], colours); lab = np.full(mask.shape, colours)
    lab[mask] = ((a[mask][:, None] - c[None]) ** 2).sum(2).argmin(1); lab = clean(lab, least); out = ''
    for i in np.argsort(-np.bincount(lab.ravel(), minlength=colours + 1)):
        if i == colours or not (lab == i).any(): continue
        out += f'<path fill="{hexed(c[i])}" stroke="{hexed(c[i])}" d="{outline(lab == i, eps, k)}"/>'
    return f'<g fill-rule="evenodd" stroke-width="{stroke}" stroke-linejoin="round">{out}</g>'

# 1. Soft ground tone for everything: crossing gradients.
blur = np.stack([nd.gaussian_filter(half(bare)[..., i], (5, 9)) for i in range(3)], 2)
rows = [0, .08, .16, .24, .32, .40, .46, .51, .55, .59, .63, .68, .75, .84, .92, 1]; cols = 11; body = grads = ''
at = lambda u, v: blur[min(int(v * 600), 599), min(int(u * 960), 959)]
for j in range(len(rows) - 1):
    v = (rows[j] + rows[j + 1]) / 2; top = VH * v
    grads += f'<linearGradient id="r{j}">' + ''.join(f'<stop offset="{i / (cols - 1):.2g}" stop-color="{hexed(at(i / (cols - 1), v))}"/>' for i in range(cols)) + '</linearGradient>'
    if j == 0: body += f'<rect width="{VW}" height="{VH}" fill="url(#r0)"/>'; continue
    above = VH * (rows[j - 1] + rows[j]) / 2
    grads += f'<linearGradient id="f{j}" x2="0" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="m{j}"><rect y="{above:.0f}" width="{VW}" height="{top - above + 1:.0f}" fill="url(#f{j})"/><rect y="{top:.0f}" width="{VW}" height="{VH}" fill="#fff"/></mask>'
    body += f'<rect y="{above:.0f}" width="{VW}" height="{VH - above:.0f}" fill="url(#r{j})" mask="url(#m{j})"/>'
# 2. Mountains, forest, lake and gate: everything above the grass that differs from that soft tone.
b = half(bare); HORIZON = int(sys.argv[2]) if len(sys.argv) > 2 else 372
yy = np.arange(600)[:, None] * np.ones((1, 960)); land = (yy < HORIZON + 6)
sky = nd.gaussian_filter(np.abs(b - blur).max(2), 2) < 3.2; r, n = nd.label(sky & (yy < 260)); big = np.bincount(r.ravel()); big[0] = 0; sky = (big > 2500)[r]
far = ''
for k_, l_, e_ in ((22, 34, .75), (18, 45, .8), (16, 60, .85), (14, 80, .95), (12, 110, 1.05)):
    far = paint(b, land & ~sky, k_, l_, e_, 2, 1.2)
    if len(far) < 34500: break
# 3. Grass, blade by blade, each in the colour the scene has at its middle.
rng = np.random.default_rng(4); blades = {}; H0 = HORIZON / 600
for s in np.sort(rng.random(530) ** .85):
    y = H0 + .015 + (1.05 - H0) * s; x = rng.random(); tall = (.020 + .13 * s) * (.7 + .6 * rng.random()); bend = tall * (.1 + .5 * rng.random()) * (1 if rng.random() < .8 else -.7)
    q = bare[int(np.clip(y - tall * .55, H0, .995) * 1200), int(np.clip(x + bend * .3, 0, .999) * 1920)]
    q = np.rint(q * (.78 + .5 * rng.random()) / 9) * 9; w = max(1.4, 1.4 + 5 * s); X, Y = x * VW, y * VH; hx, hy = bend * VW * .5, tall * VH
    blades.setdefault((round(s * 9), hexed(q)), []).append(f'M{X:.0f} {Y:.0f}q{hx * .1:.0f}-{hy * .6:.0f} {hx:.0f}-{hy:.0f}q{-hx * .7:.0f} {hy * .4:.0f}{-hx + w * 1.4:+.0f} {hy:.0f}z')
grass = lambda lo, hi: ''.join(f'<path fill="{c}" d="{"".join(v)}"/>' for (k, c), v in sorted(blades.items()) if lo <= k < hi).replace(' -', '-')
field = ''
for k_, l_, e_ in ((9, 60, 1.1), (8, 90, 1.2), (7, 130, 1.3), (6, 200, 1.5)):
    field = paint(b, ~land, k_, l_, e_, 2, 1.2)
    if len(field) < 13500: break
# 4. Maple and samurai, cut from the difference between frames.
def cut(a, before, least, colours, small, eps, k):
    m = np.abs(a - before).max(2) > 9; m = nd.binary_closing(m, iterations=1); r, n = nd.label(m); z = np.bincount(r.ravel()); z[0] = 0; m = (z > least)[r]
    if k == 2: a = half(a); m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize(S, Image.BOX)) > 110
    return m, a
m, a = cut(nohero, bare, 60, 0, 0, 0, 2); m &= (np.arange(960)[None] < 560); maple = paint(a, m, 5, 11, .65, 2, 1)
def man():
    m = np.abs(full - nohero).max(2) > 9; m[:, :1250] = False; m = nd.binary_opening(nd.binary_closing(m, iterations=2), iterations=1); r, n = nd.label(m); z = np.bincount(r.ravel()); z[0] = 0
    m = nd.binary_fill_holes(r == z.argmax()); ys, xs = np.nonzero(m); y0, x0 = ys.min(), xs.min(); c = full[y0:ys.max() + 1, x0:xs.max() + 1]; mm = m[y0:ys.max() + 1, x0:xs.max() + 1]
    for k_, l_, e_ in ((20, 14, .75), (18, 20, .85), (16, 28, 1), (15, 36, 1.1)):
        art = paint(c, mm, k_, l_, e_, 1, .9)
        if len(art) < 32500: break
    return f'<g transform="translate({x0} {y0})">' + art + '</g>', (x0, y0, xs.max(), ys.max())
samurai, box = man()
# A few blades cross in front of his legs so he stands in the grass.
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VW} {VH}" preserveAspectRatio="xMidYMid slice"><defs>{grads}</defs>{body}{far}{field}{grass(0, 6)}{maple}{samurai}{grass(6, 99)}</svg>'
open(f'mid/{name}.svg', 'w').write(svg)
print(name, len(svg), dict(far=len(far), field=len(field), grass=len(grass(0, 99)), maple=len(maple), samurai=len(samurai)), box)
