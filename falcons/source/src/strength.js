// The frame coloured by the stress from the ANSYS run, with the bending shown much bigger than it really is.
import * as THREE from 'three';
import META from './data/strength.json';
import BIN from './data/strength.bin';
import { T, D, mm, ease } from './util.js';

export const LIMIT = 120;
// n name, t what happens, a ANSYS (the main check, shown in the list and as colours), f Fusion (second check), highest of each, all in MPa; load arrows: [from point, direction]
export const TESTS = [
  { id: 'bump', n: 'Hit a bump', t: 'All four wheels hit a big bump at the same time, 3 times the weight of the car.', f: 66, a: 61 },
  { id: 'stop', n: 'Emergency stop', t: 'The car brakes as hard as it can and all the push goes through the front.', f: 93, a: 97 },
  { id: 'brake_turn', n: 'Brake and turn', t: 'The car brakes hard while it turns.', f: 54, a: 55 },
  { id: 'corner', n: 'Fast corner', t: 'The car goes round a corner as fast as the tyres can hold.', f: 13, a: 13 },
  { id: 'side', n: 'Battery, side push', t: 'A side crash: the battery pushes sideways with 40 times its weight.', f: 106, a: 102 },
  { id: 'front', n: 'Battery, front push', t: 'A front crash: the battery pushes forward with 40 times its weight.', f: 113, a: 88 },
  { id: 'motor', n: 'Motor, side push', t: 'A side crash: the motor pushes sideways with 40 times its weight.', f: 109, a: 111 },
  { id: 'motor_front', n: 'Motor, front push', t: 'A front crash: the motor pushes forward with 40 times its weight.', f: 103, a: 104 },
  { id: 'twist', n: 'Twist', t: 'One front wheel goes up and the other goes down, so the frame is twisted.', f: 59, a: 34 }
];
const STOPS = [[0, '#2f66ad'], [0.1, '#3aa3d8'], [0.25, '#8fd0b0'], [0.45, '#f6d743'], [0.75, '#f58a1f'], [1, '#e4000f']];
const RAMP = STOPS.map(([t, c]) => [t, new THREE.Color(c)]);
export function ramp(v, out) { const t = Math.min(1, Math.max(0, v / LIMIT)); for (let i = 1; i < RAMP.length; i++) if (t <= RAMP[i][0]) { const [a, ca] = RAMP[i - 1], [b, cb] = RAMP[i]; return out.copy(ca).lerp(cb, (t - a) / (b - a)); } return out.copy(RAMP.at(-1)[1]); }
export const rampCss = () => 'linear-gradient(90deg,' + STOPS.map(([t, c]) => `${c} ${t * 100}%`).join(',') + ')';

export class Strength {
  constructor(stage) {
    this.stage = stage; this.group = new THREE.Group(); this.group.visible = false; stage.scene.add(this.group);
    const buf = BIN.buffer.slice(BIN.byteOffset, BIN.byteOffset + BIN.byteLength), N = META.total; let o = 0; const pos = new Int16Array(buf, 0, N * 3); o = N * 6; this.cases = {};
    for (const c of META.cases) { const u = new Int16Array(buf, o, N * 3); o += N * 6; const s = new Uint8Array(buf, o, N); o += N + (N & 1); this.cases[c.id] = { ...c, u, s }; }
    this.P = []; for (let i = 0; i < N; i++) this.P.push(T([pos[i * 3] / 10, pos[i * 3 + 1] / 10, pos[i * 3 + 2] / 10]));
    // tubes: a ring of points at every station
    const SEG = 14, ring = [], idx = [], nor = [], own = []; let base = 0;
    for (const t of META.tubes) {
      const p = this.P.slice(t.s, t.s + t.c), r = mm(t.od / 2 + 0.3); let nv = null;
      p.forEach((q, i) => { const d = (p[i + 1] || q).clone().sub(p[i - 1] || q).normalize(); if (!nv) nv = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0); nv = nv.clone().addScaledVector(d, -nv.dot(d)).normalize(); const bn = d.clone().cross(nv); for (let k = 0; k <= SEG; k++) { const a = k / SEG * Math.PI * 2, n = nv.clone().multiplyScalar(Math.cos(a)).addScaledVector(bn, Math.sin(a)); ring.push(n.x * r, n.y * r, n.z * r); nor.push(n.x, n.y, n.z); own.push(t.s + i); } });
      for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < SEG; k++) { const a = base + i * (SEG + 1) + k, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } base += p.length * (SEG + 1);
    }
    this.off = new Float32Array(ring); this.own = own; const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ring.length), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ring.length), 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.group.add(this.mesh);
    this.arrows = new THREE.Group(); this.group.add(this.arrows); this.arrowMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.6 }); this.pin = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0035, 10, 40), new THREE.MeshBasicMaterial({ color: 0xe4000f, toneMapped: false, depthTest: false })); this.pin.renderOrder = 5; this.pin.userData.noAO = true; this.group.add(this.pin);
    this.k = 0; this.id = 'side'; this.t = 0; this.run = false;
  }
  factor(id) { const m = this.cases[id].move; for (const f of [50, 80, 100, 150, 200, 300, 400, 600]) if (m * f >= 26) return f; return 600; }
  arrow(p, d, L = 0.26) { const g = new THREE.Group(), dir = D(d).normalize(), tip = T(p), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), s = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, L - 0.07, 16).translate(0, -(L - 0.07) / 2 - 0.07, 0), this.arrowMat), h = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.07, 24).translate(0, -0.035, 0), this.arrowMat); g.add(s, h); g.position.copy(tip); g.quaternion.copy(q); g.traverse(m => { m.castShadow = true; }); return g; }
  loads(id) {
    const W = [[0, -610, 0], [0, 610, 0], [1530, -610, 0], [1530, 610, 0]], F = W.slice(0, 2), up = [0, 0, 1], bk = [1, 0, 0], lt = [0, -1, 0];
    switch (id) {
      case 'bump': return W.map(p => [[p[0], p[1], 20], up]);
      case 'stop': return F.map(p => [[p[0] - 235, p[1], 30], bk]).concat(W.slice(2).map(p => [[p[0] - 235, p[1], 30], bk, 0.16]));
      case 'brake_turn': return F.map(p => [[p[0] - 235, p[1], 30], bk, 0.2]).concat(F.map(p => [[p[0], p[1] + 100, 30], lt, 0.2]));
      case 'corner': return W.map(p => [[p[0], p[1] + 100, 30], lt, 0.22]);
      case 'side': return [420, 600].map(x => [[x, -268, 200], [0, 1, 0]]);
      case 'front': return [-110, 110].map(y => [[665, y, 200], [-1, 0, 0]]);
      case 'motor': return [[[1212, -70, 180], [0, 1, 0]]];
      case 'motor_front': return [-125, -15].map(y => [[1120, y, 180], [-1, 0, 0]]);
      default: return [[[-20, -610, 40], up, 0.3], [[-20, 610, 480], [0, 0, -1], 0.3]];
    }
  }
  show(id) {
    this.id = id; const c = this.c = this.cases[id]; this.f = this.factor(id); const col = this.geo.attributes.color, k = new THREE.Color(); for (let i = 0; i < this.own.length; i++) { ramp(c.s[this.own[i]] / 2, k); col.setXYZ(i, k.r, k.g, k.b); } col.needsUpdate = true;
    this.arrows.clear(); for (const [p, d, L] of this.loads(id)) this.arrows.add(this.arrow(p, d, L)); let best = 0; for (let i = 0; i < META.total; i++) if (c.s[i] > c.s[best]) best = i; this.hot = best; this.t = 0; this.run = true; this.bend(0);
  }
  bend(k) {                                                    // 0 = straight, 1 = full (enlarged) movement
    this.k = k; const p = this.geo.attributes.position.array, u = this.c.u, s = this.c.k * this.f * k, P = this.P, o = this.off; for (let i = 0; i < this.own.length; i++) { const j = this.own[i], q = P[j]; p[i * 3] = q.x + o[i * 3] - u[j * 3] * s / 1000; p[i * 3 + 1] = q.y + o[i * 3 + 1] + u[j * 3 + 2] * s / 1000; p[i * 3 + 2] = q.z + o[i * 3 + 2] + u[j * 3 + 1] * s / 1000; } this.geo.attributes.position.needsUpdate = true;
    const h = this.hot, q = P[h]; this.pin.position.set(q.x - u[h * 3] * s / 1000, q.y + u[h * 3 + 2] * s / 1000, q.z + u[h * 3 + 1] * s / 1000); this.arrows.children.forEach(a => { a.children[0].parent.scale.setScalar(0.6 + 0.4 * k); });
  }
  step(dt) { this.pin.quaternion.copy(this.stage.cam.quaternion); if (!this.run) return false; this.t += dt; const t = this.t; let k; if (t < 1) k = ease(t); else if (t < 1.5) k = 1; else if (t < 2.4) k = 1 - ease((t - 1.5) / 0.9); else if (t < 3.4) k = ease(t - 2.4); else { k = 1; this.run = false; } this.bend(k); return true; }
}
