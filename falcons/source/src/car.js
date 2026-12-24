// Builds the car from the CAD numbers. Every thing you can press is a "unit": it belongs to one part of the part guide.
import * as THREE from 'three';
import { V, T, D, C, CI, mm, rod, hex, ball, rbox, lathe, hullShape, plate, cable, join, axisFrame, frameAt, moved, MID, setDetail } from './util.js';
import { Corner, M4, vec } from './kin.js';
import { makeMats } from './mats.js';
import { readBody } from './body.js';

const { sub, add, mul, len, unit } = vec;
const HOLD = new THREE.Matrix4();

export function buildCar(data, tex, low = false) {
  setDetail(low === true ? 0.6 : low || 1);                    // a number: how many facets, 1 = all
  const M = makeMats(), units = [], root = new THREE.Group(); root.name = 'car';
  const mk = (part, o = {}) => { const u = { part, side: o.side || '', off: o.off || [0, 0, 0], K: new THREE.Matrix4(), geo: {}, meshes: [], group: new THREE.Group(), move: false }; units.push(u); return u; };
  const put = (u, mat, ...g) => { (u.geo[mat] ||= []).push(...g.flat()); return u; };
  const at = (p, s) => [p[0], p[1] * s, p[2]];

  // ------------------------------------------------ frame
  const F = {}; const fr = (id, off) => F[id] ||= mk(id, { off });
  const paint = { hoop: 'navy', hoop_brace: 'navy', hoop_diag: 'navy', removable: 'blue' };
  const FOFF = { front_ring: [-320, 0, 60], rear_ring: [320, 0, 60], removable: [0, 0, 420], hoop: [0, 0, 330], hoop_brace: [0, 0, 330], hoop_diag: [0, 0, 330], top_diag: [0, 0, 190] };
  for (const t of data.tubes) { const u = fr(t.p, FOFF[t.p] || [0, 0, 0]); put(u, paint[t.p] || 'red', rod(T(t.a), T(t.b), t.od / 2, t.od > 22 ? 22 : 18)); }
  for (const n of data.nodes) put(fr(n.p[0] < -300 ? 'front_ring' : n.p[0] > 1670 ? 'rear_ring' : 'rails', [0, 0, 0]), 'red', ball(T(n.p), n.od / 2, 20));
  {
    const c = new THREE.CatmullRomCurve3(data.hoop.pts.map(T), false, 'centripetal'); put(fr('hoop', FOFF.hoop), 'navy', new THREE.TubeGeometry(c, 150, mm(data.hoop.od / 2), 22, false));
    for (const p of [data.hoop.pts[0], data.hoop.pts.at(-1)]) put(F.hoop, 'navy', ball(T(p), data.hoop.od / 2 + 0.2, 20));
  }
  // clevis ends of the two bolted tubes
  for (const t of data.tubes.filter(t => t.p === 'removable')) for (const [p, q] of [[t.a, t.b], [t.b, t.a]]) {
    const d = unit(sub(q, p)), c = add(p, mul(d, 34)); put(F.removable, 'zinc', rod(T(add(c, [0, 0, -17])), T(add(c, [0, 0, 17])), 4.2, 12), hex(T(add(c, [0, 0, 13])), T(add(c, [0, 0, 18])), 7), hex(T(add(c, [0, 0, -18])), T(add(c, [0, 0, -13])), 7)); put(F.removable, 'blue', rod(T(add(p, mul(d, 18))), T(add(p, mul(d, 52))), 13, 20));
  }

  // ------------------------------------------------ plates and bolts that hold things to the frame
  const mount = n => /battery/.test(n) ? 'battery_mount' : /motor/.test(n) ? 'motor_mount' : /steering rack/.test(n) ? 'rack' : 'sus_mount';
  const MT = { battery_mount: mk('battery_mount'), motor_mount: mk('motor_mount'), sus_mount: mk('sus_mount') };
  for (const b of data.tabs) { const k = mount(b.n); if (k !== 'rack') put(MT[k], 'graphite', rbox(b.c, b.s, 1.6, b.dx, b.dy, 2)); }
  const bolt = (u, a, b, r = 4) => { const d = unit(sub(b, a)); put(u, 'zinc', rod(T(a), T(b), r, 12), hex(T(sub(a, mul(d, 1))), T(add(a, mul(d, 4.5))), r * 1.72), hex(T(sub(b, mul(d, 5))), T(add(b, mul(d, 1))), r * 1.72)); };
  for (const b of data.bolts) { const k = mount(b.n), d = unit(sub(b.b, b.a)); if (/battery|motor/.test(b.n)) bolt(MT[k], sub(b.a, mul(d, 6)), add(b.b, mul(d, 6)), b.r); else bolt(MT.sus_mount, sub(b.a, mul(d, 5)), add(b.b, mul(d, 5)), b.r); }

  // ------------------------------------------------ four corners
  const corners = [];
  const tubeR = 19.05 / 2, linkR = 15.9 / 2;
  const rodEnd = (u, p, dir, ax = [0, 0, 1]) => {          // spherical joint with its threaded end
    const c = T(p), A = D(ax).normalize().multiplyScalar(0.0052); put(u, 'zinc', rod(c.clone().sub(A), c.clone().add(A), 12.2, 26), ball(c, 8.4, 18));
    put(u, 'zinc', rod(T(add(p, mul(dir, 9))), T(add(p, mul(dir, 34))), 5, 14), hex(T(add(p, mul(dir, 24))), T(add(p, mul(dir, 30))), 8.4));
  };
  for (const end of ['front', 'rear']) for (const s of [-1, 1]) {
    const P = data.hard[end], Q = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, at(v, s)])), side = end + ' ' + (s < 0 ? 'left' : 'right');
    const c = { end, s, side, kin: new Corner(P), dz: 0, spin: 0, u: {} }; corners.push(c);
    const U = (k, part, off) => c.u[k] = mk(part, { side, off: [off[0], off[1] * s, off[2]] });
    const fx = end === 'front' ? -1 : 1;
    // arms
    const arm = (k, part, A, B, O, X, off) => {
      const u = U(k, part, off); for (const p of [Q[A], Q[B]]) { const d = unit(sub(Q[O], p)); rodEnd(u, p, d); put(u, 'graphite', rod(T(add(p, mul(d, 31))), T(Q[O]), tubeR, 20)); }
      put(u, 'graphite', rod(T(Q[O]), T(Q[X]), 13, 22), ball(T(Q[O]), 13, 20)); put(u, 'zinc', ball(T(Q[X]), 11.5, 20));
      const d1 = unit(sub(Q[A], Q[O])), d2 = unit(sub(Q[B], Q[O])), tri = [Q[O], add(Q[O], mul(d1, 74)), add(Q[O], mul(d2, 74))].map(T), n = tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).normalize().multiplyScalar(0.0016);
      const g = new THREE.BufferGeometry(), q = []; const f = (a, b, e) => q.push(...a.toArray(), ...b.toArray(), ...e.toArray()); const tp = tri.map(v => v.clone().add(n)), bt = tri.map(v => v.clone().sub(n));
      f(tp[0], tp[1], tp[2]); f(bt[0], bt[2], bt[1]); for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; f(tp[i], bt[i], bt[j]); f(tp[i], bt[j], tp[j]); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); put(u, 'graphite', g); return u;
    };
    arm('low', 'low_arm', 'LF', 'LR', 'LA', 'L', [0, 260, -20]); arm('up', 'up_arm', 'UF', 'UR', 'UA', 'U', [0, 260, 80]);
    { // pushrod fork on the lower arm
      const u = c.u.low, p = Q.PL; put(u, 'graphite', rbox(add(p, [0, 0, -14]), [26, 20, 30], 3)); bolt(u, add(p, [-13, 0, 0]), add(p, [13, 0, 0]), 4);
    }
    const link = (k, part, a, b, mat, off, r = linkR) => { const u = U(k, part, off), d = unit(sub(b, a)), e = mul(d, -1); rodEnd(u, a, d, k === 'push' ? [1, 0, 0] : [0, 0, 1]); rodEnd(u, b, e, k === 'push' ? [1, 0, 0] : [0, 0, 1]); put(u, mat, rod(T(add(a, mul(d, 30))), T(add(b, mul(e, 30))), r, 18)); return u; };
    link('tie', end === 'front' ? 'tie_rod' : 'toe_link', Q.TI, Q.T, 'alu', [end === 'front' ? 60 : 110, 250, 20]);
    link('push', 'pushrod', Q.PL, Q.RP, 'alu', [0, 190, 170]);
    // rocker: two plates and a bearing in the middle
    {
      const u = U('rock', 'rocker', [0, 70, 330]), n = mul(c.kin.n, 1), nn = at(n, s), e1 = at(c.kin.e1, s); const f = axisFrame(Q.PIV, e1, (() => { const y = vec.cross(nn, e1); return y; })()); // x = to pushrod eye
      const inPlane = p => { const d = sub(p, Q.PIV), y = unit(vec.cross(nn, e1)); return [vec.dot(d, e1), vec.dot(d, y)]; }; const a = inPlane(Q.RP), b = inPlane(Q.RD);
      const sh = hullShape([[0, 0, 15], [a[0], a[1], 9.5], [b[0], b[1], 9.5]], [[(a[0] + b[0]) * 0.31, (a[1] + b[1]) * 0.31, 9]]);
      const zdir = new THREE.Vector3().setFromMatrixColumn(f, 2);
      for (const k of [-1, 1]) put(u, 'red', plate(sh, 5, new THREE.Matrix4().makeTranslation(zdir.x * 0.0095 * k, zdir.y * 0.0095 * k, zdir.z * 0.0095 * k).multiply(f), 0.9, 20));
      const w = D(nn).normalize(), eye = (p, r, h) => rod(T(p).addScaledVector(w, -h / 1000), T(p).addScaledVector(w, h / 1000), r, 22); put(u, 'alu', eye(Q.PIV, 11, 10)); put(u, 'zinc', eye(Q.PIV, 7, 18), eye(Q.RP, 4, 15), eye(Q.RD, 4, 15), hexAt(Q.RP, w, 15), hexAt(Q.RD, w, 15));
    }
    function hexAt(p, w, h) { return join([hex(T(p).addScaledVector(w, -h / 1000 - 0.004), T(p).addScaledVector(w, -h / 1000 + 0.001), 6.8), hex(T(p).addScaledVector(w, h / 1000 - 0.001), T(p).addScaledVector(w, h / 1000 + 0.004), 6.8)]); }
    // damper with its spring, drawn along RD (top) -> DB (bottom)
    {
      const a = Q.RD, b = Q.DB, d = unit(sub(b, a)), L = len(sub(b, a)), p = t => T(add(a, mul(d, t))), ax = at(c.kin.n, s); c.dampL = L;
      const body = U('dbody', 'damper', [0, -30, 420]), shaft = U('dshaft', 'damper', [0, -30, 420]), spr = U('spring', 'spring', [0, 90, 470]);
      const eye = (u, q) => { const w = D(ax).normalize(); put(u, 'alu', rod(T(q).addScaledVector(w, -0.0075), T(q).addScaledVector(w, 0.0075), 11, 22)); put(u, 'steel', rod(T(q).addScaledVector(w, -0.0085), T(q).addScaledVector(w, 0.0085), 6, 14)); };
      eye(body, a); put(body, 'black', lathe([[0, 8], [11, 9], [13, 14], [18, 20], [18, 44], [16.6, 47], [16.6, 118], [17.6, 119], [17.6, 126], [0, 126.5]], T(a), D(d), 34)); put(body, 'gold', lathe([[16.7, 47], [17.4, 47.5], [17.4, 52], [16.7, 52.5]], T(a), D(d), 34));
      for (let i = 0; i < 9; i++) put(body, 'black', lathe([[16.5, 56 + i * 5], [17.3, 57 + i * 5], [16.5, 58 + i * 5]], T(a), D(d), 30));
      put(body, 'alu', lathe([[17, 35], [26.5, 35.5], [26.5, 41], [17, 42]], T(a), D(d), 34));
      // small oil bottle beside the damper
      const w = D(ax).normalize(), o = T(add(a, mul(d, 30))).addScaledVector(w, 0.031 * (s < 0 ? -1 : 1)); put(body, 'black', lathe([[0, 0], [9.5, 1.5], [11, 5], [11, 62], [9.5, 66], [0, 67]], o, D(d), 24)); put(body, 'alu', rod(T(add(a, mul(d, 33))), o.clone().add(D(d).multiplyScalar(0.003)), 5.5, 12));
      eye(shaft, b); put(shaft, 'zinc', rod(T(add(b, mul(d, -8))), T(add(b, mul(d, -(L - 112)))), 6, 18)); put(shaft, 'alu', lathe([[0, 6], [9, 7], [12, 11], [26.5, 24], [26.5, 30], [8, 30.5]], T(b), D(mul(d, -1)), 34)); put(shaft, 'boot', lathe([[6.2, 34], [11, 35], [11.5, 44], [9, 50], [6.2, 51]], T(b), D(mul(d, -1)), 26));
      c.spr0 = 41; c.spr1 = L - 30; const n = 7.2, pts = []; const { m } = frameAt(p(c.spr0), p(c.spr1)); const LL = (c.spr1 - c.spr0) / 1000;
      for (let i = 0; i <= 190; i++) { const t = i / 190, e = t < 0.07 ? t * 0.35 : t > 0.93 ? 1 - (1 - t) * 0.35 : 0.0245 + (t - 0.07) * (0.951 / 0.86); const th = t * n * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(th) * mm(22.6), (e - 0.5) * LL, Math.sin(th) * mm(22.6))); }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), low ? 200 : 380, mm(2.9), low ? 6 : 9, false); c.sprM = m; put(spr, 'blue', g.applyMatrix4(m));
    }
    // upright (machined aluminium), hub, disc, caliper, wheel
    {
      const u = U('upr', 'upright', [0, 330, 0]), y = 556, m0 = new THREE.Matrix4().makeBasis(D([1, 0, 0]), D([0, 0, 1]), D([0, s, 0]).multiplyScalar(1)); const place = yy => m0.clone().setPosition(T([0, yy * s, 0]));
      // outline in x, z (mm); the third axis points outboard
      const Lp = [P.L[0], P.L[2]], Up = [P.U[0], P.U[2]], Tp = [P.T[0], P.T[2]], W = [P.WC[0], P.WC[2]]; const flip = s < 0 ? 1 : 1;
      const sh = hullShape([[W[0], W[1], 45], [Lp[0], Lp[1] + 6, 15]], [[W[0], W[1], 27]]), sh2 = hullShape([[W[0], W[1], 45], [Up[0], Up[1] - 6, 15]], [[W[0], W[1], 27]]), sh3 = hullShape([[W[0] + (Tp[0] - W[0]) * 0.25, W[1] + (Tp[1] - W[1]) * 0.25, 19], [Tp[0], Tp[1], 10]]);
      const fix = g => { return g; };
      put(u, 'alu', fix(plate(sh, 24, place(y), 1.6)), fix(plate(sh2, 24, place(y - 4), 1.6)), fix(plate(sh3, 13, place(end === 'front' ? 536 : 552), 1.4)));
      for (const [b, k] of [[Q.L, 1], [Q.U, -1]]) put(u, 'alu', rod(T(add(b, [0, 0, 9 * k])), T(add(b, [0, 0, 24 * k])), 14, 22)), put(u, 'zinc', rod(T(add(b, [0, 0, -14 * k])), T(add(b, [0, 0, 28 * k])), 5, 12), hex(T(add(b, [0, 0, 24 * k])), T(add(b, [0, 0, 30 * k])), 8.4));
      const cen = T([P.WC[0], 0, P.WC[2]]), out = D([0, s, 0]);
      put(u, 'steel', lathe([[0, 520], [21, 521], [26, 526], [26, 584], [0, 584]], cen, out, 40)); put(u, 'black', lathe([[26, 537], [33, 537.5], [33, 541], [26, 541.5]], cen, out, 40));
      const hub = U('hub', 'hub', [0, 400, 0]); put(hub, 'alu', lathe([[20, 575], [31, 576], [34, 580], [50, 584], [50, 591], [30, 592], [30, 628], [22, 629], [22, 640], [0, 640]], cen, out, 44)); put(hub, 'zinc', ...[0, 1, 2, 3, 4, 5].map(i => { const a = i / 6 * Math.PI * 2, q = [P.WC[0] + 43 * Math.cos(a), 0, P.WC[2] + 43 * Math.sin(a)]; return hex(T([q[0], 590 * s, q[2]]), T([q[0], 603 * s, q[2]]), 5); }));
      const disc = U('disc', 'disc', [0, 480, 0]); {
        const holes = []; for (let i = 0; i < 18; i++) for (const [r, o] of [[60, 0], [70, 0.33], [80, 0.66]]) { const a = (i + o) / 18 * Math.PI * 2; holes.push([r * Math.cos(a), r * Math.sin(a), 2.9]); }
        const d = hullShape([[0, 0, 90]], [...holes, [0, 0, 51]], 72); const mD = m0.clone().setPosition(T([P.WC[0], 596 * s, P.WC[2]])); put(disc, 'disc', plate(d, 4, mD, 0, 9));
        const spider = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; spider.push(plate(hullShape([[40 * Math.cos(a), 40 * Math.sin(a), 7], [54 * Math.cos(a), 54 * Math.sin(a), 4.5]]), 4.4, mD, 0.5, 8)); } put(disc, 'black', plate(hullShape([[0, 0, 47]], [[0, 0, 31]]), 4.4, mD, 0.5, 14), ...spider);
      }
      const cal = U('cal', 'caliper', [-150, 470, 40]); {
        const q = [P.WC[0] - 82, 0, P.WC[2]]; const b = (dx, yy, dz, a, h, e, r = 6) => rbox([q[0] + dx, yy * s, q[2] + dz], [a, h, e], r, [1, 0, 0], [0, 1, 0], 3);
        put(cal, 'caliper', b(0, 580, 0, 40, 20, 78, 7), b(0, 613, 0, 40, 18, 78, 7), b(-15, 596, 0, 13, 46, 60, 4)); put(cal, 'zinc', ...[-22, 22].map(z => rod(T([q[0] - 2, 568.5 * s, q[2] + z]), T([q[0] - 2, 571 * s, q[2] + z]), 9, 20)), hex(T([q[0], 565 * s, q[2] + 34]), T([q[0], 571 * s, q[2] + 34]), 5), hex(T([q[0], 565 * s, q[2] - 34]), T([q[0], 571 * s, q[2] - 34]), 5)); put(cal, 'graphite', rbox([q[0] + 24, 572 * s, q[2]], [40, 9, 26], 3));
      }
      const rim = U('rim', 'rim', [0, 620, 0]), ty = U('tyre', 'tyre', [0, 780, 0]); wheel(rim, ty, P, s, m0);
    }
    if (end === 'rear') { // drive shaft
      const u = U('shaft', 'drive_shaft', [0, 210, -40]); const a = [1530, 88 * s, 235], b = [1530, 515 * s, 225], d = unit(sub(b, a)), LL = len(sub(b, a)); c.sh = [a, b];
      put(u, 'steel', rod(T(add(a, mul(d, 40))), T(add(b, mul(d, -40))), 12.5, 22)); const cv = (p, dir) => { put(u, 'boot', lathe([[0, 0], [33, 0.5], [35, 4], [35, 20], [31, 23], [33, 27], [27, 30], [29, 35], [22, 38], [24, 44], [17, 47], [19, 53], [14, 57], [12.6, 60]], T(p), D(dir), 36)); put(u, 'zinc', lathe([[35.3, 14], [35.8, 14.5], [35.8, 18], [35.3, 18.5]], T(p), D(dir), 36)); }; cv(a, d); cv(b, mul(d, -1));
    }
  }

  function wheel(rim, ty, P, s, m0) {
    const cen = T([P.WC[0], P.WC[1] * s, P.WC[2]]), out = D([0, s, 0]), R = 225;
    // tyre outline from bead to bead
    const prof = [[126, -70], [132, -78], [146, -84.5], [165, -87.5], [184, -87.5], [201, -85], [213, -80], [220, -72.5], [223.4, -62], [224.6, -48], [225, -25], [225, 25], [224.6, 48], [223.4, 62], [220, 72.5], [213, 80], [201, 85], [184, 87.5], [165, 87.5], [146, 84.5], [132, 78], [126, 70]];
    const sm = new THREE.SplineCurve(prof.map(p => new THREE.Vector2(...p))).getPoints(low ? 34 : 48).map(p => [p.x, p.y]); put(ty, 'rubber', lathe(sm.reverse(), cen, out, 96)); put(ty, 'rubber', lathe([[126, 70], [121, 60], [121, -60], [126, -70]], cen, out, 60));
    // side lettering follows the bulge of the tyre
    const sw = new THREE.SplineCurve([[151, 85.8], [165, 88.1], [184, 88.1], [199, 85.9]].map(p => new THREE.Vector2(...p))).getPoints(14).map(p => [p.x, p.y]); const g = lathe(sw.reverse(), cen, out, 96, true); (ty.extra ||= []).push([g, 'tyretext']);
    // rim barrel
    put(rim, 'rim', lathe([[133, 76], [134, 78], [131, 79], [128, 76], [126, 68], [121, 62], [119, 40], [112, 30], [112, -30], [119, -44], [121, -62], [126, -68], [128, -76], [131, -79], [134, -78], [133, -76], [128, -66], [122, -60], [117, -42], [109, -28], [109, 28], [116, 42], [123, 60], [129, 70]], cen, out, 72)); put(rim, 'alu', lathe([[134.2, 77.9], [134.6, 79], [131, 80], [129.4, 78], [131, 79.2]], cen, out, 72));
    // ten spokes, slightly dished
    const spoke = (a) => {
      const b = new THREE.BoxGeometry(1, 1, 1, 4, 3, 10), p = b.attributes.position, m = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(0, 0, 1), a); const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const t = v.z + 0.5, w = 30 - 17 * Math.pow(t, 0.7) + 7 * Math.pow(Math.max(0, t - 0.72) / 0.28, 2), h = 17 - 5 * t, r = 27 + t * 92, o = 34 + 19 * t * t; const e = 1 - 0.16 * Math.pow(Math.abs(v.x * 2), 6); p.setXYZ(i, mm(r), mm(v.x * w), mm(o + v.y * h * e)); }
      b.computeVertexNormals(); return b.applyMatrix4(m);
    };
    const place = m0.clone().setPosition(T([P.WC[0], P.WC[1] * s, P.WC[2]])); const flipWind = s < 0 ? false : true; const sp = []; for (let i = 0; i < 10; i++) sp.push(moved(spoke(i / 10 * Math.PI * 2), place)); put(rim, 'rim', ...sp);
    put(rim, 'rim', lathe([[20, 20], [34, 21], [36, 26], [36, 40], [31, 45], [20, 46]], cen, out, 44)); put(rim, s < 0 ? 'red' : 'blue', lathe([[0, 44], [21, 44.5], [21, 58], [17, 63], [11, 63.5], [11, 56], [0, 56]], cen, out, 6)); put(rim, s < 0 ? 'red' : 'blue', lathe([[21.5, 44], [24.5, 45], [24.5, 48], [21.5, 49]], cen, out, 40));
    put(rim, 'zinc', rod(T([P.WC[0] + 86, (P.WC[1] + 60) * s, P.WC[2] + 86]), T([P.WC[0] + 80, (P.WC[1] + 84) * s, P.WC[2] + 80]), 2.6, 10));
  }

  // ------------------------------------------------ steering
  {
    const u = mk('rack', { off: [-60, 0, 210] }); const x = 90, z = 196.8;
    put(u, 'black', rod(T([x, -160, z]), T([x, 160, z]), 19, 30)); for (const y of [-160, 160]) put(u, 'alu', rod(T([x, y - 12, z]), T([x, y + 12, z]), 23, 30)); put(u, 'black', rbox([x + 4, -95, z + 14], [62, 58, 56], 8, [1, 0, 0], [0, 1, 0], 3)); put(u, 'alu', ...[-70, -120].map(y => rod(T([x + 4, y, z + 40]), T([x + 4, y, z + 47]), 4, 12)));
    for (const b of data.tabs.filter(b => /steering rack/.test(b.n))) put(u, 'graphite', rbox(b.c, b.s, 2, b.dx, b.dy)); for (const s of [-1, 1]) put(u, 'zinc', hex(T([x - 14, 150 * s, z - 4]), T([x - 14, 150 * s, z + 27]), 5), hex(T([x + 14, 150 * s, z - 4]), T([x + 14, 150 * s, z + 27]), 5));
    const bar = mk('rack', { off: [-60, 0, 210] }); bar.isRack = true; for (const s of [-1, 1]) { put(bar, 'zinc', rod(T([x, 160 * s, z]), T([x, 244 * s, z]), 9, 20)); const n = []; for (let i = 0; i < 6; i++) n.push([13, 2 + i * 7], [19, 5.5 + i * 7]); put(bar, 'boot', lathe([[9, 0], ...n, [13, 44], [9, 45]], T([x, 172 * s, z]), D([0, s, 0]), 30)); }
    const ac = mk('steer_motor', { off: [-60, -40, 330] }); put(ac, 'black', lathe([[0, 0], [30, 1], [36, 4], [36, 92], [33, 96], [0, 97]], T([204, -95, 262]), D([-1, 0, 0]), 40)); for (let i = 0; i < 6; i++) put(ac, 'black', lathe([[35.5, 12 + i * 12], [38, 13 + i * 12], [38, 17 + i * 12], [35.5, 18 + i * 12]], T([204, -95, 262]), D([-1, 0, 0]), 40)); put(ac, 'alu', rbox([101, -95, 252], [16, 78, 92], 7, [1, 0, 0], [0, 1, 0], 3)); put(ac, 'zinc', ...[[-28, 30], [28, 30], [-28, -30], [28, -30]].map(([a, b]) => hex(T([92, -95 + a, 252 + b]), T([98, -95 + a, 252 + b]), 4.6)));
  }

  // ------------------------------------------------ motor, chain, axle
  const mx = 1212.5, mz = 180, ax = 1530, az = 235, cy = 43;
  {
    // motor: its front (with the shaft) sits at y = 12 and looks to the right, the body is 160 mm long and 175 mm wide
    const u = mk('motor', { off: [40, -380, 240] }), a = T([mx, 12, mz]), d = D([0, -1, 0]), turn = (r, t) => [mx + r * Math.cos(t), mz + r * Math.sin(t)];
    put(u, 'alu', lathe([[0, -3.2], [57, -3.2], [57, 0], [85, 0], [87.5, 2.5], [87.5, 15], [85.5, 16], [0, 16]], a, d, 72)); put(u, 'black', lathe([[0, 16], [85.5, 16], [85.5, 121], [0, 121]], a, d, 72)); put(u, 'boot', lathe([[0, 120], [74, 120], [74, 143], [0, 143]], a, d, 48));
    const ribs = []; for (let i = 0; i < 30; i++) { const t = i / 30 * Math.PI * 2, [x, z] = turn(80, t); ribs.push(rbox([x, 12 - 131, z], [11, 24, 5.4], 1, [Math.cos(t), 0, Math.sin(t)], [0, 1, 0], 1)); } put(u, 'graphite', ...ribs, lathe([[0, 141], [87.5, 141], [87.5, 153], [81, 158], [0, 158]], a, d, 72));
    put(u, 'zinc', ...[0.8, 2.37, 3.94, 5.51].map(t => { const [x, z] = turn(71, t); return hex(T([x, -150, z]), T([x, -145.5, z]), 6); }));
    for (const x of [mx - 27, mx + 27]) { put(u, 'boot', rod(T([x, -145, mz + 34]), T([x, -151, mz + 34]), 12, 24)); put(u, 'gold', rod(T([x, -150, mz + 34]), T([x, -172, mz + 34]), 4.2, 14)); put(u, 'zinc', hex(T([x, -160, mz + 34]), T([x, -166, mz + 34]), 7.6)); }
    put(u, 'steel', rod(T([mx, 12, mz]), T([mx, 54.6, mz]), 11.1, 26));
    // motor holder, all aluminium and bolted: two hollow beams, a thin sheet, the plate the motor is bolted to, and two side plates
    const p = mk('motor_plate', { off: [40, 0, -240] }), flat = y => new THREE.Matrix4().makeBasis(D([1, 0, 0]), D([0, 0, 1]), D([0, 1, 0])).setPosition(T([0, y, 0])), across = x => new THREE.Matrix4().makeBasis(D([0, 1, 0]), D([0, 0, 1]), D([1, 0, 0])).setPosition(T([x, 0, 0])), poly = q => q.map(v => new THREE.Vector2(mm(v[0]), mm(v[1]))), rect = (x, z, w, h) => [[x - w / 2, z - h / 2], [x + w / 2, z - h / 2], [x + w / 2, z + h / 2], [x - w / 2, z + h / 2]];
    for (const [x, half] of [[1117, 302], [1308, 286]]) { const q = new THREE.Shape(poly(rect(x, 103.7, 25, 40))); q.holes.push(new THREE.Path(poly(rect(x, 103.7, 17, 32).reverse()))); put(p, 'alu', plate(q, half * 2, flat(0), 0.6, 4)); }
    put(p, 'sheet', rbox([mx, 0, 83], [203, 596, 1.5], 0.6));
    { const q = new THREE.Shape(poly([[1130, 83.9], [1295, 83.9], [1295, 123.9], [1320.5, 123.9], [1320.5, 252], [1104.5, 252], [1104.5, 123.9], [1130, 123.9]])), k = new THREE.Path(); k.absarc(mm(mx), mm(mz), mm(57.2), 0, Math.PI * 2, true); q.holes.push(k); put(p, 'alu', plate(q, 10, flat(17), 0.8, 40)); }
    for (const x of [1101.5, 1323.5]) { put(p, 'alu', plate(new THREE.Shape(poly([[22, 84.7], [22, 252], [-18, 252], [-105, 143.7], [-105, 84.7]])), 6, across(x), 0.7, 4)); const o = x < mx ? [1093.6, 1098.4] : [1331.4, 1326.6]; put(p, 'zinc', ...[[-90, 104], [-30, 104], [8, 104], [8, 180], [8, 236]].map(([y, z]) => hex(T([o[0], y, z]), T([o[1], y, z]), 5.4))); }
    put(p, 'zinc', ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, k]) => hex(T([mx + i * 52.75, 28.4, mz + k * 52.75]), T([mx + i * 52.75, 22, mz + k * 52.75]), 8)));
  }
  const pitch = 9.525, z1 = 15, z2 = 72, r1 = pitch / 2 / Math.sin(Math.PI / z1), r2 = pitch / 2 / Math.sin(Math.PI / z2);
  const sprocket = (n, r, cx, cz, holes, bore) => {
    const s = new THREE.Shape(), rr = pitch * 0.323, tip = pitch * 0.307, pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, st = Math.PI / n; for (let k = -3; k <= 3; k++) { const b = Math.PI + a + k / 3 * 1.05; pts.push([r * Math.cos(a) + rr * Math.cos(b), r * Math.sin(a) + rr * Math.sin(b)]); } const t = a + st; pts.push([(r + tip) * Math.cos(t - 0.2 * st), (r + tip) * Math.sin(t - 0.2 * st)], [(r + tip) * Math.cos(t + 0.2 * st), (r + tip) * Math.sin(t + 0.2 * st)]); }
    pts.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0])); s.setFromPoints(pts.map(p => new THREE.Vector2(mm(p[0]), mm(p[1])))); for (const [x, y, q] of [...holes, [0, 0, bore]]) { const k = new THREE.Path(); k.absarc(mm(x), mm(y), mm(q), 0, Math.PI * 2, true); s.holes.push(k); }
    return plate(s, 4.6, new THREE.Matrix4().makeBasis(D([1, 0, 0]), D([0, 0, 1]), D([0, 1, 0])).setPosition(T([cx, cy, cz])), 0.5, 18);
  };
  const sp1 = mk('sprocket', { off: [40, 120, 240] }), sp2 = mk('sprocket', { off: [200, 170, 60] }); put(sp1, 'zinc', sprocket(z1, r1, mx, mz, [], 11)); put(sp1, 'steel', rod(T([mx, 30, mz]), T([mx, 41, mz]), 16.5, 30)); { const h = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; h.push([74 * Math.cos(a), 74 * Math.sin(a), 20]); } put(sp2, 'zinc', sprocket(z2, r2, ax, az, h, 30)); }
  {
    const u = mk('axle', { off: [230, 0, 60] }), a = T([ax, 0, az]), d = D([0, 1, 0]); put(u, 'alu', lathe([[0, -88], [30, -87], [36, -80], [36, -58], [42, -54], [42, 26], [48, 28], [48, 39], [30, 40], [30, 58], [36, 60], [36, 82], [30, 87], [0, 88]], a, d, 52)); put(u, 'zinc', ...[0, 1, 2, 3, 4, 5].map(i => { const t = i / 6 * Math.PI * 2; return hex(T([ax + 41 * Math.cos(t), 45, az + 41 * Math.sin(t)]), T([ax + 41 * Math.cos(t), 50, az + 41 * Math.sin(t)]), 5); }));
    const b = mk('axle_holder', { off: [330, 0, 30] }); for (const [y, zc] of [[-100, 215], [100, 235]]) { const m = new THREE.Matrix4().makeBasis(D([1, 0, 0]), D([0, 0, 1]), D([0, 1, 0])).setPosition(T([0, y, 0])); const g = hullShape([[ax, az, 52], [1684, zc + 40, 9], [1684, zc - 40, 9]], [[ax, az, 37], [1628, zc, 17]]); put(b, 'alu', plate(g, 9, m, 1, 26)); put(b, 'black', rod(T([ax, y - 6.5, az]), T([ax, y + 6.5, az]), 37.5, 36)); put(b, 'alu', rbox([1688, y, zc], [12, 34, 100], 2)); }
  }
  const chain = { off: 0 };
  {
    const ang = Math.atan2(az - mz, ax - mx), dist = Math.hypot(ax - mx, az - mz), be = Math.asin((r2 - r1) / dist); // upper and lower tangent points
    const path = new THREE.CurvePath(); const pt = (cx, cz, r, t) => new THREE.Vector2(cx + r * Math.cos(t), cz + r * Math.sin(t)); const tu = ang + Math.PI / 2 + be, tl = ang - Math.PI / 2 - be;
    const A = pt(mx, mz, r1, tu), B = pt(ax, az, r2, tu), C2 = pt(ax, az, r2, tl), D2 = pt(mx, mz, r1, tl); const seg = []; const line = (p, q) => { const L = p.distanceTo(q); seg.push([L, s => p.clone().lerp(q, s / L)]); }; const arc = (cx, cz, r, t0, t1) => seg.push([r * Math.abs(t1 - t0), s => pt(cx, cz, r, t0 + (t1 - t0) * s / (r * Math.abs(t1 - t0)))]);
    line(A, B); arc(ax, az, r2, tu, tl); line(C2, D2); arc(mx, mz, r1, tl, tu - Math.PI * 2); const L = seg.reduce((a, q) => a + q[0], 0); chain.L = L; chain.n = Math.round(L / pitch / 2) * 2; chain.at = s => { s = ((s % L) + L) % L; for (const [l, f] of seg) { if (s <= l) return f(s); s -= l; } return seg[0][1](0); };
    const u = mk('chain', { off: [120, 210, 330] }); u.isChain = true; const half = pitch / 2; // one outer and one inner link
    const lk = y => { const sh = hullShape([[-half, 0, 4.1], [half, 0, 4.1]], [], 14); return [-1, 1].map(k => plate(sh, 1.3, new THREE.Matrix4().makeTranslation(0, 0, mm(k * y)), 0, 6)); }; const rol = [-half, half].map(x => new THREE.CylinderGeometry(mm(2.6), mm(2.6), mm(5), 10).rotateX(Math.PI / 2).translate(mm(x), 0, 0)); const pin = [-half, half].map(x => new THREE.CylinderGeometry(mm(1.8), mm(1.8), mm(11.4), 6).rotateX(Math.PI / 2).translate(mm(x), 0, 0));
    chain.geo = [join([...lk(3.1), ...rol]), join([...lk(4.5), ...pin])]; chain.unit = u;
    // guard: 2 mm steel band round the chain
    const gd = mk('guard', { off: [120, 330, 420] }), G = 13, ring = o => { const q = [], n1 = 14, n2 = 34; for (let i = 0; i <= n2; i++) q.push(pt(ax, az, r2 + o, tu + (tl - tu) * i / n2)); for (let i = 0; i <= n1; i++) q.push(pt(mx, mz, r1 + o, tl + (tu - Math.PI * 2 - tl) * i / n1)); return q.map(p => new THREE.Vector2(mm(p.x), mm(p.y))); }; const sh = new THREE.Shape(ring(G + 2)); sh.holes.push(new THREE.Path(ring(G).reverse())); put(gd, 'guard', plate(sh, 40, new THREE.Matrix4().makeBasis(D([1, 0, 0]), D([0, 0, 1]), D([0, 1, 0])).setPosition(T([0, cy, 0])), 0.4, 8));
  }
  {
    const u = mk('rear_plate', { off: [430, 0, 0] }); put(u, 'sheet', rbox([1695, 0, 212.5], [5, 530, 315], 1.8)); put(u, 'zinc', ...[[-240, 80], [240, 80], [-232, 345], [232, 345]].map(([y, z]) => hex(T([1692, y, z]), T([1703, y, z]), 7))); (u.extra ||= []).push([decal([1698.2, 0, 236], [330, 66], [0, 1, 0], [0, 0, 1], [1, 0, 0]), 'word']);
    const j = mk('jack', { off: [470, 0, -40] }); put(j, 'graphite', rbox([1705, 0, 75], [14, 90, 24], 4));
  }
  function decal(c, size, dx, dy, n) { const g = new THREE.PlaneGeometry(mm(size[0]), mm(size[1])); const X = D(dx), Y = D(dy); return g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, X.clone().cross(Y)).setPosition(T(c))); }

  // ------------------------------------------------ battery and electronics
  {
    const c = [507.5, 0, 190.7], z0 = 80.7, u = mk('battery', { off: [0, 0, 560] }), cells = mk('cells', { off: [0, 0, 430] }), box = mk('battery', { off: [0, 0, 300] }), tray = mk('battery_tray', { off: [0, 0, -260] });
    // case (open box), cells inside, lid
    const w = 300, l = 520, h = 176, t = 4; put(box, 'battery', rbox([c[0], 0, z0 + 3], [w, l, 6], 2), rbox([c[0] - w / 2 + t / 2, 0, z0 + h / 2], [t, l, h], 1.6), rbox([c[0] + w / 2 - t / 2, 0, z0 + h / 2], [t, l, h], 1.6), rbox([c[0], -l / 2 + t / 2, z0 + h / 2], [w, t, h], 1.6), rbox([c[0], l / 2 - t / 2, z0 + h / 2], [w, t, h], 1.6)); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) put(box, 'battery', rbox([c[0] - 104 + i * 52, s * (l / 2 + 1.5), z0 + 84], [10, 5, 142], 1.8)); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) put(box, 'battery', rbox([c[0] + s * (w / 2 + 1.5), -218 + i * 62.3, z0 + 84], [5, 10, 142], 1.8));
    for (let i = 0; i < 16; i++) { const y = -232 + i * 30.9; put(cells, 'cell', rbox([c[0], y, z0 + 78], [172, 27, 134], 2.6)); for (const k of [-1, 1]) put(cells, (i + (k > 0)) % 2 ? 'gold' : 'zinc', rod(T([c[0] + 52 * k, y, z0 + 145]), T([c[0] + 52 * k, y, z0 + 152]), 6, 16)); if (i < 15) put(cells, 'gold', rbox([c[0] + 52 * (i % 2 ? 1 : -1), y + 15.4, z0 + 152.5], [18, 46, 2.4], 1)); } put(cells, 'green', rbox([c[0], 0, z0 + 160], [62, 300, 2], 0.6)); for (let i = 0; i < 8; i++) put(cells, 'black', rbox([c[0] + (i % 2 ? 12 : -12), -126 + i * 36, z0 + 163], [14, 14, 4], 0.8));
    const zl = z0 + h; put(u, 'lid', rbox([c[0], 0, zl + 21], [w + 6, l + 6, 42], 7, [1, 0, 0], [0, 1, 0], 4)); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) put(u, 'lid', rbox([c[0], s * (92 + i * 58), zl + 42.5], [w - 60, 16, 6], 2.8, [1, 0, 0], [0, 1, 0], 3)); for (let i = 0; i < 12; i++) { const a = i < 4 ? [-w / 2 + 14, -l / 2 + 46 + i * 142] : i < 8 ? [w / 2 - 14, -l / 2 + 46 + (i - 4) * 142] : [(i < 10 ? -1 : 1) * 62, (i % 2 ? -1 : 1) * (l / 2 - 14)]; put(u, 'zinc', hex(T([c[0] + a[0], a[1], zl + 41]), T([c[0] + a[0], a[1], zl + 47]), 5.6)); }
    for (const s of [-1, 1]) { const p = [[c[0] - 60, s * (l / 2 + 4), zl - 40], [c[0] - 60, s * (l / 2 + 26), zl - 34], [c[0] - 30, s * (l / 2 + 32), zl - 32], [c[0] + 30, s * (l / 2 + 32), zl - 32], [c[0] + 60, s * (l / 2 + 26), zl - 34], [c[0] + 60, s * (l / 2 + 4), zl - 40]]; put(box, 'graphite', cable(p, 6, 40)); }
    (u.extra ||= []).push([decal([c[0], 0, zl + 42.7], [150, 200], [0, -1, 0], [1, 0, 0]), 'volt']);
    put(box, 'black', rbox([c[0] + w / 2 + 14, -70, z0 + 118], [26, 74, 44], 5), rbox([c[0] + w / 2 + 14, 74, z0 + 118], [26, 60, 40], 5)); put(box, 'orange', ...[-86, -54, 74].map(y => rod(T([c[0] + w / 2 + 26, y, z0 + 118]), T([c[0] + w / 2 + 48, y, z0 + 118]), 11, 22)));
    put(tray, 'sheet', rbox([507.5, 0, 79.2 - 1.2], [580, 600, 3], 1.2)); put(tray, 'alu', ...[-1, 1].map(s => rbox([507.5, s * 285, 86], [540, 16, 12], 2)));
    put(MT.battery_mount, 'zinc', ...[]);
  }
  {
    const pl = mk('elec_plate', { off: [0, 0, -240] }); put(pl, 'sheet', rbox([928, 0, 78.2], [310, 600, 2], 0.8)); for (const [x, y] of [[790, -270], [790, 270], [1068, -270], [1068, 270], [790, 0], [1068, 0]]) put(pl, 'zinc', hex(T([x, y, 79]), T([x, y, 84]), 6));
    const c = mk('controller', { off: [0, -90, 330] }), p = [940, -150]; put(c, 'graphite', rbox([p[0], p[1], 109.2], [194, 140, 60], 4)); for (let i = 0; i < 15; i++) put(c, 'graphite', rbox([p[0], p[1] - 65.8 + i * 9.4, 152.6], [190, 3.6, 31], 0.9)); put(c, 'black', rbox([p[0] - 105, p[1], 118], [18, 136, 77], 4), rbox([p[0] + 105, p[1], 118], [18, 136, 77], 4)); put(c, 'gold', ...[-38, 0, 38].map(y => rod(T([p[0] + 113, p[1] + y, 120]), T([p[0] + 124, p[1] + y, 120]), 5, 18))); put(c, 'zinc', ...[-38, 0, 38].map(y => hex(T([p[0] + 114, p[1] + y, 120]), T([p[0] + 118, p[1] + y, 120]), 8)));
    const d = mk('dcdc', { off: [0, 90, 330] }), q = [940, 150, 130]; put(d, 'alu', rbox([q[0], q[1], q[2] - 4], [150, 100, 52], 5)); for (let i = 0; i < 10; i++) put(d, 'alu', rbox([q[0] - 62 + i * 13.8, q[1], q[2] + 24], [3, 94, 12], 0.8)); put(d, 'black', rbox([q[0] - 80, q[1], q[2]], [14, 52, 26], 3), rbox([q[0] + 80, q[1], q[2]], [14, 52, 26], 3));
    const j = mk('computer', { off: [0, 0, 330] }), k = [150, 0, 120]; put(j, 'black', rbox([k[0], k[1], k[2] - 10], [110, 110, 50], 6)); for (let i = 0; i < 15; i++) put(j, 'black', rbox([k[0], k[1] - 49 + i * 7, k[2] + 23], [102, 2.4, 26], 0.8)); put(j, 'zinc', ...[0, 1, 2, 3].map(i => rbox([k[0] - 56, k[1] - 36 + i * 24, k[2] - 12], [3, 15, 11], 1))); put(j, 'green', rbox([k[0], k[1], k[2] - 36.5], [106, 106, 3], 1)); put(j, 'sheet', rbox([k[0], 0, 76], [130, 540, 3], 1));
    const r = mk('radio', { off: [-120, -60, 330] }), o = [-195, -60, 110]; put(r, 'black', rbox(o, [173, 113, 35], 7, [1, 0, 0], [0, 1, 0], 3)); put(r, 'red', rbox([o[0], o[1], o[2] + 17], [120, 70, 3], 1.2)); put(r, 'black', rod(T([o[0] + 74, o[1] + 44, o[2] + 16]), T([o[0] + 74, o[1] + 44, o[2] + 128]), 3.4, 12), rod(T([o[0] + 74, o[1] + 44, o[2] + 14]), T([o[0] + 74, o[1] + 44, o[2] + 40]), 6.5, 16)); put(r, 'sheet', rbox([-190, 0, 76], [250, 380, 3], 1));
    const b = mk('brakes', { off: [-120, 60, 330] }), e = [-185, 95, 140]; for (const y of [-32, 32]) { put(b, 'black', lathe([[0, 0], [15, 1], [17, 4], [17, 92], [13, 98], [13, 108], [0, 108]], T([e[0] + 76, e[1] + y, e[2] - 14]), D([-1, 0, 0]), 30)); put(b, 'zinc', rod(T([e[0] + 76, e[1] + y, e[2] - 14]), T([e[0] + 98, e[1] + y, e[2] - 14]), 5, 14)); put(b, 'white', rod(T([e[0] + 30, e[1] + y, e[2] + 2]), T([e[0] + 30, e[1] + y, e[2] + 42]), 14, 26)); put(b, 'black', rod(T([e[0] + 30, e[1] + y, e[2] + 42]), T([e[0] + 30, e[1] + y, e[2] + 52]), 15.5, 26)); } put(b, 'alu', lathe([[0, 0], [10, 1], [19, 8], [22, 18], [22, 118], [18, 130], [8, 136], [8, 146], [0, 146]], T([e[0] - 6, e[1] - 62, e[2] - 28]), D([0, 1, 0]), 34)); put(b, 'graphite', rbox([e[0] + 60, e[1], e[2] - 44], [120, 130, 8], 2), rbox([e[0] - 60, e[1], e[2] - 30], [44, 60, 44], 4));
    // camera on the hoop
    const cam = mk('camera', { off: [-150, 0, 420] }), cc = [741, 0, 958], n = [-Math.cos(0.2618), 0, -Math.sin(0.2618)], up = [-n[2] * -1, 0, 0]; const zx = [Math.cos(0.2618), 0, Math.sin(0.2618)]; put(cam, 'black', rbox(cc, [30, 175, 43], 12, zx, [0, 1, 0], 5)); for (const y of [-60, 60]) { const p0 = add(cc, add([0, y, 0], mul(n, 13.5))); put(cam, 'graphite', rod(T(p0), T(add(p0, mul(n, 4))), 14.5, 34)); put(cam, 'lens', rod(T(add(p0, mul(n, 1))), T(add(p0, mul(n, 4.8))), 11, 34)); put(cam, 'lens', ball(T(add(p0, mul(n, -1.5))), 9, 26)); } put(cam, 'alu', rbox([765, 0, 988], [34, 70, 8], 2), rbox([752, 0, 980], [10, 44, 18], 2));
    const lamp = (id, c, s, off) => { const u = mk(id, { off }); put(u, 'black', rbox(c, s.map(v => v + 5), 4)); const g = s.map((v, i) => v + (i === s.indexOf(Math.min(...s)) ? 7.5 : -12)); put(u, 'lampblue', rbox(c, g, 4)); return u; };
    lamp('status', [785, -268.3, 780], [40, 25, 120], [0, -160, 330]); lamp('status', [785, 268.3, 780], [40, 25, 120], [0, 160, 330]); lamp('status', [815, 0, 960], [25, 120, 40], [150, 0, 420]);
    // power light: hangs under the top of the hoop, beside the camera. The rules want it within 75 mm below the top and inside the outer shape of the car.
    const ts = mk('tsal', { off: [0, 150, 420] }), tp = [785, 112, 973]; put(ts, 'black', lathe([[0, 0], [30, 0.5], [30, 7], [0, 7]], T(tp), D([0, 0, -1]), 40)); put(ts, 'lampgreen', lathe([[0, 7], [26, 7], [26, 23], [22, 29], [12, 33], [0, 34]], T(tp), D([0, 0, -1]), 40)); put(ts, 'graphite', rbox([785, 112, 987], [36, 44, 30], 3));
    // orange power cables (sketch)
    const w = mk('cables', { off: [0, 0, 330] }), zs = mz + 34; put(w, 'orange', cable([[705, -86, 199], [755, -92, 197], [790, -122, 160], [830, -136, 121]], 6.5), cable([[705, -54, 199], [760, -58, 195], [796, -106, 168], [830, -164, 121]], 6.5), cable([[705, 74, 199], [768, 78, 196], [806, 112, 160], [853, 140, 130]], 6.5));
    put(w, 'orange', cable([[1064, -188, 120], [1080, -189, 122], [1104, -192, 144], [1140, -198, 188], [1166, -192, zs], [mx - 27, -170, zs]], 6.5), cable([[1064, -112, 120], [1078, -118, 122], [1100, -142, 146], [1128, -176, 172], [1186, -204, 196], [1222, -198, zs - 4], [mx + 27, -170, zs]], 6.5));
  }

  // ------------------------------------------------ body panels: off = where a panel goes when the car is taken apart (the whole shell goes up), out = the way it comes off
  {
    const B = readBody(), by = {}, COAT = { red: 'coatred', blue: 'coatblue', navy: 'coatnavy' }, k = n => /right/.test(n) ? 1 : -1;
    const OFF = n => n === 'nose' ? [-110, 0, 1330] : /side/.test(n) ? [/_f_/.test(n) ? -40 : /_r_/.test(n) ? 40 : 0, 55 * k(n), 1330] : [n === 'front' ? -40 : n === 'rear' ? 40 : 0, 0, 1400], OUT = n => n === 'nose' ? [-420, 0, 20] : /side/.test(n) ? [/_f_/.test(n) ? -90 : /_r_/.test(n) ? 90 : 0, 330 * k(n), 20] : [n === 'front' ? -90 : n === 'rear' ? 90 : 0, 0, 340];
    for (const g of B.parts) { const u = by[g.n] ||= mk(g.p, { off: OFF(g.n) }); u.body = true; u.out = OUT(g.n); put(u, COAT[g.m] || g.m, g.geo); }
    for (const [n, x, y, z, a, b, c] of B.screws) { const p = T([x, y, z]), d = D([a, b, c]); put(by[n], 'zinc', lathe([[0, 0], [6.8, 0.1], [6.8, 0.8], [6, 1.3], [0, 1.3]], p, d, 20)); put(by[n], 'black', rod(p, p.clone().addScaledVector(d, 0.0015), 2.2, 6)); }
    put(by.rear, 'coatnavy', plate(new THREE.Shape(B.tail.map(p => new THREE.Vector2(mm(p[0]), mm(p[1])))), 2.6, new THREE.Matrix4().makeBasis(D([0, 1, 0]), D([0, 0, 1]), D([1, 0, 0])).setPosition(T([1703.2, 0, 0])), 0.6));
  }

  // ------------------------------------------------ meshes
  const text = tex || {};
  for (const u of units) {
    for (const [k, list] of Object.entries(u.geo)) { const m = new THREE.Mesh(join(list), M[k]); m.userData.u = u; m.castShadow = m.receiveShadow = true; u.meshes.push(m); u.group.add(m); }
    for (const [g, k] of u.extra || []) { if (!text[k]) continue; const m = new THREE.Mesh(g, text[k]); m.userData.u = u; m.userData.decal = true; m.receiveShadow = true; m.renderOrder = 2; u.meshes.push(m); u.group.add(m); }
    if (u.isChain) chain.mesh = chain.geo.map((g, i) => { const m = new THREE.InstancedMesh(g, i ? M.steel : M.black, chain.n / 2); m.userData.u = u; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; u.meshes.push(m); u.group.add(m); return m; });
    u.group.matrixAutoUpdate = false; root.add(u.group); delete u.geo; delete u.extra; u.state = 1; u.was = new THREE.Matrix4(); for (const m of u.meshes) { m.matrixAutoUpdate = false; m.userData.mat = m.material; }
  }
  // one drawing step per paint instead of one per part, which is much faster on normal laptops and phones.
  // The single meshes stay for pointing, outlines and the glass look.
  const byMat = new Map(); for (const u of units) for (const m of u.meshes) if (!m.userData.decal && !m.isInstancedMesh) { if (!byMat.has(m.material)) byMat.set(m.material, []); byMat.get(m.material).push(m); }
  for (const [mat, list] of byMat) {
    const b = new THREE.BatchedMesh(list.length, list.reduce((a, m) => a + m.geometry.attributes.position.count, 0), list.reduce((a, m) => a + m.geometry.index.count, 0), mat); b.perObjectFrustumCulled = b.sortObjects = b.frustumCulled = b.matrixAutoUpdate = false; b.castShadow = b.receiveShadow = true; b.layers.enable(1); b.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 3);
    for (const m of list) { m.userData.slot = [b, b.addInstance(b.addGeometry(m.geometry))]; m.visible = false; } root.add(b);
  }
  function show(u, s, glass) {                                  // 0 hidden, 1 solid, 2 glass
    u.state = s; for (const m of u.meshes) { const q = m.userData.slot; if (q) { if (q[0].getVisibleAt(q[1]) !== (s === 1)) q[0].setVisibleAt(q[1], s === 1); m.visible = s === 2; m.castShadow = false; } else if (m.userData.decal) m.visible = s === 1; else { m.visible = s > 0; m.material = s === 2 ? glass(m.userData.mat) : m.userData.mat; m.castShadow = s === 1; } }
  }
  function setChain(s) {
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), m = new THREE.Matrix4(), X = new THREE.Vector3(), Z = D([0, 1, 0]), step = chain.L / chain.n;
    for (let i = 0; i < chain.n; i++) { const a = chain.at(s + i * step), b = chain.at(s + (i + 1) * step); const A = T([a.x, cy, a.y]), B = T([b.x, cy, b.y]); X.copy(B).sub(A).normalize(); m.makeBasis(X, Z.clone().cross(X), Z).setPosition(A.add(B).multiplyScalar(0.5)); chain.mesh[i % 2].setMatrixAt(i >> 1, m); } for (const c of chain.mesh) { c.instanceMatrix.needsUpdate = true; c.computeBoundingSphere(); }
  }
  setChain(0);

  // ------------------------------------------------ movement
  const toM = r => { const m = new THREE.Matrix4().set(...r); return C.clone().multiply(m).multiply(CI); };
  const spinners = [];
  const state = { rack: 0, dz: [0, 0, 0, 0], spin: 0 };
  function pose({ rack = state.rack, dz = state.dz, spin = state.spin } = {}) {
    state.rack = rack; state.dz = dz; state.spin = spin;
    corners.forEach((c, i) => {
      const s = c.s, P = c.kin.P, mir = m => s < 0 ? M4.mirror(m) : m, o = c.kin.solve(dz[i], c.end === 'front' ? rack * s : 0); c.out = o; const U = c.u, set = (k, m) => { if (U[k]) U[k].K.copy(toM(mir(m))); };
      set('low', M4.aboutAxis(P.LF, P.LR, o.a)); set('up', M4.aboutAxis(P.UF, P.UR, o.b)); const up = M4.aboutPoint(o.R, P.L, o.L); set('upr', up); set('cal', up); set('tie', M4.link(P.TI, P.T, o.TI, o.T)); set('push', M4.link(P.PL, P.RP, o.PL, o.RP)); set('rock', M4.aboutPoint(o.Rr, P.PIV)); set('dbody', M4.link(P.RD, P.DB, o.RD, P.DB)); const g = P.DB, sh = M4.link(P.DB, P.RD, g, o.RD); set('dshaft', sh);
      // spring between its two seats
      const k = (o.damp - 30 - c.spr0) / (c.spr1 - c.spr0), body = toM(mir(M4.link(P.RD, P.DB, o.RD, P.DB))); const top = T(at(add(P.RD, mul(unit(sub(P.DB, P.RD)), c.spr0)), s)); const m = c.sprM, q = new THREE.Vector3().setFromMatrixColumn(m, 1), S = new THREE.Matrix4().makeTranslation(top.x, top.y, top.z).multiply(basisScale(q, k)).multiply(new THREE.Matrix4().makeTranslation(-top.x, -top.y, -top.z)); U.spring.K.copy(body).multiply(S);
      // hub, disc and wheel also turn round the axle
      const w = T(at(P.WC, s)), sp = new THREE.Matrix4().makeTranslation(w.x, w.y, w.z).multiply(new THREE.Matrix4().makeRotationAxis(D([0, 1, 0]), -spin)).multiply(new THREE.Matrix4().makeTranslation(-w.x, -w.y, -w.z)); const um = toM(mir(up)); for (const k2 of ['hub', 'disc', 'rim', 'tyre']) U[k2].K.copy(um).multiply(sp);
      if (U.shaft) { const [a, b] = c.sh, b2 = (() => { const p = T(b).applyMatrix4(um); return [-(p.x * 1000) + MID, p.z * 1000, p.y * 1000]; })(); const lk = M4.link(a, b, a, b2); const f = T(a), dd = D(unit(sub(b, a))); U.shaft.K.copy(toM(lk)).multiply(new THREE.Matrix4().makeTranslation(f.x, f.y, f.z)).multiply(new THREE.Matrix4().makeRotationAxis(dd, s * -spin * s)).multiply(new THREE.Matrix4().makeTranslation(-f.x, -f.y, -f.z)); }
    });
    for (const u of units) if (u.isRack) u.K.makeTranslation(0, 0, mm(rack));
    const rot = (u, x, z, a) => { const p = T([x, 0, z]); u.K.makeTranslation(p.x, p.y, 0).multiply(new THREE.Matrix4().makeRotationAxis(D([0, 1, 0]), -a)).multiply(HOLD.makeTranslation(-p.x, -p.y, 0)); }; rot(sp1, mx, mz, spin * z2 / z1); rot(sp2, ax, az, spin); units.filter(u => u.part === 'axle').forEach(u => rot(u, ax, az, spin)); setChain(-spin * r2);
  }
  function basisScale(d, k) { const x = d.x, y = d.y, z = d.z, f = k - 1; return new THREE.Matrix4().set(1 + f * x * x, f * x * y, f * x * z, 0, f * x * y, 1 + f * y * y, f * y * z, 0, f * x * z, f * y * z, 1 + f * z * z, 0, 0, 0, 0, 1); }
  let boom = 0, high = 0, open = 0;                             // how far apart: the car, its body shell, and the panels when they come off
  function place(t = boom, tb = t, l = open) {
    boom = t; high = tb; open = l;
    for (const u of units) { const q = u.body ? tb : t, o = D(u.off).multiplyScalar(q / 1000); o.y += 0.3 * q; if (u.body && l) o.addScaledVector(D(u.out), l / 1000); u.group.matrix.makeTranslation(o.x, o.y, o.z).multiply(u.K); if (u.was.equals(u.group.matrix)) continue; u.was.copy(u.group.matrix); u.group.matrixWorldNeedsUpdate = true; for (const m of u.meshes) if (m.userData.slot) m.userData.slot[0].setMatrixAt(m.userData.slot[1], u.group.matrix); }
  }
  pose(); place(0);
  return { root, units, corners, mats: M, pose, place, show, state, chain };
}
