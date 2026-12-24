// Makes game/car3d.js: a light copy of the car of the 3D page (with its body) for the driving game. node game/car_export.mjs
// Needs game/car_body.bin first: LOW=1 python3 tools/body_make.py tools/body_cross.pkl
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url'; import zlib from 'zlib'; import { MeshoptSimplifier as MS } from 'meshoptimizer'; await MS.ready; MS.useExperimentalFeatures = true;      // npm i --no-save meshoptimizer@0.22.0
const here = path.dirname(fileURLToPath(import.meta.url)), tmp = path.join(here, '.car_export.tmp.mjs');
fs.writeFileSync(path.join(here, '.entry.tmp.js'), `import DATA from '../src/data/car.json'; import { buildCar } from '../src/car.js'; export { DATA, buildCar };`);
await build({ entryPoints: [path.join(here, '.entry.tmp.js')], bundle: true, format: 'esm', platform: 'node', target: ['es2022'], outfile: tmp, loader: { '.json': 'json', '.bin': 'binary' }, plugins: [{ name: 'light', setup(b) { b.onResolve({ filter: /body\.bin$/ }, () => ({ path: path.join(here, 'car_body.bin') })); } }], logLevel: 'error' });
const { DATA, buildCar } = await import(pathToFileURL(tmp)); fs.rmSync(tmp); fs.rmSync(path.join(here, '.entry.tmp.js'));
const car = buildCar(DATA, { tyretext: { dummy: true } }, 0.42), P = DATA.hard;
// which parts the game shows. The body hides the rest.
const BODY = new Set(['nose', 'front_cover', 'battery_cover', 'rear_cover', 'side_panel', 'core']), FIX = new Set(['hoop', 'hoop_brace', 'hoop_diag', 'camera', 'status', 'tsal', 'rear_plate', 'jack', 'low_arm', 'up_arm', 'toe_link', 'pushrod', 'rocker', 'drive_shaft']), HUB = new Set(['upright', 'caliper', 'disc']), WHEEL = new Set(['rim', 'tyre']);
const G = {}, put = (group, mat, g, m, at) => {                 // triangles in the game's car frame: x forward from the back axle, y up, z right
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, e = m.elements, q = (G[group] ||= {})[mat] ||= { P: [], N: [], U: [], I: [] }, base = q.P.length / 3;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), c = n.getZ(i); q.P.push(e[0] * x + e[4] * y + e[8] * z + e[12] + 0.765 - at[0], e[1] * x + e[5] * y + e[9] * z + e[13] - at[1], e[2] * x + e[6] * y + e[10] * z + e[14] - at[2]); q.N.push(e[0] * a + e[4] * b + e[8] * c, e[1] * a + e[5] * b + e[9] * c, e[2] * a + e[6] * b + e[10] * c); q.U.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0); }
  for (const i of g.index.array) q.I.push(base + i);
};
const names = new Map(Object.entries(car.mats).map(([k, m]) => [m, k])), count = {}; car.pose(); car.place(0);
for (const u of car.units) {
  const front = /front/.test(u.side), s = /left/.test(u.side) ? -1 : 1, wc = [front ? 1.53 : 0, 0.225, 0.61 * s]; let group = null, at = [0, 0, 0];
  if (BODY.has(u.part)) group = 'body'; else if (FIX.has(u.part)) group = 'fix'; else if (HUB.has(u.part)) { group = (front ? 'hubF' : 'hubR') + (s < 0 ? 'L' : 'R'); at = wc; } else if (WHEEL.has(u.part) && !front) { group = 'wheel' + (s < 0 ? 'L' : 'R'); at = wc; }
  if (!group) continue; for (const m of u.meshes) { if (m.isInstancedMesh) continue; const mat = m.userData.decal ? (m.material.dummy ? 'tyretext' : null) : names.get(m.userData.mat); if (!mat) continue; if ((mat === 'zinc' && u.body) || (u.part === 'disc' && mat === 'black') || (u.part === 'upright' && mat !== 'alu') || (mat === 'zinc' && /arm|link|pushrod/.test(u.part))) continue; put(group, mat, m.geometry, u.group.matrix, at); count[u.part] = (count[u.part] || 0) + m.geometry.index.count / 3; }
}
// squeeze: 0.1 mm steps, small numbers take one byte
const bytes = [], num = v => { while (v > 127) { bytes.push(v & 127 | 128); v = Math.floor(v / 128); } bytes.push(v); }, zig = v => num(v >= 0 ? 2 * v : -2 * v - 1); const head = []; let tris = 0, pts = 0;
function write(g, mat, V, T, was) {
  const W = V[0].length; for (let k = 0; k < W; k++) { let w = 0; for (const v of V) { zig(v[k] - w); w = v[k]; } } let w = 0; for (const t of T) for (const i of t) { zig(i - w); w = i; } head.push([g, mat, V.length, T.length, W]); console.log(g, mat, was, '->', T.length); tris += T.length; pts += V.length;
}
for (const [g, list] of Object.entries(G)) for (const [mat, q] of Object.entries(list)) {
  const text = mat === 'tyretext', key = new Map(), V = [], I = q.I.map(i => { const v = [0, 1, 2].map(k => Math.round(q.P[i * 3 + k] * 1e4)).concat([0, 1, 2].map(k => Math.round(q.N[i * 3 + k] * 63)), text ? [0, 1].map(k => Math.round(q.U[i * 2 + k] * 4000)) : []), s = v.join(); let j = key.get(s); if (j === undefined) { j = V.length; key.set(s, j); V.push(v); } return j; });
  const flat = /^hub/.test(g) || (g === 'fix' && /^(red|zinc|boot|black|alu|steel)$/.test(mat));                       // small hard parts: join the points, simplify, flat faces
  if (flat) {
    const m2 = new Map(), at2 = [], id = V.map(v => { const s = v.slice(0, 3).join(); let j = m2.get(s); if (j === undefined) { j = at2.length; m2.set(s, j); at2.push(v.slice(0, 3)); } return j; }), J = I.map(i => id[i]); let k = []; for (let i = 0; i < J.length; i += 3) if (J[i] !== J[i + 1] && J[i + 1] !== J[i + 2] && J[i] !== J[i + 2]) k.push(J[i], J[i + 1], J[i + 2]);
    const n0 = k.length / 3, e = g === 'fix' ? { red: 0.0012, zinc: 0.0016, boot: 0.003, black: 0.001, alu: 0.001, steel: 0.0015 }[mat] : 0.004, o = MS.simplify(new Uint32Array(k), new Float32Array(at2.flatMap(v => v.map(c => c / 1e4))), 3, 0, e, ['ErrorAbsolute', 'Prune'])[0]; V.length = 0; const T = [];
    for (let i = 0; i < o.length; i += 3) { const [a, b, c] = [0, 1, 2].map(q => at2[o[i + q]]), u = b.map((v, q) => v - a[q]), w = c.map((v, q) => v - a[q]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...n) || 1; T.push([V.length, V.length + 1, V.length + 2]); for (const p of [a, b, c]) V.push([...p, ...n.map(q => Math.round(q / L * 63))]); }
    if (!T.length) continue; write(g, mat, V, T, n0); continue;
  }
  let ix = new Uint32Array(I.filter((v, i) => { const a = i - i % 3; return I[a] !== I[a + 1] && I[a + 1] !== I[a + 2] && I[a] !== I[a + 2]; })); const was = ix.length / 3, err = { fix: 0.0009, body: 0.0004, whe: mat === 'rubber' ? 0.0011 : 0.0021, hub: 0.0035 }[g.slice(0, 3)] ?? 0.0004, nw = text ? 5 : 3, at = new Float32Array(V.length * nw);
  V.forEach((v, i) => { for (let k = 0; k < 3; k++) at[i * nw + k] = v[3 + k] / 63; if (text) { at[i * nw + 3] = v[6] / 4000; at[i * nw + 4] = v[7] / 4000; } }); const wt = g === 'body' ? 0.004 : 0.0025; ix = MS.simplifyWithAttributes(ix, new Float32Array(V.flatMap(v => [v[0] / 1e4, v[1] / 1e4, v[2] / 1e4])), 3, at, nw, text ? [wt, wt, wt, 0.05, 0.05] : [wt, wt, wt], null, 0, err, ['ErrorAbsolute', ...(g === 'body' ? ['LockBorder'] : [])])[0];
  const used = new Map(), V2 = [], T = []; for (let i = 0; i < ix.length; i += 3) T.push([0, 1, 2].map(k => { const j = ix[i + k]; if (!used.has(j)) { used.set(j, V2.length); V2.push(V[j]); } return used.get(j); })); V.length = 0; for (const v of V2) V.push(v); if (!T.length) continue; write(g, mat, V, T, was);
}
const mats = {}; for (const [g, m] of head) if (m !== 'tyretext') { const a = car.mats[m]; mats[m] = [a.color.getHex(), +a.roughness.toFixed(2), +a.metalness.toFixed(2), +(a.clearcoat || 0).toFixed(2)]; }
const F = P.front, points = { rack: [1.44, 0.197, 0.25], arm: [(1530 - F.T[0]) / 1000 - 1.53, F.T[2] / 1000 - 0.225, F.T[1] / 1000 - 0.61] };
fs.writeFileSync(path.join(here, 'car3d.js'), '// The car of the 3D page with its body, as triangles. Made by game/car_export.mjs\nwindow.CAR3D=' + JSON.stringify({ head, mats, points, data: Buffer.from(bytes).toString('base64') }) + ';\n');
const f = fs.readFileSync(path.join(here, 'car3d.js')); console.log('triangles', tris, 'points', pts, 'kB', f.length >> 10, 'zipped', zlib.gzipSync(f).length >> 10); 
