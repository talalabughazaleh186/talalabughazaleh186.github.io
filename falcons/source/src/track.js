// The little test track: a closed line with blue cones on the left and yellow cones on the right. Metres; X forward, Z right.
import * as THREE from 'three';
const P = [[0, 0], [9, 0], [18, 0], [25.4, -2.2], [29.2, -8.2], [27.6, -14.8], [21.6, -18], [15.2, -15.8], [9.6, -12.2], [3.2, -11.8], [-2.4, -14.8], [-8.2, -18.6], [-14.6, -18.8], [-18.4, -14], [-17.8, -7.4], [-14, -2.2], [-7.6, -0.1]];
export const HALF = 1.65;                                     // half the road width between the cones
export function makeTrack(step = 0.25) {
  const c = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal', 0.5); c.arcLengthDivisions = 2000;
  const L = c.getLength(), n = Math.round(L / step), raw = c.getSpacedPoints(n).slice(0, n).map(v => [v.x, v.z]);
  let q = raw; for (let k = 0; k < 60; k++) q = q.map((p, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n]; return [p[0] * 0.5 + (a[0] + b[0]) * 0.25, p[1] * 0.5 + (a[1] + b[1]) * 0.25]; });   // rounder corners
  const T = { n, x: new Float64Array(n), z: new Float64Array(n), h: new Float64Array(n), k: new Float64Array(n), s: new Float64Array(n + 1) };
  for (let i = 0; i < n; i++) { T.x[i] = q[i][0]; T.z[i] = q[i][1]; } for (let i = 0; i < n; i++) T.s[i + 1] = T.s[i] + Math.hypot(T.x[(i + 1) % n] - T.x[i], T.z[(i + 1) % n] - T.z[i]); T.L = T.s[n];
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; T.h[i] = Math.atan2(T.z[b] - T.z[a], T.x[b] - T.x[a]); }
  for (let i = 0; i < n; i++) { const a = T.h[(i + n - 3) % n], b = T.h[(i + 3) % n], d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); T.k[i] = d / (6 * T.L / n); }
  T.at = s => { s = ((s % T.L) + T.L) % T.L; const f = s / T.L * n, i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f), h = T.h[i] + Math.atan2(Math.sin(T.h[j] - T.h[i]), Math.cos(T.h[j] - T.h[i])) * t; return { x: T.x[i] + (T.x[j] - T.x[i]) * t, z: T.z[i] + (T.z[j] - T.z[i]) * t, h, k: T.k[i] + (T.k[j] - T.k[i]) * t }; };
  // cones: closer together where it bends
  T.cones = []; const put = (side, o) => { let s = 1.2; while (s < T.L - 0.9) { const p = T.at(s), nx = -Math.sin(p.h), nz = Math.cos(p.h); T.cones.push({ x: p.x + nx * o, z: p.z + nz * o, c: side, s }); s += Math.abs(p.k) > 0.1 ? 1.9 : Math.abs(p.k) > 0.04 ? 2.4 : 3.2; } }; put('blue', -HALF); put('yellow', HALF);
  for (const d of [-0.32, 0.32]) for (const o of [-HALF - 0.05, HALF + 0.05]) T.cones.push({ x: d, z: o + T.at(0).z, c: 'orange', s: 0 });
  return T;
}
