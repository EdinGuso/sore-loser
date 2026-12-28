import * as THREE from 'three';

/** Shapes and materials that characters and guns are put together from. */
export const sphere = new THREE.SphereGeometry(1, 28, 20);
export const small = new THREE.SphereGeometry(1, 12, 8);
export const cone = new THREE.ConeGeometry(1, 1, 10);
export const tube = new THREE.CylinderGeometry(1, 1, 1, 14);
export const std = (color: THREE.ColorRepresentation, emissive = 0, rough = 0.55): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, emissive: color, emissiveIntensity: emissive });
export const WHITE = std(0xffffff, 0.15), BLACK = std(0x15101f), METAL = std(0x3a3450, 0.05, 0.35);

export function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, s: [number, number, number], p: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(...s);
  m.position.set(...p);
  m.castShadow = true;
  parent.add(m);
  return m;
}
