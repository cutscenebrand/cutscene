import * as THREE from "three";
import { Spring, clamp, free, shared } from "./common";
import { BLUE, DARK, WHITE, type LiveObject, type Pose } from "./types";

/** What stands on the stage: its feet at 0, its middle at x 0. */
export interface Piece {
  body: THREE.Object3D;
  w: number;
  h: number;
  /** Follows along: how far it is turned, and how close it has come. */
  move?(turn: number, near: number, pose: Pose): boolean;
  dispose(): void;
}

/** The room every piece gets, so that all cards show their stage at the same height and size. */
const ROOM = { w: 3.3, h: 3.2 }, FLOOR = -1.52, WIDE = 1.3;
let disc: THREE.BufferGeometry, ring: THREE.BufferGeometry, chalk: THREE.Material, blue: THREE.Material, under: THREE.BufferGeometry;

/** A shop display: a white round stage. The piece floats over it, and comes forward and turns to whoever looks at it. */
export function onStage(piece: Piece, seed: number): LiveObject {
  disc ??= shared(new THREE.LatheGeometry([[0, 0], [WIDE - 0.05, 0], [WIDE - 0.015, -0.012], [WIDE, -0.045], [WIDE, -0.19], [WIDE - 0.02, -0.21], [0, -0.21]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 72));
  ring ??= shared(new THREE.CylinderGeometry(WIDE + 0.004, WIDE + 0.004, 0.028, 72, 1, true).translate(0, -0.15, 0));
  under ??= shared(new THREE.PlaneGeometry(2 * WIDE, 2 * WIDE).rotateX(-Math.PI / 2));
  chalk ??= shared(new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.42 }));
  blue ??= shared(new THREE.MeshBasicMaterial({ color: BLUE }));

  const shade = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { tint: { value: new THREE.Color(DARK) }, power: { value: 0 }, size: { value: new THREE.Vector2(0.6, 0.2) } },
    vertexShader: "varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 at; uniform vec3 tint; uniform vec2 size; uniform float power;
      void main() { float d = length(at / size), a = exp(-d * d * 1.5) * smoothstep(${(WIDE - 0.02).toFixed(2)}, ${(WIDE - 0.3).toFixed(2)}, length(at)); gl_FragColor = vec4(tint, a * power); #include <colorspace_fragment>
      }`.replace("; #include", ";\n#include"),
  });
  const root = new THREE.Group(), lift = new THREE.Group(), turn = new THREE.Group(), base = new THREE.Group(), shadow = new THREE.Mesh(under, shade);
  const fit = Math.min(ROOM.w / piece.w, ROOM.h / piece.h);
  piece.body.scale.multiplyScalar(fit);
  turn.add(piece.body); lift.add(turn);
  shadow.position.y = 0.004;
  base.position.y = FLOOR; base.add(new THREE.Mesh(disc, chalk), new THREE.Mesh(ring, blue), shadow);
  root.add(base, lift);

  const rest = (seed - 0.5) * 0.2, face = new Spring(seed > 0.5 ? 0.5 : -0.5, 26, 7.4), near = new Spring(0, 60, 12), rise = new Spring(-0.5, 34, 7.5), lean = new Spring(0, 44, 7);
  return {
    root, stage: base, width: 3.75, height: 4.1,
    move(pose) {
      const { hover, dt } = pose, wish = rest * (1 - hover) + pose.px * 0.36 * hover, tip = clamp(-pose.vy * 0.05, -0.12, 0.12) + hover * pose.py * -0.07;
      const y = face.step(wish, dt), close = near.step(hover, dt), up = rise.step(0, dt);
      turn.rotation.set(lean.step(tip, dt), y, 0);
      // It breathes while someone is looking.
      const float = Math.sin(pose.time * 1.7 + seed * 9) * 0.03 * hover + close * 0.1 + up;
      lift.position.set(0, FLOOR + 0.2 + float, close * 0.35);
      shade.uniforms.size.value.set(Math.max(0.3, piece.w * fit * 0.36 * Math.abs(Math.cos(y)) + 0.1), 0.3 + Math.abs(Math.sin(y)) * 0.35);
      shade.uniforms.power.value = 0.55 - float;
      const own = piece.move?.(y, close, pose) ?? false;
      return own || hover > 0.02 || face.moving(wish, 0.003) || near.moving(hover) || rise.moving(0) || lean.moving(tip);
    },
    dispose: () => { piece.dispose(); free(root); },
  };
}
