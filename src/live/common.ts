import * as THREE from "three";
import { DARK, type Pose } from "./types";

export { sketch } from "./sketch";

export const clamp = THREE.MathUtils.clamp;
export const smooth = THREE.MathUtils.smoothstep;

/** A value pulled towards a target, with its own weight. */
export class Spring {
  speed = 0;
  constructor(public value: number, private pull: number, private brake: number) {}
  step(target: number, dt: number, push = 0) {
    this.speed += ((target - this.value) * this.pull - this.speed * this.brake + push) * dt;
    this.value += this.speed * dt;
    return this.value;
  }
  moving(target: number, close = 0.002) { return Math.abs(target - this.value) > close || Math.abs(this.speed) > close * 4; }
}

/** How anything on the rail behaves: it swings when the page moves, turns to the pointer, and comes forward when looked at. */
export class Hanging {
  side = new Spring(0, 46, 3.4);
  tilt = new Spring(0, 40, 3.6);
  turn: Spring;
  near = new Spring(0, 70, 13);
  private rest: number;
  constructor(seed: number, private weight = 1, private reach = 0.62) {
    this.rest = (seed - 0.5) * 0.34;
    this.turn = new Spring(seed > 0.5 ? 1.5 : -1.5, 30, 5.2);
  }
  step(swing: THREE.Object3D, turn: THREE.Object3D, pose: Pose) {
    const { dt, hover } = pose, w = this.weight;
    const face = hover > 0.02 ? pose.px * this.reach * hover + this.rest * (1 - hover) : this.rest;
    swing.rotation.z = this.side.step(0, dt, clamp(-pose.vx * 5 + pose.hand * 9, -9, 9) * w);
    swing.rotation.x = this.tilt.step(hover * pose.py * -0.08, dt, clamp(-pose.vy * 4.2, -11, 11) * w);
    turn.rotation.y = this.turn.step(face, dt);
    const near = this.near.step(hover, dt);
    swing.position.z = near * 0.55;
    return this.side.moving(0) || this.tilt.moving(hover * pose.py * -0.08) || this.turn.moving(face, 0.004) || this.near.moving(hover);
  }
}

const shadowVertex = "varying vec2 at; uniform vec2 room; void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";

/** A soft shadow on the wall behind: the blurred outline of a cut-out picture, or of a plain rectangle. */
export function wallShadow(width: number, height: number, cutOut?: THREE.Texture) {
  const room = new THREE.Vector2(width * 1.5, height * 1.4);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { map: { value: cutOut ?? null }, size: { value: new THREE.Vector2(width, height) }, room: { value: room }, tint: { value: new THREE.Color(DARK) }, power: { value: 0.34 }, soft: { value: 0.2 } },
    vertexShader: shadowVertex,
    fragmentShader: `varying vec2 at; uniform sampler2D map; uniform vec2 size; uniform vec3 tint; uniform float power, soft;
      void main() {
        ${cutOut ? `vec2 uv = at / size + 0.5; float a = 0.0;
        for (int i = 0; i < 25; i++) { vec2 p = uv + (vec2(float(i % 5), float(i / 5)) - 2.0) * soft * 0.085; vec2 e = vec2(0.03 + soft * 0.12), in01 = smoothstep(-e, e, p) * smoothstep(-e, e, 1.0 - p); a += textureLod(map, p, 3.6).a * in01.x * in01.y; }
        a /= 25.0;` : `vec2 q = abs(at) - size * 0.5 + soft; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - soft; float a = 1.0 - smoothstep(-soft, soft, d); a *= a;`}
        gl_FragColor = vec4(tint, a * power);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(room.x, room.y), material);
  mesh.renderOrder = -1;
  return { mesh, power: material.uniforms.power as { value: number }, soft: material.uniforms.soft as { value: number } };
}

export const texture = (source: HTMLImageElement | HTMLCanvasElement, anisotropy: number) => {
  const map = new THREE.Texture(source);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  map.needsUpdate = true;
  return map;
};

/** Frees everything below an object, apart from what is shared between objects. */
export const free = (root: THREE.Object3D, extra: { dispose(): void }[] = []) => {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData.shared) mesh.geometry.dispose();
    for (const m of ([] as THREE.Material[]).concat(mesh.material ?? [])) if (!m.userData.shared) m.dispose();
  });
  extra.forEach((x) => x.dispose());
};

export const shared = <T extends { userData: Record<string, any> }>(thing: T) => { thing.userData.shared = true; return thing; };

export const roundedShape = (w: number, h: number, r: number) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
};

export const seedOf = (text: string) => { let h = 7; for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0; return ((h ^ (h >>> 13)) % 1000) / 1000; };
