import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { flame } from "../worlds/fire";
import { hash, type Site, type V3 } from "../worlds/site";
import { NOISE, noiseMap, snowCapped } from "./snow";

/** What stands beside the path at every stop of the winter walk. All of it is dark wood, iron and snow; only fire and leaves have a colour of their own. */
const DARK = "#1b272d";
const Y = new THREE.Vector3(0, 1, 0);

/** Grows a tree by splitting curved branches. `tips` collects where the thinnest twigs end. */
export function growTree(seed: number, o: { tall?: number; thick?: number; depth?: number; spread?: number; tips?: THREE.Vector3[] } = {}) {
  const parts: THREE.BufferGeometry[] = [], depth = o.depth ?? 5; let n = seed * 100;
  const limb = (from: THREE.Vector3, to: THREE.Vector3, a: number, b: number, sides: number) => { const d = to.clone().sub(from), g = new THREE.CylinderGeometry(b, a, d.length() * 1.03, sides, 1, true).translate(0, d.length() / 2, 0); parts.push(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())).translate(from.x, from.y, from.z)); if (b > 0.09) parts.push(new THREE.SphereGeometry(b * 1.01, sides, 6).translate(to.x, to.y, to.z)); };
  const grow = (from: THREE.Vector3, way: THREE.Vector3, long: number, r: number, left: number) => {
    const bends = left > 2 ? 3 : 2, sides = left > 3 ? 9 : left > 1 ? 5 : 3; let p = from, d = way.clone();
    for (let i = 0; i < bends; i++) {
      d = d.add(new THREE.Vector3((hash(n++) - 0.5) * 0.42, 0.1 + hash(n++) * 0.08, (hash(n++) - 0.5) * 0.42)).normalize();
      const next = p.clone().addScaledVector(d, long / bends); limb(p, next, r * (1 - (i / bends) * 0.38), r * (1 - ((i + 1) / bends) * 0.38), sides);
      // Side shoots along the way, so no branch is a bare stick.
      if (left > 0 && left < depth && i < bends - 1 && hash(n++) > 0.35) { const a = hash(n++) * 6.28; grow(next, d.clone().multiplyScalar(0.7).add(new THREE.Vector3(Math.cos(a) * 0.75, 0.15, Math.sin(a) * 0.75)).normalize(), long * 0.5, r * 0.34, Math.max(0, left - 2)); }
      p = next;
    }
    if (!left) { o.tips?.push(p); return; }
    const twigs = left > 3 ? 3 : 2, turn = hash(n++) * 6.28;
    for (let i = 0; i < twigs; i++) { const a = turn + (i / twigs) * 6.28 + hash(n++) * 0.9, wide = (o.spread ?? 0.62) * (0.65 + hash(n++) * 0.6); grow(p, d.clone().add(new THREE.Vector3(Math.cos(a) * wide, 0.02, Math.sin(a) * wide)).normalize(), long * (0.62 + hash(n++) * 0.16), r * 0.6, left - 1); }
  };
  grow(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3((hash(seed) - 0.5) * 0.3, 1, 0).normalize(), o.tall ?? 2.5, o.thick ?? 0.25, depth);
  return mergeGeometries(parts.map((g) => { g.deleteAttribute("uv"); return g; }));
}

/** A fir whose layers droop under snow. */
export function firTree(seed: number) {
  const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.06, 0.16, 1.4, 6).translate(0, 0.5, 0)], layers = 13;
  for (let k = 0; k < layers; k++) {
    const f = k / (layers - 1), r = 1.75 * (1 - f) ** 0.85 + 0.12, sides = 46, g = new THREE.ConeGeometry(r, 0.95 - f * 0.3, sides, 3, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z), a = Math.round((Math.atan2(z, x) / 6.2832) * sides), edge = q / r, pull = 1 - edge * ((a % 2 ? 0.26 : 0) + 0.2 * hash(Math.floor(a / 4) + k * 13)) * (0.7 + 0.6 * hash(a + k * 31 + seed)); p.setXYZ(i, x * pull, p.getY(i) - edge * edge * (0.24 + 0.2 * hash(a + k * 17 + seed * 3)) * (1 - f * 0.6), z * pull); }
    g.computeVertexNormals(); parts.push(g.rotateY(hash(k + seed) * 6).translate((hash(k + seed) - 0.5) * 0.06, 1.15 + f * 4.1, 0));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** Pale bark with dark cracks that run up the trunk. */
function whiteBark() {
  const m = new THREE.MeshStandardMaterial({ color: "#f3f8fb", roughness: 0.9 });
  m.onBeforeCompile = (s) => {
    s.uniforms.noiseMap = { value: noiseMap };
    s.vertexShader = "varying vec3 vAt;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vAt = position;");
    s.fragmentShader = `varying vec3 vAt; ${NOISE} float crack(vec3 p) { float a = noise2(vec2((p.x + p.z) * 13.0, p.y * 1.5)) * 0.6 + noise2(vec2((p.x - p.z) * 27.0, p.y * 3.4) + 9.0) * 0.4; return smoothstep(0.62, 0.8, a); }\n` + s.fragmentShader
      .replace("#include <color_fragment>", "#include <color_fragment>\n float k = crack(vAt); diffuseColor.rgb *= 1.0 - k * vec3(0.5, 0.4, 0.3);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n normal = normalize(normal + vec3(crack(vAt + vec3(0.02, 0.0, 0.0)) - crack(vAt), 0.0, 0.0) * 0.5);");
  };
  return m;
}

export interface SightPlace { at: V3; turn: number }

export function sights(s: Site, places: SightPlace[], ground: (x: number, z: number) => number) {
  const iron = snowCapped(new THREE.MeshStandardMaterial({ color: "#33434d", roughness: 0.38, metalness: 0.55 }), 0.55, 0.85), wood = snowCapped(new THREE.MeshStandardMaterial({ color: DARK, roughness: 1 })), coal = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff7a2a").multiplyScalar(1.6), toneMapped: false });
  const at = ({ at: [x, , z], turn }: SightPlace, dx: number, dy: number, dz: number, free = false): V3 => { const c = Math.cos(turn), n = Math.sin(turn), X = x + dx * c + dz * n, Z = z - dx * n + dz * c; return [X, dy + (free ? 0 : ground(X, Z)), Z]; };

  /** A sword, point down. `long` is the length of the blade. */
  const sword = (p: V3, turn: V3, long = 1.7, grip = true) => {
    const e = new THREE.Euler(...turn, "YXZ"), m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, 1, 1)), add = (g: THREE.BufferGeometry, x: number, y: number) => s.put(iron, g.translate(x, y, 0).applyMatrix4(m));
    if (!grip) { add(new THREE.CylinderGeometry(0.082, 0.09, long - 0.34, 4).scale(1, 1, 0.32), 0, (long - 0.34) / 2); add(new THREE.ConeGeometry(0.082, 0.34, 4).scale(1, 1, 0.32), 0, long - 0.17); }
    if (grip) { add(new THREE.CylinderGeometry(0.075, 0.05, long, 4).scale(1, 1, 0.3), 0, long / 2); add(new THREE.BoxGeometry(0.5, 0.07, 0.09), 0, long); add(new THREE.CylinderGeometry(0.033, 0.033, 0.36, 7), 0, long + 0.2); add(new THREE.SphereGeometry(0.065, 10, 8), 0, long + 0.42); }
  };
  const brazier = (p: V3, tall = 1.25, fire = 1.35) => {
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.4; s.rod(iron, 0.035, [p[0] + Math.cos(a) * 0.44, p[1] - 0.15, p[2] + Math.sin(a) * 0.44], [p[0] + Math.cos(a) * 0.2, p[1] + tall, p[2] + Math.sin(a) * 0.2]); }
    s.put(iron, new THREE.CylinderGeometry(0.44, 0.24, 0.36, 14, 1, true), [p[0], p[1] + tall, p[2]]); s.put(iron, new THREE.TorusGeometry(0.44, 0.035, 8, 22), [p[0], p[1] + tall + 0.18, p[2]], [Math.PI / 2, 0, 0]);
    for (let k = 0; k < 9; k++) s.put(coal, new THREE.DodecahedronGeometry(0.1, 0), [p[0] + Math.cos(k * 2.4) * 0.09 * Math.sqrt(k), p[1] + tall + 0.13, p[2] + Math.sin(k * 2.4) * 0.09 * Math.sqrt(k)], [k, k * 2, 0]);
    flame(s, [p[0], p[1] + tall + 0.12, p[2]], fire);
  };

  // 1. The watch: swords in the snow around a fire.
  { const p = places[0]; brazier(at(p, 0, 0, 0), 1.3, 1.6); for (let k = 0; k < 9; k++) { const a = -0.5 + k * 0.62, r = 1.35 + hash(k) * 0.5; sword(at(p, Math.cos(a) * r, -0.4, Math.sin(a) * r), [(hash(k + 3) - 0.5) * 0.35, hash(k) * 3, (hash(k + 5) - 0.5) * 0.4], 1.35 + hash(k + 7) * 0.35); } }
  // 2. Fire and blood: a row of torches, and the dragon above (it flies on its own).
  { const p = places[1]; brazier(at(p, 0.1, 0, 0.3), 1.5, 2.1); for (const [dx, dz] of [[-1.3, -1.8], [1.2, -2.4], [-0.6, -4.6]]) { const q = at(p, dx, 0, dz); s.rod(wood, 0.07, [q[0], q[1] - 0.2, q[2]], [q[0] + 0.05, q[1] + 2.3, q[2]], 0.05); s.can(iron, 0.15, 0.3, [q[0] + 0.05, q[1] + 2.35, q[2]], undefined, 0.2, 9); flame(s, [q[0] + 0.05, q[1] + 2.42, q[2]], 0.95); } }
  // 3. The old tree of the north: white bark, a face, red leaves that never fall in winter.
  { const p = places[2], tips: THREE.Vector3[] = [], bark = whiteBark(), g = growTree(7, { tall: 2.1, thick: 0.42, depth: 5, spread: 0.85, tips }), o = at(p, 0, 0, 0);
    s.put(bark, g, o, [0, p.turn, 0]);
    const leaf = new THREE.Shape(); leaf.moveTo(0, 0); for (const [x, y] of [[0.05, 0.05], [0.15, 0.03], [0.1, 0.1], [0.16, 0.18], [0.06, 0.16], [0, 0.27], [-0.06, 0.16], [-0.16, 0.18], [-0.1, 0.1], [-0.15, 0.03], [-0.05, 0.05]]) leaf.lineTo(x, y);
    const red = new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.7, side: THREE.DoubleSide, emissive: "#5c0f10", emissiveIntensity: 0.5 }), each = s.mobile ? 7 : 15, q = new THREE.Quaternion().setFromAxisAngle(Y, p.turn);
    s.crowd(red, new THREE.ShapeGeometry(leaf), tips.length * each, (i) => { const t = tips[Math.floor(i / each)].clone().applyQuaternion(q), r = 0.42; return { at: [o[0] + t.x + (hash(i) - 0.5) * r * 2, o[1] + t.y + (hash(i + 0.4) - 0.6) * r * 1.6, o[2] + t.z + (hash(i + 0.7) - 0.5) * r * 2], turn: [hash(i + 2) * 6, hash(i + 3) * 6, hash(i + 4) * 6], size: 0.7 + hash(i + 5) * 0.7, color: ["#b3191d", "#d42a26", "#8c1218"][i % 3] }; });
    const face = new THREE.MeshBasicMaterial({ color: "#7d1416" }), look = (dx: number, dy: number, w: number, h: number, tilt: number) => { const c = Math.cos(p.turn), n = Math.sin(p.turn), z = 0.4; s.put(face, new THREE.SphereGeometry(1, 12, 8), [o[0] + dx * c + z * n, o[1] + dy, o[2] - dx * n + z * c], [0, p.turn, tilt], [w, h, 0.05]); };
    look(-0.15, 1.2, 0.1, 0.026, -0.42); look(0.15, 1.2, 0.1, 0.026, 0.42); look(-0.14, 1.16, 0.05, 0.034, 0); look(0.14, 1.16, 0.05, 0.034, 0); look(0, 0.8, 0.13, 0.03, 0); look(0, 0.77, 0.08, 0.05, 0); for (const [x, y, h] of [[-0.16, 0.97, 0.19], [-0.11, 1.04, 0.1], [0.16, 0.93, 0.23], [0.12, 1.03, 0.11], [0.03, 0.66, 0.1]]) look(x, y, 0.009, h, 0);
    for (let k = 0; k < 70; k++) { const a = k * 2.4, r = 0.5 + Math.sqrt(k) * 0.24, l = at(p, Math.cos(a) * r, 0.03, Math.sin(a) * r); s.put(face, new THREE.ShapeGeometry(leaf), l, [-1.4, hash(k) * 6, 0], 0.8); }
  }
  // 4. The throne of blades, on two steps in the snow.
  { const p = places[3], block = snowCapped(new THREE.MeshStandardMaterial({ color: "#2a3942", roughness: 0.85 })), local = new THREE.Group(); local.position.set(...at(p, 0, 0, 0)); local.rotation.y = p.turn;
    const spun = (x: number, y: number, z: number): V3 => at(p, x, y, z, true).map((v, i) => (i === 1 ? y + local.position.y : v)) as V3;
    for (const [w, h, d, y, z] of [[3.3, 0.34, 2.7, 0.05, 0.1], [2.6, 0.32, 2.0, 0.36, -0.05]]) s.box(block, [w, h, d], spun(0, y, z), [0, p.turn, 0]);
    s.box(iron, [1.15, 0.55, 0.95], spun(0, 0.8, 0), [0, p.turn, 0]); s.box(iron, [1.15, 1.7, 0.2], spun(0, 1.5, -0.45), [0, p.turn, 0]);
    // The back: a fan of swords, points up, in three rows.
    for (let row = 0; row < 3; row++) for (let k = 0, c = 15 - row * 2; k < c; k++) { const f = k / (c - 1) - 0.5, long = 2.5 + row * 0.42 - Math.abs(f) * 1.7 + (hash(k + row * 20) - 0.5) * 0.35; sword(spun(f * 1.05, 0.75, -0.42 - row * 0.09), [0, p.turn, -f * (1.0 + row * 0.12)], long, false); }
    for (const x of [-1, 1]) { for (let k = 0; k < 6; k++) sword(spun(x * (0.62 + k * 0.035), 0.5, -0.4 + k * 0.17), [0.12 + k * 0.03, p.turn, -x * (0.12 + hash(k) * 0.16)], 0.75 + hash(k + x) * 0.28, false); s.rod(iron, 0.07, spun(x * 0.66, 1.25, -0.45), spun(x * 0.66, 1.2, 0.55)); sword(spun(x * 0.72, 1.24, 0.72), [Math.PI / 2 - 0.05, p.turn + Math.PI, 0], 1.0); }
    for (let k = 0; k < 11; k++) sword(spun((k / 10 - 0.5) * 1.05, 0.52, 0.5), [0.16, p.turn, (hash(k) - 0.5) * 0.14], 0.5, false);
  }
  // 5. The castle's outpost: a watchtower behind sharpened stakes.
  { const p = places[4], legs: [number, number][] = [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]], c = at(p, 0, 0, -1.4), lit = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffb35c").multiplyScalar(1.5), toneMapped: false });
    for (const [x, z] of legs) s.rod(wood, 0.12, [c[0] + x * 1.12, c[1] - 0.3, c[2] + z * 1.12], [c[0] + x * 0.85, c[1] + 4.1, c[2] + z * 0.85], 0.1);
    for (const [[a, b], [d, e]] of [[legs[0], legs[1]], [legs[1], legs[3]], [legs[3], legs[2]], [legs[2], legs[0]]]) { s.rod(wood, 0.055, [c[0] + a * 1.08, c[1] + 0.5, c[2] + b * 1.08], [c[0] + d * 0.94, c[1] + 2.5, c[2] + e * 0.94]); s.rod(wood, 0.055, [c[0] + d * 1.08, c[1] + 0.5, c[2] + e * 1.08], [c[0] + a * 0.94, c[1] + 2.5, c[2] + b * 0.94]); s.rod(wood, 0.07, [c[0] + a, c[1] + 2.6, c[2] + b], [c[0] + d, c[1] + 2.6, c[2] + e]); }
    s.box(wood, [2.5, 0.14, 2.5], [c[0], c[1] + 3.0, c[2]]); for (const [x, z, w, d] of [[0, 1.05, 2.1, 0.1], [0, -1.05, 2.1, 0.1], [1.05, 0, 0.1, 2.1], [-1.05, 0, 0.1, 2.1]]) s.box(wood, [w, 0.72, d], [c[0] + x, c[1] + 3.42, c[2] + z]);
    s.box(lit, [1.7, 0.42, 1.7], [c[0], c[1] + 4.0, c[2]]); for (let k = -2; k < 3; k++) { s.box(wood, [0.07, 0.5, 0.07], [c[0] + k * 0.42, c[1] + 4.0, c[2] + 0.88]); s.box(wood, [0.07, 0.5, 0.07], [c[0] + k * 0.42, c[1] + 4.0, c[2] - 0.88]); }
    s.put(wood, new THREE.ConeGeometry(1.95, 1.25, 4, 1), [c[0], c[1] + 4.85, c[2]], [0, Math.PI / 4, 0]);
    for (let k = 0; k < 9; k++) { const q = at(p, -1.9 + k * 0.45, 0, 0.9 + Math.sin(k * 1.3) * 0.15), h = 1.35 + hash(k) * 0.4; s.can(wood, 0.13, h, [q[0], q[1] + h / 2 - 0.2, q[2]], [0.12, 0, (hash(k + 2) - 0.5) * 0.14], 0.11, 7); s.put(wood, new THREE.ConeGeometry(0.11, 0.34, 7), [q[0], q[1] + h - 0.04, q[2] + 0.08 * h], [0.12, 0, 0]); }
    brazier(at(p, 1.9, 0, 0.4), 1.1, 1.2);
  }
  // 6. Winter is coming: shards of ice in a spiral, cold light inside.
  { const p = places[5], ice = new THREE.MeshPhysicalMaterial({ color: "#8ec5ff", roughness: 0.12, clearcoat: 1, emissive: "#3a86ff", emissiveIntensity: 0.55, flatShading: true });
    for (let k = 0; k < 30; k++) { const a = k * 0.52, r = 0.25 + k * 0.075, q = at(p, Math.cos(a) * r, 0, Math.sin(a) * r), h = 2.9 - k * 0.075 + hash(k) * 0.5; s.put(ice, new THREE.CylinderGeometry(0.02, 0.19, h, 5, 1).translate(0, h / 2 - 0.25, 0), q, [Math.sin(a) * 0.22, hash(k) * 3, -Math.cos(a) * 0.22 - 0.05]); } }
  // The gate's torches.
  return { iron, wood, brazier };
}

/** A dragon crossing the sky, wings beating in the shader. Only a dark shape against the light, as from far below. */
export function dragon() {
  const p: number[] = [], beat: number[] = [], tri = (a: number[], b: number[], c: number[]) => { for (const v of [a, b, c]) { p.push(v[0], v[1], v[2]); beat.push(v[3] ?? 0); } };
  // The spine from nose (-z) to the end of the tail, as rings of four points.
  const spine: [z: number, y: number, w: number, h: number][] = [[-3.6, 0.42, 0.03, 0.03], [-3.3, 0.5, 0.13, 0.12], [-3.0, 0.52, 0.17, 0.17], [-2.7, 0.46, 0.1, 0.12], [-2.0, 0.22, 0.12, 0.15], [-1.3, 0.05, 0.22, 0.24], [-0.6, 0, 0.42, 0.36], [0.2, 0, 0.44, 0.34], [1.0, 0.02, 0.24, 0.22], [2.1, 0.04, 0.13, 0.13], [3.3, 0.02, 0.07, 0.07], [4.5, 0.1, 0.03, 0.03]];
  const ring = ([z, y, w, h]: number[]) => [[w, y, z], [0, y + h, z], [-w, y, z], [0, y - h, z]];
  for (let i = 0; i < spine.length - 1; i++) { const a = ring(spine[i]), b = ring(spine[i + 1]); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; tri(a[k], b[k], a[n]); tri(a[n], b[k], b[n]); } }
  for (const s of [-1, 1]) {
    tri([s * 0.06, 0.6, -3.0], [s * 0.12, 0.62, -2.9], [s * 0.3, 0.85, -2.3]); tri([0, 0.1, 4.2], [s * 0.42, 0.1, 4.8], [0, 0.1, 5.3]);
    // The wing: an arm, and skin stretched between long fingers.
    const root = [s * 0.35, 0.12, -0.6, 0], back = [s * 0.35, 0.05, 1.0, 0], elbow = [s * 1.7, 0.2, -0.9, 1.7], wrist = [s * 3.0, 0.2, -1.5, 3.0], tips = [[s * 6.2, 0.1, -0.5, 6.2], [s * 5.3, 0.1, 1.1, 5.3], [s * 3.9, 0.1, 1.9, 3.9], [s * 2.1, 0.08, 1.9, 2.1]], dips = [[s * 5.1, 0.12, 0.1, 5.1], [s * 4.1, 0.12, 1.05, 4.1], [s * 2.8, 0.12, 1.35, 2.8], [s * 1.2, 0.08, 1.15, 1.2]];
    tri(root, elbow, dips[3]); tri(root, dips[3], back); tri(elbow, wrist, tips[3]); tri(elbow, tips[3], dips[3]); tri(wrist, tips[0], dips[0]); tri(wrist, dips[0], tips[1]); tri(wrist, tips[1], dips[1]); tri(wrist, dips[1], tips[2]); tri(wrist, tips[2], dips[2]); tri(wrist, dips[2], tips[3]);
    for (const t of tips.slice(0, 3)) tri(wrist, t, [t[0], t[1] - 0.12, t[2] + 0.1, t[3]]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("beat", new THREE.Float32BufferAttribute(beat, 1)); g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { time: { value: 0 }, dark: { value: new THREE.Color("#22333d") }, air: { value: new THREE.Color("#8fbcf0") } },
    vertexShader: `attribute float beat; uniform float time; varying float vFar, vEdge; void main() { vec3 p = position; float w = time * 2.6, out1 = min(beat, 3.0), out2 = max(0.0, beat - 3.0);
      p.y += sin(w) * out1 * 0.42 + sin(w - 0.9) * out2 * 0.62 + sin(w - 0.4) * -0.14 * (1.0 - min(1.0, beat)); p.x *= 1.0 - 0.1 * abs(sin(w)) * step(0.5, beat); p.y += sin(p.z * 0.8 - w * 0.5) * 0.1 * smoothstep(0.8, 4.0, p.z);
      vEdge = smoothstep(0.4, 1.4, beat); vec4 m = modelViewMatrix * vec4(p, 1.0); vFar = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: "varying float vFar, vEdge; uniform vec3 dark, air; void main() { vec3 c = mix(dark, dark * 1.5 + vec3(0.02, 0.05, 0.1), vEdge); gl_FragColor = vec4(mix(c, air, smoothstep(24.0, 90.0, vFar) * 0.6), 1.0);\n#include <colorspace_fragment>\n}",
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  return mesh;
}
