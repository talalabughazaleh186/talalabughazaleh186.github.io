// Renderer, light, floor and a picture that gets cleaner while the camera rests (soft shadows, contact shading, smooth edges).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { shown } from './util.js';
import SHADE from './data/shade.png';

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

function studio(dark) {                                       // room that the paint and metal reflect
  const s = new THREE.Scene(), g = (w, h, c, k, p, t) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(...(t || [0, 0.4, 0])); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(12, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(dark ? 0x2a2f35 : 0xc4cacf) }, b: { value: new THREE.Color(dark ? 0x15181b : 0x8d949a) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a;uniform vec3 b;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.35,.55,p.y)),1.);}' })));
  const k = dark ? 0.75 : 1;
  g(7, 3.2, 0xffffff, 7 * k, [0.5, 6, 0]); g(1.1, 6, 0xffffff, 7 * k, [5.2, 2.6, 4.2]); g(1.1, 6, 0xffffff, 5 * k, [-5.6, 2.6, 3.4]); g(5.5, 0.7, 0xffffff, 6 * k, [0, 2.4, -6]); g(0.8, 4, 0xeaf4ff, 4 * k, [-4.5, 2.2, -4.6]); g(9, 9, dark ? 0x202428 : 0xdadfe3, dark ? 0.5 : 0.9, [0, -2.5, 0]);
  return s;
}

export class Stage {
  constructor(canvas, opt = {}) {
    this.canvas = canvas; this.low = !!opt.low; this.dark = !!opt.dark; this.k = opt.scale || 1; this.ao = true; this.light = !!opt.light; this.mv = this.light ? 0.7 : 0.9;
    const at = { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep, desynchronized: !!opt.ds }, context = canvas.getContext('webgl2', at); if (!context) throw new Error('This browser has no WebGL2'); const r = this.r = new THREE.WebGLRenderer({ canvas, context, ...at });
    r.toneMapping = THREE.NoToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(27, 1, 0.05, 60);
    const key = this.key = new THREE.DirectionalLight(0xffffff, 2.3); this.keyPos = new THREE.Vector3(1.7, 4.6, 2.3); key.position.copy(this.keyPos); key.castShadow = true; const s = key.shadow; s.mapSize.set(this.low ? 1024 : 2048, this.low ? 1024 : 2048); Object.assign(s.camera, { left: -1.75, right: 1.75, top: 1.6, bottom: -1.6, near: 0.5, far: 11 }); s.radius = 3; s.bias = -0.0005; s.normalBias = 0.009; this.scene.add(key, key.target); key.target.position.set(0, 0.25, 0);
    const amb = this.amb = new THREE.DirectionalLight(0xffffff, 1); amb.castShadow = true; amb.shadow.mapSize.copy(s.mapSize); Object.assign(amb.shadow.camera, { left: -1.9, right: 1.9, top: 1.9, bottom: -1.9, near: 0.5, far: 11 }); amb.shadow.radius = 1.6; amb.shadow.bias = -0.0012; amb.shadow.normalBias = 0.007; amb.visible = false; this.scene.add(amb, amb.target); amb.target.position.set(0, 0.35, 0);
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.2 })); this.floor.receiveShadow = true; this.floor.userData.floor = true; this.scene.add(this.floor);
    this.aoMat = new THREE.ShaderMaterial({ lights: true, uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.lights), side: THREE.DoubleSide, toneMapped: false,
      vertexShader: '#include <common>\n#include <batching_pars_vertex>\n#include <shadowmap_pars_vertex>\nvarying vec3 vN;void main(){\n#include <batching_vertex>\n#include <beginnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\n#include <worldpos_vertex>\n#include <shadowmap_vertex>\nvN=normalize(transformedNormal);}',
      fragmentShader: '#include <common>\n#include <packing>\n#include <bsdfs>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\nvarying vec3 vN;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float d=pow(max(dot(n,directionalLights[0].direction),0.),1.5);gl_FragColor=vec4(d*getShadowMask(),d,0.,1.);}' });
    this.white = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const quad = f => { const m = new THREE.ShaderMaterial({ uniforms: f.u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: f.f, depthTest: false, depthWrite: false, toneMapped: !!f.tone }); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); return { m, s }; }; this.qcam = new THREE.Camera();
    this.mixQ = quad({ u: { a: { value: null }, b: { value: null }, k: { value: 1 } }, f: 'varying vec2 v;uniform sampler2D a;uniform sampler2D b;uniform float k;void main(){vec4 q=texture2D(b,v);if(any(isnan(q))||any(isinf(q)))q=vec4(0.,0.,0.,1.);gl_FragColor=k>.999?q:mix(texture2D(a,v),q,k);}' });
    this.outQ = quad({ tone: true, u: { c: { value: null }, o: { value: null }, k: { value: null }, s: { value: 0 }, px: { value: new THREE.Vector2() }, hc: { value: new THREE.Color(0x2484c6) }, hs: { value: 0 } }, f: 'varying vec2 v;uniform sampler2D c;uniform sampler2D o;uniform sampler2D k;uniform float s;uniform vec2 px;uniform vec3 hc;uniform float hs;void main(){vec4 t=texture2D(c,v);if(s>0.){vec2 q=texture2D(o,v).rg;float a=q.g>.0005?clamp(q.r/q.g,0.,1.):1.;t.rgb*=mix(1.,.12+.88*a,s);}gl_FragColor=vec4(t.rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\nif(hs>0.){float m=texture2D(k,v).r,e=0.;for(int i=0;i<12;i++){float a=float(i)*.5236;e=max(e,texture2D(k,v+vec2(cos(a),sin(a))*px).r);}gl_FragColor.rgb=mix(gl_FragColor.rgb,hc,clamp(e-m,0.,1.)*hs);gl_FragColor.rgb=mix(gl_FragColor.rgb,hc,m*.10*hs);}}' });
    this.ctl = new OrbitControls(this.cam, canvas); Object.assign(this.ctl, { enableDamping: true, dampingFactor: 0.09, minDistance: 0.3, maxDistance: 13, maxPolarAngle: Math.PI * 0.497, rotateSpeed: 0.75, zoomSpeed: 0.8, panSpeed: 0.7 }); this.ctl.addEventListener('change', () => { this.dirty = true; this.n = 0; });
    this.max = opt.samples ? opt.samples * 2 : this.low ? 80 : 200; this.secs = opt.samples ? 1e9 : 8; this.n = 0; this.wait = 0; this.dirty = true; this.shadowDirty = true; this.marks = []; this.maskDirty = false; this.off = [0, 0]; this.setTheme(this.dark); this.setupFloor(); this.resize();
  }
  setTheme(dark) {
    this.dark = dark; const pm = new THREE.PMREMGenerator(this.r), old = this.scene.environment; this.scene.environment = pm.fromScene(studio(dark), 0.02).texture; if (old) old.dispose(); pm.dispose();
    this.scene.environmentIntensity = dark ? 0.95 : 0.88; this.bg = shown(dark ? 0x17191c : 0xeef0f1); this.scene.background = this.bg; this.floor.material.opacity = dark ? 0.42 : 0.2; this.key.intensity = dark ? 1.9 : 2.2; if (this.blob) this.blob.material.uniforms.k.value = dark ? 1 : 0.8; this.outQ.m.uniforms.hc.value.set(dark ? 0x5db4ef : 0x1777bd).convertLinearToSRGB(); this.poke();
  }
  resize() {
    const el = this.canvas.parentElement, w = Math.max(2, el.clientWidth), h = Math.max(2, el.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, this.low ? 2.5 : 2, Math.sqrt((this.low ? 1.7e6 : 4.2e6) / (w * h))) * this.k; this.w = w; this.h = h; this.dpr = dpr; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.applyShift(0, 0);
    for (const k of ['rs', 'ra', 'rb', 'oa', 'ob', 'rm']) { this[k]?.dispose(); this[k] = null; } const W = Math.round(w * dpr), H = Math.round(h * dpr), rt = (d, f = THREE.RGBAFormat) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: f, depthBuffer: d, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); this.setMoving(this.mv, true); this.rs = rt(true); this.ra = rt(false); this.rb = rt(false); this.oa = rt(false, THREE.RGFormat); this.ob = rt(false, THREE.RGFormat); this.outQ.m.uniforms.px.value.set(2.1 * dpr / W, 2.1 * dpr / H); this.maskDirty = true; this.poke();
  }
  setMoving(k, force) { if (!force && Math.abs(k - this.mv) < 0.03) return; this.mv = k; this.rl?.dispose(); const W = Math.round(this.w * this.dpr * k), H = Math.round(this.h * this.dpr * k); this.rl = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.light ? 2 : 4, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); this.dirty = true; }   // size of the picture while things move
  scale(k) { this.k = k; this.resize(); }                     // smaller picture for slow machines
  async ready() { const r = this.r; r.setRenderTarget(this.rl); try { await Promise.race([r.compileAsync(this.scene, this.cam), new Promise(k => setTimeout(k, 9000))]); } catch { } r.setRenderTarget(null); }   // get all paints ready before anything moves
  poke(shadow) { this.dirty = true; this.n = 0; if (shadow) this.shadowDirty = true; }
  shift(x, y = 0) { this.off = [x, y]; this.applyShift(0, 0); this.poke(); }           // moves the picture so the car sits beside a panel
  applyShift(jx, jy) { this.cam.setViewOffset(this.w, this.h, -this.off[0] + jx / this.dpr, -this.off[1] + jy / this.dpr, this.w, this.h); }
  mark(list) { this.marks = list; this.maskDirty = true; this.reshow = true; }          // things that get an outline
  drawMask() {
    const r = this.r, bg = this.scene.background, env = this.scene.environment; this.maskDirty = false; this.outQ.m.uniforms.hs.value = this.marks.length ? 1 : 0; if (!this.marks.length) return; this.rm ||= new THREE.WebGLRenderTarget(this.ra.width, this.ra.height, { samples: 4, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
    const keep = new Set(this.marks), was = []; this.scene.traverse(o => { if (o.isMesh || o.isInstancedMesh) { was.push([o, o.layers.mask, o.visible]); const k = keep.has(o); o.layers.set(k ? 0 : 5); if (k) o.visible = true; } }); this.scene.background = null; this.scene.environment = null; r.setClearColor(0, 1); this.scene.overrideMaterial = this.white; this.applyShift(0, 0); r.setRenderTarget(this.rm); r.clear(); r.render(this.scene, this.cam); this.scene.overrideMaterial = null; this.scene.background = bg; this.scene.environment = env; for (const [o, m, v] of was) { o.layers.mask = m; o.visible = v; }
  }
  out(c, s) { const r = this.r, u = this.outQ.m.uniforms; if (this.maskDirty) this.drawMask(); u.c.value = c.texture; u.o.value = this.oa.texture; u.k.value = this.rm ? this.rm.texture : null; u.s.value = s; r.setRenderTarget(null); r.toneMapping = THREE.NeutralToneMapping; r.render(this.outQ.s, this.qcam); r.toneMapping = THREE.NoToneMapping; }
  live() {                                                    // one normal frame
    const r = this.r; this.key.position.copy(this.keyPos); this.key.shadow.radius = 3; if (this.shadowDirty) { r.shadowMap.needsUpdate = true; this.shadowDirty = false; } this.applyShift(0, 0); r.setRenderTarget(this.rl); r.render(this.scene, this.cam); if (this.marks.length) this.maskDirty = true; this.out(this.rl, 0); this.dirty = false; this.reshow = false;
  }
  aoPass(i, target, cam) {                                    // light from a random side, count how often each spot is reached
    const r = this.r, bg = this.scene.background, u = halton(i, 2) * 2 - 1, p = halton(i, 3) * Math.PI * 2, s = Math.sqrt(1 - u * u), y = u * 0.62 + 0.38; this.amb.position.set(Math.cos(p) * s * 5, 0.35 + y * 5, Math.sin(p) * s * 5); this.key.visible = false; this.amb.visible = true; const hid = []; this.scene.traverseVisible(o => { if (o.isMesh && (o.userData.noAO || (o.material.transparent && !o.userData.floor))) hid.push(o); }); hid.push(this.floor); hid.forEach(o => o.visible = false);
    this.scene.overrideMaterial = this.aoMat; this.scene.background = null; r.setClearColor(0xffff00, 1); r.shadowMap.needsUpdate = true; r.setRenderTarget(target); r.clear(); r.render(this.scene, cam); this.scene.overrideMaterial = null; this.scene.background = bg; hid.forEach(o => o.visible = true); this.key.visible = true; this.amb.visible = false; this.shadowDirty = true;
  }
  setupFloor() {                                               // contact shade under the car, worked out once with 3,000 lights and stored as a small picture
    const S = 1.95, t = new THREE.TextureLoader().load(SHADE, () => { this.blob.visible = true; this.poke(); }); t.colorSpace = THREE.NoColorSpace; t.flipY = false; const m = this.blob = new THREE.Mesh(new THREE.PlaneGeometry(2 * S, 2 * S).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { t: { value: t }, k: { value: this.dark ? 1 : 0.8 } }, vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D t;uniform float k;void main(){float a=texture2D(t,vec2(.5+v.x/${(2 * S).toFixed(3)},.5+v.y/${(2 * S).toFixed(3)})).r;float e=smoothstep(1.,.78,max(abs(v.x),abs(v.y))/${S.toFixed(3)});gl_FragColor=vec4(.02,.03,.045,(1.-a)*k*e);}` })); m.position.y = 0.0003; m.userData.noAO = true; m.visible = false; this.scene.add(m);
  }
  refine() {                                                  // one more step of the still picture: colours and contact shade take turns
    const r = this.r, i = (this.n >> 1) + 1; if (!this.n) this.t0 = performance.now(); this.applyShift(halton(i, 2) - 0.5, halton(i, 3) - 0.5);
    if (this.n % 2 === 0) { const a = halton(i, 5) * Math.PI * 2, q = Math.sqrt(halton(i, 7)) * 0.34; this.key.position.set(this.keyPos.x + Math.cos(a) * q, this.keyPos.y + Math.sin(a) * q * 0.4, this.keyPos.z + Math.sin(a) * q); this.key.shadow.radius = 1.5; r.shadowMap.needsUpdate = true; r.setRenderTarget(this.rs); r.render(this.scene, this.cam); this.acc('ra', 'rb', i); }
    else { this.aoPass(i, this.rs, this.cam); this.acc('oa', 'ob', i); }
    this.n++; this.still(); this.shadowDirty = true;
  }
  still() { const c = (this.n + 1) >> 1, a = this.n >> 1; if (c < 6) this.out(this.rl, 0); else this.out(this.ra, Math.min(1, Math.max(0, a - 3) / 9)); }   // keep the moving picture until the still one is smooth
  acc(a, b, i) { const u = this.mixQ.m.uniforms, r = this.r; u.a.value = this[a].texture; u.b.value = this.rs.texture; u.k.value = 1 / i; r.setRenderTarget(this[b]); r.render(this.mixQ.s, this.qcam); [this[a], this[b]] = [this[b], this[a]]; }
  inset(cam, x, y, w, h, fresh = true) {                      // CSS pixels from the top left of the canvas; fresh = false shows the last one again
    const r = this.r, W = Math.round(w * this.dpr), H = Math.round(h * this.dpr); if (!this.ri || this.ri.width !== W || this.ri.height !== H) { this.ri?.dispose(); this.ri = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); fresh = true; }
    if (fresh) { const auto = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.ri); r.render(this.scene, cam); r.shadowMap.needsUpdate = auto; } const u = this.outQ.m.uniforms, hs = u.hs.value; u.c.value = this.ri.texture; u.s.value = 0; u.hs.value = 0; r.setRenderTarget(null); r.setViewport(x, this.h - y - h, w, h); r.toneMapping = THREE.NeutralToneMapping; r.autoClear = false; r.render(this.outQ.s, this.qcam); r.autoClear = true; r.toneMapping = THREE.NoToneMapping; r.setViewport(0, 0, this.w, this.h); u.hs.value = hs;
  }
  tick(moving) {
    this.ctl.update(); if (moving || this.dirty) { this.live(); this.wait = 4; return true; } if (this.wait > 0) { this.wait--; if (this.reshow) this.live(); return true; }
    if (this.n < this.max && !(this.n > 30 && performance.now() - this.t0 > this.secs * 1000)) { this.refine(); return true; } this.n = this.max; if (this.reshow) { this.reshow = false; this.still(); return true; } return false;
  }
}
