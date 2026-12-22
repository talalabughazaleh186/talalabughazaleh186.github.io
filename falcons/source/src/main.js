// UBFalcons car in 3D. Look around, drive, take apart, see the strength tests, ask questions.
import * as THREE from 'three';
import DATA from './data/car.json';
import { buildCar } from './car.js';
import { Stage } from './stage.js';
import { makeTextures } from './tex.js';
import { buildFloor } from './floor.js';
import { Glass } from './glass.js';
import { PARTS, GROUPS, ORDER, TOUR } from './parts.js';
import { Drive } from './drive.js';
import { Strength, TESTS, LIMIT, rampCss, ramp } from './strength.js';
import { Chat } from './chat.js';
import { clamp, lerp, ease } from './util.js';

const $ = s => document.querySelector(s), root = document.documentElement, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const h = (tag, at = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) { if (v == null || v === false) continue; if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat(4).filter(x => x != null && x !== false)); return e; };
const kids = (e, ...k) => e.replaceChildren(...k.flat(4).filter(x => x != null && x !== false));
const icon = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#i-' + id); s.setAttribute('aria-hidden', 'true'); s.append(u); return s; };
const mem = { get: k => { try { return localStorage.getItem('falcons-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('falcons-' + k, v); } catch { } } };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, phone = () => innerWidth <= 760;
const touch = matchMedia('(pointer: coarse)').matches, low = touch && Math.min(screen.width, screen.height) < 820;
const chip = (() => { try { const g = document.createElement('canvas').getContext('webgl'), d = g && g.getExtension('WEBGL_debug_renderer_info'), s = d ? String(g.getParameter(d.UNMASKED_RENDERER_WEBGL)) : ''; g?.getExtension('WEBGL_lose_context')?.loseContext(); return s; } catch { return ''; } })();
const small = /Intel/i.test(chip) && !/Arc/i.test(chip), direct = small && /Windows/.test(navigator.userAgent) && /Chrome\//.test(navigator.userAgent);      // built-in laptop graphics: lighter picture while moving, and the shortest way to the screen
const canvas = $('#gl'), view = $('#view'), card = $('#card'), list = $('#list'), tests = $('#tests'), eyes = $('#eyes'), tray = $('#tray'), tip = $('#tip'), hint = $('#hint'), chatEl = $('#chat');
const HOME = V3(0.66, 0.27, 0.66).normalize(), FRAME = new Set(ORDER.filter(id => PARTS[id].g === 'frame' && !/mount|plate|jack/.test(id)));
const S = { mode: 'look', part: null, side: '', tour: -1, boom: 0, boomTo: 0, boomV: 0, moved: false, test: 'side', busy: 0 };
let stage, car, floor, glass, drive, strength, chat, flight = null, fade = null, ready = false;

// ------------------------------------------------------------------ camera
function free() {                                               // the part of the picture that no panel covers
  const v = view.getBoundingClientRect(); let x0 = 0, x1 = v.width, y0 = $('#brand').getBoundingClientRect().bottom - v.top, y1 = $('#dock').getBoundingClientRect().top - v.top;
  for (const e of [card, list, tests]) if (!e.hidden) { const r = e.getBoundingClientRect(); if (r.width > v.width * 0.6) y1 = Math.min(y1, r.top - v.top); else x0 = Math.max(x0, r.right - v.left); }
  if (S.mode === 'drive' && !phone()) { y0 *= 0.6; if (!eyes.hidden) x0 = Math.max(x0, (eyes.getBoundingClientRect().right - v.left) * 0.5); } else if (S.mode === 'drive' && !eyes.hidden) y0 = eyes.getBoundingClientRect().bottom - v.top - 44; const w = Math.max(160, x1 - x0), hh = Math.max(140, y1 - y0); return { cx: x0 + w / 2 - v.width / 2, cy: y0 + hh / 2 - v.height / 2, w, h: hh, H: v.height };
}
function distFor(hw, hh) { const f = free(), t = Math.tan(stage.cam.fov * Math.PI / 360); return Math.max(hh / (t * f.h / f.H), hw / (t * f.w / f.H)); }
function fly(to, dur = 1) {
  const c = stage.ctl, o = stage.cam.position.clone().sub(c.target), s0 = new THREE.Spherical().setFromVector3(o), s1 = new THREE.Spherical().setFromVector3((to.dir || o).clone().normalize()); s1.radius = to.dist; s1.phi = clamp(s1.phi, 0.1, Math.PI * 0.49);
  const dt = s1.theta - s0.theta, f = free(); flight = { t: 0, d: calm() ? 0 : dur, s0, s1, dt: Math.atan2(Math.sin(dt), Math.cos(dt)), t0: c.target.clone(), t1: to.tgt.clone(), h0: [...stage.off], h1: [f.cx, f.cy] }; S.moved = false; S.frame = to.again; setHot(null);
}
function stepFlight(dt) {
  if (!flight) return false; const f = flight, c = stage.ctl; f.t += dt; const k = f.d ? ease(Math.min(1, f.t / f.d)) : 1; const s = new THREE.Spherical(Math.exp(lerp(Math.log(f.s0.radius), Math.log(f.s1.radius), k)), lerp(f.s0.phi, f.s1.phi, k), f.s0.theta + f.dt * k);
  c.target.lerpVectors(f.t0, f.t1, k); stage.cam.position.setFromSpherical(s).add(c.target); stage.cam.lookAt(c.target); stage.off = [lerp(f.h0[0], f.h1[0], k), lerp(f.h0[1], f.h1[1], k)]; stage.dirty = true; stage.n = 0; if (k >= 1) flight = null; return true;
}
function home(dur = 1, dir = HOME) {
  const b = S.boomTo; if (S.mode === 'drive') { const d = clamp(distFor(1.3, 0.8), 6.3, 10.5); return fly({ tgt: V3(0.85, 0.3, 0), dir: V3(-0.87, 0.27, 0.4), dist: d, again: () => home(0) }, dur); }
  fly({ tgt: V3(0, lerp(0.36, 0.78, b), 0), dir: S.moved ? null : dir, dist: clamp(distFor(lerp(1.46, 2.15, b), lerp(0.8, 1.2, b)), 1.4, 13), again: () => home(0, dir) }, dur);
}
function boxOf(units) {
  const b = new THREE.Box3(), t = new THREE.Box3(), way = S.boom !== S.boomTo; if (way) car.place(ease(S.boomTo)); car.root.updateMatrixWorld(true); for (const u of units) for (const m of u.meshes) { if (m.isInstancedMesh) { if (!m.boundingBox) m.computeBoundingBox(); t.copy(m.boundingBox); } else { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); t.copy(m.geometry.boundingBox); } b.union(t.applyMatrix4(m.matrixWorld)); } if (way) car.place(ease(S.boom)); return b;
}
function unitsOf(id, side) { const all = car.units.filter(u => u.part === id); if (!all.some(u => u.side)) return all; const s = side || (all.some(u => u.side === 'front right') ? 'front right' : 'rear right'); const one = all.filter(u => u.side === s); return one.length ? one : all; }
function lookAt(id, side, nice, dur = 1) {
  const units = unitsOf(id, side), b = boxOf(units), c = b.getCenter(V3()), r = b.getSize(V3()).length() / 2, s = units[0].side; let dir = null;
  if (nice) { dir = V3(...PARTS[id].v); if (s) { if (/left/.test(s)) dir.z *= -1; if (/rear/.test(s) && dir.x > 0) dir.x *= -1; } } const far = distFor(1.4, 0.8);
  fly({ tgt: c, dir, dist: clamp(distFor(r * 1.5 + 0.16, r * 1.25 + 0.14), 0.95, Math.max(1, far)), again: () => lookAt(id, side, nice, 0) }, dur);
}

// ------------------------------------------------------------------ glass
function seeThrough(keep, thin = 1) {
  const was = glass.on; glass.g.value = thin; if (!keep && !was) return; stage.poke(true);
  if (keep) { glass.set(keep); fade = { from: was ? 0.35 : 1, to: 0, t: 0, d: 0.42 }; glass.k.value = fade.from; } else fade = { from: glass.k.value, to: 1, t: 0, d: 0.26, end: () => { glass.set(null); stage.poke(true); } };
  if (calm()) fade.d = 0.001;
}
function under() { const g = glass.on ? 1 - glass.k.value : 0, b = Math.min(1, S.boom * 1.7), n = S.mode === 'drive'; stage.blob.material.uniforms.k.value = (stage.dark ? 1 : 0.8) * (n ? 1 : (1 - b) * (1 - 0.72 * g)); floor.fade(n ? 0 : (1 - b) * (1 - 0.62 * g)); }   // shade and drawing under the car
function stepFade(dt) { if (!fade) return false; const f = fade; f.t += dt; const k = Math.min(1, f.t / f.d); glass.k.value = lerp(f.from, f.to, k * k * (3 - 2 * k)); under(); if (k >= 1) { fade = null; f.end?.(); under(); } return true; }

// ------------------------------------------------------------------ parts and the card
function setHash(s) { try { history.replaceState(null, '', s ? '#' + s : location.pathname + location.search); } catch { } }
function select(id, o = {}) {
  if (!PARTS[id]) return; if (S.mode === 'strength') setMode('look', true); S.tour = -1; S.part = id; S.side = o.side || ''; hint.classList.add('off'); closeList(); drawCard(); setHash(id); if (!ready) return; if (S.mode === 'drive') { eyes.hidden = true; return; }
  if (S.mode === 'look') seeThrough(u => u.part === id); else stage.mark([]); lookAt(id, S.side, o.nice !== false, o.dur ?? 1);
}
function closeCard(stay) {
  if (card.hidden) return; const had = S.part || S.tour >= 0; S.part = null; S.tour = -1; card.hidden = true; sheet(); setHash(S.mode === 'look' ? '' : S.mode); if (!ready) return; if (S.mode === 'drive') { eyes.hidden = false; return; } if (had && !stay) { seeThrough(null); S.moved = true; home(0.9); }
}
function sheet() { view.classList.toggle('has-sheet', !(card.hidden && list.hidden && tests.hidden)); for (const m of ['look', 'drive', 'apart', 'strength']) view.classList.toggle('mode-' + m, S.mode === m); }
function drawCard() {
  const id = S.part, p = PARTS[id], i = ORDER.indexOf(id), go = d => select(ORDER[(i + d + ORDER.length) % ORDER.length], { dur: 0.9 });
  kids(card, 
    h('div', { class: 'top' }, h('h2', {}, p.n), h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => closeCard() }, icon('x')), p.aka && h('p', { class: 'aka' }, 'Also called: ' + p.aka)),
    h('div', { class: 'cell' }, h('h3', {}, 'What it is'), h('p', {}, p.is)), h('div', { class: 'cell' }, h('h3', {}, 'What it does'), h('p', {}, p.does)),
    h('dl', { class: 'facts' }, p.f.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))), p.note && h('p', { class: 'cell note' }, p.note),
    h('div', { class: 'acts' }, h('button', { type: 'button', class: 'main', onclick: () => { openChat(); chat.ask(p.ask, id); } }, 'Ask about this part'), h('button', { type: 'button', class: 'sq', 'aria-label': 'Part before', onclick: () => go(-1) }, icon('l')), h('button', { type: 'button', class: 'sq', 'aria-label': 'Next part', onclick: () => go(1) }, icon('r')))
  ); card.hidden = false; card.scrollTop = 0; sheet();
}
function tour(i) {
  if (S.mode !== 'look') setMode('look', true); S.tour = i; S.part = null; closeList(); const t = TOUR[i], last = i === TOUR.length - 1;
  kids(card, h('div', { class: 'top' }, h('h2', {}, t.h), h('button', { type: 'button', class: 'x', 'aria-label': 'Stop the tour', onclick: () => closeCard() }, icon('x')), h('p', { class: 'aka' }, `Stop ${i + 1} of ${TOUR.length}`)), h('div', { class: 'cell' }, h('p', {}, t.t)),
    h('div', { class: 'acts' }, i > 0 && h('button', { type: 'button', class: 'sq', style: 'border-left:0', 'aria-label': 'Go back', onclick: () => tour(i - 1) }, icon('l')), h('button', { type: 'button', class: 'go', onclick: () => last ? closeCard() : tour(i + 1) }, last ? 'Look around yourself' : 'Next')));
  card.hidden = false; card.scrollTop = 0; sheet(); setHash('tour'); if (t.id) { seeThrough(u => u.part === t.id || (t.id === 'rails' && FRAME.has(u.part)) || (t.id === 'low_arm' && u.part === 'up_arm') || (t.id === 'damper' && u.part === 'spring') || (t.id === 'motor' && /chain|sprocket/.test(u.part))); lookAt(t.id, '', true, 1.2); } else { seeThrough(null); S.moved = false; home(1.2); }
}
function openList() {
  const q = h('input', { type: 'search', placeholder: 'Find a part', 'aria-label': 'Find a part', autocomplete: 'off' }), body = h('div');
  const fill = () => { const s = q.value.trim().toLowerCase(); let n = 0; body.replaceChildren(...GROUPS.map(([g, name]) => { const ids = ORDER.filter(id => PARTS[id].g === g && (!s || (PARTS[id].n + ' ' + (PARTS[id].aka || '') + ' ' + name).toLowerCase().includes(s))); n += ids.length; return ids.length ? h('div', {}, h('h3', {}, name), h('ul', {}, ids.map(id => h('li', {}, h('button', { type: 'button', onclick: () => select(id), onmouseenter: () => setHot(id), onmouseleave: () => setHot(null) }, PARTS[id].n, PARTS[id].aka && h('small', {}, PARTS[id].aka)))))) : ''; })); if (!n) body.append(h('p', { class: 'none' }, 'No part with that name. Try "wheel" or "battery".')); };
  q.oninput = fill; fill(); kids(list, h('div', { class: 'find' }, icon('find'), q, h('button', { type: 'button', class: 'x', style: 'margin:0', 'aria-label': 'Close the list', onclick: closeList }, icon('x'))), ready && phone() && h('button', { type: 'button', class: 'way', onclick: () => tour(0) }, 'Show me around'), body, h('p', { class: 'end' }, 'UBFalcons, University of Birmingham Dubai. This is a design draft, not the final car.'));
  if (!card.hidden) closeCard(true); if (S.mode === 'strength') tests.hidden = true; if (S.mode === 'drive') eyes.hidden = true; list.hidden = false; $('#bList').setAttribute('aria-expanded', 'true'); sheet(); if (!touch) q.focus(); if (ready && (S.mode === 'look' || S.mode === 'apart')) { if (glass.on) seeThrough(null); S.moved = true; home(0.6); }
}
function closeList() { if (list.hidden) return; list.hidden = true; $('#bList').setAttribute('aria-expanded', 'false'); if (S.mode === 'strength') tests.hidden = false; if (S.mode === 'drive' && card.hidden) eyes.hidden = false; sheet(); if (!ready) return; setHot(null); if (!S.part && S.tour < 0 && S.mode !== 'drive') { S.moved = true; home(0.6); } }

// ------------------------------------------------------------------ modes
const MODES = [['look', 'Look around'], ['drive', 'Drive'], ['apart', 'Take apart'], ['strength', 'Strength']];
function setMode(m, quiet) {
  if (m === S.mode) { if (m === 'look') { closeCard(); S.moved = false; home(0.9); } return; }
  const old = S.mode; S.mode = m; if (old === 'drive') { drive.leave(); stage.scale(S.full || 1); lamps(); eyes.hidden = true; stage.poke(true); under(); } if (old === 'strength') { strength.group.visible = false; tests.hidden = true; if (!glass.on) glass.set(null); } if (!list.hidden && old !== m) { list.hidden = true; $('#bList').setAttribute('aria-expanded', 'false'); }
  if (!card.hidden) { S.part = null; S.tour = -1; card.hidden = true; } S.moved = false; setHot(null); for (const b of $('#modes').children) b.setAttribute('aria-pressed', b.dataset.m === m); tray.hidden = true; tray.className = 'block'; hint.classList.add('off');
  S.boomTo = m === 'apart' ? 0.85 : 0; if (m !== 'strength' && glass.on) seeThrough(null); if (S.boomTo !== S.boom) { S.boomFrom = S.boom; S.boomV = 1; S.boomT = 0; }
  if (m === 'drive') startDrive(); if (m === 'apart') apartTray(); if (m === 'strength') startStrength(); sheet(); setHash(m === 'look' ? '' : m); if (!quiet && m !== 'strength') home(1.1, m === 'apart' ? V3(0.72, 0.3, 0.72) : HOME);
}
function apartTray() { const r = h('input', { type: 'range', min: 0, max: 100, value: 85, 'aria-label': 'How far apart' }); r.oninput = () => { S.boomV = 0; S.boom = S.boomTo = r.value / 100; setBoom(); }; S.range = r; kids(tray, h('div', { class: 'slide' }, h('span', {}, 'Together'), r, h('span', {}, 'Apart'))); tray.classList.add('slim'); tray.hidden = false; }
function setBoom() { const b = S.boom; car.place(ease(b)); under(); stage.poke(true); }
function stepBoom(dt) { if (!S.boomV) return false; S.boomT += dt; const k = calm() ? 1 : clamp(S.boomT / (S.boomD || 1.15), 0, 1); S.boom = lerp(S.boomFrom, S.boomTo, k * k * (3 - 2 * k)); if (k >= 1) { S.boom = S.boomTo; S.boomV = 0; S.boomD = 0; } if (S.range && S.mode === 'apart') S.range.value = S.boom * 100; setBoom(); return true; }

function startStrength() {
  strength = strength || new Strength(stage); strength.arrowMat.color.set(stage.dark ? 0xf0f2f4 : 0x1c1c1c); strength.group.visible = true; seeThrough(u => FRAME.has(u.part) ? -1 : 0, 0.62); pickTest(S.test, true);
  kids(tray, h('div', { class: 'scale', 'aria-label': 'Colours from no push to the limit' }, h('span', {}, 'Easy'), h('i', { style: 'background:' + rampCss() }), h('span', {}, 'Limit')), h('button', { type: 'button', onclick: () => { strength.show(S.test); stage.poke(true); } }, 'Push again')); tray.classList.add('slim'); tray.hidden = false;
}
function pickTest(id, first) {
  S.test = id; strength.show(id); const t = TESTS.find(x => x.id === id), c = strength.c, col = new THREE.Color(), css = v => '#' + ramp(v, col).getHexString();
  kids(tests, h('div', { class: 'top' }, h('h2', {}, 'Strength tests'), h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => setMode('look') }, icon('x'))), h('p', { class: 'lead' }, `Two computer programs pushed the frame. The red line is the limit, ${LIMIT}. Every test stays under it.`),
    h('div', { class: 'rows' }, TESTS.map(x => {
      const v = Math.max(x.f, x.a), on = x.id === id, row = h('button', { type: 'button', class: 'test', 'aria-pressed': String(on), 'aria-label': `${x.n}, ${v} of ${LIMIT}`, onclick: () => pickTest(x.id) }, h('span', {}, x.n), h('span', { class: 'bar' }, h('i', { style: `width:${v / LIMIT * 100}%;background:${css(v)}` })), h('span', { class: 'num' }, v));
      return on ? [row, h('div', { class: 'more' }, h('p', { class: 'cell' }, t.t), h('dl', { class: 'two' }, [['Fusion', t.f], ['ANSYS', t.a], ['Limit', LIMIT]].map(([k, n]) => h('div', {}, h('dt', {}, k), h('dd', {}, n)))), h('p', { class: 'cell note' }, `The frame moves ${c.move} mm. You see it ${strength.f} times bigger.`))] : row;
    })), h('p', { class: 'cell note' }, 'The numbers are MPa. They say how hard the steel is pushed inside.'));
  tests.hidden = false; sheet(); if (!first) tests.querySelector('.more').scrollIntoView({ block: 'nearest' }); stage.poke(true);
  const DIR = { side: V3(0.7, 0.42, -0.75), front: V3(0.62, 0.45, 0.8), motor: V3(-0.6, 0.45, -0.85), corner: V3(0.75, 0.35, 0.8), brake_turn: V3(0.75, 0.35, 0.8), stop: V3(0.85, 0.3, 0.75), bump: V3(0.8, 0.28, 0.85), twist: V3(0.95, 0.25, 0.45) }[id].normalize();
  const go = d => fly({ tgt: V3(0, 0.36, 0), dir: DIR, dist: distFor(1.22, 0.66), again: () => go(0) }, d); go(first ? 1.1 : 0.9);
}

function startDrive() {
  S.full = stage.k; stage.scale(stage.k * 0.74); drive = drive || new Drive(stage, car); drive.setDark(stage.dark); drive.enter(); eyes.hidden = false; S.boomV = 0; if (S.boom) { S.boom = S.boomTo = 0; car.place(0); } under();
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Speed' }, ['Slow', 'Normal', 'Fast'].map((n, i) => h('button', { type: 'button', 'aria-pressed': String(i === drive.speed), onclick: e => { drive.speed = i; for (const b of seg.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); } }, n)));
  S.ui = { v: h('b', {}, '0'), lamp: h('i', { class: 'lamp w' }), is: h('span', {}, 'Getting ready'), stop: h('button', { type: 'button', class: 'stop', onclick: () => { drive.state === 'stop' ? drive.go() : drive.stop(); } }, 'Remote stop') };
  kids(tray, h('div', { class: 'kmh' }, S.ui.v, h('small', {}, 'km/h')), h('div', { class: 'is', role: 'status' }, S.ui.lamp, S.ui.is), seg, h('button', { type: 'button', onclick: () => drive.addBump() }, 'Bump'), S.ui.stop); tray.hidden = false;
}
let hudT = 0, seenN = -1;
function hud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.12; const u = S.ui, d = drive, st = d.state; u.v.textContent = Math.round(d.v * 3.6);
  const [cls, txt] = st === 'ready' ? ['w', 'Getting ready'] : st === 'drive' ? ['y', 'Driving itself'] : d.v > 0 ? ['b', 'Emergency stop'] : ['b', 'Stopped by remote']; if (u.is.textContent !== txt) { u.is.textContent = txt; u.lamp.className = 'lamp ' + cls; } const b = st === 'stop' ? 'Go again' : 'Remote stop'; if (u.stop.textContent !== b) { u.stop.textContent = b; u.stop.classList.toggle('stop', st !== 'stop'); }
  if (d.seen.length !== seenN) { seenN = d.seen.length; $('#eyes figcaption').replaceChildren(`What the car sees: ${seenN} cones`, h('small', {}, 'Blue is the left side, yellow is the right side.')); }
}
function lamps() {                                              // status and power lights on the car follow the driving
  const M = car.mats, t = performance.now() / 1000, on = S.mode === 'drive'; const st = on ? drive.state : 'off', f = (t * 3) % 1 < 0.5; const c = st === 'ready' ? [0xffb000, 2] : st === 'drive' ? [0xffb000, f ? 2.4 : 0.05] : st === 'stop' ? [0x1f7bff, f ? 2.2 : 0.05] : [0x1f7bff, 0.9];
  M.lampblue.emissive.set(c[0]); M.lampblue.color.set(on && st !== 'stop' ? 0x7a5400 : 0x1c4f9c); M.lampblue.emissiveIntensity = c[1]; const red = on && st !== 'stop'; M.lampgreen.emissive.set(red ? 0xff1a1a : 0x18d062); M.lampgreen.color.set(red ? 0x8c1010 : 0x18b45a); M.lampgreen.emissiveIntensity = red ? ((t * 3.5) % 1 < 0.5 ? 2.2 : 0.05) : 1.3;
}
function drawEyes() {
  if (eyes.hidden) return; const v = view.getBoundingClientRect(), c = $('#eyesBox'), r = c.getBoundingClientRect(); if (r.width < 4) return; const fresh = frame.i % 2 === 1 || drive.v === 0; stage.inset(drive.eye, r.left - v.left, r.top - v.top, r.width, r.height, fresh); if (!fresh) return; const k = Math.min(2, devicePixelRatio || 1), W = Math.round(r.width * k), H = Math.round(r.height * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const x = c.getContext('2d'); x.clearRect(0, 0, W, H); x.lineWidth = 1.6 * k; x.font = `600 ${12.5 * k}px "Barlow Condensed", Arial, sans-serif`; x.textBaseline = 'bottom'; drive.boxes().slice(0, 14).reverse().forEach((b, i, a) => { const X = b.x * W, Y = b.y * H, w = Math.max(3 * k, b.w * W), hh = Math.max(4 * k, b.h * H); x.strokeStyle = b.c; x.strokeRect(X, Y, w, hh); if (a.length - i <= 5) { const s = b.r.toFixed(1) + ' m', tw = x.measureText(s).width + 6 * k; x.fillStyle = b.c; x.fillRect(X - 0.8 * k, Y - 15 * k, tw, 15 * k); x.fillStyle = b.c === '#3aa0ea' ? '#fff' : '#111'; x.fillText(s, X + 2.4 * k, Y - 0.5 * k); } });
}

// ------------------------------------------------------------------ pointing and pressing
const ray = new THREE.Raycaster(); let ptr = null, hot = null, down = null, hoverAt = 0;
function hit(x, y) { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), stage.cam); const ms = []; for (const u of car.units) if (u.state) for (const m of u.meshes) if (!m.userData.decal) ms.push(m); const hs = ray.intersectObjects(ms, false); if (!hs.length) return null; if (glass.on) { const s = hs.find(o => o.object.userData.u.state === 1); if (s && S.part) return s.object.userData.u; } return hs[0].object.userData.u; }
function near(x, y) { let u = hit(x, y); if (u || !touch) return u; for (const r of [9, 17]) for (let i = 0; i < 8; i++) { u = hit(x + r * Math.cos(i * 0.785), y + r * Math.sin(i * 0.785)); if (u) return u; } return null; }
function setHot(t) { if (!ready) return;                                            // outline: a pressed unit or a part name from the list
  const id = t && (typeof t === 'string' ? t : t.part); if ((hot && hot.id) === (id || null)) return; hot = id ? { id } : null; canvas.classList.toggle('hot', !!id); stage.mark(id ? car.units.filter(u => u.part === id).flatMap(u => u.meshes.filter(m => !m.userData.decal)) : []); tip.hidden = !(id && typeof t !== 'string'); if (id) tip.textContent = PARTS[id].n;
}
function stressAt(x, y) { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), stage.cam); const o = ray.intersectObject(strength.mesh, false)[0]; return o ? strength.c.s[strength.own[o.face.a]] / 2 : null; }
function putTip(x, y) { const v = view.getBoundingClientRect(), w = tip.offsetWidth; tip.style.transform = `translate(${Math.min(v.width - w - 8, Math.max(8, x - v.left + 14))}px,${Math.max(8, y - v.top - 40)}px)`; }
function hover(now) {
  if (!ptr || down || flight || S.boomV || now - hoverAt < 45) return; hoverAt = now; const p = ptr; ptr = null; if (S.mode === 'strength') { const s = stressAt(p.x, p.y); tip.hidden = s == null; if (s != null) { tip.textContent = `${Math.round(s)} of ${LIMIT}`; putTip(p.x, p.y); } return; }
  setHot(S.mode === 'drive' && drive.v > 0 ? null : hit(p.x, p.y)); if (hot) putTip(p.x, p.y);
}
function pointers() {
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, multi: !!down }; hint.classList.add('off'); });
  addEventListener('pointermove', e => { if (down) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > (touch ? 10 : 5)) { down.moved = true; if (hot) setHot(null); } } else if (e.pointerType !== 'touch') { if (e.target === canvas) ptr = { x: e.clientX, y: e.clientY }; else if (hot && !list.contains(e.target)) setHot(null); else if (S.mode === 'strength') tip.hidden = true; } });
  addEventListener('pointerup', e => { const d = down; down = null; if (!d || d.moved || d.multi || d.id !== e.pointerId || e.target !== canvas || performance.now() - d.t > 600) return; if (S.mode === 'strength') { const s = stressAt(e.clientX, e.clientY); tip.hidden = s == null; if (s != null) { tip.textContent = `${Math.round(s)} of ${LIMIT}`; putTip(e.clientX, e.clientY); } return; } const u = near(e.clientX, e.clientY); if (u) { setHot(null); select(u.part, { side: u.side, nice: false, dur: 0.95 }); } else if (S.part) closeCard(); }); addEventListener('pointercancel', () => { down = null; });
  stage.ctl.addEventListener('start', () => { flight = null; S.moved = true; }); stage.ctl.addEventListener('change', () => { const t = stage.ctl.target, k = Math.hypot(t.x, t.z), m = 1.6; if (k > m) { t.x *= m / k; t.z *= m / k; } t.y = clamp(t.y, 0, 1.9); });
  canvas.addEventListener('keydown', e => { const a = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.14], ArrowDown: [0, 0.14] }[e.key], z = { '+': 0.85, '=': 0.85, '-': 1.18 }[e.key]; if (!a && !z) return; e.preventDefault(); const c = stage.ctl, o = stage.cam.position.clone().sub(c.target), s = new THREE.Spherical().setFromVector3(o); if (a) { s.theta += a[0]; s.phi = clamp(s.phi + a[1], 0.12, 1.53); } const t = c.target.clone(); fly({ tgt: t, dir: V3().setFromSpherical(s), dist: clamp(s.radius * (z || 1), 0.35, 9) }, 0.3); S.moved = true; });
}

// ------------------------------------------------------------------ look, chat, start
function setDark(d) { root.dataset.theme = d ? 'dark' : 'light'; mem.set('look', d ? 'dark' : 'light'); $('meta[name=theme-color]').content = d ? '#17191c' : '#eef0f1'; const b = $('#bTheme'); b.replaceChildren(icon(d ? 'sun' : 'moon')); b.setAttribute('aria-label', d ? 'Switch to the light look' : 'Switch to the dark look'); if (!stage) return; stage.setTheme(d); floor.setDark(d); glass.setDark(d); drive?.setDark(d); if (strength) strength.arrowMat.color.set(d ? 0xf0f2f4 : 0x1c1c1c); if (stage.scene.fog) stage.scene.fog.color.copy(stage.bg); under(); stage.poke(true); }
let back = null; function openChat() { if (innerWidth > 980) { return; } back = document.activeElement; chatEl.classList.add('open'); if (!touch) $('#ask').focus(); } function closeChat() { chatEl.classList.remove('open'); back?.focus?.(); }
function frame(now) {
  requestAnimationFrame(frame); const mv0 = frame.mv, raw = (now - (frame.last || now)) / 1000, dt = Math.min(0.06, raw); frame.last = now; frame.i = (frame.i || 0) + 1;
  let mv = stepFlight(dt); mv = stepFade(dt) || mv; mv = stepBoom(dt) || mv; const dr = S.mode === 'drive'; if (dr) { const st = drive.state === 'stop' && drive.v === 0 && Math.abs(drive.bd[1]) < 2e-3 && Math.abs(drive.bd[0]) < 1e-3; if (!st) { drive.step(dt); mv = true; stage.shadowDirty = frame.i % 2 === 0; } hud(dt); lamps(); if (st && frame.i % 10 === 0) stage.dirty = true; } if (S.mode === 'strength' && strength.step(dt)) { mv = true; stage.shadowDirty = true; }
  hover(now); const drew = stage.tick(mv); if (dr && drew) drawEyes();
  // keep it smooth: a smaller picture while things move, full size again when they rest
  if (raw > 0 && raw < 1.5 && document.visibilityState === 'visible' && frame.i > 12 && stage.n === 0 && mv0) {
    S.ms = (S.ms || 20) * 0.88 + Math.min(raw, 0.4) * 120; S.cnt = (S.cnt || 0) + 1; if (S.ms > 27 && S.cnt > 9) { S.cnt = 0; if (stage.mv > 0.62) stage.setMoving(Math.max(0.62, stage.mv * (S.ms > 45 ? 0.72 : 0.86))); else if (S.ms > 60 && stage.k > 0.5) stage.scale(Math.max(0.5, stage.k * 0.8)); } else if (S.ms < 17.4 && S.cnt > 90 && stage.mv < 1) { S.cnt = 0; stage.setMoving(Math.min(1, stage.mv * 1.12)); }
  } frame.mv = stage.n === 0;
}
const clock = []; const tick = n => clock.push([n, Math.round(performance.now())]);
async function start() {
  tick('script');
  for (const [m, n] of MODES) $('#modes').append(h('button', { type: 'button', 'data-m': m, 'aria-pressed': String(m === 'look'), onclick: () => setMode(m) }, icon(m), h('span', {}, n)));
  chat = new Chat({ log: $('#log'), form: $('#askForm'), input: $('#ask'), sugg: $('#sugg'), state: $('#aiState'), context: () => S.part || '', onPart: (id, auto) => { if (innerWidth <= 980) { if (auto) return false; closeChat(); } select(id); return true; } });
  $('#bTheme').onclick = () => setDark(root.dataset.theme !== 'dark'); $('#bList').onclick = () => list.hidden ? openList() : closeList(); $('#bTour').onclick = () => tour(0); $('#bAsk').onclick = openChat; $('#bChatX').onclick = closeChat; addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (chatEl.classList.contains('open')) closeChat(); else if (!list.hidden) closeList(); else if (!card.hidden) closeCard(); });
  hint.textContent = touch ? 'Drag to turn. Press a part.' : 'Drag to turn. Scroll to zoom. Press a part to see what it does.'; const dark = root.dataset.theme === 'dark'; setDark(dark);
  await Promise.race([Promise.all(['800 20px "Barlow Condensed"', '600 20px "Barlow Condensed"', '400 16px "Barlow"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => { }); await new Promise(r => setTimeout(r, 30));
  tick('fonts'); try { const q = new URLSearchParams(location.search); stage = new Stage(canvas, { low, dark, scale: +q.get('k') || 1, keep: q.has('keep'), samples: +q.get('n') || 0, light: small || low, ds: q.has('ds') ? q.get('ds') !== '0' : direct }); } catch (e) { console.error(e); $('#wait').classList.add('no'); $('#wait').replaceChildren(h('p', { style: 'max-width:22em;padding:0 20px;text-align:center;line-height:1.35' }, 'This browser cannot show the 3D car. You can still open the list of parts and ask questions.')); $('#wait').style.zIndex = 1; $('#dock').hidden = $('#bTour').hidden = canvas.hidden = true; return; }
  tick('light'); const lettering = makeTextures(); tick('letters'); car = buildCar(DATA, lettering, low); tick('car'); stage.scene.add(car.root); floor = buildFloor(DATA, dark); stage.scene.add(floor.group); glass = new Glass(car); glass.setDark(dark); stage.key.layers.enable(1); stage.amb.layers.enable(1); lamps(); pointers();
  new ResizeObserver(() => { stage.resize(); const f = S.frame; if (!S.moved && f && !flight) f(); else { const r = free(); stage.shift(r.cx, r.cy); } }).observe(view); stage.resize(); const at = location.hash.slice(1); ready = true; stage.cam.position.copy(HOME.clone().multiplyScalar(4)); stage.ctl.target.set(0, 0.36, 0); home(0); stepFlight(1);
  if (!at && !calm()) { S.boom = 0.8; S.boomFrom = 0.8; S.boomTo = 0; S.boomT = -0.35; S.boomD = 1.7; S.boomV = 1; setBoom(); const d = distFor(1.7, 0.95); stage.cam.position.copy(V3(0.4, 0.34, 0.86).normalize().multiplyScalar(d)).add(stage.ctl.target); home(2); }
  tick('floor'); await stage.ready(); tick('paints'); stage.live(); stage.poke(true); tick('first picture'); await new Promise(r => requestAnimationFrame(r)); requestAnimationFrame(t => { frame(t); $('#wait').classList.add('off'); setTimeout(() => $('#wait').remove(), 700); }); if (PARTS[at]) select(at, { dur: 0 }); else if (at === 'tour') tour(0); else if (MODES.some(m => m[0] === at) && at !== 'look') setMode(at);
  canvas.addEventListener('webglcontextrestored', () => { stage.setTheme(stage.dark); stage.resize(); });
  addEventListener('hashchange', () => { const a = location.hash.slice(1); if (PARTS[a] && a !== S.part) select(a); });
  window.falcons = { clock, S, stage, car, glass, hit, select, setMode, tour, chat, free, get drive() { return drive; }, get strength() { return strength; }, busy: () => !!(flight || fade || S.boomV), frame };
}
start();
