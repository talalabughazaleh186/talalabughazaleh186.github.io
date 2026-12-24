import * as THREE from 'three';
const P = o => new THREE.MeshPhysicalMaterial(o), S = o => new THREE.MeshStandardMaterial(o);
const coat = color => P({ color, roughness: 0.4, metalness: 0, specularIntensity: 0.4, clearcoat: 0.75, clearcoatRoughness: 0.07 });      // paint of the body
export function makeMats() {
  const all = {
    red: P({ color: 0xd8101f, roughness: 0.42, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.14 }),
    navy: P({ color: 0x16283d, roughness: 0.4, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.14 }),
    blue: P({ color: 0x1f7fc4, roughness: 0.42, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.14 }),
    graphite: P({ color: 0x33373c, roughness: 0.5, metalness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.35 }),
    black: S({ color: 0x17191c, roughness: 0.55, metalness: 0.25 }),
    alu: S({ color: 0xcfd3d7, roughness: 0.34, metalness: 1 }),
    sheet: S({ color: 0xb9bec4, roughness: 0.48, metalness: 0.95 }),
    zinc: S({ color: 0xe2e5e8, roughness: 0.22, metalness: 1 }),
    steel: S({ color: 0x8a9097, roughness: 0.36, metalness: 1 }),
    disc: S({ color: 0x9aa0a6, roughness: 0.3, metalness: 1 }),
    gold: S({ color: 0xc9a24a, roughness: 0.3, metalness: 1 }),
    rubber: P({ color: 0x212224, roughness: 0.86, metalness: 0, sheen: 0.35, sheenRoughness: 0.55, sheenColor: 0x9aa0a6 }),
    boot: S({ color: 0x141517, roughness: 0.75, metalness: 0 }),
    rim: P({ color: 0x868d94, roughness: 0.34, metalness: 0.9, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    caliper: P({ color: 0xd8101f, roughness: 0.36, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1 }),
    orange: S({ color: 0xff7a1a, roughness: 0.5, metalness: 0 }),
    battery: P({ color: 0x2c3036, roughness: 0.5, metalness: 0.2, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    lid: P({ color: 0xff7d1f, roughness: 0.44, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.22 }),
    cell: P({ color: 0x2484c6, roughness: 0.38, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.25 }),
    green: S({ color: 0x1d8a4a, roughness: 0.6, metalness: 0 }),
    lens: P({ color: 0x05070a, roughness: 0.06, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02 }),
    lampblue: S({ color: 0x1c6cff, emissive: 0x1f7bff, emissiveIntensity: 1.7, roughness: 0.35 }),
    lampgreen: S({ color: 0x18b45a, emissive: 0x18d062, emissiveIntensity: 1.3, roughness: 0.35 }),
    white: S({ color: 0xf2f3f4, roughness: 0.5, metalness: 0 }),
    shell: coat(0xd6dbdf), coatnavy: coat(0x122338), coatred: coat(0xd10f1d), coatblue: coat(0x1b78bd), ink: coat(0x0b0c0e),
    inside: S({ color: 0x1b1e22, roughness: 0.8, metalness: 0.05 }),
    guard: S({ color: 0x70767d, roughness: 0.42, metalness: 0.95 })
  };
  for (const m of Object.values(all)) m.shadowSide = THREE.DoubleSide;                // no light creeping in where things touch
  return all;
}
