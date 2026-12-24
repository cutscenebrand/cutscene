import * as THREE from "three";
import title from "../titles/la-casa-de-papel";
import { back, between, drawing, facing, glow, hash, landing, metal, plain, rough, smooth, type Site, type V3 } from "../site";
import type { WorldSet } from "../types";

/** The Royal Mint. At the end the round door turns its wheel, opens, and the camera walks in among the gold. */
let GAP = 10, FIRST = 9;
const HOOK = 5.7, WIDE = 8.2, TALL = 11.5;
const side = (i: number) => (i % 2 ? 1 : -1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 0 : 1.1), HOOK, -FIRST - (i - 1) * GAP];
const END = (n: number) => -FIRST - (n - 1) * GAP - 17;

/** A banknote of no real country. */
const note = () => drawing(512, 256, (g) => {
  g.fillStyle = "#e9c9b4"; g.fillRect(0, 0, 512, 256); const c = g.createLinearGradient(0, 0, 512, 0); c.addColorStop(0, "#d99a78"); c.addColorStop(0.5, "#f1dcc6"); c.addColorStop(1, "#c9785a"); g.fillStyle = c; g.fillRect(14, 14, 484, 228);
  g.strokeStyle = "rgba(140,50,30,0.35)"; g.lineWidth = 1.4; for (let i = 0; i < 26; i++) { g.beginPath(); for (let x = 14; x <= 498; x += 8) g.lineTo(x, 128 + Math.sin(x * 0.03 + i * 0.25) * (18 + i * 3.2)); g.stroke(); }
  g.fillStyle = "rgba(255,246,232,0.75)"; g.beginPath(); g.ellipse(150, 128, 62, 86, 0, 0, 7); g.fill(); g.strokeStyle = "#8c3a26"; g.lineWidth = 4; g.stroke(); g.fillStyle = "#8c3a26"; g.beginPath(); g.arc(150, 105, 27, 0, 7); g.fill(); g.beginPath(); g.ellipse(150, 178, 44, 38, 0, Math.PI, 0); g.fill();
  g.font = "bold 74px Georgia"; g.fillText("50", 372, 92); g.font = "bold 40px Georgia"; g.fillText("50", 40, 226); g.fillStyle = "#a94a30"; g.fillRect(262, 118, 200, 7); g.fillRect(262, 138, 160, 5); g.fillStyle = "#c9a24a"; g.fillRect(236, 14, 14, 228);
});

/** A round vault door: a thick plate, a ring of bolts and a wheel with five arms. It faces +z and turns on its left edge. */
function vaultDoor(s: Site, r: number) {
  const steel = metal("#b9bfc4", 0.28), dark = metal("#565d63", 0.38), gold = metal("#e0ad4e", 0.25), wheel = new THREE.Group();
  const leaf = s.part((p) => {
    p.can(steel, r, 1.5, [r, 0, 0], [Math.PI / 2, 0, 0], r * 0.94, 72); p.can(dark, r * 0.86, 0.12, [r, 0, 0.78], [Math.PI / 2, 0, 0], r * 0.86, 64); p.can(steel, r * 0.8, 0.2, [r, 0, 0.8], [Math.PI / 2, 0, 0], r * 0.76, 64); p.can(dark, r * 0.4, 0.22, [r, 0, 0.94], [Math.PI / 2, 0, 0], r * 0.36, 48); p.can(gold, r * 0.16, 0.7, [r, 0, 1.1], [Math.PI / 2, 0, 0], r * 0.13, 32);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, x = r + Math.cos(a) * r * 0.7, y = Math.sin(a) * r * 0.7; p.can(gold, 0.13, 0.14, [x, y, 0.95], [Math.PI / 2, 0, 0], 0.1, 12); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.13; p.rod(steel, 0.24, [r + Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, -0.1], [r + Math.cos(a) * r * 1.035, Math.sin(a) * r * 1.035, -0.1], 0.24, 16); p.rod(dark, 0.09, [r + Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34, 0.98], [r + Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68, 0.98], 0.09, 10); }
  });
  const turned = s.part((p) => { p.put(gold, new THREE.TorusGeometry(r * 0.3, 0.09, 12, 48), [0, 0, 0]); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.rod(gold, 0.075, [0, 0, 0], [Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38, 0], 0.075, 12); p.ball(gold, 0.14, [Math.cos(a) * r * 0.39, Math.sin(a) * r * 0.39, 0]); } });
  wheel.position.set(r, 0, 1.5); wheel.add(turned); leaf.add(wheel); return { leaf, wheel };
}

export default {
  title,
  // On a phone the camera stands further back, so the pieces hang further apart.
  fit(narrow) { GAP = narrow ? 11.8 : 10; FIRST = narrow ? 12 : 9; },
  air: { color: "#2a0b0a", near: 14, far: 60 },
  light: { fill: ["#ffd9c4", "#5a1510", 0.95], key: ["#fff0dc", 3.8, [-4, 5, 8]] },
  rim: "#ff6a52", wind: 0.35, hand: 0.9,
  lens: { blur: 0.75, sharp: 5, bloom: 0.6, vignette: 0.45, corner: new THREE.Color("#1a0403") },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow), turn: side(i) * -0.12 }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 5 : 11.6; return { eye: [0, 3.0, back(w, narrow)], aim: [0, narrow ? 3.2 : 3.3, 0] }; }
    if (i > n) return { eye: [0, 4.4, END(n) + (narrow ? 17 : 13)], aim: [0, 4.4, END(n) - 9] };
    return facing(spot(i, narrow), narrow, { turn: side(i) * -0.12, side: side(i) * -0.14, lift: -0.2 });
  },
  via: (i, _n, narrow) => (i ? [side(i) * -2.6, 3.8, spot(i, narrow)[2] + 1.4] : [0, 3.4, 5]),
  build(s) {
    const { n, narrow, mobile } = s, end = END(n), long = 30 - end, mid = 15 - long / 2 + 3;
    const marble = rough("#d9cbb8", { grain: 0.35, size: 9, bump: 0.3, stain: "#b79f86", roughness: 0.3 }), stoneRed = rough("#7a1c18", { grain: 0.35, size: 8, bump: 0.4, stain: "#4d0f0e", roughness: 0.34 }), brass = metal("#dba94f", 0.28), shade = glow("#ffd9a0", 1.35), dark = plain("#1b1413", { roughness: 0.6 }), steel = metal("#8d9398", 0.35);
    // Floor in two colours, a red carpet, walls with columns and lamps.
    s.floor(marble, WIDE * 2.1, long + 20, [0, 0, mid]); for (let i = 0; i * 4 < long + 10; i++) for (const x of [-6.2, 6.2]) s.box(stoneRed, [2.6, 0.02, 2], [x, 0.012, 12 - i * 4]);
    const rug = rough("#a3141a", { grain: 0.4, size: 2, bump: 2, roughness: 1 }); s.box(rug, [5.2, 0.05, long + 16], [0, 0.03, mid]); for (const x of [-2.4, 2.4]) s.box(brass, [0.14, 0.055, long + 16], [x, 0.034, mid]);
    s.box(rough("#e6d9c6", { size: 8, bump: 0.6 }), [WIDE * 2.2, 0.5, long + 16], [0, TALL + 0.2, mid]);
    for (const d of [-1, 1]) {
      s.box(marble, [0.6, TALL, long + 16], [d * (WIDE + 0.3), TALL / 2, mid]); s.box(stoneRed, [0.2, 2.5, long + 16], [d * (WIDE - 0.05), 1.25, mid]); s.box(brass, [0.26, 0.12, long + 16], [d * (WIDE - 0.08), 2.55, mid]); s.box(marble, [0.9, 0.7, long + 16], [d * (WIDE - 0.2), TALL - 0.4, mid]);
      for (let z = 4; z > end; z -= 6.6) {
        const x = d * (WIDE - 0.5); s.can(marble, 0.62, TALL - 2.4, [x, TALL / 2, z], undefined, 0.54, 28); s.box(stoneRed, [1.7, 1.1, 1.7], [x, 0.55, z]); s.can(brass, 0.76, 0.24, [x, 1.2, z], undefined, 0.68, 28); s.can(brass, 0.62, 0.2, [x, TALL - 1.3, z], undefined, 0.8, 28); s.box(marble, [1.8, 0.55, 1.8], [x, TALL - 0.95, z]);
        s.box(brass, [0.12, 1.1, 0.34], [d * (WIDE - 0.05), 6.1, z - 3.3]); s.can(brass, 0.12, 0.3, [d * (WIDE - 0.4), 6, z - 3.3], undefined, 0.2, 14); s.box(brass, [0.4, 0.09, 0.09], [d * (WIDE - 0.2), 5.95, z - 3.3]); s.can(shade, 0.2, 0.75, [d * (WIDE - 0.4), 6.5, z - 3.3], undefined, 0.36, 18); s.pool("#ffb070", 0.42, [d * (WIDE - 0.06), 6.6, z - 3.3], 5, 6, [0, -d * Math.PI / 2, 0]);
      }
    }
    for (let z = 0; z > end + 6; z -= 8) { s.box(glow("#fff1dc", 1.25), [3.4, 0.08, 1.1], [0, TALL - 0.1, z]); s.box(brass, [3.8, 0.16, 1.5], [0, TALL - 0.02, z]); }


    // Overhead the press never stops: a web of uncut notes runs over its rollers.
    const money = note(), run = money.clone(); run.wrapS = run.wrapT = THREE.RepeatWrapping; run.repeat.set(3, (long + 4) / 1.1); run.needsUpdate = true;
    const web = new THREE.PlaneGeometry(6.6, long + 4, 1, 160).rotateX(-Math.PI / 2), w = web.attributes.position; for (let i = 0; i < w.count; i++) w.setY(i, -0.16 * Math.sin(((((w.getZ(i) % 6.6) + 6.6) % 6.6) / 6.6) * Math.PI)); web.computeVertexNormals();
    const paper = new THREE.Mesh(web, new THREE.MeshStandardMaterial({ map: run, side: THREE.DoubleSide, roughness: 0.8, emissive: "#ffffff", emissiveMap: run, emissiveIntensity: 0.22 })); paper.position.set(0, TALL - 1.75, mid - 1); s.add(paper); s.tick(({ dt }) => { run.offset.y += dt * 1.6; });
    for (let z = 6.6; z > end; z -= 6.6) { s.rod(steel, 0.2, [-3.7, TALL - 1.95, z], [3.7, TALL - 1.95, z], 0.2, 18); for (const x of [-3.7, 3.7]) s.box(dark, [0.2, 1.7, 0.5], [x, TALL - 1.2, z]); }

    // Blocks of notes, wrapped and stacked along the carpet.
    const side1 = new THREE.MeshStandardMaterial({ map: money, roughness: 0.85 }), edge = plain("#ead8c4", { roughness: 0.9 }), pack = new THREE.BoxGeometry(1.06, 0.2, 0.54), spots: { at: V3; turn: V3 }[] = [];
    const pile = (x: number, z: number, wide: number, deep: number, tall: number, seed: number) => { for (let y = 0; y < tall; y++) for (let a = 0; a < wide; a++) for (let b = 0; b < deep; b++) if (y < tall - 1 || hash(seed + a * 5 + b * 11) > 0.4) spots.push({ at: [x + (a - (wide - 1) / 2) * 1.1, 0.16 + y * 0.205, z + (b - (deep - 1) / 2) * 0.58], turn: [0, (hash(seed + y * 7 + a + b * 3) - 0.5) * 0.12, 0] }); };
    pile(narrow ? -3.6 : -5.6, 0.6, 2, 3, 6, 1); pile(narrow ? 3.6 : 5.4, 0.2, 2, 3, 8, 5); for (let i = 1; i <= n; i++) { const z = spot(i, narrow)[2]; pile(-side(i) * 3.6, z - 2.6, 2, 3, 5 + i, i * 9); }
    const inside = end - 7.5; pile(-5.2, inside, 3, 5, 11, 31); pile(5.4, inside - 1, 3, 5, 14, 37); pile(0, inside - 8, 6, 3, 13, 41);
    const stack = (m: THREE.Material | THREE.Material[]) => { const q = new THREE.InstancedMesh(pack, m, spots.length), o = new THREE.Object3D(); spots.forEach((p, i) => { o.position.set(...p.at); o.rotation.set(...p.turn); o.updateMatrix(); q.setMatrixAt(i, o.matrix); }); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; s.add(q); }; stack([edge, edge, side1, side1, edge, edge]);

    // The wall at the end with its round door, and the room of gold behind it.
    const R = 4.15, hole = new THREE.Shape([[-WIDE - 1, 0], [WIDE + 1, 0], [WIDE + 1, TALL], [-WIDE - 1, TALL]].map(([a, b]) => new THREE.Vector2(a, b))); hole.holes.push(new THREE.Path().absarc(0, 4.4, R * 0.97, 0, Math.PI * 2, true));
    s.slab(metal("#6a7076", 0.42), hole, 1.6, [0, 0, end - 1.6]); s.put(brass, new THREE.TorusGeometry(R * 1.08, 0.24, 14, 72), [0, 4.4, end + 0.05]); s.put(steel, new THREE.TorusGeometry(R * 1.22, 0.1, 10, 72), [0, 4.4, end + 0.05]);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; s.can(steel, 0.14, 0.2, [Math.cos(a) * R * 1.34, 4.4 + Math.sin(a) * R * 1.34, end + 0.08], [Math.PI / 2, 0, 0], 0.12, 10); } for (const y of [2.6, 6.2]) s.can(steel, 0.42, 1.5, [-R * 1.12, y, end + 0.5], undefined, 0.42, 20);
    const { leaf, wheel } = vaultDoor(s, R); leaf.position.set(-R, 4.4, end + 0.5);
    s.tick(({ u }) => { wheel.rotation.z = -7 * smooth(n + 0.1, n + 0.55, u); leaf.rotation.y = -1.95 * smooth(n + 0.45, n + 1.0, u); });
    s.box(metal("#7d6a48", 0.45), [18, 0.3, 24], [0, -0.1, end - 13]); s.box(metal("#8a7347", 0.5), [18, TALL, 0.4], [0, TALL / 2, end - 24]); for (const d of [-1, 1]) s.box(metal("#8a7347", 0.5), [0.4, TALL, 24], [d * 9, TALL / 2, end - 13]); s.box(metal("#6d5b3a", 0.5), [18, 0.4, 24], [0, TALL, end - 13]);
    const bar = new THREE.BoxGeometry(0.58, 0.3, 1.42), v = bar.attributes.position; for (let i = 0; i < v.count; i++) if (v.getY(i) > 0) { v.setX(i, v.getX(i) * 0.76); v.setZ(i, v.getZ(i) * 0.92); } bar.computeVertexNormals(); const bars: V3[] = []; for (const [x, z, wide, deep, tall] of [[-3.1, end - 6, 4, 2, 8], [3.2, end - 7, 4, 2, 10], [-2.4, end - 11, 4, 2, 13], [2.6, end - 12, 4, 2, 16], [0, end - 18, 12, 2, 20]]) for (let y = 0; y < tall; y++) for (let a = 0; a < wide - (y % 2); a++) for (let b = 0; b < deep; b++) bars.push([x + (a - (wide - 1 - (y % 2)) / 2) * 0.62, 0.2 + y * 0.305, z + b * 1.48]);
    s.crowd(new THREE.MeshStandardMaterial({ color: "#ffffff", metalness: 0.9, roughness: 0.3, emissive: "#7a4204", emissiveIntensity: 0.2 }), bar, bars.length, (i) => ({ at: bars[i], turn: [0, (hash(i) - 0.5) * 0.09, 0], color: ["#f5b23a", "#e8a02c", "#ffc654", "#d9922a"][Math.floor(hash(i + 11) * 4)] }));
    const shine = s.lamp("#ffc864", 0, [0, 8, end - 8], 30), halo = s.pool("#ffb43c", 0, [0, 4.4, end + 2.2], 20, 20, [0, 0, 0]); s.box(glow("#ffe6b0", 1.6), [8, 0.1, 3], [0, TALL - 0.3, end - 9]);
    s.tick(({ u, t }) => { const k = smooth(n + 0.45, n + 0.95, u); shine.intensity = 46 * k; halo.value = 0.2 * k * (1 - smooth(n + 1.0, n + 1.25, u)) * (1 + Math.sin(t * 2) * 0.05); });

    // The name in red steel, standing on the money.
    const face = new THREE.MeshPhysicalMaterial({ color: "#d30f18", roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15 }), edges = metal("#7c0b0f", 0.4);
    s.title(title, [face, edges], { at: [0, narrow ? 1.7 : 2.2, 0], width: narrow ? 5 : 11.6, deep: 0.9, gap: 24, tight: 0.62, enter: (letter, order, age) => { const up = landing((age - 0.1 - order * 0.6) / 0.8); letter.position.y = letter.userData.y + up * 9; letter.rotation.x = up * -0.5; } });
    s.flakes("paper", { count: 80, size: [0.62, 0.31], colors: ["#ffffff", "#ffe9d6"], fall: [0.1, -0.75, 0.05], box: [16, 11, 20], map: money });
    s.motes({ count: 180, color: "#ffd9b0", size: 0.03 });
  },
} satisfies WorldSet;
