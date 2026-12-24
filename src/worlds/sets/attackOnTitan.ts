import * as THREE from "three";
import title from "../titles/attack-on-titan";
import { smoke, stone } from "../props";
import { back, between, brick, cobbles, drawing, glow, hash, landing, metal, plain, planks, rough, smooth, timber, type Site, type V3 } from "../site";
import type { WorldSet } from "../types";

/** A town of timbered houses under a wall as high as the sky. At the end of the street something takes hold of the top of it, and looks over. */
const GAP = 13, FIRST = 12, HOOK = 5.4, STREET = 5.4, WALL = 40;
const side = (i: number) => (i % 2 ? 1 : -1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 0.4 : 1.9), HOOK, -FIRST - (i - 1) * GAP];
const END = (n: number) => -FIRST - (n - 1) * GAP - 46;
const rising = (u: number, n: number) => smooth(n + 0.12, n + 0.82, u);

/** Bare muscle: a rope that swells and thins, made of strands. Colour and strands live in its vertices. */
function strands(points: V3[], thick: (u: number) => number, count = 9, seed = 0, twist = 0.6) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), long = 34, round = 44, frames = curve.computeFrenetFrames(long), at: number[] = [], col: number[] = [], index: number[] = [], c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= long; i++) { const u = i / long, r = thick(u); curve.getPointAt(u, c); for (let k = 0; k <= round; k++) { const a = (k / round) * Math.PI * 2, f = Math.abs(Math.sin(a * count * 0.5 + u * twist * 3 + seed)), q = r * (0.9 + 0.13 * Math.sqrt(f)); v.copy(c).addScaledVector(frames.normals[i], Math.cos(a) * q).addScaledVector(frames.binormals[i], Math.sin(a) * q); at.push(v.x, v.y, v.z); flesh(col, f, 1 - 0.35 * hash(Math.floor((a / Math.PI) * count * 0.5) + seed * 7)); } }
  for (let i = 0; i < long; i++) for (let k = 0; k < round; k++) { const a = i * (round + 1) + k, b = a + round + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  return mesh3(at, col, index);
}
/** From the dark gap between two strands to the lit back of one. */
const flesh = (to: number[], f: number, tone: number) => { const k = Math.min(1, f * 1.25); to.push((0.09 + 0.4 * k) * tone, (0.012 + 0.06 * k * k) * tone, (0.01 + 0.042 * k * k) * tone); };
const mesh3 = (at: number[], col: number[], index: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2)); g.setIndex(index); g.computeVertexNormals(); return g; };

/** The skull with its muscle on: sockets, brow, cheekbones, the hole of the nose, and strands that run the way they do on a face. */
function face(fine: boolean) {
  const cols = fine ? 300 : 190, rows = fine ? 260 : 170, at: number[] = [], col: number[] = [], index: number[] = [], bump = (x: number, y: number, X: number, Y: number, sx: number, sy: number, tilt = 0) => { const c = Math.cos(tilt), s = Math.sin(tilt), a = ((x - X) * c + (y - Y) * s) / sx, b = (-(x - X) * s + (y - Y) * c) / sy; return Math.exp(-(a * a + b * b)); };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    // More points on the front than on the back.
    const w = (i / cols) * 2 - 1, a = Math.PI * (0.62 * w + 0.38 * w ** 3), b = Math.PI * (j / rows - 0.5), low = Math.max(0, -Math.sin(b)), X = Math.sin(a) * Math.cos(b), Y = Math.sin(b), Z = Math.cos(a) * Math.cos(b);
    let x = X * 4.7 * (1 - 0.2 * low * low) * (1 - 0.1 * bump(Math.abs(X), Y, 0.9, 0.12, 0.5, 0.18)), y = 10 + Y * 6.4, z = Z * (Z > 0 ? 4.9 : 5.6) * (1 - 0.12 * low);
    const d = x < 0 ? -1 : 1, m = Math.abs(x), front = smooth(0.05, 0.5, Z);
    const socket = bump(m, y, 1.85, 10.75, 1.08, 0.72, -0.16), nose = bump(m, y, 0, 8.75, 0.55, 0.85), mouth = bump(m, y, 0, 6.15, 3.7, 1.05), hollow = bump(m, y, 3.35, 7.3, 0.9, 1.5, 0.25);
    let out = -2.5 * Math.min(1, socket * 1.25) - 1.25 * Math.min(1, nose * 1.3) - 1.15 * Math.min(1, mouth * 1.4) - 0.75 * hollow + 0.85 * bump(m, y, 1.95, 12.0, 1.7, 0.42, 0.24) + 0.8 * bump(m, y, 2.95, 9.35, 1.0, 0.5, -0.3) + 0.55 * bump(m, y, 0, 10.4, 0.42, 1.1) + 0.75 * bump(m, y, 0, 4.15, 1.5, 0.65) - 0.35 * bump(m, y, 0, 12.4, 0.35, 0.7);
    // Which way the strands run here: rings round the eyes and the mouth, up the forehead, slanting down the cheeks.
    const eye = Math.hypot((m - 1.85) / 1.25, (y - 10.75) / 0.9), lips = Math.hypot(m / 3.6, (y - 6.15) / 1.5), brow = smooth(12.1, 12.9, y), ring = 1 - smooth(1.7, 2.3, eye), kiss = 1 - smooth(1.2, 1.75, lips);
    const run = brow > 0.5 ? x * 5.2 + Math.sin(y * 0.8) * 0.5 : ring > 0.5 ? eye * 8.5 : kiss > 0.5 ? lips * 10 : (m * 0.86 - y * 0.42) * 5.4, f = Math.abs(Math.sin(run + Math.sin(y * 1.7 + m) * 0.35)), bare = Math.max(socket, nose * 1.2, mouth);
    out += (0.13 * Math.sqrt(f) - 0.05) * (1 - Math.min(1, bare * 1.5));
    const len = Math.hypot(x, y - 10, z) || 1; x += (x / len) * out * front * 0.35; y += ((y - 10) / len) * out * front * 0.12; z += out * front * 0.95 + (1 - front) * 0.1 * f; void d;
    at.push(x, y, z); const dim = Math.max(0.04, 1 - Math.min(1, bare * 1.15) * 0.97) * (0.72 + 0.28 * hash(Math.floor(run / Math.PI) + 5)); flesh(col, f, dim);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  return mesh3(at, col, index);
}

/** The one behind the wall: bare muscle over bone, no lips, small lit eyes. The origin is under its chin. */
function giant(s: Site, fine: boolean) {
  const meat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.4 }), bone = plain("#cdb48c", { roughness: 0.42 }), dark = plain("#0c0302", { roughness: 1 }), eye = glow("#ffcf7a", 3), gum = plain("#4d1512", { roughness: 0.4 });
  const head = s.part((p) => {
    p.put(meat, face(fine)); p.ball(dark, 3.1, [0, 6.15, 1.0], [1.12, 0.5, 0.95]);
    for (const d of [-1, 1]) {
      p.ball(eye, 0.2, [d * 1.72, 10.68, 3.35], [1.15, 0.85, 0.6]);
      // Straps from the cheekbone to the jaw, over the teeth at the side; then the neck and the shoulders.
      for (let k = 0; k < 4; k++) p.put(meat, strands([[d * (3.75 - k * 0.42), 9.15 - k * 0.16, 2.35 + k * 0.42], [d * (3.72 - k * 0.3), 6.6, 2.5 + k * 0.34], [d * (3.1 - k * 0.34), 4.15, 2.15 + k * 0.3]], (u) => 0.17 + 0.26 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.12)), 5, k * 3 + d));
      p.put(meat, strands([[d * 4.1, 9.4, -0.6], [d * 3.6, 4.6, 0.2], [d * 1.5, -1.5, 1.6], [d * 0.9, -7, 1.2]], (u) => 1.0 + 0.45 * Math.sin(Math.PI * u), 13, 2 + d)); p.put(meat, strands([[d * 2.6, 6, -2], [d * 3.4, 0, -1.5], [d * 6, -3.4, -1.8], [d * 12, -6, -2.4]], (u) => 2.1 + 1.0 * u, 21, 5 + d));
    }
    p.put(meat, strands([[0, 5.2, 0.4], [0, 1, 0.8], [0, -7, 0]], (u) => 2.5 - 0.3 * Math.sin(Math.PI * u), 27, 8));
    // Two closed rows of teeth on their gums.
    for (const y of [7.12, 5.12]) p.put(gum, new THREE.TorusGeometry(3.55, 0.36, 10, 50, Math.PI), [0, y, 0.72], [Math.PI / 2, 0, 0], [1, 1.02, 1]);
    for (const row of [0, 1]) for (let k = -8; k <= 8; k++) { const a = k * 0.166, wide = [0.36, 0.33, 0.31, 0.32, 0.33, 0.33, 0.3, 0.28, 0.26][Math.abs(k)], g = new THREE.CapsuleGeometry(wide, row ? 0.42 : 0.62, 5, 12); p.put(bone, g, [Math.sin(a) * 3.62, row ? 5.58 : 6.62, 0.72 + Math.cos(a) * 3.62], [0, a, 0], [0.96, 1, 0.62]); }
  });
  const hand = (d: number) => s.part((p) => {
    for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 1.95, drop = -4.9 + Math.abs(k - 1.4) * 0.9, tilt = (k - 1.5) * 0.22 + (hash(k + d * 3) - 0.5) * 0.35, tip: V3 = [x + tilt * 1.6, drop, 1.9]; p.put(meat, strands([[x * 0.9, 0.9, -5], [x, 1.45, -1.6], [x, 0.95, 1.35], [x + tilt, drop * 0.42, 2.5], tip], (u) => 0.98 - 0.34 * u + 0.2 * Math.exp(-(((u - 0.5) / 0.07) ** 2)) + 0.15 * Math.exp(-(((u - 0.76) / 0.05) ** 2)), 11, k * 5 + d)); p.ball(meat2, 0.62, tip, [1, 1.1, 0.9]); p.ball(bone, 0.4, [tip[0], drop - 0.12, 2.4], [1, 1.35, 0.42], [-0.15, 0, 0]); }
    p.ball(meat2, 3.4, [d * 0.4, 0.2, -5.4], [1.3, 0.5, 1]);
  });
  return { head, hands: [hand(-1), hand(1)] };
}
const meat2 = new THREE.MeshStandardMaterial({ color: "#6d1a12", roughness: 0.5 });

export default {
  title,
  air: { color: "#dfd3b8", near: 26, far: 96 },
  light: { fill: ["#e8f1ff", "#c9a87c", 1.2], key: ["#ffffff", 5, [-7, 9, 6]] },
  sun: ["#fff0d2", 4.8, [-0.55, 0.62, -0.3]],
  rim: "#ffe6bd", wind: 0.8, hand: 1.1,
  lens: { blur: 0.75, sharp: 5, bloom: 0.5, vignette: 0.38, corner: new THREE.Color("#5b4a35"), shafts: 0.35, light: new THREE.Vector3(-30, 34, -80) },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow), turn: narrow ? 0 : side(i) * -0.2 }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 4.8 : 12.4; return { eye: [0, 1.7, back(w, narrow)], aim: [0, narrow ? 3 : 3.1, 0] }; }
    if (i > n) return { eye: [0, 17, END(n) + (narrow ? 47 : 41)], aim: [0, WALL + (narrow ? 5 : 6.5), END(n) - 4] };
    const [x, y, z] = spot(i, narrow);
    return { eye: [x * (narrow ? 1 : -0.6), 2.5, z + (narrow ? 10.2 : 8.4)], aim: [x * (narrow ? 1 : 0.35), y - (narrow ? 2.5 : 2.05), z], roll: side(i) * 0.012 };
  },
  via: (i, n, narrow) => (i === n ? [side(i) * -1.4, 3, spot(i, narrow)[2] - 1] : i ? [side(i) * -2, 2.3, spot(i, narrow)[2]] : [0, 2, 5]),
  build(s) {
    const { n, narrow, mobile } = s, end = END(n), long = 34 - end;
    s.sky({ high: "#3a86ff", mid: "#b9d4f5", low: "#efe0c2", sun: { at: [-0.5, 0.5, -0.7], color: "#fff6dc", size: 0.05, halo: 0.6 }, clouds: { color: "#ffffff", power: 0.85, speed: 0.014 } });
    const plaster = rough("#e6d8bc", { grain: 0.45, size: 6, bump: 2, stain: "#cdb88f" }), warm = rough("#d9bd8d", { grain: 0.45, size: 6, bump: 2, stain: "#b9945f" }), beam = timber("#5b3f29", { size: 2 }), tiles = brick("#a34a31", "#5b2519", { size: 3.6 }), base = brick("#8f8674", "#5d5648", { size: 5 }), pane = plain("#2c3a46", { roughness: 0.15, metalness: 0.4 }), iron = metal("#474c50", 0.45), wood = planks("#7b5836", { size: 2.4, boards: 4 }), path = cobbles("#a49a86", { size: 6 });
    s.floor(path, 16, long + 20, [0, 0, 24 - long / 2]); s.floor(rough("#b9a67c", { size: 9, stain: "#8f8a58" }), 130, long + 20, [0, -0.05, 24 - long / 2]);

    // Houses shoulder to shoulder, each a little different: beams, shutters, flower boxes, steep red roofs.
    const house = (d: number, z: number, k: number) => {
      const w = between(7.4, 9, k), h = between(6.6, 9.4, k + 1), deep = 8, X = d * (STREET + 1.2 + deep / 2), front = d * (STREET + 1.2), wall = hash(k + 5) > 0.45 ? plaster : warm, up = 4.1, out = 0.7;
      s.box(base, [deep, 1, w], [X, 0.5, z]); s.box(wall, [deep, up, w - 0.2], [X, up / 2, z]); s.box(wall, [deep + out * 2, h - up, w], [X, up + (h - up) / 2, z]); const f = front - d * out;
      for (const y of [up, up + 0.05 + (h - up) / 2, h - 0.15]) s.box(beam, [0.2, 0.34, w + 0.06], [f, y, z]); for (let q = 0; q <= 4; q++) s.box(beam, [0.2, h - up, 0.3], [f, up + (h - up) / 2, z + (q / 4 - 0.5) * (w - 0.3)]); for (const q of [-1, 1]) s.box(beam, [0.17, (h - up) * 0.62, 0.26], [f, up + (h - up) * 0.28, z + q * w * 0.36], [q * 0.62, 0, 0]);
      for (let q = -2; q <= 2; q++) s.box(beam, [1.3, 0.24, 0.26], [front - d * 0.15, up - 0.12, z + q * w * 0.22]);
      const windowAt = (y: number, q: number, face: number) => { s.box(pane, [0.08, 1.35, 1.05], [face, y, q]); s.box(beam, [0.14, 1.5, 0.1], [face, y, q]); s.box(beam, [0.14, 0.09, 1.1], [face, y, q]); s.box(beam, [0.2, 0.14, 1.3], [face, y + 0.74, q]); s.box(beam, [0.36, 0.14, 1.4], [face - d * 0.1, y - 0.74, q]); for (const e of [-1, 1]) s.box(wood, [0.1, 1.4, 0.52], [face - d * 0.08, y, q + e * 0.84]); if (hash(k * 7 + q) > 0.45) { s.box(wood, [0.42, 0.32, 1.3], [face - d * 0.26, y - 0.95, q]); for (let b = 0; b < 7; b++) s.ball(b % 3 ? leaf : bloom[b % 2 + (k % 2)], 0.17, [face - d * 0.28, y - 0.74 + hash(b) * 0.1, q - 0.52 + b * 0.17]); } };
      for (const q of [-0.25, 0.25]) windowAt(up + (h - up) * 0.55, z + q * w, f - d * 0.06); if (k % 2) { s.box(wood, [0.16, 2.9, 1.5], [front, 1.5, z - w * 0.2]); s.box(beam, [0.24, 0.24, 1.9], [front, 3.05, z - w * 0.2]); windowAt(2.2, z + w * 0.24, front); } else { windowAt(2.2, z - w * 0.24, front); windowAt(2.2, z + w * 0.2, front); }
      // The roof: two slopes that meet over the street side, gables to the street on every third house.
      const rise = between(3.6, 5, k + 9); if (k % 3 === 0) { s.slab(wall, [[-w / 2, 0], [w / 2, 0], [0, rise]], 0.3, [f + d * 0.2, h, z], [0, Math.PI / 2, 0]); const slope = Math.hypot(w / 2 + 0.6, rise + 0.4), a = Math.atan2(rise + 0.4, w / 2 + 0.6); for (const q of [-1, 1]) { s.box(tiles, [deep + 2.6, 0.24, slope], [X, h + rise / 2 - 0.1, z + q * (w / 4 + 0.15)], [q * a, 0, 0]); s.box(beam, [0.22, 0.4, slope], [f - d * 0.42, h + rise / 2 - 0.2, z + q * (w / 4 + 0.15)], [q * a, 0, 0]); } s.box(beam, [0.2, rise * 0.8, 0.26], [f, h + rise * 0.4, z]); s.box(beam, [0.2, 0.26, w * 0.5], [f, h + rise * 0.45, z]); }
      else { const half = deep / 2 + out, slope = Math.hypot(half + 0.6, rise), a = Math.atan2(rise, half + 0.6); for (const q of [-1, 1]) s.box(tiles, [slope, 0.24, w + 0.5], [X + q * (half + 0.6) / 2, h + rise / 2, z], [0, 0, -q * a]); s.box(wood, [0.3, 0.3, w + 0.6], [X, h + rise + 0.1, z]); s.box(wall, [1.7, 1.7, 1.8], [f + d * 1.9, h + 1.3, z]); s.box(pane, [0.08, 0.9, 0.9], [f + d * 1.02, h + 1.4, z]); s.box(tiles, [2.1, 0.2, 2.3], [f + d * 1.9, h + 2.25, z], [0, 0, d * -0.2]); }
      s.box(base, [1.1, 3.4, 1.1], [X + d * 1.5, h + rise + 0.3, z + w * 0.25]); s.can(tiles, 0.25, 0.7, [X + d * 1.5, h + rise + 2.2, z + w * 0.25]);
      return w;
    };
    const leaf = plain("#5d7a35", { roughness: 0.95 }), bloom = [plain("#d9412f", { roughness: 0.8 }), plain("#f2c14a", { roughness: 0.8 }), plain("#e8e2f5", { roughness: 0.8 })];
    for (const d of [-1, 1]) { let z = 12, k = d > 0 ? 1 : 40; while (z > end + 11) { z -= house(d, z, k++) + 0.25; } }

    // Along the street: barrels, crates, sacks, a cart, lamps.
    for (let i = 0; i < 9 + n * 2; i++) { const d = i % 2 ? 1 : -1, z = 1 - i * 5.1, x = d * (STREET - 0.1); if (z < end + 12) break; if (i % 3 === 0) { for (const [a, b] of [[0, 0], [-0.5, 1.25]]) { s.put(wood, new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.62, 0.45], [0.65, 0.8], [0.62, 1.15], [0.5, 1.6], [0, 1.6]].map(([p, q]) => new THREE.Vector2(p, q)), 24), [x + d * a, 0, z + b]); for (const y of [0.3, 1.3]) s.can(iron, 0.625, 0.09, [x + d * a, y, z + b], undefined, 0.625, 24); } } else if (i % 3 === 1) { s.box(wood, [1.4, 1.2, 1.4], [x, 0.6, z], [0, hash(i), 0]); s.box(wood, [1, 0.9, 1], [x + 0.1, 1.65, z], [0, hash(i + 4) * 2, 0]); s.ball(warm, 0.6, [x - d * 0.4, 0.4, z + 1.5], [1, 0.75, 0.8]); } else { s.rod(iron, 0.07, [x, 0, z], [x, 4.6, z]); s.box(iron, [0.6, 0.07, 0.6], [x, 4.6, z]); s.box(glow("#ffe2a6", 1.05), [0.36, 0.62, 0.36], [x, 4.95, z]); s.can(iron, 0.44, 0.34, [x, 5.42, z], [0, Math.PI / 4, 0], 0.04, 4); } }

    // Green banners over the street, and the taut wires every piece hangs from.
    const cloth = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95, map: drawing(256, 384, (g) => { g.fillStyle = "#2f5a45"; g.fillRect(0, 0, 256, 384); g.strokeStyle = "#d9c078"; g.lineWidth = 9; g.strokeRect(14, 14, 228, 356); for (const d of [-1, 1]) { g.save(); g.translate(128, 175); g.scale(d, 1); g.fillStyle = d > 0 ? "#f2efe6" : "#7fa6d8"; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(-8, 62 - k * 6); g.quadraticCurveTo(46 + k * 5, 46 - k * 22, 78 - k * 3, -8 - k * 15); g.quadraticCurveTo(34, 20 - k * 16, -8, 40 - k * 8); g.fill(); } g.restore(); } }) }); (cloth as any).ownUv = true;
    const banner = (at: V3, k: number) => { const g = new THREE.PlaneGeometry(1.9, 2.9, 8, 12).translate(0, -1.45, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 3 + p.getY(i) * 1.4 + k) * 0.1 * -p.getY(i) * 0.6); g.computeVertexNormals(); const m = new THREE.Mesh(g, cloth); m.castShadow = true; s.add(m, at); s.tick(({ t }) => { m.rotation.x = Math.sin(t * 1.3 + k) * 0.1; }); };
    for (let i = 0; i <= n + 1; i++) { const z = -5 - i * GAP; if (z < end + 47) break; s.cable(iron, 0.03, [[-STREET - 0.6, 9.2, z], [0, 8.5, z], [STREET + 0.6, 9.2, z]]); for (const x of narrow ? [-2.6, 2.6] : [-3.7, 3.7]) banner([x, 8.72, z], i * 3 + x); }
    for (let i = 1; i <= n; i++) { const [x, y, z] = spot(i, narrow); s.rod(iron, 0.026, [x, y + 0.3, z], [-STREET - 0.5, y + 4.4, z - 2.4]); s.rod(iron, 0.026, [x, y + 0.3, z], [STREET + 0.5, y + 3.6, z - 2]); s.rod(iron, 0.03, [x, y - 0.02, z], [x, y + 0.34, z]); for (const [a, b, c] of [[-STREET - 0.5, y + 4.4, z - 2.4], [STREET + 0.5, y + 3.6, z - 2]]) for (let q = 0; q < 3; q++) s.rod(iron, 0.05, [a, b, c], [a - Math.sign(a) * 0.4 + 0, b + (q - 1) * 0.3, c + (q ? 0.16 : -0.2)], 0.01); }

    // The wall, with its ribs and the great gate.
    const blocks = brick("#b5aa95", "#857b69", { size: 13 }), rib = rough("#a99e89", { size: 12, bump: 4, stain: "#8a806d" });
    s.box(blocks, [170, WALL, 6], [0, WALL / 2, end - 3]); s.box(rib, [170, 1.6, 7.2], [0, WALL - 0.5, end - 3]); s.box(rib, [170, 0.9, 6.8], [0, WALL * 0.62, end - 3]);
    for (let i = -7; i <= 7; i++) if (i) s.box(rib, [2.2, WALL, 1.6], [i * 11.5 - Math.sign(i) * 2.5, WALL / 2, end + 0.5]);
    const arch = new THREE.Shape(); arch.moveTo(-5.2, 0); arch.lineTo(-5.2, 9); arch.absarc(0, 9, 5.2, Math.PI, 0, true); arch.lineTo(5.2, 0); s.slab(rib, arch, 1.5, [0, 0, end]); const inner = new THREE.Shape(); inner.moveTo(-4.2, 0); inner.lineTo(-4.2, 9); inner.absarc(0, 9, 4.2, Math.PI, 0, true); inner.lineTo(4.2, 0); s.slab(wood, inner, 0.3, [0, 0, end + 1.45]); for (const y of [2, 6, 10]) s.box(iron, [8.6 - (y > 9 ? 0.8 : 0), 0.5, 0.2], [0, y, end + 1.85]); s.box(iron, [0.3, 13, 0.2], [0, 6.5, end + 1.86]);
    for (let i = -8; i <= 8; i++) if (Math.abs(i) > 4) { s.box(iron, [2.4, 0.8, 1.2], [i * 6, WALL + 0.8, end - 1]); s.rod(iron, 0.22, [i * 6, WALL + 1.2, end - 1], [i * 6 + 0.4, WALL + 2, end + 2.4], 0.18); }

    // It rises, takes hold, and steam rolls over the edge. Stones break off under its fingers.
    const { head, hands } = giant(s, !mobile); head.scale.setScalar(1.6);
    s.tick(({ u, t }) => {
      const k = rising(u, n), grip = smooth(n + 0.02, n + 0.32, u); head.visible = k > 0.001; head.position.set(0, WALL - 32 + k * 27 + Math.sin(t * 0.8) * 0.14, end - 9.5 + k * 4); head.rotation.x = 0.3 * k; head.rotation.y = Math.sin(t * 0.35) * 0.06;
      hands.forEach((h, i) => { h.visible = grip > 0.001; h.position.set((i ? 1 : -1) * (narrow ? 8.6 : 15), WALL + 0.6 + (1 - grip) * 7 * (grip > 0 ? 1 : 0), end - 2.2 - (1 - grip) * 3); h.rotation.x = -(1 - grip) * 0.8; h.scale.setScalar(narrow ? 1 : 1.3); });
    });
    const steam = (u: number) => smooth(n + 0.05, n + 0.35, u); for (const x of narrow ? [-6, 6] : [-15, -6, 6, 15]) smoke(s, [x, WALL - 1, end - 1], { count: mobile ? 5 : 8, tall: 16, wide: 6, lean: 5, speed: 0.12, color: "#fff4e6", opacity: 0.6, power: steam });
    const flash = s.pool("#ffe07a", 0, [0, WALL + 4, end + 4], 90, 60, [0, 0, 0]); s.tick(({ u }) => { flash.value = 1.5 * smooth(n + 0.0, n + 0.06, u) * (1 - smooth(n + 0.08, n + 0.3, u)); });
    const chunks = new THREE.InstancedMesh(stone(4), rib, 26), o = new THREE.Object3D(); chunks.frustumCulled = false; chunks.castShadow = true; s.add(chunks);
    s.tick(({ u }) => { const k = (u - n - 0.18) / 0.85; chunks.visible = k > 0; if (k > 0) { for (let i = 0; i < 26; i++) { const f = Math.max(0, k * 1.5 - hash(i) * 0.6), y = Math.max(0.3, WALL - f * f * 52); o.position.set((i % 2 ? 1 : -1) * between(7, 17, i + 3) + f * (hash(i + 5) - 0.5) * 6, y, end + 1.5 + f * between(1, 8, i + 9)); o.rotation.set(f * 7 * hash(i), f * 5, i); o.scale.setScalar(f ? between(0.25, 1.1, i + 12) : 0.001); o.updateMatrix(); chunks.setMatrixAt(i, o.matrix); } chunks.instanceMatrix.needsUpdate = true; } });

    // The name: iron letters on the stones of the street.
    const face = metal("#4b4640", 0.5), cut = plain("#8d1d16", { roughness: 0.5 });
    s.title(title, [face, cut], { at: [0, narrow ? 1.5 : 1.8, 0], width: narrow ? 4.8 : 12.4, deep: 1, gap: 26, tight: 0.6, enter: (letter, order, age) => { const up = landing((age - 0.1 - order * 0.5) / 0.7); letter.position.y = letter.userData.y + up * 11; letter.rotation.x = up * 0.4; } });
    for (const x of narrow ? [-1.8, 1.8] : [-5, -1.7, 1.7, 5]) s.rod(iron, 0.05, [x, 2.2, -0.35], [x, 0, -0.35], 0.09);
    const bird = new THREE.BufferGeometry(); bird.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.2, 0, 0, 0.25, 0.8, 0.06, 0.12], 3)); bird.computeVertexNormals(); const feather = plain("#3a3a3a", { side: THREE.DoubleSide });
    const flock = Array.from({ length: 11 }, (_, i) => { const g = new THREE.Group(), a = new THREE.Mesh(bird, feather), b = new THREE.Mesh(bird, feather); b.scale.x = -1; g.add(a, b, new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6).scale(0.8, 0.7, 2.5), feather)); s.add(g); return { g, a, b, i }; }); s.tick(({ t, u }) => flock.forEach(({ g, a, b, i }) => { const k = (t * 0.03 + i * 0.012) % 1, flap = Math.sin(t * 9 + i * 2) * 0.6; g.position.set((k - 0.5) * 80, 17 + Math.sin(t * 0.5 + i) + between(-3, 3, i) + smooth(n, n + 0.4, u) * 12, end + 22 + between(-5, 5, i + 4)); g.rotation.y = -Math.PI / 2; a.rotation.z = flap; b.rotation.z = -flap; }));
    s.motes({ count: 260, color: "#fff0cf", size: 0.032, drift: [0.5, 0.06, 0.2] });
  },
} satisfies WorldSet;
