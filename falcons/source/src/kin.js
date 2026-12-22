// Movement of one wheel corner (double wishbone, pushrod, rocker, damper). Right side, CAD axes, mm.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => mul(a, 1 / len(a));
const mv = (R, v) => [dot(R[0], v), dot(R[1], v), dot(R[2], v)];
const mm3 = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
export function rodr(axis, t) {
  const [x, y, z] = unit(axis), c = Math.cos(t), s = Math.sin(t), v = 1 - c;
  return [[c + x * x * v, x * y * v - z * s, x * z * v + y * s], [y * x * v + z * s, c + y * y * v, y * z * v - x * s], [z * x * v - y * s, z * y * v + x * s, c + z * z * v]];
}
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function between(a, b) { const v = cross(a, b), s = len(v); return s < 1e-12 ? I3 : rodr(v, Math.atan2(s, dot(a, b))); }
export const vec = { sub, add, dot, mul, cross, len, unit, mv, mm3, between };

export class Corner {
  constructor(P) {
    this.P = P; this.kp0 = unit(sub(P.U, P.L)); this.Lkp = len(sub(P.U, P.L)); this.Lt = len(sub(P.T, P.TI)); this.q = [0, 0, 0];
    // rocker plane
    const e1 = unit(sub(P.RP, P.PIV)), d = sub(P.RD, P.PIV), n = unit(cross(e1, d)); this.n = n; this.e1 = e1; this.e2 = cross(n, e1);
    this.rp = len(sub(P.RP, P.PIV)); this.Lrod = len(sub(P.RP, P.PL)); this.damp0 = len(sub(P.RD, P.DB));
  }
  pose(a, b, psi) {
    const P = this.P, L = add(P.LF, mv(rodr(sub(P.LR, P.LF), a), sub(P.L, P.LF))), U = add(P.UF, mv(rodr(sub(P.UR, P.UF), b), sub(P.U, P.UF)));
    const k = unit(sub(U, L)); return [L, U, mm3(rodr(k, psi), between(this.kp0, k))];
  }
  solve(dz, rack) {
    const P = this.P, TI = add(P.TI, [0, rack, 0]), zt = P.WC[2] + dz; let q = this.q.slice();
    const f = q => { const [L, U, R] = this.pose(...q), Tn = add(L, mv(R, sub(P.T, P.L))), W = add(L, mv(R, sub(P.WC, P.L))); return [len(sub(U, L)) - this.Lkp, len(sub(Tn, TI)) - this.Lt, W[2] - zt]; };
    for (let it = 0; it < 12; it++) {
      const r = f(q); if (Math.max(...r.map(Math.abs)) < 1e-5) break; const J = [[], [], []], h = 1e-5;
      for (let j = 0; j < 3; j++) { const p = q.slice(); p[j] += h; const g = f(p); for (let i = 0; i < 3; i++) J[i][j] = (g[i] - r[i]) / h; }
      const c0 = [J[0][0], J[1][0], J[2][0]], c1 = [J[0][1], J[1][1], J[2][1]], c2 = [J[0][2], J[1][2], J[2][2]], det = dot(c0, cross(c1, c2)); if (Math.abs(det) < 1e-9) break;
      const m = mul(r, -1); q = [q[0] + dot(m, cross(c1, c2)) / det, q[1] + dot(c0, cross(m, c2)) / det, q[2] + dot(c0, cross(c1, m)) / det];
    }
    this.q = q; const [L, U, R] = this.pose(...q), PL = add(P.LF, mv(rodr(sub(P.LR, P.LF), q[0]), sub(P.PL, P.LF)));
    // rocker angle from the pushrod length
    const d = sub(PL, P.PIV), A = dot(d, this.e1), B = dot(d, this.e2), K = (this.rp ** 2 + dot(d, d) - this.Lrod ** 2) / (2 * this.rp), H = Math.hypot(A, B), ac = Math.acos(Math.min(1, Math.max(-1, K / H))), base = Math.atan2(B, A);
    const w = t => Math.atan2(Math.sin(t), Math.cos(t)), t1 = w(base + ac), t2 = w(base - ac), th = Math.abs(t1) < Math.abs(t2) ? t1 : t2, Rr = rodr(this.n, th);
    const RP = add(P.PIV, mv(Rr, sub(P.RP, P.PIV))), RD = add(P.PIV, mv(Rr, sub(P.RD, P.PIV)));
    return { a: q[0], b: q[1], L, U, R, PL, TI, T: add(L, mv(R, sub(P.T, P.L))), WC: add(L, mv(R, sub(P.WC, P.L))), th, Rr, RP, RD, damp: len(sub(RD, P.DB)) };
  }
}
// rigid moves as row-major 4x4 in CAD mm
export const M4 = {
  aboutPoint: (R, p, p2 = p) => { const t = sub(p2, mv(R, p)); return [...R[0], t[0], ...R[1], t[1], ...R[2], t[2], 0, 0, 0, 1]; },
  aboutAxis: (a, b, t) => M4.aboutPoint(rodr(sub(b, a), t), a),
  link: (a, b, a2, b2) => M4.aboutPoint(between(unit(sub(b, a)), unit(sub(b2, a2))), a, a2),
  mirror: m => m.map((v, i) => { const r = i >> 2, c = i & 3; return ((r === 1) !== (c === 1)) ? -v : v; })
};
