import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
/** Units in a metre here. */
export const METRE = 2.1;
import { hash } from "./site";

/** An old camper van, eight metres long, drawn in metres. Its nose points to +x and the door is on the +z side. */
const LONG = 8.3, LOW = 0.4, TALL = 2.7;

function sheet(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; paint(canvas.getContext("2d")!);
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
/** Rain marks, dust and rust that years outside leave on paint. */
function age(g: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  for (let i = 0; i < 260; i++) {
    const x = hash(i + seed) * w, y = hash(i + seed + 400) * h * 0.7, long = 30 + hash(i + seed + 800) * h * 0.4, wide = 1 + hash(i + seed + 90) * 5, s = g.createLinearGradient(0, y, 0, y + long);
    s.addColorStop(0, `rgba(84,58,32,${0.05 + hash(i + 33) * 0.16})`); s.addColorStop(1, "rgba(84,58,32,0)"); g.fillStyle = s; g.fillRect(x, y, wide, long);
  }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(110,52,22,${0.12 + hash(i + seed + 5) * 0.4})`; g.beginPath(); g.ellipse(hash(i + seed + 11) * w, h * (0.55 + hash(i + seed + 21) * 0.45), 2 + hash(i + 31) * 9, 1 + hash(i + 41) * 5, hash(i) * 3, 0, 7); g.fill(); }
  const dust = g.createLinearGradient(0, h, 0, h * 0.45); dust.addColorStop(0, "rgba(176,128,78,0.85)"); dust.addColorStop(0.35, "rgba(176,128,78,0.35)"); dust.addColorStop(1, "rgba(176,128,78,0)"); g.fillStyle = dust; g.fillRect(0, 0, w, h);
}

export function camper() {
  const root = new THREE.Group(), W = 2048, H = Math.round((W * TALL) / LONG), px = W / LONG, X = (x: number) => (x + LONG / 2) * px, Y = (y: number) => H - (y - LOW) * px;
  const side = sheet(W, H, (g) => {
    g.fillStyle = "#d9caa4"; g.fillRect(0, 0, W, H);
    const band = (y: number, tall: number, color: string) => { g.fillStyle = color; g.fillRect(0, Y(y + tall), W, tall * px); };
    band(0.3, 0.62, "#a78a5e"); band(1.02, 0.2, "#7a4022"); band(1.26, 0.07, "#c8772f"); band(1.37, 0.035, "#7a4022"); band(2.5, 0.03, "#b7a47c");
    // The stripes climb towards the back.
    g.fillStyle = "#7a4022"; g.beginPath(); g.moveTo(X(-2.1), Y(1.22)); g.lineTo(X(-3.3), Y(2.5)); g.lineTo(X(-3.75), Y(2.5)); g.lineTo(X(-2.75), Y(1.22)); g.fill();
    g.fillStyle = "#c8772f"; g.beginPath(); g.moveTo(X(-1.92), Y(1.22)); g.lineTo(X(-3.12), Y(2.5)); g.lineTo(X(-3.24), Y(2.5)); g.lineTo(X(-2.04), Y(1.22)); g.fill();
    g.strokeStyle = "rgba(60,44,28,0.5)"; g.lineWidth = 1.6; for (const x of [-3.4, -1.35, 0.35, 1.9, 2.95]) { g.beginPath(); g.moveTo(X(x), Y(2.95)); g.lineTo(X(x), Y(0.45)); g.stroke(); }
    g.fillStyle = "rgba(50,38,26,0.55)"; for (let x = -4; x < 4.1; x += 0.16) for (const y of [2.62, 0.96]) { g.beginPath(); g.arc(X(x), Y(y), 1.4, 0, 7); g.fill(); }
    for (const [x, y, w, h] of [[-0.9, 0.55, 0.7, 0.34], [-3.95, 0.6, 0.5, 0.3], [2.1, 0.55, 0.5, 0.3]]) { g.strokeRect(X(x), Y(y + h), w * px, h * px); }
    age(g, W, H, 3);
  });
  side.repeat.set(1 / LONG, 1 / TALL); side.offset.set(0.5, -LOW / TALL);
  const paint = new THREE.MeshStandardMaterial({ map: side, roughness: 0.52, metalness: 0.05 }), cream = new THREE.MeshStandardMaterial({ color: "#c9b78d", roughness: 0.6 }), steel = new THREE.MeshStandardMaterial({ color: "#a9a69c", roughness: 0.34, metalness: 0.9 }), chrome = new THREE.MeshStandardMaterial({ color: "#c6ccd0", roughness: 0.3, metalness: 0.5, side: THREE.DoubleSide }), rubber = new THREE.MeshStandardMaterial({ color: "#1b1917", roughness: 0.95 }), dark = new THREE.MeshStandardMaterial({ color: "#12100e", roughness: 0.9 });
  const curtain = sheet(256, 128, (g) => { g.fillStyle = "#0d1011"; g.fillRect(0, 0, 256, 128); for (const [a, b] of [[0, 88], [176, 256]]) for (let x = a; x < b; x += 4) { const v = 46 + 30 * Math.sin(x * 0.55) + hash(x) * 10; g.fillStyle = `rgb(${v * 1.25},${v * 0.72},${v * 0.36})`; g.fillRect(x, 0, 4, 128); } });
  const glass = new THREE.MeshStandardMaterial({ color: "#0a0e10", roughness: 0.06, metalness: 0.35 }), window = new THREE.MeshStandardMaterial({ map: curtain, roughness: 0.07, metalness: 0.2 });
  const add = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], at = [0, 0, 0], turn = [0, 0, 0]) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(at[0], at[1], at[2]); mesh.rotation.set(turn[0], turn[1], turn[2]); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); return mesh; };
  const box = (m: THREE.Material, w: number, h: number, d: number, at: number[], turn?: number[], round = 0.03) => add(new RoundedBoxGeometry(w, h, d, 3, Math.min(round, w / 2.1, h / 2.1, d / 2.1)), m, at, turn);
  const bar = (m: THREE.Material, r: number, a: number[], b: number[]) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), mesh = add(new THREE.CylinderGeometry(r, r, d.length(), 10), m, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };

  // The body is its side view, given width. The wheel wells are cut out of it.
  const s = new THREE.Shape(), arch = (x: number) => { s.lineTo(x - 0.52, 0.5); s.absarc(x, 0.5, 0.52, Math.PI, 0, true); };
  s.moveTo(-4.05, 0.56); s.lineTo(-3.9, 0.5); arch(-2.3); arch(2.65); s.lineTo(3.9, 0.5); s.quadraticCurveTo(4.08, 0.52, 4.08, 0.75); s.lineTo(4.06, 1.42); s.lineTo(3.8, 2.55); s.quadraticCurveTo(3.68, 2.98, 3.2, 3.0); s.lineTo(-3.8, 3.0); s.quadraticCurveTo(-4.05, 3.0, -4.05, 2.75); s.closePath();
  const wall = (shape: THREE.Shape, z: number) => add(new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 5, curveSegments: 20 }), [paint, cream], [0, 0, z]);
  wall(s, -1.13);
  const open = s.clone(), hole = new THREE.Path(); hole.moveTo(0.51, 0.62); hole.lineTo(0.51, 2.68); hole.lineTo(1.39, 2.68); hole.lineTo(1.39, 0.62); hole.closePath(); open.holes.push(hole); wall(open, 1.11);
  const shell = new THREE.Shape(); shell.moveTo(-4.12, 0.5); shell.lineTo(-4.12, 2.76); shell.quadraticCurveTo(-4.12, 3.07, -3.8, 3.07); shell.lineTo(3.2, 3.07); shell.quadraticCurveTo(3.74, 3.05, 3.87, 2.56); shell.lineTo(4.13, 1.43); shell.lineTo(4.15, 0.5); shell.lineTo(4.05, 0.5); shell.lineTo(4.03, 1.41); shell.lineTo(3.77, 2.53); shell.quadraticCurveTo(3.65, 2.95, 3.18, 2.97); shell.lineTo(-3.78, 2.97); shell.quadraticCurveTo(-4.02, 2.97, -4.02, 2.75); shell.lineTo(-4.02, 0.5); shell.closePath();
  add(new THREE.ExtrudeGeometry(shell, { depth: 2.26, bevelEnabled: false, curveSegments: 20 }), cream, [0, 0, -1.13]);
  box(dark, 7.9, 0.3, 1.7, [0, 0.52, 0]); for (const x of [-2.3, 2.65]) for (const z of [-0.88, 0.88]) box(dark, 1.16, 0.8, 0.06, [x, 0.72, z]);
  const Z = 1.2;

  for (const z of [1, -1]) {
    const pane = (x: number, y: number, w: number, h: number) => { box(steel, w + 0.08, h + 0.08, 0.05, [x, y, z * Z], [0, 0, 0], 0.024); const m = add(new THREE.PlaneGeometry(w, h), window, [x, y, z * (Z + 0.027)], [0, z < 0 ? Math.PI : 0, 0]); m.castShadow = false; box(steel, 0.022, h, 0.02, [x, y, z * (Z + 0.03)]); };
    pane(-3.0, 1.98, 0.9, 0.55); pane(-1.0, 1.98, 1.25, 0.62); pane(2.75, 1.95, 0.95, 0.66); if (z < 0) pane(0.9, 1.98, 1.0, 0.62);
    // Mirror on its arm.
    bar(dark, 0.014, [3.45, 1.62, z * Z], [3.68, 1.75, z * (Z + 0.27)]); bar(dark, 0.014, [3.45, 2.1, z * Z], [3.68, 1.98, z * (Z + 0.27)]); box(steel, 0.05, 0.34, 0.2, [3.7, 1.86, z * (Z + 0.3)]);
    for (const x of [-2.3, 2.65]) {
      const tyre = add(new THREE.LatheGeometry([[0.2, -0.12], [0.33, -0.125], [0.385, -0.11], [0.41, -0.07], [0.412, 0], [0.41, 0.07], [0.385, 0.11], [0.33, 0.125], [0.2, 0.12]].map(([a, b]) => new THREE.Vector2(a, b)), 40), rubber, [x, 0.41, z * 1.03], [Math.PI / 2, 0, 0]); tyre.receiveShadow = true;
      add(new THREE.LatheGeometry([[0.0, 0.09], [0.06, 0.09], [0.075, 0.03], [0.17, 0.015], [0.2, 0.07], [0.22, 0.075]].map(([a, b]) => new THREE.Vector2(a, b)), 32), chrome, [x, 0.41, z * 1.06], [z * Math.PI / 2, 0, 0]);
      for (let k = 0; k < 5; k++) add(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6), dark, [x + Math.cos(k * 1.257) * 0.115, 0.41 + Math.sin(k * 1.257) * 0.115, z * 1.095], [Math.PI / 2, 0, 0]);
    }
    bar(steel, 0.02, [-3.7, 3.12, z * 0.95], [1.2, 3.12, z * 0.95]); for (let x = -3.7; x < 1.3; x += 1.22) bar(steel, 0.016, [x, 3.02, z * 0.95], [x, 3.12, z * 0.95]);
    for (const x of [-3.98, 3.55]) add(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshStandardMaterial({ color: x > 0 ? "#d9801e" : "#8f1713", roughness: 0.25 }), [x, 2.86, z * (Z - 0.02)]);
  }
  // The door: frame, small window, handle and step.
  for (const x of [0.52, 1.38]) box(steel, 0.07, 2.12, 0.19, [x, 1.65, Z - 0.075], [0, 0, 0], 0.012); for (const y of [0.63, 2.67]) box(steel, 0.93, 0.07, 0.19, [0.95, y, Z - 0.075], [0, 0, 0], 0.012);
  // It turns on its left edge. `userData.door` is the hinge.
  const door = new THREE.Group(), leaf = (m: THREE.Mesh) => { m.position.x -= 0.56; m.position.z -= Z; door.add(m); return m; }; door.position.set(0.56, 0, Z); root.add(door); root.userData.door = door;
  leaf(box(cream, 0.78, 1.96, 0.045, [0.95, 1.65, Z + 0.004], [0, 0, 0], 0.02)); leaf(box(steel, 0.42, 0.5, 0.06, [0.95, 2.1, Z + 0.006], [0, 0, 0], 0.02)); leaf(box(glass, 0.36, 0.44, 0.07, [0.95, 2.1, Z + 0.006], [0, 0, 0], 0.006)); for (const z of [0.045, -0.035]) leaf(box(chrome, 0.05, 0.14, 0.05, [1.24, 1.5, Z + z], [0, 0, 0], 0.015)); leaf(box(cream, 0.6, 0.62, 0.055, [0.95, 1.15, Z + 0.004], [0, 0, 0], 0.02));
  box(dark, 0.72, 0.05, 0.3, [0.95, 0.5, Z + 0.12]); box(dark, 0.72, 0.04, 0.26, [0.95, 0.24, Z + 0.36]); for (const x of [0.62, 1.28]) bar(dark, 0.012, [x, 0.48, Z + 0.1], [x, 0.24, Z + 0.4]);
  // Rolled awning over the door.
  add(new THREE.CylinderGeometry(0.075, 0.075, 3.5, 16), new THREE.MeshStandardMaterial({ color: "#8a5a34", roughness: 0.9 }), [-0.3, 2.72, Z + 0.1], [0, 0, Math.PI / 2]); for (const x of [-2.0, 1.4]) box(steel, 0.05, 0.2, 0.2, [x, 2.72, Z + 0.06]);

  // The face: two big panes, lamps, grille and bumper.
  const lean = Math.atan2(0.26, 1.13);
  for (const z of [0.56, -0.56]) { box(dark, 0.04, 1.02, 1.1, [3.985, 2.0, z], [0, 0, lean], 0.02); const m = add(new THREE.PlaneGeometry(1.02, 0.94), glass, [4.013, 2.007, z], [0, Math.PI / 2, 0]); m.rotation.set(0, Math.PI / 2, 0); m.rotateX(-lean); bar(dark, 0.009, [4.12, 1.55, z + 0.3], [4.07, 1.78, z - 0.2]); }
  const front = 4.15; box(dark, 0.06, 0.34, 1.15, [front - 0.005, 1.02, 0]); for (let k = 0; k < 6; k++) box(chrome, 0.03, 0.018, 1.12, [front + 0.028, 0.88 + k * 0.056, 0], [0, 0, 0], 0.008);
  for (const z of [1, -1]) for (const [k, w] of [[0.72, 0.2], [0.95, 0.2]]) { box(chrome, 0.06, 0.2, w + 0.03, [front, 1.02, z * k]); add(new THREE.PlaneGeometry(w - 0.02, 0.15), new THREE.MeshStandardMaterial({ color: "#e9e2c8", roughness: 0.08, metalness: 0.4 }), [front + 0.032, 1.02, z * k], [0, Math.PI / 2, 0]); }
  box(chrome, 0.2, 0.2, 2.42, [front + 0.08, 0.58, 0], [0, 0, 0], 0.06); box(chrome, 0.2, 0.2, 2.42, [-4.17, 0.6, 0], [0, 0, 0], 0.06);
  // Roof and back.
  box(cream, 0.95, 0.3, 0.75, [0.2, 3.2, 0], [0, 0, 0], 0.09); box(cream, 0.7, 0.18, 0.6, [-2.4, 3.12, 0], [0, 0, 0], 0.06); add(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 14), steel, [-1.2, 3.22, -0.4]); add(new THREE.CylinderGeometry(0.12, 0.1, 0.07, 14), steel, [-1.2, 3.5, -0.4]);
  for (const z of [0.55, 0.95]) bar(steel, 0.018, [-4.24, 0.8, z], [-4.24, 3.15, z]); for (let y = 1; y < 3.1; y += 0.32) bar(steel, 0.014, [-4.24, y, 0.55], [-4.24, y, 0.95]);

  // Soft dark under it, where no sun reaches.
  const under = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: sheet(128, 64, (g) => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 62); r.addColorStop(0, "rgba(20,12,6,0.9)"); r.addColorStop(0.55, "rgba(20,12,6,0.6)"); r.addColorStop(1, "rgba(20,12,6,0)"); g.setTransform(1, 0, 0, 0.5, 0, 0); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }) }));
  under.position.y = 0.012; under.renderOrder = 1; root.add(under);
  root.scale.setScalar(METRE);
  return root;
}
