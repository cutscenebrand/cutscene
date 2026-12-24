import * as THREE from "three";
import title from "../titles/the-punisher";
import { car } from "../props";
import { back, between, brick, drawing, facing, glow, hash, landing, metal, plain, planks, rough, smooth, type V3 } from "../site";
import type { WorldSet } from "../types";

/** A garage at night in the rain. The skull is painted across two steel doors: they slide apart, and headlights come through the middle of it. */
let GAP = 10, FIRST = 9;
const HOOK = 5.9, WIDE = 9, TALL = 10;
const side = (i: number) => (i % 2 ? -1 : 1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 0 : 1.5), HOOK, -FIRST - (i - 1) * GAP];
const END = (n: number) => -FIRST - (n - 1) * GAP - 15;
/** Lightning: 0 most of the time, then two or three quick flashes. */
const strike = (t: number) => { const beat = Math.floor(t / 4.2), k = (t / 4.2 - beat) * 4.2; return hash(beat) > 0.35 ? Math.max(0, 1 - k * 7) + 0.8 * Math.max(0, 1 - Math.abs(k - 0.22) * 12) + 0.5 * Math.max(0, 1 - Math.abs(k - 0.4) * 9) : 0; };

/** The skull in white paint, worn and dripping. */
const skull = () => drawing(1024, 1024, (g) => {
  const half = (d: number) => { g.save(); g.translate(512, 0); g.scale(d, 1);
    g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(230, 55, 345, 190, 330, 370); g.bezierCurveTo(325, 455, 285, 500, 250, 540); g.bezierCurveTo(235, 575, 225, 600, 170, 612); g.lineTo(0, 612); g.fill();
    for (let i = 0; i < 2; i++) { const x = 8 + i * 84, w = 70, long = [370, 320][i]; g.beginPath(); g.moveTo(x, 626); g.lineTo(x + w, 622); g.lineTo(x + w - 6, 626 + long * 0.8); g.quadraticCurveTo(x + w * 0.5, 626 + long * 1.08, x + 6, 626 + long * 0.86); g.fill(); }
    g.globalCompositeOperation = "destination-out"; g.beginPath(); g.moveTo(52, 418); g.bezierCurveTo(70, 340, 170, 285, 262, 292); g.bezierCurveTo(292, 370, 250, 470, 160, 482); g.bezierCurveTo(105, 488, 62, 470, 52, 418); g.fill(); g.beginPath(); g.moveTo(0, 482); g.bezierCurveTo(26, 505, 40, 545, 30, 578); g.lineTo(0, 566); g.fill(); g.globalCompositeOperation = "source-over"; g.restore(); };
  g.fillStyle = "#eceae4"; half(1); half(-1);
  g.fillStyle = "rgba(236,234,228,0.9)"; for (let i = 0; i < 26; i++) { const x = 190 + hash(i) * 640, y = 520 + hash(i + 5) * 330; g.fillRect(x, y, 3 + hash(i + 9) * 5, 40 + hash(i + 11) * 150); }
  g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${0.2 + hash(i) * 0.7})`; const r = 1 + hash(i + 2) ** 4 * 15; g.beginPath(); g.ellipse(hash(i + 3) * 1024, hash(i + 7) * 1024, r, r * (0.4 + hash(i + 8)), hash(i) * 6, 0, 7); g.fill(); }
  g.strokeStyle = "rgba(0,0,0,0.5)"; for (let i = 0; i < 60; i++) { g.lineWidth = 1 + hash(i) * 2; const x = hash(i + 30) * 1024, y = hash(i + 40) * 1024; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (hash(i + 50) - 0.5) * 220, y + (hash(i + 60) - 0.5) * 60); g.stroke(); }
});

export default {
  title,
  // On a phone the camera stands further back, so the pieces hang further apart.
  fit(narrow) { GAP = narrow ? 11.8 : 10; FIRST = narrow ? 12 : 9; },
  air: { color: "#101419", near: 12, far: 58 },
  light: { fill: ["#8fa8c8", "#1f1a17", 0.7], key: ["#fff0d8", 4.2, [-3.5, 4.5, 7.5]] },
  rim: "#a9c8ff", wind: 0.35, hand: 1.5,
  lens: { blur: 0.75, sharp: 5, bloom: 0.85, vignette: 0.55, corner: new THREE.Color("#030405") },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow), turn: side(i) * -0.12 }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 5 : 11.4; return { eye: [0, 2.5, back(w, narrow)], aim: [0, narrow ? 2.9 : 3, 0] }; }
    if (i > n) return { eye: [0, 3.4, END(n) + (narrow ? 17 : 13.5)], aim: [0, 4.3, END(n) - 4] };
    return facing(spot(i, narrow), narrow, { turn: side(i) * -0.12, side: side(i) * 0.14, lift: -0.5 });
  },
  via: (i, _n, narrow) => (i ? [side(i) * -3, 3, spot(i, narrow)[2] + 1.5] : [0, 2.6, 5]),
  holder(s) {
    const steel = metal("#8b8f94", 0.4); for (let k = 0; k < 10; k++) s.put(steel, new THREE.TorusGeometry(0.085, 0.024, 6, 12), [0, 0.12 + k * 0.145, 0], [0, k % 2 ? Math.PI / 2 : 0, 0], [0.8, 1.15, 1]);
  },
  build(s) {
    const { n, narrow, mobile } = s, end = END(n), long = 30 - end, mid = 15 - long / 2;
    const wet = rough("#4a4d50", { grain: 0.7, size: 7, bump: 4, roughness: 0.26, metalness: 0.15, stain: "#22262a" }), wall = brick("#5c4a42", "#211d1b"), beam = rough("#3a3d40", { size: 4, bump: 3, metalness: 0.4, roughness: 0.6 }), steel = metal("#7d8287", 0.4), rust = rough("#6b4a35", { size: 2, bump: 4, grain: 0.7, stain: "#3b2a20", metalness: 0.3 }), wood = planks("#5a4632", { size: 3, boards: 4 }), black = plain("#111315", { roughness: 0.6 });
    s.floor(wet, WIDE * 2 + 2, long + 8, [0, 0, mid]); s.box(rough("#25282b", { size: 6 }), [WIDE * 2 + 2, 0.4, long + 8], [0, TALL + 0.6, mid]);
    for (let z = 6; z > end; z -= 7) { s.box(beam, [WIDE * 2, 0.7, 0.4], [0, TALL, z]); s.box(beam, [WIDE * 2, 0.12, 0.9], [0, TALL - 0.36, z]); for (const d of [-1, 1]) { s.box(beam, [0.5, TALL, 0.7], [d * (WIDE - 0.3), TALL / 2, z]); for (let q = 0; q < 4; q++) s.rod(beam, 0.07, [d * (WIDE - 0.6), TALL - 0.6 - q * 0.02, z], [d * (WIDE - 2.6), TALL - 0.2, z]); } }
    s.box(wall, [0.6, TALL, long + 8], [-WIDE, TALL / 2, mid]);

    // The right wall: tall steel windows. The rain runs down them, and every few seconds the sky goes white.
    s.box(wall, [0.6, 2.6, long + 8], [WIDE, 1.3, mid]); s.box(wall, [0.6, 1.4, long + 8], [WIDE, TALL - 0.5, mid]);
    const sky = glow("#27394f", 1), rain = drawing(256, 256, (g) => { g.fillStyle = "#6f86a3"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 260; i++) { const x = hash(i) * 256, y = hash(i + 3) * 256; g.fillStyle = `rgba(${hash(i) > 0.5 ? "225,238,255" : "20,32,48"},${0.15 + hash(i + 4) * 0.4})`; g.fillRect(x, y, 1 + hash(i + 7) * 1.6, 6 + hash(i + 5) * 40); g.beginPath(); g.arc(x, y, 1 + hash(i + 6) * 2, 0, 7); g.fill(); } }); rain.wrapS = rain.wrapT = THREE.RepeatWrapping; rain.repeat.set(long / 9, 0.8); sky.map = rain;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(long + 8, 7), sky); pane.position.set(WIDE + 0.1, 5.6, mid); pane.rotation.y = -Math.PI / 2; s.add(pane);
    for (let z = 10; z > end; z -= 1.75) s.box(steel, [0.14, 7, 0.09], [WIDE - 0.12, 5.6, z]); for (const y of [2.7, 4.4, 6.1, 7.8]) s.box(steel, [0.16, 0.1, long + 4], [WIDE - 0.12, y, mid]); s.box(beam, [0.7, 0.2, long + 4], [WIDE - 0.35, 2.65, mid]);
    const flash = s.add(new THREE.DirectionalLight("#cfe0ff", 0), [20, 14, end / 2 + 6]); flash.target.position.set(0, 2, end / 2); s.add(flash.target);
    const streaks = Array.from({ length: Math.ceil(long / 7) }, (_, i) => s.pool("#9dbcf0", 0.2, [WIDE - 4, 0.02, 3 - i * 7], 9, 4.6));
    s.tick(({ t, dt }) => { rain.offset.y += dt * 0.55; const k = strike(t); sky.color.set("#33485f").lerp(new THREE.Color("#eaf2ff"), Math.min(1, k)).multiplyScalar(1 + k * 1.6); flash.intensity = k * 5; streaks.forEach((q) => { q.value = 0.16 + k * 0.9; }); });

    // The left wall: a board of tools, shelves of boxes, a bench under a lamp.
    const board = rough("#3c4146", { size: 1, bump: 1 });
    for (let i = 0; i <= n; i++) {
      const z = -3.5 - i * GAP, x = -WIDE + 0.42; s.box(board, [0.12, 3.4, 6], [x, 5.4, z]); s.box(steel, [0.16, 0.1, 6.1], [x, 7.1, z]);
      for (let k = 0; k < 9; k++) { const Z = z - 2.6 + k * 0.65, h = between(0.8, 1.7, k + i * 9), top = 6.8; if (k % 3 === 0) { s.rod(wood, 0.06, [x + 0.16, top - h, Z], [x + 0.16, top, Z], 0.05); s.box(steel, [0.2, 0.26, 0.62], [x + 0.18, top - 0.1, Z]); } else if (k % 3 === 1) { s.rod(steel, 0.05, [x + 0.14, top - h, Z], [x + 0.14, top, Z]); for (const y of [top, top - h]) s.put(steel, new THREE.TorusGeometry(0.12, 0.045, 6, 14, 4.6), [x + 0.14, y, Z], [0, Math.PI / 2, 0]); } else { s.rod(plain(k % 2 ? "#b3261c" : "#d1a21f", { roughness: 0.5 }), 0.075, [x + 0.16, top - 0.5, Z], [x + 0.16, top, Z]); s.rod(steel, 0.03, [x + 0.16, top - 0.5 - h * 0.6, Z], [x + 0.16, top - 0.5, Z]); } }
      s.box(wood, [2, 0.18, 6.6], [x + 1.1, 2.7, z]); for (const [a, b] of [[0.3, -3], [1.9, -3], [0.3, 3], [1.9, 3]]) s.box(steel, [0.16, 2.6, 0.16], [x + a, 1.3, z + b]); s.box(steel, [1.8, 0.08, 6.2], [x + 1.1, 0.9, z]);
      for (let k = 0; k < 7; k++) { const Z = z - 2.6 + k * 0.85, c = ["#4a5238", "#3b3f44", "#6b4a2c"][k % 3]; s.box(plain(c, { roughness: 0.8 }), [1.1, between(0.45, 1.1, k + i * 5), 0.72], [x + 1.1, 0.94 + between(0.45, 1.1, k + i * 5) / 2, Z]); } s.box(rust, [0.9, 0.55, 1.5], [x + 1.2, 3.07, z + 1.6]); s.box(steel, [0.12, 0.1, 0.7], [x + 1.2, 3.42, z + 1.6]); s.can(black, 0.3, 0.7, [x + 1, 3.14, z - 1.6]); s.box(steel, [0.7, 0.28, 0.5], [x + 1.4, 2.93, z - 0.2]); s.rod(steel, 0.05, [x + 1.4, 3.05, z - 0.5], [x + 1.4, 3.05, z + 0.6]);
      s.rod(black, 0.03, [x + 1.6, TALL, z], [x + 1.6, 7.9, z]); s.can(plain("#2f4a3c", { roughness: 0.4, side: THREE.DoubleSide }), 0.85, 0.5, [x + 1.6, 7.7, z], undefined, 0.12, 24); s.ball(glow("#ffe2a8", 2.6), 0.2, [x + 1.6, 7.45, z]); s.pool("#ffc46a", 0.5, [x + 1.4, 2.82, z], 5, 7); s.beam("#ffce86", 0.2, [x + 1.6, 7.5, z], [x + 1.4, 2.8, z], 2.3, 0.5);
    }
    const lamp = s.lamp("#ffc878", 34, [-WIDE + 2.4, 7, -3.5], 16); s.tick(({ t, camera }) => { lamp.position.z = -3.5 - Math.max(0, Math.min(n, Math.round((-3.5 - camera.position.z + 5) / GAP))) * GAP; lamp.intensity = 34 * (Math.sin(t * 41) * Math.sin(t * 3.1) > 0.9 ? 0.5 : 1); });
    for (let i = 0; i < n + 2; i++) { const z = -2 - i * 6.4; s.box(wood, [2.4, 1.6, 2], [WIDE - 1.9, 0.8, z], [0, between(-0.3, 0.3, i), 0]); if (i % 2) s.box(wood, [1.7, 1.2, 1.5], [WIDE - 1.9, 2.2, z], [0, between(-0.4, 0.4, i + 4), 0]); else { s.can(rust, 0.72, 2.2, [WIDE - 4.1, 1.1, z - 1.4], undefined, 0.72, 28); for (const y of [0.05, 0.75, 1.45, 2.15]) s.can(rust, 0.76, 0.08, [WIDE - 4.1, y, z - 1.4], undefined, 0.76, 28); } }
    for (const [x, y, r] of [[-6.6, 9.3, 0.2], [-5.9, 9.2, 0.12], [6.4, 9.2, 0.24]]) s.rod(rust, r, [x, y, 10], [x, y, end], r, 14);

    // The doors with the skull across them, and what waits outside.
    const gate = 6.4, tall = 9, plate = rough("#2c3136", { size: 3, bump: 2, grain: 0.5, metalness: 0.5, roughness: 0.5 }), paint = skull();
    for (const d of [-1, 1]) s.box(wall, [WIDE - gate + 1.6, TALL, 0.8], [d * (WIDE + gate + 0.6) / 2, TALL / 2, end]); s.box(wall, [WIDE * 2, TALL - tall + 0.4, 0.8], [0, tall + 0.6, end]); s.box(steel, [WIDE * 2 - 1, 0.3, 0.5], [0, tall + 0.15, end + 0.65]);
    const leaves = [-1, 1].map((d) => { const leaf = s.part((p) => { p.box(plate, [gate, tall, 0.22], [0, tall / 2, 0]); for (let i = 0; i < 9; i++) p.box(plate, [0.08, tall, 0.1], [(i - 4) * 0.78, tall / 2, 0.13]); for (const y of [0.15, tall - 0.15]) p.box(steel, [gate, 0.3, 0.3], [0, y, 0.05]); for (const x of [-2, 2]) p.can(steel, 0.26, 0.16, [x, tall + 0.15, 0.2], [Math.PI / 2, 0, 0]); }, [d * gate / 2, 0, end + 0.6]);
      const g = new THREE.PlaneGeometry(4.4, 8.6), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (d < 0 ? 0 : 0.5) + uv.getX(i) * 0.5); const face = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: paint, transparent: true, roughness: 0.8, emissive: "#ffffff", emissiveMap: paint, emissiveIntensity: 0.12, polygonOffset: true, polygonOffsetFactor: -2 })); face.position.set(-d * gate / 2 + d * 2.2, 4.4, 0.2); leaf.add(face); return { leaf, d }; });
    const lit = glow("#fff4d8", 3.4); car(s, [0, 0, end - 10], -Math.PI / 2, { paint: plain("#0f1113", { roughness: 0.28, metalness: 0.5 }), kind: "van", lamps: lit, size: 1.12 });
    s.floor(wet, 40, 30, [0, -0.02, end - 15]); s.box(wall, [44, 26, 1], [0, 13, end - 24]);
    const beams = [-1, 1].map((d) => s.beam("#fff0cc", 0, [d * 1.9, 2.1, end - 3.8], [d * 4.4, 1.3, end + 18], 4.4, 0.35)), wash = s.pool("#ffe9bd", 0, [0, 0.03, end + 5], 13, 24), eyes = [-1, 1].map((d) => s.pool("#fff2d2", 0, [d * 1.9, 2.1, end - 3.5], 7, 7, [0, 0, 0]));
    s.tick(({ u, t }) => { const open = smooth(n + 0.35, n + 0.98, u), on = smooth(n + 0.3, n + 0.42, u) * (Math.sin(t * 50) > 0.7 && u < n + 0.5 ? 0.4 : 1); leaves.forEach(({ leaf, d }) => { leaf.position.x = d * (gate / 2 + open * 5.1) + (open > 0 && open < 1 ? Math.sin(t * 60) * 0.012 : 0); }); beams.forEach((b) => { b.value = 0.55 * on * open; }); wash.value = 0.7 * on * open; eyes.forEach((e) => { e.value = 1.1 * on; }); lit.color.set("#fff4d8").multiplyScalar(0.3 + 3.2 * on); });

    // The name in white-painted steel with bullet holes of light behind it.
    const face = rough("#e6e3dc", { grain: 0.5, size: 2.5, bump: 2, stain: "#8d8a84", roughness: 0.55 }), edge = metal("#3c4146", 0.45); (face as any).ownUv = true; face.map!.repeat.set(0.012, 0.012); face.bumpMap!.repeat.set(0.012, 0.012);
    s.title(title, [face, edge], { at: [0, narrow ? 1.9 : 2.3, 0], width: narrow ? 5 : 11.4, deep: 1.1, gap: 26, tight: 0.72, enter: (letter, order, age, { t }) => { const up = landing((age - 0.1 - order * 0.45) / 0.55); letter.position.y = letter.userData.y + up * 10; letter.position.x = letter.userData.x + (up > 0 && up < 0.2 ? Math.sin(t * 70) * 0.03 : 0); } });
    for (const x of narrow ? [-1.7, 1.7] : [-4.9, -1.6, 1.6, 4.9]) s.rod(steel, 0.05, [x, narrow ? 3 : 3.2, -0.35], [x, TALL, -0.35], 0.05, 8);
    s.pool("#6f94d0", 0.42, [0, 7, end - 23], 34, 22, [0, 0, 0]);
    s.flakes("rain", { count: mobile ? 60 : 130, size: [0.018, 0.55], colors: ["#cfe0f5", "#8fa9c9"], fall: [0.4, -13, 0], power: 0.55, box: [20, 13, 22] });
    s.motes({ count: 160, color: "#cbd8ea", size: 0.03 });
  },
} satisfies WorldSet;
