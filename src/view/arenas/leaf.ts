import * as THREE from 'three';
import type { V3 } from '../../sim/math.ts';
import { shared } from './surfaces.ts';

const LONG = 21.4, WIDE = 26.2, PARTS = 14;
const SIGN = 1.3; // seconds before a turn in which a corner of the page lifts

/**
 * The page of Pop-up Book that turns over the arena. Only a picture, worked out from how far the blocks are on their way. It is gone after a second, and
 * one looks through it, because behind it are the opponents. What is printed on the ground changes right below it, see page in surfaces.ts.
 */
export class Leaf {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private turn = { value: 0 };
  private lift = { value: 0 };

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, PARTS * 2, 12).rotateX(-Math.PI / 2).translate(0.5, 0, 0), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { turn: this.turn, lift: this.lift },
      // It bends: the outer end comes later than the middle.
      vertexShader: `uniform float turn; uniform float lift; varying vec2 at; varying float up;
        void main(){
          at = vec2(position.x * ${LONG}, position.z * ${WIDE});
          vec3 p = vec3(0., .06, at.y);
          float a = turn * 3.1416, part = ${LONG} / ${PARTS}.;
          for (int i = 0; i < ${PARTS}; i++) {
            float bend = a - 1.3 * sin(a) * ((float(i) + .5) / ${PARTS}. - .35), l = clamp(at.x - float(i) * part, 0., part);
            p.xy += l * vec2(cos(bend), sin(bend));
          }
          float corner = max(0., position.x + (turn < .5 ? 1. : -1.) * position.z - 1.02);
          p.y += lift * corner * corner * 16.;
          p.x -= (turn < .5 ? 1. : -1.) * lift * corner * 3.;
          up = p.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      // Lines of text and a clear edge
      fragmentShader: `varying vec2 at; varying float up;
        void main(){
          float edge = min(${LONG} - at.x, ${WIDE / 2} - abs(at.y)), line = step(.62, fract(at.y / 1.3)) * step(1.6, edge) * step(2., at.x) * step(at.x, 12. + 7. * fract(sin(floor(at.y / 1.3) * 7.3) * 43.));
          vec3 c = mix(vec3(1., .93, .78), vec3(.45, .3, .3), line);
          gl_FragColor = vec4(c, (.16 + .16 * line + .6 * smoothstep(.45, .35, edge)) * smoothstep(.1, .5, up));
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  /** f: 0 while the castle stands, 1 while the sea is there. rests: seconds until the page turns, 0 while it does. Returns where the corner lifts. */
  follow(f: number, rests: number, calm: boolean): V3 {
    const g = THREE.MathUtils.clamp((f - 0.15) / 0.7, 0, 1), warns = rests > 0 && rests < SIGN ? 1 - rests / SIGN : 0, turns = g > 0 && g < 1;
    this.turn.value = g;
    this.lift.value = turns ? 0 : warns * (0.8 + 0.2 * Math.sin(warns * 14));
    this.mesh.visible = turns ? !calm : warns > 0;
    shared.page.value = Math.cos(g * Math.PI) * 22.1;
    const side = f < 0.5 ? 1 : -1;
    return { x: side * 20, y: 1, z: side * 12 };
  }
}
