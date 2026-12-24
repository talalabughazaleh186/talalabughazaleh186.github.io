# The outer skin of the body panels: one smooth shape from the nose tip to the tail, given by a few numbers at each station.
# CAD numbers in mm: x back from the front axle, y to the right, z up. Only the right half is described, the left is its mirror.
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline

TIP, CAP = -690.0, 64.0                                             # front end of the nose, and the length that rounds it off
X = [-690, -600, -500, -410, -342, -200, 50, 230, 500, 785, 1095, 1330, 1575, 1705]
TAB = dict(
    yl=[104, 135, 171, 204, 226, 268, 318, 346, 352, 353, 350, 331, 303, 288],           # half width at the bottom edge
    yc=[114, 151, 192, 230, 254, 296, 350, 380, 391, 395, 388, 360, 330, 314],           # half width at the side line (the widest place)
    yu=[86, 117, 153, 189, 214, 252, 306, 341, 346, 347, 344, 327, 299, 284],            # half width at the shoulder
    zb=[104, 91, 76, 62, 55, 51.5, 51, 51, 51, 51, 51, 51, 52, 55],                       # bottom edge
    zc=[157, 160, 166, 173, 179, 188, 201, 210, 222, 233, 244, 251, 257, 260],            # side line
    zu=[204, 247, 293, 327, 347, 365, 389, 403, 404.5, 404.5, 404.5, 404, 392, 384],      # shoulder
    s1=[30, 46, 62, 74, 82, 92, 100, 104, 106, 106, 104, 98, 88, 82],                     # raised middle: half width on top
    s2=[40, 58, 78, 92, 102, 114, 124, 129, 132, 132, 129, 122, 110, 102],                # and at its foot
    hs=[0, 5, 9, 12, 14, 16, 18, 19, 20, 20, 19, 17, 14, 12],                             # and its height
    d0=[46, 46, 42, 26, 6, 3, 3, 3, 3, 3, 3, 3, 3, 3],                                    # how round the bottom corner is (only the nose has a floor)
    dc=[26, 24, 20, 16, 14, 13, 13, 13, 13, 13, 13, 13, 13, 13],                          # how round the side line is
    du=[40, 44, 46, 42, 38, 32, 28, 27, 27, 27, 27, 27, 27, 27],                          # how round the shoulder is
    ds=[12, 14, 14, 14, 13, 12, 12, 12, 12, 12, 12, 12, 12, 12],                          # how round the raised middle is
)
F = {k: CubicSpline(X, v, bc_type='natural') if k in ('yl', 'yc', 'yu', 'zu', 'zc') else PchipInterpolator(X, v) for k, v in TAB.items()}
NS = 11                                                              # points on every round corner
CORNER = [4, 3, 2, 1, 0]                                             # order from the top middle: ridge top, ridge foot, shoulder, side line, bottom


def corners(x):
    q = {k: float(f(x)) for k, f in F.items()}; zd = q['zu'] + 4
    pts = np.array([[0, zd + q['hs'] + 2], [q['s1'], zd + q['hs']], [q['s2'], zd], [q['yu'], q['zu']], [q['yc'], q['zc']], [q['yl'], q['zb']], [0, q['zb']]])
    d = np.array([0, q['ds'], q['ds'], q['du'], q['dc'], q['d0'], 0.0])
    if x < TIP + CAP:                                                # round off the front
        u = min(1.0, (TIP + CAP - x) / CAP); e = np.sqrt(max(0.0, 1 - u * u)); c = np.array([0, 157.0]); pts = c + (pts - c) * e; d = d * e
    return pts, d


def section(x):
    """Half section from the middle of the top round to the middle of the floor: points (n, 2) and the outward directions (n, 2)."""
    p, d = corners(x); out = [p[0]]; tan = [p[1] - p[0]]
    for i in range(1, 6):
        a, b = p[i - 1] - p[i], p[i + 1] - p[i]; la, lb = np.linalg.norm(a), np.linalg.norm(b); da = min(d[i], la * 0.48); db = min(d[i], lb * 0.48)
        A, B = p[i] + a / max(la, 1e-9) * da, p[i] + b / max(lb, 1e-9) * db; t = np.linspace(0, 1, NS)[:, None]
        P1, P2 = A + (p[i] - A) * 0.62, B + (p[i] - B) * 0.62        # a soft corner: its bend starts and ends slowly
        out += list((1 - t) ** 3 * A + 3 * (1 - t) ** 2 * t * P1 + 3 * (1 - t) * t * t * P2 + t ** 3 * B)
        tan += list(3 * (1 - t) ** 2 * (P1 - A) + 6 * (1 - t) * t * (P2 - P1) + 3 * t * t * (B - P2))
    out.append(p[6]); tan.append(p[6] - p[5]); return np.array(out), np.array(tan)


ROWS = 2 + 5 * NS
def row(corner, j): return 1 + CORNER.index(corner) * NS + j         # corner 4 ridge top, 3 ridge foot, 2 shoulder, 1 side line, 0 bottom; j 0..NS-1


class Skin:
    """Points on the skin for (x, a): a is the length along the section from the middle of the top, plus to the right. Rows are lines of equal kind."""
    def __init__(self, x1=1705, step=1.0):
        self.x = np.concatenate([TIP + CAP - CAP * np.sin(np.linspace(np.pi / 2 - 0.02, 0, 100))[:-1], np.arange(TIP + CAP, x1 + step + 3, step)])
        s = [section(x) for x in self.x]; self.q = np.array([a for a, _ in s]); tan = np.array([b for _, b in s]); self.a = np.concatenate([np.zeros((len(s), 1)), np.cumsum(np.linalg.norm(np.diff(self.q, axis=1), axis=2), axis=1)], axis=1); self.L = self.a[:, -1]
        P = np.concatenate([np.repeat(self.x[:, None, None], ROWS, 1), self.q], 2); dx = np.gradient(P, self.x, axis=0); t = np.concatenate([np.zeros((len(s), ROWS, 1)), tan], 2); n = np.cross(dx, t); n /= np.linalg.norm(n, axis=2, keepdims=True); self.nv = n
        r = self.a[np.searchsorted(self.x, 500)]; g = np.maximum(np.diff(r), 3.4); self.b = np.concatenate([[0], np.cumsum(g)])         # flat map: the same rows are straight lines there
        ds = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1); self.u = np.concatenate([[0], np.cumsum(ds * self.b[-1] / ((self.L[1:] + self.L[:-1]) / 2))])                                            # and the way back is stretched by as much, so shapes stay shapes

    def _i(self, x): x = np.atleast_1d(np.asarray(x, float)); i = np.clip(np.searchsorted(self.x, x, side='right') - 1, 0, len(self.x) - 2); return i, np.clip((x - self.x[i]) / (self.x[i + 1] - self.x[i]), 0, 1)
    def _k(self, i, g):                                               # row and the way to the next one, for section numbers i and lengths g
        A = self.a[i]; k = np.clip((A <= g[:, None]).sum(1) - 1, 0, ROWS - 2); r = np.arange(len(g)); return k, np.clip((g - A[r, k]) / np.maximum(A[r, k + 1] - A[r, k], 1e-9), 0, 1)
    def pn(self, x, a):                                               # points and outward directions for arrays x, a
        x, a = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(a, float)); i, t = self._i(x); g = np.abs(a); Q = N = 0; end = self.L[i] * (1 - t) + self.L[i + 1] * t
        for j, w in ((i, 1 - t), (i + 1, t)): k, f = self._k(j, g * self.L[j] / end); Q = Q + ((1 - f)[:, None] * self.q[j, k] + f[:, None] * self.q[j, k + 1]) * w[:, None]; N = N + ((1 - f)[:, None] * self.nv[j, k] + f[:, None] * self.nv[j, k + 1]) * w[:, None]
        s = np.where(a < 0, -1.0, 1.0); P = np.stack([x, Q[:, 0] * s, Q[:, 1]], 1); N = N / np.linalg.norm(N, axis=1, keepdims=True); N = N * np.stack([np.ones_like(s), s, np.ones_like(s)], 1); return P, N
    def flat(self, x, a):                                             # (x, a) -> place on the flat map
        x, a = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(a, float)); i, t = self._i(x); g = np.abs(a); B = 0; end = self.L[i] * (1 - t) + self.L[i + 1] * t
        for j, w in ((i, 1 - t), (i + 1, t)): k, f = self._k(j, g * self.L[j] / end); B = B + (self.b[k] + f * (self.b[k + 1] - self.b[k])) * w
        return B * np.where(a < 0, -1.0, 1.0)
    def unflat(self, x, b):                                           # and back
        x, b = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(b, float)); i, t = self._i(x); g = np.abs(b); k = np.clip(np.searchsorted(self.b, g, side='right') - 1, 0, ROWS - 2); f = (g - self.b[k]) / (self.b[k + 1] - self.b[k]); A = 0
        for j, w in ((i, 1 - t), (i + 1, t)): A = A + (self.a[j, k] + f * (self.a[j, k + 1] - self.a[j, k])) * w
        return A * np.where(b < 0, -1.0, 1.0)
    def line(self, x, r): i, t = self._i(x); t = t if np.ndim(r) == 0 and not isinstance(r, slice) else t[:, None]; return self.a[i, r] * (1 - t) + self.a[i + 1, r] * t                                                     # length a of a row at x
    def a_of_z(self, x, z):                                            # on the side, between the shoulder and the bottom corner
        x = np.atleast_1d(x); z = np.broadcast_to(np.asarray(z, float), x.shape); i, _ = self._i(x); k0, k1 = row(2, 0), row(0, 0); return np.array([np.interp(-zz, -self.q[j, k0:k1 + 1, 1], self.a[j, k0:k1 + 1]) for j, zz in zip(i, z)])
    def a_of_y(self, x, y):                                            # on top, inside the shoulder
        x = np.atleast_1d(x); y = np.broadcast_to(np.asarray(y, float), x.shape); i, _ = self._i(x); k1 = row(2, NS // 2); return np.array([np.interp(abs(yy), self.q[j, :k1 + 1, 0], self.a[j, :k1 + 1]) * (1 if yy >= 0 else -1) for j, yy in zip(i, y)])
