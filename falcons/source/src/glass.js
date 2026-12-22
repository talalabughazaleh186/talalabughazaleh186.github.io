// Turns everything except the chosen parts into thin glass, so you can see the part inside the car.
import * as THREE from 'three';
const VS = '#include <common>\nvarying vec3 vN;varying vec3 vV;void main(){\n#include <beginnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\nvN=normalize(transformedNormal);vV=-mvPosition.xyz;}';
const FS = 'uniform vec3 col;uniform vec3 glass;uniform float k;uniform float g;varying vec3 vN;varying vec3 vV;void main(){float f=pow(clamp(1.-abs(dot(normalize(vN),normalize(vV))),0.,1.),3.2);float a=mix((.010+.34*f)*g,.96,k);gl_FragColor=vec4(mix(glass,col,.22+.78*k),a);}';
export class Glass {
  constructor(car) { this.car = car; this.k = { value: 0 }; this.g = { value: 1 }; this.col = { value: new THREE.Color(0x5d7486) }; this.map = new Map(); this.on = false; for (const u of car.units) for (const m of u.meshes) { m.userData.mat = m.material; m.userData.cast = m.castShadow; } }
  mat(m) { let q = this.map.get(m); if (!q) { q = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { col: { value: m.color.clone() }, glass: this.col, k: this.k, g: this.g }, transparent: true, depthWrite: false, toneMapped: false }); this.map.set(m, q); } return q; }
  set(keep) {                                                   // keep: function(unit) -> stays solid; null = all solid
    this.on = !!keep; this.keep = keep;
    for (const u of this.car.units) { const solid = !keep || keep(u); u.glass = !solid; for (const m of u.meshes) { if (m.userData.decal) m.visible = solid; else { m.material = solid ? m.userData.mat : this.mat(m.userData.mat); m.castShadow = solid && m.userData.cast; } } }
  }
  setDark(d) { this.col.value.set(d ? 0x9db7ca : 0x5d7486); }
}
