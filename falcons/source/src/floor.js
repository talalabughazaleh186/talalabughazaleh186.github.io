// The car stands on its own drawing: the frame, wheels and battery seen from above, with the real sizes.
import * as THREE from 'three';
import { T, mm, shown } from './util.js';
export function buildFloor(car, dark) {
  const g = new THREE.Group(), pos = [], pos2 = [], y = 0.0006; g.name = 'drawing';
  const line = (arr, a, b, w) => { const A = T([a[0], a[1], 0]), B = T([b[0], b[1], 0]), d = B.clone().sub(A), L = d.length(); if (L < 1e-5) return; d.multiplyScalar(mm(w / 2) / L); const nx = -d.z, nz = d.x; const q = (p, k) => [p.x + nx * k, y, p.z + nz * k]; const a1 = q(A, 1), a2 = q(A, -1), b1 = q(B, 1), b2 = q(B, -1); arr.push(...a1, ...b1, ...a2, ...a2, ...b1, ...b2); };
  const poly = (arr, p, w, close = true) => { for (let i = 0; i < p.length - (close ? 0 : 1); i++) line(arr, p[i], p[(i + 1) % p.length], w); };
  const rr = (cx, cy, lx, ly, r) => { const p = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let i = 0; i <= 8; i++) { const a = (a0 + i * 90 / 8) * Math.PI / 180; p.push([cx + sx * (lx / 2 - r) + r * Math.cos(a), cy + sy * (ly / 2 - r) + r * Math.sin(a)]); } return p; };
  for (const t of car.tubes) line(pos, t.a, t.b, 3);
  poly(pos, car.hoop.pts, 3, false);
  for (const x of [0, 1530]) for (const s of [-1, 1]) { poly(pos, rr(x, 610 * s, 450, 175, 34), 3.4); line(pos, [x - 40, 610 * s], [x + 40, 610 * s], 2.2); line(pos, [x, 610 * s - 40], [x, 610 * s + 40], 2.2); }
  poly(pos, rr(507.5, 0, 300, 520, 8), 3);
  // sizes
  const tick = (p, d) => { const s = 17; for (const k of [-1, 1]) line(pos2, p, [p[0] + d[0] * 40 + d[1] * s * k, p[1] + d[1] * 40 + d[0] * s * k], 3.4); };
  const dim = (a, b, ext) => { line(pos2, a, b, 3); const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; tick(a, d); tick(b, [-d[0], -d[1]]); for (const [p, e] of ext) line(pos2, p, e, 2.2); };
  dim([0, 930], [1530, 930], [[[0, 720], [0, 960]], [[1530, 720], [1530, 960]]]);
  dim([-560, -610], [-560, 610], [[[-250, -610], [-590, -610]], [[-250, 610], [-590, 610]]]);
  dim([-337, -930], [1706, -930], [[[-337, -720], [-337, -960]], [[1706, -720], [1706, -960]]]);
  const mk = (a, c, o) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, toneMapped: false })); m.userData.noAO = true; m.renderOrder = 1; g.add(m); return m; };
  const lines = mk(pos, 0x2484c6, 0.5), sizes = mk(pos2, 0x2484c6, 0.85), texts = [];
  const label = (s, p, rot, h = 74) => { const c = document.createElement('canvas'), x = c.getContext('2d'), f = '600 150px "Barlow Condensed", "Arial Narrow", sans-serif'; x.font = f; const w = Math.ceil(x.measureText(s).width) + 40; c.width = w; c.height = 190; x.font = f; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(s, 20, 100); const t = new THREE.CanvasTexture(c); t.anisotropy = 16; const H = mm(h * 190 / 150), m = new THREE.Mesh(new THREE.PlaneGeometry(H * w / 190, H), new THREE.MeshBasicMaterial({ map: t, color: 0x1d73ae, transparent: true, depthWrite: false, toneMapped: false })); const q = T([p[0], p[1], 0]); m.rotation.set(-Math.PI / 2, 0, rot); m.position.set(q.x, y * 1.5, q.z); m.userData.noAO = true; m.renderOrder = 1; g.add(m); texts.push(m); };
  const build = () => { for (const t of texts) { g.remove(t); t.geometry.dispose(); t.material.map.dispose(); t.material.dispose(); } texts.length = 0; label('1,530 mm from axle to axle', [765, 990], 0); label('1,220 mm between wheel centres', [-625, 0], -Math.PI / 2 + Math.PI); label('2,043 mm frame length', [684, -990], Math.PI); setDark(cur); };
  let cur = !!dark, fd = 1; const setDark = d => { cur = d; shown(d ? 0x4aa3e0 : 0x2484c6, lines.material.color); shown(d ? 0x4aa3e0 : 0x2484c6, sizes.material.color); for (const t of texts) shown(d ? 0x7cc0ee : 0x1d73ae, t.material.color); }; build(); setDark(cur);
  return { group: g, setDark, rebuild: build, fade: k => { g.visible = k > 0.01; lines.material.opacity = 0.5 * k; sizes.material.opacity = 0.85 * k; for (const t of texts) t.material.opacity = k; fd = k; } };
}
