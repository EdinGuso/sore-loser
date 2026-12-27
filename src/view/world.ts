import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ARENAS } from '../sim/arenas.ts';
import { FALL } from '../sim/config.ts';
import type { V3 } from '../sim/math.ts';

interface Palette { sky: string; low: string; body: string; top: string; cover: string; glow: string; field: string }
const PALETTES: Palette[] = [
  { sky: '#1b1140', low: '#5a1f5e', body: '#2c2150', top: '#5540a8', cover: '#7a55d0', glow: '#b48cff', field: '#ff3d81' },
  { sky: '#08251f', low: '#14573f', body: '#173528', top: '#2c6e4a', cover: '#4f9a52', glow: '#a6ff6d', field: '#ff7a2e' },
  { sky: '#260f2c', low: '#702048', body: '#3f1a35', top: '#8f3460', cover: '#c04a78', glow: '#ff9fd0', field: '#8f5bff' },
];

/** Arena blocks, sky, floating rocks and the energy field that throws players back up. */
export class World {
  private group = new THREE.Group();
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private field: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private rocks: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.MeshLambertMaterial>;
  private hemi: THREE.HemisphereLight;
  private scene: THREE.Scene;
  private current = -1;
  private ripple = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    scene.fog = new THREE.Fog(0x000000, 40, 130);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, time: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform vec3 a; uniform vec3 b; uniform float time; varying vec3 d;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9,78.2,37.7))) * 43758.5); }
        void main(){
          float t = smoothstep(-.5,.55,d.y);
          vec3 c = mix(b, a * .55, t);
          c += b * .25 * smoothstep(.12, 0., abs(d.y + .05 + .05 * sin(atan(d.z, d.x) * 5. + time * .1)));
          vec3 g = floor(d * 95.);
          float s = step(.9975, h(g)) * smoothstep(.5, .1, length(fract(d * 95.) - .5));
          gl_FragColor = vec4(c + s * (.5 + .5 * sin(time * 2. + h(g + 1.) * 40.)), 1.);
        }`,
    }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 1; // drawn after the arena, so covered pixels cost nothing

    this.field = new THREE.Mesh(new THREE.PlaneGeometry(130, 130), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: {
        tint: { value: new THREE.Color() }, time: { value: 0 },
        ripples: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, -10)) },
      },
      vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position,1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 tint; uniform float time; uniform vec3 ripples[4]; varying vec2 p;
        void main(){
          vec2 g = abs(fract(p / 3.) - .5) / fwidth(p / 3.);
          float line = 1. - min(min(g.x, g.y), 1.);
          float fade = smoothstep(62., 12., length(p));
          float k = .1 + .05 * sin(length(p) * .5 - time * 2.);
          for (int i = 0; i < 4; i++) {
            float age = time - ripples[i].z;
            if (age > 0. && age < 1.6) k += (1. - age / 1.6) * 2.2 * smoothstep(1.6, 0., abs(length(p - ripples[i].xy) - age * 17.));
          }
          gl_FragColor = vec4(tint * (k + line * (.35 + k)) * fade, 1.);
        }`,
    }));
    this.field.rotation.x = -Math.PI / 2;
    this.field.position.y = FALL.y - 0.2;

    this.rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), 60);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * 6.283, r = 46 + Math.random() * 55, s = 1 + Math.random() ** 2 * 7;
      m.compose(new THREE.Vector3(Math.cos(a) * r, -14 + Math.random() * 44, Math.sin(a) * r), q.setFromEuler(e.set(a, r, s)), new THREE.Vector3(s, s * (0.6 + Math.random()), s));
      this.rocks.setMatrixAt(i, m);
    }
    this.rocks.frustumCulled = false;

    const sun = new THREE.DirectionalLight(0xfff0dd, 2.6);
    sun.position.set(14, 34, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    const c = sun.shadow.camera;
    c.left = c.bottom = -28; c.right = c.top = 28; c.near = 5; c.far = 75;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.1);
    scene.add(this.group, this.sky, this.field, this.rocks, sun, this.hemi);
  }

  build(index: number): void {
    if (index === this.current) return;
    this.current = index;
    const pal = PALETTES[index % PALETTES.length];
    for (const o of this.group.children) if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    this.group.clear();
    const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, glow = 0): void => {
      const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: glow }));
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = glow < 0.5;
      this.group.add(mesh);
    };
    for (const b of ARENAS[index].boxes) {
      const w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z;
      const x = (b.min.x + b.max.x) / 2, y = (b.min.y + b.max.y) / 2, z = (b.min.z + b.max.z) / 2;
      if (b.kind === 'floor') {
        add(new RoundedBoxGeometry(w - 0.2, h - 0.3, d - 0.2, 3, 0.2), pal.body, x, y - 0.12, z);
        add(new RoundedBoxGeometry(w, 0.34, d, 3, 0.14), pal.top, x, b.max.y - 0.17, z, 0.06);
        add(new RoundedBoxGeometry(w - 0.04, 0.15, d - 0.04, 2, 0.05), pal.glow, x, b.max.y - 0.42, z, 1.1);
      } else {
        add(new RoundedBoxGeometry(w, h, d, 3, 0.14), pal.cover, x, y, z, 0.08);
      }
    }
    this.sky.material.uniforms.a.value.set(pal.sky);
    this.sky.material.uniforms.b.value.set(pal.low);
    this.field.material.uniforms.tint.value.set(pal.field);
    this.rocks.material.color.set(pal.body);
    this.hemi.color.set(pal.glow).lerp(new THREE.Color('#ffffff'), 0.8);
    this.hemi.groundColor.set(pal.field).multiplyScalar(0.55);
    (this.scene.fog as THREE.Fog).color.set(pal.low).multiplyScalar(0.7);
  }

  fieldColor(): string { return PALETTES[this.current % PALETTES.length].field; }

  hitField(p: V3, time: number): void {
    this.field.material.uniforms.ripples.value[this.ripple++ % 4].set(p.x, p.z, time);
  }

  update(time: number): void {
    this.sky.material.uniforms.time.value = time;
    this.field.material.uniforms.time.value = time;
    this.rocks.position.y = Math.sin(time * 0.25) * 1.2;
    this.rocks.rotation.y = time * 0.004;
  }
}
