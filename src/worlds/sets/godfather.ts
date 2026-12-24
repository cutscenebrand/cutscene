import * as THREE from "three";
import title from "../titles/the-godfather";
import { fire } from "../props";
import { back, between, drawing, facing, glow, hash, metal, planks, plain, rough, smooth, type Site, type V3 } from "../site";
import type { WorldSet } from "../types";

/** The Don's study. The camera stands on the carpet and turns slowly around the room; everything hangs from someone's strings. */
const R = 6.4, TOP = 5.9, HALF = 11;
const angle = (i: number, n: number) => (i * Math.PI * 1.62) / (n + 1);
const spot = (i: number, n: number): V3 => [Math.sin(angle(i, n)) * R, TOP, -Math.cos(angle(i, n)) * R];

/** The cross a puppet hangs from, with its strings. */
function strings(s: Site, reach: number, down: number) {
  const wood = plain("#c79a5b", { roughness: 0.5 }), thread = plain("#e8dcc0");
  s.box(wood, [reach * 2.1, 0.09, 0.16], [0, 1.15, 0], [0, 0.35, 0.05]); s.box(wood, [reach * 1.5, 0.09, 0.16], [0, 1.24, 0], [0, -0.7, -0.03]);
  for (const x of [-1, -0.45, 0.45, 1]) s.rod(thread, 0.011, [x * reach, 1.15, 0], [x * reach * 0.8, down, -0.04]);
  s.rod(thread, 0.013, [0, 1.2, 0], [0, 6, 0]);
}

export default {
  title,
  air: { color: "#160e08", near: 9, far: 30 },
  light: { fill: ["#b08d62", "#3a2010", 1.15], key: ["#ffe0b0", 5.4, [-4.5, 4.5, 6]] },
  rim: "#ffb35a", pull: 0, wind: 0.25, hand: 0.6,
  lens: { contact: 0.65, blur: 0.75, sharp: 4.4, bloom: 0.7, vignette: 0.6, corner: new THREE.Color("#080402") },
  spot: (i, n) => ({ at: spot(i, n), turn: -angle(i, n) }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 5 : 10.4, d = back(w, narrow); return { eye: [0, 2.6, d - R], aim: [0, narrow ? 3 : 3.2, -R] }; }
    if (i > n) { const a = angle(n + 1, n); return { eye: [0, 2.6, 0], aim: [Math.sin(a) * R, 2.8, -Math.cos(a) * R] }; }
    return facing(spot(i, n), narrow, { turn: -angle(i, n), lift: 0.15 });
  },
  // The outer strings go down behind the shoulders, the middle one holds the hook.
  holder(s) { strings(s, 0.86, -1.7); s.rod(plain("#e8dcc0"), 0.013, [0, 1.2, 0], [0, 0.112, 0.03]); },
  build(s) {
    const { n, narrow } = s, panel = planks("#5a351d", { size: 4, boards: 5, roughness: 0.5 }), deep = planks("#3d2212", { size: 3, boards: 2, roughness: 0.45 }), parquet = planks("#6b4022", { size: 3.4, boards: 6, roughness: 0.32 }), leather = plain("#3a120c", { roughness: 0.38 }), brass = metal("#d9a24a", 0.28), green = rough("#23301f", { grain: 0.3, size: 5, bump: 1 }), black = plain("#0f0b08", { roughness: 0.4 });
    s.floor(parquet, HALF * 2.4, HALF * 2.4, [0, 0, 0]);
    const rug = plain("#6d1512", { roughness: 1 }), gold = plain("#b98a45", { roughness: 1 }); s.can(gold, 5.4, 0.03, [0, 0.02, 0], undefined, 5.4, 60); s.can(rug, 5.15, 0.05, [0, 0.03, 0], undefined, 5.15, 60); s.can(gold, 2.6, 0.06, [0, 0.03, 0], undefined, 2.6, 50); s.can(rug, 2.45, 0.07, [0, 0.03, 0], undefined, 2.45, 50);

    // Eight walls. Every one of them has something of its own.
    const sides = 8, wide = HALF * 0.86, wallAt = (k: number, build: (p: Site) => void) => { const a = (k / sides) * Math.PI * 2, g = s.part(build, [Math.sin(a) * HALF, 0, -Math.cos(a) * HALF]); g.rotation.y = -a; };
    for (let k = 0; k < sides; k++) wallAt(k, (p) => {
      p.box(green, [wide, 9, 0.3], [0, 4.5, 0]); p.box(panel, [wide, 3, 0.14], [0, 1.5, 0.2]); p.box(deep, [wide, 0.22, 0.34], [0, 3.05, 0.22]); p.box(deep, [wide, 0.4, 0.3], [0, 0.2, 0.24]); p.box(deep, [wide, 0.5, 0.5], [0, 8.4, 0.25]);
      for (const x of [-0.5, 0.5]) p.box(deep, [0.5, 9, 0.4], [x * wide, 4.5, 0.15]);
      if (k === 0 || k === 4) { // the window: blinds with the afternoon behind them
        p.box(glow("#ffc872", 1.5), [6.2, 5.2, 0.05], [0, 5, 0.2]); for (let i = 0; i < 19; i++) p.box(deep, [6.4, 0.17, 0.05], [0, 2.55 + i * 0.27, 0.42], [0.55, 0, 0]);
        for (const x of [-3.25, 0, 3.25]) p.box(deep, [0.24, 5.5, 0.3], [x, 5, 0.34]); p.box(deep, [6.9, 0.28, 0.6], [0, 2.4, 0.4]); p.box(deep, [6.9, 0.28, 0.5], [0, 7.7, 0.4]);
        for (const x of [-4, 4]) for (let i = 0; i < 5; i++) p.can(plain("#4d0f0c", { roughness: 0.95 }), 0.24, 8, [x + (i - 2) * 0.28, 4, 0.7 + (i % 2) * 0.16], undefined, 0.17, 10);
      } else if (k % 4 === 1) { // books, floor to ceiling
        p.box(deep, [7.4, 7.6, 0.9], [0, 3.9, 0.5]); for (let r = 0; r < 6; r++) { p.box(panel, [7.2, 0.1, 1.05], [0, 0.55 + r * 1.22, 0.6]); let x = -3.45, i = 0; while (x < 3.4) { const w = between(0.13, 0.3, k * 97 + r * 41 + i), h = between(0.72, 1.02, k * 13 + r * 7 + i), c = ["#6b1f18", "#27382a", "#8a6a3a", "#2a2c3d", "#4a2c18"][Math.floor(hash(r * 31 + i * 3 + k) * 5)]; p.box(books[c] ??= plain(c, { roughness: 0.6 }), [w * 0.92, h, 0.6], [x + w / 2, 0.62 + r * 1.22 + h / 2, 0.8]); x += w; i++; } }
      } else if (k % 4 === 2) { // a fire
        p.box(deep, [5.4, 4.2, 1.1], [0, 2.1, 0.6]); p.box(black, [3.1, 2.7, 0.3], [0, 1.4, 1.08]); p.box(deep, [6, 0.3, 1.5], [0, 4.3, 0.7]); const log = rough("#3a2418", { size: 1, bump: 4, grain: 0.7 }), ember = glow("#ff5a14", 1.9); for (const [x, y, z, q] of [[-0.35, 0.36, 1.42, 0.12], [0.4, 0.36, 1.3, -0.16], [0.02, 0.66, 1.36, 0.05]]) { p.rod(log, 0.19, [x - 0.85, y, z], [x + 0.85, y + q, z + 0.05], 0.16, 10); p.rod(ember, 0.06, [x - 0.5, y - 0.15, z + 0.1], [x + 0.5, y - 0.13, z + 0.12]); } for (const x of [-1.05, 1.05]) { p.rod(brass, 0.05, [x, 0.1, 1.75], [x, 1.1, 1.75]); p.ball(brass, 0.11, [x, 1.15, 1.75]); } p.box(brass, [2.2, 0.06, 0.06], [0, 0.35, 1.75]); fire(p, [0, 0.42, 1.34], 2.1, 2.1); fire(p, [-0.35, 0.4, 1.42], 1.3, 1.5); fire(p, [0.45, 0.4, 1.4], 1.2, 1.3);
        p.box(brass, [3.3, 2.5, 0.12], [0, 6.2, 0.35]); const hills = plain("#fff", { roughness: 0.6, map: drawing(512, 384, (g) => { const c = g.createLinearGradient(0, 0, 0, 384); c.addColorStop(0, "#6d86a0"); c.addColorStop(0.45, "#e6b878"); c.addColorStop(0.5, "#7d7a4a"); c.addColorStop(1, "#3b3a20"); g.fillStyle = c; g.fillRect(0, 0, 512, 384); [[190, "#66705f"], [215, "#59603c"], [250, "#4a4a28"]].forEach(([y, col], r) => { g.fillStyle = col as string; g.beginPath(); g.moveTo(0, 384); for (let x = 0; x <= 512; x += 8) g.lineTo(x, (y as number) + Math.sin(x * 0.013 + r * 2) * 26 + Math.sin(x * 0.05 + r) * 6); g.lineTo(512, 384); g.fill(); }); g.fillStyle = "#d8b98a"; for (let i = 0; i < 16; i++) g.fillRect(260 + (i % 6) * 19, 205 + Math.floor(i / 6) * 15 + hash(i) * 6, 13, 12); g.fillStyle = "#232a16"; for (const x of [70, 96, 420, 450]) { g.beginPath(); g.ellipse(x, 262, 8, 52, 0, 0, 7); g.fill(); } }) }); (hills as any).ownUv = true; p.sheet(hills, 2.9, 2.1, [0, 6.2, 0.43]);
      } else { // a desk under a lamp, and the chair
        p.box(deep, [5.2, 0.24, 2], [0, 2.1, 2.2]); for (const x of [-1.9, 1.9]) p.box(panel, [1.2, 2, 1.7], [x, 1, 2.2]);
        p.box(leather, [2.2, 3.6, 0.5], [0, 2.7, 0.9], [-0.1, 0, 0]); for (const x of [-1.15, 1.15]) p.box(leather, [0.4, 0.9, 1.4], [x, 2, 1.3]);
        p.can(brass, 0.3, 0.1, [-1.5, 2.28, 2.3]); p.rod(brass, 0.05, [-1.5, 2.3, 2.3], [-1.5, 3.3, 2.3]); p.can(plain("#1f6b3a", { emissive: "#2f9a50", emissiveIntensity: 0.9, roughness: 0.25 }), 0.62, 0.42, [-1.5, 3.5, 2.3], undefined, 0.3, 20); p.box(plain("#efe2c4"), [0.9, 0.03, 0.65], [0.6, 2.24, 2.4], [0, 0.3, 0]);
      }
    });
    // Afternoon light cut into strips by the blinds, over the carpet.
    for (let i = 0; i < 9; i++) { const lit = s.pool("#ffb45a", 0.36, [0, 0.075, -4.6 + i * 1.05], 9, 0.62); s.tick(({ t }) => { lit.value = 0.32 + Math.sin(t * 0.5 + i) * 0.05; }); }
    const reader = s.lamp("#ffdcae", 30, [0, 5, 0], 11), window1 = s.lamp("#ffb863", 34, [0, 5, -HALF + 2], 16), hearth = s.lamp("#ff7a2a", 26, [Math.sin(Math.PI / 2) * (HALF - 3.7), 1.5, 0], 14); s.tick(({ t }) => { hearth.intensity = 34 + Math.sin(t * 9) * 5 + Math.sin(t * 21) * 3; }); void window1; s.tick(({ camera, u }) => { const w = angle(Math.min(n + 1, u), n); reader.position.set(camera.position.x + Math.cos(w) * -2.6, 4.6, camera.position.z + Math.sin(w) * -2.6); reader.intensity = u < 0.4 ? 0 : 55; });
    for (let i = 0; i < 4; i++) s.beam("#ffc27a", 0.22, [-2.6 + i * 1.7, 6.6, -HALF + 0.6], [-3.6 + i * 2.2, 0, -3.4], 1.0, 0.5);

    // The door that closes on everyone, with light behind it. The show leaves through it.
    const a = angle(n + 1, n), door = s.part((p) => { p.box(deep, [5.6, 7.2, 0.7], [0, 3.6, -0.5]); p.box(glow("#ffe9c0", 2.6), [3.6, 6.1, 0.1], [0, 3.05, -0.08]); }, [Math.sin(a) * (HALF - 1.5), 0, -Math.cos(a) * (HALF - 1.5)]); door.rotation.y = -a;
    const leaf = new THREE.Group(), wing = s.part((p) => { p.box(panel, [3.6, 6.1, 0.18], [1.8, 3.05, 0]); for (const y of [1.6, 4.4]) p.box(deep, [2.6, 2.1, 0.24], [1.8, y, 0]); p.ball(brass, 0.13, [3.3, 3, 0.2]); }); leaf.position.set(-1.8, 0, 0.1); leaf.add(wing); door.add(leaf);
    s.tick(({ u }) => { leaf.rotation.y = -0.14 - 1.5 * smooth(n + 0.2, n + 0.95, u); });

    // The name is a puppet too.
    const ivory = plain("#f3e7cf", { roughness: 0.42 }), w = narrow ? 5 : 10.4, y = narrow ? 2.7 : 3;
    const name = s.title(title, ivory, { at: [0, y, -R], width: w, deep: 0.55, gap: 26, tight: 0.7, enter: (letter, order, age, { t }) => { const drop = Math.max(0, 1 - Math.max(0, age - 0.2 - order * 0.5) / 1.1) ** 3; letter.position.y = letter.userData.y + drop * 6 + Math.sin(t * 1.2 + order * 9) * 0.05; letter.rotation.z = Math.sin(t * 1.05 + order * 6) * 0.05 + drop * 0.4; } });
    const thread = plain("#e8dcc0"), top = Math.max(...Object.values(name.userData as Record<string, { y: number; h: number }>).map((v) => v.y + v.h)), cross = s.part((p) => { const wood = plain("#c79a5b", { roughness: 0.5 }); p.box(wood, [w * 0.92, 0.13, 0.24], [0, top + 1.5, 0], [0, 0.05, 0.02]); p.box(wood, [w * 0.4, 0.13, 0.24], [0, top + 1.62, 0], [0, 0.9, 0]); for (let i = 0; i < 9; i++) p.rod(thread, 0.012, [(-0.44 + i * 0.11) * w, top + 1.5, 0], [(-0.43 + i * 0.108) * w, name.userData[0].h * 0.6 + (narrow && i > 5 ? 0 : name.userData[0].y), 0]); }, [0, y, -R]);
    s.tick(({ t, u, age }) => { cross.visible = u < 1.6; cross.rotation.z = Math.sin(t * 0.8) * 0.014; cross.position.y = y + Math.max(0, 1 - age / 1.2) ** 3 * 6; });
    s.flakes("petal", { count: 70, size: [0.17, 0.21], colors: ["#a3121a", "#5d060c"], fall: [0.12, -0.5, 0.06], box: [16, 9, 16] });
    s.motes({ count: 260, color: "#ffd9a0", size: 0.032, drift: [0.06, 0.05, 0.04] });
  },
} satisfies WorldSet;
const books: Record<string, THREE.Material> = {};
