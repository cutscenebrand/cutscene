import * as THREE from "three";
import { shared, texture } from "./common";
import { MIST } from "./types";

export type Cut = "tee" | "hoodie";
/** Widest part of each garment, sleeves included. */
const WIDE = { tee: 3.1, hoodie: 2.75 };

/** Where the garment is inside its cut-out photo, 0..1, y down. Null when the photo has a background. */
export interface Garment { cut: Cut; x0: number; x1: number; y0: number; y1: number; aspect: number; /** How far the middle of the neck, and the shoulder a fifth of the width to its side, lie under the top. Parts of the garment's height. */ neck: number; shoulder: number }

const read = new Map<string, Garment | null>();
export function readGarment(image: HTMLImageElement): Garment | null {
  if (read.has(image.src)) return read.get(image.src)!;
  const W = 120, H = Math.max(8, Math.round((W * image.height) / image.width)), canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(image, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data;
  let x0 = W, x1 = -1, y0 = H, y1 = -1, solid = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 60) { solid++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const share = solid / (W * H), aspect = (((y1 + 1 - y0) / H) * image.height) / (((x1 + 1 - x0) / W) * image.width);
  const top = (at: number) => { const x = Math.round(x0 + (x1 - x0) * at); let y = y0; while (y < y1 && px[(y * W + x) * 4 + 3] <= 60) y++; return (y - y0) / Math.max(1, y1 - y0); };
  const garment: Garment | null = share > 0.85 || share < 0.06 ? null
    : { cut: aspect > 0.92 ? "hoodie" : "tee", x0: Math.max(0, x0 - 1) / W, x1: Math.min(W, x1 + 2) / W, y0: Math.max(0, y0 - 1) / H, y1: Math.min(H, y1 + 2) / H, aspect, neck: top(0.5), shoulder: Math.max(top(0.3), top(0.7)) };
  read.set(image.src, garment);
  return garment;
}

const steels = new Map<string, THREE.Material>(), woods = new Map<string, THREE.Material>();
let hook: THREE.BufferGeometry;
const once = (kept: Map<string, THREE.Material>, color: string, look: THREE.MeshStandardMaterialParameters) => { if (!kept.has(color)) kept.set(color, shared(new THREE.MeshStandardMaterial({ color, ...look }))); return kept.get(color)!; };
/** A real hanger, inside the garment: its arms follow the shoulders behind the cloth, so only its neck and hook look out of the collar. The rail is at 0. */
export function hanger(garment: Garment | null, wood = "#b98a54", wire: string = MIST) {
  const steel = once(steels, wire, { metalness: 0.9, roughness: 0.24 }), root = new THREE.Group(), add = (g: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; root.add(mesh); return mesh; };
  hook ??= shared(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.115, -0.07], [-0.122, 0.01], [-0.075, 0.085], [0, 0.112], [0.078, 0.082], [0.112, 0.004], [0.075, -0.075], [0.014, -0.128], [0, -0.19], [0, -0.5]].map(([x, y]) => new THREE.Vector3(x, y, 0.03))), 56, 0.021, 10));
  add(hook, steel); add(shared(new THREE.SphereGeometry(0.03, 12, 8)), steel).position.set(-0.115, -0.07, 0.03);
  // A hood stands over the hanger; a collar shows its neck.
  if (!garment || garment.cut === "hoodie") return root;
  const width = WIDE.tee, height = width * garment.aspect, neck = -DROP - garment.neck * height, low = -DROP - garment.shoulder * height - 0.12, body = once(woods, wood, { roughness: 0.42 });
  const line = new THREE.CatmullRomCurve3([[-0.24, low], [-0.13, neck - 0.07], [-0.045, neck + 0.035], [0, neck + 0.05], [0.045, neck + 0.035], [0.13, neck - 0.07], [0.24, low]].map(([x, y]) => new THREE.Vector3(x * width, y, 0)));
  add(new THREE.TubeGeometry(line, 48, 0.062, 12), body).position.z = 0.03;
  add(new THREE.CylinderGeometry(0.034, 0.042, 0.05, 16), steel).position.set(0, neck + 0.125, 0.03);
  return root;
}
/** From the rail to the top of the garment. */
export const DROP = 0.3;

export interface Worn { root: THREE.Group; height: number; width: number; dispose(): void }

/** The product's own photo, untouched: no made-up cloth, folds or light. It only bends back at the sides, like something worn. The top of the garment is at 0, in front of whatever holds it. */
export function wear(image: HTMLImageElement, garment: Garment, anisotropy: number): Worn {
  const { x0, x1, y0, y1, aspect } = garment, width = WIDE[garment.cut], height = width * aspect, map = texture(image, anisotropy);
  const geometry = new THREE.PlaneGeometry(width, height, 24, 1).translate(0, -height / 2, 0), uv = geometry.attributes.uv, at = geometry.attributes.position;
  for (let i = 0; i < at.count; i++) { const x = at.getX(i) / width; at.setZ(i, 0.16 - x * x * 1.1); }
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x0 + uv.getX(i) * (x1 - x0), 1 - (y0 + (1 - uv.getY(i)) * (y1 - y0)));
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false }), mesh = new THREE.Mesh(geometry, material), root = new THREE.Group();
  // Its shadow needs a clear outline, its picture a soft one.
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide });
  // Beams of light in the air stay behind it, so its colours are the photo's own.
  mesh.renderOrder = 4.5; mesh.castShadow = true; root.add(mesh);
  return { root, width, height, dispose: () => { map.dispose(); geometry.dispose(); material.dispose(); mesh.customDepthMaterial!.dispose(); } };
}
