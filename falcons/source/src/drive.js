// The car drives itself round a small cone track. The car stays in the middle of the scene and the track moves under it,
// so light and shadows stay with the car. Suspension numbers are the ones from the design (springs, weight, travel).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeTrack, HALF } from './track.js';
import { T, clamp, shown } from './util.js';

const WB = 1.53, ZW = 0.61, XF = 0.765, RW = 0.225, G = 9.81;
const M = 125, IP = 38, IR = 11, K = 9000, CD = 640, HCG = 0.2;       // weight on the springs, spring at the wheel, damping
const MASS = 170, POWER = 6000, BUMP = 0.025, BUMPL = 0.34;           // car weight, motor power, size of the road bump
const SPEEDS = [{ v: 3.6, a: 2.2 }, { v: 7.2, a: 4.4 }, { v: 11.5, a: 7 }];
const SEE = 11;                                                       // how far the camera uses cones, metres

const col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
function cone(h, b, r0, r1, body, stripe, bands) {
  const list = [col(new THREE.BoxGeometry(b, 0.02, b).translate(0, 0.01, 0), body)], y0 = 0.02, r = y => r0 + (r1 - r0) * (y - y0) / (h - y0), cut = [y0, ...bands.flat().map(f => y0 + f * (h - y0)), h];
  for (let i = 0; i < cut.length - 1; i++) list.push(col(new THREE.CylinderGeometry(r(cut[i + 1]), r(cut[i]), cut[i + 1] - cut[i], 24, 1, true).translate(0, (cut[i] + cut[i + 1]) / 2, 0), i % 2 ? stripe : body));
  list.push(col(new THREE.CircleGeometry(r1, 24).rotateX(-Math.PI / 2).translate(0, h, 0), body)); return mergeGeometries(list);
}
const KIND = {
  blue: { h: 0.325, b: 0.228, line: '#3aa0ea', geo: () => cone(0.325, 0.228, 0.088, 0.024, 0x0f6fc0, 0xffffff, [[0.42, 0.68]]) },
  yellow: { h: 0.325, b: 0.228, line: '#ffd400', geo: () => cone(0.325, 0.228, 0.088, 0.024, 0xffc400, 0x17191c, [[0.42, 0.68]]) },
  orange: { h: 0.505, b: 0.285, line: '#ff8a3c', geo: () => cone(0.505, 0.285, 0.11, 0.03, 0xff5a0a, 0xffffff, [[0.3, 0.44], [0.6, 0.74]]) }
};

export class Drive {
  constructor(stage, car) {
    this.stage = stage; this.car = car; this.T = makeTrack(); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.group.visible = false; this.speed = 1; this.lap = 0; this.last = 0; stage.scene.add(this.group); this.build(); this.reset();
    const p = T([741, 0, 958]); this.eye = new THREE.PerspectiveCamera(62, 16 / 9, 0.05, 40); this.eye.position.copy(p).add(new THREE.Vector3(0.02, 0, 0)); this.eye.lookAt(p.x + Math.cos(0.2618), p.y - Math.sin(0.2618), 0); this.eye.layers.set(1); car.root.add(this.eye);
    for (const u of car.units) if (u.part === 'tyre') for (const m of u.meshes) if (m.userData.decal) m.layers.enable(1);
  }
  build() {
    const g = this.group, t = this.T, n = t.n, both = m => { m.layers.enable(1); m.userData.noAO = true; g.add(m); return m; };
    // road with thin side lines
    const strip = (a, b, y) => { const p = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, q = (k, o) => [t.x[k] - Math.sin(t.h[k]) * o, y, t.z[k] + Math.cos(t.h[k]) * o]; const A = q(i, a), B = q(i, b), C = q(j, a), D = q(j, b); p.push(...A, ...B, ...C, ...C, ...B, ...D); } const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); s.computeVertexNormals(); return s; };
    const flat = (geo, k) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: k, polygonOffsetUnits: k, toneMapped: false, side: THREE.DoubleSide })); return both(m); };
    this.road = flat(strip(-HALF - 0.35, HALF + 0.35, -0.009), 4); this.edge = flat(mergeGeometries([strip(-HALF - 0.35, -HALF - 0.31, -0.004), strip(HALF + 0.31, HALF + 0.35, -0.004)]), 2);
    { const sq = []; for (let i = 0; i < 2; i++) for (let j = 0; j < 10; j++) if ((i + j) % 2) sq.push(new THREE.PlaneGeometry(0.16, 0.33).rotateX(-Math.PI / 2).translate(-0.08 + i * 0.16, -0.002, -1.485 + j * 0.33 + t.z[0])); this.start = flat(mergeGeometries(sq), 1); }
    // faint 2 m grid on the floor, so you can see the speed
    { const p = [], w = 0.006, y = -0.016, R = 60, st = 2; const q = (x0, z0, x1, z1) => p.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1); for (let k = -R; k <= R; k += st) { q(k - w, -R, k + w, R); q(-R, k - w, R, k + w); } const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.grid = flat(s, 6); this.grid.material.transparent = true; this.grid.material.depthWrite = false; }
    // cones
    this.cones = []; const m4 = new THREE.Matrix4(), shade = [];
    for (const [k, o] of Object.entries(KIND)) { const list = t.cones.filter(c => c.c === k), im = new THREE.InstancedMesh(o.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), list.length); list.forEach((c, i) => { const a = Math.sin(c.x * 7.3 + c.z * 3.1) * 0.6; im.setMatrixAt(i, m4.makeRotationY(a).setPosition(c.x, 0, c.z)); this.cones.push({ ...c, h: o.h, b: o.b, line: o.line }); shade.push([c.x, c.z, o.b]); }); im.frustumCulled = false; both(im); }
    { const im = this.shade = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;void main(){float d=length(p);gl_FragColor=vec4(.02,.03,.05,.38*pow(max(0.,1.-d),1.4));}' }), shade.length); shade.forEach(([x, z, b], i) => im.setMatrixAt(i, m4.makeScale(b * 1.15, 1, b * 1.15).setPosition(x, 0.001, z))); im.frustumCulled = false; im.renderOrder = 1; both(im); }
    // the bump, hidden until it is asked for
    { const s = [], w = HALF * 1.7, k = 10; for (let i = 0; i < k; i++) for (let j = 0; j < 9; j++) { const f = q => q / 9 - 0.5, y = u => Math.sqrt(Math.max(0, 1 - (2 * u) ** 2)) * BUMP; const b = new THREE.BufferGeometry(), x0 = f(j) * 0.22, x1 = f(j + 1) * 0.22, z0 = (i / k - 0.5) * w, z1 = ((i + 1) / k - 0.5) * w; b.setAttribute('position', new THREE.Float32BufferAttribute([x0, y(f(j)), z0, x0, y(f(j)), z1, x1, y(f(j + 1)), z0, x1, y(f(j + 1)), z0, x0, y(f(j)), z1, x1, y(f(j + 1)), z1], 3)); b.computeVertexNormals(); s.push(col(b, i % 2 ? 0x1c1c1c : 0xffc400)); } this.bumpMesh = new THREE.Mesh(mergeGeometries(s), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })); this.bumpMesh.visible = false; this.bumpMesh.receiveShadow = true; both(this.bumpMesh); }
    // planned way and the lines of sight, drawn in front of the car
    this.over = new THREE.Group(); this.over.visible = false; this.stage.scene.add(this.over);
    const N = this.pn = 30, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)); const a = new Float32Array((N + 1) * 2), ix = []; for (let i = 0; i <= N; i++) { a[i * 2] = a[i * 2 + 1] = Math.min(1, i / 3) * (1 - Math.pow(i / N, 2)); if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } pg.setAttribute('a', new THREE.BufferAttribute(a, 1)); pg.setIndex(ix);
    this.path = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(0x2484c6) } }, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;uniform vec3 c;void main(){gl_FragColor=vec4(c,.85*v);}' })); this.path.frustumCulled = false; this.path.renderOrder = 2; this.path.userData.noAO = true; this.path.layers.enable(1); this.over.add(this.path);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 6), 3)); lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(40 * 6), 3)); this.sight = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })); this.sight.frustumCulled = false; this.sight.renderOrder = 3; this.sight.userData.noAO = true; this.over.add(this.sight);
    this.setDark(this.stage.dark);
  }
  setDark(d) { const s = (m, l, k) => shown(d ? k : l, m.color); s(this.road.material, 0xd9dde1, 0x2a2f35); s(this.edge.material, 0x2484c6, 0x4aa3e0); s(this.start.material, 0x1c1c1c, 0xe9ecef); s(this.grid.material, 0x2484c6, 0x4aa3e0); this.grid.material.opacity = d ? 0.2 : 0.16; shown(d ? 0x4aa3e0 : 0x2484c6, this.path.material.uniforms.c.value); this.sight.material.opacity = d ? 0.6 : 0.75; this.dark = d; }
  reset() {
    const p = this.T.at(-3.2); Object.assign(this, { x: p.x, z: p.z, yaw: p.h, s: this.T.L - 3.2, v: 0, steer: 0, acc: 0, roll: 0, spin: 0, b: [0, 0, 0], bd: [0, 0, 0], g0: [0, 0, 0, 0], state: 'ready', wait: 1.1, bump: null, lapT: 0, lap: 0, last: 0, t: 0, far: 0 }); this.bumpMesh.visible = false; this.place();
  }
  enter() { this.reset(); this.group.visible = this.over.visible = true; const bg = this.stage.scene.background; this.stage.scene.fog = new THREE.Fog(bg, 13, 34); this.near(0.25); }
  near(v) { this.stage.cam.near = v; this.stage.cam.updateProjectionMatrix(); }
  leave() { this.group.visible = this.over.visible = false; this.stage.scene.fog = null; this.near(0.05); this.car.root.position.set(0, 0, 0); this.car.root.rotation.set(0, 0, 0); this.car.pose({ rack: 0, dz: [0, 0, 0, 0] }); this.car.place(); }
  stop() { if (this.state === 'drive' || this.state === 'ready') this.state = 'stop'; }
  go() { if (this.state === 'stop') { this.state = 'ready'; this.wait = 0.7; } }
  addBump() { const s = this.s + Math.max(3.2, 1.4 + this.v * 0.75), p = this.T.at(s); this.bump = { s: ((s % this.T.L) + this.T.L) % this.T.L }; this.bumpMesh.position.set(p.x, -0.002, p.z); this.bumpMesh.rotation.y = -p.h; this.bumpMesh.visible = true; if (this.state === 'stop') this.go(); }
  where(s, x, z) { const t = this.T, n = t.n; let b = -1, bd = 1e9; const i0 = Math.floor(s / t.L * n); for (let k = -6; k < 14; k++) { const i = ((i0 + k) % n + n) % n, d = (t.x[i] - x) ** 2 + (t.z[i] - z) ** 2; if (d < bd) { bd = d; b = i; } } const f = (x - t.x[b]) * Math.cos(t.h[b]) + (z - t.z[b]) * Math.sin(t.h[b]); return ((t.s[b] + f) % t.L + t.L) % t.L; }
  step(dt) {
    if (!(dt > 1e-4)) return true;
    const T = this.T, sp = SPEEDS[this.speed]; this.t += dt;
    if (this.state === 'ready') { this.wait -= dt; if (this.wait <= 0) this.state = 'drive'; }
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let q = 0; q < n; q++) {
      // how fast may we go: slow down early for the next bends
      let a = 0; if (this.state === 'drive') { let vt = sp.v; for (let d = 0; d < 9; d += 0.75) { const k = Math.abs(T.at(this.s + d).k), vc = Math.sqrt(sp.a / Math.max(k, 1e-3)); vt = Math.min(vt, Math.sqrt(vc * vc + 2 * 3.2 * d)); } a = clamp((vt - this.v) * 3, -3.5, Math.min(sp.a * 0.62, POWER / (MASS * Math.max(this.v, 1)))); } else if (this.state === 'stop') a = this.v > 0 ? -10 : 0;
      this.v = Math.max(0, this.v + a * h); if (this.v === 0 && a < 0) a = 0;
      // steer towards a point on the planned way
      const Ld = 1.7 + 0.32 * this.v, rx = this.x - XF * Math.cos(this.yaw), rz = this.z - XF * Math.sin(this.yaw), p = T.at(this.s - XF + Ld), dx = p.x - rx, dz = p.z - rz, ly = -Math.sin(this.yaw) * dx + Math.cos(this.yaw) * dz, want = clamp(Math.atan(2 * WB * ly / (dx * dx + dz * dz)), -0.43, 0.43);
      if (this.state !== 'stop' || this.v > 0) this.steer += clamp(want - this.steer, -2.1 * h, 2.1 * h); const w = this.v * Math.tan(this.steer) / WB; this.yaw += w * h; this.x = rx + this.v * Math.cos(this.yaw) * h + XF * Math.cos(this.yaw); this.z = rz + this.v * Math.sin(this.yaw) * h + XF * Math.sin(this.yaw);
      this.spin += this.v * h / RW; this.far += this.v * h; this.acc += (a - this.acc) * Math.min(1, h * 18); this.roll += (this.v * w - this.roll) * Math.min(1, h * 18);
      // springs and dampers
      const X = [XF, XF, -XF, -XF], Z = [-ZW, ZW, -ZW, ZW], [y, pi, ro] = this.b, [yd, pd, rd] = this.bd; let F = 0, mp = M * this.acc * HCG, mr = M * this.roll * HCG; this.dz = this.dz || [0, 0, 0, 0];
      for (let i = 0; i < 4; i++) { const g = this.ground(X[i]), gd = (g - this.g0[i]) / h, d = g - (y + pi * X[i] + ro * Z[i]), dd = clamp(gd, -3, 3) - (yd + pd * X[i] + rd * Z[i]); this.g0[i] = g; let f = K * d + CD * dd; if (Math.abs(d) > 0.027) f += (d - Math.sign(d) * 0.027) * 9e4; F += f; mp += f * X[i]; mr += f * Z[i]; this.dz[i] = clamp(d, -0.03, 0.03); }
      this.bd = [yd + F / M * h, pd + mp / IP * h, rd + mr / IR * h]; this.b = [y + this.bd[0] * h, pi + this.bd[1] * h, ro + this.bd[2] * h];
    }
    const s = this.where(this.s, this.x, this.z); if (s < this.s - T.L / 2) { if (this.lap > 0) this.last = this.lapT; this.lap++; this.lapT = 0; } this.s = s; this.lapT += dt; if (this.bump) { const d = this.s - this.bump.s; if (d > 7 && d < 20) { this.bump = null; this.bumpMesh.visible = false; } }
    this.place(); return true;
  }
  ground(x) { if (!this.bump) return 0; let d = this.s + x - this.bump.s; const L = this.T.L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; const u = d / (BUMPL / 2); return Math.abs(u) < 1 ? BUMP * 0.5 * (1 + Math.cos(Math.PI * u)) : 0; }
  place() {
    const c = this.car, d = this.steer / 0.4276; c.root.position.y = this.b[0]; c.root.rotation.set(-this.b[2], 0, this.b[1]); c.pose({ rack: clamp(-36 * d, -36, 36), dz: (this.dz || [0, 0, 0, 0]).map(v => v * 1000), spin: this.spin }); c.place(0);
    const m = this.group.matrix; m.makeRotationY(this.yaw).multiply(new THREE.Matrix4().makeTranslation(-this.x, 0, -this.z)); this.group.matrixWorldNeedsUpdate = true;
    // planned way
    const P = this.path.geometry.attributes.position, L = 3.5 + this.v * 0.75; const loc = (x, z) => { const dx = x - this.x, dz = z - this.z, co = Math.cos(this.yaw), si = Math.sin(this.yaw); return [co * dx + si * dz, -si * dx + co * dz]; };
    for (let i = 0; i <= this.pn; i++) { const p = this.T.at(this.s + 1.35 + L * i / this.pn), nx = -Math.sin(p.h) * 0.055, nz = Math.cos(p.h) * 0.055, a = loc(p.x + nx, p.z + nz), b = loc(p.x - nx, p.z - nz); P.setXYZ(i * 2, a[0], 0.004, a[1]); P.setXYZ(i * 2 + 1, b[0], 0.004, b[1]); } P.needsUpdate = true;
    // cones the camera can see now
    const e = new THREE.Vector3(0.026, 0.958, 0); this.seen = []; for (const k of this.cones) { const [x, z] = loc(k.x, k.z), r = Math.hypot(x, z); if (x > 1.1 && r < SEE && Math.abs(z / x) < 1.15) this.seen.push({ x, z, r: Math.hypot(x - e.x, z), k }); } this.seen.sort((a, b) => a.r - b.r);
    const q = this.sight.geometry.attributes.position, qc = this.sight.geometry.attributes.color, cl = new THREE.Color(), n = Math.min(40, this.seen.length), top = e.clone().applyEuler(c.root.rotation); top.y += this.b[0]; for (let i = 0; i < n; i++) { const o = this.seen[i]; q.setXYZ(i * 2, top.x, top.y, top.z); q.setXYZ(i * 2 + 1, o.x, o.k.h * 0.8, o.z); cl.set(o.k.c === 'blue' ? 0x2484c6 : o.k.c === 'yellow' ? (this.dark ? 0xffd400 : 0xd9a400) : 0xff6a00); for (const j of [0, 1]) qc.setXYZ(i * 2 + j, cl.r, cl.g, cl.b); } this.sight.geometry.setDrawRange(0, n * 2); q.needsUpdate = qc.needsUpdate = true;
  }
  // boxes round the cones in the small camera picture (0..1 of the picture size)
  boxes() {
    this.eye.updateWorldMatrix(true, false); const out = [], v = new THREE.Vector3(); for (const o of this.seen) { let x0 = 9, y0 = 9, x1 = -9, y1 = -9, ok = true; for (const dx of [-1, 1]) for (const dz of [-1, 1]) for (const y of [0, o.k.h]) { const b = o.k.b / 2 * (y ? 0.35 : 1); v.set(o.x + dx * b, y, o.z + dz * b).project(this.eye); if (v.z > 1) ok = false; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } if (!ok || x1 < -0.98 || x0 > 0.98 || y1 < -0.98) continue; out.push({ x: (x0 + 1) / 2, y: (1 - y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2, r: o.r, c: o.k.line }); } return out;
  }
}
