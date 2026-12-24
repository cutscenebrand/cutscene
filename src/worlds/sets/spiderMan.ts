import * as THREE from "three";
import title from "../titles/spider-man";
import { facade } from "../props";
import { back, between, hash, metal, plain, planks, rough, type Site, type V3 } from "../site";
import type { WorldSet } from "../types";

/** High over an avenue in New York at sunset. The camera swings from web to web, then climbs over the roofs. */
const GAP = 17, FIRST = 15, HOOK = 5.2, STREET = -58, WALL = 11.5;
const side = (i: number) => (i % 2 ? 1 : -1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 0.6 : 2.4), HOOK, -FIRST - (i - 1) * GAP];
const END = (n: number) => -FIRST - (n - 1) * GAP - 26;

/** A web: threads from the middle to its edge, and rings that sag between them. */
function web(s: Site, m: THREE.Material, [x, y, z]: V3, r: number, spokes: number, rings: number, seed: number, out: V3[] = []) {
  const at = (k: number, ring: number): V3 => { const a = (k / spokes) * Math.PI * 2 + 0.2 + (hash(k + seed) - 0.5) * 0.12, q = r * (ring / rings) ** 0.9 * (0.9 + hash(k * 3 + seed) * 0.2); return [x + Math.cos(a) * q, y + Math.sin(a) * q * 0.86, z + Math.sin(a * 2) * 0.12 * (ring / rings)]; };
  for (let k = 0; k < spokes; k++) {
    s.rod(m, 0.03, [x, y, z], at(k, rings), 0.022, 5); if (out[k % out.length] && k % 2 === 0) s.rod(m, 0.022, at(k, rings), out[(k / 2) % out.length], 0.03, 5);
    for (let ring = 1; ring <= rings; ring++) { const a = at(k, ring), b = at((k + 1) % spokes, ring), pull = 0.86; s.cable(m, 0.015, [a, [x + ((a[0] + b[0]) / 2 - x) * pull, y + ((a[1] + b[1]) / 2 - y) * pull, (a[2] + b[2]) / 2], b], 6, 4); }
  }
}

export default {
  title,
  air: { color: "#f3b896", near: 24, far: 90 },
  light: { fill: ["#cfe0ff", "#e39a78", 1.2], key: ["#ffffff", 5, [-7, 9, 6]] },
  sun: ["#ffd9ae", 4.6, [-0.5, 0.42, -0.62]],
  rim: "#ffc9a0", wind: 1.1, hand: 1.4,
  lens: { blur: 0.75, sharp: 5, bloom: 0.6, vignette: 0.34, corner: new THREE.Color("#7a3a4a"), shafts: 0.6, light: new THREE.Vector3(-14, 16, -90) },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow), turn: narrow ? 0 : side(i) * -0.16 }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 5 : 12.6; return { eye: [0, 4.6, back(w, narrow)], aim: [0, narrow ? 1.7 : 1.9, 0] }; }
    // Up over the roofs, with the whole city in front.
    if (i > n) return { eye: [0, 27, END(n) + 2], aim: [0, 25.6, END(n) - 40] };
    const [x, y, z] = spot(i, narrow);
    return { eye: [x * (narrow ? 1 : -0.7), y - 0.6, z + (narrow ? 10.4 : 8.3)], aim: [x * (narrow ? 1 : 0.45), y - (narrow ? 2.6 : 2.25), z], roll: side(i) * 0.055 };
  },
  // Down one side and up the other, the way a rope swings.
  via: (i, n, narrow) => (i === n ? [side(i) * -5, -3, spot(i, narrow)[2] - 6] : [side(i) * (i ? -6.5 : 6), i ? -5 : -4.5, i ? spot(i, narrow)[2] - 3 : 2]),
  holder(s) {
    const silk = plain("#f6f8fb", { roughness: 0.5, emissive: "#8f9bb0", emissiveIntensity: 0.35 });
    // One thread, wound around the hook.
    s.rod(silk, 0.026, [0, 0.12, 0.03], [0, 1.3, 0]); for (let k = 0; k < 6; k++) s.put(silk, new THREE.TorusGeometry(0.036, 0.012, 6, 14), [(k - 2.5) * 0.02, 0.107 - Math.abs(k - 2.5) * 0.004, 0.03], [0, Math.PI / 2, 0.2]); s.ball(silk, 0.05, [0, 0.16, 0.03], [0.9, 1.3, 0.9]);
  },
  build(s) {
    const { n, narrow, mobile } = s, end = END(n), silk = plain("#f6f8fb", { roughness: 0.5, emissive: "#8f9bb0", emissiveIntensity: 0.35 });
    s.sky({ high: "#3a86ff", mid: "#a9c2f7", low: "#ffbf93", sun: { at: [-0.16, 0.13, -1], color: "#fff0cf", size: 0.055, halo: 1.1 }, clouds: { color: "#ffe4d6", power: 0.8, speed: 0.012 } });

    // Both sides of the avenue: stone, brick and glass, each house with ledges and its own roof.
    const fronts = [facade({ wall: "#b89f84", seed: 1, share: 0.22, bay: 4.4, floor: 6.6 }), facade({ wall: "#8f4c38", bricks: true, seed: 5, share: 0.3, bay: 4.2, floor: 6.4 }), facade({ wall: "#50657d", glass: ["#cfe0f5", "#4a6b92"], seed: 9, share: 0.16, bay: 4, floor: 6, wide: 0.84, tall: 0.8, frame: "#33414f" }), facade({ wall: "#c9b9a2", seed: 12, share: 0.2, bay: 4.8, floor: 6.8 })];
    const ledge = [rough("#c4ad92", { size: 4, bump: 2 }), rough("#a98a74", { size: 4, bump: 2 }), metal("#6d7f92", 0.45), rough("#d3c5b0", { size: 4, bump: 2 })], tar = rough("#4a4543", { size: 5, bump: 3 }), wood = planks("#7a573c", { size: 2.4, boards: 6 }), iron = metal("#3b3d42", 0.5), red = plain("#c5321f");
    const roof = (x: number, y: number, z: number, k: number) => {
      s.box(tar, [13.4, 0.1, 13.4], [x, y + 0.05, z]); s.box(iron, [2.4, 1.6, 1.8], [x + between(-3, 3, k), y + 0.8, z + between(-3, 3, k + 1)]); s.box(ledge[k % 2], [3.4, 3, 3.4], [x + between(-2, 4, k + 7), y + 1.5, z - 3]);
      if (k % 2 === 0) { const X = x + between(-3.4, 3.4, k + 2), Z = z + 2.6; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { s.rod(iron, 0.09, [X + a, y, Z + b], [X + a * 0.9, y + 3, Z + b * 0.9]); s.rod(iron, 0.04, [X + a, y + 0.4, Z + b], [X - a * 0.95, y + 2.6, Z + b]); } s.can(wood, 1.7, 3.2, [X, y + 4.6, Z], undefined, 1.62, 26); for (const h of [3.4, 4.6, 5.8]) s.can(iron, 1.72, 0.07, [X, y + h, Z], undefined, 1.72, 26); s.can(tar, 1.95, 1.3, [X, y + 6.8, Z], undefined, 0.05, 26); }
      else { s.rod(iron, 0.09, [x, y, z], [x, y + 8, z], 0.03); for (const h of [4, 5.5, 7]) s.rod(iron, 0.03, [x - 0.9, y + h, z], [x + 0.9, y + h, z]); s.ball(red, 0.16, [x, y + 8, z]); }
    };
    const rows = Math.ceil((40 - end) / 15.6);
    for (const d of [-1, 1]) for (let i = 0; i < rows; i++) {
      const k = i * 2 + (d > 0 ? 1 : 0), z = 16 - i * 15.6, f = k % 4, late = z < end + 14, top = late ? between(6, 17, k + 3) : i % 3 === 1 ? between(-7, 1.5, k) : between(15, 34, k), X = d * (WALL + 7), h = top - STREET;
      s.box(fronts[f], [14, h, 14], [X, STREET + h / 2, z]); for (let y = top; y > -30; y -= 13.2) s.box(ledge[f], [14.7, y === top ? 0.8 : 0.36, 14.7], [X, y - 0.2, z]); s.box(ledge[f], [14.3, 0.5, 14.3], [X, top - 1.5, z]);
      for (let c = 0; c < 9; c++) s.box(ledge[f], [0.35, 0.7, 0.4], [d * (WALL - 0.2), top - 0.9, z - 6.4 + c * 1.6]);
      if (top < 20) roof(X, top, z, k);
      if (f === 1 && top > 10) for (let y = -12; y < top - 6; y += 6.4) { const x = d * (WALL - 0.7); s.box(iron, [1.3, 0.08, 5], [x, y, z]); for (const q of [-2.5, 0, 2.5]) s.rod(iron, 0.035, [x - d * 0.6, y, z + q], [x - d * 0.6, y + 1.2, z + q]); s.rod(iron, 0.04, [x - d * 0.6, y + 1.2, z - 2.5], [x - d * 0.6, y + 1.2, z + 2.5]); s.rod(iron, 0.07, [x, y, z - 2], [x, y + 6.4, z + 2]); }
    }

    // Far below: the street, its lines, and two rivers of car lights.
    s.floor(rough("#54505a", { size: 9, bump: 2 }), 23, 140, [0, STREET, -30]); s.crowd(plain("#efe6d0"), new THREE.BoxGeometry(0.3, 0.05, 3), 26, (i) => ({ at: [0, STREET + 0.05, 30 - i * 5] }));
    const lights = (color: string, x: number, speed: number) => { const g = new THREE.Group(), box = new THREE.BoxGeometry(1.5, 0.5, 0.5), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), toneMapped: false }); const list: V3[] = []; for (let r = 0; r < 6; r++) for (let k = 0; k < 4; k++) for (const lane of [0, 3.4]) list.push([x + (x > 0 ? lane : -lane), STREET + 0.7, 40 - r * 26 - k * 6.5 - hash(k + lane) * 3]); const mesh = new THREE.InstancedMesh(box, m, list.length); list.forEach((p, i) => mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(...p))); mesh.frustumCulled = false; g.add(mesh); s.add(g); s.tick(({ t }) => { g.position.z = ((t * speed) % 26 + 26) % 26; }); };
    lights("#fff0c8", -2.4, 7); lights("#ff3a24", 2.4, -6);

    // The skyline at the end, with one tower over all of it.
    const far = [facade({ wall: "#c99a88", seed: 21, share: 0.34, bay: 1.7, floor: 2.6 }), facade({ wall: "#a7899c", seed: 25, share: 0.34, bay: 1.7, floor: 2.6 })];
    for (let i = 0; i < 26; i++) { const x = (i - 12.5) * 6.2, z = end - between(34, 66, i), h = between(6, 30, i + 8) * (Math.abs(x) < 7 ? 0.35 : 1); const w = between(5, 8, i + 2); s.box(far[i % 2], [w, h + 58, 6], [x, (h - 58) / 2, z]); s.box(ledge[i % 2], [w + 0.3, 0.5, 6.3], [x, h + 0.1, z]); s.box(tar, [w - 0.4, 0.1, 5.6], [x, h + 0.38, z]); s.box(ledge[1 - (i % 2)], [w * 0.34, 1.6, 2], [x + (hash(i + 4) - 0.5) * w * 0.4, h + 1.1, z]); if (i % 3 === 0) s.can(wood, 0.8, 1.7, [x - w * 0.28, h + 1.9, z + 1.4], undefined, 0.76, 16); }
    const spire = (h: number, w: number, y: number) => { s.box(far[0], [w, h, w], [-1.5, y + h / 2, end - 48]); s.box(ledge[0], [w + 0.35, 0.45, w + 0.35], [-1.5, y + h, end - 48]); }; spire(76, 13, -58); spire(12, 9.5, 18); spire(7, 6.5, 30); s.can(metal("#d8b9a4", 0.4), 1.7, 6, [-1.5, 40, end - 48], undefined, 0.8, 12); s.rod(iron, 0.4, [-1.5, 43, end - 48], [-1.5, 56, end - 48], 0.05);

    // The name, caught in a web between two houses.
    web(s, silk, [0, narrow ? 3.4 : 2.6, -1.3], narrow ? 5.4 : 8.6, narrow ? 14 : 18, narrow ? 8 : 10, 3, [[WALL, 5, -2], [WALL, 15, -4], [4, 18, -14], [-WALL, 16, -4], [-WALL, 5, -2], [-WALL, -7, -2], [0, -12, -10], [WALL, -8, -3]]);
    const face = plain("#d8161f", { roughness: 0.32 }), edge = plain("#1f55c9", { roughness: 0.4 });
    s.title(title, [face, edge], { at: [0, narrow ? 0.6 : 0.7, 0], width: narrow ? 5 : 12.6, deep: 0.9, gap: 24, tight: 0.7, enter: (letter, order, age, { t }) => { const k = Math.max(0, 1 - Math.max(0, age - 0.1 - order * 0.5) / 0.7) ** 2; letter.position.x = letter.userData.x + (order < 0.5 ? -1 : 1) * k * 12; letter.position.y = letter.userData.y - k * 6 + Math.sin(t * 1.3 + order * 5) * 0.05; letter.rotation.z = k * (order < 0.5 ? 0.8 : -0.8) + Math.sin(t * 1.1 + order * 4) * 0.015; } });

    // Every piece hangs on two long threads, from a house on each side.
    for (let i = 1; i <= n; i++) { const [x, y, z] = spot(i, narrow), knot: V3 = [x, y + 1.25, z]; s.rod(silk, 0.04, knot, [-WALL, y + 13, z - 3], 0.05, 6); s.rod(silk, 0.04, knot, [WALL, y + 11, z - 1], 0.05, 6); s.rod(silk, 0.022, knot, [side(i) * WALL, y + 5, z - 5], 0.03, 5); s.ball(silk, 0.12, knot, [1.2, 0.8, 1]); if (!mobile) web(s, silk, [side(i) * -(WALL - 1.6), y + 1.5, z - 6], 3.6, 12, 7, i * 9, [[side(i) * -WALL, y + 7, z - 6], [side(i) * -WALL, y - 4, z - 6], [side(i) * -5, y + 9, z - 7]]); }

    // Pigeons cross the avenue.
    const wing = new THREE.BufferGeometry(); wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.16, 0, 0, 0.2, 0.62, 0.05, 0.12], 3)); wing.computeVertexNormals();
    const feather = plain("#3b4350", { side: THREE.DoubleSide }), flock = Array.from({ length: 13 }, (_, i) => { const g = new THREE.Group(), a = new THREE.Mesh(wing, feather), b = new THREE.Mesh(wing, feather); b.scale.x = -1; g.add(a, b, new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6).scale(0.8, 0.7, 2.4), feather)); s.add(g); return { g, a, b, i }; });
    s.tick(({ t, camera }) => flock.forEach(({ g, a, b, i }) => { const k = (t * 0.055 + 0.3) % 1, flap = Math.sin(t * 13 + i * 2.1) * 0.75; g.position.set((k - 0.5) * 70 + between(-3, 3, i), 7 + Math.sin(k * 5 + i) * 1.2 + between(-1.5, 1.5, i + 4), camera.position.z - 24 + between(-4, 4, i + 8)); g.rotation.y = -Math.PI / 2; a.rotation.z = flap; b.rotation.z = -flap; }));
    s.motes({ count: 200, color: "#ffe9cf", size: 0.03, drift: [0.6, 0.1, 0.2] });
  },
} satisfies WorldSet;
