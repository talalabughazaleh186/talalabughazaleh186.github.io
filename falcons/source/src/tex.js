// Lettering drawn in the browser: tyre sides, team name on the rear plate, battery sign.
import * as THREE from 'three';
const RED = '#e4000f', BLUE = '#2484c6';
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const mat = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.75, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false, ...o }); };
export function makeTextures() {
  const out = {};
  { // tyre side, unrolled: u goes round, v from the outside to the inside
    const [c, x] = cv(4096, 256); x.textBaseline = 'middle'; x.fillStyle = '#f4f4f4'; const put = (s, u, size, col, sp = 6) => { x.font = `800 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`; x.letterSpacing = sp + 'px'; x.textAlign = 'center'; x.fillStyle = col; x.save(); x.translate(u * 4096, 122); x.rotate(Math.PI); x.fillText(s, 0, 0); x.restore(); };
    for (const o of [0, 0.5]) { put('UBFALCONS', 0.13 + o, 190, '#f3f3f3', 10); put('18.0 x 6.0-10', 0.375 + o, 104, '#d9dadb', 8); }
    out.tyretext = mat(c, { roughness: 0.85 }); out.tyretext.map.wrapS = THREE.RepeatWrapping;
  }
  { const [c, x] = cv(1400, 280); x.textBaseline = 'middle'; x.font = '800 250px "Barlow Condensed", "Arial Narrow", sans-serif'; x.letterSpacing = '6px'; const a = x.measureText('UB').width, b = x.measureText('FALCONS').width, s = (1400 - a - b) / 2; x.fillStyle = RED; x.fillText('UB', s, 150); x.fillStyle = BLUE; x.fillText('FALCONS', s + a, 150); out.word = mat(c, { roughness: 0.5 }); }
  { const [c, x] = cv(600, 800); x.fillStyle = '#ffd400'; x.strokeStyle = '#111'; x.lineWidth = 22; x.lineJoin = 'round'; x.beginPath(); x.moveTo(300, 60); x.lineTo(550, 490); x.lineTo(50, 490); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#111'; x.beginPath(); for (const [i, p] of [[322, 170], [232, 340], [296, 340], [262, 452], [372, 288], [304, 288]].entries()) i ? x.lineTo(...p) : x.moveTo(...p); x.closePath(); x.fill(); x.fillStyle = '#17191c'; x.textAlign = 'center'; x.font = '800 190px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillText('51.2 V', 300, 700); out.volt = mat(c, { roughness: 0.6 }); }
  return out;
}
