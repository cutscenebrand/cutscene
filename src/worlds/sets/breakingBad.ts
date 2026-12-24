import * as THREE from "three";
import title from "../titles/breaking-bad";
import { METRE, camper } from "../camper";
import { blueGlass, glassware, lab, liquid } from "../lab";
import { puff } from "../props";
import { NOISE, noiseMap, snowMaterial } from "../../film/snow";
import { back, between, drawing, hash, landing, metal, plain, rough, smooth, timber, type Site, type V3 } from "../site";
import type { WorldSet } from "../types";

/** The desert, drawn like the winter walk: dark wood under the brand's blue sky. The ground is a real desert: golden sand, rust-red shade and red table mountains. */
const DARK = "#1b272d", GAP = 12, FIRST = 11, HOOK = 4.5;
const side = (i: number) => (i % 2 ? 1 : -1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 1.1 : 2.5), HOOK, -FIRST - (i - 1) * GAP];
const sunk = (u: number) => smooth(0.1, 0.5, u) * 6.5;
const END = (n: number) => -FIRST - (n - 1) * GAP - 34;
/** The van stands across the end of the track. Turns a point in it, in metres, into a point of the place. */
const TURN = -0.42, parked = (narrow: boolean) => (narrow ? 1 : 1.2);
const inVan = (n: number, narrow: boolean, [x, y, z]: V3): V3 => [parked(narrow) + METRE * (x * Math.cos(TURN) + z * Math.sin(TURN)), METRE * y, END(n) + METRE * (z * Math.cos(TURN) - x * Math.sin(TURN))];
/** Flat on the track and around the name, dunes beside it. */
let yard = -999;
const sandAt = (x: number, z: number) => { const away = smooth(11, 20, Math.hypot(x, z - yard)) * smooth(2.6, 8, Math.abs(x)) * (z > -4 ? smooth(8, 14, Math.abs(x)) : 1); return away * (0.55 + 0.5 * Math.sin(x * 0.33 + z * 0.14) + 0.35 * Math.sin(x * 0.15 - z * 0.23 + 1.3)) + Math.max(0, (Math.abs(x) - 12) / 16) ** 2 * 2.6; };

/** Table mountains in three far rows, each paler than the one before it. They keep their distance as you walk. */
function mesas(s: Site) {
  const group = new THREE.Group(), foot = new THREE.Color("#f3cf9b");
  [[84, 15, "#d79a78"], [74, 10.5, "#cc7a50"], [64, 6.5, "#b95f38"]].forEach(([far, tall, color], r) => {
    const p: number[] = [], c: number[] = [], index: number[] = [], n = 420, top = new THREE.Color(color as string);
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * 200, cell = x / (15 + r * 5) + r * 3.7, id = Math.floor(cell), f = cell - id, wide = 0.26 + hash(id + r * 9) * 0.18, d = Math.abs(f - 0.5), wear = (hash(Math.floor(x * 1.6) + r) - 0.5) * 0.045;
      // A flat top, a steep cliff, then a long slope of rubble.
      const cliff = 1 - smooth(wide - 0.045, wide + 0.01, d + wear), slope = 1 - smooth(wide - 0.05, 0.5, d), on = hash(id * 3 + r) > 0.3 ? 1 : 0.2, h = (0.35 + hash(id + 5) * 0.65) * on * (tall as number);
      p.push(x, 1 + h * (cliff * 0.4 + slope * 0.6) + (hash(Math.floor(x * 0.9) + 40) - 0.5) * 0.25 * cliff, -far, x, -4, -far); c.push(top.r, top.g, top.b, foot.r, foot.g, foot.b);
      if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(index);
    const mesh = new THREE.Mesh(g, strata(r)); mesh.frustumCulled = false; group.add(mesh);
  });
  s.add(group); s.tick(({ camera }) => group.position.set(camera.position.x * 0.8, 0, camera.position.z));
}

/** Rock in layers: bands of red and cream, cracks down the cliffs, and one side of every ledge in the sun. */
function strata(row: number) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, toneMapped: false }), power = [0.5, 0.75, 1][row];
  m.onBeforeCompile = (shader) => {
    shader.uniforms.noiseMap = { value: noiseMap }; shader.uniforms.power = { value: power };
    shader.vertexShader = `varying vec3 vAt;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\n vAt = position;");
    shader.fragmentShader = `varying vec3 vAt; uniform float power; ${NOISE}\n${shader.fragmentShader}`.replace("#include <color_fragment>", `#include <color_fragment>
      float y = vAt.y + noise2(vec2(vAt.x * 0.22, 3.0)) * 0.7, band = noise2(vec2(vAt.x * 0.04, y * 2.1)) * 0.6 + noise2(vec2(vAt.x * 0.1, y * 5.5)) * 0.4;
      float crack = noise2(vec2(vAt.x * 2.6, y * 0.22 + 7.0)), side = noise2(vec2(vAt.x * 1.1 + 0.35, y * 0.3)) - noise2(vec2(vAt.x * 1.1 - 0.35, y * 0.3)), high = smoothstep(0.6, 3.0, vAt.y);
      diffuseColor.rgb *= 1.0 + power * high * ((band - 0.5) * 0.55 + side * 0.55 - smoothstep(0.62, 0.9, crack) * 0.3);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.62, 0.42), power * high * smoothstep(0.62, 0.8, band) * 0.35);`);
  };
  return m;
}
/** A stone with its corners worn off. */
function boulder() {
  const g = new THREE.IcosahedronGeometry(0.3, 2), v = g.attributes.position, d = new THREE.Vector3();
  for (let k = 0; k < v.count; k++) { d.fromBufferAttribute(v, k).normalize(); const flat = Math.min(1, 1 / Math.max(...[[0.9, 0.3, 0.2], [-0.5, 0.8, 0.3], [0.1, 0.5, -0.85], [-0.8, -0.2, -0.5], [0.3, 0.2, 0.93], [0.6, 0.75, -0.3], [-0.4, 0.1, 0.9]].map(([x, y, z]) => (d.x * x + d.y * y + d.z * z) * 1.22), 1)); d.multiplyScalar(0.3 * flat * (1 + 0.05 * Math.sin(d.x * 11 + d.y * 7) * Math.cos(d.z * 9))); v.setXYZ(k, d.x, d.y, d.z); }
  g.computeVertexNormals(); return g;
}

/** A tall cactus with ribs down its sides and arms that bend up. */
function cactus(seed: number) {
  const s: THREE.BufferGeometry[] = [], ribs = 11;
  const trunk = (points: THREE.Vector3[], r: number, steps: number) => {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, ribs * 4, false), p = g.attributes.position, path = g.parameters.path as THREE.Curve<THREE.Vector3>, m = new THREE.Vector3(), at = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) { path.getPointAt(i / steps, m); for (let k = 0; k <= ribs * 4; k++) { const n = i * (ribs * 4 + 1) + k, dent = (0.86 + 0.14 * Math.abs(Math.cos((k / 4) * Math.PI))); at.fromBufferAttribute(p, n).sub(m).multiplyScalar(dent).add(m); p.setXYZ(n, at.x, at.y, at.z); } }
    g.computeVertexNormals(); s.push(tint(g.toNonIndexed(), points[0], r));
    // Bundles of pale spines along every rib.
    const N = g.attributes.normal, needles: number[] = [], out = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 1; i < steps; i++) for (let k = 0; k < ribs * 4; k += 4) for (let q = 0; q < 2; q++) { const n = i * (ribs * 4 + 1) + k; at.fromBufferAttribute(p, n); if (q) { a.fromBufferAttribute(p, n + ribs * 4 + 1); at.lerp(a, 0.5); } out.fromBufferAttribute(N, n); for (const d of [-0.8, 0.1, 0.9]) { b.crossVectors(out, up).normalize().multiplyScalar(d * 0.7).add(out).addScaledVector(up, (hash(n + d + q) - 0.4) * 0.9).normalize().multiplyScalar(0.075 + hash(n + d * 3) * 0.05); a.crossVectors(b, up).normalize().multiplyScalar(0.0045); needles.push(at.x - a.x, at.y - a.y, at.z - a.z, at.x + a.x, at.y + a.y, at.z + a.z, at.x + b.x, at.y + b.y, at.z + b.z); } }
    const thorn = new THREE.BufferGeometry(); thorn.setAttribute("position", new THREE.Float32BufferAttribute(needles, 3)); thorn.computeVertexNormals(); thorn.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(needles.length).map((_, i) => [0.82, 0.7, 0.45][i % 3]), 3)); s.push(thorn);
    const end = points[points.length - 1]; s.push(tint(new THREE.SphereGeometry(r * 0.94, 22, 10, 0, 6.2832, 0, 1.6).translate(end.x, end.y - 0.01, end.z).toNonIndexed(), end, r));
  };
  const tall = 3.4 + hash(seed) * 1.6; trunk([new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0.03, tall * 0.5, 0), new THREE.Vector3(0, tall, 0)], 0.32, 26);
  const arms = 1 + Math.floor(hash(seed + 1) * 2.6);
  for (let k = 0; k < arms; k++) { const a = k * 2.7 + hash(seed + k) * 1.2, y = tall * (0.34 + hash(seed + k + 4) * 0.22), x = Math.cos(a), z = Math.sin(a), up = 0.9 + hash(seed + k + 8) * 1.2; trunk([new THREE.Vector3(x * 0.15, y, z * 0.15), new THREE.Vector3(x * 0.62, y + 0.04, z * 0.62), new THREE.Vector3(x * 0.86, y + 0.36, z * 0.86), new THREE.Vector3(x * 0.9, y + 0.36 + up, z * 0.9)], 0.2, 22); }
  const total = s.reduce((n, g) => n + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "color"]) { const all = new Float32Array(total * 3); let o = 0; for (const g of s) { all.set(g.attributes[name].array as Float32Array, o); o += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(all, 3)); }
  return out;
}

/** Green that is dark in the furrows, yellowish on the ribs, and corky near the ground. */
function tint(g: THREE.BufferGeometry, root: THREE.Vector3, r: number) {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), low = new THREE.Color("#2b4a2c"), high = new THREE.Color("#7f9a5c"), cork = new THREE.Color("#8b6f4a"), q = new THREE.Color(), out = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { out.fromBufferAttribute(n, i); const a = Math.atan2(p.getZ(i) - root.z, p.getX(i) - root.x), ridge = Math.abs(Math.cos(a * 5.5)), spots = hash(Math.floor(p.getY(i) * 5) + Math.floor(a * 3) * 7); q.copy(low).lerp(high, 0.12 + 0.62 * ridge ** 3 + spots * 0.14).lerp(cork, Math.max(0, 1 - p.getY(i) / 0.9) * 0.6 * (r > 0.25 ? 1 : 0)); c.set([q.r, q.g, q.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g;
}

export default {
  title,
  air: { color: "#f3d3a2", near: 20, far: 92 },
  light: { fill: ["#ffffff", "#e8b57c", 1.25], key: ["#ffffff", 5, [-7, 11, -7]] },
  sun: ["#fff6e6", 5.2, [-0.42, 0.6, -0.68]],
  rim: "#ffe2b4", wind: 0.8, hand: 0.8,
  lens: { blur: 0.8, sharp: 4.4, bloom: 0.55, vignette: 0.4, corner: new THREE.Color("#c98a55"), shafts: 0.6, light: new THREE.Vector3(-22, 26, -90) },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow), turn: narrow ? 0 : side(i) * -0.24, size: narrow ? 0.74 : 0.94 }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 4.7 : 13.4; return { eye: [0, narrow ? 1.7 : 1.3, back(w, narrow)], aim: [0, narrow ? 0.8 : 1.15, 0] }; }
    // To the door, through it, and along the laboratory.
    if (i === n + 2) return { eye: inVan(n, narrow, [1.12, 1.75, narrow ? 4.7 : 4.3]), aim: inVan(n, narrow, [0.93, 1.6, 0]) };
    if (i === n + 3) return { eye: inVan(n, narrow, [narrow ? 0.9 : 0.98, 2.08, narrow ? 1.5 : 0.98]), aim: inVan(n, narrow, [narrow ? 0.72 : 0.86, narrow ? 1.8 : 1.94, -1]) };
    if (i > n + 3) return { eye: inVan(n, narrow, [narrow ? 2.1 : 1.75, 2.12, 0.12]), aim: inVan(n, narrow, [-3, 1.58, -0.02]) };
    if (i > n) return { eye: [narrow ? 0 : -1.5, 2.6, END(n) + (narrow ? 42 : 25)], aim: [narrow ? 1.2 : 0.4, narrow ? 0.2 : 2.1, END(n)] };
    const [x, y, z] = spot(i, narrow);
    return { eye: [x * (narrow ? 0.95 : -0.35), 2.2, z + (narrow ? 9.6 : 8.9)], aim: [x * (narrow ? 1 : 0.3), y - (narrow ? 2.6 : 2.45), z], roll: side(i) * 0.006 };
  },
  via: (i, n, narrow) => (i > n ? (i === n + 2 ? inVan(n, narrow, [0.96, 1.95, 1.6]) : undefined) : i ? [0, 1.9, spot(i, narrow)[2] + 0.5] : [0, 2.1, 5]),
  build(s) {
    const { n, narrow, mobile } = s, end = yard = END(n), sunAt: V3 = [-0.22, 0.26, -0.94];
    s.sky({ high: "#3a86ff", mid: "#a5d0fb", low: "#fbe3bd", sun: { at: sunAt, color: "#ffffff", size: 0.045, halo: 0.9 }, clouds: { color: "#f4faff", power: 0.75, speed: 0.012 } });
    mesas(s);
    const long = 60 - end + 40, g = new THREE.PlaneGeometry(110, long, 110, Math.round(long)).rotateX(-Math.PI / 2).translate(0, 0, 22 - long / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, sandAt(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const dunes = new THREE.Mesh(g, snowMaterial({ lit: "#f0b565", shade: "#cf8442", deep: "#9a5230", feet: false, glitter: 0.5, grain: 1 })); dunes.receiveShadow = true; s.add(dunes);

    const wood = timber("#33414a", { size: 1.5 }), iron = new THREE.MeshStandardMaterial({ color: "#2b3940", roughness: 0.45, metalness: 0.5 }), barrel = rough("#3a7fe8", { grain: 0.3, size: 3.4, bump: 0.3, stain: "#2458ad", roughness: 0.42, metalness: 0.2 }), white = plain("#f2f6f9", { roughness: 0.5 });
    const crystal = blueGlass();
    const rest = (x: number, z: number, y = 0): V3 => [x, sandAt(x, z) + y, z];
    const drum = (x: number, z: number, lie = false, turn = 0) => s.part((d) => { d.put(barrel, new THREE.LatheGeometry([[0, 0], [0.56, 0], [0.6, 0.03], [0.6, 0.08], [0.565, 0.12], [0.565, 0.55], [0.6, 0.6], [0.565, 0.65], [0.565, 1.15], [0.6, 1.2], [0.565, 1.25], [0.565, 1.68], [0.6, 1.72], [0.6, 1.77], [0.56, 1.77], [0.54, 1.72], [0, 1.72]].map(([a, b]) => new THREE.Vector2(a, b)), 32)); d.can(iron, 0.07, 0.05, [0.32, 1.75, 0]); d.can(iron, 0.04, 0.05, [-0.34, 1.75, 0.1]); d.sheet(white, 0.44, 0.44, [0, 0.9, 0.607], [0, 0, Math.PI / 4]); d.sheet(wood, 0.3, 0.05, [0, 0.93, 0.611]); d.sheet(wood, 0.2, 0.05, [0, 0.84, 0.611]); }, rest(x, z, lie ? 0.56 : -0.05)).rotation.set(lie ? Math.PI / 2 : 0, turn, 0, "YXZ");
    const heap = (x: number, z: number, y: number, count: number, reach: number) => s.crowd(crystal, new THREE.OctahedronGeometry(0.15, 0), count, (k) => { const r = Math.sqrt(hash(k + x * 7)) * reach, a = k * 2.4, q = rest(x + Math.cos(a) * r, z + Math.sin(a) * r * 0.7, y); q[1] += (1 - r / reach) * 0.34 * hash(k + 4) + 0.03; return { at: q, turn: [hash(k) * 6, hash(k + 1) * 6, 0], size: [between(0.4, 1.1, k), between(0.4, 0.9, k + 8), between(0.5, 1.5, k + 5)] }; });
    /** The post beside the track that a piece hangs from. */
    const post = (i: number) => { const [x, y, z] = spot(i, narrow), o = side(i), X = x + o * 1.95, base = sandAt(X, z); s.can(wood, 0.13, y + 2 - base, [X, (y + 1.6 + base) / 2 - 0.2, z - 0.05], [0, 0, o * 0.012], 0.09, 10); s.rod(wood, 0.075, [X + o * 0.35, y + 0.62, z], [x - o * 1.5, y + 0.6, z], 0.06, 9); s.rod(wood, 0.05, [X, y - 0.35, z], [X - o * 0.95, y + 0.56, z], 0.05, 7); s.rod(iron, 0.018, [x, y + 0.6, z], [x, y - 0.02, z]); s.put(iron, new THREE.TorusGeometry(0.1, 0.02, 6, 14), [x, y + 0.6, z], [0, Math.PI / 2, 0]); };

    /** On the other side of the track from every piece: one more part of the story. */
    for (let i = 1; i <= n; i++) {
      post(i);
      const o = -side(i), x = o * (narrow ? 3.6 : o > 0 ? 3.5 : 3.0), z = spot(i, narrow)[2] - (narrow ? 3.4 : o > 0 ? 3.8 : 2.4);
      switch ((i - 1) % 5) {
        case 0: { // What was cooked: a tray of blue on two barrels, and more of it in an open case.
          drum(x - 0.75, z - 0.1, false, 0.4); drum(x + 0.75, z - 0.25, false, -0.3); const top = sandAt(x, z) + 1.74; s.box(iron, [2.7, 0.09, 1.35], [x, top + 0.05, z - 0.15]); for (const d of [-1, 1]) { s.box(iron, [2.7, 0.2, 0.05], [x, top + 0.14, z - 0.15 + d * 0.66]); s.box(iron, [0.05, 0.2, 1.35], [x + d * 1.33, top + 0.14, z - 0.15]); }
          s.crowd(crystal, new THREE.OctahedronGeometry(0.15, 0), 90, (k) => ({ at: [x + (hash(k) - 0.5) * 2.4, top + 0.13 + hash(k + 9) * 0.2 * (1 - Math.abs(hash(k) - 0.5) * 1.6), z - 0.15 + (hash(k + 40) - 0.5) * 1.1], turn: [hash(k) * 6, hash(k + 1) * 6, 0], size: [between(0.5, 1.2, k), between(0.4, 0.9, k + 8), between(0.6, 1.6, k + 5)] }));
          heap(x + 0.3, z + 1.15, 0, 70, 0.8); break; }
        case 1: drum(x - 0.7, z - 0.5, false, 0.3); drum(x + 0.65, z - 0.9, false, -0.4); drum(x + 0.2, z + 1.0, true, 0.9); drum(x + o * 1.9, z, false, 1); break;
        case 2: { // The bench: glass over a small fire, and what comes out of it.
          const q = rest(x, z), top = q[1] + 1.55, glass = glassware(), juice = liquid("#3aa0ff", "#1c6cf0");
          s.box(wood, [3.3, 0.12, 1.3], [q[0], top - 0.06, q[2]]); for (const [a, b] of [[-1.5, -0.5], [1.5, -0.5], [-1.5, 0.5], [1.5, 0.5]]) s.box(wood, [0.12, 1.9, 0.12], [q[0] + a, top - 0.98, q[2] + b]); s.box(wood, [3.0, 0.08, 1.1], [q[0], top - 1.1, q[2]]);
          const flask = (dx: number, r: number, neck: number, fill: number) => { const c: V3 = [q[0] + dx, top + r + 0.42, q[2]]; s.ball(glass, r, c); s.can(glass, r * 0.24, neck, [c[0], c[1] + r + neck / 2 - 0.05, c[2]]); s.put(juice, new THREE.SphereGeometry(r * 0.93, 22, 12, 0, 6.3, Math.PI * (1 - fill), Math.PI * fill), c); s.put(juice, new THREE.CircleGeometry(r * 0.93 * Math.sin(Math.PI * fill), 22), [c[0], c[1] - r * 0.93 * Math.cos(Math.PI * fill), c[2]], [-Math.PI / 2, 0, 0]); s.put(iron, new THREE.TorusGeometry(r * 0.62, 0.025, 6, 20), [c[0], c[1] - r * 0.8, c[2]], [Math.PI / 2, 0, 0]); for (const a of [0.5, 2.6, 4.7]) s.rod(iron, 0.018, [c[0] + Math.cos(a) * r * 0.62, c[1] - r * 0.8, c[2] + Math.sin(a) * r * 0.62], [c[0] + Math.cos(a) * r * 0.8, top, c[2] + Math.sin(a) * r * 0.8]); s.can(iron, 0.08, 0.2, [c[0], top + 0.1, c[2]]); return c; };
          const a = flask(-1.0, 0.44, 0.75, 0.55), b = flask(0.75, 0.34, 0.6, 0.42); s.cable(glass, 0.05, [[a[0], a[1] + 1.05, a[2]], [a[0] + 0.25, a[1] + 1.35, a[2]], [a[0] + 0.9, a[1] + 1.1, a[2]], [b[0], b[1] + 0.85, b[2]]], 30, 8);
          for (const [dx, h] of [[-0.2, 0.62], [0.05, 0.42], [1.35, 0.7]]) { s.can(glass, 0.13, h, [q[0] + dx, top + h / 2, q[2] + 0.3]); s.can(juice, 0.115, h * 0.5, [q[0] + dx, top + h * 0.26, q[2] + 0.3]); }
          s.box(iron, [1.5, 0.08, 0.95], [q[0] + 0.1, top - 1.03, q[2]]); heap(q[0] + 0.1, q[2], top - 1.02 - sandAt(q[0] + 0.1, q[2]), 60, 0.55); heap(q[0] - 0.4, q[2] + 1.6, 0, 70, 0.75);
          break; }
        case 3: { // Money, too much to count.
          const note = new THREE.MeshStandardMaterial({ color: "#7fae8c", roughness: 0.85 }), band = plain("#f4f1e4"), q = rest(x, z + 0.2), pack = new THREE.BoxGeometry(0.62, 0.15, 0.28), spots: V3[] = []; for (let l = 0; l < 9; l++) { const wide = 6 - Math.ceil(l * 0.5), deep = 6 - Math.ceil(l * 0.5); for (let a = 0; a < wide; a++) for (let b = 0; b < deep; b++) spots.push([q[0] + (a - (wide - 1) / 2) * 0.66, q[1] + 0.09 + l * 0.155, q[2] + (b - (deep - 1) / 2) * 0.32]); }
          const at = (k: number, wide = 1) => ({ at: spots[k], turn: [0, (hash(k) - 0.5) * 0.3, 0] as V3, size: [wide, 1.02, 1.03] as V3 }); s.crowd(note, pack, spots.length, (k) => ({ ...at(k), size: 1, color: ["#ffffff", "#e6f2e6", "#d2e6d4"][k % 3] })); s.crowd(band, pack.clone(), spots.length, (k) => at(k, 0.22));
          s.box(wood, [4.4, 0.12, 2.3], [q[0], q[1] - 0.05, q[2]]); if (!narrow) drum(x - o * 0.6, z - 2.4, false, 2);
          break; }
        case 4: { // A hat left on a stone, in the middle of nowhere.
          const q = rest(x, z), felt = new THREE.MeshStandardMaterial({ color: "#26231f", roughness: 0.95 }), stone = new THREE.DodecahedronGeometry(1, 1), v = stone.attributes.position; for (let k = 0; k < v.count; k++) { const w = 1 + 0.16 * Math.sin(v.getX(k) * 5 + v.getY(k) * 3) * Math.cos(v.getZ(k) * 4); v.setXYZ(k, v.getX(k) * w, v.getY(k) * w, v.getZ(k) * w); } stone.computeVertexNormals();
          s.put(rough("#b5633c", { size: 1.6, bump: 5, grain: 0.6, stain: "#7d3f26" }), stone, [q[0], q[1] + 0.35, q[2]], [0, 0.5, 0], [1.5, 0.95, 1.1]);
          s.put(felt, new THREE.LatheGeometry([[0, 0.5], [0.3, 0.52], [0.44, 0.47], [0.5, 0.36], [0.53, 0.05], [0.56, 0.0], [0.8, 0.02], [0.84, 0.06], [0.82, 0.03], [0.55, -0.03]].map(([a, b]) => new THREE.Vector2(a, b)), 40), [q[0], q[1] + 1.32, q[2]], [0.08, 0, -0.08]); s.can(plain("#111315", { roughness: 0.6 }), 0.545, 0.13, [q[0], q[1] + 1.42, q[2]], [0.08, 0, -0.08], 0.525, 40); heap(x - o * 1.4, z + 1.1, 0, 60, 0.7);
          break; }
      }
    }

    // Cactuses, dark against the light, and stones.
    const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), free = (x: number, z: number) => !(z < end + 9 && Math.abs(x) < 13);
    [1, 2, 3].forEach((seed) => { const list: V3[] = []; for (let k = 0; k < (mobile ? 9 : 17); k++) { const x = (hash(k * 3 + seed) < 0.5 ? -1 : 1) * (7.4 + hash(k * 5 + seed) ** 1.4 * 24), z = 2 - ((k + hash(k + seed)) / (mobile ? 9 : 17)) * (24 - end); if (free(x, z)) list.push(rest(x, z)); } s.crowd(skin, cactus(seed * 7), list.length, (k) => ({ at: list[k], turn: [0, hash(k + seed) * 6, 0], size: between(0.8, 1.45, k + seed * 9) })); });
    s.crowd(rough("#bd6f45", { size: 1, bump: 4, grain: 0.6, stain: "#8a4a2c" }), boulder(), mobile ? 80 : 170, (i) => { const x = (hash(i * 3) < 0.5 ? -1 : 1) * (2.4 + hash(i * 7) ** 1.5 * 22), z = between(6, end - 8, i + 200); return { at: rest(x, z, 0.02), turn: [hash(i) * 5, hash(i + 3) * 5, 0], size: [between(0.2, 1.3, i + 7), between(0.15, 0.8, i + 9), between(0.2, 1.2, i + 11)] }; });

    // The van at the end of the track, cooking.
    const van = camper(), turn = TURN; van.position.set(parked(narrow), 0, end); van.rotation.y = turn; s.add(van);
    const room = lab(s, () => {}), door = van.userData.door as THREE.Group, lampLight = new THREE.PointLight("#ffd6a0", 0, 15, 1.5);
    room.position.copy(van.position); room.rotation.y = turn; room.scale.setScalar(METRE); lampLight.position.set(...inVan(n, narrow, [-0.5, 2.5, 0])); s.add(lampLight);
    s.tick(({ u, t }) => { room.visible = u > n + 0.6; door.rotation.y = -1.95 * smooth(n + 1.35, n + 2.0, u) + Math.sin(t * 0.9) * 0.02 * smooth(n + 1.9, n + 2.1, u); lampLight.intensity = 13 * smooth(n + 1, n + 2, u) * (0.96 + 0.04 * Math.sin(t * 23) * Math.sin(t * 7)); });
    const cloud = puff(), smoke = Array.from({ length: 13 }, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, color: "#fff2b8", transparent: true, depthWrite: false, opacity: 0 }))), mouth = new THREE.Vector3(-1.2, 3.55, -0.4).multiplyScalar(2.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(van.position);
    smoke.forEach((q) => { q.renderOrder = 4; s.add(q); });
    s.tick(({ t }) => smoke.forEach((q, i) => { const k = (t * 0.1 + i / smoke.length) % 1, m = q.material as THREE.SpriteMaterial; q.position.set(mouth.x + k * k * 5 + Math.sin(i * 9 + t * 0.4) * 0.3 * k, mouth.y + k * 6.5, mouth.z + Math.cos(i * 5) * k); q.scale.setScalar(0.5 + k * 4.4); m.opacity = 0.75 * smooth(0, 0.08, k) * (1 - k) ** 1.2; m.rotation = i + k * 1.4; }));
    drum(narrow ? -2.4 : -5.2, end + 5.5, false, 0.4); drum(narrow ? -3.7 : -6.6, end + 4.8, false, 1.5); if (!narrow) { drum(-4.6, end + 7, true, 0.6); heap(-2.6, end + 7.2, 0, 80, 0.8); }

    // The name: two elements out of the table, and the rest of the words beside them.
    const letters = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.55 }), tile = new THREE.MeshStandardMaterial({ color: "#126b38", roughness: 0.4 }), edge = plain("#eaf5ee", { roughness: 0.5 }), pale = plain("#ffffff", { roughness: 0.45 });
    const name = s.title(title, letters, { at: [0, 0.02, 0], width: narrow ? 4.4 : 13.4, lines: narrow ? [[0, 1], [2, 3]] : [[0, 1, 2, 3]], gap: narrow ? 16 : 13, lineGap: 86, tight: 0.9, enter: (letter, order, age, m) => { const w = letter.userData.word as number; if (w === 0 || w === 2) letter.material = pale; const up = landing((age - 0.1 - order * 0.5) / 0.85); letter.position.y = letter.userData.y + up * 8 - sunk(m.u); letter.rotation.z = up * 0.25; } });
    [[0, "35", "79.904"], [2, "56", "137.33"]].forEach(([w, number, weight], k) => {
      const box = name.userData[w as number], wide = narrow ? Math.max(box.w * 1.08, box.h * 1.3) : Math.max(box.w * 1.28, box.h * 1.55), slab = s.part((q) => { q.box(tile, [wide, wide, 0.7], [0, wide / 2, 0]); q.box(edge, [wide * 1.05, wide * 1.05, 0.6], [0, wide / 2, -0.04]); }, [box.x, box.y - 0.02, -0.72]);
      const print = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide), new THREE.MeshBasicMaterial({ transparent: true, map: drawing(256, 256, (c) => { c.fillStyle = "#eaf5ee"; c.font = "bold 30px Arial"; c.fillText(weight as string, 14, 38); c.textAlign = "right"; c.fillText(number as string, 242, 38); }) }));
      print.position.set(0, wide / 2, 0.36); slab.add(print);
      s.tick(({ age, u }) => { slab.visible = u < 1.6; const up = landing((age - k * 0.3) / 0.9); slab.position.y = box.y - 0.02 + up * 8 - sunk(u); });
    });
    if (!narrow) { heap(-4.4, 2.0, 0, 60, 0.6); heap(4.6, 1.8, 0, 70, 0.7); }
    s.motes({ count: 420, color: "#fff0d2", size: 0.035, drift: [1.4, 0.05, 0.3] });
  },
} satisfies WorldSet;
