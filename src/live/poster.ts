import * as THREE from "three";
import { findPrint, type Crop } from "./crop";
import { Hanging, free, roundedShape, shared, texture, wallShadow } from "./common";
import type { Piece } from "./stage";
import { DARK, type Kit, type LiveObject } from "./types";

const frames = new Map<string, THREE.BufferGeometry>();
let wood: THREE.Material, wire: THREE.Material, back: THREE.Material, line: THREE.BufferGeometry;

const frameOf = (w: number, h: number) => {
  const key = h.toFixed(2);
  if (!frames.has(key)) {
    const outer = roundedShape(w + 0.2, h + 0.2, 0.03), hole = roundedShape(w, h, 0.005);
    outer.holes.push(new THREE.Path(hole.getPoints(4)));
    const g = new THREE.ExtrudeGeometry(outer, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 2, curveSegments: 4 });
    frames.set(key, shared(g));
  }
  return frames.get(key)!;
};

/** Light sliding over the glass as the frame turns. */
const glass = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  uniforms: { shift: { value: 0 } },
  vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `varying vec2 vUv; uniform float shift;
    void main() { float d = vUv.x * 0.8 + vUv.y * 0.5 - 0.65 - shift; float a = smoothstep(0.17, 0.15, abs(d)) * 0.05 + smoothstep(0.035, 0.028, abs(d - 0.26)) * 0.035; gl_FragColor = vec4(vec3(a * (0.35 + 0.65 * vUv.y)), 1.0); }`,
});

/** How much brighter the print has to be for its lightest parts to be light: the owner's photos were taken in the shade. */
function daylight(image: HTMLImageElement, crop: Crop) {
  const N = 48, canvas = document.createElement("canvas"); canvas.width = canvas.height = N;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(image, crop.x * image.width, crop.y * image.height, crop.w * image.width, crop.h * image.height, 0, 0, N, N);
  const px = g.getImageData(0, 0, N, N).data, light: number[] = [];
  for (let i = 0; i < px.length; i += 4) light.push(Math.max(px[i], px[i + 1], px[i + 2]));
  light.sort((a, b) => a - b);
  return THREE.MathUtils.clamp((238 / Math.max(1, light[Math.floor(light.length * 0.97)])) ** 2.2, 1, 1.9);
}

/** A poster behind glass in its frame, its middle at 0. The print is cut out of the product's own photo. */
export function framed(image: HTMLImageElement, kit: Kit) {
  wood ??= shared(new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.45, metalness: 0.1 }));
  back ??= shared(new THREE.MeshStandardMaterial({ color: "#0f171b", roughness: 0.9 }));

  const crop = findPrint(image) ?? { x: 0, y: 0, w: 1, h: 1 };
  const ratio = THREE.MathUtils.clamp((crop.h * image.height) / (crop.w * image.width), 0.6, 1.8);
  const w = 2.2, h = w * ratio;
  const map = texture(image, kit.anisotropy);
  map.repeat.set(crop.w, crop.h);
  map.offset.set(crop.x, 1 - crop.y - crop.h);

  const body = new THREE.Group();
  const print = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.02, h + 0.02), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  (print.material as THREE.MeshBasicMaterial).color.setScalar(daylight(image, crop));
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass());
  const board = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.18, h + 0.18), back);
  print.position.z = 0.03; pane.position.z = 0.07; board.rotation.y = Math.PI;
  body.add(new THREE.Mesh(frameOf(w, h), wood), print, pane, board);
  return { body, w, h, map, shine: (pane.material as THREE.ShaderMaterial).uniforms.shift as { value: number } };
}

/** The framed poster on the shop's stage. */
export function posterPiece(image: HTMLImageElement, kit: Kit): Piece {
  const { body, w, h, map, shine } = framed(image, kit), stand = new THREE.Group();
  body.position.y = h / 2 + 0.12;
  stand.add(body);
  return { body: stand, w: w + 0.24, h: h + 0.24, move: (turn) => { shine.value = turn * 0.9; return false; }, dispose: () => map.dispose() };
}

/** A framed poster on two gallery wires. */
export function makePoster(image: HTMLImageElement, kit: Kit, seed: number): LiveObject {
  wire ??= shared(new THREE.MeshStandardMaterial({ color: "#6d7c85", metalness: 0.6, roughness: 0.35 }));
  line ??= shared(new THREE.CylinderGeometry(0.011, 0.011, 1, 6));
  const { body, w, h, map, shine } = framed(image, kit), drop = 0.55;
  const root = new THREE.Group(), swing = new THREE.Group(), turn = new THREE.Group();
  body.position.y = -drop - h / 2 - 0.1;
  for (const x of [-w * 0.36, w * 0.36]) {
    const string = new THREE.Mesh(line, wire);
    string.scale.y = drop + 0.04; string.position.set(x, -drop / 2, 0.05);
    turn.add(string);
  }
  turn.add(body);
  swing.add(turn);
  const shadow = wallShadow(w + 0.2, h + 0.2);
  root.add(shadow.mesh, swing);

  const hang = new Hanging(seed, 0.6, 0.55);
  return {
    root, width: w + 0.5, height: drop + h + 0.5,
    move(pose) {
      const moving = hang.step(swing, turn, pose), near = hang.near.value;
      shine.value = turn.rotation.y * 0.9 + swing.rotation.x * 1.6;
      shadow.mesh.position.set(0.14 + near * 0.14 + swing.rotation.z * 1.2, body.position.y - 0.16 - near * 0.18, -0.6);
      shadow.mesh.scale.x = Math.max(0.2, Math.abs(Math.cos(turn.rotation.y)));
      shadow.power.value = 0.42 - near * 0.1;
      shadow.soft.value = 0.16 + near * 0.16;
      return moving;
    },
    dispose: () => free(root, [map]),
  };
}
