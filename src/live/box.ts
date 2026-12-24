import * as THREE from "three";
import { Spring, free, sketch, texture } from "./common";
import { framed } from "./poster";
import { BLUE, type Kit, type LiveObject } from "./types";

const W = 2.1, H = 1.3, D = 1.15, T = 0.035;

/** The bundle box: look at it and it opens, and the posters come up in their frames. */
export function makeBox(images: HTMLImageElement[], kit: Kit): LiveObject {
  const root = new THREE.Group(), box = new THREE.Group(), own: { dispose(): void }[] = [];
  const card = new THREE.MeshStandardMaterial({ color: BLUE, roughness: 0.75 }), inner = new THREE.MeshStandardMaterial({ color: "#2f6fd6", roughness: 0.9 });
  const wordmark = texture(sketch(840, 520, (g) => {
    g.fillStyle = BLUE; g.fillRect(0, 0, 840, 520);
    g.fillStyle = "#ffffff"; g.font = "italic 900 118px Alexandria, Outfit, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("cutscene", 420, 338);
    // Film holes along the foot of the box.
    for (let i = 0; i < 14; i++) { g.beginPath(); g.roundRect(24 + i * 58, 446, 34, 44, 9); g.fill(); }
  }), kit.anisotropy);
  own.push(wordmark);
  const label = new THREE.MeshStandardMaterial({ map: wordmark, roughness: 0.75 });
  const wall = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material | THREE.Material[]) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); box.add(mesh); return mesh; };
  wall(W, H, T, 0, 0, D / 2, [card, card, card, card, label, inner]);
  wall(W, H, T, 0, 0, -D / 2, [card, card, card, card, inner, card]);
  wall(T, H, D, -W / 2, 0, 0, [inner, card, card, card, card, card]);
  wall(T, H, D, W / 2, 0, 0, [card, inner, card, card, card, card]);
  wall(W, T, D, 0, -H / 2, 0, inner);

  const flap = (w: number, h: number, x: number, z: number, turn: number) => {
    const hinge = new THREE.Group(), leaf = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, T * 0.7), [card, card, card, card, card, inner]);
    mesh.position.y = h / 2; leaf.add(mesh); hinge.add(leaf);
    hinge.position.set(x, H / 2, z); hinge.rotation.y = turn; box.add(hinge);
    return leaf;
  };
  const flaps = [flap(D, W * 0.48, -W / 2, 0, -Math.PI / 2), flap(D, W * 0.48, W / 2, 0, Math.PI / 2), flap(W, D * 0.49, 0, D / 2, 0), flap(W, D * 0.49, 0, -D / 2, Math.PI)];

  const things: { thing: THREE.Object3D; rest: number; up: number; spin: number; spring: Spring }[] = [];
  const put = (thing: THREE.Object3D, x: number, z: number, rest: number, up: number, spin: number, scale: number, pull: number) => {
    const hold = new THREE.Group();
    hold.add(thing); hold.position.set(x, 0, z); hold.scale.setScalar(scale); box.add(hold);
    things.push({ thing: hold, rest, up, spin, spring: new Spring(0, pull, 6.5) });
  };
  // Framed posters, the tallest at the back.
  const spots = [[-0.42, -0.36, 0, 1.12, 0.07, 0.46, 22], [0.44, -0.12, 0, 0.98, -0.09, 0.42, 26], [-0.08, 0.2, 0, 0.72, 0.03, 0.36, 30]];
  images.slice(0, 3).forEach((image, i) => { const { body, map } = framed(image, kit), [x, z, rest, up, spin, scale, pull] = spots[i]; own.push(map); put(body, x, z, rest, up, spin, scale, pull); });

  const lift = new Spring(0, 40, 8), yaw = new Spring(-0.45, 40, 9), pitch = new Spring(0.34, 40, 9);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color("#1b272d") } }, vertexShader: "varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 q; uniform vec3 tint; void main() { float d = 1.0 - smoothstep(0.15, 1.0, length(q)); gl_FragColor = vec4(tint, d * d * 0.42);\n#include <colorspace_fragment>\n}" }));
  ground.position.set(0, -1.12, -0.6); ground.renderOrder = -1;
  box.position.y = -0.55;
  root.add(ground, box);
  return {
    root, width: 3.5, height: 3.5,
    move(pose) {
      const wish = 0.22 + pose.hover * 0.78, up = lift.step(wish, pose.dt), ty = -0.45 + pose.hover * pose.px * 0.5 + pose.vx * 0.1, tx = 0.34 - pose.hover * pose.py * 0.16;
      box.rotation.set(pitch.step(tx, pose.dt), yaw.step(ty, pose.dt), 0);
      flaps.forEach((f, i) => { f.rotation.x = THREE.MathUtils.lerp(1.45, 2.5, Math.min(1.1, up * 1.15)) - i * 0.03; });
      let moving = lift.moving(wish) || yaw.moving(ty) || pitch.moving(tx);
      for (const t of things) {
        const at = t.spring.step(wish, pose.dt);
        t.thing.position.y = t.rest + at * t.up; t.thing.rotation.z = t.spin * (0.4 + at * 0.6);
        moving ||= t.spring.moving(wish);
      }
      return moving;
    },
    dispose: () => free(root, own),
  };
}
