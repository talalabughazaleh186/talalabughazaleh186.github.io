// Reads the body panels (made by tools/body_make.py) and turns them into meshes in scene units.
import * as THREE from 'three';
import DATA from './data/body.bin';
import { MID } from './util.js';
export function readBody() {
  const n = DATA[0] | DATA[1] << 8 | DATA[2] << 16, head = JSON.parse(new TextDecoder().decode(DATA.subarray(4, 4 + n))); let at = 4 + n;
  const num = () => { let v = 0, s = 0, b; do { b = DATA[at++]; v |= (b & 127) << s; s += 7; } while (b & 128); return v; }, run = k => { const a = new Int32Array(k); let v = 0; for (let i = 0; i < k; i++) { const z = num(); v += z & 1 ? -(z + 1) / 2 : z / 2; a[i] = v; } return a; };
  const parts = head.g.map(g => {
    const [x, y, z, u, w] = [0, 0, 0, 0, 0].map(() => run(g.v)), P = new Float32Array(g.v * 3), N = new Float32Array(g.v * 3), I = new Uint32Array(g.t * 3), k = 0.05 / 1000;
    for (let i = 0; i < g.v; i++) {                              // CAD (x back, y right, z up) to the scene
      P[i * 3] = (MID - 500) / 1000 - x[i] * k; P[i * 3 + 1] = 0.24 + z[i] * k; P[i * 3 + 2] = y[i] * k;
      let a = u[i] / 4095, b = w[i] / 4095; const c = 1 - Math.abs(a) - Math.abs(b); if (c < 0) { const q = a; a = (1 - Math.abs(b)) * (q < 0 ? -1 : 1); b = (1 - Math.abs(q)) * (b < 0 ? -1 : 1); } const L = Math.hypot(a, b, c) || 1; N[i * 3] = -a / L; N[i * 3 + 1] = c / L; N[i * 3 + 2] = b / L;
    }
    let v = 0; for (let i = 0; i < g.t; i++) I[i * 3] = v += num(); for (const j of [1, 2]) for (let i = 0; i < g.t; i++) I[i * 3 + j] = I[i * 3] + num();
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setIndex(new THREE.BufferAttribute(I, 1)); return { n: g.n, p: g.p, m: g.m, geo };
  });
  return { parts, screws: head.s, tail: head.tail };
}
