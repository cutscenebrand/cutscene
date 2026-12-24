import * as THREE from "three";
import title from "../titles/peaky-blinders";
import { back, between, brick, cobbles, facing, glow, hash, landing, metal, plain, rough, type V3 } from "../site";
import { fire as flames, stone as lump } from "../props";
import type { WorldSet } from "../types";

/** A factory street in Birmingham at night: washing hangs from wall to wall over wet cobbles, and the furnaces never stop. */
let GAP = 7.6;
const LINE = 6.1;
const side = (i: number) => (i % 2 ? 1 : -1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 0.35 : 1.3), LINE - 0.45, -3 - i * GAP];

export default {
  title,
  // On a phone the camera stands further back, so the pieces hang further apart.
  fit(narrow) { GAP = narrow ? 11.8 : 7.6; },
  air: { color: "#241a14", near: 8, far: 54 },
  light: { fill: ["#7d8ba6", "#54301a", 1.0], key: ["#ffe6c4", 4, [-4, 4, 8]] },
  rim: "#ffb066", wind: 0.7, hand: 1,
  lens: { blur: 0.7, sharp: 5, bloom: 0.95, vignette: 0.5, corner: new THREE.Color("#0d0805"), shafts: 0.45, light: new THREE.Vector3(0, 8, -70) },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow) }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 5 : 11; return { eye: [0, 1.5, back(w, narrow) + 0.5], aim: [0, narrow ? 3.4 : 3.7, 0] }; }
    if (i > n) return { eye: [0, 1.9, -3 - n * GAP - 2], aim: [0, 3, -3 - (n + 2) * GAP] };
    return facing(spot(i, narrow), narrow, { side: side(i) * -0.12, lift: -0.8 });
  },
  via: (i) => [side(i) * 1.3, 1.6, -3 - i * GAP + (i ? 2 : 7)],
  build(s) {
    const { n, narrow } = s, last = -3 - (n + 2) * GAP, long = Math.abs(last) + 14;
    const wall = brick("#7a4030", "#35291f"), dirty = brick("#5a3a30", "#241c18"), stone = rough("#5d564d", { size: 4, bump: 4 }), iron = metal("#23211f", 0.5), dark = plain("#0d0f10", { roughness: 0.15, metalness: 0.4 }), warm = glow("#ffb04a", 1.35), wood = rough("#33241a", { size: 2 }), rope = plain("#8b7a5e");
    const wet = cobbles("#6a6660", { roughness: 0.34, metalness: 0.15 });
    s.sky({ high: "#10131c", mid: "#3b2618", low: "#8a4a1e", clouds: { color: "#5b4030", power: 0.85, speed: 0.03 } });
    s.floor(wet, 11, long + 20, [0, 0, -long / 2 + 8]);
    for (const x of [-1, 1]) { s.box(stone, [1.5, 0.22, long + 20], [x * 5.4, 0.11, -long / 2 + 8]); s.box(stone, [0.16, 0.26, long + 20], [x * 4.65, 0.13, -long / 2 + 8]); }

    // Two rows of works, each house with its own height, windows and chimney.
    for (const x of [-1, 1]) for (let i = 0; i * 6.4 < long + 8; i++) {
      const z = 4 - i * 6.4, k = i * 2 + (x > 0 ? 1 : 0), h = between(8, 13, k + 1), m = hash(k) > 0.5 ? wall : dirty, face = x * 6.1;
      s.box(m, [5, h, 6.3], [x * 8.6, h / 2, z]); s.box(stone, [5.3, 0.35, 6.4], [x * 8.6, h, z]);
      for (let f = 0; f < 3; f++) for (const d of [-1.7, 1.7]) { const y = 3 + f * 3.1; if (y > h - 1.2) continue; const lit = hash(k * 9 + f * 3 + d) > 0.62; s.box(stone, [0.25, 0.22, 1.7], [face, y - 1.05, z + d]); s.box(lit ? warm : dark, [0.06, 1.8, 1.25], [face + x * 0.01 - x * 0.03, y, z + d]); s.box(wood, [0.14, 1.9, 0.09], [face - x * 0.05, y, z + d]); s.box(wood, [0.14, 0.09, 1.3], [face - x * 0.05, y, z + d]); }
      if (i % 2) { s.box(wood, [0.16, 2.6, 1.3], [face - x * 0.05, 1.45, z]); s.box(stone, [0.5, 0.2, 1.7], [face - x * 0.2, 2.9, z]); }
      s.rod(iron, 0.09, [face - x * 0.2, 0.2, z + 3], [face - x * 0.2, h, z + 3]);
      if (hash(k + 50) > 0.45) { const top = h + between(5, 9, k + 60), cx = x * 9.6; s.can(wall, 1.0, top, [cx, top / 2, z], undefined, 0.7, 14); s.can(stone, 0.82, 0.4, [cx, top, z], undefined, 0.82, 14); }
    }
    // Lines across the street with the week's washing on them.
    const cloth = [plain("#d8cfbd", { side: THREE.DoubleSide, roughness: 1 }), plain("#5f6470", { side: THREE.DoubleSide, roughness: 1 }), plain("#7d6a55", { side: THREE.DoubleSide, roughness: 1 })];
    const hung = (x: number, y: number, z: number, k: number) => { const w = between(0.9, 1.6, k), h = between(1.2, 2, k + 3); const p = s.part((q) => { const g = new THREE.PlaneGeometry(w, h, 6, 6).translate(0, -h / 2, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 5 + k) * 0.07 * -a.getY(i)); g.computeVertexNormals(); q.put(cloth[k % 3], g); }, [x, y, z]); s.tick(({ t }) => { p.rotation.x = Math.sin(t * 1.1 + k) * 0.1; }); };
    for (let i = 1; i <= n; i++) {
      const [x, y, z] = spot(i, narrow); s.cable(rope, 0.025, [[-6, y + 1.2, z], [x, y + 0.42, z], [6, y + 1.2, z]]);
      const z2 = z - GAP / 2, y2 = y + 2.3; s.cable(rope, 0.022, [[-6, y2 + 0.8, z2], [0, y2, z2], [6, y2 + 0.6, z2]]);
      for (const d of [-3.6, -2.1, 1.9, 3.5]) hung(d, y2 + Math.abs(d) * 0.11, z2, i * 7 + Math.round(d * 3) + 40);
    }
    // Gas lamps, their light on the wet stones, and barrels by the doors.
    for (let i = 0; i <= n + 1; i++) {
      const x = side(i + 1) * 4.9, z = -1.4 - i * GAP; s.can(iron, 0.17, 0.5, [x, 0.4, z]); s.rod(iron, 0.07, [x, 0.4, z], [x, 4.5, z]); s.rod(iron, 0.035, [x - 0.4, 4.1, z], [x + 0.4, 4.1, z]); s.can(iron, 0.34, 0.24, [x, 5.35, z], undefined, 0.05, 6); s.can(warm, 0.15, 0.62, [x, 4.88, z], undefined, 0.25, 6); s.can(iron, 0.18, 0.1, [x, 4.55, z], undefined, 0.18, 6);
      s.pool("#ffb35c", 0.5, [x, 4.9, z], 4.4, 4.4, [0, 0, 0]); s.pool("#ff9a3c", 0.42, [x * 0.86, 0.03, z + 0.6], 3.4, 7);
      for (let b = 0; b < 2; b++) { const bx = -x * 1.06, bz = z + b * 1.2 - 2; s.can(wood, 0.5, 1.4, [bx, 0.9, bz], undefined, 0.5, 14); s.can(iron, 0.53, 0.09, [bx, 1.25, bz], undefined, 0.53, 14); s.can(iron, 0.53, 0.09, [bx, 0.6, bz], undefined, 0.53, 14); }
    }
    const lamp = s.lamp("#ffa44d", 26, [0, 4.9, 0], 15);
    s.tick(({ t, camera }) => { const i = Math.max(0, Math.round((-1.4 - camera.position.z + 5) / GAP)); lamp.position.set(side(i + 1) * 4.3, 4.8, -1.4 - i * GAP); lamp.intensity = 24 + Math.sin(t * 13) * 1.6 + Math.sin(t * 31) * 1.2; });

    // The works at the end of the street: a furnace with its doors open.
    s.box(dirty, [26, 17, 3], [0, 8.5, last - 3]); for (const x of [-6, 6]) s.can(wall, 1.5, 26, [x, 13, last - 4], undefined, 1.1, 16);
    const fire = glow("#ff5a10", 1.6), coal = rough("#1a1210", { size: 1, bump: 6 }); s.box(plain("#160703"), [5.4, 6.4, 0.2], [0, 3.2, last - 1.45]); for (let i = 0; i < 46; i++) { const hot = i % 3 === 0; s.put(hot ? fire : coal, lump(i), [between(-2.6, 2.6, i + 7), between(0.05, hot ? 0.35 : 0.6, i + 2), last - between(0.55, 1.2, i + 4)], [hash(i) * 6, hash(i + 3) * 6, 0], between(0.16, hot ? 0.26 : 0.42, i)); } flames(s, [0, 0.2, last - 1.2], 5.6, 6.6, { hot: "#ffd48a", cool: "#ff5a12", power: 1.5 }); flames(s, [-1.1, 0.2, last - 1], 3, 4.6, { power: 1.4 }); flames(s, [1.2, 0.2, last - 0.9], 2.8, 4, { power: 1.4 }); s.box(iron, [0.7, 7.2, 0.8], [-3.1, 3.6, last - 1.2]); s.box(iron, [0.7, 7.2, 0.8], [3.1, 3.6, last - 1.2]); s.box(iron, [7, 0.8, 0.8], [0, 7, last - 1.2]);
    s.pool("#ff7a22", 0.95, [0, 5, last - 1], 22, 18, [0, 0, 0]); s.pool("#ff7a22", 0.9, [0, 0.04, last + 6], 8, 22);
    s.tick(({ t }) => { fire.color.set("#ff5a10").multiplyScalar(1.5 + Math.sin(t * 9) * 0.3 + Math.sin(t * 23) * 0.2); });

    // The name on an iron arch over the gate.
    const plate = metal("#e0b878", 0.38), w = narrow ? 5 : 10.2, y = narrow ? 4.1 : 4.7;
    s.title(title, plate, { at: [0, y, 0], width: w, deep: 0.6, gap: 26, enter: (letter, order, age) => { const up = landing((age - 0.1 - Math.abs(order - 0.5) * 0.8) / 0.8); letter.position.y = letter.userData.y + up * 7; letter.position.z = up * 2; } });
    const top = narrow ? y + 2.6 : y + 1.6; for (const h of narrow ? [y - 0.12, top] : [y - 0.12, top]) s.box(iron, [11.6, 0.14, 0.2], [0, h, -0.2]);
    for (const x of [-1, 1]) { s.box(wall, [1.3, 7.4, 1.3], [x * 5.8, 3.7, -0.2]); s.box(stone, [1.6, 0.35, 1.6], [x * 5.8, 7.5, -0.2]); s.ball(stone, 0.55, [x * 5.8, 8.1, -0.2]); }
    s.cable(iron, 0.09, [[-5.8, top, -0.2], [-3, top + 1.1, -0.2], [0, top + 1.5, -0.2], [3, top + 1.1, -0.2], [5.8, top, -0.2]]); for (let i = -4; i <= 4; i++) s.rod(iron, 0.035, [i * 1.15, top, -0.2], [i * 1.15, top + 1.5 - Math.abs(i) * 0.24, -0.2]);
    s.motes({ count: 340, color: "#ff8a2c", power: 2.4, size: 0.035, drift: [0.35, 0.9, 0.2], blink: 0.7 });
    s.flakes("ash", { count: 90, size: [0.08, 0.08], colors: ["#51443a", "#1c1613"], fall: [0.4, -0.5, 0.2] });
  },
} satisfies WorldSet;
