# Makes the body panels of the 3D page: cuts the skin into panels, cuts the holes for arms, rods and hoop, paints it, and writes src/data/body.bin
# Run: python3 tools/body_make.py          (needs numpy, scipy, shapely, triangle, fonttools, brotli)
#      LOW=1 python3 tools/body_make.py    the same panels with fewer points, for the game (writes game/car_body.bin)
# body_cross.json: where the car parts pass through the skin, over all wheel positions, worked out from the finished 3D model
import sys, os, json, pickle, struct, numpy as np, shapely, triangle
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box
from shapely.ops import unary_union, polygonize
from shapely import affinity
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.cluster.hierarchy import fcluster, linkage
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from body_shape import *
from body_paint import livery

LOW = bool(os.environ.get('LOW')); S = Skin(); GAP, T, R = (5.0 if LOW else 4.0), 3.0, 1.2                                 # gap between panels, thickness, round edge
polys = lambda g: [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > 1]
soft = lambda g, r: g.buffer(-r, quad_segs=12).buffer(2 * r, quad_segs=12).buffer(-r, quad_segs=12)                       # round every corner
mir = lambda g: affinity.scale(g, 1, -1, origin=(0, 0))

# ---------------------------------------------------------------- holes
cross = {(p, side): np.array(v, float) for p, side, v in json.load(open(os.path.join(HERE, 'body_cross.json')))}; holes = []
def add(keys, grow, link=30, ell=False):
    pts = np.concatenate([v for k, v in cross.items() if k[0] in keys and (len(keys) < 2 or True)]); pts = pts[np.abs(pts[:, 1]) < S.line(pts[:, 0], row(0, 0))]
    pts = np.unique(pts.round(0), axis=0); c = fcluster(linkage(pts, 'single'), link, 'distance')
    for i in np.unique(c): holes.append((keys[0], shapely.MultiPoint(pts[c == i]).convex_hull.buffer(grow, quad_segs=16)))
add(['low_arm'], 9); add(['up_arm'], 9); add(['tie_rod'], 9); add(['toe_link'], 9); add(['drive_shaft'], 11)
add(['hoop', 'hoop_diag'], 7); add(['hoop_brace'], 8); add(['rocker', 'sus_mount'], 9)
def grown(k, h):                                                      # neighbours that nearly touch become one hole
    return h
A = unary_union([h for _, h in holes]); A = soft(A.buffer(5).buffer(-5), 5); HOLES = unary_union([A, mir(A)])               # same on both sides

# ---------------------------------------------------------------- panels
xs = lambda a, b, n=4: np.linspace(a, b, max(2, int(abs(b - a) / n) + 1))
seam = lambda x: S.line(x, row(2, 0)) - 6.0                            # where the top covers meet the side panels: just inside the shoulder
def strip(x0, x1, lo, hi): x = xs(x0, x1); return Polygon(np.concatenate([np.stack([x, lo(x)], 1), np.stack([x, hi(x)], 1)[::-1]]))
X0, X1, X2, X3, X4 = -343, 245, 785, 1312, 1702                       # nose | front cover | battery cover | rear cover, and the side panels
g2 = GAP / 2; edge = lambda x: S.line(x, row(0, 0)) - 3.0
top = lambda a, b: strip(a + g2, b - g2, lambda x: -seam(x) + g2, lambda x: seam(x) - g2)
side = lambda a, b: strip(a + g2, b - g2, lambda x: seam(x) + g2, edge)
full = lambda x: S.line(x, ROWS - 1); _x = np.concatenate([S.x[S.x < X0 - g2 - R], [X0 - g2 - R]]); _f = full(_x); nx = np.interp(np.linspace(_f[0], _f[-1], int((_f[-1] - _f[0]) / 5.5)), _f, _x); nx[-1] = X0 - g2 - R      # the same points left and right, so the floor closes without a gap
nose = Polygon(np.concatenate([np.stack([nx, -full(nx)], 1), np.stack([nx, full(nx)], 1)[::-1]]))
slots = []                                                            # air slots over the motor, laid like feathers
for i in range(4):
    t = np.linspace(0, 1, 30); x0 = 1374 + i * 29; L = 94 - i * 2; c = np.stack([x0 + 60 * t + 20 * t * t, 150 + L * t ** 0.92], 1); w = 6.2 * np.sqrt(np.clip(1 - (2 * t - 1) ** 6, 0, 1)) + 0.4
    slots.append(LineString(c).buffer(6.0, quad_segs=10))
SLOTS = unary_union([unary_union(slots), mir(unary_union(slots))])
cut = lambda g, extra=None: (soft(g.difference(HOLES), 7) if extra is None else soft(g.difference(HOLES), 7).difference(extra)).simplify(0.05)
PANELS = [('nose', 'nose', nose), ('front_cover', 'front', cut(top(X0, X1))), ('battery_cover', 'battery', cut(top(X1, X2))), ('rear_cover', 'rear', cut(top(X2, X4), SLOTS))]
for a, b, n in ((X0, X1, 'f'), (X1, X3, 'm'), (X3, X4, 'r')): g = cut(side(a, b)); PANELS += [('side_panel', 'side_' + n + '_right', g), ('side_panel', 'side_' + n + '_left', mir(g))]

# strips under the gaps: the panels lie on them, and they keep the gap dark
wide = lambda x0, x1, s: strip(x0, x1, lambda x: seam(x) - 11, lambda x: seam(x) + 11) if s > 0 else mir(strip(x0, x1, lambda x: seam(x) - 11, lambda x: seam(x) + 11))
over = lambda x, lo, hi: Polygon([(x - 11, lo), (x + 11, lo), (x + 11, hi), (x - 11, hi)])
at = lambda x: float(seam([x])[0]); eg = lambda x: float(edge(np.array([x]))[0])
FL = {'nose': [over(X0, -eg(X0), eg(X0))], 'front': [over(X1, -at(X1) + 12, at(X1) - 12)], 'battery': [over(X2, -at(X2) + 12, at(X2) - 12)]}
for s, w in ((1, 'right'), (-1, 'left')): FL['side_f_' + w] = [wide(X0 + 12, X1 - 12, s)]; FL['side_m_' + w] = [wide(X1 - 11, X3 + 11, s), over(X1, *sorted((s * at(X1), s * eg(X1)))), over(X3, *sorted((s * at(X3), s * eg(X3))))]; FL['side_r_' + w] = [wide(X3 + 12, X4 - 2, s)]
FL = {k: unary_union(v).difference(HOLES.buffer(1)).simplify(0.05) for k, v in FL.items()}

# ---------------------------------------------------------------- mesh of one panel
XG = np.concatenate([TIP + CAP - CAP * np.sin(np.linspace(np.pi / 2 - 0.02, 0, 22))[:-1], np.arange(TIP + CAP, 1712, 28.0)])
def dense(ring, step):                                                # points on an outline, not too far apart
    c = np.asarray(ring.coords)[:-1]; out = []
    for p, q in zip(c, np.roll(c, -1, 0)): v = np.abs(q - p); n = max(1, int(np.ceil(max(v[1] / step, v[0] / (step * 3.5))))); out += [p + (q - p) * i / n for i in range(n)]
    return np.array(out)
def mesh(P, lines, step, GRID):                                             # triangles over polygon P that keep to all the lines
    rings = [r for p in polys(P) for r in (p.exterior, *p.interiors)]; L = [LineString(np.vstack([d, d[:1]])) for d in (dense(r, step) for r in rings)]
    if lines is not None: L += [LineString(g.coords) for g in getattr(lines, 'geoms', [lines]) if len(getattr(g, 'coords', [])) > 1]
    net = shapely.set_precision(unary_union(L), 0.002); V, idx, E = [], {}, []
    for g in getattr(net, 'geoms', [net]):
        c = [tuple(p) for p in np.asarray(g.coords).round(4)]
        for p in c:
            if p not in idx: idx[p] = len(V); V.append(p)
        E += [(idx[p], idx[q]) for p, q in zip(c, c[1:]) if p != q]
    g = GRID; g = g[shapely.contains_xy(P, g[:, 0], g[:, 1])]; d = shapely.distance(shapely.points(g[:, :2]), net); g = g[d > 2.2]; V = np.array(V); ux = lambda x: np.interp(x, S.x, S.u); B = np.concatenate([np.stack([ux(V[:, 0]), S.flat(V[:, 0], V[:, 1])], 1), np.stack([ux(g[:, 0]), g[:, 2]], 1)]).round(7); V = np.concatenate([V, g[:, :2]])
    hole = [Polygon(r).representative_point() for p in polys(P) for r in p.interiors]; data = dict(vertices=B, segments=np.unique(np.sort(np.array(E), 1), axis=0))
    if hole: h = np.array([[p.x, p.y] for p in hole]); data['holes'] = np.stack([ux(h[:, 0]), S.flat(h[:, 0], h[:, 1])], 1)
    r = triangle.triangulate(data, 'p'); 
    if len(r['vertices']) > len(V): q = r['vertices'][len(V):]; qx = np.interp(q[:, 0], S.u, S.x); V = np.vstack([V, np.stack([qx, S.unflat(qx, q[:, 1])], 1)])      # lines that cross by a hair
    t = r['triangles']; c = V[t].mean(1); t = t[shapely.contains_xy(P, c[:, 0], c[:, 1])]; u, w = V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]]; k = u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]; t[k < 0] = t[k < 0][:, ::-1]; return V, t
def lattice(xg, rows):                                                # x, a and the exact place on the flat map, so that rows stay straight there
    g = []; c = row(0, NS - 1)
    for x in xg:
        L = S.line([x], slice(None))[0]; g += [(x, L[r], S.b[r]) for r in rows] + [(x, -L[r], -S.b[r]) for r in rows if r]
        if x < X0: g += [(x, s * (L[c] + (L[-1] - L[c]) * t), s * (S.b[c] + (S.b[-1] - S.b[c]) * t)) for t in (0.35, 0.7) for s in (1, -1)]
    return np.array(g)
FINE = lattice(XG[::2] if LOW else XG, [r for r in range(ROWS) if r < 1 or (r - 1) % NS % (5 if LOW else 2) == 0]); ROUGH = lattice(XG[::3], [r for r in range(ROWS) if r < 1 or (r - 1) % NS in (0, 3, 7, 10)])

out = []                                                              # (panel, part, paint, points, directions, triangles)
paint = livery(S, 0.45 if LOW else 0)                                                     # list of (paint name, polygon); the last one that covers a spot wins
def colour(p):
    c = np.zeros(len(p), int)
    for i, (n, g) in enumerate(paint): shapely.prepare(g); c[shapely.contains_xy(g, p[:, 0], p[:, 1])] = i
    return c
NAMES = [n for n, _ in paint]
def emit(part, name, mat, V, N, tri):
    if not len(tri): return
    used, inv = np.unique(tri, return_inverse=True); out.append((name, part, mat, V[used], N[used], inv.reshape(-1, 3)))
for part, name, P in PANELS:
    isnose = part == 'nose'; outer = P
    inn = (P if isnose else outer.buffer(-R, quad_segs=6).simplify(0.5 if LOW else 0.04))
    edges = unary_union([g.boundary for _, g in paint if g.intersects(inn)]).intersection(inn.buffer(-0.02)) if paint else None
    V, tri = mesh(inn, edges, 22.0 if LOW else 6.0, FINE); X, N = S.pn(V[:, 0], V[:, 1]); cc = colour(V[tri].mean(1))
    # outside: x back, a to the right seen from above is a left-handed map, so turn the triangles
    w = np.cross(X[tri[:, 1]] - X[tri[:, 0]], X[tri[:, 2]] - X[tri[:, 0]]); f = (w * N[tri[:, 0]]).sum(1) < 0; tri[f] = tri[f][:, ::-1]
    mats = {}
    for c in np.unique(cc): mats.setdefault(NAMES[c], []).append((X, N, tri[cc == c]))
    # inside
    if not LOW: Vi, ti = mesh(inn, None, 12.0, ROUGH); Xi, Ni = S.pn(Vi[:, 0], Vi[:, 1]); wi = np.cross(Xi[ti[:, 1]] - Xi[ti[:, 0]], Xi[ti[:, 2]] - Xi[ti[:, 0]]); f = (wi * Ni[ti[:, 0]]).sum(1) > 0; ti[f] = ti[f][:, ::-1]; mats['inside'] = [(Xi - Ni * T, -Ni, ti)]
    if name in FL and not LOW:
        for q in polys(FL[name]): Vf, tf = mesh(q, None, 8.0, ROUGH); Xf, Nf = S.pn(Vf[:, 0], Vf[:, 1]); wf = np.cross(Xf[tf[:, 1]] - Xf[tf[:, 0]], Xf[tf[:, 2]] - Xf[tf[:, 0]]); f = (wf * Nf[tf[:, 0]]).sum(1) < 0; tf[f] = tf[f][:, ::-1]; mats['inside'].append((Xf - Nf * (T + 0.5), Nf, tf))
    # round edge
    for p in polys(inn):
        p = shapely.geometry.polygon.orient(p)
        for ring in (p.exterior, *p.interiors):
            d = dense(ring, 22.0 if LOW else 6.0); d = d[np.hypot(*(d - np.roll(d, 1, 0)).T) > 1e-3]; e = np.roll(d, -1, 0) - d; e /= np.hypot(*e.T)[:, None]; o = np.stack([e[:, 1], -e[:, 0]], 1); m = o + np.roll(o, 1, 0); m /= np.hypot(*m.T)[:, None]; k = np.clip(1 / np.maximum((m * o).sum(1), 0.5), 1, 1.6); X0_, N0 = S.pn(d[:, 0], d[:, 1]); q = d + m * 0.6; X1_, _ = S.pn(q[:, 0], q[:, 1]); O = X1_ - X0_; O -= N0 * (O * N0).sum(1)[:, None]; O /= np.maximum(np.linalg.norm(O, axis=1), 1e-9)[:, None]
            prof = [(0, 0, 0), (R, T, 90)] if LOW else [(0, 0, 0), (R * 0.75, R * 0.35, 52), (R, T, 90)]; PP = [X0_ + O * (a * k)[:, None] - N0 * b for a, b, _ in prof]; NN = [N0 * np.cos(np.radians(g)) + O * np.sin(np.radians(g)) for *_, g in prof]
            n = len(d); mid = (d + np.roll(d, -1, 0)) / 2 - o * 0.4; ec = colour(mid); fine = np.ones(n, bool)
            if isnose: closed = mid[:, 0] < nx[-1] - 0.45; fine = ~closed
            for c in np.unique(ec[fine]):
                i = np.where((ec == c) & fine)[0]; j = (i + 1) % n; t = []; 
                for s in range(len(prof) - 1): a0, a1, b0, b1 = i + s * n, j + s * n, i + (s + 1) * n, j + (s + 1) * n; t += [np.stack([a0, b0, a1], 1), np.stack([a1, b0, b1], 1)]
                PV, NV, t = np.concatenate(PP), np.concatenate(NN), np.concatenate(t); w = np.cross(PV[t[:, 1]] - PV[t[:, 0]], PV[t[:, 2]] - PV[t[:, 0]]); f = (w * NV[t[:, 0]]).sum(1) < 0; t[f] = t[f][:, ::-1]; mats.setdefault(NAMES[c], []).append((PV, NV, t))
            if LOW: continue
            i = np.where(fine)[0]; j = (i + 1) % n; PV = np.concatenate([PP[2], X0_ - N0 * T]); NV = np.concatenate([-N0, -N0]); t = np.concatenate([np.stack([i, i + n, j], 1), np.stack([j, i + n, j + n], 1)]); w = np.cross(PV[t[:, 1]] - PV[t[:, 0]], PV[t[:, 2]] - PV[t[:, 0]]); f = (w * NV[t[:, 0]]).sum(1) < 0; t[f] = t[f][:, ::-1]; mats['inside'].append((PV, NV, t))
    if isnose:                                                        # close the tip
        i = np.where(np.abs(V[:, 0] - V[:, 0].min()) < 0.01)[0]; i = i[np.argsort(V[i, 1])]; c = NAMES[colour(np.array([[V[i, 0].max() + 0.5, 0.0]]))[0]]; PV = np.concatenate([X[i], [[TIP, 0, 157.0]]]); NV = np.concatenate([N[i], [[-1.0, 0, 0]]]); m = len(i); t = np.stack([np.arange(m), (np.arange(m) + 1) % m, np.full(m, m)], 1); w = np.cross(PV[t[:, 1]] - PV[t[:, 0]], PV[t[:, 2]] - PV[t[:, 0]]); f = w[:, 0] > 0; t[f] = t[f][:, ::-1]; mats.setdefault(c, []).append((PV, NV, t))
    for m, L in mats.items():
        k = 0; VV, NN, TT = [], [], []
        for a, b, t in L: u, inv = np.unique(t, return_inverse=True); VV.append(a[u]); NN.append(b[u]); TT.append(inv.reshape(-1, 3) + k); k += len(u)
        out.append((name, part, m, np.concatenate(VV), np.concatenate(NN), np.concatenate(TT)))

if LOW:                                                               # one dark shell just under the panels, so the gaps and holes look dark
    Vi, ti = mesh(strip(X0 - 28, X4 - 6, lambda x: -edge(x) + 8, lambda x: edge(x) - 8).simplify(0.3), None, 60.0, ROUGH); Xi, Ni = S.pn(Vi[:, 0], Vi[:, 1]); wi = np.cross(Xi[ti[:, 1]] - Xi[ti[:, 0]], Xi[ti[:, 2]] - Xi[ti[:, 0]]); f = (wi * Ni[ti[:, 0]]).sum(1) < 0; ti[f] = ti[f][:, ::-1]; out.append(('core', 'core', 'inside', Xi - Ni * 9, Ni, ti))
# ---------------------------------------------------------------- quick release screws along the seams
screws = []
def along(name, line, every, start=0.0, end=0.0):
    L = line.length; n = max(1, int(round((L - start - end) / every)))
    for i in range(n + 1): p = line.interpolate(start + (L - start - end) * i / n); screws.append((name, p.x, p.y))
for part, name, P in PANELS:
    if part == 'nose': x = X0 - 17; m = S.line([x], row(0, 0))[0]; [screws.append((name, x, s * a)) for a in (92, 268, 430) for s in (1, -1)]; continue
    b = P.bounds
    if part != 'side_panel':
        lo, hi = b[0] + 14, b[2] - 14; n = max(2, int(round((hi - lo) / 230))) + 1
        for x in np.linspace(lo, hi, n):
            for s in (1, -1): screws.append((name, x, s * (seam([x])[0] - 16)))
        for x in ((lo, hi) if name != 'rear' else (hi,)): screws += [(name, x, a) for a in (-92, 92)]
        if name == 'rear': screws += [(name, lo, a) for a in (-92, 92)]
    else:
        s = 1 if name.endswith('right') else -1; lo, hi = b[0] + 14, b[2] - 14; n = max(1, int(round((hi - lo) / 230)))
        for x in np.linspace(lo, hi, n + 1): screws += [(name, x, s * (seam([x])[0] + 24)), (name, x, s * (edge(np.array([x]))[0] - 16))]
ok = {name: P for _, name, P in PANELS}; keep = []
for name, x, a in screws:
    if ok[name].buffer(-9.5).contains(Point(x, a)): p, n = S.pn(x, a); keep.append((name, *p[0].round(2).tolist(), *n[0].round(4).tolist()))

# frame that closes the tail round the rear plate
_a = np.concatenate([-S.line([X4], slice(None))[0][:0:-1], S.line([X4], slice(None))[0]]); _p, _ = S.pn(np.full(len(_a), X4), _a); tail = Polygon(_p[:, 1:]).buffer(0).buffer(-1.4).difference(box(-268, 0, 268, 373.5)).intersection(box(-900, 57.5, 900, 900)); tail = soft(tail, 2.5).simplify(0.05); assert tail.geom_type == 'Polygon' and not tail.interiors
# ---------------------------------------------------------------- write
def oct_(n): n = n / np.abs(n).sum(1, keepdims=True); s = np.where(n[:, :2] >= 0, 1.0, -1.0); q = np.where(n[:, 2:3] < 0, (1 - np.abs(n[:, 1::-1])) * s, n[:, :2]); return np.round(q * 4095).astype(int)
def zig(v): v = np.asarray(v, int); return np.where(v >= 0, 2 * v, -2 * v - 1).ravel()
def var(v):                                                           # small numbers take one byte
    b = bytearray()
    for k in np.asarray(v, int).ravel().tolist():
        while k > 127: b.append(k & 127 | 128); k >>= 7
        b.append(k)
    return bytes(b)
head, blob, tv, tt = [], b'', 0, 0
for name, part, mat, V, N, tri in out:
    o = np.lexsort((np.arctan2(V[:, 1], V[:, 2] - 150), np.round(V[:, 0] / 16))); inv = np.empty(len(o), int); inv[o] = np.arange(len(o)); V, N, tri = V[o], N[o], inv[tri]                    # neighbours next to each other
    k = tri.argmin(1); tri = np.stack([tri[np.arange(len(tri)), (k + i) % 3] for i in range(3)], 1); tri = tri[np.lexsort((tri[:, 1], tri[:, 0]))]
    q = np.round((V - [500, 0, 240]) / 0.05).astype(int); n = oct_(N); dq, dn = np.diff(q, axis=0, prepend=0), np.diff(n, axis=0, prepend=0); parts = [var(zig(c)) for c in (*dq.T, *dn.T)] + [var(np.diff(tri[:, 0], prepend=0)), var(tri[:, 1] - tri[:, 0]), var(tri[:, 2] - tri[:, 0])]
    head.append(dict(n=name, p=part, m=mat, v=len(V), t=len(tri))); blob += b''.join(parts); tv += len(V); tt += len(tri)
h = json.dumps(dict(g=head, s=[] if LOW else keep, tail=np.asarray(tail.exterior.coords)[:-1].round(2).tolist()), separators=(',', ':')).encode(); open(os.path.join(HERE, '../game/car_body.bin' if LOW else '../src/data/body.bin'), 'wb').write(struct.pack('<I', len(h)) + h + blob)
import gzip; print('points', tv, 'triangles', tt, 'screws', len(keep), 'file kB', (len(h) + len(blob)) // 1024, 'zipped', len(gzip.compress(h + blob)) // 1024)
for part, name, P in PANELS: print(name, 'area dm2', round(P.area / 1e4, 1), 'holes', sum(len(p.interiors) for p in polys(P)), 'pieces', len(polys(P)), 'kg at 1.6 mm glass fibre', round(P.area * 1.6 * 1.85e-6, 2))
if os.environ.get('DBG'): pickle.dump(dict(panels=[(n, P) for _, n, P in PANELS], paint=paint, holes=HOLES), open('/tmp/body_dbg.pkl', 'wb'))
if os.environ.get('DBG'): pickle.dump(out, open('/tmp/body_out.pkl', 'wb'))
