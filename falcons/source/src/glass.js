// Turns everything except the chosen parts into thin glass, so you can see the part inside the car.
import * as THREE from 'three';
const VS = '#include <common>\nvarying vec3 vN;varying vec3 vV;void main(){\n#include <beginnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\nvN=normalize(transformedNormal);vV=-mvPosition.xyz;}';
const FS = 'uniform vec3 col;uniform vec3 glass;uniform float k;uniform float g;varying vec3 vN;varying vec3 vV;void main(){float f=pow(clamp(1.-abs(dot(normalize(vN),normalize(vV))),0.,1.),3.2);float a=mix((.010+.34*f)*g,.96,k);gl_FragColor=vec4(mix(glass,col,.22+.78*k),a);}';
export class Glass {
  constructor(car) { this.car = car; this.k = { value: 0 }; this.g = { value: 1 }; this.col = { value: new THREE.Color(0x5d7486) }; this.map = new Map(); this.on = false; this.keep = null; this.body = true; for (const u of car.units) for (const m of u.meshes) if (m.userData.slot) m.material = this.mat(m.userData.mat); }
  mat(m) { let q = this.map.get(m); if (!q) { q = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { col: { value: m.color.clone() }, glass: this.col, k: this.k, g: this.g }, transparent: true, depthWrite: false, toneMapped: false }); this.map.set(m, q); } return q; }
  set(keep) {                                                   // keep: function(unit) -> 1 or true stays solid, 0 or false turns to glass, -1 is hidden; null = all solid. With the body off its panels stay hidden, unless one of them is the chosen part
    this.on = !!keep; this.keep = keep; const f = m => this.mat(m); for (const u of this.car.units) { let k = keep ? +keep(u) : 1; if (u.body && !this.body && !(keep && k > 0)) k = -1; this.car.show(u, k < 0 ? 0 : k ? 1 : 2, f); }
  }
  setDark(d) { this.col.value.set(d ? 0x9db7ca : 0x5d7486); }
}
