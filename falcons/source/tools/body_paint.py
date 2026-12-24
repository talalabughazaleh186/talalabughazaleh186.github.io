# The paint of the body: white, with red and blue feathers that run back along the side and sweep over the tail, dark underneath and at the tail.
import os, json, numpy as np
from shapely.geometry import Polygon, Point, LineString, box
from shapely.ops import unary_union
from shapely import affinity
from scipy.interpolate import PchipInterpolator, CubicSpline
from body_shape import *
HERE = os.path.dirname(os.path.abspath(__file__)); FONTS = os.path.join(HERE, '../static/fonts')
mir = lambda g: affinity.scale(g, 1, -1, origin=(0, 0))


def bez(p, n):                                                       # curve through its control points
    p = [np.array(q, float) for q in p]; t = np.linspace(0, 1, n + 1)[1:, None]
    return (1 - t) ** 2 * p[0] + 2 * (1 - t) * t * p[1] + t * t * p[2] if len(p) == 3 else (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * p[2] + t ** 3 * p[3]


def outline(rings):                                                  # letters: rings that lie inside others are holes
    ps = sorted([Polygon(r).buffer(0) for r in rings if len(r) > 2], key=lambda p: -p.area); out = Polygon()
    for p in ps: out = out.symmetric_difference(p)
    return out.buffer(0)


def text(s, file, cap, track=0.0):                                   # a line of text, x to the right, y up, height of the capitals in mm, centred
    from fontTools.ttLib import TTFont; from fontTools.pens.recordingPen import DecomposingRecordingPen
    f = TTFont(os.path.join(FONTS, file)); gs, cm, hm = f.getGlyphSet(), f.getBestCmap(), f['hmtx']; k = cap / f['OS/2'].sCapHeight; x = 0; parts = []; n = 5 if cap < 60 else 9
    for ch in s:
        g = cm[ord(ch)]; pen = DecomposingRecordingPen(gs); gs[g].draw(pen); rings, cur = [], []
        for op, a in pen.value:
            if op == 'moveTo': cur = [a[0]]
            elif op == 'lineTo': cur.append(a[0])
            elif op == 'curveTo': cur += [tuple(q) for q in bez([cur[-1], *a], n)]
            elif op == 'qCurveTo':
                pts = list(a); on = [cur[-1]]
                for i in range(len(pts) - 1): e = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); cur += [tuple(q) for q in bez([cur[-1], pts[i], e], n)]
            elif op in ('closePath', 'endPath'): rings.append(cur); cur = []
        if rings: parts.append((ch, affinity.affine_transform(outline(rings), [k, 0, 0, k, x, 0]).simplify(0.09 if cap < 60 else 0.12)))
        x += hm[g][0] * k + track
    w = x - track; return [(c, affinity.translate(g, -w / 2, -cap / 2)) for c, g in parts], w


def falcon(size):                                                    # the three white shapes of the badge, x to the right, y up, size = outside of the blue ring
    d = json.load(open(os.path.join(HERE, 'falcon_path.json'))); W = d['size'][0]; k = size / W; out = []
    for c in d['curves'][1:]:
        cur = [tuple(c['s'])]
        for g in c['g']: cur += [tuple(g[1:])] if g[0] == 'L' else [tuple(q) for q in bez([cur[-1], g[1:3], g[3:5], g[5:7]], 7)]
        out.append(Polygon([((x - W / 2) * k, (W / 2 - y) * k) for x, y in cur]).buffer(0))
    return unary_union(out).simplify(0.05)


# from a picture that is read from outside (x to the right, y up) to the skin
def on_side(g, x, a, s): return affinity.affine_transform(g, [-1, 0, 0, -1, x, a]) if s > 0 else affinity.affine_transform(g, [1, 0, 0, 1, x, -a])     # s = 1 right side, -1 left side
def on_top(g, x, a=0, back=False): return affinity.affine_transform(g, [0, 1, -1, 0, x, a]) if not back else affinity.affine_transform(g, [0, -1, 1, 0, x, a])     # read from the front, or from behind


def livery(S, rough=0):
    big = 900; cr = lambda x: S.line(np.atleast_1d(x), row(1, NS // 2))[0]
    def curve(p):                                                    # a smooth line through points (x, a), from the nose until it meets the middle
        p = np.array(p, float); t = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); u = np.linspace(0, t[-1], 90); e = ((2, 0.0), (1, 0.0)); q = np.stack([CubicSpline(t, p[:, 0], bc_type=e)(u), CubicSpline(t, p[:, 1])(u)], 1); q[-1, 1] = 0; return q
    on = lambda xs, off: [(x, cr(x) - o) for x, o in zip(xs, off)]
    C0 = curve(on([-700, -500, -300, -100, 100, 300, 500, 700, 830], [-8, -8, -8, -8, -8, -8, -8, -5, 2]) + [(985, 486), (1112, 434), (1216, 360), (1298, 274), (1358, 184), (1397, 92), (1411, 0)])
    C1 = curve(on([-700, -500, -300, -100, 100, 300, 500, 660, 780], [-8, -5, -1, 3, 8, 14, 20, 26, 36]) + [(908, 458), (1020, 402), (1113, 327), (1186, 246), (1241, 162), (1276, 80), (1289, 0)])
    C2 = curve(on([-200, 0, 200, 400, 560, 690, 790], [9, 15, 22, 29, 35, 43, 54]) + [(902, 438), (1004, 380), (1090, 305), (1158, 226), (1210, 147), (1244, 73), (1257, 0)])
    C3 = curve(on([-200, 0, 200, 400, 540, 660, 760], [9, 21, 32, 43, 50, 58, 69]) + [(862, 416), (952, 356), (1030, 280), (1092, 202), (1138, 128), (1168, 62), (1179, 0)])
    def tip(C, zt, xj=-450):                                         # near the front the lines keep one height, so the red runs round the nose as one band
        x = np.concatenate([S.x[S.x < -640], np.linspace(-640, xj, 46)[1:]]); i, _ = S._i(x); own = S.pn(x, np.interp(x, C[:, 0], C[:, 1]))[0][:, 2]; out = []
        for v, j, zo in zip(x, i, own):
            q, a = S.q[j], S.a[j]; w = np.clip((v + 690) / (xj + 690), 0, 1); z = zt + (zo - zt) * (3 * w * w - 2 * w ** 3); m = np.where(q[:, 1] < z)[0]
            if not len(m): out.append((v, S.L[j] + 6))
            elif m[0] == 0: out.append((v, 0.0))
            else: k = m[0]; f = (q[k - 1, 1] - z) / max(q[k - 1, 1] - q[k, 1], 1e-9); out.append((v, a[k - 1] + f * (a[k] - a[k - 1])))
        return np.vstack([[(TIP - 6, out[0][1])], out, C[C[:, 0] > xj + 4]])
    C0, C1 = tip(C0, 148), tip(C1, 166)
    below = lambda C: Polygon(np.vstack([C, [[C[-1, 0], 0], [2000, 0], [2000, big], [C[0, 0], big]]])).buffer(0)
    band = lambda A, B: below(A).difference(below(B)) if B is not None else below(A)
    both = lambda g: unary_union([g, mir(g)]).buffer(0)
    navy, red, blue = band(C0, None), band(C1, C0), band(C3, C2).difference(below(C1))
    out = [('shell', box(-2000, -big - 300, 3000, big + 300)), ('navy', both(navy)), ('red', both(red)), ('blue', both(blue))]
    # team name on both sides, university below it (the rules want letters of at least 50 mm)
    w, _ = text('UBFALCONS', 'barlow-condensed-latin-800-normal.woff2', 82, 3.0); ub = unary_union([g for _, g in w[:2]]); fa = unary_union([g for _, g in w[2:]])
    u, uw = text('University of Birmingham Dubai', 'barlow-condensed-latin-600-normal.woff2', 52, 1.6); un = unary_union([g for _, g in u])
    for s in (1, -1): out += [('red', on_side(ub, 520, 407, s)), ('blue', on_side(fa, 520, 407, s)), ('shell', on_side(un, 778, 624, s))]
    # badge on the nose
    c = Point(0, 0); D = 150; k = D / 2 / 644; ring = lambda r: c.buffer(r * k, quad_segs=24); x = -478
    out += [('blue', on_top(ring(644), x)), ('shell', on_top(ring(609), x)), ('red', on_top(ring(571), x)), ('ink', on_top(ring(533), x)), ('shell', on_top(falcon(D), x))]
    return [(n, g.simplify(rough)) if rough else (n, g) for n, g in out]
