// Units in the scene are metres. The CAD uses mm with x back from the front axle, y to the right, z up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const MID = 765;                                         // half the wheelbase
let Q = 1; export const setDetail = q => { Q = q; }; const sg = (n, lo = 6) => n <= 6 ? n : Math.max(lo, Math.round(n * Q));      // fewer facets on phones
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const T = p => new THREE.Vector3(-(p[0] - MID) / 1000, p[2] / 1000, p[1] / 1000);     // CAD point to scene
export const D = v => new THREE.Vector3(-v[0], v[2], v[1]);                                  // CAD direction to scene
export const mm = v => v / 1000;
// CAD (mm) matrix to scene matrix
export const C = new THREE.Matrix4().set(-1e-3, 0, 0, MID / 1000, 0, 0, 1e-3, 0, 0, 1e-3, 0, 0, 0, 0, 0, 1);
export const CI = C.clone().invert();

const UP = new THREE.Vector3(0, 1, 0);
export function frameAt(a, b) {                                 // matrix with +Y along a->b, origin in the middle
  const d = b.clone().sub(a), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  return { m: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), L };
}
export function rod(a, b, r, seg = 18, r2 = r, open = false) {   // cylinder from a to b (scene points, r in mm)
  const { m, L } = frameAt(a, b);
  const g = new THREE.CylinderGeometry(mm(r2), mm(r), L, sg(seg, 8), 1, open);
  return g.applyMatrix4(m);
}
export function hex(a, b, r) { return rod(a, b, r, 6); }
export function ball(p, r, seg = 18) { seg = sg(seg, 8); return new THREE.SphereGeometry(mm(r), seg, Math.ceil(seg * 0.7)).translate(p.x, p.y, p.z); }
export function axisFrame(o, dx, dy) {                          // CAD origin and two directions -> scene matrix (x = dx, y = dy, z = dx x dy)
  const X = D(dx).normalize(); let Y = D(dy); Y.addScaledVector(X, -Y.dot(X)).normalize(); const Z = X.clone().cross(Y);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(T(o));
}
export function moved(g, m) {                                    // apply a matrix and keep the faces outside-out when it mirrors
  g.applyMatrix4(m); if (m.determinant() >= 0) return g; const flip = a => { for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 2]; a[i + 2] = t; } };
  if (g.index) { flip(g.index.array); return g; } for (const k of Object.keys(g.attributes)) { const { array: a, itemSize: n } = g.attributes[k]; for (let i = 0; i < a.length; i += 3 * n) for (let j = 0; j < n; j++) { const t = a[i + j]; a[i + j] = a[i + 2 * n + j]; a[i + 2 * n + j] = t; } } return g;
}
function roundBox(w, h, d, seg, r) {                             // box with round edges, points shared between faces
  const n = seg * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), p = g.attributes.position, m = g.attributes.normal, q = 0.5 / n, bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); v.set(x - Math.sign(x) * q, y - Math.sign(y) * q, z - Math.sign(z) * q).normalize(); p.setXYZ(i, bx * Math.sign(x) + v.x * r, by * Math.sign(y) + v.y * r, bz * Math.sign(z) + v.z * r); m.setXYZ(i, v.x, v.y, v.z); } return g;
}
export function rbox(c, s, r = 3, dx = [1, 0, 0], dy = [0, 1, 0], seg = 2) {   // rounded box, CAD centre and size
  const rr = Math.min(r, Math.min(...s) / 2 - 0.05);
  const g = roundBox(mm(s[0]), mm(s[1]), mm(s[2]), Math.max(1, Math.min(seg, r <= 2 ? 1 : 2, Q < 1 ? 1 : 9) + (seg > 3 && Q === 1 ? 1 : 0)), mm(rr));
  return g.applyMatrix4(axisFrame(c, dx, dy));
}
export function lathe(pts, a, dir, seg = 48, raw = false) {       // profile [[radius, along]] in mm, turned round the axis through a along dir (scene)
  if (!raw) { let k = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; k += p[0] * q[1] - q[0] * p[1]; } if (k < 0) pts = pts.slice().reverse(); }
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(mm(p[0]), mm(p[1]))), sg(seg, 12));
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize());
  return g.applyMatrix4(new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1)));
}
export function hullShape(c, holes = [], N = 40) {               // outline round circles [[x, y, r], ...] (convex hull), mm
  const pts = [];
  for (const [x, y, r] of c) for (let i = 0; i < N; i++) { const t = i / N * Math.PI * 2; pts.push([x + r * Math.cos(t), y + r * Math.sin(t)]); }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  const h = lo.slice(0, -1).concat(up.slice(0, -1)); const s = new THREE.Shape(h.map(p => new THREE.Vector2(mm(p[0]), mm(p[1]))));
  for (const [x, y, r] of holes) { const k = new THREE.Path(); k.absarc(mm(x), mm(y), mm(r), 0, Math.PI * 2, true); s.holes.push(k); }
  return s;
}
export function plate(shape, t, m, bevel = 1, curve = 24) {      // shape pushed out by t mm, centred, placed by m
  const g = new THREE.ExtrudeGeometry(shape, { depth: mm(t - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: mm(bevel), bevelSize: mm(bevel), bevelOffset: mm(-bevel), bevelSegments: Q < 1 || bevel < 0.7 ? 1 : 2, curveSegments: sg(curve, 6) });
  g.translate(0, 0, -mm(t - 2 * bevel) / 2); return m ? moved(g, m) : g;
}
export function cable(pts, r, seg = 48) {                        // CAD points
  const c = new THREE.CatmullRomCurve3(pts.map(T), false, 'centripetal'); return new THREE.TubeGeometry(c, sg(seg, 16), mm(r), 10, false);
}
export function clean(g) {                                        // same attributes everywhere so parts can be joined; shared points keep it light for the graphics chip
  const h = g; for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'uv'].includes(k)) h.deleteAttribute(k); const n = h.attributes.position.count;
  if (!h.index) { const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; h.setIndex(new THREE.BufferAttribute(a, 1)); }
  if (!h.attributes.uv) h.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!h.attributes.normal) h.computeVertexNormals();
  h.morphAttributes = {}; h.groups = []; return h;
}
export const join = list => mergeGeometries(list.map(clean), false);
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// The final picture goes through a tone curve. This gives the colour to use so that the screen shows exactly the wanted one.
const curve = c => { const x = Math.min(...c), o = x < 0.08 ? x - 6.25 * x * x : 0.04, d = c.map(v => v - o), p = Math.max(...d); if (p < 0.76) return d; const n = 1 - 0.0576 / (p - 0.52), g = 1 - 1 / (0.15 * (p - n) + 1); return d.map(v => (v * n / p) * (1 - g) + n * g); };
export function shown(hex, into = new THREE.Color()) { const t = new THREE.Color(hex).toArray(); let c = t.map(v => v + 0.03); for (let i = 0; i < 400; i++) { const m = curve(c); c = c.map((v, k) => Math.max(1e-4, v + (t[k] - m[k]) * 0.35)); } return into.setRGB(...c); }
