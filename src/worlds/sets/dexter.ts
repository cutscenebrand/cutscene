import * as THREE from "three";
import title from "../titles/dexter";
import { back, between, facing, glow, hash, landing, metal, plain, rough, smooth, type V3 } from "../site";
import { poured, splash, stain, wet } from "../blood";
import type { WorldSet } from "../types";

/** A room wrapped in plastic. The camera pushes through sheet after sheet, past spatter on the plastic and drops that hang in the air as if time had stopped. */
let GAP = 8;
const RAIL = 6;
const side = (i: number) => (i % 2 ? 1 : -1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 0 : 0.9), RAIL, -4 - i * GAP];

export default {
  title,
  // On a phone the camera stands further back, so the pieces hang further apart.
  fit(narrow) { GAP = narrow ? 11.8 : 8; },
  air: { color: "#dce7ea", near: 9, far: 46 },
  light: { fill: ["#ffffff", "#b9cdd3", 1.7], key: ["#ffffff", 2.3, [-3, 6, 8]] },
  rim: "#ffffff", wind: 0.35, hand: 0.8,
  lens: { blur: 0.6, sharp: 5, bloom: 0.3, vignette: 0.22, corner: new THREE.Color("#7fa3ad") },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow) }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 4.9 : 9.4; return { eye: [0, 2.3, back(w, narrow)], aim: [0, narrow ? 2.4 : 2.9, 0] }; }
    if (i > n) return { eye: [0, 2.6, -4 - n * GAP - 3], aim: [0, 2.9, -4 - (n + 2) * GAP] };
    return facing(spot(i, narrow), narrow, { side: side(i) * 0.1 });
  },
  via: (i) => [side(i) * -0.6, 2.4, -4 - i * GAP + (i ? 3.5 : 9)],
  build(s) {
    const { n, narrow } = s, last = -4 - (n + 2) * GAP, long = Math.abs(last) + 12;
    const tile = plain("#f2f6f7", { roughness: 0.28 }), grout = plain("#c3d0d4"), steel = metal("#c4ced2", 0.25), red = wet(), air = wet({ roughness: 0.1, specularIntensity: 1, clearcoat: 1, envMapIntensity: 1.1 }), tube = glow("#ffffff", 1.7);
    const film = (opacity: number) => new THREE.MeshPhysicalMaterial({ color: "#f4fbfd", transparent: true, opacity, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 3 });
    const clear = film(0.3), milky = film(0.72);
    // Three curtains' worth of spatter, and two pools for the floor.
    const N = s.mobile ? 512 : 1024, marks = [
      stain(N, 1.23, (f) => { f.hit(0.7, 0.42, 0.15, 11, 0.4); f.hit(0.3, 0.24, 0.06, 23); f.arc(0.05, 0.62, 0.95, 0.2, 0.1, 0.011, 31); }),
      stain(N, 1.23, (f) => { f.hit(0.3, 0.36, 0.13, 47, -0.4); f.arc(0.98, 0.7, 0.1, 0.24, 0.16, 0.012, 53); f.arc(0.9, 0.2, 0.3, 0.62, -0.05, 0.008, 59); }),
      stain(N, 1.23, (f) => { f.hit(0.55, 0.3, 0.1, 61); f.hit(0.8, 0.6, 0.07, 67); for (let i = 0; i < 9; i++) f.run(0.12 + i * 0.09, 0.02, between(0.1, 0.62, i + 71), between(0.004, 0.009, i + 75), i + 79); }),
    ], pools = [83, 97].map((k) => stain(s.mobile ? 384 : 768, 1, (f) => f.pool(0.5, 0.5, 0.26, k), 0.5));
    /** A hanging sheet with soft vertical folds. */
    const sheet = (w: number, h: number, k: number, deep = 0.22) => { const g = new THREE.PlaneGeometry(w, h, 40, 10).translate(0, -h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = -p.getY(i) / h; p.setZ(i, (Math.sin(x * 4.1 + k) + 0.5 * Math.sin(x * 9.3 + k * 2 + y * 2) + 0.3 * Math.sin(x * 17 + y * 5)) * deep * (0.45 + y * 0.65)); } g.computeVertexNormals(); return g; };

    s.floor(rough("#e9f0f2", { grain: 0.08, size: 5, bump: 0.6, roughness: 0.2 }), 18, long + 24, [0, 0, -long / 2 + 9]);
    s.box(tile, [16, 0.2, long + 20], [0, 8.6, -long / 2 + 8]);
    for (let i = 0; i * 4 < long + 6; i++) { const z = 6 - i * 4; for (const x of [-1, 1]) { s.put(milky, sheet(4.3, 8.4, i * 3 + x), [x * 6.6, 8.5, z], [0, Math.PI / 2, 0]); s.rod(steel, 0.05, [x * 6.5, 8.45, z + 2], [x * 6.5, 8.45, z - 2]); } if (i % 2) { s.box(tube, [4.6, 0.09, 0.16], [0, 8.42, z]); s.box(tile, [5, 0.1, 0.5], [0, 8.5, z]); } }
    // Light behind the side walls, and white tiles that shine through.
    for (const x of [-1, 1]) { s.box(glow("#eefafd", 1.02), [0.1, 9, long + 20], [x * 8, 4.5, -long / 2 + 8]); for (let i = 0; i < long / 1.6; i++) s.box(grout, [0.05, 9, 0.04], [x * 7.9, 4.5, 7 - i * 1.6]); for (let y = 1; y < 9; y += 1.6) s.box(grout, [0.05, 0.04, long + 20], [x * 7.9, y, -long / 2 + 8]); }

    // Curtains across the way, in two halves. They part for whoever comes.
    for (let i = 0; i <= n; i++) {
      const z = -4 - i * GAP - (i ? GAP / 2 - 0.4 : 0.4) + (i ? 0 : 1.6); s.rod(steel, 0.055, [-6.5, 8.1, z], [6.5, 8.1, z]);
      const halves = [-1, 1].map((x) => s.part((p) => { p.put(clear, sheet(6.5, 8, i * 7 + x, 0.3), [x * 3.2, 0, 0]); if (i) p.put(marks[(i * 2 + (x > 0 ? 1 : 0)) % 3], sheet(6.5, 8, i * 7 + x, 0.3), [x * 3.2, 0, 0.012]); }, [0, 8.1, z]));
      s.tick(({ t, camera }) => { const near = 1 - smooth(0.4, 6.5, camera.position.z - z); halves.forEach((h, k) => { const x = k ? 1 : -1; h.position.x = x * near * 3.4; h.scale.x = 1 - near * 0.45; h.rotation.x = Math.sin(t * 0.8 + i + k) * 0.012 + near * 0.03; }); });
    }
    // The rail the pieces hang from. Around each piece one throw of blood, stopped in the air, and what already reached the floor.
    s.rod(steel, 0.07, [0, 7.2, 4], [0, 7.2, last]); 
    for (let i = 1; i <= n; i++) {
      const [x, y, z] = spot(i, narrow); s.rod(steel, 0.045, [-2.4, y + 0.4, z], [2.4, y + 0.4, z]); for (const d of [-2.3, 2.3]) s.rod(steel, 0.03, [d, y + 0.4, z], [d * 0.1, 7.2, z]);
      const k = side(i), thrown = s.part((p) => splash([[k * -5.2, 1.6, -1.6], [k * -3.4, 3.9, -1.1], [k * -0.6, 5.9, -1.5], [k * 2.6, 6.2, -0.9], [k * 4.9, 4.7, 0.3]], 0.3, i * 41).forEach((d) => p.put(air, d.geometry, d.at)), [x, 0, z]);
      // Time crawls: the whole throw drifts a little further while you look.
      s.tick(({ u, t }) => { const on = u - i; thrown.visible = on > -1.4 && on < 0.42; thrown.position.x = x + k * on * 0.5 + Math.sin(t * 0.3 + i) * 0.03; thrown.position.y = Math.sin(t * 0.4 + i * 2) * 0.03; thrown.rotation.z = k * on * -0.05; });
      s.put(pools[i % 2], new THREE.PlaneGeometry(4.6, 4.6), [x - k * 1.7, 0.02, z + 0.5], [-Math.PI / 2, i * 1.3, 0]);
      s.put(marks[i % 3], new THREE.PlaneGeometry(5, 6.15), [x + k * 1.6, 0.018, z + 3.6], [-Math.PI / 2, i * 2.1, 0]);
    }
    // Glass slides with one drop each, in rows on a lit table.
    for (let i = 0; i < n + 1; i++) { const x = side(i) * 4.6, z = -8.4 - i * GAP; s.box(steel, [2.3, 0.1, 3], [x, 2, z]); for (const [a, b] of [[-1, -1.3], [1, -1.3], [-1, 1.3], [1, 1.3]]) s.rod(steel, 0.05, [x + a, 0, z + b], [x + a, 2, z + b]); s.box(glow("#f3fdff", 1.15), [2, 0.04, 2.7], [x, 2.07, z]); for (let k = 0; k < 24; k++) { const a = x - 0.8 + (k % 6) * 0.32, b = z - 1 + Math.floor(k / 6) * 0.62; s.box(clear, [0.2, 0.02, 0.5], [a, 2.11, b]); s.ball(red, between(0.045, 0.085, k + i * 30), [a, 2.12, b], [1, 0.22, between(0.9, 1.3, k + i)]); } }

    // The name in white, and blood coming down over it.
    const foot = narrow ? 2.7 : 2.2, blood = poured("#f3f7f8", foot + (narrow ? 1.75 : 3.3), foot);
    s.title(title, blood.material, { at: [0, foot, 0], width: narrow ? 4.9 : 9.4, deep: 0.5, tight: 0.62, enter: (letter, order, age) => { const up = landing((age - 0.1 - order * 0.5) / 0.75); letter.position.y = letter.userData.y + up * 7; } });
    s.tick(({ age }) => { blood.flow.value = smooth(0.2, 3.6, age); });
    // It gathers on the floor below.
    const under = new THREE.Mesh(new THREE.PlaneGeometry(narrow ? 6 : 10, narrow ? 4.4 : 6), pools[0]); under.rotation.x = -Math.PI / 2; under.position.set(0, 0.022, 0.5); s.add(under);
    s.tick(({ age }) => { const k = 0.25 + 0.75 * smooth(2.6, 12, age); under.scale.set(k, k, 1); });

    // The way out: the bay, bright, behind the last sheet.
    s.box(glow("#ffffff", 1.9), [9, 8.4, 0.1], [0, 4.2, last - 1]); s.put(milky, sheet(9, 8.3, 3, 0.3), [0, 8.4, last]); s.pool("#ffffff", 0.7, [0, 0.03, last + 5], 10, 16);
    s.motes({ count: 160, color: "#8fb0ba", size: 0.03 });
  },
} satisfies WorldSet;
